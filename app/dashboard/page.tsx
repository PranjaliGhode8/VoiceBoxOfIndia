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

            <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 space-y-6">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                            Community Feed
                        </h1>
                        <p className="mt-1 text-sm text-gray-600">
                            See what&apos;s happening around your community.
                        </p>
                    </div>
                    <Link
                        href="/submit"
                        className="shrink-0 rounded-lg bg-green-800 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-green-900 sm:text-sm"
                    >
                        + Raise Issue
                    </Link>
                </div>

                <Suspense
                    fallback={
                        <div className="space-y-4">
                            <div className="h-12 animate-pulse rounded-xl bg-white" />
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
