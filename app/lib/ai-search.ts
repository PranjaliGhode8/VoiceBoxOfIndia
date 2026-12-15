import {
    POST_CATEGORIES,
    POST_TYPES,
    SETTLEMENT_TYPES,
} from "./constants.ts";
import { getDistricts, getStates } from "./locations.ts";

export type ParsedNaturalSearch = {
    q: string | null;
    type: string | null;
    category: string | null;
    stateCode: string | null;
    districtCode: string | null;
    settlementType: string | null;
    usedAi: boolean;
};

const ALLOWED_TYPES = new Set<string>(POST_TYPES.map((t) => t.value));
const ALLOWED_CATEGORIES = new Set<string>(POST_CATEGORIES);
const ALLOWED_SETTLEMENTS = new Set<string>(SETTLEMENT_TYPES);

export function deterministicSearchFallback(
    query: string,
    states: { code: string; name: string }[],
    districts: { code: string; name: string; stateCode: string }[]
): ParsedNaturalSearch {
    const lower = query.toLowerCase();

    let type: string | null = null;
    if (/\b(complaint|complaints|problem|broken|issue)\b/.test(lower)) {
        type = "COMPLAINT";
    } else if (/\b(suggest|suggestion|idea|improve)\b/.test(lower)) {
        type = "SUGGESTION";
    } else if (/\b(appreciate|appreciation|thank|good work)\b/.test(lower)) {
        type = "APPRECIATION";
    } else if (/\b(concern|concerns|safety|warning)\b/.test(lower)) {
        type = "PUBLIC_CONCERN";
    }

    let category: string | null = null;
    for (const cat of POST_CATEGORIES) {
        const keywords = cat.toLowerCase().split(/\s+and\s+|\s+/);
        if (keywords.some((kw) => kw.length >= 4 && lower.includes(kw))) {
            category = cat;
            break;
        }
    }

    let settlementType: string | null = null;
    if (/\burban\b/.test(lower)) settlementType = "URBAN";
    else if (/\brural\b/.test(lower)) settlementType = "RURAL";

    let stateCode: string | null = null;
    for (const s of states) {
        if (lower.includes(s.name.toLowerCase())) {
            stateCode = s.code;
            break;
        }
    }

    let districtCode: string | null = null;
    for (const d of districts) {
        if (stateCode && d.stateCode !== stateCode) continue;
        if (d.name.length >= 4 && lower.includes(d.name.toLowerCase())) {
            districtCode = d.code;
            if (!stateCode) stateCode = d.stateCode;
            break;
        }
    }

    return {
        q:
            !type && !category && !stateCode && !districtCode
                ? query.trim()
                : null,
        type,
        category,
        stateCode,
        districtCode,
        settlementType,
        usedAi: false,
    };
}

export async function parseNaturalLanguageSearch(
    query: string
): Promise<ParsedNaturalSearch> {
    const [states, districts] = await Promise.all([
        getStates(),
        getDistricts(),
    ]);

    const fallback = deterministicSearchFallback(query, states, districts);

    const baseUrl = (
        process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434"
    ).replace(/\/+$/, "");
    const model = process.env.OLLAMA_MODEL?.trim() || "llama3.2";

    const systemPrompt = `Convert a citizen's natural-language civic search query into structured filter JSON.
Return ONLY valid JSON:
{
  "q": string | null (remaining search keywords, or null),
  "type": "COMPLAINT" | "SUGGESTION" | "APPRECIATION" | "PUBLIC_CONCERN" | null,
  "category": one of ${JSON.stringify(POST_CATEGORIES)} | null,
  "stateName": string | null,
  "districtName": string | null,
  "settlementType": "URBAN" | "RURAL" | null
}`;

    try {
        const res = await fetch(`${baseUrl}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(12_000),
            body: JSON.stringify({
                model,
                stream: false,
                format: "json",
                options: { temperature: 0 },
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: query },
                ],
            }),
        });

        if (!res.ok) return fallback;
        const payload = (await res.json()) as {
            message?: { content?: string };
        };
        if (!payload.message?.content) return fallback;

        const parsed = JSON.parse(payload.message.content) as Record<
            string,
            unknown
        >;

        const type =
            typeof parsed.type === "string" &&
            ALLOWED_TYPES.has(parsed.type.trim().toUpperCase())
                ? parsed.type.trim().toUpperCase()
                : fallback.type;

        const category =
            typeof parsed.category === "string" &&
            ALLOWED_CATEGORIES.has(parsed.category.trim())
                ? parsed.category.trim()
                : fallback.category;

        const settlementType =
            typeof parsed.settlementType === "string" &&
            ALLOWED_SETTLEMENTS.has(parsed.settlementType.trim().toUpperCase())
                ? parsed.settlementType.trim().toUpperCase()
                : fallback.settlementType;

        let stateCode = fallback.stateCode;
        if (typeof parsed.stateName === "string" && parsed.stateName.trim()) {
            const match = states.find(
                (s) =>
                    s.name.toLowerCase() ===
                    parsed.stateName!.toString().trim().toLowerCase()
            );
            if (match) stateCode = match.code;
        }

        let districtCode = fallback.districtCode;
        if (
            typeof parsed.districtName === "string" &&
            parsed.districtName.trim()
        ) {
            const match = districts.find(
                (d) =>
                    d.name.toLowerCase() ===
                        parsed.districtName!.toString().trim().toLowerCase() &&
                    (!stateCode || d.stateCode === stateCode)
            );
            if (match) {
                districtCode = match.code;
                if (!stateCode) stateCode = match.stateCode;
            }
        }

        const q =
            typeof parsed.q === "string" && parsed.q.trim()
                ? parsed.q.trim().slice(0, 100)
                : null;

        return {
            q,
            type,
            category,
            stateCode,
            districtCode,
            settlementType,
            usedAi: true,
        };
    } catch {
        return fallback;
    }
}
