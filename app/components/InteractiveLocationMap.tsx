"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import type { GeocodeResult } from "../lib/geocoding";

export type MapConfirmedLocation = {
    latitude: number;
    longitude: number;
    locationAccuracy: number | null;
    locationSource: "GPS" | "SEARCH" | "MANUAL_PIN";
    detectedAddress: string | null;
    areaName: string | null;
    pinCode: string | null;
    postOfficeName: string | null;
    landmark: string | null;
};

type InteractiveLocationMapProps = {
    initialLat?: number | null;
    initialLng?: number | null;
    contextHint?: string;
    onConfirmLocation: (loc: MapConfirmedLocation) => void;
};

const INDIA_CENTER: [number, number] = [21.1458, 79.0882]; // Central India (Nagpur)

function createPinIcon() {
    return L.divIcon({
        className: "awaaz-map-pin",
        html: `<div style="width:24px;height:24px;border-radius:50% 50% 50% 0;background:#166534;border:3px solid #ffffff;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 24],
    });
}

export default function InteractiveLocationMap({
    initialLat,
    initialLng,
    contextHint,
    onConfirmLocation,
}: InteractiveLocationMapProps) {
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const markerRef = useRef<L.Marker | null>(null);
    const osmLayerRef = useRef<L.TileLayer | null>(null);
    const satLayerRef = useRef<L.TileLayer | null>(null);

    const [layerMode, setLayerMode] = useState<"standard" | "satellite">(
        "standard"
    );
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
    const [searching, setSearching] = useState(false);

    const [lat, setLat] = useState<number | null>(initialLat ?? null);
    const [lng, setLng] = useState<number | null>(initialLng ?? null);
    const [accuracy, setAccuracy] = useState<number | null>(null);
    const [source, setSource] = useState<"GPS" | "SEARCH" | "MANUAL_PIN">(
        "MANUAL_PIN"
    );

    const [detectedAddress, setDetectedAddress] = useState<string | null>(null);
    const [areaName, setAreaName] = useState<string | null>(null);
    const [pinCode, setPinCode] = useState<string | null>(null);
    const [postOfficeName, setPostOfficeName] = useState<string | null>(null);
    const [landmark, setLandmark] = useState<string | null>(null);

    const [reversing, setReversing] = useState(false);
    const [gpsBusy, setGpsBusy] = useState(false);
    const [confirmed, setConfirmed] = useState(false);
    const [error, setError] = useState("");

    async function runReverseGeocode(nextLat: number, nextLng: number) {
        setReversing(true);
        try {
            const res = await fetch(
                `/api/locations/reverse-geocode?lat=${encodeURIComponent(
                    String(nextLat)
                )}&lng=${encodeURIComponent(String(nextLng))}`
            );
            const json = await res.json();
            if (res.ok && json.success && json.data) {
                setDetectedAddress(json.data.detectedAddress ?? null);
                setAreaName(json.data.areaName ?? null);
                setPinCode(json.data.pinCode ?? null);
                setPostOfficeName(json.data.postOfficeName ?? null);
                setLandmark(json.data.landmark ?? null);
            }
        } catch {
            // Non-blocking: exact user coordinates are always preserved
        } finally {
            setReversing(false);
        }
    }

    function placeOrMoveMarker(
        nextLat: number,
        nextLng: number,
        zoomLevel?: number
    ) {
        const map = mapRef.current;
        if (!map) return;

        if (!markerRef.current) {
            const marker = L.marker([nextLat, nextLng], {
                draggable: true,
                icon: createPinIcon(),
            }).addTo(map);

            marker.on("dragend", () => {
                const pos = marker.getLatLng();
                setLat(pos.lat);
                setLng(pos.lng);
                setAccuracy(null);
                setSource("MANUAL_PIN");
                setConfirmed(false);
                void runReverseGeocode(pos.lat, pos.lng);
            });

            markerRef.current = marker;
        } else {
            markerRef.current.setLatLng([nextLat, nextLng]);
        }

        if (zoomLevel) {
            map.setView([nextLat, nextLng], zoomLevel);
        } else {
            map.panTo([nextLat, nextLng]);
        }
    }

    // Initialize Leaflet map once
    useEffect(() => {
        if (!mapContainerRef.current || mapRef.current) return;

        const startCenter: [number, number] =
            initialLat && initialLng ? [initialLat, initialLng] : INDIA_CENTER;
        const startZoom = initialLat && initialLng ? 15 : 5;

        const map = L.map(mapContainerRef.current, {
            center: startCenter,
            zoom: startZoom,
        });

        const osmLayer = L.tileLayer(
            "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                attribution: "&copy; OpenStreetMap contributors",
                maxZoom: 19,
            }
        );

        const satLayer = L.tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            {
                attribution: "Tiles &copy; Esri",
                maxZoom: 19,
            }
        );

        osmLayer.addTo(map);
        osmLayerRef.current = osmLayer;
        satLayerRef.current = satLayer;
        mapRef.current = map;

        if (initialLat && initialLng) {
            placeOrMoveMarker(initialLat, initialLng, 15);
        }

        map.on("click", (e: L.LeafletMouseEvent) => {
            const clickedLat = e.latlng.lat;
            const clickedLng = e.latlng.lng;
            setLat(clickedLat);
            setLng(clickedLng);
            setAccuracy(null);
            setSource("MANUAL_PIN");
            setConfirmed(false);
            setError("");
            placeOrMoveMarker(clickedLat, clickedLng);
            void runReverseGeocode(clickedLat, clickedLng);
        });

        return () => {
            map.remove();
            mapRef.current = null;
            markerRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Switch base map layer
    useEffect(() => {
        const map = mapRef.current;
        const osm = osmLayerRef.current;
        const sat = satLayerRef.current;
        if (!map || !osm || !sat) return;

        if (layerMode === "satellite") {
            if (map.hasLayer(osm)) map.removeLayer(osm);
            if (!map.hasLayer(sat)) sat.addTo(map);
        } else {
            if (map.hasLayer(sat)) map.removeLayer(sat);
            if (!map.hasLayer(osm)) osm.addTo(map);
        }
    }, [layerMode]);

    async function handleSearch() {
        const raw = searchQuery.trim();
        if (raw.length < 3) {
            setError("Enter at least 3 characters to search on the map.");
            return;
        }
        setError("");
        setSearching(true);
        try {
            const fullQuery = contextHint ? `${raw}, ${contextHint}` : raw;
            const res = await fetch(
                `/api/locations/geocode?q=${encodeURIComponent(fullQuery)}`
            );
            const json = await res.json();
            if (!res.ok || !json.success) {
                setError(json.message ?? "Unable to search address.");
                return;
            }
            setSearchResults(json.data ?? []);
        } catch {
            setError("Network error while searching address.");
        } finally {
            setSearching(false);
        }
    }

    function handleSelectSearchResult(item: GeocodeResult) {
        setLat(item.latitude);
        setLng(item.longitude);
        setAccuracy(null);
        setSource("SEARCH");
        setDetectedAddress(item.displayName);
        setAreaName(item.areaName);
        setPinCode(item.pinCode);
        setConfirmed(false);
        setSearchResults([]);
        placeOrMoveMarker(item.latitude, item.longitude, 16);
    }

    function handleUseGps() {
        if (!navigator.geolocation) {
            setError("Browser GPS geolocation is not supported.");
            return;
        }
        setError("");
        setGpsBusy(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const nextLat = pos.coords.latitude;
                const nextLng = pos.coords.longitude;
                const nextAcc = Math.round(pos.coords.accuracy);
                setLat(nextLat);
                setLng(nextLng);
                setAccuracy(nextAcc);
                setSource("GPS");
                setConfirmed(false);
                setGpsBusy(false);
                placeOrMoveMarker(nextLat, nextLng, 16);
                void runReverseGeocode(nextLat, nextLng);
            },
            () => {
                setError(
                    "Location permission denied or unavailable. Click on the map to drop a pin instead."
                );
                setGpsBusy(false);
            },
            { enableHighAccuracy: true, timeout: 10_000 }
        );
    }

    function handleConfirm() {
        if (lat === null || lng === null) {
            setError("Click on the map, search an address, or use GPS first.");
            return;
        }
        setError("");
        setConfirmed(true);
        onConfirmLocation({
            latitude: lat,
            longitude: lng,
            locationAccuracy: accuracy,
            locationSource: source,
            detectedAddress,
            areaName,
            pinCode,
            postOfficeName,
            landmark,
        });
    }

    return (
        <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <p className="text-sm font-semibold text-gray-900">
                        Exact Map Location (OpenStreetMap)
                    </p>
                    <p className="text-xs text-gray-500">
                        Search an address, use GPS, or click &amp; drag the pin.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() =>
                            setLayerMode((m) =>
                                m === "standard" ? "satellite" : "standard"
                            )
                        }
                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                    >
                        {layerMode === "standard"
                            ? "Satellite View"
                            : "Standard Map"}
                    </button>

                    <button
                        type="button"
                        disabled={gpsBusy}
                        onClick={handleUseGps}
                        className="rounded-lg border border-green-700 bg-white px-3 py-1.5 text-xs font-semibold text-green-800 hover:bg-green-50 disabled:opacity-60"
                    >
                        {gpsBusy ? "Locating..." : "Use My GPS"}
                    </button>
                </div>
            </div>

            {/* Map Search */}
            <div className="flex gap-2">
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            void handleSearch();
                        }
                    }}
                    placeholder="Search street, landmark, or area on map..."
                    className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs"
                />
                <button
                    type="button"
                    disabled={searching}
                    onClick={handleSearch}
                    className="rounded-lg bg-green-800 px-3 py-2 text-xs font-semibold text-white hover:bg-green-900 disabled:opacity-60"
                >
                    {searching ? "Searching..." : "Find on Map"}
                </button>
            </div>

            {searchResults.length > 0 && (
                <ul className="max-h-40 divide-y divide-gray-200 overflow-y-auto rounded-lg border border-gray-200 bg-white text-xs">
                    {searchResults.map((item, idx) => (
                        <li key={`${item.latitude}-${item.longitude}-${idx}`}>
                            <button
                                type="button"
                                onClick={() => handleSelectSearchResult(item)}
                                className="w-full px-3 py-2 text-left hover:bg-green-50"
                            >
                                <p className="font-medium text-gray-900">
                                    {item.displayName}
                                </p>
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {/* Map Canvas */}
            <div
                ref={mapContainerRef}
                className="h-64 w-full overflow-hidden rounded-lg border border-gray-300 z-0"
            />

            {error && (
                <p role="alert" className="text-xs font-medium text-red-700">
                    {error}
                </p>
            )}

            {lat !== null && lng !== null && (
                <div className="rounded-lg border border-gray-200 bg-white p-3 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-gray-700">
                            {lat.toFixed(6)}, {lng.toFixed(6)}
                            {accuracy !== null ? ` (±${accuracy}m)` : ""}
                        </span>
                        <span className="rounded bg-gray-100 px-2 py-0.5 font-medium text-gray-700">
                            Method: {source}
                        </span>
                    </div>

                    {reversing && (
                        <p className="text-gray-500">
                            Detecting address details...
                        </p>
                    )}

                    {detectedAddress && (
                        <p className="text-gray-600">
                            Detected: {detectedAddress}
                        </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-gray-500">
                            Coordinates are never silently altered.
                        </span>
                        <button
                            type="button"
                            onClick={handleConfirm}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                confirmed
                                    ? "bg-green-100 text-green-800 border border-green-300"
                                    : "bg-green-800 text-white hover:bg-green-900"
                            }`}
                        >
                            {confirmed
                                ? "Location Confirmed"
                                : "Confirm Selected Location"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
