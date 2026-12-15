"use client";

import { useState } from "react";

type TranslationResult = {
    targetLanguage: string;
    detectedSource: string;
    translatedTitle: string;
    translatedBody: string;
};

type TranslatablePostBodyProps = {
    postId: string;
    originalTitle: string;
    originalDescription: string;
    imageUrl?: string | null;
    submittedDateLabel: string;
    locationLabel: string;
    settlementLabel: string | null;
    coordinatesLabel?: string | null;
};

const LANGUAGE_OPTIONS = [
    { code: "original", label: "Original" },
    { code: "en", label: "English" },
    { code: "hi", label: "हिन्दी" },
    { code: "mr", label: "मराठी" },
] as const;

export default function TranslatablePostBody({
    postId,
    originalTitle,
    originalDescription,
    imageUrl,
    submittedDateLabel,
    locationLabel,
    settlementLabel,
    coordinatesLabel,
}: TranslatablePostBodyProps) {
    const [activeLang, setActiveLang] = useState<string>("original");
    const [cache, setCache] = useState<Record<string, TranslationResult>>({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleSelectLanguage(code: string) {
        setError("");
        if (code === "original") {
            setActiveLang("original");
            return;
        }
        if (cache[code]) {
            setActiveLang(code);
            return;
        }

        setLoading(true);
        try {
            const res = await fetch(`/api/posts/${postId}/translate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ targetLanguage: code }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setError(json.message ?? "Unable to translate this post.");
                return;
            }
            const item = json.data as TranslationResult;
            setCache((prev) => ({ ...prev, [code]: item }));
            setActiveLang(code);
        } catch {
            setError("Translation service is currently unavailable.");
        } finally {
            setLoading(false);
        }
    }

    const currentTranslation =
        activeLang !== "original" ? cache[activeLang] : null;
    const displayTitle = currentTranslation
        ? currentTranslation.translatedTitle
        : originalTitle;
    const displayDescription = currentTranslation
        ? currentTranslation.translatedBody
        : originalDescription;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                        {displayTitle}
                    </h1>
                    <p className="text-sm text-gray-500">
                        Submitted on {submittedDateLabel}
                        {currentTranslation && (
                            <span className="ml-2 text-xs text-green-800">
                                (Translated from{" "}
                                {currentTranslation.detectedSource})
                            </span>
                        )}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    {LANGUAGE_OPTIONS.map((opt) => (
                        <button
                            key={opt.code}
                            type="button"
                            disabled={loading}
                            onClick={() => handleSelectLanguage(opt.code)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                                activeLang === opt.code
                                    ? "bg-green-800 text-white"
                                    : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                            } disabled:opacity-60`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && (
                <p
                    role="alert"
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                >
                    {error}
                </p>
            )}

            {imageUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                    src={imageUrl}
                    alt={displayTitle}
                    className="max-h-96 w-full rounded-xl border border-gray-200 object-cover"
                />
            )}

            <div className="rounded-xl bg-gray-50 p-4 text-sm text-gray-700 space-y-1">
                <p className="font-semibold text-gray-900">Location</p>
                <p>{locationLabel}</p>
                {settlementLabel && (
                    <p className="text-xs text-gray-500">
                        Area type: {settlementLabel}
                    </p>
                )}
                {coordinatesLabel && (
                    <p className="text-xs text-gray-500">
                        Approximate coordinates: {coordinatesLabel}
                    </p>
                )}
            </div>

            <div className="whitespace-pre-wrap text-base leading-7 text-gray-800">
                {displayDescription}
            </div>
        </div>
    );
}
