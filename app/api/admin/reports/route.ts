import { NextResponse } from "next/server";
import { getAdminSession } from "../../../lib/admin-auth";
import { prisma } from "../../../lib/prisma";

export async function GET() {
    try {
        const session = await getAdminSession();
        if (!session) {
            return NextResponse.json(
                { success: false, message: "Unauthorized." },
                { status: 401 }
            );
        }

        const reports = await prisma.report.findMany({
            orderBy: [{ status: "asc" }, { createdAt: "desc" }],
            take: 50,
            include: {
                post: {
                    select: {
                        id: true,
                        title: true,
                        moderationStatus: true,
                        stateName: true,
                        districtName: true,
                    },
                },
            },
        });

        return NextResponse.json({
            success: true,
            data: reports,
        });
    } catch (error) {
        if (
            error instanceof Error &&
            "digest" in error &&
            error.digest === "HANGING_PROMISE_REJECTION"
        ) {
            throw error;
        }
        console.error("GET /api/admin/reports error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to load reports." },
            { status: 500 }
        );
    }
}
