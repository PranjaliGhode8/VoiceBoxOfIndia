import { NextResponse } from "next/server";
import {
    AUTHOR_NAME_MAX_LENGTH,
    COMMENT_MAX_LENGTH,
    COMMENT_MIN_LENGTH,
} from "../../../../lib/constants";
import { prisma } from "../../../../lib/prisma";
import { checkRateLimit, getClientKey } from "../../../../lib/rate-limit";

export async function GET(
    _request: Request,
    context: { params: Promise<{ id: string }> }
) {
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

        const comments = await prisma.comment.findMany({
            where: {
                postId: post.id,
                moderationStatus: "PUBLISHED",
            },
            orderBy: { createdAt: "desc" },
            take: 100,
            select: {
                id: true,
                authorName: true,
                content: true,
                createdAt: true,
            },
        });

        return NextResponse.json({
            success: true,
            data: comments,
        });
    } catch (error) {
        console.error("GET /api/posts/[id]/comments error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to load comments." },
            { status: 500 }
        );
    }
}

export async function POST(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    const rateLimit = checkRateLimit(
        getClientKey(request, "create-comment"),
        15,
        60_000
    );
    if (!rateLimit.allowed) {
        return NextResponse.json(
            {
                success: false,
                message: "Too many comments. Please wait a moment.",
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
        const rawAuthor =
            typeof payload.authorName === "string"
                ? payload.authorName.trim()
                : "";
        const authorName =
            rawAuthor.length > 0
                ? rawAuthor.slice(0, AUTHOR_NAME_MAX_LENGTH)
                : "Citizen";

        const content =
            typeof payload.content === "string" ? payload.content.trim() : "";

        if (
            content.length < COMMENT_MIN_LENGTH ||
            content.length > COMMENT_MAX_LENGTH
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: `Comment must be between ${COMMENT_MIN_LENGTH} and ${COMMENT_MAX_LENGTH} characters.`,
                },
                { status: 400 }
            );
        }

        const comment = await prisma.comment.create({
            data: {
                postId: post.id,
                authorName,
                content,
            },
            select: {
                id: true,
                authorName: true,
                content: true,
                createdAt: true,
            },
        });

        return NextResponse.json(
            {
                success: true,
                message: "Comment posted.",
                data: comment,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("POST /api/posts/[id]/comments error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to post comment." },
            { status: 500 }
        );
    }
}
