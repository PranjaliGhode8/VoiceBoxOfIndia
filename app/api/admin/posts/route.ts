import { NextResponse } from "next/server";
import { getAdminSession } from "../../../lib/admin-auth";
import { prisma } from "../../../lib/prisma";
import type { ModerationStatus } from "../../../generated/prisma/client";

const ALLOWED_STATUSES = new Set<string>([
    "PENDING_REVIEW",
    "PUBLISHED",
    "REJECTED",
    "HIDDEN",
]);

export async function GET(request: Request) {
    try {
        const session = await getAdminSession();
        if (!session) {
            return NextResponse.json(
                { success: false, message: "Unauthorized." },
                { status: 401 }
            );
        }

        const { searchParams } = new URL(request.url);
        const statusParam = searchParams.get("status");
        const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
        const limit = 20;
        const skip = (page - 1) * limit;

        const where =
            statusParam && ALLOWED_STATUSES.has(statusParam)
                ? { moderationStatus: statusParam as ModerationStatus }
                : {};

        const [posts, total, groupedCounts] = await Promise.all([
            prisma.post.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: limit,
                include: {
                    aiAnalysis: true,
                },
            }),
            prisma.post.count({ where }),
            prisma.post.groupBy({
                by: ["moderationStatus"],
                _count: { _all: true },
            }),
        ]);

        const counts: Record<string, number> = {
            PENDING_REVIEW: 0,
            PUBLISHED: 0,
            REJECTED: 0,
            HIDDEN: 0,
        };
        for (const row of groupedCounts) {
            counts[row.moderationStatus] = row._count._all;
        }

        return NextResponse.json({
            success: true,
            data: posts,
            counts,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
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

        console.error("GET /api/admin/posts error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to load admin posts." },
            { status: 500 }
        );
    }
}
