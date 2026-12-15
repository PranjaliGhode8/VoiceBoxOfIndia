import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { getCivicDashboardData } from "../lib/analytics";
import { getPublishedPosts } from "../lib/posts";
import {
    POST_TYPE_LABELS,
    RESOLUTION_STATUS_LABELS,
} from "../lib/constants";

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

async function InstagramFeed() {
    await connection();

    if (!process.env.DATABASE_URL) {
        return (
            <section className="rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm space-y-2">
                <h2 className="text-lg font-semibold text-gray-900">
                    Database not connected yet
                </h2>
                <p className="text-sm text-gray-600">
                    Connect a PostgreSQL database (<code>DATABASE_URL</code>) in
                    your hosting environment and run{" "}
                    <code>npx prisma migrate deploy</code> to enable the live
                    citizen photo feed.
                </p>
            </section>
        );
    }

    const [stats, feed] = await Promise.all([
        getCivicDashboardData(),
        getPublishedPosts({ page: 1, limit: 20 }),
    ]);

    return (
        <div className="space-y-6">
            {/* Compact Stats Strip */}
            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-center shadow-sm">
                <div>
                    <p className="text-xl font-bold text-gray-900">
                        {stats.totals.publishedPosts}
                    </p>
                    <p className="text-xs text-gray-500">Posts</p>
                </div>
                <div>
                    <p className="text-xl font-bold text-green-800">
                        {stats.totals.totalVotes}
                    </p>
                    <p className="text-xs text-gray-500">Supports</p>
                </div>
                <div>
                    <p className="text-xl font-bold text-gray-900">
                        {stats.totals.totalComments}
                    </p>
                    <p className="text-xs text-gray-500">Comments</p>
                </div>
            </div>

            {feed.items.length === 0 ? (
                <section className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm space-y-3">
                    <h2 className="text-lg font-semibold text-gray-900">
                        No published posts yet
                    </h2>
                    <p className="text-sm text-gray-500">
                        Raise an issue with a photo and exact Uber-style map
                        location to see it here once published.
                    </p>
                    <div className="pt-2">
                        <Link
                            href="/submit"
                            className="inline-block rounded-lg bg-green-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-900"
                        >
                            Raise an Issue
                        </Link>
                    </div>
                </section>
            ) : (
                <div className="space-y-6">
                    {feed.items.map((post) => {
                        const exactAddress = [
                            post.landmark ? `Near ${post.landmark}` : null,
                            post.streetAddress,
                            post.areaName ?? post.localityName,
                            post.districtName,
                            post.stateName,
                            post.pinCode ? `PIN ${post.pinCode}` : null,
                        ]
                            .filter(Boolean)
                            .join(", ");

                        return (
                            <article
                                key={post.id}
                                className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
                            >
                                {/* Post Header */}
                                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-800 text-xs font-bold text-white">
                                            IN
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-gray-900">
                                                {post.category}
                                            </p>
                                            <p className="text-xs text-gray-500">
                                                {POST_TYPE_LABELS[post.type] ??
                                                    post.type}{" "}
                                                &bull;{" "}
                                                {formatDate(
                                                    post.publishedAt ??
                                                        post.createdAt
                                                )}
                                            </p>
                                        </div>
                                    </div>

                                    <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-800">
                                        {RESOLUTION_STATUS_LABELS[
                                            post.resolutionStatus
                                        ] ?? post.resolutionStatus}
                                    </span>
                                </div>

                                {/* Picture */}
                                {post.imageUrl ? (
                                    <Link href={`/posts/${post.id}`}>
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={post.imageUrl}
                                            alt={post.title}
                                            className="max-h-[460px] w-full bg-gray-100 object-cover"
                                        />
                                    </Link>
                                ) : (
                                    <div className="flex h-44 items-center justify-center bg-gray-100 text-xs text-gray-400">
                                        No photo attached
                                    </div>
                                )}

                                {/* Exact Location Bar directly below the picture */}
                                <div className="border-y border-gray-100 bg-gray-50 px-4 py-2.5 text-xs">
                                    <p className="font-semibold text-gray-900">
                                        Exact Location: {exactAddress}
                                    </p>
                                    {post.latitude !== null &&
                                        post.longitude !== null && (
                                            <p className="mt-0.5 font-mono text-[11px] text-gray-500">
                                                GPS: {post.latitude.toFixed(5)},{" "}
                                                {post.longitude.toFixed(5)}
                                            </p>
                                        )}
                                </div>

                                {/* Caption & Actions */}
                                <div className="space-y-2.5 p-4">
                                    <div className="flex items-center justify-between text-xs font-semibold text-gray-700">
                                        <div className="flex items-center gap-4">
                                            <span>
                                                {post.supportCount} supports
                                            </span>
                                            <span>
                                                {post.commentCount} comments
                                            </span>
                                        </div>
                                        <Link
                                            href={`/posts/${post.id}`}
                                            className="text-green-800 hover:underline"
                                        >
                                            View &amp; Support &rarr;
                                        </Link>
                                    </div>

                                    <h2 className="text-base font-bold text-gray-900">
                                        <Link
                                            href={`/posts/${post.id}`}
                                            className="hover:text-green-800"
                                        >
                                            {post.title}
                                        </Link>
                                    </h2>

                                    <p className="text-sm leading-relaxed text-gray-700">
                                        {post.descriptionPreview}
                                    </p>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function DashboardPage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 space-y-6">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                            Visual Civic Feed
                        </p>
                        <h1 className="text-2xl font-bold text-gray-900">
                            Citizen Photo Feed
                        </h1>
                    </div>
                    <Link
                        href="/submit"
                        className="rounded-lg bg-green-800 px-4 py-2 text-xs font-semibold text-white hover:bg-green-900"
                    >
                        + Raise Issue
                    </Link>
                </div>

                <Suspense
                    fallback={
                        <div className="space-y-4">
                            <div className="h-20 animate-pulse rounded-2xl bg-white" />
                            <div className="h-96 animate-pulse rounded-2xl bg-white" />
                        </div>
                    }
                >
                    <InstagramFeed />
                </Suspense>
            </main>

            <Footer />
        </div>
    );
}
