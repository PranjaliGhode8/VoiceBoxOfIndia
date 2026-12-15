import { NextResponse } from "next/server";
import { parseNaturalLanguageSearch } from "../../../lib/ai-search";
import { checkRateLimit, getClientKey } from "../../../lib/rate-limit";

export async function POST(request: Request) {
    const limit = checkRateLimit(
        getClientKey(request, "natural-search"),
        30,
        60_000
    );
    if (!limit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many search requests. Please wait a moment.",
            },
            { status: 429 }
        );
    }

    try {
        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid JSON request body." },
                { status: 400 }
            );
        }

        const query =
            body &&
            typeof body === "object" &&
            "query" in body &&
            typeof (body as { query: unknown }).query === "string"
                ? (body as { query: string }).query.trim()
                : "";

        if (query.length < 3 || query.length > 300) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Search query must be between 3 and 300 characters.",
                },
                { status: 400 }
            );
        }

        const parsed = await parseNaturalLanguageSearch(query);

        return NextResponse.json({
            success: true,
            data: parsed,
        });
    } catch (error) {
        console.error("POST /api/search/natural error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to parse search query." },
            { status: 500 }
        );
    }
}
