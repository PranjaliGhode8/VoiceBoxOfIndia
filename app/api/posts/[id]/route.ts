import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { getPublishedPostById } from "../../../lib/posts";
import { getExistingVoterToken } from "../../../lib/voter";
import {
    DESCRIPTION_MAX_LENGTH,
    DESCRIPTION_MIN_LENGTH,
    POST_CATEGORIES,
    TITLE_MAX_LENGTH,
    TITLE_MIN_LENGTH,
} from "../../../lib/constants";

const allowedCategories = new Set<string>(POST_CATEGORIES);

export async function GET(
    _request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const cleanId = id.trim();

        if (!cleanId) {
            return NextResponse.json(
                { success: false, message: "Post ID is required." },
                { status: 400 }
            );
        }

        const post = await getPublishedPostById(cleanId);
        if (!post) {
            return NextResponse.json(
                { success: false, message: "Post not found." },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            data: post,
        });
    } catch (error) {
        console.error("GET /api/posts/[id] error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Unable to load post details. Please try again.",
            },
            { status: 500 }
        );
    }
}

export async function PATCH(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const cleanId = id.trim();

        if (!cleanId) {
            return NextResponse.json(
                { success: false, message: "Post ID is required." },
                { status: 400 }
            );
        }

        const body = (await request.json().catch(() => null)) as Record<
            string,
            unknown
        > | null;

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json(
                { success: false, message: "Invalid request body." },
                { status: 400 }
            );
        }

        const callerToken = await getExistingVoterToken();
        const existing = await prisma.post.findUnique({
            where: { id: cleanId },
            select: { id: true, authorToken: true },
        });

        if (!existing) {
            return NextResponse.json(
                { success: false, message: "Post not found." },
                { status: 404 }
            );
        }

        if (
            !callerToken ||
            !existing.authorToken ||
            existing.authorToken !== callerToken
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Only the person who posted this feed can edit or delete it.",
                },
                { status: 403 }
            );
        }

        const updateData: {
            title?: string;
            description?: string;
            category?: string;
        } = {};

        if (typeof body.title === "string") {
            const title = body.title.trim();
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
            updateData.title = title;
        }

        if (typeof body.description === "string") {
            const description = body.description.trim();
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
            updateData.description = description;
        }

        if (typeof body.category === "string") {
            const category = body.category.trim();
            if (!allowedCategories.has(category)) {
                return NextResponse.json(
                    { success: false, message: "Invalid category selection." },
                    { status: 400 }
                );
            }
            updateData.category = category;
        }

        if (Object.keys(updateData).length === 0) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Provide title, description, or category to update.",
                },
                { status: 400 }
            );
        }

        const updated = await prisma.post.update({
            where: { id: cleanId },
            data: updateData,
            select: {
                id: true,
                title: true,
                description: true,
                category: true,
                updatedAt: true,
            },
        });

        return NextResponse.json({
            success: true,
            message: "Post updated successfully.",
            data: updated,
        });
    } catch (error) {
        console.error("PATCH /api/posts/[id] error:", error);
        return NextResponse.json(
            {
                success: false,
                message: "Unable to update post. Please try again.",
            },
            { status: 500 }
        );
    }
}

export async function DELETE(
    _request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const cleanId = id.trim();

        if (!cleanId) {
            return NextResponse.json(
                { success: false, message: "Post ID is required." },
                { status: 400 }
            );
        }

        const callerToken = await getExistingVoterToken();
        const existing = await prisma.post.findUnique({
            where: { id: cleanId },
            select: { id: true, authorToken: true },
        });

        if (!existing) {
            return NextResponse.json(
                { success: false, message: "Post not found." },
                { status: 404 }
            );
        }

        if (
            !callerToken ||
            !existing.authorToken ||
            existing.authorToken !== callerToken
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Only the person who posted this feed can edit or delete it.",
                },
                { status: 403 }
            );
        }

        await prisma.post.delete({
            where: { id: cleanId },
        });

        return NextResponse.json({
            success: true,
            message: "Post deleted successfully.",
        });
    } catch (error) {
        console.error("DELETE /api/posts/[id] error:", error);
        return NextResponse.json(
            {
                success: false,
                message: "Unable to delete post. Please try again.",
            },
            { status: 500 }
        );
    }
}
