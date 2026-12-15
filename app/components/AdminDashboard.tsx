"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
    MODERATION_STATUS_LABELS,
    POST_TYPE_LABELS,
    RESOLUTION_STATUS_LABELS,
} from "../lib/constants";

type AIAnalysisItem = {
    id: string;
    model: string;
    suggestedType: string;
    suggestedCategory: string;
    keywords: string[];
    geographicMentions: string[];
    urgency: string;
    riskFlags: string[];
    recommendedAction: string;
    rationale: string;
    latencyMs: number;
};

type AdminPost = {
    id: string;
    type: string;
    title: string;
    description: string;
    category: string;
    stateName: string;
    districtName: string;
    subdistrictName: string | null;
    localBodyName: string | null;
    settlementType: string | null;
    moderationStatus: string;
    resolutionStatus: string;
    createdAt: string;
    publishedAt: string | null;
    aiAnalysis: AIAnalysisItem | null;
};

type ModerationLogItem = {
    id: string;
    postId: string;
    action: string;
    previousStatus: string | null;
    newStatus: string | null;
    previousResolution: string | null;
    newResolution: string | null;
    reason: string | null;
    actor: string;
    createdAt: string;
    post: {
        id: string;
        title: string;
    };
};

type AdminReportItem = {
    id: string;
    postId: string;
    reason: string;
    details: string | null;
    status: string;
    createdAt: string;
    post: {
        id: string;
        title: string;
        moderationStatus: string;
        stateName: string;
        districtName: string;
    };
};

type TabKey =
    | "PENDING_REVIEW"
    | "PUBLISHED"
    | "REJECTED"
    | "HIDDEN"
    | "REPORTS"
    | "LOGS";

const RESOLUTION_OPTIONS = [
    "NOT_ASSESSED",
    "OPEN",
    "IN_PROGRESS",
    "REFERRED",
    "RESOLVED",
    "CLOSED",
];

function formatDateTime(iso: string): string {
    return new Date(iso).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function AdminDashboard() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<TabKey>("PENDING_REVIEW");
    const [posts, setPosts] = useState<AdminPost[]>([]);
    const [reports, setReports] = useState<AdminReportItem[]>([]);
    const [logs, setLogs] = useState<ModerationLogItem[]>([]);
    const [counts, setCounts] = useState<Record<string, number>>({
        PENDING_REVIEW: 0,
        PUBLISHED: 0,
        REJECTED: 0,
        HIDDEN: 0,
    });

    const [reasons, setReasons] = useState<Record<string, string>>({});
    const [busyId, setBusyId] = useState<string | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function fetchData() {
            setLoading(true);
            setError("");

            try {
                if (activeTab === "LOGS") {
                    const res = await fetch("/api/admin/logs");
                    if (res.status === 401) {
                        router.push("/admin/login");
                        return;
                    }
                    const result = await res.json();
                    if (!res.ok || !result.success) {
                        throw new Error(
                            result.message ?? "Unable to load moderation logs."
                        );
                    }
                    if (!cancelled) {
                        setLogs(result.data ?? []);
                    }
                } else if (activeTab === "REPORTS") {
                    const res = await fetch("/api/admin/reports");
                    if (res.status === 401) {
                        router.push("/admin/login");
                        return;
                    }
                    const result = await res.json();
                    if (!res.ok || !result.success) {
                        throw new Error(
                            result.message ?? "Unable to load reports."
                        );
                    }
                    if (!cancelled) {
                        setReports(result.data ?? []);
                    }
                } else {
                    const res = await fetch(
                        `/api/admin/posts?status=${encodeURIComponent(activeTab)}`
                    );
                    if (res.status === 401) {
                        router.push("/admin/login");
                        return;
                    }
                    const result = await res.json();
                    if (!res.ok || !result.success) {
                        throw new Error(
                            result.message ?? "Unable to load posts."
                        );
                    }
                    if (!cancelled) {
                        setPosts(result.data ?? []);
                        if (result.counts) {
                            setCounts(result.counts);
                        }
                    }
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load data."
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        fetchData();
        return () => {
            cancelled = true;
        };
    }, [activeTab, refreshKey, router]);

    async function updatePost(
        postId: string,
        updates: {
            moderationStatus?: string;
            resolutionStatus?: string;
            reason?: string;
        }
    ) {
        setBusyId(postId);
        setError("");

        try {
            const res = await fetch(`/api/admin/posts/${postId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });

            if (res.status === 401) {
                router.push("/admin/login");
                return;
            }

            const result = await res.json();
            if (!res.ok || !result.success) {
                setError(result.message ?? "Unable to update post.");
                return;
            }

            setReasons((prev) => {
                const copy = { ...prev };
                delete copy[postId];
                return copy;
            });

            setRefreshKey((k) => k + 1);
        } catch {
            setError("Network error while updating post.");
        } finally {
            setBusyId(null);
        }
    }

    async function runAiAnalysis(postId: string) {
        setBusyId(postId);
        setError("");

        try {
            const res = await fetch(`/api/admin/posts/${postId}/analyze`, {
                method: "POST",
            });

            if (res.status === 401) {
                router.push("/admin/login");
                return;
            }

            const result = await res.json();
            if (!res.ok || !result.success) {
                setError(
                    result.message ?? "Unable to run AI analysis."
                );
                return;
            }

            setRefreshKey((k) => k + 1);
        } catch {
            setError("Network error while running AI analysis.");
        } finally {
            setBusyId(null);
        }
    }

    async function updateReport(
        reportId: string,
        status: "REVIEWED" | "DISMISSED",
        hidePost = false
    ) {
        setBusyId(reportId);
        setError("");

        try {
            const res = await fetch(`/api/admin/reports/${reportId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status, hidePost }),
            });
            if (res.status === 401) {
                router.push("/admin/login");
                return;
            }
            const result = await res.json();
            if (!res.ok || !result.success) {
                setError(result.message ?? "Unable to update report.");
                return;
            }
            setRefreshKey((k) => k + 1);
        } catch {
            setError("Network error while updating report.");
        } finally {
            setBusyId(null);
        }
    }

    async function handleLogout() {
        await fetch("/api/admin/logout", { method: "POST" });
        router.push("/admin/login");
        router.refresh();
    }

    const tabs: { key: TabKey; label: string; count?: number }[] = [
        {
            key: "PENDING_REVIEW",
            label: "Pending Review",
            count: counts.PENDING_REVIEW ?? 0,
        },
        {
            key: "PUBLISHED",
            label: "Published",
            count: counts.PUBLISHED ?? 0,
        },
        {
            key: "REJECTED",
            label: "Rejected",
            count: counts.REJECTED ?? 0,
        },
        {
            key: "HIDDEN",
            label: "Hidden",
            count: counts.HIDDEN ?? 0,
        },
        { key: "REPORTS", label: "Reports" },
        { key: "LOGS", label: "Activity Logs" },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                        Moderation Console
                    </p>
                    <h1 className="mt-1 text-3xl font-bold text-gray-900">
                        Admin Dashboard
                    </h1>
                </div>

                <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                    Sign Out
                </button>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
                {tabs.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTab(tab.key)}
                        className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                            activeTab === tab.key
                                ? "bg-green-800 text-white"
                                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
                        }`}
                    >
                        {tab.label}
                        {typeof tab.count === "number" && (
                            <span
                                className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                                    activeTab === tab.key
                                        ? "bg-green-700 text-white"
                                        : "bg-gray-100 text-gray-700"
                                }`}
                            >
                                {tab.count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {error && (
                <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    {error}
                </p>
            )}

            {loading && (
                <div className="space-y-4">
                    {[1, 2, 3].map((n) => (
                        <div
                            key={n}
                            className="h-36 animate-pulse rounded-2xl border border-gray-200 bg-white p-5"
                        />
                    ))}
                </div>
            )}

            {/* Posts List */}
            {!loading &&
                activeTab !== "LOGS" &&
                activeTab !== "REPORTS" &&
                posts.length === 0 && (
                <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
                    No posts in{" "}
                    {MODERATION_STATUS_LABELS[activeTab] ?? activeTab}.
                </div>
            )}

            {!loading &&
                activeTab !== "LOGS" &&
                activeTab !== "REPORTS" &&
                posts.length > 0 && (
                <div className="space-y-4">
                    {posts.map((post) => {
                        const isBusy = busyId === post.id;
                        const locationText = [
                            post.localBodyName,
                            post.subdistrictName,
                            post.districtName,
                            post.stateName,
                        ]
                            .filter(Boolean)
                            .join(", ");

                        return (
                            <article
                                key={post.id}
                                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-4"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                            <span className="rounded-full bg-green-50 px-2.5 py-0.5 font-semibold text-green-800">
                                                {POST_TYPE_LABELS[post.type] ??
                                                    post.type}
                                            </span>
                                            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 font-medium text-gray-700">
                                                {post.category}
                                            </span>
                                            <span className="font-mono text-gray-400">
                                                {post.id}
                                            </span>
                                        </div>
                                        <h2 className="text-lg font-bold text-gray-900">
                                            {post.title}
                                        </h2>
                                        <p className="text-xs text-gray-500">
                                            {locationText} &bull;{" "}
                                            {formatDateTime(post.createdAt)}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <label
                                            htmlFor={`res-${post.id}`}
                                            className="text-xs font-medium text-gray-600"
                                        >
                                            Resolution:
                                        </label>
                                        <select
                                            id={`res-${post.id}`}
                                            value={post.resolutionStatus}
                                            disabled={isBusy}
                                            onChange={(e) =>
                                                updatePost(post.id, {
                                                    resolutionStatus:
                                                        e.target.value,
                                                })
                                            }
                                            className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                                        >
                                            {RESOLUTION_OPTIONS.map((opt) => (
                                                <option key={opt} value={opt}>
                                                    {RESOLUTION_STATUS_LABELS[
                                                        opt
                                                    ] ?? opt}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
                                    {post.description}
                                </p>

                                {post.aiAnalysis && (
                                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-xs space-y-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="font-semibold text-gray-900">
                                                AI Assistant Recommendation:{" "}
                                                <span className="text-green-800">
                                                    {
                                                        post.aiAnalysis
                                                            .recommendedAction
                                                    }
                                                </span>
                                            </span>
                                            <span className="text-gray-500">
                                                Urgency:{" "}
                                                <strong>
                                                    {post.aiAnalysis.urgency}
                                                </strong>{" "}
                                                &bull; {post.aiAnalysis.model} (
                                                {post.aiAnalysis.latencyMs}ms)
                                            </span>
                                        </div>
                                        <p className="text-gray-700">
                                            {post.aiAnalysis.rationale}
                                        </p>
                                        <p className="text-gray-600">
                                            Suggested:{" "}
                                            {POST_TYPE_LABELS[
                                                post.aiAnalysis.suggestedType
                                            ] ??
                                                post.aiAnalysis
                                                    .suggestedType}{" "}
                                            &bull;{" "}
                                            {post.aiAnalysis.suggestedCategory}
                                        </p>
                                        {post.aiAnalysis.riskFlags.length >
                                            0 && (
                                            <p className="font-medium text-red-700">
                                                Risk flags:{" "}
                                                {post.aiAnalysis.riskFlags.join(
                                                    ", "
                                                )}
                                            </p>
                                        )}
                                        {post.aiAnalysis.keywords.length >
                                            0 && (
                                            <p className="text-gray-500">
                                                Keywords:{" "}
                                                {post.aiAnalysis.keywords.join(
                                                    ", "
                                                )}
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="flex flex-col gap-3 border-t border-gray-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                                    <input
                                        type="text"
                                        value={reasons[post.id] ?? ""}
                                        onChange={(e) =>
                                            setReasons((prev) => ({
                                                ...prev,
                                                [post.id]: e.target.value,
                                            }))
                                        }
                                        placeholder="Optional moderation note or rejection reason..."
                                        className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs"
                                    />

                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() =>
                                                runAiAnalysis(post.id)
                                            }
                                            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-60"
                                        >
                                            {post.aiAnalysis
                                                ? "Re-run AI Analysis"
                                                : "Run AI Analysis"}
                                        </button>

                                        {post.moderationStatus !==
                                            "PUBLISHED" && (
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() =>
                                                    updatePost(post.id, {
                                                        moderationStatus:
                                                            "PUBLISHED",
                                                        reason: reasons[
                                                            post.id
                                                        ],
                                                    })
                                                }
                                                className="rounded-lg bg-green-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-900 disabled:opacity-60"
                                            >
                                                Approve &amp; Publish
                                            </button>
                                        )}

                                        {post.moderationStatus !==
                                            "REJECTED" && (
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() =>
                                                    updatePost(post.id, {
                                                        moderationStatus:
                                                            "REJECTED",
                                                        reason: reasons[
                                                            post.id
                                                        ],
                                                    })
                                                }
                                                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                                            >
                                                Reject
                                            </button>
                                        )}

                                        {post.moderationStatus !== "HIDDEN" && (
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() =>
                                                    updatePost(post.id, {
                                                        moderationStatus:
                                                            "HIDDEN",
                                                        reason: reasons[
                                                            post.id
                                                        ],
                                                    })
                                                }
                                                className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                                            >
                                                Hide
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* Reports Tab */}
            {!loading && activeTab === "REPORTS" && (
                <div className="space-y-4">
                    {reports.length === 0 ? (
                        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
                            No user reports submitted yet.
                        </div>
                    ) : (
                        reports.map((report) => (
                            <article
                                key={report.id}
                                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-3"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-red-700">
                                        {report.reason}
                                    </span>
                                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 font-medium text-gray-700">
                                        {report.status}
                                    </span>
                                </div>
                                <p className="text-sm font-bold text-gray-900">
                                    Post: {report.post.title}
                                </p>
                                <p className="text-xs text-gray-500">
                                    {report.post.districtName},{" "}
                                    {report.post.stateName} &bull; Post status:{" "}
                                    {report.post.moderationStatus} &bull;{" "}
                                    {formatDateTime(report.createdAt)}
                                </p>
                                {report.details && (
                                    <p className="text-sm text-gray-700">
                                        Details: {report.details}
                                    </p>
                                )}
                                {report.status === "OPEN" && (
                                    <div className="flex flex-wrap gap-2 pt-2">
                                        <button
                                            type="button"
                                            disabled={busyId === report.id}
                                            onClick={() =>
                                                updateReport(
                                                    report.id,
                                                    "REVIEWED",
                                                    true
                                                )
                                            }
                                            className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                                        >
                                            Hide Post &amp; Resolve
                                        </button>
                                        <button
                                            type="button"
                                            disabled={busyId === report.id}
                                            onClick={() =>
                                                updateReport(
                                                    report.id,
                                                    "DISMISSED",
                                                    false
                                                )
                                            }
                                            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                                        >
                                            Dismiss Report
                                        </button>
                                    </div>
                                )}
                            </article>
                        ))
                    )}
                </div>
            )}

            {/* Activity Logs */}
            {!loading && activeTab === "LOGS" && (
                <div className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                    {logs.length === 0 ? (
                        <p className="p-8 text-center text-sm text-gray-500">
                            No moderation activity recorded yet.
                        </p>
                    ) : (
                        <ul className="divide-y divide-gray-100">
                            {logs.map((log) => (
                                <li
                                    key={log.id}
                                    className="p-4 text-sm space-y-1"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-semibold text-gray-900">
                                            {log.action}
                                        </span>
                                        <span className="text-xs text-gray-500">
                                            {formatDateTime(log.createdAt)}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-600">
                                        Post:{" "}
                                        <span className="font-medium text-gray-800">
                                            {log.post.title}
                                        </span>{" "}
                                        ({log.postId})
                                    </p>
                                    {log.previousStatus && log.newStatus && (
                                        <p className="text-xs text-gray-600">
                                            Status: {log.previousStatus} &rarr;{" "}
                                            {log.newStatus}
                                        </p>
                                    )}
                                    {log.previousResolution &&
                                        log.newResolution && (
                                            <p className="text-xs text-gray-600">
                                                Resolution:{" "}
                                                {log.previousResolution} &rarr;{" "}
                                                {log.newResolution}
                                            </p>
                                        )}
                                    {log.reason && (
                                        <p className="text-xs text-gray-500">
                                            Reason: {log.reason}
                                        </p>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}
