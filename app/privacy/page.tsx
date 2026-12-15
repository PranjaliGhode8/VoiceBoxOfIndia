import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function PrivacyPolicyPage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-12 space-y-6">
                <div className="space-y-2">
                    <p className="text-sm font-semibold text-green-800">
                        LEGAL &amp; PRIVACY
                    </p>
                    <h1 className="text-3xl font-bold text-gray-900">
                        Privacy Policy
                    </h1>
                    <p className="text-sm text-gray-500">
                        Last updated: December 2026
                    </p>
                </div>

                <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4 text-sm leading-6 text-gray-700">
                    <h2 className="text-lg font-bold text-gray-900">
                        1. Information We Collect
                    </h2>
                    <p>
                        When you submit civic feedback or comments, we store the
                        content you provide along with the selected
                        administrative location (state, district, taluka, and
                        local body). We do not require personal user accounts
                        for participation.
                    </p>

                    <h2 className="text-lg font-bold text-gray-900">
                        2. Cookies
                    </h2>
                    <p>
                        We use essential HTTP-only cookies to prevent duplicate
                        support votes or content reports and to secure
                        administrative moderation sessions.
                    </p>

                    <h2 className="text-lg font-bold text-gray-900">
                        3. Personal Information &amp; Moderation
                    </h2>
                    <p>
                        Please do not include personal phone numbers, home
                        addresses, Aadhaar/ID numbers, or private details of
                        individuals in public submissions. Moderators may reject
                        or hide content that exposes private information.
                    </p>
                </section>
            </main>

            <Footer />
        </div>
    );
}
