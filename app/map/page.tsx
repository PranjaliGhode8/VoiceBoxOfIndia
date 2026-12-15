import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import IndiaMapExplorer from "../components/IndiaMapExplorer";

export default function MapPage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 space-y-8">
                <div className="space-y-2">
                    <p className="text-sm font-semibold text-green-800">
                        GEOGRAPHICAL EXPLORATION
                    </p>
                    <h1 className="text-3xl font-bold text-gray-900">
                        Explore India by State &amp; Region
                    </h1>
                    <p className="text-sm text-gray-600">
                        Browse published citizen feedback aggregated at the
                        state and district level. Exact private addresses are
                        never shown.
                    </p>
                </div>

                <IndiaMapExplorer />
            </main>

            <Footer />
        </div>
    );
}
