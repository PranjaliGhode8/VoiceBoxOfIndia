"use client";

import Link from "next/link";
import { useState } from "react";
import type { TrendSummaryResult } from "../lib/summaries";

export default function DashboardSummaryPanel({
    states,
}: {
    states: { stateCode: string; stateName: string }[];
}) {
    const [stateCode, setStateCode] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [summary, setSummary] = useState<TrendSummaryResult | null>(null);

    async function handleGenerate() {
        setLoading(true);
        setError("");
        try {
            const res = await fetch("/api/dashboard/summarize", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ stateCode: stateCode || null }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setError(json.message ?? "Unable to generate trend summary.");
                return;
            }
            setSummary(json.data as TrendSummaryResult);
        } catch {
            setError("Network error while generating trend summary.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">
                        AI Civic Trend Summary
                    </h2>
                    <p className="text-xs text-gray-500">
                        Generate an evidence-backed summary of published
                        submissions with links to source posts.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={stateCode}
                        onChange={(e) => setStateCode(e.target.value)}
                        aria-label="Select state for trend summary"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="">All India</option>
                        {states.map((s) => (
                            <option key={s.stateCode} value={s.stateCode}>
                                {s.stateName}
                            </option>
                        ))}
                    </select>

                    <button
                        type="button"
                        disabled={loading}
                        onClick={handleGenerate}
                        className="rounded-lg bg-green-800 px-4 py-2 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-60"
                    >
                        {loading ? "Summarizing..." : "Generate Summary"}
                    </button>
                </div>
            </div>

            {error && (
                <p role="alert" className="text-sm text-red-700">
                    {error}
                </p>
            )}

            {summary && (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                        <span className="font-semibold text-gray-900">
                            Scope: {summary.scopeLabel} ({summary.postCount}{" "}
                            posts)
                        </span>
                        {summary.model && <span>Model: {summary.model}</span>}
                    </div>

                    <div className="whitespace-pre-wrap text-sm leading-6 text-gray-800">
                        {summary.summary}
                    </div>

                    {summary.citations.length > 0 && (
                        <div className="border-t border-gray-200 pt-3">
                            <p className="mb-2 text-xs font-semibold text-gray-700">
                                Underlying Posts:
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {summary.citations.slice(0, 6).map((c) => (
                                    <Link
                                        key={c.id}
                                        href={`/posts/${c.id}`}
                                        className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-green-800 hover:underline"
                                    >
                                        {c.title}
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
