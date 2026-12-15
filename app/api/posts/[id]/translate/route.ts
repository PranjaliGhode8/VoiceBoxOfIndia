import { NextResponse } from "next/server";
import {
    isSupportedLanguage,
    translatePublishedPost,
} from "../../../../lib/translation";

export async function POST(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const cleanId = id.trim();

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid JSON request body." },
                { status: 400 }
            );
        }

        const targetLanguage =
            body &&
            typeof body === "object" &&
            "targetLanguage" in body &&
            typeof (body as { targetLanguage: unknown }).targetLanguage ===
                "string"
                ? (body as { targetLanguage: string }).targetLanguage.trim()
                : "";

        if (!isSupportedLanguage(targetLanguage)) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Supported languages are en, hi, and mr.",
                },
                { status: 400 }
            );
        }

        const result = await translatePublishedPost(cleanId, targetLanguage);
        if (!result.ok) {
            return NextResponse.json(
                { success: false, message: result.message },
                { status: result.status }
            );
        }

        return NextResponse.json({
            success: true,
            data: result.data,
        });
    } catch (error) {
        console.error("POST /api/posts/[id]/translate error:", error);
        return NextResponse.json(
            {
                success: false,
                message: "Translation service is currently unavailable.",
            },
            { status: 503 }
        );
    }
}
