import { prisma } from "./prisma";

export const SUPPORTED_LANGUAGES = {
    en: "English",
    hi: "Hindi",
    mr: "Marathi",
} as const;

export type TargetLanguageCode = keyof typeof SUPPORTED_LANGUAGES;

export function isSupportedLanguage(
    value: string
): value is TargetLanguageCode {
    return value in SUPPORTED_LANGUAGES;
}

export async function translatePublishedPost(
    postId: string,
    targetLanguage: TargetLanguageCode
) {
    const post = await prisma.post.findFirst({
        where: { id: postId, moderationStatus: "PUBLISHED" },
        select: {
            id: true,
            title: true,
            description: true,
        },
    });

    if (!post) {
        return { ok: false as const, status: 404, message: "Post not found." };
    }

    const cached = await prisma.translation.findUnique({
        where: {
            postId_targetLanguage: {
                postId: post.id,
                targetLanguage,
            },
        },
    });

    if (cached) {
        return { ok: true as const, data: cached };
    }

    const baseUrl = (
        process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434"
    ).replace(/\/+$/, "");
    const model = process.env.OLLAMA_MODEL?.trim() || "llama3.2";
    const languageName = SUPPORTED_LANGUAGES[targetLanguage];

    const systemPrompt = `You are a neutral civic translator for Voice Box of India.
Detect the source language of the citizen post and translate the title and description accurately into ${languageName}.
Return ONLY valid JSON matching:
{
  "detectedSource": string (e.g. "English", "Hindi", "Marathi", "Mixed"),
  "translatedTitle": string,
  "translatedBody": string
}
Preserve meaning faithfully without adding, removing, or editorializing facts.`;

    const response = await fetch(`${baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
            model,
            stream: false,
            format: "json",
            options: { temperature: 0.1 },
            messages: [
                { role: "system", content: systemPrompt },
                {
                    role: "user",
                    content: JSON.stringify({
                        title: post.title,
                        description: post.description,
                    }),
                },
            ],
        }),
    });

    if (!response.ok) {
        return {
            ok: false as const,
            status: 503,
            message: `Translation service unavailable (Ollama HTTP ${response.status}).`,
        };
    }

    const payload = (await response.json()) as {
        message?: { content?: string };
    };
    const content = payload.message?.content;
    if (!content) {
        return {
            ok: false as const,
            status: 502,
            message: "Translation service returned an empty response.",
        };
    }

    let parsed: Record<string, unknown>;
    try {
        parsed = JSON.parse(content) as Record<string, unknown>;
    } catch {
        return {
            ok: false as const,
            status: 502,
            message: "Translation service returned invalid JSON.",
        };
    }

    const detectedSource =
        typeof parsed.detectedSource === "string" &&
        parsed.detectedSource.trim()
            ? parsed.detectedSource.trim().slice(0, 40)
            : "Unknown";
    const translatedTitle =
        typeof parsed.translatedTitle === "string" &&
        parsed.translatedTitle.trim()
            ? parsed.translatedTitle.trim().slice(0, 200)
            : post.title;
    const translatedBody =
        typeof parsed.translatedBody === "string" &&
        parsed.translatedBody.trim()
            ? parsed.translatedBody.trim()
            : post.description;

    const saved = await prisma.translation.upsert({
        where: {
            postId_targetLanguage: {
                postId: post.id,
                targetLanguage,
            },
        },
        create: {
            postId: post.id,
            targetLanguage,
            detectedSource,
            translatedTitle,
            translatedBody,
            model,
        },
        update: {
            detectedSource,
            translatedTitle,
            translatedBody,
            model,
        },
    });

    return { ok: true as const, data: saved };
}
