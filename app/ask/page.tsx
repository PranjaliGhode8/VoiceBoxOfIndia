import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import AskYourCity from "../components/AskYourCity";

export default function AskPage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 space-y-8">
                <div className="space-y-2">
                    <p className="text-sm font-semibold text-green-800">
                        ASK YOUR CITY &bull; RAG
                    </p>
                    <h1 className="text-3xl font-bold text-gray-900">
                        Ask Questions About Civic Feedback
                    </h1>
                    <p className="text-sm text-gray-600">
                        Answers are grounded strictly in published citizen
                        submissions and include links to the original posts.
                    </p>
                </div>

                <AskYourCity />
            </main>

            <Footer />
        </div>
    );
}
