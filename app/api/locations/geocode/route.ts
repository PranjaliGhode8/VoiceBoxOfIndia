import { NextResponse } from "next/server";
import { geocodeAddress } from "../../../lib/geocoding";
import { checkRateLimit, getClientKey } from "../../../lib/rate-limit";

export async function GET(request: Request) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "geocode"),
        20,
        60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many map search requests. Please wait a moment.",
            },
            { status: 429 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);
        const q = searchParams.get("q")?.trim() ?? "";

        if (q.length < 3 || q.length > 200) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Search query must be between 3 and 200 characters.",
                },
                { status: 400 }
            );
        }

        const results = await geocodeAddress(q);
        return NextResponse.json({
            success: true,
            count: results.length,
            data: results,
        });
    } catch (error) {
        if (
            error instanceof Error &&
            "digest" in error &&
            error.digest === "NEXT_PRERENDER_INTERRUPTED"
        ) {
            throw error;
        }
        console.error("GET /api/locations/geocode error:", error);
        return NextResponse.json(
            {
                success: false,
                message:
                    "Address search service is temporarily unavailable. You can still drop a pin on the map.",
            },
            { status: 503 }
        );
    }
}
