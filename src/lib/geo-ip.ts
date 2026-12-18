import { getDefaultMapView } from "@/lib/constants";

export interface HeaderReader {
  get(name: string): string | null;
}

/**
 * Extracts city-level coordinates injected by Vercel's edge network when available.
 * Returns `null` locally or on non-Vercel hosts so callers fall back to `getDefaultMapView()`.
 */
export function parseVercelIpCoords(
  headersList: HeaderReader,
): { lat: number; lng: number } | null {
  const rawLat = headersList.get("x-vercel-ip-latitude")?.trim() ?? "";
  const rawLng = headersList.get("x-vercel-ip-longitude")?.trim() ?? "";

  if (!rawLat || !rawLng) {
    return null;
  }

  const lat = Number(rawLat);
  const lng = Number(rawLng);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    (lat === 0 && lng === 0)
  ) {
    return null;
  }

  return { lat, lng };
}

export function parseVercelIpCountry(headersList: HeaderReader): string | null {
  const raw = headersList.get("x-vercel-ip-country")?.trim().toLowerCase() ?? "";
  if (!/^[a-z]{2}$/.test(raw)) {
    return null;
  }
  return raw;
}

export function resolveServerMapView(headersList: HeaderReader): {
  lng: number;
  lat: number;
  zoom: number;
} {
  const fallback = getDefaultMapView();
  const ipCoords = parseVercelIpCoords(headersList);
  if (!ipCoords) {
    return fallback;
  }

  return {
    lng: ipCoords.lng,
    lat: ipCoords.lat,
    zoom: fallback.zoom,
  };
}
