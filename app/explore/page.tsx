import Navbar from "../components/Navbar";
import ExploreFeed from "../components/ExploreFeed";

export default function ExplorePage() {
    return (
        <main className="min-h-screen bg-[#f8f9f6]">
            <Navbar />

            <div className="mx-auto max-w-6xl px-5 py-10">
                <div className="mb-8">
                    <p className="text-sm font-semibold text-green-800">
                        PUBLIC VOICES
                    </p>

                    <h1 className="mt-2 text-3xl font-bold text-gray-900">
                        Explore Civic Feedback Across India
                    </h1>

                    <p className="mt-2 text-gray-600">
                        Browse published complaints, suggestions, appreciations,
                        and public concerns by category and location.
                    </p>
                </div>

                <ExploreFeed />
            </div>
        </main>
    );
}
