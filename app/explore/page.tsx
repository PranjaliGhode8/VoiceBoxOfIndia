import Link from "next/link";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ExploreFeed from "../components/ExploreFeed";

export default function ExplorePage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:py-10 space-y-8">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-gray-200/80 pb-6">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-green-800">
                            Civic Voices Timeline
                        </p>
                        <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
                            Explore &amp; Share Ideas
                        </h1>
                        <p className="mt-1.5 text-sm text-gray-600 sm:text-base">
                            Share suggestions, improvements, and positive
                            community appreciations across India.
                        </p>
                    </div>
                    <Link
                        href="/dashboard"
                        className="shrink-0 rounded-xl border border-green-800 bg-white px-5 py-3 text-sm font-semibold text-green-900 shadow-xs transition hover:bg-green-50"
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
