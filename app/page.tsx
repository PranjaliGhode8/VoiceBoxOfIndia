import LocationSelector from "./components/LocationSelector";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

export default function Home() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="flex-1">

            <section className="max-w-7xl mx-auto px-6 py-20">

                <p className="text-sm font-semibold tracking-widest text-green-800 uppercase">
                    A platform for every Indian
                </p>

                <h1 className="mt-5 max-w-3xl text-5xl font-bold leading-tight text-gray-900">
                    Your voice can make
                    <span className="text-green-800"> a difference.</span>
                </h1>

                <p className="mt-6 max-w-2xl text-lg leading-8 text-gray-600">
                    Share your concerns, suggest improvements and appreciate
                    the changes happening around you.
                </p>

                <div className="mt-10 flex flex-wrap gap-4">
                    <a
                        href="/submit"
                        className="rounded-lg bg-green-800 px-6 py-3 text-white font-medium hover:bg-green-900"
                    >
                        Raise an Issue
                    </a>

                    <a
                        href="/explore"
                        className="rounded-lg border border-gray-300 bg-white px-6 py-3 text-gray-800 font-medium hover:bg-gray-50"
                    >
                        Explore Voices
                    </a>
                </div>

            </section>
            <section className="max-w-7xl mx-auto px-6 pb-16">
                <LocationSelector />
            </section>
            </main>

            <Footer />
        </div>
    );
}
