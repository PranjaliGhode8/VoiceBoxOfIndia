import { NextResponse } from "next/server";
import { geocodeAddress } from "../../../lib/geocoding";
import { prisma } from "../../../lib/prisma";
import { checkRateLimit, getClientKey } from "../../../lib/rate-limit";
import type { Prisma } from "../../../generated/prisma/client";

export async function GET(request: Request) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "localities-autocomplete"),
        30,
        60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many autocomplete requests. Please wait a moment.",
            },
            { status: 429 }
        );
    }

    try {
        const { searchParams } = new URL(request.url);
        const q = searchParams.get("q")?.trim() ?? "";
        const districtName = searchParams.get("districtName")?.trim() ?? "";
        const stateName = searchParams.get("stateName")?.trim() ?? "";

        if (q.length < 2) {
            return NextResponse.json({
                success: true,
                count: 0,
                data: [],
            });
        }

        const where: Prisma.PincodeLocalityWhereInput = {};

        if (stateName) {
            where.stateName = { contains: stateName, mode: "insensitive" };
        }
        if (districtName) {
            where.districtName = {
                contains: districtName,
                mode: "insensitive",
            };
        }

        if (/^\d{6}$/.test(q)) {
            where.pincode = q;
        } else if (/^\d{2,5}$/.test(q)) {
            where.pincode = { startsWith: q };
        } else {
            where.OR = [
                { officeName: { contains: q, mode: "insensitive" } },
                { taluka: { contains: q, mode: "insensitive" } },
            ];
        }

        const dbResults = await prisma.pincodeLocality.findMany({
            where,
            orderBy: [{ officeName: "asc" }, { pincode: "asc" }],
            take: 15,
            select: {
                id: true,
                pincode: true,
                officeName: true,
                officeType: true,
                deliveryStatus: true,
                taluka: true,
                districtName: true,
                stateName: true,
                latitude: true,
                longitude: true,
                source: true,
            },
        });

        const combined = dbResults.map((item) => ({
            ...item,
            displayName: null as string | null,
        }));

        // Fallback / supplement with OpenStreetMap Nominatim autocomplete
        if (combined.length < 5 && q.length >= 3) {
            try {
                const scopedQuery = [q, districtName, stateName]
                    .filter(Boolean)
                    .join(", ");
                const osmMatches = await geocodeAddress(scopedQuery);

                for (let idx = 0; idx < osmMatches.length; idx++) {
                    const osm = osmMatches[idx];
                    const shortName =
                        osm.areaName ||
                        osm.displayName.split(",")[0]?.trim() ||
                        q;

                    combined.push({
                        id: `osm-${osm.latitude}-${osm.longitude}-${idx}`,
                        pincode: osm.pinCode ?? "",
                        officeName: shortName.slice(0, 150),
                        officeType: null,
                        deliveryStatus: null,
                        taluka: null,
                        districtName: osm.district ?? districtName,
                        stateName: osm.state ?? stateName,
                        latitude: osm.latitude,
                        longitude: osm.longitude,
                        source: "OpenStreetMap",
                        displayName: osm.displayName,
                    });
                }
            } catch {
                // Gracefully return DB results if OpenStreetMap is temporarily unreachable
            }
        }

        return NextResponse.json({
            success: true,
            count: combined.length,
            data: combined,
        });
    } catch (error) {
        if (
            error instanceof Error &&
            "digest" in error &&
            error.digest === "NEXT_PRERENDER_INTERRUPTED"
        ) {
            throw error;
        }

        console.error("Localities API error:", error);
        return NextResponse.json(
            {
                success: false,
                message: "Unable to search localities and PIN codes.",
            },
            { status: 500 }
        );
    }
}
