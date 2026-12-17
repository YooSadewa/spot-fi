const DEFAULT_GEOCODER_TIMEOUT_MS = 3000;
const MAX_CITY_LENGTH = 100;

interface NominatimAddress {
  city?: string;
  town?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
}

interface NominatimResponse {
  address?: NominatimAddress;
}

function extractCityName(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const address = (payload as NominatimResponse).address;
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

/**
 * Resolves a human-readable city/regency name from `[lat, lng]` using Nominatim.
 * Always non-fatal: times out after 3 seconds and returns `null` on any error.
 */
export async function reverseGeocodeCity(
  lat: number,
  lng: number,
  options?: {
    baseUrl?: string;
    userAgent?: string;
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
  },
): Promise<string | null> {
  const baseUrl = (options?.baseUrl ?? process.env.GEOCODER_BASE_URL ?? "").trim();
  if (!baseUrl) {
    return null;
  }

  const userAgent =
    (options?.userAgent ?? process.env.GEOCODER_USER_AGENT ?? "").trim() || "Spot-Fi/1.0";
  const timeoutMs = options?.timeoutMs ?? DEFAULT_GEOCODER_TIMEOUT_MS;
  const fetchImpl = options?.fetchImpl ?? fetch;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = new URL("/reverse", baseUrl);
    endpoint.searchParams.set("format", "jsonv2");
    endpoint.searchParams.set("lat", String(lat));
    endpoint.searchParams.set("lon", String(lng));
    endpoint.searchParams.set("accept-language", "id");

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

    const data: unknown = await response.json();
    return extractCityName(data);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
