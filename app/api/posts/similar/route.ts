import { NextResponse } from "next/server";
import { findSimilarPublishedPosts } from "../../../lib/similarity";

export async function POST(request: Request) {
    try {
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
        const title =
            typeof payload.title === "string" ? payload.title.trim() : "";
        const description =
            typeof payload.description === "string"
                ? payload.description.trim()
                : "";

        if (title.length < 5 && description.length < 15) {
            return NextResponse.json({
                success: true,
                data: [],
            });
        }

        const matches = await findSimilarPublishedPosts({
            title,
            description,
            districtCode:
                typeof payload.districtCode === "string"
                    ? payload.districtCode.trim() || null
                    : null,
            category:
                typeof payload.category === "string"
                    ? payload.category.trim() || null
                    : null,
        });

        return NextResponse.json({
            success: true,
            data: matches,
        });
    } catch (error) {
        console.error("POST /api/posts/similar error:", error);
        return NextResponse.json(
            { success: false, message: "Unable to check similar posts." },
            { status: 500 }
        );
    }
}
