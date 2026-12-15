import { NextResponse } from "next/server";
import { generateTrendSummary } from "../../../lib/summaries";
import { checkRateLimit, getClientKey } from "../../../lib/rate-limit";

export async function POST(request: Request) {
    const limit = checkRateLimit(
        getClientKey(request, "dashboard-summary"),
        10,
        60_000
    );
    if (!limit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many summary requests. Please wait a moment.",
            },
            { status: 429 }
        );
    }

    try {
        let body: Record<string, unknown> = {};
        try {
            const parsed = await request.json();
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                body = parsed as Record<string, unknown>;
            }
        } catch {
            // Optional body
        }

        const stateCode =
            typeof body.stateCode === "string"
                ? body.stateCode.trim() || null
                : null;
        const districtCode =
            typeof body.districtCode === "string"
                ? body.districtCode.trim() || null
                : null;

        const result = await generateTrendSummary({
            stateCode,
            districtCode,
        });

        return NextResponse.json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error("POST /api/dashboard/summarize error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to generate trend summary." },
            { status: 500 }
        );
    }
}
