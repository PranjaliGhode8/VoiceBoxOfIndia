"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { POST_CATEGORIES, POST_TYPE_LABELS } from "../lib/constants";
import type { PublicPostSummary } from "../lib/posts";

type StateOption = {
    code: string;
    name: string;
};

type StateCount = {
    stateCode: string;
    stateName: string;
    count: number;
};

const STATE_REGIONS: { region: string; codes: string[] }[] = [
    {
        region: "North",
        codes: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "37"],
    },
    {
        region: "West & Central",
        codes: ["22", "23", "24", "27", "30", "38"],
    },
    {
        region: "South",
        codes: ["28", "29", "32", "33", "34", "36"],
    },
    {
        region: "East",
        codes: ["10", "19", "20", "21"],
    },
    {
        region: "Northeast",
        codes: ["11", "12", "13", "14", "15", "16", "17", "18"],
    },
    {
        region: "Islands",
        codes: ["31", "35"],
    },
];

export default function IndiaMapExplorer() {
    const [states, setStates] = useState<StateOption[]>([]);
    const [stateCounts, setStateCounts] = useState<Record<string, number>>({});
    const [selectedStateCode, setSelectedStateCode] = useState<string>("");
    const [category, setCategory] = useState<string>("");

    const [posts, setPosts] = useState<PublicPostSummary[]>([]);
    const [loadingPosts, setLoadingPosts] = useState(false);

    useEffect(() => {
        let cancelled = false;

        async function loadInitial() {
            try {
                const [statesRes, dashRes] = await Promise.all([
                    fetch("/api/locations/states"),
                    fetch("/api/dashboard"),
                ]);

                if (!cancelled && statesRes.ok) {
                    const statesJson = await statesRes.json();
                    if (Array.isArray(statesJson.data)) {
                        setStates(statesJson.data);
                    }
                }

                if (!cancelled && dashRes.ok) {
                    const dashJson = await dashRes.json();
                    const list = dashJson.data?.byState as
                        | StateCount[]
                        | undefined;
                    if (Array.isArray(list)) {
                        const map: Record<string, number> = {};
                        for (const item of list) {
                            map[item.stateCode] = item.count;
                        }
                        setStateCounts(map);
                        if (list.length > 0) {
                            setSelectedStateCode(list[0].stateCode);
                        }
                    }
                }
            } catch {
                // Keep explorer usable
            }
        }

        loadInitial();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadRegionPosts() {
            setLoadingPosts(true);
            const params = new URLSearchParams();
            params.set("limit", "10");
            if (selectedStateCode) params.set("stateCode", selectedStateCode);
            if (category) params.set("category", category);

            try {
                const res = await fetch(`/api/posts?${params.toString()}`);
                const json = await res.json();
                if (!cancelled && res.ok && json.success) {
                    setPosts(json.data ?? []);
                }
            } catch {
                if (!cancelled) setPosts([]);
            } finally {
                if (!cancelled) setLoadingPosts(false);
            }
        }

        loadRegionPosts();
        return () => {
            cancelled = true;
        };
    }, [selectedStateCode, category]);

    const stateByCode = useMemo(() => {
        const map = new Map<string, StateOption>();
        for (const s of states) {
            map.set(s.code, s);
        }
        return map;
    }, [states]);

    const selectedStateName = selectedStateCode
        ? stateByCode.get(selectedStateCode)?.name ?? "Selected State"
        : "All States / UTs";

    return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Regional State Cluster Map */}
            <section className="lg:col-span-7 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">
                            States &amp; Union Territories
                        </h2>
                        <p className="text-xs text-gray-500">
                            Select any state or UT to view published civic
                            submissions.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setSelectedStateCode("")}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                            selectedStateCode === ""
                                ? "bg-green-800 text-white"
                                : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                    >
                        All India
                    </button>
                </div>

                <div className="space-y-4">
                    {STATE_REGIONS.map((group) => (
                        <div key={group.region} className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                {group.region}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {group.codes.map((code) => {
                                    const state = stateByCode.get(code);
                                    if (!state) return null;
                                    const count = stateCounts[code] ?? 0;
                                    const active = selectedStateCode === code;

                                    return (
                                        <button
                                            key={code}
                                            type="button"
                                            onClick={() =>
                                                setSelectedStateCode(code)
                                            }
                                            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                                                active
                                                    ? "border-green-800 bg-green-800 text-white"
                                                    : count > 0
                                                      ? "border-green-300 bg-green-50 text-green-900 hover:bg-green-100"
                                                      : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                                            }`}
                                        >
                                            <span>{state.name}</span>
                                            {count > 0 && (
                                                <span
                                                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                                        active
                                                            ? "bg-green-700 text-white"
                                                            : "bg-white text-green-800"
                                                    }`}
                                                >
                                                    {count}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Selected Region Submissions */}
            <section className="lg:col-span-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-4">
                <div className="space-y-3">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                            Regional Feed
                        </p>
                        <h2 className="text-lg font-bold text-gray-900">
                            {selectedStateName}
                        </h2>
                    </div>

                    <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        aria-label="Filter map by category"
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="">All Categories</option>
                        {POST_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                                {cat}
                            </option>
                        ))}
                    </select>
                </div>

                {loadingPosts ? (
                    <div className="space-y-3">
                        {[1, 2, 3].map((n) => (
                            <div
                                key={n}
                                className="h-20 animate-pulse rounded-xl bg-gray-100"
                            />
                        ))}
                    </div>
                ) : posts.length === 0 ? (
                    <div className="rounded-xl bg-gray-50 p-6 text-center text-sm text-gray-500 space-y-3">
                        <p>
                            No published submissions in {selectedStateName}
                            {category ? ` for ${category}` : ""} yet.
                        </p>
                        <Link
                            href="/submit"
                            className="inline-block rounded-lg bg-green-800 px-4 py-2 text-xs font-semibold text-white hover:bg-green-900"
                        >
                            Raise an Issue
                        </Link>
                    </div>
                ) : (
                    <ul className="space-y-3">
                        {posts.map((post) => (
                            <li
                                key={post.id}
                                className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 space-y-1.5"
                            >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-green-800">
                                        {POST_TYPE_LABELS[post.type] ??
                                            post.type}
                                    </span>
                                    <span className="text-gray-500">
                                        {post.category}
                                    </span>
                                </div>
                                <Link
                                    href={`/posts/${post.id}`}
                                    className="block text-sm font-bold text-gray-900 hover:text-green-800"
                                >
                                    {post.title}
                                </Link>
                                <p className="text-xs text-gray-500">
                                    {[post.localBodyName, post.districtName]
                                        .filter(Boolean)
                                        .join(", ")}{" "}
                                    &bull; {post.supportCount} support
                                </p>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}
