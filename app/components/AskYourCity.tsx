"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { POST_TYPE_LABELS } from "../lib/constants";
import type { AskYourCityResult } from "../lib/rag";

type LocationOption = {
    code: string;
    name: string;
};

const EXAMPLE_QUESTIONS = [
    "What are citizens saying about roads and infrastructure?",
    "Summarize the latest water supply complaints.",
    "What suggestions have been shared for public transport?",
    "Which civic issues are most supported right now?",
];

export default function AskYourCity() {
    const [question, setQuestion] = useState("");
    const [states, setStates] = useState<LocationOption[]>([]);
    const [districts, setDistricts] = useState<LocationOption[]>([]);
    const [stateCode, setStateCode] = useState("");
    const [districtCode, setDistrictCode] = useState("");

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState<AskYourCityResult | null>(null);

    useEffect(() => {
        let cancelled = false;
        async function loadStates() {
            try {
                const res = await fetch("/api/locations/states");
                if (!res.ok) return;
                const json = await res.json();
                if (!cancelled && Array.isArray(json.data)) {
                    setStates(json.data);
                }
            } catch {
                // Optional filter
            }
        }
        loadStates();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!stateCode) return;
        let cancelled = false;
        async function loadDistricts() {
            try {
                const res = await fetch(
                    `/api/locations/districts?stateCode=${encodeURIComponent(stateCode)}`
                );
                if (!res.ok) return;
                const json = await res.json();
                if (!cancelled && Array.isArray(json.data)) {
                    setDistricts(json.data);
                }
            } catch {
                // Optional filter
            }
        }
        loadDistricts();
        return () => {
            cancelled = true;
        };
    }, [stateCode]);

    async function submitQuestion(text: string) {
        const trimmed = text.trim();
        setError("");

        if (trimmed.length < 4) {
            setError("Please enter a question (at least 4 characters).");
            return;
        }

        setLoading(true);
        try {
            const res = await fetch("/api/ask", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    question: trimmed,
                    stateCode: stateCode || null,
                    districtCode: districtCode || null,
                }),
            });

            const json = await res.json();
            if (!res.ok || !json.success) {
                setError(
                    json.message ?? "Unable to answer your question right now."
                );
                return;
            }
            setResult(json.data as AskYourCityResult);
        } catch {
            setError("Network error while querying Ask Your City.");
        } finally {
            setLoading(false);
        }
    }

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        submitQuestion(question);
    }

    return (
        <div className="space-y-6">
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label
                            htmlFor="ask-question"
                            className="mb-2 block text-sm font-semibold text-gray-800"
                        >
                            Ask a question about published citizen feedback
                        </label>
                        <textarea
                            id="ask-question"
                            rows={3}
                            maxLength={500}
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            placeholder="e.g., What are people saying about water supply or roads in my district?"
                            className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <select
                            value={stateCode}
                            onChange={(e) => {
                                setStateCode(e.target.value);
                                setDistrictCode("");
                                setDistricts([]);
                            }}
                            aria-label="Optional state filter"
                            className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                        >
                            <option value="">All States / UTs (optional)</option>
                            {states.map((s) => (
                                <option key={s.code} value={s.code}>
                                    {s.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={districtCode}
                            onChange={(e) => setDistrictCode(e.target.value)}
                            disabled={!stateCode}
                            aria-label="Optional district filter"
                            className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm disabled:bg-gray-100"
                        >
                            <option value="">All Districts (optional)</option>
                            {districts.map((d) => (
                                <option key={d.code} value={d.code}>
                                    {d.name}
                                </option>
                            ))}
                        </select>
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
                        className="rounded-lg bg-green-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-60"
                    >
                        {loading ? "Researching..." : "Ask Your City"}
                    </button>
                </form>

                <div className="border-t border-gray-100 pt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Try an example
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {EXAMPLE_QUESTIONS.map((example) => (
                            <button
                                key={example}
                                type="button"
                                onClick={() => {
                                    setQuestion(example);
                                    submitQuestion(example);
                                }}
                                className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs text-gray-700 hover:border-green-300 hover:bg-green-50"
                            >
                                {example}
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            {result && (
                <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-bold text-gray-900">
                            Evidence-Based Summary
                        </h2>
                        <span className="text-xs text-gray-500">
                            {result.model
                                ? `${result.model} \u2022 ${result.latencyMs}ms`
                                : `${result.latencyMs}ms`}
                        </span>
                    </div>

                    <div className="whitespace-pre-wrap text-sm leading-7 text-gray-800">
                        {result.answer}
                    </div>

                    {result.citations.length > 0 && (
                        <div className="border-t border-gray-100 pt-4 space-y-3">
                            <h3 className="text-sm font-semibold text-gray-900">
                                Cited Citizen Submissions (
                                {result.citations.length})
                            </h3>
                            <ul className="space-y-2">
                                {result.citations.map((item) => (
                                    <li
                                        key={item.id}
                                        className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <Link
                                                href={`/posts/${item.id}`}
                                                className="font-semibold text-green-800 hover:underline"
                                            >
                                                {item.title}
                                            </Link>
                                            <span className="font-mono text-xs text-gray-400">
                                                {item.id}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-xs text-gray-600">
                                            {POST_TYPE_LABELS[item.type] ??
                                                item.type}{" "}
                                            &bull; {item.category} &bull;{" "}
                                            {[
                                                item.localBodyName,
                                                item.districtName,
                                                item.stateName,
                                            ]
                                                .filter(Boolean)
                                                .join(", ")}{" "}
                                            &bull; {item.supportCount} support
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
