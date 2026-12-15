import { prisma } from "./prisma";

export type TrendSummaryResult = {
    summary: string;
    scopeLabel: string;
    postCount: number;
    citations: {
        id: string;
        title: string;
        category: string;
        districtName: string;
        stateName: string;
    }[];
    aiAvailable: boolean;
    model: string | null;
};

export async function generateTrendSummary(input: {
    stateCode?: string | null;
    districtCode?: string | null;
}): Promise<TrendSummaryResult> {
    const where = {
        moderationStatus: "PUBLISHED" as const,
        ...(input.stateCode?.trim()
            ? { stateCode: input.stateCode.trim() }
            : {}),
        ...(input.districtCode?.trim()
            ? { districtCode: input.districtCode.trim() }
            : {}),
    };

    const posts = await prisma.post.findMany({
        where,
        orderBy: [{ votes: { _count: "desc" } }, { createdAt: "desc" }],
        take: 15,
        select: {
            id: true,
            type: true,
            title: true,
            description: true,
            category: true,
            districtName: true,
            stateName: true,
            _count: { select: { votes: true } },
        },
    });

    const scopeLabel =
        posts.length > 0 && input.districtCode
            ? `${posts[0].districtName}, ${posts[0].stateName}`
            : posts.length > 0 && input.stateCode
              ? posts[0].stateName
              : "All India";

    if (posts.length === 0) {
        return {
            summary:
                "No published citizen submissions are available in this scope yet.",
            scopeLabel,
            postCount: 0,
            citations: [],
            aiAvailable: true,
            model: null,
        };
    }

    const citations = posts.map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        districtName: p.districtName,
        stateName: p.stateName,
    }));

    const evidenceText = posts
        .map(
            (p, idx) =>
                `[${idx + 1}] ID:${p.id} | ${p.type} | ${p.category} | ${p.districtName}, ${p.stateName} | Support:${p._count.votes}\nTitle: ${p.title}\nDetails: ${p.description.slice(0, 400)}`
        )
        .join("\n\n");

    const baseUrl = (
        process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434"
    ).replace(/\/+$/, "");
    const model = process.env.OLLAMA_MODEL?.trim() || "llama3.2";

    try {
        const res = await fetch(`${baseUrl}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(30_000),
            body: JSON.stringify({
                model,
                stream: false,
                options: { temperature: 0.2 },
                messages: [
                    {
                        role: "system",
                        content:
                            "Summarize the main civic themes across these citizen submissions in 3-5 concise bullet points. Cite post IDs like [ID: <id>]. Never invent statistics or treat citizen opinions as verified official facts.",
                    },
                    {
                        role: "user",
                        content: `Scope: ${scopeLabel}\n\nSubmissions:\n${evidenceText}`,
                    },
                ],
            }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as {
            message?: { content?: string };
        };
        const summary = json.message?.content?.trim();
        if (!summary) throw new Error("Empty summary");

        return {
            summary,
            scopeLabel,
            postCount: posts.length,
            citations,
            aiAvailable: true,
            model,
        };
    } catch {
        const topCategories = Array.from(
            new Set(posts.map((p) => p.category))
        ).slice(0, 4);
        return {
            summary: `Ollama AI is currently offline. Showing ${posts.length} published submissions in ${scopeLabel} covering: ${topCategories.join(", ")}.`,
            scopeLabel,
            postCount: posts.length,
            citations,
            aiAvailable: false,
            model: null,
        };
    }
}
