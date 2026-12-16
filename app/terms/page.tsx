import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function TermsOfUsePage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-12 space-y-6">
                <div className="space-y-2">
                    <p className="text-sm font-semibold text-green-800">
                        LEGAL &amp; GUIDELINES
                    </p>
                    <h1 className="text-3xl font-bold text-gray-900">
                        Terms of Use
                    </h1>
                    <p className="text-sm text-gray-500">
                        Last updated: December 2026
                    </p>
                </div>

                <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4 text-sm leading-6 text-gray-700">
                    <h2 className="text-lg font-bold text-gray-900">
                        1. Independent Platform
                    </h2>
                    <p>
                        Voice Box of India is an independent civic platform and is not
                        affiliated with any government body. Submitting a post
                        does not constitute an official legal or government
                        complaint.
                    </p>

                    <h2 className="text-lg font-bold text-gray-900">
                        2. Responsible Participation
                    </h2>
                    <p>
                        By submitting content, you agree not to post
                        harassment, hate speech, threats, spam, knowingly false
                        accusations, or private personal data of others.
                    </p>

                    <h2 className="text-lg font-bold text-gray-900">
                        3. Moderation
                    </h2>
                    <p>
                        All submissions are subject to moderation review and may
                        be rejected or hidden if they violate these guidelines.
                    </p>
                </section>
            </main>

            <Footer />
        </div>
    );
}
