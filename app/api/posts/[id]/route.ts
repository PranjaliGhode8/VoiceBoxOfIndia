import { NextResponse } from "next/server";
import { getPublishedPostById } from "../../../lib/posts";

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
