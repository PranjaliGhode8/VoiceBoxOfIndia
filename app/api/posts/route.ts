import { NextResponse } from "next/server";
import { prisma } from "../../lib/prisma";
import { getPublishedPosts } from "../../lib/posts";
import { checkRateLimit, getClientKey } from "../../lib/rate-limit";
import {
    attachVoterCookie,
    getExistingVoterToken,
    getOrCreateVoterToken,
} from "../../lib/voter";
import {
    DESCRIPTION_MAX_LENGTH,
    DESCRIPTION_MIN_LENGTH,
    POST_CATEGORIES,
    POST_TYPES,
    SETTLEMENT_TYPES,
    TITLE_MAX_LENGTH,
    TITLE_MIN_LENGTH,
    type SettlementTypeValue,
} from "../../lib/constants";
import { validateAndNormalizeLocation } from "../../lib/locations";
import type {
    LocationSource,
    PostType,
    SettlementType,
} from "../../generated/prisma/client";

const allowedTypes = new Set<string>(POST_TYPES.map((t) => t.value));
const allowedCategories = new Set<string>(POST_CATEGORIES);
const allowedSettlementTypes = new Set<string>(SETTLEMENT_TYPES);
const allowedLocationSources = new Set<string>([
    "GPS",
    "SEARCH",
    "MANUAL_PIN",
    "MANUAL_TEXT",
]);

function cleanString(value: unknown): string | null {
    if (typeof value !== "string") return null;

    const cleaned = value.trim();
    return cleaned.length > 0 ? cleaned : null;
}

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const page = Number(searchParams.get("page") ?? "1");
        const limit = Number(searchParams.get("limit") ?? "12");

        const rawTypes = searchParams.get("types");
        const types = rawTypes
            ? rawTypes
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean)
            : null;

        const viewerToken = await getExistingVoterToken();
        const result = await getPublishedPosts(
            {
                page: Number.isFinite(page) ? page : 1,
                limit: Number.isFinite(limit) ? limit : 12,
                q: searchParams.get("q"),
                type: searchParams.get("type"),
                types,
                category: searchParams.get("category"),
                stateCode: searchParams.get("stateCode"),
                districtCode: searchParams.get("districtCode"),
                settlementType: searchParams.get("settlementType"),
                sort: searchParams.get("sort"),
            },
            viewerToken
        );

        return NextResponse.json({
            success: true,
            data: result.items,
            pagination: result.pagination,
        });
    } catch (error) {
        if (
            error instanceof Error &&
            "digest" in error &&
            error.digest === "NEXT_PRERENDER_INTERRUPTED"
        ) {
            throw error;
        }

        console.error("GET /api/posts error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Unable to load posts. Please try again.",
            },
            { status: 500 }
        );
    }
}

export async function POST(request: Request) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "create-post"),
        10,
        60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message:
                    "Too many submissions in a short time. Please try again shortly.",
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

        const type = cleanString(payload.type);
        const title = cleanString(payload.title);
        const description = cleanString(payload.description);
        const category = cleanString(payload.category);

        const stateCode = cleanString(payload.stateCode);
        const districtCode = cleanString(payload.districtCode);

        if (!type || !title || !description || !category) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Please provide post type, title, description, and category.",
                },
                { status: 400 }
            );
        }

        if (!stateCode || !districtCode) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Please select both a state/UT and a district.",
                },
                { status: 400 }
            );
        }

        if (!allowedTypes.has(type)) {
            return NextResponse.json(
                { success: false, message: "Invalid post type." },
                { status: 400 }
            );
        }

        if (!allowedCategories.has(category)) {
            return NextResponse.json(
                { success: false, message: "Invalid category selection." },
                { status: 400 }
            );
        }

        if (
            title.length < TITLE_MIN_LENGTH ||
            title.length > TITLE_MAX_LENGTH
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: `Title must be between ${TITLE_MIN_LENGTH} and ${TITLE_MAX_LENGTH} characters.`,
                },
                { status: 400 }
            );
        }

        if (
            description.length < DESCRIPTION_MIN_LENGTH ||
            description.length > DESCRIPTION_MAX_LENGTH
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: `Description must be between ${DESCRIPTION_MIN_LENGTH} and ${DESCRIPTION_MAX_LENGTH} characters.`,
                },
                { status: 400 }
            );
        }

        const settlementType = cleanString(payload.settlementType);
        if (settlementType && !allowedSettlementTypes.has(settlementType)) {
            return NextResponse.json(
                { success: false, message: "Invalid settlement type." },
                { status: 400 }
            );
        }

        const subdistrictCode = cleanString(payload.subdistrictCode);
        const localBodyCode = cleanString(payload.localBodyCode);
        const villageCode = cleanString(payload.villageCode);
        const pinCode = cleanString(payload.pinCode);
        const localityName = cleanString(payload.localityName);
        const areaName = cleanString(payload.areaName) ?? localityName;
        const areaCode = cleanString(payload.areaCode);
        const postOfficeName = cleanString(payload.postOfficeName);
        const streetAddress = cleanString(payload.streetAddress);
        const landmark = cleanString(payload.landmark);
        const detectedAddress = cleanString(payload.detectedAddress);
        const placeId = cleanString(payload.placeId);
        const rawLocationSource = cleanString(payload.locationSource);
        const isManualLocality = payload.isManualLocality === true;
        const rawImageUrl = cleanString(payload.imageUrl);

        let imageUrl: string | null = null;
        if (rawImageUrl) {
            if (
                !/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
                    rawImageUrl
                )
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message:
                            "Picture must be a valid JPEG, PNG, or WebP image.",
                    },
                    { status: 400 }
                );
            }
            // Limit encoded image size (~2.8 MB base64 ~= 2 MB binary)
            if (rawImageUrl.length > 2_800_000) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Picture size must be 2 MB or smaller.",
                    },
                    { status: 400 }
                );
            }
            imageUrl = rawImageUrl;
        }

        const requiresStrictEvidence =
            type === "COMPLAINT" || type === "PUBLIC_CONCERN";

        if (requiresStrictEvidence) {
            if (!imageUrl) {
                return NextResponse.json(
                    {
                        success: false,
                        message:
                            "A picture is required to raise a complaint or public concern.",
                    },
                    { status: 400 }
                );
            }
            if (
                !placeId ||
                !detectedAddress ||
                payload.latitude === null ||
                payload.latitude === undefined ||
                payload.longitude === null ||
                payload.longitude === undefined
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message:
                            "A verified map location selected from Google Places Autocomplete is required.",
                    },
                    { status: 400 }
                );
            }
        }

        if (
            rawLocationSource &&
            !allowedLocationSources.has(rawLocationSource)
        ) {
            return NextResponse.json(
                { success: false, message: "Invalid location source." },
                { status: 400 }
            );
        }

        const rawAccuracy = payload.locationAccuracy;
        let locationAccuracy: number | null = null;
        if (
            rawAccuracy !== null &&
            rawAccuracy !== undefined &&
            rawAccuracy !== ""
        ) {
            const parsedAcc = Number(rawAccuracy);
            if (!Number.isFinite(parsedAcc) || parsedAcc < 0 || parsedAcc > 100000) {
                return NextResponse.json(
                    {
                        success: false,
                        message: "Location accuracy must be a valid positive number.",
                    },
                    { status: 400 }
                );
            }
            locationAccuracy = parsedAcc;
        }

        if (pinCode && !/^\d{6}$/.test(pinCode)) {
            return NextResponse.json(
                {
                    success: false,
                    message: "PIN code must be a valid 6-digit Indian PIN code.",
                },
                { status: 400 }
            );
        }

        if (localityName && localityName.length > 150) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Locality name must be 150 characters or fewer.",
                },
                { status: 400 }
            );
        }

        if (streetAddress && streetAddress.length > 200) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Street or road must be 200 characters or fewer.",
                },
                { status: 400 }
            );
        }

        let latitude: number | null = null;
        let longitude: number | null = null;
        const hasLat =
            payload.latitude !== null &&
            payload.latitude !== undefined &&
            payload.latitude !== "";
        const hasLng =
            payload.longitude !== null &&
            payload.longitude !== undefined &&
            payload.longitude !== "";

        if (hasLat !== hasLng) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Please provide both latitude and longitude, or leave both empty.",
                },
                { status: 400 }
            );
        }

        if (hasLat && hasLng) {
            const parsedLat = Number(payload.latitude);
            const parsedLng = Number(payload.longitude);
            if (
                !Number.isFinite(parsedLat) ||
                !Number.isFinite(parsedLng) ||
                parsedLat < 5 ||
                parsedLat > 38 ||
                parsedLng < 67 ||
                parsedLng > 99
            ) {
                return NextResponse.json(
                    {
                        success: false,
                        message:
                            "Coordinates must be valid approximate coordinates within India.",
                    },
                    { status: 400 }
                );
            }
            // Preserve user-selected coordinates if provided
            latitude = parsedLat;
            longitude = parsedLng;
        }

        const locationResult = await validateAndNormalizeLocation({
            stateCode,
            districtCode,
            settlementType: settlementType
                ? (settlementType as SettlementTypeValue)
                : null,
            subdistrictCode,
            localBodyCode,
            villageCode,
        });

        if (!locationResult.ok) {
            return NextResponse.json(
                { success: false, message: locationResult.message },
                { status: 400 }
            );
        }

        const loc = locationResult.data;
        const { token: authorToken, isNew: isNewAuthorToken } =
            await getOrCreateVoterToken();

        const post = await prisma.post.create({
            data: {
                type: type as PostType,
                title,
                description,
                category,
                imageUrl,
                stateCode: loc.stateCode,
                stateName: loc.stateName,
                districtCode: loc.districtCode,
                districtName: loc.districtName,
                settlementType: loc.settlementType
                    ? (loc.settlementType as SettlementType)
                    : null,
                subdistrictCode: loc.subdistrictCode,
                subdistrictName: loc.subdistrictName,
                localBodyCode: loc.localBodyCode,
                localBodyName: loc.localBodyName,
                villageCode: loc.villageCode,
                pinCode,
                localityName: localityName?.slice(0, 150) ?? null,
                areaName: areaName?.slice(0, 150) ?? null,
                areaCode: areaCode?.slice(0, 50) ?? null,
                postOfficeName: postOfficeName?.slice(0, 150) ?? null,
                streetAddress,
                landmark: landmark?.slice(0, 200) ?? null,
                detectedAddress: detectedAddress?.slice(0, 400) ?? null,
                latitude,
                longitude,
                locationAccuracy,
                locationSource: rawLocationSource
                    ? (rawLocationSource as LocationSource)
                    : null,
                isManualLocality,
                authorToken,
                moderationStatus: "PUBLISHED",
                publishedAt: new Date(),
            },
        });

        const response = NextResponse.json(
            {
                success: true,
                message: "Your post has been submitted successfully.",
                data: {
                    id: post.id,
                    type: post.type,
                    title: post.title,
                    category: post.category,
                    stateName: post.stateName,
                    districtName: post.districtName,
                    localBodyName: post.localBodyName,
                    moderationStatus: post.moderationStatus,
                    createdAt: post.createdAt,
                },
            },
            { status: 201 }
        );
        if (isNewAuthorToken) {
            attachVoterCookie(response, authorToken);
        }
        return response;
    } catch (error) {
        console.error("POST /api/posts error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Unable to submit your post. Please try again.",
            },
            { status: 500 }
        );
    }
}
