"use client";

import { useEffect, useState } from "react";
import {
    AUTHOR_NAME_MAX_LENGTH,
    COMMENT_MAX_LENGTH,
    COMMENT_MIN_LENGTH,
    REPORT_REASONS,
} from "../lib/constants";

type CommentItem = {
    id: string;
    authorName: string;
    content: string;
    createdAt: string;
};

type PostInteractionsProps = {
    postId: string;
    postTitle: string;
    initialSupportCount: number;
    initialCommentCount: number;
};

function formatDateTime(iso: string): string {
    return new Date(iso).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function PostInteractions({
    postId,
    postTitle,
    initialSupportCount,
    initialCommentCount,
}: PostInteractionsProps) {
    const [supported, setSupported] = useState(false);
    const [supportCount, setSupportCount] = useState(initialSupportCount);
    const [voteBusy, setVoteBusy] = useState(false);

    const [shareMessage, setShareMessage] = useState("");

    const [showReport, setShowReport] = useState(false);
    const [reportReason, setReportReason] = useState("");
    const [reportDetails, setReportDetails] = useState("");
    const [reportBusy, setReportBusy] = useState(false);
    const [reportNotice, setReportNotice] = useState("");
    const [reportError, setReportError] = useState("");

    const [comments, setComments] = useState<CommentItem[]>([]);
    const [commentCount, setCommentCount] = useState(initialCommentCount);
    const [commentsLoading, setCommentsLoading] = useState(true);
    const [authorName, setAuthorName] = useState("");
    const [commentContent, setCommentContent] = useState("");
    const [commentBusy, setCommentBusy] = useState(false);
    const [commentError, setCommentError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadInitialState() {
            try {
                const [voteRes, commentsRes] = await Promise.all([
                    fetch(`/api/posts/${postId}/vote`),
                    fetch(`/api/posts/${postId}/comments`),
                ]);

                if (!cancelled && voteRes.ok) {
                    const voteJson = await voteRes.json();
                    if (voteJson.success && voteJson.data) {
                        setSupported(Boolean(voteJson.data.supported));
                        if (typeof voteJson.data.supportCount === "number") {
                            setSupportCount(voteJson.data.supportCount);
                        }
                    }
                }

                if (!cancelled && commentsRes.ok) {
                    const commentsJson = await commentsRes.json();
                    if (
                        commentsJson.success &&
                        Array.isArray(commentsJson.data)
                    ) {
                        setComments(commentsJson.data);
                        setCommentCount(commentsJson.data.length);
                    }
                }
            } catch {
                // Keep initial SSR counts if background fetch fails
            } finally {
                if (!cancelled) {
                    setCommentsLoading(false);
                }
            }
        }

        loadInitialState();
        return () => {
            cancelled = true;
        };
    }, [postId]);

    async function handleToggleSupport() {
        setVoteBusy(true);
        try {
            const res = await fetch(`/api/posts/${postId}/vote`, {
                method: "POST",
            });
            const json = await res.json();
            if (res.ok && json.success && json.data) {
                setSupported(Boolean(json.data.supported));
                setSupportCount(json.data.supportCount);
            }
        } finally {
            setVoteBusy(false);
        }
    }

    async function handleShare() {
        const url = window.location.href;
        try {
            if (navigator.share) {
                await navigator.share({ title: postTitle, url });
                return;
            }
            await navigator.clipboard.writeText(url);
            setShareMessage("Link copied");
            setTimeout(() => setShareMessage(""), 2500);
        } catch {
            // User cancelled share or clipboard unavailable
        }
    }

    async function handleReportSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setReportError("");
        setReportNotice("");

        if (!reportReason) {
            setReportError("Please select a reason.");
            return;
        }

        setReportBusy(true);
        try {
            const res = await fetch(`/api/posts/${postId}/report`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    reason: reportReason,
                    details: reportDetails.trim() || undefined,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setReportError(
                    json.message ?? "Unable to submit report."
                );
                return;
            }
            setReportNotice(json.message);
            setReportReason("");
            setReportDetails("");
            setShowReport(false);
        } catch {
            setReportError("Network error while submitting report.");
        } finally {
            setReportBusy(false);
        }
    }

    async function handleCommentSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setCommentError("");

        const trimmed = commentContent.trim();
        if (
            trimmed.length < COMMENT_MIN_LENGTH ||
            trimmed.length > COMMENT_MAX_LENGTH
        ) {
            setCommentError(
                `Comment must be between ${COMMENT_MIN_LENGTH} and ${COMMENT_MAX_LENGTH} characters.`
            );
            return;
        }

        setCommentBusy(true);
        try {
            const res = await fetch(`/api/posts/${postId}/comments`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    authorName: authorName.trim() || undefined,
                    content: trimmed,
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                setCommentError(
                    json.message ?? "Unable to post comment."
                );
                return;
            }

            setComments((prev) => [json.data as CommentItem, ...prev]);
            setCommentCount((prev) => prev + 1);
            setCommentContent("");
        } catch {
            setCommentError("Network error while posting comment.");
        } finally {
            setCommentBusy(false);
        }
    }

    return (
        <div className="space-y-6">
            {/* Action Bar */}
            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            disabled={voteBusy}
                            onClick={handleToggleSupport}
                            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                                supported
                                    ? "bg-green-800 text-white hover:bg-green-900"
                                    : "border border-green-700 bg-green-50 text-green-800 hover:bg-green-100"
                            } disabled:opacity-60`}
                        >
                            {supported ? "Supported" : "Support"} ({supportCount})
                        </button>

                        <button
                            type="button"
                            onClick={handleShare}
                            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
                        >
                            {shareMessage || "Share"}
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => setShowReport((prev) => !prev)}
                        className="text-xs font-medium text-gray-500 hover:text-red-700 hover:underline"
                    >
                        {showReport ? "Cancel Report" : "Report Content"}
                    </button>
                </div>

                {reportNotice && (
                    <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
                        {reportNotice}
                    </p>
                )}

                {showReport && (
                    <form
                        onSubmit={handleReportSubmit}
                        className="space-y-3 border-t border-gray-100 pt-4"
                    >
                        <p className="text-sm font-semibold text-gray-900">
                            Report this post for moderator review
                        </p>

                        <select
                            value={reportReason}
                            onChange={(e) => setReportReason(e.target.value)}
                            required
                            className="w-full rounded-lg border border-gray-300 bg-white p-2.5 text-sm"
                        >
                            <option value="">Select a reason</option>
                            {REPORT_REASONS.map((reason) => (
                                <option key={reason} value={reason}>
                                    {reason}
                                </option>
                            ))}
                        </select>

                        <textarea
                            value={reportDetails}
                            onChange={(e) => setReportDetails(e.target.value)}
                            rows={2}
                            maxLength={500}
                            placeholder="Optional context for moderators..."
                            className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"
                        />

                        {reportError && (
                            <p
                                role="alert"
                                className="text-xs font-medium text-red-700"
                            >
                                {reportError}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={reportBusy}
                            className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                        >
                            {reportBusy ? "Submitting..." : "Submit Report"}
                        </button>
                    </form>
                )}
            </section>

            {/* Comments Section */}
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-5">
                <h2 className="text-lg font-bold text-gray-900">
                    Community Discussion ({commentCount})
                </h2>

                <form onSubmit={handleCommentSubmit} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <input
                            type="text"
                            value={authorName}
                            onChange={(e) => setAuthorName(e.target.value)}
                            maxLength={AUTHOR_NAME_MAX_LENGTH}
                            placeholder="Your name (optional, defaults to Citizen)"
                            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                    </div>

                    <textarea
                        value={commentContent}
                        onChange={(e) => setCommentContent(e.target.value)}
                        rows={3}
                        maxLength={COMMENT_MAX_LENGTH}
                        placeholder="Share constructive context, local updates, or suggestions..."
                        className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                    />

                    {commentError && (
                        <p
                            role="alert"
                            className="text-xs font-medium text-red-700"
                        >
                            {commentError}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={commentBusy}
                        className="rounded-lg bg-green-800 px-4 py-2 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-60"
                    >
                        {commentBusy ? "Posting..." : "Post Comment"}
                    </button>
                </form>

                <div className="border-t border-gray-100 pt-4">
                    {commentsLoading ? (
                        <p className="text-sm text-gray-500">
                            Loading comments...
                        </p>
                    ) : comments.length === 0 ? (
                        <p className="text-sm text-gray-500">
                            No comments yet. Be the first to add local context.
                        </p>
                    ) : (
                        <ul className="space-y-4">
                            {comments.map((comment) => (
                                <li
                                    key={comment.id}
                                    className="rounded-xl bg-gray-50 p-4 space-y-1.5"
                                >
                                    <div className="flex items-center justify-between text-xs text-gray-500">
                                        <span className="font-semibold text-gray-800">
                                            {comment.authorName}
                                        </span>
                                        <span>
                                            {formatDateTime(comment.createdAt)}
                                        </span>
                                    </div>
                                    <p className="whitespace-pre-wrap text-sm text-gray-700">
                                        {comment.content}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </section>
        </div>
    );
}
