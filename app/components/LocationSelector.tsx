"use client";

import { useEffect, useRef, useState } from "react";

type Location = {
    code: string;
    name: string;
};

type PlacePrediction = {
    placeId: string;
    description: string;
    mainText: string;
    secondaryText: string;
};

type VerifiedPlaceDetails = {
    placeId: string;
    formattedAddress: string;
    latitude: number;
    longitude: number;
    areaName: string | null;
    district: string | null;
    state: string | null;
    pinCode: string | null;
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
    }) => void;
};

function createSessionToken(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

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
    subheading = "Start typing and select a verified address from the Google Places dropdown.",
    requireExactLocation = false,
    onLocationChange,
}: LocationSelectorProps) {
    const [states, setStates] = useState<Location[]>([]);
    const [districts, setDistricts] = useState<Location[]>([]);

    const [stateCode, setStateCode] = useState("");
    const [districtCode, setDistrictCode] = useState("");

    const [addressQuery, setAddressQuery] = useState("");
    const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
    const [searchingAddress, setSearchingAddress] = useState(false);
    const [verifyingPlace, setVerifyingPlace] = useState(false);
    const sessionTokenRef = useRef<string>("");

    const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
    const [pinCode, setPinCode] = useState<string | null>(null);
    const [localityName, setLocalityName] = useState<string | null>(null);
    const [detectedAddress, setDetectedAddress] = useState<string | null>(null);
    const [confirmedLat, setConfirmedLat] = useState<number | null>(null);
    const [confirmedLng, setConfirmedLng] = useState<number | null>(null);
    const [needsAdminFallback, setNeedsAdminFallback] = useState(false);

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
                            setNeedsAdminFallback(false);
                        } else {
                            setNeedsAdminFallback(true);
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

    // Google Places Autocomplete search (debounced)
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
                if (!sessionTokenRef.current) {
                    sessionTokenRef.current = createSessionToken();
                }
                const params = new URLSearchParams({
                    input: q,
                    sessionToken: sessionTokenRef.current,
                });
                const res = await fetch(
                    `/api/locations/places-autocomplete?${params.toString()}`
                );
                const json = await res.json();
                if (!cancelled) {
                    if (res.ok && json.success) {
                        setPredictions(json.data ?? []);
                    } else {
                        setPredictions([]);
                        if (json.message) {
                            setError(json.message);
                        }
                    }
                }
            } catch {
                if (!cancelled) {
                    setPredictions([]);
                    setError(
                        "Unable to reach Google Places Autocomplete right now."
                    );
                }
            } finally {
                if (!cancelled) {
                    setSearchingAddress(false);
                }
            }
        }, 300);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [addressQuery]);

    // Emit strictly verified location upward
    useEffect(() => {
        const selectedState = states.find((item) => item.code === stateCode);
        const selectedDistrict = districts.find(
            (item) => item.code === districtCode
        );

        const hasVerifiedPlace =
            Boolean(selectedPlaceId) &&
            Boolean(detectedAddress) &&
            confirmedLat !== null &&
            confirmedLng !== null;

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
            placeId: hasVerifiedPlace ? selectedPlaceId : null,
            pinCode: hasVerifiedPlace ? pinCode : null,
            localityName: hasVerifiedPlace ? localityName : null,
            areaName: hasVerifiedPlace ? localityName : null,
            postOfficeName: null,
            streetAddress: hasVerifiedPlace
                ? detectedAddress!.slice(0, 200)
                : null,
            landmark: null,
            detectedAddress: hasVerifiedPlace ? detectedAddress : null,
            latitude: hasVerifiedPlace ? confirmedLat : null,
            longitude: hasVerifiedPlace ? confirmedLng : null,
            locationAccuracy: null,
            locationSource: hasVerifiedPlace ? "SEARCH" : null,
            isManualLocality: false,
        });
    }, [
        states,
        districts,
        stateCode,
        districtCode,
        selectedPlaceId,
        pinCode,
        localityName,
        detectedAddress,
        confirmedLat,
        confirmedLng,
    ]);

    function clearVerifiedSelection() {
        setSelectedPlaceId(null);
        setDetectedAddress(null);
        setConfirmedLat(null);
        setConfirmedLng(null);
        setLocalityName(null);
        setPinCode(null);
        setStateCode("");
        setDistrictCode("");
        setDistricts([]);
        setNeedsAdminFallback(false);
    }

    function applyStateAndDistrict(
        stateNameCandidate: string | null,
        districtNameCandidate: string | null
    ) {
        const matchedState = findBestLocationMatch(states, stateNameCandidate);
        if (!matchedState) {
            setNeedsAdminFallback(true);
            return;
        }

        if (matchedState.code === stateCode) {
            const matchedDistrict = findBestLocationMatch(
                districts,
                districtNameCandidate
            );
            if (matchedDistrict) {
                setDistrictCode(matchedDistrict.code);
                setNeedsAdminFallback(false);
            } else {
                setNeedsAdminFallback(true);
            }
            return;
        }

        pendingDistrictNameRef.current = districtNameCandidate;
        setDistrictCode("");
        setStateCode(matchedState.code);
    }

    async function handleSelectPrediction(prediction: PlacePrediction) {
        setVerifyingPlace(true);
        setError("");
        setPredictions([]);

        try {
            if (!sessionTokenRef.current) {
                sessionTokenRef.current = createSessionToken();
            }
            const params = new URLSearchParams({
                placeId: prediction.placeId,
                sessionToken: sessionTokenRef.current,
            });
            const res = await fetch(
                `/api/locations/place-details?${params.toString()}`
            );
            const json = await res.json();

            if (!res.ok || !json.success || !json.data) {
                clearVerifiedSelection();
                setError(
                    json.message ??
                        "Selected address could not be verified. Please choose another result."
                );
                return;
            }

            const details = json.data as VerifiedPlaceDetails;

            suppressNextSearchRef.current = true;
            setAddressQuery(details.formattedAddress);
            setSelectedPlaceId(details.placeId);
            setDetectedAddress(details.formattedAddress);
            setConfirmedLat(details.latitude);
            setConfirmedLng(details.longitude);
            setLocalityName(
                details.areaName ??
                    details.formattedAddress.split(",")[0]?.trim().slice(0, 150) ??
                    null
            );
            setPinCode(details.pinCode);
            sessionTokenRef.current = createSessionToken();

            applyStateAndDistrict(details.state, details.district);
        } catch {
            clearVerifiedSelection();
            setError(
                "Unable to verify the selected location with Google Place Details."
            );
        } finally {
            setVerifyingPlace(false);
        }
    }

    const selectedState = states.find((item) => item.code === stateCode);
    const selectedDistrict = districts.find(
        (item) => item.code === districtCode
    );
    const hasTypedUnselected =
        addressQuery.trim().length > 0 && !selectedPlaceId;

    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-green-800">
                {eyebrow}
            </p>
            <h2 className="mt-1 text-xl font-bold text-gray-900">{heading}</h2>
            <p className="mt-1 text-sm text-gray-600">{subheading}</p>

            <div className="mt-5 space-y-3">
                <label
                    htmlFor="geocode-address-search"
                    className="block text-sm font-semibold text-gray-800"
                >
                    Exact Address{requireExactLocation ? " *" : ""}
                </label>

                <input
                    id="geocode-address-search"
                    type="text"
                    autoComplete="off"
                    value={addressQuery}
                    onChange={(e) => {
                        const val = e.target.value;
                        setAddressQuery(val);
                        if (selectedPlaceId) {
                            clearVerifiedSelection();
                        }
                        if (val.trim().length < 3) {
                            setPredictions([]);
                            setSearchingAddress(false);
                        }
                    }}
                    placeholder="Type an address and select from Google Places suggestions..."
                    className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm focus:border-green-700 focus:outline-none"
                />

                {searchingAddress && (
                    <p className="text-xs text-gray-500">
                        Searching Google Places...
                    </p>
                )}

                {verifyingPlace && (
                    <p className="text-xs font-medium text-green-800">
                        Verifying formatted address and map coordinates...
                    </p>
                )}

                {hasTypedUnselected &&
                    !searchingAddress &&
                    !verifyingPlace &&
                    predictions.length === 0 && (
                        <p className="text-xs text-amber-700">
                            Please select a location from the dropdown list.
                            Manually typed addresses cannot be submitted.
                        </p>
                    )}

                {predictions.length > 0 && (
                    <ul
                        role="listbox"
                        aria-label="Google Places address suggestions"
                        className="max-h-60 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-sm"
                    >
                        {predictions.map((prediction) => (
                            <li key={prediction.placeId}>
                                <button
                                    type="button"
                                    onClick={() =>
                                        handleSelectPrediction(prediction)
                                    }
                                    className="w-full px-3.5 py-2.5 text-left hover:bg-green-50"
                                >
                                    <p className="text-sm font-medium text-gray-900">
                                        {prediction.mainText}
                                    </p>
                                    {prediction.secondaryText && (
                                        <p className="mt-0.5 text-xs text-gray-500">
                                            {prediction.secondaryText}
                                        </p>
                                    )}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                {selectedPlaceId &&
                    detectedAddress &&
                    confirmedLat !== null &&
                    confirmedLng !== null && (
                        <div className="rounded-xl border border-green-200 bg-green-50/70 p-3.5 text-xs sm:text-sm">
                            <p className="font-semibold text-green-950">
                                Verified Location: {detectedAddress}
                            </p>
                            <p className="mt-1 text-xs text-green-900">
                                {[
                                    localityName,
                                    selectedDistrict?.name ?? null,
                                    selectedState?.name ?? null,
                                    pinCode ? `PIN ${pinCode}` : null,
                                ]
                                    .filter(Boolean)
                                    .join(" • ")}
                            </p>
                            <p className="mt-1 font-mono text-[11px] text-green-800">
                                Coordinates: {confirmedLat.toFixed(6)},{" "}
                                {confirmedLng.toFixed(6)}
                            </p>
                        </div>
                    )}
            </div>

            {/* Administrative State/District fallback only when Google Place Details state/district name needs manual matching */}
            {selectedPlaceId &&
                (needsAdminFallback || !stateCode || !districtCode) && (
                    <div className="mt-4 grid grid-cols-1 gap-4 border-t border-gray-100 pt-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="location-state"
                                className="mb-1.5 block text-xs font-semibold text-gray-700"
                            >
                                Confirm State / Union Territory *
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
                                Confirm District *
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
                )}

            {error && (
                <p
                    role="alert"
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                >
                    {error}
                </p>
            )}
        </section>
    );
}
