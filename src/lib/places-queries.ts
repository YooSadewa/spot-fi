import type { SupabaseClient } from "@supabase/supabase-js";
import { getFeedbackCooldownCutoff, getRecentConfirmationCutoff } from "@/lib/staleness";
import type { Database, Enums } from "@/types/database";

export type MapPlace = Database["public"]["Functions"]["places_in_bbox"]["Returns"][number];

export interface SearchPlaceResult {
  id: string;
  name: string;
  category: Enums<"place_category">;
  address: string | null;
  city: string | null;
  lng: number;
  lat: number;
  distance_m: number | null;
}

export interface PlaceDetail {
  id: string;
  name: string;
  category: Enums<"place_category">;
  address: string | null;
  city: string | null;
  lng: number | null;
  lat: number | null;
  opening_hours: string | null;
  outlet_level: Enums<"outlet_level">;
  wifi_quality: Enums<"wifi_quality">;
  wifi_speed_mbps: number | null;
  notes: string | null;
  status: Enums<"place_status">;
  rejection_reason: string | null;
  last_verified_at: string | null;
  created_at: string;
  updated_at: string;
  recentStillCorrectCount: number;
}

export interface SitemapPlaceEntry {
  id: string;
  updated_at: string;
}

export interface UserConfirmationRecord {
  vote: Enums<"confirm_vote">;
  review_status: Enums<"confirmation_review_status">;
  observed_outlet_level: Enums<"outlet_level"> | null;
  observed_wifi_quality: Enums<"wifi_quality"> | null;
  observed_wifi_speed_mbps: number | null;
  note: string | null;
  cycle_started_at: string;
  updated_at: string;
}

export interface UserOpenReportRecord {
  id: string;
  reason: Enums<"report_reason">;
  detail: string | null;
  created_at: string;
}

export interface UserLatestReportRecord {
  id: string;
  reason: Enums<"report_reason">;
  status: Enums<"report_status">;
  created_at: string;
}

export interface UserPlaceFeedback {
  confirmation: UserConfirmationRecord | null;
  openReport: UserOpenReportRecord | null;
  latestReport: UserLatestReportRecord | null;
}

export type SimilarPlaceCandidate =
  Database["public"]["Functions"]["find_similar_places"]["Returns"][number];

export interface BBox {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export interface PlacesFilter {
  onlyOutlet: boolean;
  onlyWifi: boolean;
}

export type MarkerKind = "both" | "outlet" | "wifi" | "none";

export interface PlaceFeatureProperties {
  id: string;
  name: string;
  category: Enums<"place_category">;
  outlet_level: Enums<"outlet_level">;
  wifi_quality: Enums<"wifi_quality">;
  last_verified_at: string | null;
  marker_kind: MarkerKind;
}

export interface PlacePointFeature {
  type: "Feature";
  geometry: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
  properties: PlaceFeatureProperties;
}

export interface PlaceFeatureCollection {
  type: "FeatureCollection";
  features: PlacePointFeature[];
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

/**
 * Decodes a PostGIS `geography(Point, 4326)` value returned by PostgREST
 * (EWKB hex string, GeoJSON Point, or WKT POINT string) into `{ lng, lat }`.
 */
export function parsePostgisPoint(location: unknown): { lng: number; lat: number } | null {
  if (!location) return null;

  if (typeof location === "object") {
    const candidate = location as { type?: unknown; coordinates?: unknown };
    if (
      candidate.type === "Point" &&
      Array.isArray(candidate.coordinates) &&
      candidate.coordinates.length >= 2 &&
      typeof candidate.coordinates[0] === "number" &&
      typeof candidate.coordinates[1] === "number"
    ) {
      return { lng: candidate.coordinates[0], lat: candidate.coordinates[1] };
    }
    return null;
  }

  if (typeof location !== "string") return null;

  const trimmed = location.trim();
  const wktMatch = /^(?:SRID=\d+;)?POINT\s*\(\s*([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s*\)$/i.exec(
    trimmed,
  );
  if (wktMatch) {
    const lng = Number(wktMatch[1]);
    const lat = Number(wktMatch[2]);
    if (Number.isFinite(lng) && Number.isFinite(lat)) {
      return { lng, lat };
    }
    return null;
  }

  // EWKB hex string: 1 byte endian + 4 bytes type (+ 4 bytes SRID if 0x20000000) + 16 bytes coords
  if (/^[0-9a-f]+$/i.test(trimmed) && trimmed.length >= 42 && trimmed.length % 2 === 0) {
    const bytes = new Uint8Array(trimmed.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Number.parseInt(trimmed.slice(i * 2, i * 2 + 2), 16);
    }

    const view = new DataView(bytes.buffer);
    const littleEndian = view.getUint8(0) === 1;
    const rawType = view.getUint32(1, littleEndian);
    const hasSrid = (rawType & 0x20000000) !== 0;
    const baseType = rawType & 0xff;
    const coordOffset = hasSrid ? 9 : 5;

    if (baseType === 1 && bytes.length >= coordOffset + 16) {
      const lng = view.getFloat64(coordOffset, littleEndian);
      const lat = view.getFloat64(coordOffset + 8, littleEndian);
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        return { lng, lat };
      }
    }
  }

  return null;
}

export function getMarkerKind(
  outletLevel: Enums<"outlet_level">,
  wifiQuality: Enums<"wifi_quality">,
): MarkerKind {
  const hasOutlet = outletLevel !== "none";
  const hasWifi = wifiQuality !== "none";

  if (hasOutlet && hasWifi) return "both";
  if (hasOutlet) return "outlet";
  if (hasWifi) return "wifi";
  return "none";
}

export function placesToGeoJson(places: MapPlace[]): PlaceFeatureCollection {
  return {
    type: "FeatureCollection",
    features: places.map((place) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [place.lng, place.lat],
      },
      properties: {
        id: place.id,
        name: place.name,
        category: place.category,
        outlet_level: place.outlet_level,
        wifi_quality: place.wifi_quality,
        last_verified_at: place.last_verified_at,
        marker_kind: getMarkerKind(place.outlet_level, place.wifi_quality),
      },
    })),
  };
}

/**
 * Fetches approved places within the given bounding box via the `places_in_bbox` RPC.
 */
export async function fetchPlacesInBbox(
  client: SupabaseClient<Database>,
  bbox: BBox,
  filter: PlacesFilter,
): Promise<MapPlace[]> {
  const { data, error } = await client.rpc("places_in_bbox", {
    min_lng: bbox.minLng,
    min_lat: bbox.minLat,
    max_lng: bbox.maxLng,
    max_lat: bbox.maxLat,
    only_outlet: filter.onlyOutlet,
    only_wifi: filter.onlyWifi,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

/**
 * Searches approved places by name via `search_places` RPC, ordered by distance when center is given.
 */
export async function searchPlaces(
  client: SupabaseClient<Database>,
  query: string,
  center?: { lng: number; lat: number } | null,
  limit = 10,
): Promise<SearchPlaceResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const { data, error } = await client.rpc("search_places", {
    p_query: trimmed,
    p_lng: center?.lng,
    p_lat: center?.lat,
    p_limit: limit,
  });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category,
    address: row.address ?? null,
    city: row.city ?? null,
    lng: row.lng,
    lat: row.lat,
    distance_m: typeof row.distance_m === "number" ? row.distance_m : null,
  }));
}

/**
 * Fetches full detail of a single place (respecting RLS) plus the count of
 * `still_correct` confirmations within the last 90 days.
 */
export async function fetchPlaceDetail(
  client: SupabaseClient<Database>,
  id: string,
  now?: Date,
): Promise<PlaceDetail | null> {
  if (!isValidUuid(id)) {
    return null;
  }

  const placeResult = await client
    .from("places")
    .select(
      "id, name, category, address, city, location, opening_hours, outlet_level, wifi_quality, wifi_speed_mbps, notes, status, rejection_reason, last_verified_at, created_at, updated_at",
    )
    .eq("id", id)
    .maybeSingle();

  if (placeResult.error) {
    throw new Error(placeResult.error.message);
  }

  if (!placeResult.data) {
    return null;
  }

  const cutoffIso = getRecentConfirmationCutoff(now ?? new Date()).toISOString();
  const confirmationsResult = await client
    .from("place_confirmations")
    .select("id", { count: "exact", head: true })
    .eq("place_id", id)
    .eq("vote", "still_correct")
    .gte("updated_at", cutoffIso);

  const coords = parsePostgisPoint(placeResult.data.location);

  return {
    id: placeResult.data.id,
    name: placeResult.data.name,
    category: placeResult.data.category,
    address: placeResult.data.address,
    city: placeResult.data.city,
    lng: coords?.lng ?? null,
    lat: coords?.lat ?? null,
    opening_hours: placeResult.data.opening_hours,
    outlet_level: placeResult.data.outlet_level,
    wifi_quality: placeResult.data.wifi_quality,
    wifi_speed_mbps: placeResult.data.wifi_speed_mbps,
    notes: placeResult.data.notes,
    status: placeResult.data.status,
    rejection_reason: placeResult.data.rejection_reason,
    last_verified_at: placeResult.data.last_verified_at,
    created_at: placeResult.data.created_at,
    updated_at: placeResult.data.updated_at,
    recentStillCorrectCount: confirmationsResult.error ? 0 : (confirmationsResult.count ?? 0),
  };
}

/**
 * Fetches approved place IDs and `updated_at` timestamps for `sitemap.ts`.
 */
export async function fetchApprovedPlacesForSitemap(
  client: SupabaseClient<Database>,
): Promise<SitemapPlaceEntry[]> {
  const { data, error } = await client
    .from("places")
    .select("id, updated_at")
    .eq("status", "approved")
    .order("updated_at", { ascending: false })
    .limit(5000);

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

/**
 * Checks for nearby places with similar names (`find_similar_places` RPC) before submitting.
 */
export async function findSimilarPlaces(
  client: SupabaseClient<Database>,
  params: {
    name: string;
    lng: number;
    lat: number;
    radiusMeters?: number;
  },
): Promise<SimilarPlaceCandidate[]> {
  const trimmedName = params.name.trim();
  if (trimmedName.length < 2) {
    return [];
  }

  const { data, error } = await client.rpc("find_similar_places", {
    p_name: trimmedName,
    p_lng: params.lng,
    p_lat: params.lat,
    p_radius_m: params.radiusMeters ?? 150,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

/**
 * Fetches the authenticated user's existing confirmation vote, any open report, and their latest report for a place.
 */
export async function fetchUserPlaceFeedback(
  client: SupabaseClient<Database>,
  placeId: string,
  userId: string | null,
): Promise<UserPlaceFeedback> {
  if (!userId || !isValidUuid(placeId)) {
    return { confirmation: null, openReport: null, latestReport: null };
  }

  const [confirmationResult, reportResult, latestReportResult] = await Promise.all([
    client
      .from("place_confirmations")
      .select(
        "vote, review_status, observed_outlet_level, observed_wifi_quality, observed_wifi_speed_mbps, note, cycle_started_at, updated_at",
      )
      .eq("place_id", placeId)
      .eq("user_id", userId)
      .maybeSingle(),
    client
      .from("place_reports")
      .select("id, reason, detail, created_at")
      .eq("place_id", placeId)
      .eq("reporter_id", userId)
      .eq("status", "open")
      .maybeSingle(),
    client
      .from("place_reports")
      .select("id, reason, status, created_at")
      .eq("place_id", placeId)
      .eq("reporter_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    confirmation: confirmationResult.error ? null : (confirmationResult.data ?? null),
    openReport: reportResult.error ? null : (reportResult.data ?? null),
    latestReport: latestReportResult.error ? null : (latestReportResult.data ?? null),
  };
}

/**
 * Counts active (last 30 days) pending "changed" confirmations awaiting consensus or admin review.
 */
export async function fetchPendingChangeCount(
  client: SupabaseClient<Database>,
  placeId: string,
  now: Date = new Date(),
): Promise<number> {
  if (!isValidUuid(placeId)) {
    return 0;
  }

  const cutoffIso = getFeedbackCooldownCutoff(now).toISOString();
  const { count, error } = await client
    .from("place_confirmations")
    .select("id", { count: "exact", head: true })
    .eq("place_id", placeId)
    .eq("vote", "changed")
    .eq("review_status", "pending")
    .gte("updated_at", cutoffIso);

  if (error) {
    return 0;
  }

  return count ?? 0;
}
