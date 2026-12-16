import { NextResponse } from "next/server";
import { checkRateLimit, getClientKey } from "../../../lib/rate-limit";

type GoogleAddressComponent = {
    long_name?: string;
    short_name?: string;
    types?: string[];
};

type GooglePlaceDetailsResponse = {
    status?: string;
    error_message?: string;
    result?: {
        place_id?: string;
        name?: string;
        formatted_address?: string;
        geometry?: {
            location?: {
                lat?: number;
                lng?: number;
            };
        };
        address_components?: GoogleAddressComponent[];
    };
};

type OsmPlacePayload = {
    formattedAddress?: string;
    latitude?: number;
    longitude?: number;
    areaName?: string | null;
    district?: string | null;
    state?: string | null;
    pinCode?: string | null;
};

function findComponent(
    components: GoogleAddressComponent[],
    typesToMatch: string[]
): string | null {
    for (const targetType of typesToMatch) {
        const match = components.find((c) => c.types?.includes(targetType));
        if (match?.long_name?.trim()) {
            return match.long_name.trim();
        }
    }
    return null;
}

export async function GET(request: Request) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "place-details"),
        40,
        60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many place detail requests. Please wait.",
            },
            { status: 429 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);
        const placeId = searchParams.get("placeId")?.trim() ?? "";
        const sessionToken = searchParams.get("sessionToken")?.trim() ?? "";

        if (!placeId || placeId.length > 2048) {
            return NextResponse.json(
                { success: false, message: "Valid placeId is required." },
                { status: 400 }
            );
        }

        // Handle OpenStreetMap Nominatim fallback placeId
        if (placeId.startsWith("osm:")) {
            try {
                const decoded = JSON.parse(
                    Buffer.from(placeId.slice(4), "base64url").toString("utf-8")
                ) as OsmPlacePayload;

                const formattedAddress = decoded.formattedAddress?.trim() ?? "";
                const lat = decoded.latitude;
                const lng = decoded.longitude;

                if (
                    !formattedAddress ||
                    typeof lat !== "number" ||
                    typeof lng !== "number" ||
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
                                "Selected address does not have valid India coordinates.",
                        },
                        { status: 400 }
                    );
                }

                return NextResponse.json({
                    success: true,
                    data: {
                        placeId: `osm:${lat.toFixed(6)},${lng.toFixed(6)}`,
                        formattedAddress,
                        latitude: lat,
                        longitude: lng,
                        areaName: decoded.areaName ?? null,
                        district: decoded.district ?? null,
                        state: decoded.state ?? null,
                        pinCode: decoded.pinCode ?? null,
                    },
                });
            } catch {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Invalid address selection token.",
                    },
                    { status: 400 }
                );
            }
        }

        const apiKey =
            process.env.GOOGLE_MAPS_API_KEY?.trim() ||
            process.env.GOOGLE_PLACES_API_KEY?.trim();

        if (!apiKey) {
            return NextResponse.json(
                {
                    success: false,
                    code: "MISSING_API_KEY",
                    message:
                        "Google Places API key is not configured. Set GOOGLE_MAPS_API_KEY in environment variables.",
                },
                { status: 503 }
            );
        }

        const params = new URLSearchParams({
            place_id: placeId,
            fields: "place_id,name,formatted_address,geometry,address_components",
            key: apiKey,
        });
        if (sessionToken) {
            params.set("sessiontoken", sessionToken);
        }

        const response = await fetch(
            `https://maps.googleapis.com/maps/api/place/details/json?${params.toString()}`,
            { signal: AbortSignal.timeout(8_000) }
        );

        if (!response.ok) {
            throw new Error(`Google Place Details HTTP ${response.status}`);
        }

        const json = (await response.json()) as GooglePlaceDetailsResponse;

        if (json.status !== "OK" || !json.result) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        json.error_message ||
                        `Unable to verify selected place (${json.status ?? "ERROR"}).`,
                },
                { status: 400 }
            );
        }

        const formattedAddress = json.result.formatted_address?.trim() ?? "";
        const lat = json.result.geometry?.location?.lat;
        const lng = json.result.geometry?.location?.lng;

        if (
            !formattedAddress ||
            typeof lat !== "number" ||
            typeof lng !== "number" ||
            !Number.isFinite(lat) ||
            !Number.isFinite(lng)
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Selected place does not have a valid formatted address and coordinates.",
                },
                { status: 400 }
            );
        }

        if (lat < 5 || lat > 38 || lng < 67 || lng > 99) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Selected location must be within India.",
                },
                { status: 400 }
            );
        }

        const components = json.result.address_components ?? [];
        const rawPin = findComponent(components, ["postal_code"]);
        const pinCode =
            rawPin && /^\d{6}$/.test(rawPin.replace(/\s+/g, ""))
                ? rawPin.replace(/\s+/g, "")
                : null;

        const areaName = findComponent(components, [
            "sublocality_level_2",
            "sublocality_level_1",
            "sublocality",
            "neighborhood",
            "locality",
        ]);
        const district = findComponent(components, [
            "administrative_area_level_2",
            "administrative_area_level_3",
            "locality",
        ]);
        const state = findComponent(components, ["administrative_area_level_1"]);

        return NextResponse.json({
            success: true,
            data: {
                placeId: json.result.place_id ?? placeId,
                formattedAddress,
                latitude: lat,
                longitude: lng,
                areaName,
                district,
                state,
                pinCode,
            },
        });
    } catch (error) {
        if (
            error instanceof Error &&
            "digest" in error &&
            error.digest === "NEXT_PRERENDER_INTERRUPTED"
        ) {
            throw error;
        }
        console.error("GET /api/locations/place-details error:", error);
        return NextResponse.json(
            {
                success: false,
                message: "Place Details service is temporarily unavailable.",
            },
            { status: 503 }
        );
    }
}
