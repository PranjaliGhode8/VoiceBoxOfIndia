import { NextResponse } from "next/server";
import { getAdminSession } from "../../../../../lib/admin-auth";
import { orchestratePostTriage } from "../../../../../lib/ai-orchestrator";

export async function POST(
    _request: Request,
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

        const triage = await orchestratePostTriage(cleanId);
        if (!triage.analysisCompleted) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        triage.analysisError ??
                        "AI service is currently unavailable.",
                    data: triage,
                },
                { status: 503 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "AI triage completed.",
            data: triage,
        });
    } catch (error) {
        console.error("POST /api/admin/posts/[id]/analyze error:", error);
        return NextResponse.json(
            {
                success: false,
                message:
                    error instanceof Error
                        ? error.message
                        : "AI service is currently unavailable.",
            },
            { status: 503 }
        );
    }
}
