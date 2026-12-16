import { prisma } from "./prisma";
import {
    POST_CATEGORIES,
    POST_TYPES,
    SETTLEMENT_TYPES,
    type PostTypeValue,
    type SettlementTypeValue,
} from "./constants";
import type { Prisma } from "../generated/prisma/client";

const allowedTypes = new Set<string>(POST_TYPES.map((t) => t.value));
const allowedCategories = new Set<string>(POST_CATEGORIES);
const allowedSettlementTypes = new Set<string>(SETTLEMENT_TYPES);

export type PublicPostSummary = {
    id: string;
    type: string;
    title: string;
    descriptionPreview: string;
    category: string;
    imageUrl: string | null;
    stateCode: string;
    stateName: string;
    districtCode: string;
    districtName: string;
    settlementType: string | null;
    subdistrictName: string | null;
    localBodyName: string | null;
    pinCode: string | null;
    localityName: string | null;
    areaName: string | null;
    postOfficeName: string | null;
    streetAddress: string | null;
    landmark: string | null;
    latitude: number | null;
    longitude: number | null;
    moderationStatus: string;
    resolutionStatus: string;
    supportCount: number;
    commentCount: number;
    canManage: boolean;
    createdAt: string;
    publishedAt: string | null;
};

export type PublicPostDetail = Omit<PublicPostSummary, "descriptionPreview"> & {
    description: string;
    subdistrictCode: string | null;
    localBodyCode: string | null;
    villageCode: string | null;
    detectedAddress: string | null;
    locationAccuracy: number | null;
    locationSource: string | null;
    updatedAt: string;
};

export type PostFeedFilters = {
    page?: number;
    limit?: number;
    q?: string | null;
    type?: string | null;
    types?: string[] | null;
    category?: string | null;
    stateCode?: string | null;
    districtCode?: string | null;
    settlementType?: string | null;
    sort?: string | null;
};

function buildPreview(text: string, maxLength = 180): string {
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength).trimEnd()}...`;
}

export async function getPublishedPosts(
    filters: PostFeedFilters,
    viewerToken?: string | null
) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(24, Math.max(1, Number(filters.limit) || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.PostWhereInput = {
        moderationStatus: "PUBLISHED",
    };

    const q = filters.q?.trim();
    if (q) {
        where.OR = [
            { title: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { areaName: { contains: q, mode: "insensitive" } },
            { localityName: { contains: q, mode: "insensitive" } },
            { streetAddress: { contains: q, mode: "insensitive" } },
            { districtName: { contains: q, mode: "insensitive" } },
            { stateName: { contains: q, mode: "insensitive" } },
            { pinCode: { contains: q, mode: "insensitive" } },
            { localBodyName: { contains: q, mode: "insensitive" } },
        ];
    }

    if (filters.type && allowedTypes.has(filters.type)) {
        where.type = filters.type as PostTypeValue;
    } else if (filters.types && filters.types.length > 0) {
        const validTypes = filters.types.filter((t) => allowedTypes.has(t));
        if (validTypes.length > 0) {
            where.type = { in: validTypes as PostTypeValue[] };
        }
    }

    if (filters.category && allowedCategories.has(filters.category)) {
        where.category = filters.category;
    }

    if (filters.stateCode?.trim()) {
        where.stateCode = filters.stateCode.trim();
    }

    if (filters.districtCode?.trim()) {
        where.districtCode = filters.districtCode.trim();
    }

    if (
        filters.settlementType &&
        allowedSettlementTypes.has(filters.settlementType)
    ) {
        where.settlementType = filters.settlementType as SettlementTypeValue;
    }

    const orderBy: Prisma.PostOrderByWithRelationInput[] =
        filters.sort === "supported"
            ? [
                  { votes: { _count: "desc" } },
                  { publishedAt: "desc" },
                  { createdAt: "desc" },
              ]
            : [{ publishedAt: "desc" }, { createdAt: "desc" }];

    const [total, posts] = await Promise.all([
        prisma.post.count({ where }),
        prisma.post.findMany({
            where,
            orderBy,
            skip,
            take: limit,
            select: {
                id: true,
                type: true,
                title: true,
                description: true,
                category: true,
                imageUrl: true,
                stateCode: true,
                stateName: true,
                districtCode: true,
                districtName: true,
                settlementType: true,
                subdistrictName: true,
                localBodyName: true,
                pinCode: true,
                localityName: true,
                areaName: true,
                postOfficeName: true,
                streetAddress: true,
                landmark: true,
                latitude: true,
                longitude: true,
                moderationStatus: true,
                resolutionStatus: true,
                authorToken: true,
                createdAt: true,
                publishedAt: true,
                _count: {
                    select: {
                        votes: true,
                        comments: {
                            where: { moderationStatus: "PUBLISHED" },
                        },
                    },
                },
            },
        }),
    ]);

    const items: PublicPostSummary[] = posts.map((post) => ({
        id: post.id,
        type: post.type,
        title: post.title,
        descriptionPreview: buildPreview(post.description),
        category: post.category,
        imageUrl: post.imageUrl,
        stateCode: post.stateCode,
        stateName: post.stateName,
        districtCode: post.districtCode,
        districtName: post.districtName,
        settlementType: post.settlementType,
        subdistrictName: post.subdistrictName,
        localBodyName: post.localBodyName,
        pinCode: post.pinCode,
        localityName: post.localityName,
        areaName: post.areaName,
        postOfficeName: post.postOfficeName,
        streetAddress: post.streetAddress,
        landmark: post.landmark,
        latitude: post.latitude,
        longitude: post.longitude,
        moderationStatus: post.moderationStatus,
        resolutionStatus: post.resolutionStatus,
        supportCount: post._count.votes,
        commentCount: post._count.comments,
        canManage: Boolean(
            viewerToken &&
                post.authorToken &&
                post.authorToken === viewerToken
        ),
        createdAt: post.createdAt.toISOString(),
        publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
    }));

    return {
        items,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        },
    };
}

export async function getPublishedPostById(
    id: string,
    viewerToken?: string | null
): Promise<PublicPostDetail | null> {
    const post = await prisma.post.findFirst({
        where: {
            id,
            moderationStatus: "PUBLISHED",
        },
        include: {
            _count: {
                select: {
                    votes: true,
                    comments: {
                        where: { moderationStatus: "PUBLISHED" },
                    },
                },
            },
        },
    });

    if (!post) return null;

    return {
        id: post.id,
        type: post.type,
        title: post.title,
        description: post.description,
        category: post.category,
        imageUrl: post.imageUrl,
        stateCode: post.stateCode,
        stateName: post.stateName,
        districtCode: post.districtCode,
        districtName: post.districtName,
        settlementType: post.settlementType,
        subdistrictCode: post.subdistrictCode,
        subdistrictName: post.subdistrictName,
        localBodyCode: post.localBodyCode,
        localBodyName: post.localBodyName,
        villageCode: post.villageCode,
        pinCode: post.pinCode,
        localityName: post.localityName,
        areaName: post.areaName,
        postOfficeName: post.postOfficeName,
        streetAddress: post.streetAddress,
        landmark: post.landmark,
        detectedAddress: post.detectedAddress,
        latitude: post.latitude,
        longitude: post.longitude,
        locationAccuracy: post.locationAccuracy,
        locationSource: post.locationSource,
        moderationStatus: post.moderationStatus,
        resolutionStatus: post.resolutionStatus,
        supportCount: post._count.votes,
        commentCount: post._count.comments,
        canManage: Boolean(
            viewerToken &&
                post.authorToken &&
                post.authorToken === viewerToken
        ),
        createdAt: post.createdAt.toISOString(),
        updatedAt: post.updatedAt.toISOString(),
        publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
    };
}
