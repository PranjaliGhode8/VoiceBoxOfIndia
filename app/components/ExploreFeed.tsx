"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
    POST_CATEGORIES,
    POST_TYPES,
    POST_TYPE_LABELS,
    RESOLUTION_STATUS_LABELS,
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

    const [searchInput, setSearchInput] = useState("");
    const [q, setQ] = useState("");
    const [type, setType] = useState("");
    const [category, setCategory] = useState("");
    const [stateCode, setStateCode] = useState("");
    const [districtCode, setDistrictCode] = useState("");
    const [settlementType, setSettlementType] = useState("");
    const [page, setPage] = useState(1);

    const [loading, setLoading] = useState(true);
    const [aiSearching, setAiSearching] = useState(false);
    const [error, setError] = useState("");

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
                // Keep filter usable even if state options fail to load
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
                // Ignore transient district load error
            }
        }

        loadDistricts();
        return () => {
            cancelled = true;
        };
    }, [stateCode]);

    useEffect(() => {
        let cancelled = false;

        async function loadPosts() {
            setLoading(true);
            setError("");

            const params = new URLSearchParams();
            params.set("page", String(page));
            params.set("limit", "12");
            if (q) params.set("q", q);
            if (type) params.set("type", type);
            if (category) params.set("category", category);
            if (stateCode) params.set("stateCode", stateCode);
            if (districtCode) params.set("districtCode", districtCode);
            if (settlementType) params.set("settlementType", settlementType);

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
    }, [page, q, type, category, stateCode, districtCode, settlementType]);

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
            setSettlementType(parsed.settlementType ?? "");
            setQ(parsed.q ?? "");
            setPage(1);
        } catch {
            setError("Network error during Smart AI Search.");
        } finally {
            setAiSearching(false);
        }
    }

    function handleStateChange(nextState: string) {
        setStateCode(nextState);
        setDistrictCode("");
        setDistricts([]);
        setPage(1);
    }

    function clearAllFilters() {
        setSearchInput("");
        setQ("");
        setType("");
        setCategory("");
        setStateCode("");
        setDistrictCode("");
        setDistricts([]);
        setSettlementType("");
        setPage(1);
    }

    const hasActiveFilters = Boolean(
        q || type || category || stateCode || districtCode || settlementType
    );

    return (
        <div className="space-y-6">
            {/* Search & Filters */}
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
                <form
                    onSubmit={handleSearchSubmit}
                    className="flex flex-col gap-3 sm:flex-row"
                >
                    <input
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search by keyword or try 'water supply complaints in Maharashtra'..."
                        className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm"
                    />
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            className="rounded-lg bg-green-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-900"
                        >
                            Search
                        </button>
                        <button
                            type="button"
                            disabled={aiSearching}
                            onClick={handleSmartSearch}
                            className="rounded-lg border border-green-700 bg-green-50 px-4 py-2.5 text-sm font-semibold text-green-800 hover:bg-green-100 disabled:opacity-60"
                        >
                            {aiSearching ? "Parsing..." : "Smart AI Search"}
                        </button>
                    </div>
                </form>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <select
                        value={type}
                        onChange={(e) => {
                            setType(e.target.value);
                            setPage(1);
                        }}
                        aria-label="Filter by post type"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="">All Post Types</option>
                        {POST_TYPES.map((item) => (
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
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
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
                        onChange={(e) => handleStateChange(e.target.value)}
                        aria-label="Filter by state"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="">All States / UTs</option>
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
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm disabled:bg-gray-100"
                    >
                        <option value="">All Districts</option>
                        {districts.map((item) => (
                            <option key={item.code} value={item.code}>
                                {item.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={settlementType}
                        onChange={(e) => {
                            setSettlementType(e.target.value);
                            setPage(1);
                        }}
                        aria-label="Filter by urban or rural"
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="">Urban &amp; Rural</option>
                        <option value="URBAN">Urban</option>
                        <option value="RURAL">Rural</option>
                    </select>
                </div>

                {hasActiveFilters && (
                    <div className="flex items-center justify-between border-t border-gray-100 pt-3 text-sm">
                        <span className="text-gray-600">
                            Showing {pagination.total} matching{" "}
                            {pagination.total === 1 ? "post" : "posts"}
                        </span>
                        <button
                            type="button"
                            onClick={clearAllFilters}
                            className="font-medium text-green-800 hover:underline"
                        >
                            Clear filters
                        </button>
                    </div>
                )}
            </section>

            {/* Error State */}
            {error && (
                <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    {error}
                </div>
            )}

            {/* Loading State */}
            {loading && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {[1, 2, 3, 4].map((n) => (
                        <div
                            key={n}
                            className="h-44 animate-pulse rounded-2xl border border-gray-200 bg-white p-5"
                        />
                    ))}
                </div>
            )}

            {/* Empty State */}
            {!loading && !error && posts.length === 0 && (
                <section className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
                    <h2 className="text-lg font-semibold text-gray-900">
                        No published posts found
                    </h2>
                    <p className="mt-2 text-sm text-gray-500">
                        {hasActiveFilters
                            ? "Try adjusting your search or location filters."
                            : "Published civic voices will appear here once reviewed."}
                    </p>
                    <div className="mt-5 flex justify-center gap-3">
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearAllFilters}
                                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
                            >
                                Reset Filters
                            </button>
                        )}
                        <Link
                            href="/submit"
                            className="rounded-lg bg-green-800 px-4 py-2 text-sm font-medium text-white hover:bg-green-900"
                        >
                            Raise an Issue
                        </Link>
                    </div>
                </section>
            )}

            {/* Post Cards */}
            {!loading && !error && posts.length > 0 && (
                <>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {posts.map((post) => {
                            const locationText = [
                                post.localBodyName,
                                post.districtName,
                                post.stateName,
                            ]
                                .filter(Boolean)
                                .join(", ");

                            return (
                                <article
                                    key={post.id}
                                    className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-green-300"
                                >
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                            <span
                                                className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                                                    TYPE_BADGE_STYLES[
                                                        post.type
                                                    ] ??
                                                    "bg-gray-100 text-gray-800 border-gray-200"
                                                }`}
                                            >
                                                {POST_TYPE_LABELS[post.type] ??
                                                    post.type}
                                            </span>
                                            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 font-medium text-gray-700">
                                                {post.category}
                                            </span>
                                            <span className="rounded-full bg-green-50 px-2.5 py-0.5 font-medium text-green-800">
                                                {RESOLUTION_STATUS_LABELS[
                                                    post.resolutionStatus
                                                ] ?? post.resolutionStatus}
                                            </span>
                                        </div>

                                        <h2 className="mt-3 text-lg font-bold text-gray-900">
                                            <Link
                                                href={`/posts/${post.id}`}
                                                className="hover:text-green-800"
                                            >
                                                {post.title}
                                            </Link>
                                        </h2>

                                        <p className="mt-2 text-sm leading-relaxed text-gray-600">
                                            {post.descriptionPreview}
                                        </p>
                                    </div>

                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-xs text-gray-500">
                                        <span>{locationText}</span>
                                        <div className="flex items-center gap-3">
                                            <span>
                                                {post.supportCount} support
                                            </span>
                                            <span>
                                                {post.commentCount} comments
                                            </span>
                                            <span>
                                                {formatDate(
                                                    post.publishedAt ??
                                                        post.createdAt
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>

                    {/* Pagination */}
                    {pagination.totalPages > 1 && (
                        <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm">
                            <button
                                type="button"
                                onClick={() =>
                                    setPage((prev) => Math.max(1, prev - 1))
                                }
                                disabled={pagination.page <= 1}
                                className="rounded-lg border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Previous
                            </button>
                            <span className="text-gray-600">
                                Page {pagination.page} of{" "}
                                {pagination.totalPages}
                            </span>
                            <button
                                type="button"
                                onClick={() =>
                                    setPage((prev) =>
                                        Math.min(
                                            pagination.totalPages,
                                            prev + 1
                                        )
                                    )
                                }
                                disabled={
                                    pagination.page >= pagination.totalPages
                                }
                                className="rounded-lg border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Next
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
