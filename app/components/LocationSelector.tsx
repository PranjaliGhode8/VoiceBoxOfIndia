"use client";

import { useEffect, useRef, useState } from "react";

type Location = {
    code: string;
    name: string;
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
    subheading = "Select your state, district, area, exact road, landmark, and 6-digit PIN code.",
    requireExactLocation = false,
    onLocationChange,
}: LocationSelectorProps) {
    const [states, setStates] = useState<Location[]>([]);
    const [districts, setDistricts] = useState<Location[]>([]);

    const [stateCode, setStateCode] = useState("");
    const [districtCode, setDistrictCode] = useState("");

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
        setLocationSource(null);
        setManualLocalityMode(false);
    }

    function handleStateChange(nextStateCode: string) {
        setStateCode(nextStateCode);
        setDistrictCode("");
        resetLocalityFields();
        setDistricts([]);
    }

    function handleDistrictChange(nextDistrictCode: string) {
        setDistrictCode(nextDistrictCode);
        resetLocalityFields();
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
    }, [
        localityQuery,
        manualLocalityMode,
        stateCode,
        districtCode,
        states,
        districts,
    ]);

    useEffect(() => {
        const selectedState = states.find((item) => item.code === stateCode);
        const selectedDistrict = districts.find(
            (item) => item.code === districtCode
        );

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
                settlementType: null,
                subdistrictCode: null,
                subdistrictName: null,
                localBodyCode: null,
                localBodyName: null,
                villageCode: null,
                pinCode: pinCode.trim() || null,
                localityName: localityName.trim() || null,
                areaName: localityName.trim() || null,
                postOfficeName,
                streetAddress: streetAddress.trim() || null,
                landmark: landmark.trim() || null,
                detectedAddress,
                latitude: confirmedLat,
                longitude: confirmedLng,
                locationAccuracy: null,
                locationSource: effectiveSource,
                isManualLocality: manualLocalityMode,
            });
        }
    }, [
        states,
        districts,
        stateCode,
        districtCode,
        pinCode,
        localityName,
        postOfficeName,
        streetAddress,
        landmark,
        detectedAddress,
        confirmedLat,
        confirmedLng,
        locationSource,
        manualLocalityMode,
    ]);

    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-green-800">{eyebrow}</p>

            <h2 className="mt-2 text-2xl font-bold text-gray-900">{heading}</h2>

            <p className="mt-2 text-sm text-gray-500">{subheading}</p>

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

            {districtCode && (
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
                                ? "Search address autocomplete instead"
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
                                        No matching address or PIN code found.
                                        Use &ldquo;Area missing? Enter
                                        manually&rdquo; above.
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
                                                        match.longitude !== null
                                                    ) {
                                                        setConfirmedLat(
                                                            match.latitude
                                                        );
                                                        setConfirmedLng(
                                                            match.longitude
                                                        );
                                                    }
                                                    setLocationSource("SEARCH");
                                                    setLocalityMatches([]);
                                                }}
                                                className="flex w-full items-start justify-between gap-2 px-3 py-2.5 text-left text-xs hover:bg-green-50"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-semibold text-gray-900">
                                                        {match.officeName}
                                                    </p>
                                                    <p className="truncate text-gray-500">
                                                        {match.displayName ||
                                                            [
                                                                match.officeType,
                                                                match.deliveryStatus,
                                                                match.taluka,
                                                                match.districtName,
                                                            ]
                                                                .filter(Boolean)
                                                                .join(" • ")}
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
                                required={requireExactLocation}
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
                                required={requireExactLocation}
                                maxLength={6}
                                placeholder="6-digit PIN Code"
                                className="rounded-lg border border-gray-300 bg-white p-3 text-sm"
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <input
                            type="text"
                            value={streetAddress}
                            onChange={(e) => setStreetAddress(e.target.value)}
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
        </section>
    );
}
