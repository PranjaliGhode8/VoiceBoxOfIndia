import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import {
    attachVoterCookie,
    getExistingVoterToken,
    getOrCreateVoterToken,
} from "../../../../lib/voter";

export async function GET(
    _request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const post = await prisma.post.findFirst({
            where: { id: id.trim(), moderationStatus: "PUBLISHED" },
            select: {
                id: true,
                _count: { select: { votes: true } },
            },
        });

        if (!post) {
            return NextResponse.json(
                { success: false, message: "Post not found." },
                { status: 404 }
            );
        }

        const token = await getExistingVoterToken();
        let supported = false;
        if (token) {
            const existingVote = await prisma.vote.findUnique({
                where: {
                    postId_voterToken: {
                        postId: post.id,
                        voterToken: token,
                    },
                },
                select: { id: true },
            });
            supported = Boolean(existingVote);
        }

        return NextResponse.json({
            success: true,
            data: {
                supported,
                supportCount: post._count.votes,
            },
        });
    } catch (error) {
        console.error("GET /api/posts/[id]/vote error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to load support status." },
            { status: 500 }
        );
    }
}

export async function POST(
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

        const { token, isNew } = await getOrCreateVoterToken();

        const result = await prisma.$transaction(async (tx) => {
            const existing = await tx.vote.findUnique({
                where: {
                    postId_voterToken: {
                        postId: post.id,
                        voterToken: token,
                    },
                },
            });

            let supported: boolean;
            if (existing) {
                await tx.vote.delete({ where: { id: existing.id } });
                supported = false;
            } else {
                await tx.vote.create({
                    data: {
                        postId: post.id,
                        voterToken: token,
                    },
                });
                supported = true;
            }

            const supportCount = await tx.vote.count({
                where: { postId: post.id },
            });

            return { supported, supportCount };
        });

        const response = NextResponse.json({
            success: true,
            data: result,
        });

        if (isNew) {
            attachVoterCookie(response, token);
        }

        return response;
    } catch (error) {
        console.error("POST /api/posts/[id]/vote error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to update support." },
            { status: 500 }
        );
    }
}
