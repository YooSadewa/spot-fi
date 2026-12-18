const DEFAULT_GEOCODER_TIMEOUT_MS = 3000;
const MAX_CITY_LENGTH = 100;
const MAX_SEARCH_QUERY_LENGTH = 120;
const MIN_SEARCH_QUERY_LENGTH = 3;
const VIEWBOX_DELTA_DEG = 0.25;
const NEARBY_RADIUS_METERS = 25_000;

interface NominatimAddress {
  road?: string;
  house_number?: string;
  neighbourhood?: string;
  suburb?: string;
  village?: string;
  city_district?: string;
  city?: string;
  town?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
  country_code?: string;
}

interface NominatimReverseResponse {
  address?: NominatimAddress;
}

interface NominatimSearchItem {
  place_id?: number | string;
  osm_type?: string;
  osm_id?: number | string;
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: NominatimAddress;
}

export interface GeocoderOptions {
  baseUrl?: string;
  userAgent?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface GeocodeSuggestion {
  id: string;
  name: string;
  displayName: string;
  shortAddress: string | null;
  lat: number;
  lng: number;
  distanceMeters: number | null;
  isNearby: boolean;
}

function resolveGeocoderConfig(options?: GeocoderOptions) {
  const baseUrl = (options?.baseUrl ?? process.env.GEOCODER_BASE_URL ?? "").trim();
  const userAgent =
    (options?.userAgent ?? process.env.GEOCODER_USER_AGENT ?? "").trim() || "Spot-Fi/1.0";
  const timeoutMs = options?.timeoutMs ?? DEFAULT_GEOCODER_TIMEOUT_MS;
  const fetchImpl = options?.fetchImpl ?? fetch;

  return { baseUrl, userAgent, timeoutMs, fetchImpl };
}

async function fetchNominatimJson(
  endpoint: URL,
  {
    userAgent,
    timeoutMs,
    fetchImpl,
  }: { userAgent: string; timeoutMs: number; fetchImpl: typeof fetch },
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint.toString(), {
      method: "GET",
      headers: {
        "User-Agent": userAgent,
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractCityName(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const address = (payload as NominatimReverseResponse).address;
  if (!address || typeof address !== "object") {
    return null;
  }

  const candidate =
    address.city ||
    address.town ||
    address.municipality ||
    address.county ||
    address.state_district ||
    address.state;

  if (typeof candidate !== "string") {
    return null;
  }

  const trimmed = candidate.trim();
  if (!trimmed) {
    return null;
  }

  return trimmed.slice(0, MAX_CITY_LENGTH);
}

function formatShortAddress(
  address: NominatimAddress | undefined,
  fallbackDisplay: string,
): string | null {
  if (address && typeof address === "object") {
    const street = [address.road, address.house_number].filter(Boolean).join(" ").trim();
    const area =
      address.suburb || address.neighbourhood || address.village || address.city_district;
    const city =
      address.city || address.town || address.municipality || address.county || address.state;

    const parts: string[] = [];
    for (const value of [street, area, city]) {
      const trimmed = typeof value === "string" ? value.trim() : "";
      if (trimmed && !parts.includes(trimmed)) {
        parts.push(trimmed);
      }
    }

    if (parts.length > 0) {
      return parts.join(", ");
    }
  }

  const displayParts = fallbackDisplay
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (displayParts.length > 1) {
    return displayParts.slice(1, 4).join(", ");
  }

  return null;
}

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6_371_000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

function buildViewboxParam(center: { lat: number; lng: number }): string {
  const minLng = Math.max(-180, center.lng - VIEWBOX_DELTA_DEG);
  const maxLng = Math.min(180, center.lng + VIEWBOX_DELTA_DEG);
  const minLat = Math.max(-85, center.lat - VIEWBOX_DELTA_DEG);
  const maxLat = Math.min(85, center.lat + VIEWBOX_DELTA_DEG);
  return `${minLng.toFixed(4)},${maxLat.toFixed(4)},${maxLng.toFixed(4)},${minLat.toFixed(4)}`;
}

function parseSearchSuggestions(
  payload: unknown,
  center?: { lat: number; lng: number } | null,
  forcedNearby = false,
  expectedCountryCode?: string | null,
): GeocodeSuggestion[] {
  if (!Array.isArray(payload)) {
    return [];
  }

  const seen = new Set<string>();
  const results: GeocodeSuggestion[] = [];
  const normalizedCountry = expectedCountryCode?.trim().toLowerCase() || null;

  for (const raw of payload) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as NominatimSearchItem;

    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const displayName = typeof item.display_name === "string" ? item.display_name.trim() : "";
    const rawName = typeof item.name === "string" ? item.name.trim() : "";
    const fallbackName = displayName.split(",")[0]?.trim() ?? "";
    const name = rawName || fallbackName;
    if (!name) continue;

    const dedupeKey = `${name.toLowerCase()}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const itemCountry =
      typeof item.address?.country_code === "string"
        ? item.address.country_code.trim().toLowerCase()
        : null;
    const sameCountry = !normalizedCountry || !itemCountry || itemCountry === normalizedCountry;

    const distanceMeters = center ? haversineMeters(center, { lat, lng }) : null;
    const isNearby =
      sameCountry &&
      (forcedNearby || (distanceMeters !== null ? distanceMeters <= NEARBY_RADIUS_METERS : false));

    const id =
      item.place_id !== undefined
        ? String(item.place_id)
        : `${item.osm_type ?? "osm"}-${item.osm_id ?? dedupeKey}`;

    results.push({
      id,
      name,
      displayName: displayName || name,
      shortAddress: formatShortAddress(item.address, displayName),
      lat,
      lng,
      distanceMeters,
      isNearby,
    });
  }

  return results;
}

/**
 * Resolves a human-readable city/regency name from `[lat, lng]` using Nominatim.
 * Always non-fatal: times out after 3 seconds and returns `null` on any error.
 */
export async function reverseGeocodeCity(
  lat: number,
  lng: number,
  options?: GeocoderOptions,
): Promise<string | null> {
  const { baseUrl, userAgent, timeoutMs, fetchImpl } = resolveGeocoderConfig(options);
  if (!baseUrl) {
    return null;
  }

  const endpoint = new URL("/reverse", baseUrl);
  endpoint.searchParams.set("format", "jsonv2");
  endpoint.searchParams.set("lat", String(lat));
  endpoint.searchParams.set("lon", String(lng));
  endpoint.searchParams.set("accept-language", "id");

  const data = await fetchNominatimJson(endpoint, { userAgent, timeoutMs, fetchImpl });
  return extractCityName(data);
}

/**
 * Searches matching places for a user-entered query via Nominatim `/search`.
 * When `center` is supplied, tries a bounded local viewbox first so nearby venues
 * are prioritized; falls back to an unbounded search when no local match exists.
 */
export async function searchGeocodePlaces(
  query: string,
  center?: { lat: number; lng: number } | null,
  options?: GeocoderOptions & { limit?: number; countryCode?: string | null },
): Promise<GeocodeSuggestion[]> {
  const trimmed = query.trim().slice(0, MAX_SEARCH_QUERY_LENGTH);
  if (trimmed.length < MIN_SEARCH_QUERY_LENGTH) {
    return [];
  }

  const { baseUrl, userAgent, timeoutMs, fetchImpl } = resolveGeocoderConfig(options);
  if (!baseUrl) {
    return [];
  }

  const limit = Math.min(Math.max(options?.limit ?? 5, 1), 10);
  const fetchLimit = Math.max(limit, 8);
  const hasCenter =
    Boolean(center) &&
    Number.isFinite(center?.lat) &&
    Number.isFinite(center?.lng) &&
    Math.abs(center!.lat) <= 90 &&
    Math.abs(center!.lng) <= 180;
  const countryCode = options?.countryCode?.trim().toLowerCase() || null;

  const buildSearchUrl = (bounded: boolean, scopedCountryCode: string | null): URL => {
    const endpoint = new URL("/search", baseUrl);
    endpoint.searchParams.set("format", "jsonv2");
    endpoint.searchParams.set("q", trimmed);
    endpoint.searchParams.set("limit", String(bounded ? fetchLimit : limit));
    endpoint.searchParams.set("addressdetails", "1");
    endpoint.searchParams.set("accept-language", "id");

    if (scopedCountryCode) {
      endpoint.searchParams.set("countrycodes", scopedCountryCode);
    }

    if (hasCenter && center) {
      endpoint.searchParams.set("viewbox", buildViewboxParam(center));
      if (bounded) {
        endpoint.searchParams.set("bounded", "1");
      }
    }

    return endpoint;
  };

  if (hasCenter && center) {
    const boundedData = await fetchNominatimJson(buildSearchUrl(true, countryCode), {
      userAgent,
      timeoutMs,
      fetchImpl,
    });
    const boundedResults = parseSearchSuggestions(boundedData, center, true, countryCode);
    if (boundedResults.length > 0) {
      boundedResults.sort(
        (a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity),
      );
      return boundedResults.slice(0, limit);
    }
  }

  if (countryCode) {
    const nationalData = await fetchNominatimJson(buildSearchUrl(false, countryCode), {
      userAgent,
      timeoutMs,
      fetchImpl,
    });
    const nationalResults = parseSearchSuggestions(
      nationalData,
      hasCenter ? center : null,
      false,
      countryCode,
    );
    if (nationalResults.length > 0) {
      return nationalResults.slice(0, limit);
    }
  }

  const globalData = await fetchNominatimJson(buildSearchUrl(false, null), {
    userAgent,
    timeoutMs,
    fetchImpl,
  });
  return parseSearchSuggestions(globalData, hasCenter ? center : null, false, countryCode).slice(
    0,
    limit,
  );
}
