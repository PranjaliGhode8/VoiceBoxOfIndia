"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PublicPostSummary } from "../lib/posts";
import {
    POST_CATEGORIES,
    RESOLUTION_STATUS_LABELS,
} from "../lib/constants";

type LocationOption = {
    code: string;
    name: string;
};

type DashboardFeedClientProps = {
    initialPosts: PublicPostSummary[];
    initialTotal: number;
};

const CATEGORY_PILLS = [
    { label: "All posts", value: "" },
    { label: "Roads", value: "Roads and Infrastructure" },
    { label: "Waste", value: "Sanitation and Waste" },
    { label: "Water", value: "Water Supply" },
    { label: "Electricity", value: "Electricity" },
    { label: "Transport", value: "Public Transport" },
    { label: "Healthcare", value: "Healthcare" },
    { label: "Education", value: "Education" },
    { label: "Environment", value: "Environment" },
    { label: "Public Safety", value: "Public Safety" },
    { label: "Other", value: "Other" },
] as const;

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function buildLocationText(post: PublicPostSummary): string {
    const area = post.areaName ?? post.localityName;
    const parts = [
        area,
        post.streetAddress && post.streetAddress !== area
            ? post.streetAddress
            : null,
        post.districtName,
        post.stateName,
        post.pinCode ? `PIN ${post.pinCode}` : null,
    ].filter(Boolean);

    return parts.join(", ");
}

function buildGoogleMapsUrl(post: PublicPostSummary, locationText: string): string {
    if (post.latitude !== null && post.longitude !== null) {
        return `https://www.google.com/maps/search/?api=1&query=${post.latitude},${post.longitude}`;
    }
    const query = [
        post.landmark,
        post.streetAddress,
        post.areaName ?? post.localityName,
        post.districtName,
        post.stateName,
        post.pinCode,
        "India",
    ]
        .filter(Boolean)
        .join(", ");
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        query || locationText
    )}`;
}

function getStatusBadgeStyle(resolutionStatus: string): {
    label: string;
    pillClass: string;
    dotClass: string;
} {
    if (resolutionStatus === "RESOLVED" || resolutionStatus === "CLOSED") {
        return {
            label: RESOLUTION_STATUS_LABELS[resolutionStatus] ?? resolutionStatus,
            pillClass: "bg-emerald-50 text-emerald-900 border border-emerald-200/80",
            dotClass: "bg-emerald-600",
        };
    }
    if (resolutionStatus === "IN_PROGRESS" || resolutionStatus === "REFERRED") {
        return {
            label: RESOLUTION_STATUS_LABELS[resolutionStatus] ?? resolutionStatus,
            pillClass: "bg-blue-50 text-blue-900 border border-blue-200/80",
            dotClass: "bg-blue-600",
        };
    }
    return {
        label:
            resolutionStatus === "NOT_ASSESSED"
                ? "Reported"
                : (RESOLUTION_STATUS_LABELS[resolutionStatus] ??
                  resolutionStatus),
        pillClass: "bg-amber-50/90 text-amber-900 border border-amber-200/80",
        dotClass: "bg-amber-500",
    };
}

export default function DashboardFeedClient({
    initialPosts,
    initialTotal,
}: DashboardFeedClientProps) {
    const [posts, setPosts] = useState<PublicPostSummary[]>(initialPosts);
    const [total, setTotal] = useState<number>(initialTotal);
    const [selectedCategory, setSelectedCategory] = useState<string>("");
    const [sort, setSort] = useState<"newest" | "supported">("newest");
    const [areaQuery, setAreaQuery] = useState<string>("");
    const [states, setStates] = useState<LocationOption[]>([]);
    const [districts, setDistricts] = useState<LocationOption[]>([]);
    const [stateCode, setStateCode] = useState<string>("");
    const [districtCode, setDistrictCode] = useState<string>("");
    const [loading, setLoading] = useState<boolean>(false);
    const [loadingMore, setLoadingMore] = useState<boolean>(false);
    const [page, setPage] = useState<number>(1);
    const [error, setError] = useState<string>("");
    const [supportedIds, setSupportedIds] = useState<Record<string, boolean>>({});
    const [votingId, setVotingId] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editTitle, setEditTitle] = useState<string>("");
    const [editCategory, setEditCategory] = useState<string>("");
    const [editDescription, setEditDescription] = useState<string>("");
    const [savingEdit, setSavingEdit] = useState<boolean>(false);
    const [editError, setEditError] = useState<string>("");

    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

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
                // Non-blocking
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
                // Non-blocking
            }
        }
        loadDistricts();
        return () => {
            cancelled = true;
        };
    }, [stateCode]);

    async function fetchFeed(
        nextCategory: string,
        nextSort: "newest" | "supported",
        nextPage: number,
        append: boolean,
        nextQ = areaQuery,
        nextState = stateCode,
        nextDistrict = districtCode
    ) {
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        setError("");

        try {
            const params = new URLSearchParams();
            params.set("page", String(nextPage));
            params.set("limit", "20");
            params.set("sort", nextSort);
            params.set("types", "COMPLAINT,PUBLIC_CONCERN");
            if (nextCategory) {
                params.set("category", nextCategory);
            }
            if (nextQ.trim()) {
                params.set("q", nextQ.trim());
            }
            if (nextState) {
                params.set("stateCode", nextState);
            }
            if (nextDistrict) {
                params.set("districtCode", nextDistrict);
            }

            const res = await fetch(`/api/posts?${params.toString()}`);
            const json = await res.json();

            if (!res.ok || !json.success) {
                throw new Error(json.message ?? "Unable to load community feed.");
            }

            const fetched: PublicPostSummary[] = json.data ?? [];
            setPosts((prev) => (append ? [...prev, ...fetched] : fetched));
            setTotal(json.pagination?.total ?? fetched.length);
            setPage(nextPage);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load community feed."
            );
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }

    function handleCategoryChange(categoryValue: string) {
        setSelectedCategory(categoryValue);
        void fetchFeed(categoryValue, sort, 1, false);
    }

    function handleSortChange(nextSort: "newest" | "supported") {
        setSort(nextSort);
        void fetchFeed(selectedCategory, nextSort, 1, false);
    }

    function handleLocationSearchSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        void fetchFeed(selectedCategory, sort, 1, false);
    }

    function handleResetLocationFilters() {
        setAreaQuery("");
        setStateCode("");
        setDistrictCode("");
        setDistricts([]);
        setSelectedCategory("");
        void fetchFeed("", sort, 1, false, "", "", "");
    }

    async function handleSupport(postId: string) {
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
            // Keep UI responsive on transient network failure
        } finally {
            setVotingId(null);
        }
    }

    async function handleShare(post: PublicPostSummary) {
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
            // Fall back to clipboard copy if user cancels or share fails
        }

        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopiedId(post.id);
            setTimeout(() => {
                setCopiedId((current) => (current === post.id ? null : current));
            }, 2000);
        } catch {
            // Ignore clipboard errors in restricted contexts
        }
    }

    function startEdit(post: PublicPostSummary) {
        setConfirmDeleteId(null);
        setEditError("");
        setEditingId(post.id);
        setEditTitle(post.title);
        setEditCategory(post.category);
        setEditDescription(post.descriptionPreview);
    }

    async function handleSaveEdit(postId: string) {
        setEditError("");
        setSavingEdit(true);

        try {
            const res = await fetch(`/api/posts/${postId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: editTitle.trim(),
                    category: editCategory,
                    description: editDescription.trim(),
                }),
            });
            const json = await res.json();

            if (!res.ok || !json.success) {
                setEditError(json.message ?? "Unable to update post.");
                return;
            }

            setPosts((prev) =>
                prev.map((item) =>
                    item.id === postId
                        ? {
                              ...item,
                              title: json.data.title,
                              category: json.data.category,
                              descriptionPreview: json.data.description,
                          }
                        : item
                )
            );
            setEditingId(null);
        } catch {
            setEditError("Network error while saving changes.");
        } finally {
            setSavingEdit(false);
        }
    }

    async function handleDelete(postId: string) {
        setDeletingId(postId);
        setError("");

        try {
            const res = await fetch(`/api/posts/${postId}`, {
                method: "DELETE",
            });
            const json = await res.json();

            if (!res.ok || !json.success) {
                setError(json.message ?? "Unable to delete post.");
                return;
            }

            setPosts((prev) => prev.filter((item) => item.id !== postId));
            setTotal((prev) => Math.max(0, prev - 1));
            setConfirmDeleteId(null);
        } catch {
            setError("Network error while deleting post.");
        } finally {
            setDeletingId(null);
        }
    }

    return (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="space-y-6 lg:col-span-8">
                {/* Location Discovery + Filter Pills + Sort + Left-Corner Feed Count */}
            <div className="space-y-3">
                <form
                    onSubmit={handleLocationSearchSubmit}
                    className="grid grid-cols-1 gap-2 rounded-2xl border border-gray-200/90 bg-white p-3 shadow-xs sm:grid-cols-12"
                >
                    <div className="relative sm:col-span-5">
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400"
                        >
                            <circle cx="11" cy="11" r="7" />
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m20 20-3.5-3.5"
                            />
                        </svg>
                        <input
                            type="search"
                            value={areaQuery}
                            onChange={(e) => setAreaQuery(e.target.value)}
                            placeholder="Search area, street, PIN, or issue..."
                            aria-label="Search by area, street, PIN, or issue"
                            className="w-full rounded-xl border border-gray-200 bg-gray-50/70 py-2 pr-3 pl-8 text-xs text-gray-900 transition focus:border-green-700 focus:bg-white focus:outline-none"
                        />
                    </div>
                    <select
                        value={stateCode}
                        onChange={(e) => {
                            const nextState = e.target.value;
                            setStateCode(nextState);
                            setDistrictCode("");
                            setDistricts([]);
                            void fetchFeed(
                                selectedCategory,
                                sort,
                                1,
                                false,
                                areaQuery,
                                nextState,
                                ""
                            );
                        }}
                        aria-label="Filter by state"
                        className="rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-xs text-gray-800 focus:border-green-700 focus:outline-none sm:col-span-3"
                    >
                        <option value="">All States</option>
                        {states.map((s) => (
                            <option key={s.code} value={s.code}>
                                {s.name}
                            </option>
                        ))}
                    </select>
                    <select
                        value={districtCode}
                        onChange={(e) => {
                            const nextDistrict = e.target.value;
                            setDistrictCode(nextDistrict);
                            void fetchFeed(
                                selectedCategory,
                                sort,
                                1,
                                false,
                                areaQuery,
                                stateCode,
                                nextDistrict
                            );
                        }}
                        disabled={!stateCode}
                        aria-label="Filter by city or district"
                        className="rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-xs text-gray-800 focus:border-green-700 focus:outline-none disabled:bg-gray-100 sm:col-span-3"
                    >
                        <option value="">All Cities / Districts</option>
                        {districts.map((d) => (
                            <option key={d.code} value={d.code}>
                                {d.name}
                            </option>
                        ))}
                    </select>
                    <button
                        type="submit"
                        className="rounded-xl bg-green-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-green-900 sm:col-span-1"
                    >
                        Go
                    </button>
                </form>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                        {CATEGORY_PILLS.map((pill) => {
                            const active = selectedCategory === pill.value;
                            return (
                                <button
                                    key={pill.label}
                                    type="button"
                                    onClick={() => handleCategoryChange(pill.value)}
                                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                                        active
                                            ? "bg-green-900 text-white shadow-xs"
                                            : "border border-green-200/70 bg-green-50/90 text-green-900 hover:bg-green-100"
                                    }`}
                                >
                                    {pill.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="shrink-0 self-end sm:self-auto">
                        <label htmlFor="feed-sort" className="sr-only">
                            Sort posts
                        </label>
                        <select
                            id="feed-sort"
                            value={sort}
                            onChange={(e) =>
                                handleSortChange(
                                    e.target.value as "newest" | "supported"
                                )
                            }
                            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 shadow-xs focus:border-green-700 focus:outline-none"
                        >
                            <option value="newest">Newest</option>
                            <option value="supported">Most Supported</option>
                        </select>
                    </div>
                </div>

                {/* Left-corner Feed Count + Clear Filters */}
                <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3.5 py-1 text-xs font-semibold text-gray-700 shadow-xs">
                        <span className="h-2 w-2 rounded-full bg-green-700" />
                        Feed Count: {total}
                    </span>

                    {(areaQuery || stateCode || districtCode || selectedCategory) && (
                        <button
                            type="button"
                            onClick={handleResetLocationFilters}
                            className="text-xs font-semibold text-green-800 hover:underline"
                        >
                            Clear filters
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="space-y-5">
                    {[1, 2].map((n) => (
                        <div
                            key={n}
                            className="overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-xs space-y-4"
                        >
                            <div className="flex items-center justify-between">
                                <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
                                <div className="h-6 w-32 animate-pulse rounded-full bg-gray-100" />
                            </div>
                            <div className="h-6 w-2/3 animate-pulse rounded bg-gray-200" />
                            <div className="h-64 w-full animate-pulse rounded-xl bg-gray-100" />
                            <div className="h-4 w-full animate-pulse rounded bg-gray-100" />
                        </div>
                    ))}
                </div>
            ) : posts.length === 0 ? (
                <section className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm space-y-3">
                    <h2 className="text-lg font-semibold text-gray-900">
                        No posts in this feed yet
                    </h2>
                    <p className="text-sm text-gray-500">
                        Raise an issue with a photo and exact location to share it
                        with your community.
                    </p>
                    <div className="pt-2">
                        <Link
                            href="/submit"
                            className="inline-block rounded-lg bg-green-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-900"
                        >
                            Raise an Issue
                        </Link>
                    </div>
                </section>
            ) : (
                <div className="space-y-6">
                    {posts.map((post) => {
                        const locationText = buildLocationText(post);
                        const mapsUrl = buildGoogleMapsUrl(post, locationText);
                        const isSupported = Boolean(supportedIds[post.id]);
                        const displayDate = formatDate(
                            post.publishedAt ?? post.createdAt
                        );

                        const statusBadge = getStatusBadgeStyle(
                            post.resolutionStatus
                        );

                        return (
                            <article
                                key={post.id}
                                className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-xs transition-all hover:shadow-md"
                            >
                                {/* Card Header: Date + Category + Status */}
                                <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-2.5 sm:px-5">
                                    <time
                                        dateTime={
                                            post.publishedAt ?? post.createdAt
                                        }
                                        className="text-xs font-medium text-gray-500 sm:text-sm"
                                    >
                                        {displayDate}
                                    </time>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-900">
                                            {post.category}
                                        </span>
                                        <span
                                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadge.pillClass}`}
                                        >
                                            <span
                                                className={`h-1.5 w-1.5 rounded-full ${statusBadge.dotClass}`}
                                            />
                                            {statusBadge.label}
                                        </span>
                                    </div>
                                </div>

                                {/* Title */}
                                <div className="px-5 pb-3.5 sm:px-6">
                                    <h2 className="text-xl font-bold leading-snug text-gray-900">
                                        <Link
                                            href={`/posts/${post.id}`}
                                            className="hover:text-green-800"
                                        >
                                            {post.title}
                                        </Link>
                                    </h2>
                                </div>

                                {/* Image */}
                                <div className="px-5 sm:px-6">
                                    {post.imageUrl ? (
                                        <Link
                                            href={`/posts/${post.id}`}
                                            className="block overflow-hidden rounded-2xl bg-gray-100"
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={post.imageUrl}
                                                alt={post.title}
                                                className="max-h-[540px] w-full object-cover transition-transform duration-300 hover:scale-[1.01]"
                                            />
                                        </Link>
                                    ) : (
                                        <div className="flex h-48 items-center justify-center rounded-2xl bg-gray-100 text-xs text-gray-400">
                                            No photo attached
                                        </div>
                                    )}
                                </div>

                                {/* Action Bar: Support / Comments / Share + Edit / Delete */}
                                <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2 text-xs font-medium text-gray-700 sm:px-5 sm:text-sm">
                                    <div className="flex items-center gap-4 sm:gap-5">
                                        <button
                                            type="button"
                                            disabled={votingId === post.id}
                                            onClick={() => handleSupport(post.id)}
                                            className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-colors ${
                                                isSupported
                                                    ? "font-semibold text-green-800 bg-green-50"
                                                    : "hover:bg-gray-100 text-gray-700"
                                            }`}
                                        >
                                            <svg
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth={1.8}
                                                className="h-4 w-4"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14ZM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"
                                                />
                                            </svg>
                                            <span>Support {post.supportCount}</span>
                                        </button>

                                        <Link
                                            href={`/posts/${post.id}#comments`}
                                            className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-gray-700 hover:bg-gray-100"
                                        >
                                            <svg
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth={1.8}
                                                className="h-4 w-4"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z"
                                                />
                                            </svg>
                                            <span>Comments {post.commentCount}</span>
                                        </Link>

                                        <button
                                            type="button"
                                            onClick={() => handleShare(post)}
                                            className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-gray-700 hover:bg-gray-100"
                                        >
                                            <svg
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth={1.8}
                                                className="h-4 w-4"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"
                                                />
                                            </svg>
                                            <span>
                                                {copiedId === post.id
                                                    ? "Copied!"
                                                    : "Share"}
                                            </span>
                                        </button>
                                    </div>

                                    {post.canManage && (
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => startEdit(post)}
                                                className="rounded-md border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                                            >
                                                Edit
                                            </button>
                                            {confirmDeleteId === post.id ? (
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            deletingId ===
                                                            post.id
                                                        }
                                                        onClick={() =>
                                                            handleDelete(
                                                                post.id
                                                            )
                                                        }
                                                        className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                                                    >
                                                        {deletingId === post.id
                                                            ? "Deleting..."
                                                            : "Confirm"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setConfirmDeleteId(
                                                                null
                                                            )
                                                        }
                                                        className="rounded-md border border-gray-200 px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-100"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setEditingId(null);
                                                        setConfirmDeleteId(
                                                            post.id
                                                        );
                                                    }}
                                                    className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                                                >
                                                    Delete
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Inline Edit Form or Description */}
                                {editingId === post.id ? (
                                    <div className="mx-4 mb-3 space-y-3 rounded-xl border border-green-200 bg-green-50/40 p-3.5 sm:mx-5">
                                        {editError && (
                                            <p className="text-xs font-medium text-red-700">
                                                {editError}
                                            </p>
                                        )}
                                        <div>
                                            <label className="mb-1 block text-xs font-semibold text-gray-700">
                                                Title
                                            </label>
                                            <input
                                                type="text"
                                                value={editTitle}
                                                onChange={(e) =>
                                                    setEditTitle(e.target.value)
                                                }
                                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-semibold text-gray-700">
                                                Category
                                            </label>
                                            <select
                                                value={editCategory}
                                                onChange={(e) =>
                                                    setEditCategory(
                                                        e.target.value
                                                    )
                                                }
                                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm"
                                            >
                                                {POST_CATEGORIES.map((cat) => (
                                                    <option
                                                        key={cat}
                                                        value={cat}
                                                    >
                                                        {cat}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-semibold text-gray-700">
                                                Description
                                            </label>
                                            <textarea
                                                rows={3}
                                                value={editDescription}
                                                onChange={(e) =>
                                                    setEditDescription(
                                                        e.target.value
                                                    )
                                                }
                                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm"
                                            />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={savingEdit}
                                                onClick={() =>
                                                    handleSaveEdit(post.id)
                                                }
                                                className="rounded-lg bg-green-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-green-900 disabled:opacity-60"
                                            >
                                                {savingEdit
                                                    ? "Saving..."
                                                    : "Save Changes"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setEditingId(null)
                                                }
                                                className="rounded-lg border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="px-5 pb-4 sm:px-6">
                                        <p className="text-[15px] leading-relaxed text-gray-700">
                                            {post.descriptionPreview}
                                        </p>
                                    </div>
                                )}

                                {/* Exact Location + Clickable Google Maps Link */}
                                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 bg-gray-50/60 px-4 py-3 text-xs sm:px-5 sm:text-sm">
                                    <div className="flex items-start gap-1.5 text-gray-700">
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth={2}
                                            className="mt-0.5 h-4 w-4 shrink-0 text-green-800"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10Z"
                                            />
                                            <circle cx="12" cy="11" r="2.2" />
                                        </svg>
                                        <span className="font-medium text-gray-800">
                                            {locationText}
                                            {post.landmark
                                                ? ` (Near ${post.landmark})`
                                                : ""}
                                        </span>
                                    </div>

                                    <a
                                        href={mapsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex shrink-0 items-center gap-1 font-semibold text-green-800 hover:underline"
                                    >
                                        View on map
                                        <span aria-hidden="true">&#8599;</span>
                                    </a>
                                </div>
                            </article>
                        );
                    })}

                    {posts.length < total && (
                        <div className="flex justify-center pt-2">
                            <button
                                type="button"
                                disabled={loadingMore}
                                onClick={() =>
                                    fetchFeed(
                                        selectedCategory,
                                        sort,
                                        page + 1,
                                        true
                                    )
                                }
                                className="rounded-xl border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-800 shadow-xs hover:bg-gray-50 disabled:opacity-60"
                            >
                                {loadingMore ? "Loading..." : "Load more posts"}
                            </button>
                        </div>
                    )}
                </div>
            )}
            </div>

            {/* Desktop Sidebar */}
            <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
                <div className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs space-y-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                            Live Feed Overview
                        </p>
                        <p className="mt-1 text-2xl font-bold text-gray-900">
                            {total}{" "}
                            <span className="text-sm font-medium text-gray-500">
                                {total === 1
                                    ? "reported issue"
                                    : "reported issues"}
                            </span>
                        </p>
                    </div>
                    <p className="text-xs leading-relaxed text-gray-600">
                        Every report includes a real photo and a verified
                        location so communities can inspect and support local
                        issues transparently.
                    </p>
                    <Link
                        href="/submit"
                        className="block w-full rounded-xl bg-green-800 px-4 py-2.5 text-center text-xs font-semibold text-white transition hover:bg-green-900"
                    >
                        + Report a New Issue
                    </Link>
                </div>

                <div className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                        Quick Category Filter
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {CATEGORY_PILLS.map((pill) => {
                            const active = selectedCategory === pill.value;
                            return (
                                <button
                                    key={`side-${pill.label}`}
                                    type="button"
                                    onClick={() =>
                                        handleCategoryChange(pill.value)
                                    }
                                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                                        active
                                            ? "bg-green-900 text-white"
                                            : "bg-gray-100 text-gray-700 hover:bg-green-50 hover:text-green-900"
                                    }`}
                                >
                                    {pill.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                        Status Legend
                    </h3>
                    <ul className="space-y-2 text-xs text-gray-600">
                        <li className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                            <span>
                                <strong className="text-gray-900">
                                    Reported:
                                </strong>{" "}
                                Newly submitted by a citizen
                            </span>
                        </li>
                        <li className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                            <span>
                                <strong className="text-gray-900">
                                    In Progress / Referred:
                                </strong>{" "}
                                Under review or escalated
                            </span>
                        </li>
                        <li className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                            <span>
                                <strong className="text-gray-900">
                                    Resolved:
                                </strong>{" "}
                                Marked resolved in public log
                            </span>
                        </li>
                    </ul>
                </div>
            </aside>
        </div>
    );
}
