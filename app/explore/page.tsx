import Link from "next/link";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ExploreFeed from "../components/ExploreFeed";

export default function ExplorePage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                            Civic Voices Timeline
                        </p>
                        <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                            Explore &amp; Share Ideas
                        </h1>
                        <p className="mt-1 text-sm text-gray-600">
                            Share suggestions, improvements, and community
                            appreciations across India.
                        </p>
                    </div>
                    <Link
                        href="/dashboard"
                        className="shrink-0 rounded-lg border border-green-800 bg-white px-4 py-2 text-xs font-semibold text-green-900 shadow-xs transition hover:bg-green-50 sm:text-sm"
                    >
                        View Issue Feed
                    </Link>
                </div>

                <ExploreFeed />
            </main>

            <Footer />
        </div>
    );
}
