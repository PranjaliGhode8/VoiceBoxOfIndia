import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ExploreFeed from "../components/ExploreFeed";

export default function ExplorePage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 space-y-6">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                        Civic Timeline
                    </p>
                    <h1 className="mt-1 text-2xl font-bold text-gray-900">
                        Explore &amp; Share Ideas
                    </h1>
                    <p className="mt-1 text-sm text-gray-600">
                        Post suggestions, improvements, and appreciations or
                        follow citizen updates across India.
                    </p>
                </div>

                <ExploreFeed />
            </main>

            <Footer />
        </div>
    );
}
