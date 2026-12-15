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

        const logs = await prisma.moderationLog.findMany({
            orderBy: { createdAt: "desc" },
            take: 50,
            include: {
                post: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
            },
        });

        return NextResponse.json({
            success: true,
            data: logs,
        });
    } catch (error) {
        console.error("GET /api/admin/logs error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to load moderation logs." },
            { status: 500 }
        );
    }
}
