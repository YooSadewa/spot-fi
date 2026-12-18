import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/types/database";
import {
  fetchAdminQueueCounts,
  fetchAdminReports,
  fetchPendingConfirmations,
  fetchPendingPlaces,
} from "./admin-queries";

function encodeEwkbPoint(lng: number, lat: number, srid = 4326): string {
  const buf = new ArrayBuffer(25);
  const view = new DataView(buf);
  view.setUint8(0, 1);
  view.setUint32(1, 0x20000001, true);
  view.setUint32(5, srid, true);
  view.setFloat64(9, lng, true);
  view.setFloat64(17, lat, true);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

describe("admin-queries", () => {
  it("fetches queue counts across pending places, pending confirmations, and open reports", async () => {
    const placesBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ count: 3, error: null }),
    };
    const confirmationsBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockResolvedValue({ count: 2, error: null }),
    };
    const reportsBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ count: 5, error: null }),
    };

    const client = {
      from: vi.fn((table: string) => {
        if (table === "places") return placesBuilder;
        if (table === "place_confirmations") return confirmationsBuilder;
        return reportsBuilder;
      }),
    } as unknown as SupabaseClient<Database>;

    const counts = await fetchAdminQueueCounts(client, new Date("2026-12-18T12:00:00Z"));
    expect(counts).toEqual({
      pendingPlaces: 3,
      pendingConfirmations: 2,
      openReports: 5,
    });
  });

  it("maps pending places with parsed [lng, lat] coordinates and submitter name", async () => {
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          {
            id: "place-1",
            name: "Kafe Baru",
            category: "cafe",
            address: "Jl. Hang Tuah",
            city: "Batam",
            location: encodeEwkbPoint(104.05, 1.13),
            opening_hours: "09:00 - 22:00",
            outlet_level: "enough",
            wifi_quality: "fast",
            wifi_speed_mbps: 50,
            notes: null,
            created_at: "2026-12-18T00:00:00Z",
            submitter: { display_name: "Budi" },
          },
        ],
        error: null,
      }),
    };
    const client = {
      from: vi.fn().mockReturnValue(builder),
    } as unknown as SupabaseClient<Database>;

    const items = await fetchPendingPlaces(client);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "place-1",
      name: "Kafe Baru",
      lng: 104.05,
      lat: 1.13,
      submitterName: "Budi",
    });
  });

  it("maps pending confirmations with current place specs and reviewer name", async () => {
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          {
            id: "conf-1",
            place_id: "place-1",
            observed_outlet_level: "few",
            observed_wifi_quality: "slow",
            observed_wifi_speed_mbps: 5,
            note: "Colokan tinggal 2",
            updated_at: "2026-12-18T01:00:00Z",
            place: {
              id: "place-1",
              name: "Kopi Lama",
              outlet_level: "many",
              wifi_quality: "fast",
              wifi_speed_mbps: 60,
            },
            reviewer: { display_name: "Sari" },
          },
        ],
        error: null,
      }),
    };
    const client = {
      from: vi.fn().mockReturnValue(builder),
    } as unknown as SupabaseClient<Database>;

    const items = await fetchPendingConfirmations(client, new Date("2026-12-18T12:00:00Z"));
    expect(items).toEqual([
      {
        id: "conf-1",
        place_id: "place-1",
        placeName: "Kopi Lama",
        currentOutletLevel: "many",
        currentWifiQuality: "fast",
        currentWifiSpeedMbps: 60,
        observed_outlet_level: "few",
        observed_wifi_quality: "slow",
        observed_wifi_speed_mbps: 5,
        note: "Colokan tinggal 2",
        updated_at: "2026-12-18T01:00:00Z",
        reviewerName: "Sari",
      },
    ]);
  });

  it("maps reports and applies status filter when not all", async () => {
    const eqMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: "rep-1",
          place_id: "place-1",
          reason: "closed",
          detail: "Sudah tutup",
          status: "open",
          created_at: "2026-12-18T02:00:00Z",
          resolved_at: null,
          place: { id: "place-1", name: "Kafe Tutup", status: "approved", city: "Batam" },
          reporter: { display_name: "Andi" },
        },
      ],
      error: null,
    });
    const builder = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      eq: eqMock,
    };
    const client = {
      from: vi.fn().mockReturnValue(builder),
    } as unknown as SupabaseClient<Database>;

    const items = await fetchAdminReports(client, "open");
    expect(eqMock).toHaveBeenCalledWith("status", "open");
    expect(items[0]).toMatchObject({
      id: "rep-1",
      placeName: "Kafe Tutup",
      reporterName: "Andi",
      reason: "closed",
    });
  });
});
