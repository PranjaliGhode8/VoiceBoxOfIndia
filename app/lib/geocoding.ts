export type GeocodeResult = {
    displayName: string;
    latitude: number;
    longitude: number;
    areaName: string | null;
    pinCode: string | null;
    district: string | null;
    state: string | null;
};

export type ReverseGeocodeResult = {
    detectedAddress: string | null;
    areaName: string | null;
    pinCode: string | null;
    postOfficeName: string | null;
    landmark: string | null;
    district: string | null;
    state: string | null;
};

type CacheEntry<T> = {
    value: T;
    expiresAt: number;
};

const CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutes
const geocodeCache = new Map<string, CacheEntry<GeocodeResult[]>>();
const reverseCache = new Map<string, CacheEntry<ReverseGeocodeResult>>();

function getBaseUrl(): string {
    return (
        process.env.GEOCODER_BASE_URL?.trim() ||
        "https://nominatim.openstreetmap.org"
    ).replace(/\/+$/, "");
}

function getHeaders(): Record<string, string> {
    return {
        "User-Agent": "AwaazIndia/1.0 (civic-feedback-platform)",
        Accept: "application/json",
    };
}

function extractReliablePin(postcode: unknown): string | null {
    if (typeof postcode !== "string") return null;
    const cleaned = postcode.replace(/\s+/g, "");
    return /^\d{6}$/.test(cleaned) ? cleaned : null;
}

function extractAreaName(address: Record<string, unknown> | undefined): string | null {
    if (!address) return null;
    const candidates = [
        address.neighbourhood,
        address.suburb,
        address.quarter,
        address.residential,
        address.village,
        address.hamlet,
        address.town,
        address.city_district,
    ];
    for (const item of candidates) {
        if (typeof item === "string" && item.trim().length > 0) {
            return item.trim().slice(0, 150);
        }
    }
    return null;
}

export async function geocodeAddress(query: string): Promise<GeocodeResult[]> {
    const cacheKey = query.trim().toLowerCase();
    const now = Date.now();
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
        return cached.value;
    }

    const params = new URLSearchParams({
        q: query.trim(),
        format: "jsonv2",
        addressdetails: "1",
        countrycodes: "in",
        limit: "5",
    });

    const response = await fetch(`${getBaseUrl()}/search?${params.toString()}`, {
        headers: getHeaders(),
        signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
        throw new Error(`Geocoder returned HTTP ${response.status}`);
    }

    const raw = (await response.json()) as Array<{
        display_name?: string;
        lat?: string;
        lon?: string;
        address?: Record<string, unknown>;
    }>;

    const results: GeocodeResult[] = [];
    for (const item of raw) {
        const lat = Number(item.lat);
        const lon = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

        results.push({
            displayName: (item.display_name ?? "").slice(0, 300),
            latitude: lat,
            longitude: lon,
            areaName: extractAreaName(item.address),
            pinCode: extractReliablePin(item.address?.postcode),
            district:
                typeof item.address?.state_district === "string"
                    ? item.address.state_district
                    : typeof item.address?.county === "string"
                      ? item.address.county
                      : null,
            state:
                typeof item.address?.state === "string"
                    ? item.address.state
                    : null,
        });
    }

    if (geocodeCache.size > 500) geocodeCache.clear();
    geocodeCache.set(cacheKey, {
        value: results,
        expiresAt: now + CACHE_TTL_MS,
    });

    return results;
}

export async function reverseGeocodeCoords(
    latitude: number,
    longitude: number
): Promise<ReverseGeocodeResult> {
    const cacheKey = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    const now = Date.now();
    const cached = reverseCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
        return cached.value;
    }

    const params = new URLSearchParams({
        lat: String(latitude),
        lon: String(longitude),
        format: "jsonv2",
        addressdetails: "1",
    });

    const response = await fetch(
        `${getBaseUrl()}/reverse?${params.toString()}`,
        {
            headers: getHeaders(),
            signal: AbortSignal.timeout(8_000),
        }
    );

    if (!response.ok) {
        throw new Error(`Reverse geocoder returned HTTP ${response.status}`);
    }

    const raw = (await response.json()) as {
        display_name?: string;
        name?: string;
        address?: Record<string, unknown>;
    };

    const result: ReverseGeocodeResult = {
        detectedAddress: raw.display_name
            ? raw.display_name.slice(0, 400)
            : null,
        areaName: extractAreaName(raw.address),
        pinCode: extractReliablePin(raw.address?.postcode),
        postOfficeName:
            typeof raw.address?.suburb === "string"
                ? raw.address.suburb.slice(0, 150)
                : null,
        landmark:
            typeof raw.name === "string" && raw.name.trim().length > 0
                ? raw.name.trim().slice(0, 200)
                : null,
        district:
            typeof raw.address?.state_district === "string"
                ? raw.address.state_district
                : typeof raw.address?.county === "string"
                  ? raw.address.county
                  : null,
        state:
            typeof raw.address?.state === "string"
                ? raw.address.state
                : null,
    };

    if (reverseCache.size > 500) reverseCache.clear();
    reverseCache.set(cacheKey, {
        value: result,
        expiresAt: now + CACHE_TTL_MS,
    });

    return result;
}
