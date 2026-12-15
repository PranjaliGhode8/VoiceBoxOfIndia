"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../../components/Navbar";

export default function AdminLoginPage() {
    const router = useRouter();
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");

        if (!password.trim()) {
            setError("Please enter the admin password.");
            return;
        }

        setLoading(true);
        try {
            const response = await fetch("/api/admin/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ password }),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                setError(result.message ?? "Unable to sign in.");
                return;
            }

            router.push("/admin");
            router.refresh();
        } catch {
            setError("Network error while signing in. Please try again.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="min-h-screen bg-[#f8f9f6]">
            <Navbar />

            <div className="mx-auto max-w-md px-5 py-16">
                <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-5">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                            Protected Area
                        </p>
                        <h1 className="mt-1 text-2xl font-bold text-gray-900">
                            Admin Moderation Sign In
                        </h1>
                        <p className="mt-2 text-sm text-gray-500">
                            Enter the server-configured admin password
                            (`ADMIN_PASSWORD` in `.env`) to review and moderate
                            citizen submissions.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label
                                htmlFor="admin-password"
                                className="mb-1.5 block text-sm font-semibold text-gray-800"
                            >
                                Admin Password
                            </label>
                            <input
                                id="admin-password"
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter admin password"
                                className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                            />
                        </div>

                        {error && (
                            <p
                                role="alert"
                                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                            >
                                {error}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-lg bg-green-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-60"
                        >
                            {loading ? "Signing in..." : "Sign In"}
                        </button>
                    </form>
                </section>
            </div>
        </main>
    );
}
