import { NextResponse } from "next/server";
import { getAdminSession } from "../../../../lib/admin-auth";
import { prisma } from "../../../../lib/prisma";
import type {
    ModerationStatus,
    ResolutionStatus,
} from "../../../../generated/prisma/client";

const ALLOWED_MODERATION = new Set<string>([
    "PENDING_REVIEW",
    "PUBLISHED",
    "REJECTED",
    "HIDDEN",
]);

const ALLOWED_RESOLUTION = new Set<string>([
    "NOT_ASSESSED",
    "OPEN",
    "IN_PROGRESS",
    "REFERRED",
    "RESOLVED",
    "CLOSED",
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
                { success: false, message: "Post ID is required." },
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

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json(
                { success: false, message: "Invalid request body." },
                { status: 400 }
            );
        }

        const payload = body as Record<string, unknown>;
        const nextModeration =
            typeof payload.moderationStatus === "string"
                ? payload.moderationStatus.trim()
                : undefined;
        const nextResolution =
            typeof payload.resolutionStatus === "string"
                ? payload.resolutionStatus.trim()
                : undefined;
        const reason =
            typeof payload.reason === "string"
                ? payload.reason.trim().slice(0, 500) || null
                : null;

        if (!nextModeration && !nextResolution) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Provide moderationStatus or resolutionStatus to update.",
                },
                { status: 400 }
            );
        }

        if (nextModeration && !ALLOWED_MODERATION.has(nextModeration)) {
            return NextResponse.json(
                { success: false, message: "Invalid moderation status." },
                { status: 400 }
            );
        }

        if (nextResolution && !ALLOWED_RESOLUTION.has(nextResolution)) {
            return NextResponse.json(
                { success: false, message: "Invalid resolution status." },
                { status: 400 }
            );
        }

        const existing = await prisma.post.findUnique({
            where: { id: cleanId },
        });

        if (!existing) {
            return NextResponse.json(
                { success: false, message: "Post not found." },
                { status: 404 }
            );
        }

        const updateData: {
            moderationStatus?: ModerationStatus;
            resolutionStatus?: ResolutionStatus;
            publishedAt?: Date | null;
        } = {};

        if (nextModeration) {
            updateData.moderationStatus = nextModeration as ModerationStatus;
            if (nextModeration === "PUBLISHED" && !existing.publishedAt) {
                updateData.publishedAt = new Date();
            }
        }

        if (nextResolution) {
            updateData.resolutionStatus = nextResolution as ResolutionStatus;
        }

        const actionLabel = nextModeration
            ? `MODERATION_${nextModeration}`
            : `RESOLUTION_${nextResolution}`;

        const updatedPost = await prisma.$transaction(async (tx) => {
            const updated = await tx.post.update({
                where: { id: cleanId },
                data: updateData,
            });

            await tx.moderationLog.create({
                data: {
                    postId: cleanId,
                    action: actionLabel,
                    previousStatus: nextModeration
                        ? existing.moderationStatus
                        : null,
                    newStatus: nextModeration
                        ? (nextModeration as ModerationStatus)
                        : null,
                    previousResolution: nextResolution
                        ? existing.resolutionStatus
                        : null,
                    newResolution: nextResolution
                        ? (nextResolution as ResolutionStatus)
                        : null,
                    reason,
                    actor: "admin",
                },
            });

            return updated;
        });

        return NextResponse.json({
            success: true,
            message: "Post updated successfully.",
            data: updatedPost,
        });
    } catch (error) {
        console.error("PATCH /api/admin/posts/[id] error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to update post." },
            { status: 500 }
        );
    }
}
