"use client";

import { useEffect, useRef, useState } from "react";

type Location = {
    code: string;
    name: string;
};

type GeocodeMatch = {
    displayName: string;
    latitude: number;
    longitude: number;
    areaName: string | null;
    pinCode: string | null;
    district: string | null;
    state: string | null;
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

function normalizeGeoName(value: string): string {
    return value
        .toLowerCase()
        .replace(/\bdistrict\b/g, "")
        .replace(/\bdivision\b/g, "")
        .replace(/[^a-z0-9]/g, "")
        .trim();
}

function findBestLocationMatch(
    items: Location[],
    candidate: string | null
): Location | null {
    if (!candidate) return null;
    const normCandidate = normalizeGeoName(candidate);
    if (!normCandidate) return null;

    const exact = items.find(
        (item) => normalizeGeoName(item.name) === normCandidate
    );
    if (exact) return exact;

    return (
        items.find((item) => {
            const normItem = normalizeGeoName(item.name);
            return (
                normItem.includes(normCandidate) ||
                normCandidate.includes(normItem)
            );
        }) ?? null
    );
}

export default function LocationSelector({
    eyebrow = "EXACT LOCATION",
    heading = "Where is this happening?",
    subheading = "Search for your exact street, area, or landmark using the Geocoding API, or use your current GPS location.",
    requireExactLocation = false,
    onLocationChange,
}: LocationSelectorProps) {
    const [states, setStates] = useState<Location[]>([]);
    const [districts, setDistricts] = useState<Location[]>([]);

    const [stateCode, setStateCode] = useState("");
    const [districtCode, setDistrictCode] = useState("");

    const [addressQuery, setAddressQuery] = useState("");
    const [geocodeMatches, setGeocodeMatches] = useState<GeocodeMatch[]>([]);
    const [searchingAddress, setSearchingAddress] = useState(false);
    const [gpsLoading, setGpsLoading] = useState(false);

    const [pinCode, setPinCode] = useState("");
    const [localityName, setLocalityName] = useState("");
    const [streetAddress, setStreetAddress] = useState("");
    const [landmark, setLandmark] = useState("");
    const [postOfficeName, setPostOfficeName] = useState<string | null>(null);
    const [detectedAddress, setDetectedAddress] = useState<string | null>(null);
    const [confirmedLat, setConfirmedLat] = useState<number | null>(null);
    const [confirmedLng, setConfirmedLng] = useState<number | null>(null);
    const [locationAccuracy, setLocationAccuracy] = useState<number | null>(null);
    const [locationSource, setLocationSource] = useState<
        "GPS" | "SEARCH" | "MANUAL_PIN" | "MANUAL_TEXT" | null
    >(null);
    const [showManualFields, setShowManualFields] = useState(false);

    const suppressNextSearchRef = useRef(false);
    const pendingDistrictNameRef = useRef<string | null>(null);

    const [loadingDistricts, setLoadingDistricts] = useState(false);
    const [error, setError] = useState("");

    const onLocationChangeRef = useRef(onLocationChange);
    useEffect(() => {
        onLocationChangeRef.current = onLocationChange;
    }, [onLocationChange]);

    // Load states once
    useEffect(() => {
        let cancelled = false;
        async function loadStates() {
            try {
                const response = await fetch("/api/locations/states");
                if (!response.ok) throw new Error();
                const result = await response.json();
                if (!cancelled) {
                    setStates(result.data ?? []);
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

    // Load districts whenever stateCode changes and auto-match pending district
    useEffect(() => {
        if (!stateCode) {
            return;
        }

        let cancelled = false;
        async function loadDistricts() {
            setLoadingDistricts(true);
            setError("");
            try {
                const response = await fetch(
                    `/api/locations/districts?stateCode=${encodeURIComponent(stateCode)}`
                );
                if (!response.ok) throw new Error();
                const result = await response.json();
                const loaded: Location[] = result.data ?? [];
                if (!cancelled) {
                    setDistricts(loaded);
                    if (pendingDistrictNameRef.current) {
                        const matched = findBestLocationMatch(
                            loaded,
                            pendingDistrictNameRef.current
                        );
                        pendingDistrictNameRef.current = null;
                        if (matched) {
                            setDistrictCode(matched.code);
                        } else {
                            setShowManualFields(true);
                        }
                    }
                }
            } catch {
                if (!cancelled) {
                    setError("Unable to load districts.");
                }
            } finally {
                if (!cancelled) {
                    setLoadingDistricts(false);
                }
            }
        }

        loadDistricts();
        return () => {
            cancelled = true;
        };
    }, [stateCode]);

    // Geocode address search (debounced)
    useEffect(() => {
        if (suppressNextSearchRef.current) {
            suppressNextSearchRef.current = false;
            return;
        }

        const q = addressQuery.trim();
        if (q.length < 3) {
            return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
            setSearchingAddress(true);
            setError("");
            try {
                const res = await fetch(
                    `/api/locations/geocode?q=${encodeURIComponent(q)}`
                );
                const json = await res.json();
                if (!cancelled && res.ok && json.success) {
                    setGeocodeMatches(json.data ?? []);
                }
            } catch {
                if (!cancelled) {
                    setGeocodeMatches([]);
                }
            } finally {
                if (!cancelled) {
                    setSearchingAddress(false);
                }
            }
        }, 350);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [addressQuery]);

    // Emit normalized location payload upward
    useEffect(() => {
        const selectedState = states.find((item) => item.code === stateCode);
        const selectedDistrict = districts.find(
            (item) => item.code === districtCode
        );

        const cleanPin = pinCode.trim();
        const cleanLocality = localityName.trim();
        const cleanStreet = streetAddress.trim();
        const cleanLandmark = landmark.trim();

        onLocationChangeRef.current?.({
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
            pinCode: cleanPin || null,
            localityName: cleanLocality || null,
            areaName: cleanLocality || null,
            postOfficeName,
            streetAddress: cleanStreet || detectedAddress || null,
            landmark: cleanLandmark || null,
            detectedAddress,
            latitude: confirmedLat,
            longitude: confirmedLng,
            locationAccuracy,
            locationSource:
                locationSource ?? (cleanStreet ? "MANUAL_TEXT" : null),
            isManualLocality: showManualFields,
        });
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
        locationAccuracy,
        locationSource,
        showManualFields,
    ]);

    function applyStateAndDistrict(
        stateNameCandidate: string | null,
        districtNameCandidate: string | null
    ) {
        const matchedState = findBestLocationMatch(states, stateNameCandidate);
        if (!matchedState) {
            setShowManualFields(true);
            return;
        }

        if (matchedState.code === stateCode) {
            const matchedDistrict = findBestLocationMatch(
                districts,
                districtNameCandidate
            );
            if (matchedDistrict) {
                setDistrictCode(matchedDistrict.code);
            } else {
                setShowManualFields(true);
            }
            return;
        }

        pendingDistrictNameRef.current = districtNameCandidate;
        setDistrictCode("");
        setStateCode(matchedState.code);
    }

    function handleSelectGeocode(match: GeocodeMatch) {
        suppressNextSearchRef.current = true;
        setAddressQuery(match.displayName);
        setGeocodeMatches([]);
        setDetectedAddress(match.displayName);
        setStreetAddress(match.displayName.slice(0, 200));
        setLocalityName(
            match.areaName ??
                match.displayName.split(",")[0]?.trim().slice(0, 150) ??
                ""
        );
        setPinCode(match.pinCode ?? "");
        setPostOfficeName(null);
        setConfirmedLat(match.latitude);
        setConfirmedLng(match.longitude);
        setLocationAccuracy(null);
        setLocationSource("SEARCH");
        setError("");

        applyStateAndDistrict(match.state, match.district);
    }

    function handleUseGps() {
        if (typeof navigator === "undefined" || !navigator.geolocation) {
            setError("GPS location is not supported in this browser.");
            return;
        }

        setGpsLoading(true);
        setError("");

        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude, accuracy } = pos.coords;
                setConfirmedLat(latitude);
                setConfirmedLng(longitude);
                setLocationAccuracy(
                    Number.isFinite(accuracy) ? Math.round(accuracy) : null
                );
                setLocationSource("GPS");

                try {
                    const res = await fetch(
                        `/api/locations/reverse-geocode?lat=${encodeURIComponent(
                            latitude
                        )}&lng=${encodeURIComponent(longitude)}`
                    );
                    const json = await res.json();
                    if (res.ok && json.success && json.data) {
                        const data = json.data as {
                            detectedAddress: string | null;
                            areaName: string | null;
                            pinCode: string | null;
                            postOfficeName: string | null;
                            landmark: string | null;
                            district: string | null;
                            state: string | null;
                        };
                        const fullAddr =
                            data.detectedAddress ??
                            `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
                        suppressNextSearchRef.current = true;
                        setAddressQuery(fullAddr);
                        setDetectedAddress(fullAddr);
                        setStreetAddress(fullAddr.slice(0, 200));
                        setLocalityName(data.areaName ?? "");
                        setPinCode(data.pinCode ?? "");
                        setPostOfficeName(data.postOfficeName ?? null);
                        if (data.landmark) setLandmark(data.landmark);
                        applyStateAndDistrict(data.state, data.district);
                    }
                } catch {
                    setError(
                        "Captured GPS coordinates, but could not fetch address. Please select State and District."
                    );
                    setShowManualFields(true);
                } finally {
                    setGpsLoading(false);
                }
            },
            () => {
                setGpsLoading(false);
                setError(
                    "Unable to access your GPS location. Please search your address instead."
                );
            },
            { enableHighAccuracy: true, timeout: 10_000 }
        );
    }

    const selectedState = states.find((item) => item.code === stateCode);
    const selectedDistrict = districts.find(
        (item) => item.code === districtCode
    );

    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                {eyebrow}
            </p>
            <h2 className="mt-1 text-xl font-bold text-gray-900">{heading}</h2>
            <p className="mt-1 text-sm text-gray-600">{subheading}</p>

            {/* Primary Geocoding Search + GPS */}
            <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <label
                        htmlFor="geocode-address-search"
                        className="block text-sm font-semibold text-gray-800"
                    >
                        Exact Address{requireExactLocation ? " *" : ""}
                    </label>
                    <button
                        type="button"
                        disabled={gpsLoading}
                        onClick={handleUseGps}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-green-700 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-900 hover:bg-green-100 disabled:opacity-60"
                    >
                        {gpsLoading ? "Locating..." : "Use My GPS"}
                    </button>
                </div>

                <input
                    id="geocode-address-search"
                    type="text"
                    value={addressQuery}
                    onChange={(e) => {
                        const val = e.target.value;
                        setAddressQuery(val);
                        if (val.trim().length < 3) {
                            setGeocodeMatches([]);
                            setSearchingAddress(false);
                        }
                    }}
                    placeholder="Type street, area, landmark, or city (e.g. Dharampeth, Nagpur)"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-green-700 focus:outline-none"
                />

                {searchingAddress && (
                    <p className="text-xs text-gray-500">
                        Searching exact addresses...
                    </p>
                )}

                {geocodeMatches.length > 0 && (
                    <ul className="max-h-60 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-sm">
                        {geocodeMatches.map((match, idx) => (
                            <li key={`${match.latitude}-${match.longitude}-${idx}`}>
                                <button
                                    type="button"
                                    onClick={() => handleSelectGeocode(match)}
                                    className="w-full px-3.5 py-2.5 text-left hover:bg-green-50"
                                >
                                    <p className="text-sm font-medium text-gray-900">
                                        {match.displayName}
                                    </p>
                                    <p className="mt-0.5 text-xs text-gray-500">
                                        {[
                                            match.areaName,
                                            match.district,
                                            match.state,
                                            match.pinCode
                                                ? `PIN ${match.pinCode}`
                                                : null,
                                        ]
                                            .filter(Boolean)
                                            .join(" • ")}
                                    </p>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                {/* Detected Location Summary Card */}
                {(detectedAddress || (selectedState && selectedDistrict)) && (
                    <div className="rounded-xl border border-green-200 bg-green-50/60 p-3.5 text-xs sm:text-sm">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                                <p className="font-semibold text-green-950">
                                    {detectedAddress ??
                                        streetAddress ??
                                        "Selected Location"}
                                </p>
                                <p className="text-xs text-green-900">
                                    {[
                                        localityName || null,
                                        selectedDistrict?.name ?? null,
                                        selectedState?.name ?? null,
                                        pinCode ? `PIN ${pinCode}` : null,
                                    ]
                                        .filter(Boolean)
                                        .join(" • ")}
                                </p>
                                {confirmedLat !== null &&
                                    confirmedLng !== null && (
                                        <p className="font-mono text-[11px] text-green-800">
                                            GPS: {confirmedLat.toFixed(5)},{" "}
                                            {confirmedLng.toFixed(5)}
                                        </p>
                                    )}
                            </div>

                            <button
                                type="button"
                                onClick={() =>
                                    setShowManualFields((prev) => !prev)
                                }
                                className="text-xs font-semibold text-green-800 hover:underline"
                            >
                                {showManualFields
                                    ? "Hide details"
                                    : "Edit details"}
                            </button>
                        </div>
                    </div>
                )}

                {!detectedAddress && !showManualFields && (
                    <button
                        type="button"
                        onClick={() => setShowManualFields(true)}
                        className="text-xs font-semibold text-green-800 hover:underline"
                    >
                        Or enter State, District &amp; Address manually
                    </button>
                )}
            </div>

            {/* Fallback / Manual Edit Fields (only shown when needed or requested) */}
            {(showManualFields ||
                (Boolean(detectedAddress) && (!stateCode || !districtCode))) && (
                <div className="mt-5 space-y-4 border-t border-gray-100 pt-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="location-state"
                                className="mb-1.5 block text-xs font-semibold text-gray-700"
                            >
                                State / Union Territory *
                            </label>
                            <select
                                id="location-state"
                                value={stateCode}
                                onChange={(e) => {
                                    setStateCode(e.target.value);
                                    setDistrictCode("");
                                    setDistricts([]);
                                }}
                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                            >
                                <option value="">
                                    Select State or Union Territory
                                </option>
                                {states.map((item) => (
                                    <option key={item.code} value={item.code}>
                                        {item.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="location-district"
                                className="mb-1.5 block text-xs font-semibold text-gray-700"
                            >
                                District *
                            </label>
                            <select
                                id="location-district"
                                value={districtCode}
                                onChange={(e) => setDistrictCode(e.target.value)}
                                disabled={!stateCode || loadingDistricts}
                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm disabled:bg-gray-100"
                            >
                                <option value="">
                                    {loadingDistricts
                                        ? "Loading districts..."
                                        : "Select District"}
                                </option>
                                {districts.map((item) => (
                                    <option key={item.code} value={item.code}>
                                        {item.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="location-area"
                                className="mb-1.5 block text-xs font-semibold text-gray-700"
                            >
                                Locality / Area
                            </label>
                            <input
                                id="location-area"
                                type="text"
                                value={localityName}
                                onChange={(e) =>
                                    setLocalityName(e.target.value)
                                }
                                placeholder="e.g. Dharampeth"
                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="location-pin"
                                className="mb-1.5 block text-xs font-semibold text-gray-700"
                            >
                                6-Digit PIN Code (Optional)
                            </label>
                            <input
                                id="location-pin"
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={pinCode}
                                onChange={(e) =>
                                    setPinCode(
                                        e.target.value
                                            .replace(/\D/g, "")
                                            .slice(0, 6)
                                    )
                                }
                                placeholder="e.g. 440010"
                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                            />
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="location-street"
                            className="mb-1.5 block text-xs font-semibold text-gray-700"
                        >
                            Exact Street / Road *
                        </label>
                        <input
                            id="location-street"
                            type="text"
                            value={streetAddress}
                            onChange={(e) => setStreetAddress(e.target.value)}
                            placeholder="e.g. West High Court Road, Dharampeth"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="location-landmark"
                            className="mb-1.5 block text-xs font-semibold text-gray-700"
                        >
                            Nearby Landmark (Optional)
                        </label>
                        <input
                            id="location-landmark"
                            type="text"
                            value={landmark}
                            onChange={(e) => setLandmark(e.target.value)}
                            placeholder="e.g. Opposite Metro Station Gate 2"
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                        />
                    </div>
                </div>
            )}

            {error && (
                <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                </p>
            )}
        </section>
    );
}
