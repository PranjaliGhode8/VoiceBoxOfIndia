import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import DashboardSummaryPanel from "../components/DashboardSummaryPanel";
import { getCivicDashboardData } from "../lib/analytics";
import {
    POST_TYPE_LABELS,
    RESOLUTION_STATUS_LABELS,
} from "../lib/constants";

function DistributionBar({
    label,
    count,
    maxCount,
}: {
    label: string;
    count: number;
    maxCount: number;
}) {
    const pct = maxCount > 0 ? Math.round((count / maxCount) * 100) : 0;
    return (
        <div className="space-y-1">
            <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-gray-800">{label}</span>
                <span className="font-semibold text-gray-900">{count}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                <div
                    className="h-full rounded-full bg-green-800"
                    style={{ width: `${pct}%` }}
                />
            </div>
        </div>
    );
}

async function DashboardMetrics() {
    await connection();
    const data = await getCivicDashboardData();
    const maxCategory = Math.max(1, ...data.byCategory.map((c) => c.count));
    const maxState = Math.max(1, ...data.byState.map((s) => s.count));
    const maxDistrict = Math.max(1, ...data.byDistrict.map((d) => d.count));

    return (
        <div className="space-y-8">
            {/* KPI Cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Published Posts
                    </p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">
                        {data.totals.publishedPosts}
                    </p>
                </div>
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Citizen Support Votes
                    </p>
                    <p className="mt-2 text-3xl font-bold text-green-800">
                        {data.totals.totalVotes}
                    </p>
                </div>
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Community Comments
                    </p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">
                        {data.totals.totalComments}
                    </p>
                </div>
            </section>

            {data.totals.publishedPosts === 0 ? (
                <section className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm space-y-3">
                    <h2 className="text-lg font-semibold text-gray-900">
                        No published data yet
                    </h2>
                    <p className="text-sm text-gray-500">
                        Dashboard charts populate automatically from published
                        citizen submissions.
                    </p>
                    <div className="pt-2">
                        <Link
                            href="/submit"
                            className="inline-block rounded-lg bg-green-800 px-4 py-2 text-sm font-semibold text-white hover:bg-green-900"
                        >
                            Raise an Issue
                        </Link>
                    </div>
                </section>
            ) : (
                <>
                    {/* Type & Resolution */}
                    <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                            <h2 className="text-lg font-bold text-gray-900">
                                Submissions by Type
                            </h2>
                            <div className="space-y-3">
                                {data.byType.map((item) => (
                                    <DistributionBar
                                        key={item.type}
                                        label={
                                            POST_TYPE_LABELS[item.type] ??
                                            item.type
                                        }
                                        count={item.count}
                                        maxCount={data.totals.publishedPosts}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                            <h2 className="text-lg font-bold text-gray-900">
                                Resolution Status Distribution
                            </h2>
                            <div className="space-y-3">
                                {data.byResolutionStatus.map((item) => (
                                    <DistributionBar
                                        key={item.status}
                                        label={
                                            RESOLUTION_STATUS_LABELS[
                                                item.status
                                            ] ?? item.status
                                        }
                                        count={item.count}
                                        maxCount={data.totals.publishedPosts}
                                    />
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Category & States */}
                    <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                            <h2 className="text-lg font-bold text-gray-900">
                                Top Civic Categories
                            </h2>
                            <div className="space-y-3">
                                {data.byCategory.map((item) => (
                                    <DistributionBar
                                        key={item.category}
                                        label={item.category}
                                        count={item.count}
                                        maxCount={maxCategory}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                            <h2 className="text-lg font-bold text-gray-900">
                                Top States / UTs
                            </h2>
                            <div className="space-y-3">
                                {data.byState.map((item) => (
                                    <DistributionBar
                                        key={item.stateCode}
                                        label={item.stateName}
                                        count={item.count}
                                        maxCount={maxState}
                                    />
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Top Districts & Most Supported */}
                    <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                            <h2 className="text-lg font-bold text-gray-900">
                                Top Districts
                            </h2>
                            <div className="space-y-3">
                                {data.byDistrict.map((item) => (
                                    <DistributionBar
                                        key={item.districtCode}
                                        label={`${item.districtName}, ${item.stateName}`}
                                        count={item.count}
                                        maxCount={maxDistrict}
                                    />
                                ))}
                            </div>
                        </div>

                        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                            <h2 className="text-lg font-bold text-gray-900">
                                Most Supported Voices
                            </h2>
                            <ul className="divide-y divide-gray-100">
                                {data.topSupported.map((post) => (
                                    <li
                                        key={post.id}
                                        className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                                    >
                                        <div>
                                            <Link
                                                href={`/posts/${post.id}`}
                                                className="text-sm font-semibold text-gray-900 hover:text-green-800"
                                            >
                                                {post.title}
                                            </Link>
                                            <p className="mt-0.5 text-xs text-gray-500">
                                                {post.category} &bull;{" "}
                                                {post.districtName},{" "}
                                                {post.stateName}
                                            </p>
                                        </div>
                                        <span className="shrink-0 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                                            {post.supportCount} support
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </section>

                    <DashboardSummaryPanel
                        states={data.byState.map((s) => ({
                            stateCode: s.stateCode,
                            stateName: s.stateName,
                        }))}
                    />
                </>
            )}
        </div>
    );
}

export default function DashboardPage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 space-y-8">
                <div className="space-y-2">
                    <p className="text-sm font-semibold text-green-800">
                        CIVIC INTELLIGENCE
                    </p>
                    <h1 className="text-3xl font-bold text-gray-900">
                        Civic Feedback Dashboard
                    </h1>
                    <p className="text-sm text-gray-600">
                        Live aggregations from published citizen submissions.
                        These metrics reflect platform submissions, not official
                        government statistics.
                    </p>
                </div>

                <Suspense
                    fallback={
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            {[1, 2, 3].map((n) => (
                                <div
                                    key={n}
                                    className="h-28 animate-pulse rounded-2xl border border-gray-200 bg-white"
                                />
                            ))}
                        </div>
                    }
                >
                    <DashboardMetrics />
                </Suspense>
            </main>

            <Footer />
        </div>
    );
}
