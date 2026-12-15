import { runAndPersistPostAnalysis } from "./ai";
import { findSimilarPublishedPosts } from "./similarity";
import { prisma } from "./prisma";

export type OrchestratedTriageResult = {
    postId: string;
    analysisCompleted: boolean;
    analysisError: string | null;
    recommendedAction: string | null;
    urgency: string | null;
    riskFlags: string[];
    similarPostsCount: number;
    latencyMs: number;
};

/**
 * Controlled AI workflow orchestrator for moderator triage:
 * runs structured classification/moderation analysis and duplicate check
 * with deterministic error isolation and latency tracking.
 */
export async function orchestratePostTriage(
    postId: string
): Promise<OrchestratedTriageResult> {
    const startedAt = Date.now();
    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) {
        throw new Error("Post not found.");
    }

    const [analysisOutcome, similarOutcome] = await Promise.allSettled([
        runAndPersistPostAnalysis(post.id),
        findSimilarPublishedPosts({
            title: post.title,
            description: post.description,
            districtCode: post.districtCode,
            category: post.category,
        }),
    ]);

    let analysisCompleted = false;
    let analysisError: string | null = null;
    let recommendedAction: string | null = null;
    let urgency: string | null = null;
    let riskFlags: string[] = [];

    if (analysisOutcome.status === "fulfilled" && analysisOutcome.value.ok) {
        analysisCompleted = true;
        recommendedAction = analysisOutcome.value.data.recommendedAction;
        urgency = analysisOutcome.value.data.urgency;
        riskFlags = analysisOutcome.value.data.riskFlags;
    } else if (analysisOutcome.status === "rejected") {
        analysisError =
            analysisOutcome.reason instanceof Error
                ? analysisOutcome.reason.message
                : "AI analysis unavailable.";
    }

    const similarPostsCount =
        similarOutcome.status === "fulfilled" ? similarOutcome.value.length : 0;

    return {
        postId: post.id,
        analysisCompleted,
        analysisError,
        recommendedAction,
        urgency,
        riskFlags,
        similarPostsCount,
        latencyMs: Math.max(1, Date.now() - startedAt),
    };
}
