import Link from "next/link";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function AboutPage() {
    return (
        <div className="flex min-h-screen flex-col bg-[#f8f9f6]">
            <Navbar />

            <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-12 space-y-8">
                <section className="space-y-3">
                    <p className="text-sm font-semibold text-green-800">
                        ABOUT AWAAZ INDIA
                    </p>
                    <h1 className="text-3xl font-bold text-gray-900">
                        Turning individual citizen feedback into organized civic
                        insight.
                    </h1>
                    <p className="text-base leading-7 text-gray-600">
                        Voice Box of India is an independent civic engagement platform
                        where citizens across India can report local problems,
                        propose improvements, highlight public concerns, and
                        appreciate positive changes in their communities.
                    </p>
                </section>

                <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                    <h2 className="text-xl font-bold text-gray-900">
                        Important Transparency Notice
                    </h2>
                    <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-gray-700">
                        <li>
                            Voice Box of India is <strong>not</strong> an official
                            government portal and does not automatically forward
                            complaints to government authorities.
                        </li>
                        <li>
                            Published posts represent citizen-submitted
                            experiences and opinions, not verified official
                            facts.
                        </li>
                        <li>
                            Submissions go through moderation review before
                            appearing publicly to help protect privacy and
                            prevent harassment or spam.
                        </li>
                    </ul>
                </section>

                <div className="flex flex-wrap gap-3">
                    <Link
                        href="/submit"
                        className="rounded-lg bg-green-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-900"
                    >
                        Raise an Issue
                    </Link>
                    <Link
                        href="/explore"
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                    >
                        Explore Voices
                    </Link>
                </div>
            </main>

            <Footer />
        </div>
    );
}
