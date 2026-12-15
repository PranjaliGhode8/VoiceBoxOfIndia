import { NextResponse } from "next/server";
import { REPORT_REASONS } from "../../../../lib/constants";
import { prisma } from "../../../../lib/prisma";
import { attachVoterCookie, getOrCreateVoterToken } from "../../../../lib/voter";
import { checkRateLimit, getClientKey } from "../../../../lib/rate-limit";

const allowedReasons = new Set<string>(REPORT_REASONS);

export async function POST(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "create-report"),
        10,
        60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many report requests. Please wait a moment.",
            },
            { status: 429 }
        );
    }

    try {
        const { id } = await context.params;
        const post = await prisma.post.findFirst({
            where: { id: id.trim(), moderationStatus: "PUBLISHED" },
            select: { id: true },
        });

        if (!post) {
            return NextResponse.json(
                { success: false, message: "Post not found." },
                { status: 404 }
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
        const reason =
            typeof payload.reason === "string" ? payload.reason.trim() : "";
        const details =
            typeof payload.details === "string"
                ? payload.details.trim().slice(0, 500) || null
                : null;

        if (!allowedReasons.has(reason)) {
            return NextResponse.json(
                { success: false, message: "Please select a valid report reason." },
                { status: 400 }
            );
        }

        const { token, isNew } = await getOrCreateVoterToken();

        const existing = await prisma.report.findUnique({
            where: {
                postId_reporterToken: {
                    postId: post.id,
                    reporterToken: token,
                },
            },
            select: { id: true },
        });

        if (existing) {
            return NextResponse.json(
                {
                    success: false,
                    message: "You have already reported this post.",
                },
                { status: 409 }
            );
        }

        await prisma.report.create({
            data: {
                postId: post.id,
                reason,
                details,
                reporterToken: token,
            },
        });

        const response = NextResponse.json(
            {
                success: true,
                message:
                    "Thank you. Your report has been recorded for moderator review.",
            },
            { status: 201 }
        );

        if (isNew) {
            attachVoterCookie(response, token);
        }

        return response;
    } catch (error) {
        console.error("POST /api/posts/[id]/report error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to submit report." },
            { status: 500 }
        );
    }
}
