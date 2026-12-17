import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/types/database";
import { fetchPlacesInBbox, placesToGeoJson, type MapPlace } from "./places-queries";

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
});
