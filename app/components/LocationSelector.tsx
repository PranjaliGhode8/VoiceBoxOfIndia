
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Location = {
    code: string;
    name: string;
};

type LocalBody = {
    districtcode: string;
    subdistrictcode: string;
    villagecode: string;
    localbodynameenglish: string;
    localbodylocalname: string;
    localbodytype: string;
};

type LocalityMatch = {
    id: string;
    pincode: string;
    officeName: string;
    officeType: string | null;
    deliveryStatus: string | null;
    taluka: string | null;
    districtName: string;
    stateName: string;
    latitude: number | null;
    longitude: number | null;
    source: string;
    displayName: string | null;
};

type LocationSelectorProps = {
    eyebrow?: string;
    heading?: string;
    subheading?: string;
    requireExactLocation?: boolean;
    onLocationChange?: (location: {
        stateCode: string;
        stateName: string;
        districtCode: string;
        districtName: string;
        settlementType: "URBAN" | "RURAL" | null;
        subdistrictCode: string | null;
        subdistrictName: string | null;
        localBodyCode: string | null;
        localBodyName: string | null;
        villageCode: string | null;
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
    }) => void;
};

export default function LocationSelector({
    eyebrow = "EXACT LOCATION",
    heading = "Where is this happening?",
    subheading = "Select your area and pin the exact location on the map.",
    requireExactLocation = false,
    onLocationChange,
}: LocationSelectorProps) {
    const [states, setStates] = useState<Location[]>([]);
    const [districts, setDistricts] = useState<Location[]>([]);
    const [subdistricts, setSubdistricts] = useState<Location[]>([]);
    const [urbanBodies, setUrbanBodies] = useState<LocalBody[]>([]);
    const [ruralBodies, setRuralBodies] = useState<LocalBody[]>([]);

    const [stateCode, setStateCode] = useState("");
    const [districtCode, setDistrictCode] = useState("");
    const [subdistrictCode, setSubdistrictCode] = useState("");
    const [urbanBodyCode, setUrbanBodyCode] = useState("");
    const [ruralBodyCode, setRuralBodyCode] = useState("");
    const [locationType, setLocationType] = useState("");

    const [localityQuery, setLocalityQuery] = useState("");
    const [localityMatches, setLocalityMatches] = useState<LocalityMatch[]>([]);
    const [searchingLocalities, setSearchingLocalities] = useState(false);
    const [pinCode, setPinCode] = useState("");
    const [localityName, setLocalityName] = useState("");
    const [streetAddress, setStreetAddress] = useState("");
    const [landmark, setLandmark] = useState("");
    const [postOfficeName, setPostOfficeName] = useState<string | null>(null);
    const [detectedAddress, setDetectedAddress] = useState<string | null>(null);
    const [confirmedLat, setConfirmedLat] = useState<number | null>(null);
    const [confirmedLng, setConfirmedLng] = useState<number | null>(null);
    const [locationAccuracy, setLocationAccuracy] = useState<number | null>(
        null
    );
    const [locationSource, setLocationSource] = useState<
        "GPS" | "SEARCH" | "MANUAL_PIN" | "MANUAL_TEXT" | null
    >(null);
    const [manualLocalityMode, setManualLocalityMode] = useState(false);

    const suppressNextSearchRef = useRef(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const onLocationChangeRef = useRef(onLocationChange);
    useEffect(() => {
        onLocationChangeRef.current = onLocationChange;
    }, [onLocationChange]);

    function resetLocalityFields() {
        setLocalityQuery("");
        setLocalityMatches([]);
        setPinCode("");
        setLocalityName("");
        setPostOfficeName(null);
        setStreetAddress("");
        setLandmark("");
        setDetectedAddress(null);
        setConfirmedLat(null);
        setConfirmedLng(null);
        setLocationAccuracy(null);
        setLocationSource(null);
        setManualLocalityMode(false);
    }

    function handleStateChange(nextStateCode: string) {
        setStateCode(nextStateCode);
        setDistrictCode("");
        setSubdistrictCode("");
        setUrbanBodyCode("");
        setRuralBodyCode("");
        setLocationType("");
        resetLocalityFields();
        setDistricts([]);
        setSubdistricts([]);
        setUrbanBodies([]);
        setRuralBodies([]);
    }

    function handleDistrictChange(nextDistrictCode: string) {
        setDistrictCode(nextDistrictCode);
        setSubdistrictCode("");
        setUrbanBodyCode("");
        setRuralBodyCode("");
        setLocationType("");
        resetLocalityFields();
        setSubdistricts([]);
        setUrbanBodies([]);
        setRuralBodies([]);
    }

    // Load states
    useEffect(() => {
        let cancelled = false;

        async function loadStates() {
            try {
                const response = await fetch("/api/locations/states");
                if (!response.ok) throw new Error();

                const result = await response.json();
                if (!cancelled) {
                    setStates(result.data);
                }
            } catch {
                if (!cancelled) {
                    setError("Unable to load states.");
                }
            }
        }

        loadStates();
        return () => {
            cancelled = true;
        };
    }, []);

    // Load districts
    useEffect(() => {
        if (!stateCode) return;

        let cancelled = false;

        async function loadDistricts() {
            setLoading(true);
            setError("");

            try {
                const response = await fetch(
                    `/api/locations/districts?stateCode=${encodeURIComponent(stateCode)}`
                );

                if (!response.ok) throw new Error();

                const result = await response.json();
                if (!cancelled) {
                    setDistricts(result.data);
                }
            } catch {
                if (!cancelled) {
                    setError("Unable to load districts.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadDistricts();
        return () => {
            cancelled = true;
        };
    }, [stateCode]);

    // Load location details
    useEffect(() => {
        if (!districtCode) return;

        let cancelled = false;

        async function loadLocationDetails() {
            setLoading(true);
            setError("");

            try {
                const [subResponse, urbanResponse, ruralResponse] =
                    await Promise.all([
                        fetch(
                            `/api/locations/subdistricts?districtCode=${encodeURIComponent(districtCode)}`
                        ),
                        fetch(
                            `/api/locations/urban-local-bodies?districtCode=${encodeURIComponent(districtCode)}`
                        ),
                        fetch(
                            `/api/locations/rural?districtCode=${encodeURIComponent(districtCode)}`
                        ),
                    ]);

                if (!subResponse.ok || !urbanResponse.ok || !ruralResponse.ok) {
                    throw new Error();
                }

                const [subResult, urbanResult, ruralResult] = await Promise.all([
                    subResponse.json(),
                    urbanResponse.json(),
                    ruralResponse.json(),
                ]);

                if (!cancelled) {
                    setSubdistricts(subResult.data);
                    setUrbanBodies(urbanResult.data);
                    setRuralBodies(ruralResult.data);
                }
            } catch {
                if (!cancelled) {
                    setError("Unable to load location details.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadLocationDetails();
        return () => {
            cancelled = true;
        };
    }, [districtCode]);

    // Search PIN codes and localities when query changes
    useEffect(() => {
        if (suppressNextSearchRef.current) {
            suppressNextSearchRef.current = false;
            return;
        }
        const trimmed = localityQuery.trim();
        if (trimmed.length < 2 || manualLocalityMode) {
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            setSearchingLocalities(true);
            try {
                const selectedState = states.find((s) => s.code === stateCode);
                const selectedDistrict = districts.find(
                    (d) => d.code === districtCode
                );
                const params = new URLSearchParams({ q: trimmed });
                if (selectedState?.name) {
                    params.set("stateName", selectedState.name);
                }
                if (selectedDistrict?.name) {
                    params.set("districtName", selectedDistrict.name);
                }

                const res = await fetch(
                    `/api/locations/localities?${params.toString()}`
                );
                if (!res.ok) return;
                const json = await res.json();
                if (!cancelled && Array.isArray(json.data)) {
                    setLocalityMatches(json.data);
                }
            } catch {
                if (!cancelled) setLocalityMatches([]);
            } finally {
                if (!cancelled) setSearchingLocalities(false);
            }
        }, 250);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [localityQuery, manualLocalityMode, stateCode, districtCode, states, districts]);

    // Filter rural records by selected taluka
    const filteredRuralBodies = useMemo(
        () =>
            ruralBodies.filter(
                (body) => body.subdistrictcode.trim() === subdistrictCode
            ),
        [ruralBodies, subdistrictCode]
    );

    useEffect(() => {
        const selectedState = states.find(
            (item) => item.code === stateCode
        );

        const selectedDistrict = districts.find(
            (item) => item.code === districtCode
        );

        const selectedSubdistrict = subdistricts.find(
            (item) => item.code === subdistrictCode
        );

        const selectedUrbanBody = urbanBodies.find(
            (item) => item.villagecode === urbanBodyCode
        );

        const selectedRuralBody = filteredRuralBodies.find(
            (item) => item.villagecode === ruralBodyCode
        );

        const selectedBody =
            locationType === "urban"
                ? selectedUrbanBody
                : selectedRuralBody;

        if (typeof onLocationChangeRef.current === "function") {
            const effectiveSource =
                locationSource ??
                (manualLocalityMode && localityName.trim()
                    ? "MANUAL_TEXT"
                    : null);

            onLocationChangeRef.current({
                stateCode,
                stateName: selectedState?.name ?? "",
                districtCode,
                districtName: selectedDistrict?.name ?? "",
                settlementType:
                    locationType === "urban"
                        ? "URBAN"
                        : locationType === "rural"
                            ? "RURAL"
                            : null,
                subdistrictCode: subdistrictCode || null,
                subdistrictName: selectedSubdistrict?.name ?? null,
                localBodyCode: selectedBody?.villagecode ?? null,
                localBodyName: selectedBody?.localbodynameenglish ?? null,
                villageCode:
                    locationType === "rural"
                        ? selectedBody?.villagecode ?? null
                        : null,
                pinCode: pinCode.trim() || null,
                localityName: localityName.trim() || null,
                areaName: localityName.trim() || null,
                postOfficeName,
                streetAddress: streetAddress.trim() || null,
                landmark: landmark.trim() || null,
                detectedAddress,
                latitude: confirmedLat,
                longitude: confirmedLng,
                locationAccuracy,
                locationSource: effectiveSource,
                isManualLocality: manualLocalityMode,
            });
        }
    }, [
        states,
        districts,
        subdistricts,
        urbanBodies,
        filteredRuralBodies,
        stateCode,
        districtCode,
        subdistrictCode,
        urbanBodyCode,
        ruralBodyCode,
        locationType,
        pinCode,
        localityName,
        postOfficeName,
        streetAddress,
        landmark,
        detectedAddress,
        confirmedLat,
        confirmedLng,
        locationAccuracy,
        locationSource,
        manualLocalityMode,
    ]);

    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-green-800">
                {eyebrow}
            </p>

            <h2 className="mt-2 text-2xl font-bold text-gray-900">
                {heading}
            </h2>

            <p className="mt-2 text-sm text-gray-500">
                {subheading}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* State */}
                <select
                    value={stateCode}
                    onChange={(e) => handleStateChange(e.target.value)}
                    className="rounded-lg border border-gray-300 bg-white p-3"
                >
                    <option value="">Select State / UT</option>
                    {states.map((item) => (
                        <option key={item.code} value={item.code}>
                            {item.name}
                        </option>
                    ))}
                </select>

                {/* District */}
                <select
                    value={districtCode}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    disabled={!stateCode || loading}
                    className="rounded-lg border border-gray-300 p-3 disabled:bg-gray-100"
                >
                    <option value="">Select District</option>
                    {districts.map((item) => (
                        <option key={item.code} value={item.code}>
                            {item.name}
                        </option>
                    ))}
                </select>
            </div>

            {/* Urban / Rural choice */}
            {districtCode && (
                <div className="mt-6">
                    <p className="mb-3 text-sm font-semibold text-gray-800">
                        Choose your location type
                    </p>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <button
                            type="button"
                            onClick={() => {
                                setLocationType("urban");
                                setSubdistrictCode("");
                                setRuralBodyCode("");
                            }}
                            className={`rounded-xl border p-4 text-left ${locationType === "urban"
                                ? "border-green-700 bg-green-50"
                                : "border-gray-200 bg-white"
                                }`}
                        >
                            <span className="font-semibold text-gray-900">Urban</span>
                            <p className="mt-1 text-sm text-gray-500">
                                Cities and municipal bodies
                            </p>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setLocationType("rural");
                                setUrbanBodyCode("");
                            }}
                            className={`rounded-xl border p-4 text-left ${locationType === "rural"
                                ? "border-green-700 bg-green-50"
                                : "border-gray-200 bg-white"
                                }`}
                        >
                            <span className="font-semibold text-gray-900">Rural</span>
                            <p className="mt-1 text-sm text-gray-500">
                                Talukas and rural local bodies
                            </p>
                        </button>
                    </div>
                </div>
            )}

            {/* Urban selection */}
            {locationType === "urban" && (
                <div className="mt-5">
                    <select
                        value={urbanBodyCode}
                        onChange={(e) => setUrbanBodyCode(e.target.value)}
                        disabled={loading}
                        className="w-full rounded-lg border border-gray-300 bg-white p-3"
                    >
                        <option value="">Select City / Urban Local Body</option>
                        {urbanBodies.map((body) => (
                            <option key={body.villagecode} value={body.villagecode}>
                                {body.localbodynameenglish}
                            </option>
                        ))}
                    </select>

                    {urbanBodies.length === 0 && !loading && (
                        <p className="mt-2 text-sm text-gray-500">
                            No urban local bodies are available in this district&apos;s dataset.
                        </p>
                    )}

                    {(urbanBodyCode || urbanBodies.length === 0) && (
                        <div className="mt-5 space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label
                                    htmlFor="locality-search"
                                    className="text-sm font-semibold text-gray-800"
                                >
                                    Search by area name or PIN code
                                </label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setManualLocalityMode((prev) => !prev);
                                        setLocalityMatches([]);
                                    }}
                                    className="text-xs font-medium text-green-800 hover:underline"
                                >
                                    {manualLocalityMode
                                        ? "Search PIN database instead"
                                        : "Area missing? Enter manually"}
                                </button>
                            </div>

                            {!manualLocalityMode ? (
                                <div className="space-y-3">
                                    <input
                                        id="locality-search"
                                        type="text"
                                        value={localityQuery}
                                        onChange={(e) => {
                                            const next = e.target.value;
                                            setLocalityQuery(next);
                                            if (next.trim().length < 2) {
                                                setLocalityMatches([]);
                                            }
                                        }}
                                        placeholder="e.g., Narendra Nagar, Somalwada, 440015, Dharampeth"
                                        className="w-full rounded-lg border border-gray-300 bg-white p-3 text-sm"
                                    />

                                    {searchingLocalities && (
                                        <p className="text-xs text-gray-500">
                                            Searching localities and PIN codes...
                                        </p>
                                    )}

                                    {!searchingLocalities &&
                                        localityQuery.trim().length >= 2 &&
                                        localityMatches.length === 0 && (
                                            <p className="text-xs text-gray-500">
                                                No matching PIN code or post
                                                office record found. Use
                                                &ldquo;Area missing? Enter
                                                manually&rdquo; above to add
                                                your locality.
                                            </p>
                                        )}

                                    {localityMatches.length > 0 && (
                                        <ul className="max-h-56 divide-y divide-gray-200 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-sm">
                                            {localityMatches.map((match) => (
                                                <li key={match.id}>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            suppressNextSearchRef.current = true;
                                                            setLocalityName(
                                                                match.officeName
                                                            );
                                                            setPostOfficeName(
                                                                match.source ===
                                                                    "OpenStreetMap"
                                                                    ? null
                                                                    : match.officeName
                                                            );
                                                            if (match.pincode) {
                                                                setPinCode(
                                                                    match.pincode
                                                                );
                                                            }
                                                            setDetectedAddress(
                                                                match.displayName
                                                            );
                                                            setLocalityQuery(
                                                                match.pincode
                                                                    ? `${match.officeName} (${match.pincode})`
                                                                    : match.officeName
                                                            );
                                                            if (
                                                                match.latitude !==
                                                                    null &&
                                                                match.longitude !==
                                                                    null
                                                            ) {
                                                                setConfirmedLat(
                                                                    match.latitude
                                                                );
                                                                setConfirmedLng(
                                                                    match.longitude
                                                                );
                                                            }
                                                            setLocationSource(
                                                                "SEARCH"
                                                            );
                                                            setLocalityMatches(
                                                                []
                                                            );
                                                        }}
                                                        className="flex w-full items-start justify-between gap-2 px-3 py-2.5 text-left text-xs hover:bg-green-50"
                                                    >
                                                        <div className="min-w-0 flex-1">
                                                            <p className="font-semibold text-gray-900">
                                                                {
                                                                    match.officeName
                                                                }
                                                            </p>
                                                            <p className="truncate text-gray-500">
                                                                {match.displayName ||
                                                                    [
                                                                        match.officeType,
                                                                        match.deliveryStatus,
                                                                        match.taluka,
                                                                        match.districtName,
                                                                    ]
                                                                        .filter(
                                                                            Boolean
                                                                        )
                                                                        .join(
                                                                            " • "
                                                                        )}
                                                            </p>
                                                        </div>
                                                        {match.pincode ? (
                                                            <span className="shrink-0 rounded bg-green-100 px-2 py-0.5 font-mono font-semibold text-green-800">
                                                                {match.pincode}
                                                            </span>
                                                        ) : (
                                                            <span className="shrink-0 rounded bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">
                                                                OSM
                                                            </span>
                                                        )}
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <input
                                            type="text"
                                            value={localityName}
                                            onChange={(e) =>
                                                setLocalityName(e.target.value)
                                            }
                                            required={requireExactLocation}
                                            maxLength={150}
                                            placeholder={
                                                requireExactLocation
                                                    ? "Selected Locality / Area (required)"
                                                    : "Selected Locality / Area"
                                            }
                                            className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                                        />
                                        <input
                                            type="text"
                                            value={pinCode}
                                            onChange={(e) =>
                                                setPinCode(
                                                    e.target.value
                                                        .replace(/\D/g, "")
                                                        .slice(0, 6)
                                                )
                                            }
                                            required={requireExactLocation}
                                            maxLength={6}
                                            placeholder={
                                                requireExactLocation
                                                    ? "6-digit PIN Code (required)"
                                                    : "6-digit PIN Code"
                                            }
                                            className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <input
                                        type="text"
                                        value={localityName}
                                        onChange={(e) =>
                                            setLocalityName(e.target.value)
                                        }
                                        maxLength={150}
                                        placeholder="Locality / Neighbourhood (e.g., Narendra Nagar)"
                                        className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                                    />
                                    <input
                                        type="text"
                                        value={pinCode}
                                        onChange={(e) =>
                                            setPinCode(
                                                e.target.value
                                                    .replace(/\D/g, "")
                                                    .slice(0, 6)
                                            )
                                        }
                                        maxLength={6}
                                        placeholder="6-digit PIN Code (optional)"
                                        className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                                    />
                                </div>
                            )}

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <input
                                    type="text"
                                    value={streetAddress}
                                    onChange={(e) =>
                                        setStreetAddress(e.target.value)
                                    }
                                    required={requireExactLocation}
                                    maxLength={200}
                                    placeholder={
                                        requireExactLocation
                                            ? "Exact Street / Road / Address (required)"
                                            : "Street / Road (optional)"
                                    }
                                    className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                                />
                                <input
                                    type="text"
                                    value={landmark}
                                    onChange={(e) => setLandmark(e.target.value)}
                                    required={requireExactLocation}
                                    maxLength={200}
                                    placeholder={
                                        requireExactLocation
                                            ? "Nearby Landmark (required)"
                                            : "Nearby Landmark (optional)"
                                    }
                                    className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                                />
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Rural selection */}
            {locationType === "rural" && (
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <select
                        value={subdistrictCode}
                        onChange={(e) => {
                            setSubdistrictCode(e.target.value);
                            setRuralBodyCode("");
                        }}
                        disabled={loading}
                        className="rounded-lg border border-gray-300 bg-white p-3"
                    >
                        <option value="">Select Taluka / Subdistrict</option>
                        {subdistricts.map((item) => (
                            <option key={item.code} value={item.code}>
                                {item.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={ruralBodyCode}
                        onChange={(e) => setRuralBodyCode(e.target.value)}
                        disabled={!subdistrictCode || loading}
                        className="rounded-lg border border-gray-300 bg-white p-3 disabled:bg-gray-100"
                    >
                        <option value="">Select Rural Local Body</option>
                        {filteredRuralBodies.map((body) => (
                            <option key={body.villagecode} value={body.villagecode}>
                                {body.localbodynameenglish}
                            </option>
                        ))}
                    </select>

                    {subdistrictCode &&
                        filteredRuralBodies.length === 0 &&
                        !loading && (
                            <p className="sm:col-span-2 text-sm text-gray-500">
                                No rural local bodies are available in this taluka&apos;s dataset.
                            </p>
                        )}

                    <div className="sm:col-span-2 grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2">
                        <input
                            type="text"
                            value={localityName}
                            onChange={(e) => setLocalityName(e.target.value)}
                            required={requireExactLocation}
                            maxLength={150}
                            placeholder={
                                requireExactLocation
                                    ? "Locality / Hamlet (required)"
                                    : "Locality / Hamlet (optional)"
                            }
                            className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                        />
                        <input
                            type="text"
                            value={pinCode}
                            onChange={(e) =>
                                setPinCode(
                                    e.target.value
                                        .replace(/\D/g, "")
                                        .slice(0, 6)
                                )
                            }
                            required={requireExactLocation}
                            maxLength={6}
                            placeholder={
                                requireExactLocation
                                    ? "6-digit PIN Code (required)"
                                    : "6-digit PIN Code (optional)"
                            }
                            className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                        />
                        <input
                            type="text"
                            value={streetAddress}
                            onChange={(e) => setStreetAddress(e.target.value)}
                            required={requireExactLocation}
                            maxLength={200}
                            placeholder={
                                requireExactLocation
                                    ? "Exact Street / Road (required)"
                                    : "Street / Road (optional)"
                            }
                            className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                        />
                        <input
                            type="text"
                            value={landmark}
                            onChange={(e) => setLandmark(e.target.value)}
                            required={requireExactLocation}
                            maxLength={200}
                            placeholder={
                                requireExactLocation
                                    ? "Nearby Landmark (required)"
                                    : "Nearby Landmark (optional)"
                            }
                            className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                        />
                    </div>
                </div>
            )}

            {loading && (
                <p className="mt-3 text-sm text-gray-500">
                    Loading locations...
                </p>
            )}

            {error && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                    {error}
                </p>
            )}

            {locationType === "urban" && urbanBodyCode && (
                <p className="mt-4 text-sm text-green-800">
                    Urban location selected successfully.
                </p>
            )}

            {locationType === "rural" && ruralBodyCode && (
                <p className="mt-4 text-sm text-green-800">
                    Rural location selected successfully.
                </p>
            )}
        </section>
    );
}
