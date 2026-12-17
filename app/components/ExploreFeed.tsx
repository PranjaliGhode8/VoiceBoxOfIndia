"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
    DESCRIPTION_MAX_LENGTH,
    DESCRIPTION_MIN_LENGTH,
    POST_CATEGORIES,
    POST_TYPE_LABELS,
    RESOLUTION_STATUS_LABELS,
    TITLE_MAX_LENGTH,
    TITLE_MIN_LENGTH,
} from "../lib/constants";
import type { PublicPostSummary } from "../lib/posts";

type LocationOption = {
    code: string;
    name: string;
};

type Pagination = {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
};

const TYPE_BADGE_STYLES: Record<string, string> = {
    COMPLAINT: "bg-amber-50 text-amber-800 border-amber-200",
    SUGGESTION: "bg-blue-50 text-blue-800 border-blue-200",
    APPRECIATION: "bg-green-50 text-green-800 border-green-200",
    PUBLIC_CONCERN: "bg-purple-50 text-purple-800 border-purple-200",
};

const QUICK_POST_TYPES = [
    { value: "SUGGESTION", label: "Suggestion / Improvement" },
    { value: "APPRECIATION", label: "Appreciate a Change" },
] as const;

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

export default function ExploreFeed() {
    const [posts, setPosts] = useState<PublicPostSummary[]>([]);
    const [pagination, setPagination] = useState<Pagination>({
        page: 1,
        limit: 12,
        total: 0,
        totalPages: 1,
    });

    const [states, setStates] = useState<LocationOption[]>([]);
    const [districts, setDistricts] = useState<LocationOption[]>([]);
    const [composeDistricts, setComposeDistricts] = useState<LocationOption[]>(
        []
    );

    // Twitter-style quick composer state (Suggestions & Appreciations)
    const [composeType, setComposeType] = useState<
        "SUGGESTION" | "APPRECIATION"
    >("SUGGESTION");
    const [composeTitle, setComposeTitle] = useState("");
    const [composeBody, setComposeBody] = useState("");
    const [composeCategory, setComposeCategory] = useState<string>(
        POST_CATEGORIES[0]
    );
    const [composeStateCode, setComposeStateCode] = useState("");
    const [composeDistrictCode, setComposeDistrictCode] = useState("");
    const [composeBusy, setComposeBusy] = useState(false);
    const [composeError, setComposeError] = useState("");
    const [composeSuccess, setComposeSuccess] = useState("");

    // Feed filter state
    const [searchInput, setSearchInput] = useState("");
    const [q, setQ] = useState("");
    const [type, setType] = useState("");
    const [category, setCategory] = useState("");
    const [stateCode, setStateCode] = useState("");
    const [districtCode, setDistrictCode] = useState("");
    const [page, setPage] = useState(1);
    const [refreshKey, setRefreshKey] = useState(0);

    const [loading, setLoading] = useState(true);
    const [aiSearching, setAiSearching] = useState(false);
    const [error, setError] = useState("");
    const [supportedIds, setSupportedIds] = useState<Record<string, boolean>>(
        {}
    );
    const [votingId, setVotingId] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        async function loadStates() {
            try {
                const res = await fetch("/api/locations/states");
                if (!res.ok) return;
                const result = await res.json();
                if (!cancelled && Array.isArray(result.data)) {
                    setStates(result.data);
                }
            } catch {
                // Keep usable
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
                const result = await res.json();
                if (!cancelled && Array.isArray(result.data)) {
                    setDistricts(result.data);
                }
            } catch {
                // Ignore
            }
        }
        loadDistricts();
        return () => {
            cancelled = true;
        };
    }, [stateCode]);

    useEffect(() => {
        if (!composeStateCode) return;
        let cancelled = false;
        async function loadComposeDistricts() {
            try {
                const res = await fetch(
                    `/api/locations/districts?stateCode=${encodeURIComponent(composeStateCode)}`
                );
                if (!res.ok) return;
                const result = await res.json();
                if (!cancelled && Array.isArray(result.data)) {
                    setComposeDistricts(result.data);
                }
            } catch {
                // Ignore
            }
        }
        loadComposeDistricts();
        return () => {
            cancelled = true;
        };
    }, [composeStateCode]);

    useEffect(() => {
        let cancelled = false;

        async function loadPosts() {
            setLoading(true);
            setError("");

            const params = new URLSearchParams();
            params.set("page", String(page));
            params.set("limit", "12");
            if (q) params.set("q", q);
            if (type) {
                params.set("type", type);
            } else {
                params.set("types", "SUGGESTION,APPRECIATION");
            }
            if (category) params.set("category", category);
            if (stateCode) params.set("stateCode", stateCode);
            if (districtCode) params.set("districtCode", districtCode);

            try {
                const res = await fetch(`/api/posts?${params.toString()}`);
                const result = await res.json();

                if (!res.ok || !result.success) {
                    throw new Error(
                        result.message ?? "Unable to load public posts."
                    );
                }

                if (!cancelled) {
                    setPosts(result.data ?? []);
                    setPagination(
                        result.pagination ?? {
                            page,
                            limit: 12,
                            total: 0,
                            totalPages: 1,
                        }
                    );
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load public posts."
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadPosts();
        return () => {
            cancelled = true;
        };
    }, [page, q, type, category, stateCode, districtCode, refreshKey]);

    async function handleQuickPost(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setComposeError("");
        setComposeSuccess("");

        const title = composeTitle.trim();
        const description = composeBody.trim();

        if (title.length < TITLE_MIN_LENGTH || title.length > TITLE_MAX_LENGTH) {
            setComposeError(
                `Headline must be between ${TITLE_MIN_LENGTH} and ${TITLE_MAX_LENGTH} characters.`
            );
            return;
        }
        if (
            description.length < DESCRIPTION_MIN_LENGTH ||
            description.length > DESCRIPTION_MAX_LENGTH
        ) {
            setComposeError(
                `Post must be between ${DESCRIPTION_MIN_LENGTH} and ${DESCRIPTION_MAX_LENGTH} characters.`
            );
            return;
        }
        if (!composeStateCode || !composeDistrictCode) {
            setComposeError("Please select your State/UT and District.");
            return;
        }

        setComposeBusy(true);
        try {
            const res = await fetch("/api/posts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type: composeType,
                    title,
                    description,
                    category: composeCategory,
                    stateCode: composeStateCode,
                    districtCode: composeDistrictCode,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setComposeError(
                    json.message ?? "Unable to share your post right now."
                );
                return;
            }
            setComposeTitle("");
            setComposeBody("");
            setComposeSuccess(
                `Submitted (ID: ${json.data.id})! Your post is now live in the public timeline.`
            );
            setPage(1);
            setRefreshKey((k) => k + 1);
        } catch {
            setComposeError("Network error while sharing your post.");
        } finally {
            setComposeBusy(false);
        }
    }

    function handleSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setPage(1);
        setQ(searchInput.trim());
    }

    async function handleSmartSearch() {
        const text = searchInput.trim();
        if (text.length < 3) {
            setError("Enter at least 3 characters for Smart AI Search.");
            return;
        }
        setError("");
        setAiSearching(true);
        try {
            const res = await fetch("/api/search/natural", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ query: text }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setError(json.message ?? "Unable to parse search query.");
                return;
            }
            const parsed = json.data;
            setType(parsed.type ?? "");
            setCategory(parsed.category ?? "");
            setStateCode(parsed.stateCode ?? "");
            setDistrictCode(parsed.districtCode ?? "");
            setQ(parsed.q ?? "");
            setPage(1);
        } catch {
            setError("Network error during Smart AI Search.");
        } finally {
            setAiSearching(false);
        }
    }

    function clearAllFilters() {
        setSearchInput("");
        setQ("");
        setType("");
        setCategory("");
        setStateCode("");
        setDistrictCode("");
        setDistricts([]);
        setPage(1);
    }

    async function handleToggleSupport(postId: string) {
        if (votingId) return;
        setVotingId(postId);
        try {
            const res = await fetch(`/api/posts/${postId}/vote`, {
                method: "POST",
            });
            const json = await res.json();
            if (res.ok && json.success && json.data) {
                const { supported, supportCount } = json.data as {
                    supported: boolean;
                    supportCount: number;
                };
                setSupportedIds((prev) => ({ ...prev, [postId]: supported }));
                setPosts((prev) =>
                    prev.map((item) =>
                        item.id === postId ? { ...item, supportCount } : item
                    )
                );
            }
        } catch {
            // Keep UI responsive
        } finally {
            setVotingId(null);
        }
    }

    async function handleSharePost(post: PublicPostSummary) {
        const shareUrl = `${window.location.origin}/posts/${post.id}`;
        try {
            if (navigator.share) {
                await navigator.share({
                    title: post.title,
                    text: post.descriptionPreview,
                    url: shareUrl,
                });
                return;
            }
        } catch {
            // Fall back to clipboard
        }
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopiedId(post.id);
            setTimeout(() => {
                setCopiedId((cur) => (cur === post.id ? null : cur));
            }, 2000);
        } catch {
            // Ignore clipboard errors
        }
    }

    async function handleDeletePost(postId: string) {
        setDeletingId(postId);
        try {
            const res = await fetch(`/api/posts/${postId}`, {
                method: "DELETE",
            });
            const json = await res.json();
            if (res.ok && json.success) {
                setPosts((prev) => prev.filter((p) => p.id !== postId));
                setPagination((prev) => ({
                    ...prev,
                    total: Math.max(0, prev.total - 1),
                }));
            }
        } finally {
            setDeletingId(null);
        }
    }

    const hasActiveFilters = Boolean(
        q || type || category || stateCode || districtCode
    );

    return (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="space-y-6 lg:col-span-8">
                {/* Twitter-style Quick Composer for Suggestions & Appreciations */}
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-gray-900">
                        Share a Suggestion, Improvement, or Appreciation
                    </h2>
                    <Link
                        href="/submit"
                        className="text-xs font-semibold text-green-800 hover:underline"
                    >
                        Raising a Complaint? Use Exact Location Form &rarr;
                    </Link>
                </div>

                <form onSubmit={handleQuickPost} className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                        {QUICK_POST_TYPES.map((item) => (
                            <button
                                key={item.value}
                                type="button"
                                onClick={() => setComposeType(item.value)}
                                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                    composeType === item.value
                                        ? "bg-green-800 text-white"
                                        : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    <input
                        type="text"
                        value={composeTitle}
                        onChange={(e) => setComposeTitle(e.target.value)}
                        maxLength={TITLE_MAX_LENGTH}
                        placeholder="Short headline (e.g., Solar lights along Ward 5 park look great!)"
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    />

                    <textarea
                        rows={3}
                        value={composeBody}
                        onChange={(e) => setComposeBody(e.target.value)}
                        maxLength={DESCRIPTION_MAX_LENGTH}
                        placeholder="What improvement do you suggest or what positive change do you appreciate?"
                        className="w-full rounded-xl border border-gray-200 bg-gray-50/70 p-3 text-sm transition focus:border-green-700 focus:bg-white focus:outline-none"
                    />
                    <div className="flex justify-end text-[11px] text-gray-400">
                        {composeBody.length}/{DESCRIPTION_MAX_LENGTH}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <select
                            value={composeCategory}
                            onChange={(e) => setComposeCategory(e.target.value)}
                            aria-label="Category"
                            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs"
                        >
                            {POST_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                    {c}
                                </option>
                            ))}
                        </select>

                        <select
                            value={composeStateCode}
                            onChange={(e) => {
                                setComposeStateCode(e.target.value);
                                setComposeDistrictCode("");
                                setComposeDistricts([]);
                            }}
                            aria-label="Your State"
                            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs"
                        >
                            <option value="">Select State / UT</option>
                            {states.map((s) => (
                                <option key={s.code} value={s.code}>
                                    {s.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={composeDistrictCode}
                            onChange={(e) =>
                                setComposeDistrictCode(e.target.value)
                            }
                            disabled={!composeStateCode}
                            aria-label="Your District"
                            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs disabled:bg-gray-100"
                        >
                            <option value="">Select District</option>
                            {composeDistricts.map((d) => (
                                <option key={d.code} value={d.code}>
                                    {d.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {composeError && (
                        <p role="alert" className="text-xs text-red-700">
                            {composeError}
                        </p>
                    )}

                    {composeSuccess && (
                        <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">
                            {composeSuccess}
                        </p>
                    )}

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={composeBusy}
                            className="rounded-full bg-green-800 px-5 py-2 text-xs font-semibold text-white hover:bg-green-900 disabled:opacity-60"
                        >
                            {composeBusy ? "Posting..." : "Post to Timeline"}
                        </button>
                    </div>
                </form>
            </section>

            {/* Segmented Voice Tabs + Search & Filters */}
            <section className="rounded-2xl border border-gray-200/90 bg-white p-4 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 pb-3">
                    {[
                        { value: "", label: "All Voices" },
                        { value: "SUGGESTION", label: "Suggestions" },
                        { value: "APPRECIATION", label: "Appreciations" },
                    ].map((tab) => {
                        const active = type === tab.value;
                        return (
                            <button
                                key={tab.label}
                                type="button"
                                onClick={() => {
                                    setType(tab.value);
                                    setPage(1);
                                }}
                                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                    active
                                        ? "bg-green-900 text-white shadow-xs"
                                        : "bg-gray-100 text-gray-700 hover:bg-gray-200/70"
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <form
                    onSubmit={handleSearchSubmit}
                    className="flex flex-col gap-2 sm:flex-row"
                >
                    <input
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search timeline..."
                        className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-sm"
                    />
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            className="rounded-full bg-green-800 px-4 py-2 text-xs font-semibold text-white hover:bg-green-900"
                        >
                            Search
                        </button>
                        <button
                            type="button"
                            disabled={aiSearching}
                            onClick={handleSmartSearch}
                            className="rounded-full border border-green-700 bg-green-50 px-4 py-2 text-xs font-semibold text-green-800 hover:bg-green-100 disabled:opacity-60"
                        >
                            {aiSearching ? "Parsing..." : "Smart AI"}
                        </button>
                    </div>
                </form>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <select
                        value={type}
                        onChange={(e) => {
                            setType(e.target.value);
                            setPage(1);
                        }}
                        aria-label="Filter by post type"
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                        <option value="">All Voices</option>
                        {QUICK_POST_TYPES.map((item) => (
                            <option key={item.value} value={item.value}>
                                {item.label}
                            </option>
                        ))}
                    </select>

                    <select
                        value={category}
                        onChange={(e) => {
                            setCategory(e.target.value);
                            setPage(1);
                        }}
                        aria-label="Filter by category"
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                        <option value="">All Categories</option>
                        {POST_CATEGORIES.map((item) => (
                            <option key={item} value={item}>
                                {item}
                            </option>
                        ))}
                    </select>

                    <select
                        value={stateCode}
                        onChange={(e) => {
                            setStateCode(e.target.value);
                            setDistrictCode("");
                            setDistricts([]);
                            setPage(1);
                        }}
                        aria-label="Filter by state"
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                        <option value="">All States</option>
                        {states.map((item) => (
                            <option key={item.code} value={item.code}>
                                {item.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={districtCode}
                        onChange={(e) => {
                            setDistrictCode(e.target.value);
                            setPage(1);
                        }}
                        disabled={!stateCode}
                        aria-label="Filter by district"
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-gray-100"
                    >
                        <option value="">All Districts</option>
                        {districts.map((item) => (
                            <option key={item.code} value={item.code}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </div>

                {hasActiveFilters && (
                    <div className="flex items-center justify-between text-xs text-gray-600">
                        <span>{pagination.total} matching posts</span>
                        <button
                            type="button"
                            onClick={clearAllFilters}
                            className="font-semibold text-green-800 hover:underline"
                        >
                            Clear filters
                        </button>
                    </div>
                )}
            </section>

            {error && (
                <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    {error}
                </div>
            )}

            {/* Twitter-style Timeline */}
            {loading ? (
                <div className="space-y-3">
                    {[1, 2, 3].map((n) => (
                        <div
                            key={n}
                            className="rounded-2xl border border-gray-200 bg-white p-4 space-y-3"
                        >
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 animate-pulse rounded-full bg-gray-200" />
                                <div className="space-y-1.5 flex-1">
                                    <div className="h-3.5 w-40 animate-pulse rounded bg-gray-200" />
                                    <div className="h-4 w-2/3 animate-pulse rounded bg-gray-100" />
                                </div>
                            </div>
                            <div className="h-12 w-full animate-pulse rounded bg-gray-100" />
                        </div>
                    ))}
                </div>
            ) : posts.length === 0 ? (
                <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
                    No published voices match your filters yet.
                </div>
            ) : (
                <div className="divide-y divide-gray-200/90 overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-xs">
                    {posts.map((post) => {
                        const locationText = [
                            post.areaName ?? post.localityName,
                            post.districtName,
                            post.stateName,
                        ]
                            .filter(Boolean)
                            .join(", ");
                        const isSupported = Boolean(supportedIds[post.id]);

                        return (
                            <article
                                key={post.id}
                                className="p-4 transition hover:bg-gray-50/70 sm:p-5"
                            >
                                <div className="flex items-start gap-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-800 text-xs font-bold text-white shadow-xs">
                                        {post.stateName.slice(0, 2).toUpperCase()}
                                    </div>

                                    <div className="min-w-0 flex-1 space-y-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-bold text-gray-900">
                                                    {post.category}
                                                </span>
                                                <span
                                                    className={`rounded-full border px-2 py-0.5 font-semibold ${
                                                        TYPE_BADGE_STYLES[
                                                            post.type
                                                        ] ??
                                                        "bg-gray-100 text-gray-800 border-gray-200"
                                                    }`}
                                                >
                                                    {POST_TYPE_LABELS[
                                                        post.type
                                                    ] ?? post.type}
                                                </span>
                                                <span className="text-gray-400">
                                                    &bull;{" "}
                                                    {formatDate(
                                                        post.publishedAt ??
                                                            post.createdAt
                                                    )}
                                                </span>
                                            </div>

                                            {post.canManage && (
                                                <button
                                                    type="button"
                                                    disabled={
                                                        deletingId === post.id
                                                    }
                                                    onClick={() =>
                                                        handleDeletePost(
                                                            post.id
                                                        )
                                                    }
                                                    className="rounded-md border border-red-200 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                                                >
                                                    {deletingId === post.id
                                                        ? "Deleting..."
                                                        : "Delete"}
                                                </button>
                                            )}
                                        </div>

                                        <h3 className="text-lg font-bold leading-snug text-gray-900">
                                            <Link
                                                href={`/posts/${post.id}`}
                                                className="hover:text-green-800"
                                            >
                                                {post.title}
                                            </Link>
                                        </h3>

                                        <p className="text-[15px] leading-relaxed text-gray-700">
                                            {post.descriptionPreview}
                                        </p>

                                        {post.imageUrl && (
                                            <Link href={`/posts/${post.id}`}>
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={post.imageUrl}
                                                    alt={post.title}
                                                    className="mt-2 max-h-64 w-full rounded-xl border border-gray-200 object-cover"
                                                />
                                            </Link>
                                        )}

                                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-gray-600">
                                            <div className="flex items-center gap-4">
                                                <button
                                                    type="button"
                                                    disabled={
                                                        votingId === post.id
                                                    }
                                                    onClick={() =>
                                                        handleToggleSupport(
                                                            post.id
                                                        )
                                                    }
                                                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-medium transition ${
                                                        isSupported
                                                            ? "bg-green-50 font-semibold text-green-800"
                                                            : "hover:bg-gray-100"
                                                    }`}
                                                >
                                                    <span>
                                                        {isSupported
                                                            ? "Supported"
                                                            : "Support"}
                                                    </span>
                                                    <span>
                                                        ({post.supportCount})
                                                    </span>
                                                </button>

                                                <Link
                                                    href={`/posts/${post.id}#comments`}
                                                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-medium hover:bg-gray-100"
                                                >
                                                    Replies ({post.commentCount})
                                                </Link>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleSharePost(post)
                                                    }
                                                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 font-medium hover:bg-gray-100"
                                                >
                                                    {copiedId === post.id
                                                        ? "Copied!"
                                                        : "Share"}
                                                </button>
                                            </div>

                                            <div className="flex items-center gap-2 text-[11px] text-gray-500">
                                                <span>{locationText}</span>
                                                <span className="font-semibold text-green-800">
                                                    &bull;{" "}
                                                    {RESOLUTION_STATUS_LABELS[
                                                        post.resolutionStatus
                                                    ] ?? post.resolutionStatus}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {pagination.totalPages > 1 && (
                <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm">
                    <button
                        type="button"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={pagination.page <= 1}
                        className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        Previous
                    </button>
                    <span className="text-xs text-gray-600">
                        Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <button
                        type="button"
                        onClick={() =>
                            setPage((p) =>
                                Math.min(pagination.totalPages, p + 1)
                            )
                        }
                        disabled={pagination.page >= pagination.totalPages}
                        className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        Next
                    </button>
                </div>
            )}
            </div>

            {/* Desktop Sidebar */}
            <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
                <div className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs space-y-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                            Voices Timeline
                        </p>
                        <p className="mt-1 text-2xl font-bold text-gray-900">
                            {pagination.total}{" "}
                            <span className="text-sm font-medium text-gray-500">
                                {pagination.total === 1
                                    ? "shared voice"
                                    : "shared voices"}
                            </span>
                        </p>
                    </div>
                    <p className="text-xs leading-relaxed text-gray-600">
                        Use Explore for ideas, suggestions, and positive
                        changes. Need to report a physical civic issue with a
                        photo and map location?
                    </p>
                    <Link
                        href="/submit"
                        className="block w-full rounded-xl bg-green-800 px-4 py-2.5 text-center text-xs font-semibold text-white transition hover:bg-green-900"
                    >
                        + Raise an Issue
                    </Link>
                </div>

                <div className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                        Explore by Topic
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setCategory("");
                                setPage(1);
                            }}
                            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                                category === ""
                                    ? "bg-green-900 text-white"
                                    : "bg-gray-100 text-gray-700 hover:bg-green-50 hover:text-green-900"
                            }`}
                        >
                            All Topics
                        </button>
                        {POST_CATEGORIES.map((cat) => (
                            <button
                                key={`topic-${cat}`}
                                type="button"
                                onClick={() => {
                                    setCategory(cat);
                                    setPage(1);
                                }}
                                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                                    category === cat
                                        ? "bg-green-900 text-white"
                                        : "bg-gray-100 text-gray-700 hover:bg-green-50 hover:text-green-900"
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="rounded-2xl border border-green-200/80 bg-green-50/60 p-5 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-green-900">
                        Community Guidelines
                    </h3>
                    <p className="text-xs leading-relaxed text-green-950/90">
                        Keep suggestions constructive, celebrate local
                        improvements honestly, and avoid sharing private phone
                        numbers or personal information.
                    </p>
                </div>
            </aside>
        </div>
    );
}
