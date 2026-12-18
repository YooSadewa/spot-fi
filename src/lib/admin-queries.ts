import type { SupabaseClient } from "@supabase/supabase-js";
import { parsePostgisPoint } from "@/lib/places-queries";
import { getFeedbackCooldownCutoff } from "@/lib/staleness";
import type { Database, Enums } from "@/types/database";

export interface AdminQueueCounts {
  pendingPlaces: number;
  pendingConfirmations: number;
  openReports: number;
}

export interface PendingPlaceItem {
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
  created_at: string;
  submitterName: string;
}

export interface AdminReportItem {
  id: string;
  place_id: string;
  placeName: string;
  placeStatus: Enums<"place_status"> | null;
  placeCity: string | null;
  reason: Enums<"report_reason">;
  detail: string | null;
  status: Enums<"report_status">;
  created_at: string;
  resolved_at: string | null;
  reporterName: string;
}

export interface PendingConfirmationItem {
  id: string;
  place_id: string;
  placeName: string;
  currentOutletLevel: Enums<"outlet_level"> | null;
  currentWifiQuality: Enums<"wifi_quality"> | null;
  currentWifiSpeedMbps: number | null;
  observed_outlet_level: Enums<"outlet_level"> | null;
  observed_wifi_quality: Enums<"wifi_quality"> | null;
  observed_wifi_speed_mbps: number | null;
  note: string | null;
  updated_at: string;
  reviewerName: string;
}

function pickDisplayName(
  relation: { display_name: string } | { display_name: string }[] | null | undefined,
): string {
  const row = Array.isArray(relation) ? relation[0] : relation;
  return row?.display_name ?? "Pengguna";
}

function pickSingleRelation<T>(relation: T | T[] | null | undefined): T | null {
  return Array.isArray(relation) ? (relation[0] ?? null) : (relation ?? null);
}

/**
 * Counts active moderation queue items across pending places, pending confirmation proposals, and open reports.
 */
export async function fetchAdminQueueCounts(
  client: SupabaseClient<Database>,
  now: Date = new Date(),
): Promise<AdminQueueCounts> {
  const cutoffIso = getFeedbackCooldownCutoff(now).toISOString();

  const [placesRes, confirmationsRes, reportsRes] = await Promise.all([
    client.from("places").select("id", { count: "exact", head: true }).eq("status", "pending"),
    client
      .from("place_confirmations")
      .select("id", { count: "exact", head: true })
      .eq("vote", "changed")
      .eq("review_status", "pending")
      .gte("updated_at", cutoffIso),
    client.from("place_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);

  return {
    pendingPlaces: placesRes.error ? 0 : (placesRes.count ?? 0),
    pendingConfirmations: confirmationsRes.error ? 0 : (confirmationsRes.count ?? 0),
    openReports: reportsRes.error ? 0 : (reportsRes.count ?? 0),
  };
}

/**
 * Lists pending user-submitted places ordered oldest-first for FIFO moderation.
 */
export async function fetchPendingPlaces(
  client: SupabaseClient<Database>,
): Promise<PendingPlaceItem[]> {
  const { data, error } = await client
    .from("places")
    .select(
      "id, name, category, address, city, location, opening_hours, outlet_level, wifi_quality, wifi_speed_mbps, notes, created_at, submitter:profiles!places_created_by_fkey(display_name)",
    )
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => {
    const coords = parsePostgisPoint(row.location);
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      address: row.address,
      city: row.city,
      lng: coords?.lng ?? null,
      lat: coords?.lat ?? null,
      opening_hours: row.opening_hours,
      outlet_level: row.outlet_level,
      wifi_quality: row.wifi_quality,
      wifi_speed_mbps: row.wifi_speed_mbps,
      notes: row.notes,
      created_at: row.created_at,
      submitterName: pickDisplayName(row.submitter),
    };
  });
}

/**
 * Lists pending "changed" confirmation proposals awaiting consensus or admin review.
 */
export async function fetchPendingConfirmations(
  client: SupabaseClient<Database>,
  now: Date = new Date(),
): Promise<PendingConfirmationItem[]> {
  const cutoffIso = getFeedbackCooldownCutoff(now).toISOString();

  const { data, error } = await client
    .from("place_confirmations")
    .select(
      "id, place_id, observed_outlet_level, observed_wifi_quality, observed_wifi_speed_mbps, note, updated_at, place:places!place_confirmations_place_id_fkey(id, name, outlet_level, wifi_quality, wifi_speed_mbps), reviewer:profiles!place_confirmations_user_id_fkey(display_name)",
    )
    .eq("vote", "changed")
    .eq("review_status", "pending")
    .gte("updated_at", cutoffIso)
    .order("updated_at", { ascending: true })
    .limit(100);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => {
    const place = pickSingleRelation(row.place);
    return {
      id: row.id,
      place_id: row.place_id,
      placeName: place?.name ?? "Tempat tidak ditemukan",
      currentOutletLevel: place?.outlet_level ?? null,
      currentWifiQuality: place?.wifi_quality ?? null,
      currentWifiSpeedMbps: place?.wifi_speed_mbps ?? null,
      observed_outlet_level: row.observed_outlet_level,
      observed_wifi_quality: row.observed_wifi_quality,
      observed_wifi_speed_mbps: row.observed_wifi_speed_mbps,
      note: row.note,
      updated_at: row.updated_at,
      reviewerName: pickDisplayName(row.reviewer),
    };
  });
}

/**
 * Lists place reports for admin review, optionally filtered by status.
 */
export async function fetchAdminReports(
  client: SupabaseClient<Database>,
  statusFilter: Enums<"report_status"> | "all" = "open",
): Promise<AdminReportItem[]> {
  let query = client
    .from("place_reports")
    .select(
      "id, place_id, reason, detail, status, created_at, resolved_at, place:places!place_reports_place_id_fkey(id, name, status, city), reporter:profiles!place_reports_reporter_id_fkey(display_name)",
    )
    .order("created_at", { ascending: statusFilter === "open" })
    .limit(100);

  if (statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => {
    const place = pickSingleRelation(row.place);
    return {
      id: row.id,
      place_id: row.place_id,
      placeName: place?.name ?? "Tempat telah dihapus",
      placeStatus: place?.status ?? null,
      placeCity: place?.city ?? null,
      reason: row.reason,
      detail: row.detail,
      status: row.status,
      created_at: row.created_at,
      resolved_at: row.resolved_at,
      reporterName: pickDisplayName(row.reporter),
    };
  });
}
