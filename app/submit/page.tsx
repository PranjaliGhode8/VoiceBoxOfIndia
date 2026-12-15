import Navbar from "../components/Navbar";
import SubmitPostForm from "../components/SubmitPostForm";

export default function SubmitPage() {
    return (
        <main className="min-h-screen bg-[#f8f9f6]">
            <Navbar />

            <div className="mx-auto max-w-3xl px-5 py-12">
                <div className="mb-8">
                    <p className="text-sm font-semibold text-green-800">
                        YOUR VOICE MATTERS
                    </p>

                    <h1 className="mt-2 text-3xl font-bold text-gray-900">
                        Share what&apos;s happening.
                    </h1>

                    <p className="mt-3 text-gray-500">
                        Raise a concern, share an idea or appreciate positive
                        change in your community.
                    </p>
                </div>

                <SubmitPostForm />
            </div>
        </main>
    );
}
