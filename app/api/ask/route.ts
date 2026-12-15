import { NextResponse } from "next/server";
import { askYourCity } from "../../lib/rag";
import { checkRateLimit, getClientKey } from "../../lib/rate-limit";

export async function POST(request: Request) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "ask-city"),
        15,
        60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many questions. Please wait a moment.",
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

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json(
                { success: false, message: "Invalid request body." },
                { status: 400 }
            );
        }

        const payload = body as Record<string, unknown>;
        const question =
            typeof payload.question === "string" ? payload.question.trim() : "";

        if (question.length < 4 || question.length > 500) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Question must be between 4 and 500 characters.",
                },
                { status: 400 }
            );
        }

        const stateCode =
            typeof payload.stateCode === "string"
                ? payload.stateCode.trim() || null
                : null;
        const districtCode =
            typeof payload.districtCode === "string"
                ? payload.districtCode.trim() || null
                : null;

        const result = await askYourCity({
            question,
            stateCode,
            districtCode,
        });

        return NextResponse.json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error("POST /api/ask error:", error);
        return NextResponse.json(
            {
                success: false,
                message: "Unable to process your question right now.",
            },
            { status: 500 }
        );
    }
}
