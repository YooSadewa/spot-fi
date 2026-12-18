import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/types/database";
import {
  fetchApprovedPlacesForSitemap,
  fetchPendingChangeCount,
  fetchPlaceDetail,
  fetchPlacesInBbox,
  fetchUserPlaceFeedback,
  findSimilarPlaces,
  parsePostgisPoint,
  placesToGeoJson,
  searchPlaces,
  type MapPlace,
} from "./places-queries";

const SAMPLE_PLACE: MapPlace = {
  id: "00000000-0000-4000-a000-000000000001",
  name: "Kopi Ruang Batam Centre",
  category: "cafe",
  lng: 104.0532,
  lat: 1.1304,
  outlet_level: "many",
  wifi_quality: "fast",
  last_verified_at: "2026-12-14T00:00:00Z",
};

function encodeEwkbPoint(lng: number, lat: number, srid = 4326): string {
  const buf = new ArrayBuffer(25);
  const view = new DataView(buf);
  view.setUint8(0, 1); // little-endian
  view.setUint32(1, 0x20000001, true); // Point with SRID
  view.setUint32(5, srid, true);
  view.setFloat64(9, lng, true);
  view.setFloat64(17, lat, true);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

describe("places-queries", () => {
  it("calls places_in_bbox RPC with expected bbox and filter arguments", async () => {
    const rpcMock = vi.fn().mockResolvedValue({ data: [SAMPLE_PLACE], error: null });
    const client = { rpc: rpcMock } as unknown as SupabaseClient<Database>;

    const result = await fetchPlacesInBbox(
      client,
      { minLng: 103.8, minLat: 1.0, maxLng: 104.2, maxLat: 1.3 },
      { onlyOutlet: true, onlyWifi: false },
    );

    expect(rpcMock).toHaveBeenCalledWith("places_in_bbox", {
      min_lng: 103.8,
      min_lat: 1.0,
      max_lng: 104.2,
      max_lat: 1.3,
      only_outlet: true,
      only_wifi: false,
    });
    expect(result).toEqual([SAMPLE_PLACE]);
  });

  it("throws when places_in_bbox returns an error", async () => {
    const rpcMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "RPC timeout" },
    });
    const client = { rpc: rpcMock } as unknown as SupabaseClient<Database>;

    await expect(
      fetchPlacesInBbox(
        client,
        { minLng: 103.8, minLat: 1.0, maxLng: 104.2, maxLat: 1.3 },
        { onlyOutlet: false, onlyWifi: false },
      ),
    ).rejects.toThrow("RPC timeout");
  });

  it("converts places to GeoJSON with [lng, lat] coordinates and marker_kind", () => {
    const geoJson = placesToGeoJson([
      SAMPLE_PLACE,
      { ...SAMPLE_PLACE, id: "2", outlet_level: "none", wifi_quality: "ok" },
      { ...SAMPLE_PLACE, id: "3", outlet_level: "few", wifi_quality: "none" },
      { ...SAMPLE_PLACE, id: "4", outlet_level: "none", wifi_quality: "none" },
    ]);

    expect(geoJson.type).toBe("FeatureCollection");
    expect(geoJson.features[0]?.geometry.coordinates).toEqual([104.0532, 1.1304]);
    expect(geoJson.features[0]?.properties.marker_kind).toBe("both");
    expect(geoJson.features[1]?.properties.marker_kind).toBe("wifi");
    expect(geoJson.features[2]?.properties.marker_kind).toBe("outlet");
    expect(geoJson.features[3]?.properties.marker_kind).toBe("none");
  });

  it("skips search_places RPC for queries shorter than 2 characters", async () => {
    const rpcMock = vi.fn();
    const client = { rpc: rpcMock } as unknown as SupabaseClient<Database>;

    const results = await searchPlaces(client, " a ");
    expect(results).toEqual([]);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("calls search_places RPC with trimmed query and center coordinates", async () => {
    const rpcMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: SAMPLE_PLACE.id,
          name: SAMPLE_PLACE.name,
          category: "cafe",
          address: "Jl. Raja M. Tahir",
          city: "Batam",
          lng: 104.0532,
          lat: 1.1304,
          distance_m: 420.5,
        },
      ],
      error: null,
    });
    const client = { rpc: rpcMock } as unknown as SupabaseClient<Database>;

    const results = await searchPlaces(client, "  kopi ruang ", { lng: 104.03, lat: 1.13 }, 10);

    expect(rpcMock).toHaveBeenCalledWith("search_places", {
      p_query: "kopi ruang",
      p_lng: 104.03,
      p_lat: 1.13,
      p_limit: 10,
    });
    expect(results[0]?.distance_m).toBe(420.5);
  });

  it("parses PostGIS EWKB hex, GeoJSON, and WKT points accurately", () => {
    const ewkbHex = encodeEwkbPoint(104.0532, 1.1304);
    expect(parsePostgisPoint(ewkbHex)).toEqual({ lng: 104.0532, lat: 1.1304 });

    expect(parsePostgisPoint({ type: "Point", coordinates: [104.01, 1.14] })).toEqual({
      lng: 104.01,
      lat: 1.14,
    });

    expect(parsePostgisPoint("SRID=4326;POINT(104.0532 1.1304)")).toEqual({
      lng: 104.0532,
      lat: 1.1304,
    });

    expect(parsePostgisPoint("invalid")).toBeNull();
    expect(parsePostgisPoint(null)).toBeNull();
  });

  it("returns null immediately in fetchPlaceDetail for invalid UUIDs", async () => {
    const fromMock = vi.fn();
    const client = { from: fromMock } as unknown as SupabaseClient<Database>;

    const detail = await fetchPlaceDetail(client, "not-a-uuid");
    expect(detail).toBeNull();
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("fetches place detail and 90-day still_correct confirmation count", async () => {
    const ewkb = encodeEwkbPoint(104.0532, 1.1304);
    const now = new Date("2026-12-17T12:00:00Z");

    const placesBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: SAMPLE_PLACE.id,
          name: SAMPLE_PLACE.name,
          category: "cafe",
          address: "Jl. Raja M. Tahir",
          city: "Batam",
          location: ewkb,
          opening_hours: "08:00 - 23:00",
          outlet_level: "many",
          wifi_quality: "fast",
          wifi_speed_mbps: 75,
          notes: "Banyak colokan",
          status: "approved",
          rejection_reason: null,
          last_verified_at: "2026-12-14T00:00:00Z",
          created_at: "2026-11-01T00:00:00Z",
          updated_at: "2026-12-14T00:00:00Z",
        },
        error: null,
      }),
    };

    const gteMock = vi.fn().mockResolvedValue({ count: 4, error: null });
    const confirmationsBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: gteMock,
    };

    const fromMock = vi.fn((table: string) => {
      if (table === "places") return placesBuilder;
      if (table === "place_confirmations") return confirmationsBuilder;
      throw new Error(`Unexpected table: ${table}`);
    });

    const client = { from: fromMock } as unknown as SupabaseClient<Database>;
    const detail = await fetchPlaceDetail(client, SAMPLE_PLACE.id, now);

    expect(detail).not.toBeNull();
    expect(detail?.lng).toBe(104.0532);
    expect(detail?.lat).toBe(1.1304);
    expect(detail?.recentStillCorrectCount).toBe(4);
    expect(gteMock).toHaveBeenCalledWith("updated_at", "2026-09-18T12:00:00.000Z");
  });

  it("fetches approved places for sitemap", async () => {
    const limitMock = vi.fn().mockResolvedValue({
      data: [{ id: SAMPLE_PLACE.id, updated_at: "2026-12-14T00:00:00Z" }],
      error: null,
    });
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: limitMock,
    };
    const client = { from: vi.fn(() => builder) } as unknown as SupabaseClient<Database>;

    const entries = await fetchApprovedPlacesForSitemap(client);
    expect(builder.eq).toHaveBeenCalledWith("status", "approved");
    expect(entries).toEqual([{ id: SAMPLE_PLACE.id, updated_at: "2026-12-14T00:00:00Z" }]);
  });

  it("calls find_similar_places RPC with [lng, lat] and skips short names", async () => {
    const rpcMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: SAMPLE_PLACE.id,
          name: SAMPLE_PLACE.name,
          status: "approved",
          distance_m: 32,
          name_similarity: 0.72,
        },
      ],
      error: null,
    });
    const client = { rpc: rpcMock } as unknown as SupabaseClient<Database>;

    expect(await findSimilarPlaces(client, { name: " a ", lng: 104.0532, lat: 1.1304 })).toEqual(
      [],
    );
    expect(rpcMock).not.toHaveBeenCalled();

    const matches = await findSimilarPlaces(client, {
      name: "  Kopi Ruang  ",
      lng: 104.0532,
      lat: 1.1304,
      radiusMeters: 150,
    });

    expect(rpcMock).toHaveBeenCalledWith("find_similar_places", {
      p_name: "Kopi Ruang",
      p_lng: 104.0532,
      p_lat: 1.1304,
      p_radius_m: 150,
    });
    expect(matches).toHaveLength(1);
    expect(matches[0]?.name).toBe(SAMPLE_PLACE.name);
  });

  it("fetches user confirmation, open report, and latest report feedback when authenticated", async () => {
    const emptyClient = { from: vi.fn() } as unknown as SupabaseClient<Database>;
    expect(await fetchUserPlaceFeedback(emptyClient, SAMPLE_PLACE.id, null)).toEqual({
      confirmation: null,
      openReport: null,
      latestReport: null,
    });
    expect(emptyClient.from).not.toHaveBeenCalled();

    const confirmationRow = {
      vote: "changed" as const,
      review_status: "pending" as const,
      observed_outlet_level: "few" as const,
      observed_wifi_quality: "ok" as const,
      observed_wifi_speed_mbps: 15,
      note: null,
      cycle_started_at: "2026-12-18T00:00:00Z",
      updated_at: "2026-12-18T00:00:00Z",
    };
    const reportRow = {
      id: "00000000-0000-4000-a000-000000000077",
      reason: "wrong_info" as const,
      detail: "Wifi mati",
      created_at: "2026-12-18T00:00:00Z",
    };
    const latestReportRow = {
      id: "00000000-0000-4000-a000-000000000077",
      reason: "wrong_info" as const,
      status: "open" as const,
      created_at: "2026-12-18T00:00:00Z",
    };

    const confirmationsBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: confirmationRow, error: null }),
    };
    const openReportBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: reportRow, error: null }),
    };
    const latestReportBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: latestReportRow, error: null }),
    };

    let reportCallIndex = 0;
    const client = {
      from: vi.fn((table: string) => {
        if (table === "place_confirmations") return confirmationsBuilder;
        reportCallIndex += 1;
        return reportCallIndex === 1 ? openReportBuilder : latestReportBuilder;
      }),
    } as unknown as SupabaseClient<Database>;

    const feedback = await fetchUserPlaceFeedback(client, SAMPLE_PLACE.id, "user-1");
    expect(feedback).toEqual({
      confirmation: confirmationRow,
      openReport: reportRow,
      latestReport: latestReportRow,
    });
  });

  it("counts pending change proposals within the 30-day window", async () => {
    const emptyClient = { from: vi.fn() } as unknown as SupabaseClient<Database>;
    expect(await fetchPendingChangeCount(emptyClient, "not-a-uuid")).toBe(0);
    expect(emptyClient.from).not.toHaveBeenCalled();

    const gteMock = vi.fn().mockResolvedValue({ count: 2, error: null });
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: gteMock,
    };
    const client = {
      from: vi.fn().mockReturnValue(builder),
    } as unknown as SupabaseClient<Database>;

    const now = new Date("2026-12-18T12:00:00Z");
    expect(await fetchPendingChangeCount(client, SAMPLE_PLACE.id, now)).toBe(2);
    expect(builder.eq).toHaveBeenCalledWith("vote", "changed");
    expect(builder.eq).toHaveBeenCalledWith("review_status", "pending");
    expect(gteMock).toHaveBeenCalledWith("updated_at", "2026-11-18T12:00:00.000Z");
  });
});
