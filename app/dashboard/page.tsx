import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import DashboardFeedClient from "../components/DashboardFeedClient";
import { getPublishedPosts } from "../lib/posts";
import { getExistingVoterToken } from "../lib/voter";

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

    const viewerToken = await getExistingVoterToken();
    const feed = await getPublishedPosts(
        {
            page: 1,
            limit: 20,
            types: ["COMPLAINT", "PUBLIC_CONCERN"],
        },
        viewerToken
    );

    return (
        <DashboardFeedClient
            initialPosts={feed.items}
            initialTotal={feed.pagination.total}
        />
    );
}

export default function DashboardPage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:py-10 space-y-8">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-gray-200/80 pb-6">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-green-800">
                            Visual Civic Feed
                        </p>
                        <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
                            Community Feed
                        </h1>
                        <p className="mt-1.5 text-sm text-gray-600 sm:text-base">
                            See verified photos, exact locations, and real-time
                            status updates from citizens across India.
                        </p>
                    </div>
                    <Link
                        href="/submit"
                        className="shrink-0 rounded-xl bg-green-800 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-green-900"
                    >
                        + Raise an Issue
                    </Link>
                </div>

                <Suspense
                    fallback={
                        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                            <div className="space-y-5 lg:col-span-8">
                                <div className="h-14 animate-pulse rounded-2xl bg-white" />
                                <div className="h-[460px] animate-pulse rounded-2xl bg-white" />
                            </div>
                            <div className="hidden h-80 animate-pulse rounded-2xl bg-white lg:col-span-4 lg:block" />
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
