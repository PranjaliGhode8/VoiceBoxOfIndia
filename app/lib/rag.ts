import { prisma } from "./prisma";
import type { Prisma } from "../generated/prisma/client";

const STOPWORDS = new Set([
    "a",
    "an",
    "the",
    "is",
    "are",
    "was",
    "were",
    "what",
    "which",
    "who",
    "where",
    "when",
    "how",
    "why",
    "about",
    "in",
    "on",
    "at",
    "of",
    "for",
    "to",
    "from",
    "with",
    "and",
    "or",
    "people",
    "citizens",
    "saying",
    "reported",
    "issues",
    "problems",
    "complaints",
    "summarize",
    "summary",
    "tell",
    "show",
    "me",
    "my",
    "this",
    "that",
]);

export type RagCitation = {
    id: string;
    type: string;
    title: string;
    category: string;
    stateName: string;
    districtName: string;
    localBodyName: string | null;
    supportCount: number;
    createdAt: string;
};

export type AskYourCityResult = {
    answer: string;
    citations: RagCitation[];
    aiAvailable: boolean;
    model: string | null;
    latencyMs: number;
};

function extractKeywords(question: string): string[] {
    const tokens = question
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((word) => word.length >= 3 && !STOPWORDS.has(word));

    return Array.from(new Set(tokens)).slice(0, 8);
}

export async function askYourCity(input: {
    question: string;
    stateCode?: string | null;
    districtCode?: string | null;
}): Promise<AskYourCityResult> {
    const startedAt = Date.now();
    const keywords = extractKeywords(input.question);

    const baseWhere: Prisma.PostWhereInput = {
        moderationStatus: "PUBLISHED",
    };

    if (input.stateCode?.trim()) {
        baseWhere.stateCode = input.stateCode.trim();
    }
    if (input.districtCode?.trim()) {
        baseWhere.districtCode = input.districtCode.trim();
    }

    const searchWhere: Prisma.PostWhereInput =
        keywords.length > 0
            ? {
                  ...baseWhere,
                  OR: keywords.flatMap((kw) => [
                      { title: { contains: kw, mode: "insensitive" } },
                      { description: { contains: kw, mode: "insensitive" } },
                      { category: { contains: kw, mode: "insensitive" } },
                      { districtName: { contains: kw, mode: "insensitive" } },
                      { stateName: { contains: kw, mode: "insensitive" } },
                      { localBodyName: { contains: kw, mode: "insensitive" } },
                  ]),
              }
            : baseWhere;

    let candidates = await prisma.post.findMany({
        where: searchWhere,
        orderBy: [{ votes: { _count: "desc" } }, { createdAt: "desc" }],
        take: 25,
        select: {
            id: true,
            type: true,
            title: true,
            description: true,
            category: true,
            stateName: true,
            districtName: true,
            localBodyName: true,
            createdAt: true,
            _count: { select: { votes: true } },
        },
    });

    // If keyword filter returned nothing but a location filter was provided, fall back to recent posts in that location
    if (candidates.length === 0 && (input.stateCode || input.districtCode)) {
        candidates = await prisma.post.findMany({
            where: baseWhere,
            orderBy: [{ votes: { _count: "desc" } }, { createdAt: "desc" }],
            take: 10,
            select: {
                id: true,
                type: true,
                title: true,
                description: true,
                category: true,
                stateName: true,
                districtName: true,
                localBodyName: true,
                createdAt: true,
                _count: { select: { votes: true } },
            },
        });
    }

    if (candidates.length === 0) {
        return {
            answer: "There is not enough published citizen feedback matching your question yet. Try broadening your location filter or exploring all published posts.",
            citations: [],
            aiAvailable: true,
            model: null,
            latencyMs: Math.max(1, Date.now() - startedAt),
        };
    }

    // Rerank by keyword overlap + support votes
    const ranked = candidates
        .map((post) => {
            const haystack = [
                post.title,
                post.description,
                post.category,
                post.districtName,
                post.stateName,
                post.localBodyName ?? "",
            ]
                .join(" ")
                .toLowerCase();

            let matchScore = 0;
            for (const kw of keywords) {
                if (haystack.includes(kw)) matchScore += 2;
            }
            const totalScore = matchScore + Math.min(5, post._count.votes * 0.5);
            return { post, totalScore };
        })
        .sort((a, b) => b.totalScore - a.totalScore)
        .slice(0, 8)
        .map((entry) => entry.post);

    const citations: RagCitation[] = ranked.map((p) => ({
        id: p.id,
        type: p.type,
        title: p.title,
        category: p.category,
        stateName: p.stateName,
        districtName: p.districtName,
        localBodyName: p.localBodyName,
        supportCount: p._count.votes,
        createdAt: p.createdAt.toISOString(),
    }));

    const contextBlock = ranked
        .map((p, idx) => {
            const loc = [p.localBodyName, p.districtName, p.stateName]
                .filter(Boolean)
                .join(", ");
            return `[${idx + 1}] ID: ${p.id}
Type: ${p.type} | Category: ${p.category} | Location: ${loc} | Support: ${p._count.votes}
Title: ${p.title}
Description: ${p.description.slice(0, 700)}`;
        })
        .join("\n\n");

    const baseUrl = (
        process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434"
    ).replace(/\/+$/, "");
    const model = process.env.OLLAMA_MODEL?.trim() || "llama3.2";

    const systemPrompt = `You are "Ask Your City", the civic research assistant for Awaaz India.
Answer the citizen's question using ONLY the retrieved citizen submissions below.
Rules:
- Cite relevant submission IDs in brackets like [ID: <id>] when referencing specific reports.
- Clearly state when evidence is limited or incomplete.
- Never invent facts, numbers, or statistics not present in the submissions.
- Do not present citizen opinions as verified official facts or confuse submission volume with official severity.
- Keep the answer concise, neutral, and well-structured.`;

    try {
        const response = await fetch(`${baseUrl}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(30_000),
            body: JSON.stringify({
                model,
                stream: false,
                options: { temperature: 0.2 },
                messages: [
                    { role: "system", content: systemPrompt },
                    {
                        role: "user",
                        content: `Question: ${input.question}\n\nRetrieved Citizen Submissions:\n${contextBlock}`,
                    },
                ],
            }),
        });

        if (!response.ok) {
            throw new Error(`Ollama returned HTTP ${response.status}`);
        }

        const payload = (await response.json()) as {
            message?: { content?: string };
        };
        const answer = payload.message?.content?.trim();
        if (!answer) {
            throw new Error("Empty response from Ollama");
        }

        return {
            answer,
            citations,
            aiAvailable: true,
            model,
            latencyMs: Math.max(1, Date.now() - startedAt),
        };
    } catch {
        return {
            answer: `The local AI synthesis service (Ollama) is currently unavailable, so I could not generate a natural-language summary. Below are the ${citations.length} most relevant published citizen submissions found for your question.`,
            citations,
            aiAvailable: false,
            model: null,
            latencyMs: Math.max(1, Date.now() - startedAt),
        };
    }
}
