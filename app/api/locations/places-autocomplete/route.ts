import { NextResponse } from "next/server";
import { geocodeAddress } from "../../../lib/geocoding";
import { checkRateLimit, getClientKey } from "../../../lib/rate-limit";

type GoogleAutocompletePrediction = {
    place_id?: string;
    description?: string;
    structured_formatting?: {
        main_text?: string;
        secondary_text?: string;
    };
};

type GoogleAutocompleteResponse = {
    status?: string;
    error_message?: string;
    predictions?: GoogleAutocompletePrediction[];
};

function encodeOsmPlaceId(payload: {
    formattedAddress: string;
    latitude: number;
    longitude: number;
    areaName: string | null;
    district: string | null;
    state: string | null;
    pinCode: string | null;
}): string {
    const encoded = Buffer.from(JSON.stringify(payload), "utf-8").toString(
        "base64url"
    );
    return `osm:${encoded}`;
}

export async function GET(request: Request) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "places-autocomplete"),
        40,
        60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many address autocomplete requests. Please wait.",
            },
            { status: 429 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);
        const input = searchParams.get("input")?.trim() ?? "";
        const sessionToken = searchParams.get("sessionToken")?.trim() ?? "";

        if (input.length < 3 || input.length > 200) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Address search input must be between 3 and 200 characters.",
                },
                { status: 400 }
            );
        }

        const apiKey =
            process.env.GOOGLE_MAPS_API_KEY?.trim() ||
            process.env.GOOGLE_PLACES_API_KEY?.trim();

        // Free OpenStreetMap Nominatim fallback when GOOGLE_MAPS_API_KEY is not configured
        if (!apiKey) {
            const osmResults = await geocodeAddress(input);
            const predictions = osmResults.map((item) => {
                const parts = item.displayName.split(",").map((p) => p.trim());
                const mainText = parts[0] || item.displayName;
                const secondaryText = parts.slice(1).join(", ");
                return {
                    placeId: encodeOsmPlaceId({
                        formattedAddress: item.displayName,
                        latitude: item.latitude,
                        longitude: item.longitude,
                        areaName: item.areaName,
                        district: item.district,
                        state: item.state,
                        pinCode: item.pinCode,
                    }),
                    description: item.displayName,
                    mainText,
                    secondaryText,
                };
            });

            return NextResponse.json({
                success: true,
                provider: "openstreetmap",
                data: predictions,
            });
        }

        const params = new URLSearchParams({
            input,
            components: "country:in",
            key: apiKey,
        });
        if (sessionToken) {
            params.set("sessiontoken", sessionToken);
        }

        const response = await fetch(
            `https://maps.googleapis.com/maps/api/place/autocomplete/json?${params.toString()}`,
            { signal: AbortSignal.timeout(8_000) }
        );

        if (!response.ok) {
            throw new Error(`Google Places API HTTP ${response.status}`);
        }

        const json = (await response.json()) as GoogleAutocompleteResponse;

        if (json.status !== "OK" && json.status !== "ZERO_RESULTS") {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        json.error_message ||
                        `Google Places Autocomplete error: ${json.status ?? "UNKNOWN"}`,
                },
                { status: 502 }
            );
        }

        const predictions = (json.predictions ?? [])
            .filter((p) => p.place_id && p.description)
            .map((p) => ({
                placeId: p.place_id as string,
                description: p.description as string,
                mainText:
                    p.structured_formatting?.main_text ??
                    (p.description as string),
                secondaryText: p.structured_formatting?.secondary_text ?? "",
            }));

        return NextResponse.json({
            success: true,
            provider: "google",
            data: predictions,
        });
    } catch (error) {
        if (
            error instanceof Error &&
            "digest" in error &&
            error.digest === "NEXT_PRERENDER_INTERRUPTED"
        ) {
            throw error;
        }
        console.error("GET /api/locations/places-autocomplete error:", error);
        return NextResponse.json(
            {
                success: false,
                message:
                    "Address autocomplete service is temporarily unavailable.",
            },
            { status: 503 }
        );
    }
}
