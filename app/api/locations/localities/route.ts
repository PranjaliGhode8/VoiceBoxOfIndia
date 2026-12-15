import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";

export async function GET(request: Request) {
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

        const results = await prisma.pincodeLocality.findMany({
            where,
            orderBy: [{ officeName: "asc" }, { pincode: "asc" }],
            take: 25,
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
