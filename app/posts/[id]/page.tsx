import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import Navbar from "../../components/Navbar";
import PostInteractions from "../../components/PostInteractions";
import TranslatablePostBody from "../../components/TranslatablePostBody";
import {
    MODERATION_STATUS_LABELS,
    POST_TYPE_LABELS,
    RESOLUTION_STATUS_LABELS,
} from "../../lib/constants";
import { getPublishedPostById } from "../../lib/posts";

function formatDateTime(iso: string): string {
    return new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

async function PostDetailContent({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    await connection();
    const { id } = await params;
    const post = await getPublishedPostById(id);

    if (!post) {
        notFound();
    }

    const locationParts = [
        post.landmark ? `Near ${post.landmark}` : null,
        post.streetAddress,
        post.areaName ?? post.localityName,
        post.localBodyName,
        post.subdistrictName,
        post.districtName,
        post.stateName,
        post.pinCode ? `PIN ${post.pinCode}` : null,
    ].filter(Boolean);

    const mapsUrl =
        post.latitude !== null && post.longitude !== null
            ? `https://www.google.com/maps/search/?api=1&query=${post.latitude},${post.longitude}`
            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  locationParts.join(", ")
              )}`;

    const statusSteps = [
        { key: "NOT_ASSESSED", label: "Reported" },
        { key: "OPEN", label: "Open" },
        { key: "IN_PROGRESS", label: "In Progress" },
        { key: "REFERRED", label: "Referred" },
        { key: "RESOLVED", label: "Resolved" },
    ] as const;
    const activeStepIndex = Math.max(
        0,
        statusSteps.findIndex((s) => s.key === post.resolutionStatus)
    );

    return (
        <div className="space-y-6">
            <article className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full border border-green-200 bg-green-50 px-3 py-1 font-semibold text-green-800">
                        {POST_TYPE_LABELS[post.type] ?? post.type}
                    </span>
                    <span className="rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-700">
                        {post.category}
                    </span>
                    <span className="rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-700">
                        {RESOLUTION_STATUS_LABELS[post.resolutionStatus] ??
                            post.resolutionStatus}
                    </span>
                    <span className="rounded-full bg-gray-100 px-3 py-1 font-medium text-gray-600">
                        {MODERATION_STATUS_LABELS[post.moderationStatus] ??
                            post.moderationStatus}
                    </span>
                </div>

                <TranslatablePostBody
                    postId={post.id}
                    originalTitle={post.title}
                    originalDescription={post.description}
                    imageUrl={post.imageUrl}
                    submittedDateLabel={formatDateTime(
                        post.publishedAt ?? post.createdAt
                    )}
                    locationLabel={locationParts.join(", ")}
                    settlementLabel={
                        post.settlementType
                            ? post.settlementType === "URBAN"
                                ? "Urban"
                                : "Rural"
                            : null
                    }
                    coordinatesLabel={
                        post.latitude !== null && post.longitude !== null
                            ? `${post.latitude.toFixed(3)}, ${post.longitude.toFixed(3)}`
                            : null
                    }
                />

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs sm:text-sm">
                    <span className="font-medium text-gray-800">
                        {locationParts.join(", ")}
                    </span>
                    <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 font-semibold text-green-800 hover:underline"
                    >
                        View on Google Maps &#8599;
                    </a>
                </div>

                {/* Transparent Status Tracker */}
                <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Transparent Status Tracking
                    </p>
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                        {statusSteps.map((step, idx) => {
                            const reached = idx <= activeStepIndex;
                            return (
                                <div key={step.key} className="space-y-1">
                                    <div
                                        className={`h-1.5 rounded-full ${
                                            reached
                                                ? "bg-green-700"
                                                : "bg-gray-200"
                                        }`}
                                    />
                                    <p
                                        className={`text-[11px] font-medium ${
                                            reached
                                                ? "text-green-900"
                                                : "text-gray-400"
                                        }`}
                                    >
                                        {step.label}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="border-t border-gray-200 pt-5 text-xs text-gray-500 space-y-1">
                    <p>Reference ID: {post.id}</p>
                    <p>
                        Note: Voice Box of India is an independent citizen
                        platform. Submissions reflect citizen-reported experiences and are not
                        verified official records.
                    </p>
                </div>
            </article>

            <PostInteractions
                postId={post.id}
                postTitle={post.title}
                initialSupportCount={post.supportCount}
                initialCommentCount={post.commentCount}
            />
        </div>
    );
}

export default function PostDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <main className="min-h-screen bg-[#f8f9f6]">
            <Navbar />

            <div className="mx-auto max-w-4xl px-5 py-10 space-y-6">
                <div className="flex items-center gap-4">
                    <Link
                        href="/dashboard"
                        className="text-sm font-medium text-green-800 hover:underline"
                    >
                        &larr; Back to Community Feed
                    </Link>
                    <Link
                        href="/explore"
                        className="text-sm font-medium text-gray-600 hover:text-green-800 hover:underline"
                    >
                        Explore Voices
                    </Link>
                </div>

                <Suspense
                    fallback={
                        <div className="h-72 animate-pulse rounded-2xl border border-gray-200 bg-white p-8" />
                    }
                >
                    <PostDetailContent params={params} />
                </Suspense>
            </div>
        </main>
    );
}
