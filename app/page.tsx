import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { getPublishedPosts } from "./lib/posts";
import { RESOLUTION_STATUS_LABELS } from "./lib/constants";

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

async function RecentCommunityHighlights() {
    await connection();

    if (!process.env.DATABASE_URL) {
        return null;
    }

    const feed = await getPublishedPosts({
        page: 1,
        limit: 3,
        types: ["COMPLAINT", "PUBLIC_CONCERN"],
    });

    if (feed.items.length === 0) {
        return (
            <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
                <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-xs">
                    <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                        Live Community Feed
                    </p>
                    <h2 className="mt-2 text-xl font-bold text-gray-900">
                        Be the first to report a civic issue
                    </h2>
                    <p className="mx-auto mt-2 max-w-xl text-sm text-gray-600">
                        Submit a photo and exact address using our Geocoding
                        search to publish the first report in your area.
                    </p>
                    <div className="mt-5">
                        <Link
                            href="/submit"
                            className="inline-block rounded-lg bg-green-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-900"
                        >
                            Raise an Issue
                        </Link>
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                        Live Community Feed
                    </p>
                    <h2 className="mt-1 text-2xl font-bold text-gray-900">
                        Recent Reports from Citizens
                    </h2>
                </div>
                <Link
                    href="/dashboard"
                    className="text-sm font-semibold text-green-800 hover:underline"
                >
                    View all {feed.pagination.total} feeds &rarr;
                </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {feed.items.map((post) => {
                    const locationLabel = [
                        post.areaName ?? post.localityName,
                        post.districtName,
                        post.stateName,
                    ]
                        .filter(Boolean)
                        .join(", ");

                    return (
                        <article
                            key={post.id}
                            className="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs transition hover:shadow-md"
                        >
                            {post.imageUrl ? (
                                <Link href={`/posts/${post.id}`}>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={post.imageUrl}
                                        alt={post.title}
                                        className="h-48 w-full bg-gray-100 object-cover"
                                    />
                                </Link>
                            ) : (
                                <div className="flex h-48 items-center justify-center bg-gray-100 text-xs text-gray-400">
                                    No photo attached
                                </div>
                            )}

                            <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-900">
                                            {post.category}
                                        </span>
                                        <span className="text-gray-500">
                                            {formatDate(
                                                post.publishedAt ??
                                                    post.createdAt
                                            )}
                                        </span>
                                    </div>
                                    <h3 className="line-clamp-2 text-base font-bold text-gray-900">
                                        <Link
                                            href={`/posts/${post.id}`}
                                            className="hover:text-green-800"
                                        >
                                            {post.title}
                                        </Link>
                                    </h3>
                                    <p className="line-clamp-2 text-xs leading-relaxed text-gray-600">
                                        {post.descriptionPreview}
                                    </p>
                                </div>

                                <div className="flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs text-gray-600">
                                    <span className="truncate font-medium">
                                        {locationLabel}
                                    </span>
                                    <span className="shrink-0 font-semibold text-green-800">
                                        {post.resolutionStatus === "NOT_ASSESSED"
                                            ? "Reported"
                                            : (RESOLUTION_STATUS_LABELS[
                                                  post.resolutionStatus
                                              ] ?? post.resolutionStatus)}
                                    </span>
                                </div>
                            </div>
                        </article>
                    );
                })}
            </div>
        </section>
    );
}

export default function Home() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="flex-1">
                {/* Hero Section */}
                <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
                    <div className="max-w-3xl">
                        <p className="text-xs font-semibold uppercase tracking-widest text-green-800 sm:text-sm">
                            Independent Civic Engagement Platform
                        </p>

                        <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-gray-900 sm:text-5xl">
                            Your voice can make
                            <span className="text-green-800"> a difference.</span>
                        </h1>

                        <p className="mt-5 max-w-2xl text-base leading-relaxed text-gray-600 sm:text-lg">
                            Report local civic issues with real photos and exact
                            addresses, discover what is happening across Indian
                            neighbourhoods, and track community support
                            transparently.
                        </p>

                        <div className="mt-8 flex flex-wrap gap-3">
                            <Link
                                href="/submit"
                                className="rounded-lg bg-green-800 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-green-900"
                            >
                                Raise an Issue
                            </Link>

                            <Link
                                href="/dashboard"
                                className="rounded-lg border border-green-800 bg-white px-6 py-3 text-sm font-semibold text-green-900 transition hover:bg-green-50"
                            >
                                View Community Feed
                            </Link>

                            <Link
                                href="/explore"
                                className="rounded-lg border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-800 transition hover:bg-gray-50"
                            >
                                Explore Voices
                            </Link>
                        </div>
                    </div>
                </section>

                {/* Live Real Database Highlights */}
                <Suspense
                    fallback={
                        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
                            <div className="h-64 animate-pulse rounded-2xl bg-white" />
                        </section>
                    }
                >
                    <RecentCommunityHighlights />
                </Suspense>

                {/* How Voice Box of India Works */}
                <section className="border-t border-gray-200 bg-white py-14">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                                Simple &amp; Transparent
                            </p>
                            <h2 className="mt-1 text-2xl font-bold text-gray-900">
                                How Voice Box of India Works
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                            <div className="rounded-2xl border border-gray-200 bg-[#f8f9f6] p-6 space-y-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-green-800 text-xs font-bold text-white">
                                    1
                                </span>
                                <h3 className="text-base font-bold text-gray-900">
                                    Photo &amp; Exact Address
                                </h3>
                                <p className="text-sm leading-relaxed text-gray-600">
                                    Upload a real photo and search your exact
                                    street, area, or GPS location using
                                    Geocoding so every report is grounded in a
                                    real place.
                                </p>
                            </div>

                            <div className="rounded-2xl border border-gray-200 bg-[#f8f9f6] p-6 space-y-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-green-800 text-xs font-bold text-white">
                                    2
                                </span>
                                <h3 className="text-base font-bold text-gray-900">
                                    Discover &amp; Support Locally
                                </h3>
                                <p className="text-sm leading-relaxed text-gray-600">
                                    Browse the visual Community Feed by area,
                                    city, state, or category, upvote issues,
                                    discuss solutions, and open locations on
                                    Google Maps.
                                </p>
                            </div>

                            <div className="rounded-2xl border border-gray-200 bg-[#f8f9f6] p-6 space-y-2">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-green-800 text-xs font-bold text-white">
                                    3
                                </span>
                                <h3 className="text-base font-bold text-gray-900">
                                    Verification &amp; Status Tracking
                                </h3>
                                <p className="text-sm leading-relaxed text-gray-600">
                                    Every complaint tracks transparent public
                                    stages from Reported to In Progress and
                                    Resolved, with community flagging for
                                    accuracy.
                                </p>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-green-200 bg-green-50/70 p-5 text-xs leading-relaxed text-green-950 sm:text-sm">
                            <strong>Transparency Note:</strong> Voice Box of
                            India is an independent citizen-engagement platform,
                            not an official government portal. Citizen reports
                            reflect community observations and are presented
                            openly with clear status labels.
                        </div>
                    </div>
                </section>
            </main>

            <Footer />
        </div>
    );
}
