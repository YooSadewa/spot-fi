const DEFAULT_TIMEOUT_MS = 5000;
const MAX_REDIRECT_HOPS = 5;
const MAX_HTML_INSPECT_BYTES = 262_144;

const RAW_COORDS_REGEX = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;
const PIN_MARKER_PRIORITY_REGEX = /!8m2!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/;
const PIN_MARKER_REGEX = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g;
const VIEWPORT_AT_REGEX = /\/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/;
const SEARCH_PATH_COORDS_REGEX = /\/maps\/search\/(-?\d+(?:\.\d+)?),\+?(-?\d+(?:\.\d+)?)/;
const STATICMAP_CENTER_REGEX =
  /maps\/api\/staticmap\?[^"']*center=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i;
const PLACE_NAME_PATH_REGEX = /\/maps\/place\/([^/]+)\//;

export interface ParsedGoogleMapsLocation {
  lat: number;
  lng: number;
  name: string | null;
}

export type GoogleMapsResolveResult =
  | { ok: true; data: ParsedGoogleMapsLocation }
  | {
      ok: false;
      code: "INVALID_INPUT" | "UNSUPPORTED_URL" | "NO_COORDINATES" | "FETCH_FAILED";
    };

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

function toValidCoords(
  rawLat: string | undefined,
  rawLng: string | undefined,
): {
  lat: number;
  lng: number;
} | null {
  if (!rawLat || !rawLng) return null;
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  return isValidLatLng(lat, lng) ? { lat, lng } : null;
}

function extractPlaceNameFromUrl(url: URL): string | null {
  const match = PLACE_NAME_PATH_REGEX.exec(url.pathname);
  if (!match?.[1]) return null;

  try {
    const decoded = decodeURIComponent(match[1].replace(/\+/g, " ")).trim();
    if (!decoded || RAW_COORDS_REGEX.test(decoded)) {
      return null;
    }
    return decoded.slice(0, 120);
  } catch {
    return null;
  }
}

export function isAllowedGoogleMapsUrl(candidate: URL): boolean {
  if (candidate.protocol !== "https:" && candidate.protocol !== "http:") {
    return false;
  }

  const host = candidate.hostname.toLowerCase();
  const path = candidate.pathname;

  if (host === "maps.app.goo.gl") {
    return true;
  }
  if (host === "goo.gl") {
    return path.startsWith("/maps");
  }
  if (host === "g.co") {
    return path.startsWith("/kgs") || path.startsWith("/maps");
  }
  if (/^(?:www\.|maps\.)?google\.(?:com|co\.id)$/.test(host)) {
    return path.startsWith("/maps");
  }

  return false;
}

/**
 * Extracts `{ lat, lng, name }` directly from raw coordinates (`"1.13, 104.04"`)
 * or a full Google Maps URL without making any network requests.
 */
export function parseGoogleMapsInput(rawInput: string): ParsedGoogleMapsLocation | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const rawMatch = RAW_COORDS_REGEX.exec(trimmed);
  if (rawMatch) {
    const coords = toValidCoords(rawMatch[1], rawMatch[2]);
    return coords ? { ...coords, name: null } : null;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return null;
  }

  if (!isAllowedGoogleMapsUrl(parsedUrl)) {
    return null;
  }

  const fullHref = parsedUrl.toString();
  const placeName = extractPlaceNameFromUrl(parsedUrl);

  const priorityPin = PIN_MARKER_PRIORITY_REGEX.exec(fullHref);
  if (priorityPin) {
    const coords = toValidCoords(priorityPin[1], priorityPin[2]);
    if (coords) return { ...coords, name: placeName };
  }

  let lastPinMatch: RegExpExecArray | null = null;
  PIN_MARKER_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PIN_MARKER_REGEX.exec(fullHref)) !== null) {
    lastPinMatch = match;
  }
  if (lastPinMatch) {
    const coords = toValidCoords(lastPinMatch[1], lastPinMatch[2]);
    if (coords) return { ...coords, name: placeName };
  }

  for (const key of ["q", "ll", "query", "center", "destination", "sll"]) {
    const val = parsedUrl.searchParams.get(key);
    if (!val) continue;
    const cleaned = val.replace(/^loc:/i, "").trim();
    const paramMatch = RAW_COORDS_REGEX.exec(cleaned);
    if (paramMatch) {
      const coords = toValidCoords(paramMatch[1], paramMatch[2]);
      if (coords) return { ...coords, name: placeName };
    }
  }

  const searchPathMatch = SEARCH_PATH_COORDS_REGEX.exec(parsedUrl.pathname);
  if (searchPathMatch) {
    const coords = toValidCoords(searchPathMatch[1], searchPathMatch[2]);
    if (coords) return { ...coords, name: placeName };
  }

  const atMatch = VIEWPORT_AT_REGEX.exec(fullHref);
  if (atMatch) {
    const coords = toValidCoords(atMatch[1], atMatch[2]);
    if (coords) return { ...coords, name: placeName };
  }

  return null;
}

function extractCoordinatesFromGoogleMapsHtml(html: string): { lat: number; lng: number } | null {
  const staticMapMatch = STATICMAP_CENTER_REGEX.exec(html);
  if (staticMapMatch) {
    const coords = toValidCoords(staticMapMatch[1], staticMapMatch[2]);
    if (coords) return coords;
  }

  const pinMatch = PIN_MARKER_PRIORITY_REGEX.exec(html);
  if (pinMatch) {
    const coords = toValidCoords(pinMatch[1], pinMatch[2]);
    if (coords) return coords;
  }

  return null;
}

/**
 * Resolves raw coordinates, full Google Maps URLs, or Google Maps shortlinks
 * (`maps.app.goo.gl`, `goo.gl/maps`, `g.co/kgs`) into `{ lat, lng, name }`
 * while strictly restricting all redirect hops to allowlisted Google domains.
 */
export async function resolveGoogleMapsLink(
  rawInput: string,
  options?: {
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
  },
): Promise<GoogleMapsResolveResult> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, code: "INVALID_INPUT" };
  }

  const directParsed = parseGoogleMapsInput(trimmed);
  if (directParsed) {
    return { ok: true, data: directParsed };
  }

  let currentUrl: URL;
  try {
    currentUrl = new URL(trimmed);
  } catch {
    return { ok: false, code: "INVALID_INPUT" };
  }

  if (!isAllowedGoogleMapsUrl(currentUrl)) {
    return { ok: false, code: "UNSUPPORTED_URL" };
  }

  const fetchImpl = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      response = await fetchImpl(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; Spot-Fi/1.0)",
          "Accept-Language": "id,en;q=0.9",
        },
        signal: controller.signal,
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) {
          return { ok: false, code: "NO_COORDINATES" };
        }

        let nextUrl: URL;
        try {
          nextUrl = new URL(location, currentUrl);
        } catch {
          return { ok: false, code: "UNSUPPORTED_URL" };
        }

        if (!isAllowedGoogleMapsUrl(nextUrl)) {
          return { ok: false, code: "UNSUPPORTED_URL" };
        }

        const parsedRedirect = parseGoogleMapsInput(nextUrl.toString());
        if (parsedRedirect) {
          return { ok: true, data: parsedRedirect };
        }

        currentUrl = nextUrl;
        continue;
      }

      break;
    }

    if (!response || !response.ok) {
      return { ok: false, code: "FETCH_FAILED" };
    }

    const html = (await response.text()).slice(0, MAX_HTML_INSPECT_BYTES);
    const htmlCoords = extractCoordinatesFromGoogleMapsHtml(html);
    if (htmlCoords) {
      return {
        ok: true,
        data: {
          ...htmlCoords,
          name: extractPlaceNameFromUrl(currentUrl),
        },
      };
    }

    return { ok: false, code: "NO_COORDINATES" };
  } catch {
    return { ok: false, code: "FETCH_FAILED" };
  } finally {
    clearTimeout(timer);
  }
}
