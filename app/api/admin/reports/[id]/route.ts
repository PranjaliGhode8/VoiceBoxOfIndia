import { NextResponse } from "next/server";
import { getAdminSession } from "../../../../lib/admin-auth";
import { prisma } from "../../../../lib/prisma";
import type { ReportStatus } from "../../../../generated/prisma/client";

const ALLOWED_REPORT_STATUS = new Set<string>([
    "OPEN",
    "REVIEWED",
    "DISMISSED",
]);

export async function PATCH(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const session = await getAdminSession();
        if (!session) {
            return NextResponse.json(
                { success: false, message: "Unauthorized." },
                { status: 401 }
            );
        }

        const { id } = await context.params;
        const cleanId = id.trim();
        if (!cleanId) {
            return NextResponse.json(
                { success: false, message: "Report ID is required." },
                { status: 400 }
            );
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid JSON request body." },
                { status: 400 }
            );
        }

        const payload =
            body && typeof body === "object" && !Array.isArray(body)
                ? (body as Record<string, unknown>)
                : {};

        const status =
            typeof payload.status === "string" ? payload.status.trim() : "";
        const hidePost = payload.hidePost === true;

        if (!ALLOWED_REPORT_STATUS.has(status)) {
            return NextResponse.json(
                { success: false, message: "Invalid report status." },
                { status: 400 }
            );
        }

        const existing = await prisma.report.findUnique({
            where: { id: cleanId },
            include: { post: true },
        });

        if (!existing) {
            return NextResponse.json(
                { success: false, message: "Report not found." },
                { status: 404 }
            );
        }

        const updated = await prisma.$transaction(async (tx) => {
            const report = await tx.report.update({
                where: { id: cleanId },
                data: { status: status as ReportStatus },
            });

            if (hidePost && existing.post.moderationStatus !== "HIDDEN") {
                await tx.post.update({
                    where: { id: existing.postId },
                    data: { moderationStatus: "HIDDEN" },
                });

                await tx.moderationLog.create({
                    data: {
                        postId: existing.postId,
                        action: "MODERATION_HIDDEN",
                        previousStatus: existing.post.moderationStatus,
                        newStatus: "HIDDEN",
                        reason: `Hidden after user report: ${existing.reason}`,
                        actor: "admin",
                    },
                });
            }

            return report;
        });

        return NextResponse.json({
            success: true,
            data: updated,
        });
    } catch (error) {
        console.error("PATCH /api/admin/reports/[id] error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to update report." },
            { status: 500 }
        );
    }
}
