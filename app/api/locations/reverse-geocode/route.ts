import { NextResponse } from "next/server";
import { reverseGeocodeCoords } from "../../../lib/geocoding";
import { checkRateLimit, getClientKey } from "../../../lib/rate-limit";

export async function GET(request: Request) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "reverse-geocode"),
        20,
        60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many reverse-geocode requests. Please wait a moment.",
            },
            { status: 429 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);
        const lat = Number(searchParams.get("lat"));
        const lng = Number(searchParams.get("lng"));

        if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            lat < 5 ||
            lat > 38 ||
            lng < 67 ||
            lng > 99
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Coordinates must be valid coordinates within India.",
                },
                { status: 400 }
            );
        }

        const result = await reverseGeocodeCoords(lat, lng);
        return NextResponse.json({
            success: true,
            data: result,
        });
    } catch (error) {
        if (
            error instanceof Error &&
            "digest" in error &&
            error.digest === "NEXT_PRERENDER_INTERRUPTED"
        ) {
            throw error;
        }
        console.error("GET /api/locations/reverse-geocode error:", error);
        return NextResponse.json(
            {
                success: false,
                message:
                    "Reverse geocoding is temporarily unavailable; your exact pin coordinates are still preserved.",
            },
            { status: 503 }
        );
    }
}
