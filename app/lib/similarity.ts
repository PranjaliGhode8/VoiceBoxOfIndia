import { prisma } from "./prisma";

export type SimilarPostMatch = {
    id: string;
    title: string;
    category: string;
    stateName: string;
    districtName: string;
    similarity: number;
    method: "embedding" | "lexical";
};

export function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length === 0 || a.length !== b.length) return 0;

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }

    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
}

export function tokenizeForSimilarity(text: string): Set<string> {
    const tokens = text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3);
    return new Set(tokens);
}

export function jaccardTokenSimilarity(a: string, b: string): number {
    const setA = tokenizeForSimilarity(a);
    const setB = tokenizeForSimilarity(b);
    if (setA.size === 0 || setB.size === 0) return 0;

    let intersection = 0;
    for (const token of setA) {
        if (setB.has(token)) intersection++;
    }

    const union = setA.size + setB.size - intersection;
    return union === 0 ? 0 : intersection / union;
}

async function fetchOllamaEmbeddings(texts: string[]): Promise<number[][] | null> {
    const baseUrl = (
        process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434"
    ).replace(/\/+$/, "");
    const model =
        process.env.OLLAMA_EMBED_MODEL?.trim() || "nomic-embed-text";

    try {
        const res = await fetch(`${baseUrl}/api/embed`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(12_000),
            body: JSON.stringify({ model, input: texts }),
        });

        if (!res.ok) return null;
        const json = (await res.json()) as { embeddings?: unknown };
        if (!Array.isArray(json.embeddings)) return null;
        if (json.embeddings.length !== texts.length) return null;

        return json.embeddings as number[][];
    } catch {
        return null;
    }
}

export async function findSimilarPublishedPosts(input: {
    title: string;
    description: string;
    districtCode?: string | null;
    category?: string | null;
}): Promise<SimilarPostMatch[]> {
    const queryText = `${input.title.trim()}\n${input.description.trim()}`.slice(
        0,
        1500
    );

    const candidates = await prisma.post.findMany({
        where: {
            moderationStatus: "PUBLISHED",
            ...(input.districtCode?.trim()
                ? { districtCode: input.districtCode.trim() }
                : {}),
        },
        orderBy: [{ createdAt: "desc" }],
        take: 25,
        select: {
            id: true,
            title: true,
            description: true,
            category: true,
            stateName: true,
            districtName: true,
        },
    });

    if (candidates.length === 0) return [];

    const candidateTexts = candidates.map((c) =>
        `${c.title}\n${c.description}`.slice(0, 1500)
    );

    const embeddings = await fetchOllamaEmbeddings([
        queryText,
        ...candidateTexts,
    ]);

    if (embeddings) {
        const queryVec = embeddings[0];
        return candidates
            .map((c, idx) => ({
                id: c.id,
                title: c.title,
                category: c.category,
                stateName: c.stateName,
                districtName: c.districtName,
                similarity: Number(
                    cosineSimilarity(queryVec, embeddings[idx + 1]).toFixed(3)
                ),
                method: "embedding" as const,
            }))
            .filter((item) => item.similarity >= 0.62)
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, 3);
    }

    return candidates
        .map((c, idx) => ({
            id: c.id,
            title: c.title,
            category: c.category,
            stateName: c.stateName,
            districtName: c.districtName,
            similarity: Number(
                jaccardTokenSimilarity(queryText, candidateTexts[idx]).toFixed(3)
            ),
            method: "lexical" as const,
        }))
        .filter((item) => item.similarity >= 0.2)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 3);
}
