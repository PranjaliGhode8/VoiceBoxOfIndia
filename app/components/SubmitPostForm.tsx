"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import LocationSelector from "./LocationSelector";
import {
    DESCRIPTION_MAX_LENGTH,
    DESCRIPTION_MIN_LENGTH,
    POST_CATEGORIES,
    POST_TYPES,
    TITLE_MAX_LENGTH,
    TITLE_MIN_LENGTH,
    type SettlementTypeValue,
} from "../lib/constants";

type SelectedLocation = {
    stateCode: string;
    stateName: string;
    districtCode: string;
    districtName: string;
    settlementType: SettlementTypeValue | null;
    subdistrictCode: string | null;
    subdistrictName: string | null;
    localBodyCode: string | null;
    localBodyName: string | null;
    villageCode: string | null;
    placeId: string | null;
    pinCode: string | null;
    localityName: string | null;
    areaName: string | null;
    postOfficeName: string | null;
    streetAddress: string | null;
    landmark: string | null;
    detectedAddress: string | null;
    latitude: number | null;
    longitude: number | null;
    locationAccuracy: number | null;
    locationSource: "GPS" | "SEARCH" | "MANUAL_PIN" | "MANUAL_TEXT" | null;
    isManualLocality: boolean;
};

type SubmittedPost = {
    id: string;
    type: string;
    title: string;
    category: string;
    stateName: string;
    districtName: string;
    localBodyName: string | null;
    moderationStatus: string;
    createdAt: string;
};

const emptyLocation: SelectedLocation = {
    stateCode: "",
    stateName: "",
    districtCode: "",
    districtName: "",
    settlementType: null,
    subdistrictCode: null,
    subdistrictName: null,
    localBodyCode: null,
    localBodyName: null,
    villageCode: null,
    placeId: null,
    pinCode: null,
    localityName: null,
    areaName: null,
    postOfficeName: null,
    streetAddress: null,
    landmark: null,
    detectedAddress: null,
    latitude: null,
    longitude: null,
    locationAccuracy: null,
    locationSource: null,
    isManualLocality: false,
};

export default function SubmitPostForm() {
    const [type, setType] = useState("");
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [category, setCategory] = useState("");
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [imageName, setImageName] = useState("");
    const [confirmed, setConfirmed] = useState(false);
    const [location, setLocation] = useState<SelectedLocation>(emptyLocation);

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [submittedPost, setSubmittedPost] = useState<SubmittedPost | null>(
        null
    );

    const [similarPosts, setSimilarPosts] = useState<
        {
            id: string;
            title: string;
            category: string;
            stateName: string;
            districtName: string;
            similarity: number;
        }[]
    >([]);
    const [checkingSimilar, setCheckingSimilar] = useState(false);
    const [similarChecked, setSimilarChecked] = useState(false);

    const handleLocationChange = useCallback((next: SelectedLocation) => {
        setLocation(next);
    }, []);

    function resetForm() {
        setType("");
        setTitle("");
        setDescription("");
        setCategory("");
        setImageUrl(null);
        setImageName("");
        setConfirmed(false);
        setLocation(emptyLocation);
        setError("");
        setSimilarPosts([]);
        setSimilarChecked(false);
        setSubmittedPost(null);
    }

    function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
        setError("");
        const file = event.target.files?.[0];
        if (!file) {
            setImageUrl(null);
            setImageName("");
            return;
        }
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            setError("Please upload a JPEG, PNG, or WebP picture.");
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            setError("Picture size must be 2 MB or smaller.");
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setImageUrl(reader.result);
                setImageName(file.name);
            }
        };
        reader.readAsDataURL(file);
    }

    async function handleCheckSimilar() {
        if (title.trim().length < 5 && description.trim().length < 15) {
            setError(
                "Enter a title or brief description first to check for related posts."
            );
            return;
        }

        setError("");
        setCheckingSimilar(true);
        try {
            const res = await fetch("/api/posts/similar", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: title.trim(),
                    description: description.trim(),
                    districtCode: location.districtCode || null,
                    category: category || null,
                }),
            });
            const json = await res.json();
            if (res.ok && json.success && Array.isArray(json.data)) {
                setSimilarPosts(json.data);
                setSimilarChecked(true);
            }
        } catch {
            // Non-blocking helper
        } finally {
            setCheckingSimilar(false);
        }
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");

        const trimmedTitle = title.trim();
        const trimmedDescription = description.trim();

        if (!type) {
            setError("Please select what you would like to share.");
            return;
        }
        if (
            trimmedTitle.length < TITLE_MIN_LENGTH ||
            trimmedTitle.length > TITLE_MAX_LENGTH
        ) {
            setError(
                `Title must be between ${TITLE_MIN_LENGTH} and ${TITLE_MAX_LENGTH} characters.`
            );
            return;
        }
        if (
            trimmedDescription.length < DESCRIPTION_MIN_LENGTH ||
            trimmedDescription.length > DESCRIPTION_MAX_LENGTH
        ) {
            setError(
                `Description must be between ${DESCRIPTION_MIN_LENGTH} and ${DESCRIPTION_MAX_LENGTH} characters.`
            );
            return;
        }
        if (!category) {
            setError("Please select a category.");
            return;
        }
        if (!imageUrl) {
            setError("Please upload a picture of the issue or location.");
            return;
        }
        if (
            !location.placeId ||
            !location.detectedAddress ||
            location.latitude === null ||
            location.longitude === null
        ) {
            setError(
                "Please select a valid address from the Google Places dropdown to verify its map location."
            );
            return;
        }
        if (!location.stateCode || !location.districtCode) {
            setError(
                "Please confirm the State/UT and District for your selected location."
            );
            return;
        }
        if (!confirmed) {
            setError("Please confirm the submission declaration before submitting.");
            return;
        }

        setSubmitting(true);

        try {
            const response = await fetch("/api/posts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type,
                    title: trimmedTitle,
                    description: trimmedDescription,
                    category,
                    imageUrl,
                    stateCode: location.stateCode,
                    districtCode: location.districtCode,
                    settlementType: location.settlementType,
                    subdistrictCode: location.subdistrictCode,
                    localBodyCode: location.localBodyCode,
                    villageCode: location.villageCode,
                    placeId: location.placeId,
                    pinCode: location.pinCode,
                    localityName: location.localityName,
                    areaName: location.areaName,
                    postOfficeName: location.postOfficeName,
                    streetAddress: location.streetAddress,
                    landmark: location.landmark,
                    detectedAddress: location.detectedAddress,
                    latitude: location.latitude,
                    longitude: location.longitude,
                    locationAccuracy: location.locationAccuracy,
                    locationSource: location.locationSource,
                    isManualLocality: location.isManualLocality,
                }),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                setError(
                    result.message ??
                        "Unable to submit your post. Please try again."
                );
                return;
            }

            setSubmittedPost(result.data as SubmittedPost);
        } catch {
            setError(
                "Network error while submitting your post. Please try again."
            );
        } finally {
            setSubmitting(false);
        }
    }

    if (submittedPost) {
        return (
            <section className="rounded-2xl border border-green-200 bg-white p-6 shadow-sm space-y-5">
                <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                        Submission Received
                    </p>
                    <h2 className="text-2xl font-bold text-gray-900">
                        Thank you for sharing your voice.
                    </h2>
                    <p className="text-sm text-gray-600">
                        Your post has been saved and is now{" "}
                        <span className="font-semibold text-green-800">
                            Published
                        </span>{" "}
                        on the Citizen Photo Feed. Voice Box of India is an
                        independent citizen platform and does not automatically forward
                        submissions to government authorities.
                    </p>
                </div>

                <dl className="grid grid-cols-1 gap-3 rounded-xl bg-gray-50 p-4 text-sm sm:grid-cols-2">
                    <div>
                        <dt className="text-gray-500">Reference ID</dt>
                        <dd className="font-mono font-semibold text-gray-900">
                            {submittedPost.id}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-gray-500">Category</dt>
                        <dd className="font-medium text-gray-900">
                            {submittedPost.category}
                        </dd>
                    </div>
                    <div className="sm:col-span-2">
                        <dt className="text-gray-500">Title</dt>
                        <dd className="font-medium text-gray-900">
                            {submittedPost.title}
                        </dd>
                    </div>
                    <div className="sm:col-span-2">
                        <dt className="text-gray-500">Location</dt>
                        <dd className="font-medium text-gray-900">
                            {[
                                submittedPost.localBodyName,
                                submittedPost.districtName,
                                submittedPost.stateName,
                            ]
                                .filter(Boolean)
                                .join(", ")}
                        </dd>
                    </div>
                </dl>

                <div className="flex flex-wrap gap-3">
                    <Link
                        href="/dashboard"
                        className="rounded-lg bg-green-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-900"
                    >
                        View in Dashboard
                    </Link>
                    <button
                        type="button"
                        onClick={resetForm}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                    >
                        Submit Another Post
                    </button>
                    <Link
                        href="/"
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                    >
                        Back to Home
                    </Link>
                </div>
            </section>
        );
    }

    return (
        <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
            noValidate
        >
            <div>
                <label
                    htmlFor="post-type"
                    className="mb-2 block text-sm font-semibold"
                >
                    What would you like to share?
                </label>

                <select
                    id="post-type"
                    name="type"
                    required
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white p-3"
                >
                    <option value="">Select post type</option>
                    {POST_TYPES.map((item) => (
                        <option key={item.value} value={item.value}>
                            {item.label}
                        </option>
                    ))}
                </select>
            </div>

            <div>
                <div className="mb-2 flex items-center justify-between">
                    <label
                        htmlFor="post-title"
                        className="block text-sm font-semibold"
                    >
                        Title
                    </label>
                    <span className="text-xs text-gray-500">
                        {title.trim().length}/{TITLE_MAX_LENGTH}
                    </span>
                </div>

                <input
                    id="post-title"
                    name="title"
                    type="text"
                    required
                    minLength={TITLE_MIN_LENGTH}
                    maxLength={TITLE_MAX_LENGTH}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Give your post a clear title"
                    className="w-full rounded-lg border border-gray-300 p-3"
                />
            </div>

            <div>
                <div className="mb-2 flex items-center justify-between">
                    <label
                        htmlFor="post-description"
                        className="block text-sm font-semibold"
                    >
                        Describe the issue or idea
                    </label>
                    <span className="text-xs text-gray-500">
                        {description.trim().length}/{DESCRIPTION_MAX_LENGTH}
                    </span>
                </div>

                <textarea
                    id="post-description"
                    name="description"
                    required
                    rows={6}
                    minLength={DESCRIPTION_MIN_LENGTH}
                    maxLength={DESCRIPTION_MAX_LENGTH}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Explain what happened, where it happened and why it matters..."
                    className="w-full rounded-lg border border-gray-300 p-3"
                />
            </div>

            <div>
                <label
                    htmlFor="post-category"
                    className="mb-2 block text-sm font-semibold"
                >
                    Category
                </label>

                <select
                    id="post-category"
                    name="category"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white p-3"
                >
                    <option value="">Select category</option>
                    {POST_CATEGORIES.map((item) => (
                        <option key={item} value={item}>
                            {item}
                        </option>
                    ))}
                </select>
            </div>

            <div>
                <label
                    htmlFor="post-image"
                    className="mb-2 block text-sm font-semibold"
                >
                    Upload Picture (Required)
                </label>
                <input
                    id="post-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    required
                    onChange={handleImageChange}
                    className="w-full rounded-lg border border-gray-300 bg-white p-3 text-sm"
                />
                {imageName && (
                    <p className="mt-1 text-xs text-green-800">
                        Selected: {imageName}
                    </p>
                )}
                {imageUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                        src={imageUrl}
                        alt="Selected preview"
                        className="mt-3 max-h-56 w-full rounded-xl border border-gray-200 object-cover"
                    />
                )}
            </div>

            <LocationSelector
                eyebrow="EXACT LOCATION (COMPULSORY)"
                heading="Enter the exact location"
                subheading="Select your state, district, area, exact road, nearby landmark, and 6-digit PIN code."
                requireExactLocation={true}
                onLocationChange={handleLocationChange}
            />

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-gray-600">
                        Check if a similar issue has already been reported in
                        this area.
                    </p>
                    <button
                        type="button"
                        disabled={checkingSimilar}
                        onClick={handleCheckSimilar}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-100 disabled:opacity-60"
                    >
                        {checkingSimilar
                            ? "Checking..."
                            : "Check Similar Posts"}
                    </button>
                </div>

                {similarChecked && similarPosts.length === 0 && (
                    <p className="text-xs text-green-800">
                        No closely matching published posts found. You can
                        continue submitting.
                    </p>
                )}

                {similarPosts.length > 0 && (
                    <div className="space-y-2">
                        <p className="text-xs font-semibold text-amber-800">
                            Related published posts found (you can still submit
                            if your incident is different):
                        </p>
                        <ul className="space-y-1.5">
                            {similarPosts.map((item) => (
                                <li
                                    key={item.id}
                                    className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs"
                                >
                                    <Link
                                        href={`/posts/${item.id}`}
                                        target="_blank"
                                        className="font-semibold text-green-800 hover:underline"
                                    >
                                        {item.title}
                                    </Link>
                                    <span className="ml-2 text-gray-500">
                                        ({item.districtName}, {item.stateName})
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            <div className="border-t border-gray-200 pt-5">
                <label className="flex items-start gap-3 text-sm text-gray-600">
                    <input
                        type="checkbox"
                        required
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                        className="mt-1"
                    />
                    <span>
                        I confirm that this submission reflects my experience or
                        opinion and does not intentionally contain false
                        information, private personal details or harassment.
                    </span>
                </label>
            </div>

            {error && (
                <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                    {error}
                </p>
            )}

            <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-green-800 px-5 py-3 font-semibold text-white hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
                {submitting ? "Submitting..." : "Submit Post"}
            </button>
        </form>
    );
}
