import { POST_CATEGORIES, POST_TYPES } from "./constants";
import { prisma } from "./prisma";
import type {
    PostType,
    RecommendedModerationAction,
    UrgencyLevel,
} from "../generated/prisma/client";

const ALLOWED_TYPES = new Set<string>(POST_TYPES.map((t) => t.value));
const ALLOWED_CATEGORIES = new Set<string>(POST_CATEGORIES);
const ALLOWED_URGENCY = new Set<string>(["LOW", "MEDIUM", "HIGH"]);
const ALLOWED_ACTIONS = new Set<string>([
    "APPROVE",
    "REVIEW",
    "REJECT",
    "HIDE",
]);
const ALLOWED_RISK_FLAGS = new Set<string>([
    "abusive_language",
    "harassment",
    "personal_info_doxxing",
    "spam",
    "threats",
    "unsupported_accusations",
    "sensitive_info",
]);

export type ValidatedAIAnalysis = {
    model: string;
    suggestedType: PostType;
    suggestedCategory: string;
    keywords: string[];
    geographicMentions: string[];
    urgency: UrgencyLevel;
    riskFlags: string[];
    recommendedAction: RecommendedModerationAction;
    rationale: string;
    latencyMs: number;
};

function sanitizeStringArray(value: unknown, maxItems = 8): string[] {
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    const out: string[] = [];

    for (const item of value) {
        if (typeof item !== "string") continue;
        const cleaned = item.trim().slice(0, 60);
        if (!cleaned || seen.has(cleaned.toLowerCase())) continue;
        seen.add(cleaned.toLowerCase());
        out.push(cleaned);
        if (out.length >= maxItems) break;
    }

    return out;
}

function validateAIResponse(
    raw: unknown,
    fallbackType: PostType,
    fallbackCategory: string,
    model: string,
    latencyMs: number
): ValidatedAIAnalysis {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("AI response was not a JSON object.");
    }

    const obj = raw as Record<string, unknown>;

    const rawType =
        typeof obj.suggestedType === "string"
            ? obj.suggestedType.trim().toUpperCase()
            : "";
    const suggestedType = (
        ALLOWED_TYPES.has(rawType) ? rawType : fallbackType
    ) as PostType;

    const rawCategory =
        typeof obj.suggestedCategory === "string"
            ? obj.suggestedCategory.trim()
            : "";
    const suggestedCategory = ALLOWED_CATEGORIES.has(rawCategory)
        ? rawCategory
        : fallbackCategory;

    const rawUrgency =
        typeof obj.urgency === "string"
            ? obj.urgency.trim().toUpperCase()
            : "";
    const urgency = (
        ALLOWED_URGENCY.has(rawUrgency) ? rawUrgency : "MEDIUM"
    ) as UrgencyLevel;

    const riskFlags = sanitizeStringArray(obj.riskFlags, 7).filter((flag) =>
        ALLOWED_RISK_FLAGS.has(flag)
    );

    const rawAction =
        typeof obj.recommendedAction === "string"
            ? obj.recommendedAction.trim().toUpperCase()
            : "";
    let recommendedAction = (
        ALLOWED_ACTIONS.has(rawAction) ? rawAction : "REVIEW"
    ) as RecommendedModerationAction;

    // High-risk flags always require human review or stronger action, never auto-APPROVE
    if (riskFlags.length > 0 && recommendedAction === "APPROVE") {
        recommendedAction = "REVIEW";
    }

    const keywords = sanitizeStringArray(obj.keywords, 8);
    const geographicMentions = sanitizeStringArray(obj.geographicMentions, 8);

    const rationale =
        typeof obj.rationale === "string" && obj.rationale.trim().length > 0
            ? obj.rationale.trim().slice(0, 800)
            : "Automated classification and moderation check completed.";

    return {
        model,
        suggestedType,
        suggestedCategory,
        keywords,
        geographicMentions,
        urgency,
        riskFlags,
        recommendedAction,
        rationale,
        latencyMs,
    };
}

export async function analyzePostWithOllama(input: {
    id: string;
    type: PostType;
    title: string;
    description: string;
    category: string;
    stateName: string;
    districtName: string;
    localBodyName: string | null;
}): Promise<ValidatedAIAnalysis> {
    const baseUrl = (
        process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434"
    ).replace(/\/+$/, "");
    const model = process.env.OLLAMA_MODEL?.trim() || "llama3.2";

    const systemPrompt = `You are a civic moderation and classification assistant for Voice Box of India, an independent citizen feedback platform.
Analyze the citizen post and return ONLY valid JSON matching this exact schema:
{
  "suggestedType": "COMPLAINT" | "SUGGESTION" | "APPRECIATION" | "PUBLIC_CONCERN",
  "suggestedCategory": one of ${JSON.stringify(POST_CATEGORIES)},
  "keywords": string[] (up to 6 concise keywords),
  "geographicMentions": string[] (places/landmarks/localities mentioned in the text),
  "urgency": "LOW" | "MEDIUM" | "HIGH",
  "riskFlags": string[] (zero or more of: "abusive_language", "harassment", "personal_info_doxxing", "spam", "threats", "unsupported_accusations", "sensitive_info"),
  "recommendedAction": "APPROVE" | "REVIEW" | "REJECT" | "HIDE",
  "rationale": string (1-2 concise sentences explaining classification and moderation recommendation)
}
Rules:
- Never claim citizen allegations are true or false.
- Flag personal phone numbers, home addresses, Aadhaar/ID numbers, or named private individuals as "personal_info_doxxing".
- Recommend "REVIEW" whenever uncertain or when riskFlags is non-empty.`;

    const userPrompt = JSON.stringify({
        submittedType: input.type,
        submittedCategory: input.category,
        location: [input.localBodyName, input.districtName, input.stateName]
            .filter(Boolean)
            .join(", "),
        title: input.title,
        description: input.description,
    });

    const startedAt = Date.now();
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
                { role: "user", content: userPrompt },
            ],
        }),
    });

    if (!response.ok) {
        throw new Error(
            `Ollama service returned HTTP ${response.status}. Ensure Ollama is running and model "${model}" is pulled.`
        );
    }

    const payload = (await response.json()) as {
        message?: { content?: string };
    };
    const content = payload.message?.content;
    if (!content) {
        throw new Error("Ollama returned an empty response.");
    }

    let parsedJson: unknown;
    try {
        parsedJson = JSON.parse(content);
    } catch {
        throw new Error("Ollama returned invalid JSON.");
    }

    const latencyMs = Math.max(1, Date.now() - startedAt);

    return validateAIResponse(
        parsedJson,
        input.type,
        input.category,
        model,
        latencyMs
    );
}

export async function runAndPersistPostAnalysis(postId: string) {
    const post = await prisma.post.findUnique({
        where: { id: postId },
    });

    if (!post) {
        return { ok: false as const, status: 404, message: "Post not found." };
    }

    const analysis = await analyzePostWithOllama({
        id: post.id,
        type: post.type,
        title: post.title,
        description: post.description,
        category: post.category,
        stateName: post.stateName,
        districtName: post.districtName,
        localBodyName: post.localBodyName,
    });

    const saved = await prisma.aIAnalysis.upsert({
        where: { postId: post.id },
        create: {
            postId: post.id,
            ...analysis,
        },
        update: {
            ...analysis,
        },
    });

    return { ok: true as const, data: saved };
}
