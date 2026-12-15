import { prisma } from "./prisma";

export type DashboardData = {
    totals: {
        publishedPosts: number;
        totalVotes: number;
        totalComments: number;
    };
    byType: { type: string; count: number }[];
    byCategory: { category: string; count: number }[];
    byState: { stateCode: string; stateName: string; count: number }[];
    byDistrict: {
        districtCode: string;
        districtName: string;
        stateName: string;
        count: number;
    }[];
    byResolutionStatus: { status: string; count: number }[];
    topSupported: {
        id: string;
        title: string;
        category: string;
        stateName: string;
        districtName: string;
        supportCount: number;
        createdAt: string;
    }[];
};

export async function getCivicDashboardData(): Promise<DashboardData> {
    const publishedWhere = { moderationStatus: "PUBLISHED" as const };

    const [
        publishedPosts,
        totalVotes,
        totalComments,
        typeGroups,
        categoryGroups,
        stateGroups,
        districtGroups,
        resolutionGroups,
        topPosts,
    ] = await Promise.all([
        prisma.post.count({ where: publishedWhere }),
        prisma.vote.count({
            where: { post: publishedWhere },
        }),
        prisma.comment.count({
            where: {
                moderationStatus: "PUBLISHED",
                post: publishedWhere,
            },
        }),
        prisma.post.groupBy({
            by: ["type"],
            where: publishedWhere,
            _count: { _all: true },
        }),
        prisma.post.groupBy({
            by: ["category"],
            where: publishedWhere,
            _count: { _all: true },
            orderBy: { _count: { category: "desc" } },
        }),
        prisma.post.groupBy({
            by: ["stateCode", "stateName"],
            where: publishedWhere,
            _count: { _all: true },
            orderBy: { _count: { stateCode: "desc" } },
            take: 10,
        }),
        prisma.post.groupBy({
            by: ["districtCode", "districtName", "stateName"],
            where: publishedWhere,
            _count: { _all: true },
            orderBy: { _count: { districtCode: "desc" } },
            take: 10,
        }),
        prisma.post.groupBy({
            by: ["resolutionStatus"],
            where: publishedWhere,
            _count: { _all: true },
        }),
        prisma.post.findMany({
            where: publishedWhere,
            orderBy: [{ votes: { _count: "desc" } }, { createdAt: "desc" }],
            take: 5,
            select: {
                id: true,
                title: true,
                category: true,
                stateName: true,
                districtName: true,
                createdAt: true,
                _count: { select: { votes: true } },
            },
        }),
    ]);

    return {
        totals: {
            publishedPosts,
            totalVotes,
            totalComments,
        },
        byType: typeGroups.map((g) => ({
            type: g.type,
            count: g._count._all,
        })),
        byCategory: categoryGroups.map((g) => ({
            category: g.category,
            count: g._count._all,
        })),
        byState: stateGroups.map((g) => ({
            stateCode: g.stateCode,
            stateName: g.stateName,
            count: g._count._all,
        })),
        byDistrict: districtGroups.map((g) => ({
            districtCode: g.districtCode,
            districtName: g.districtName,
            stateName: g.stateName,
            count: g._count._all,
        })),
        byResolutionStatus: resolutionGroups.map((g) => ({
            status: g.resolutionStatus,
            count: g._count._all,
        })),
        topSupported: topPosts.map((p) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            stateName: p.stateName,
            districtName: p.districtName,
            supportCount: p._count.votes,
            createdAt: p.createdAt.toISOString(),
        })),
    };
}
