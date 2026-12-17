import { beforeEach, describe, expect, it, vi } from "vitest";
import { APP_TEXT } from "@/lib/constants";
import { reverseGeocodeCity } from "@/lib/geocode";
import { createClient } from "@/lib/supabase/server";
import { createPlace } from "./places";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/geocode", () => ({
  reverseGeocodeCity: vi.fn(),
}));

const VALID_PAYLOAD = {
  name: "Kopi Ruang Batam Centre",
  category: "cafe" as const,
  address: "Jl. Raja M. Tahir No. 12",
  opening_hours: "08:00 - 22:00",
  lat: 1.1304,
  lng: 104.0532,
  outlet_level: "many" as const,
  wifi_quality: "fast" as const,
  wifi_speed_mbps: 75,
  notes: "Colokan banyak",
};

describe("createPlace Server Action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns VALIDATION_ERROR for invalid input without touching Supabase", async () => {
    const result = await createPlace({ ...VALID_PAYLOAD, name: "X" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("VALIDATION_ERROR");
    }
    expect(createClient).not.toHaveBeenCalled();
  });

  it("returns UNAUTHENTICATED when no active session exists", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);

    const result = await createPlace(VALID_PAYLOAD);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: APP_TEXT.newPlaceUnauthenticatedError,
      },
    });
  });

  it("inserts pending place with EWKT [lng lat] coordinates and geocoded city", async () => {
    vi.mocked(reverseGeocodeCity).mockResolvedValue("Batam");

    const singleMock = vi.fn().mockResolvedValue({
      data: { id: "00000000-0000-4000-a000-000000000099" },
      error: null,
    });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const insertMock = vi.fn().mockReturnValue({ select: selectMock });
    const fromMock = vi.fn().mockReturnValue({ insert: insertMock });

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: fromMock,
    } as never);

    const result = await createPlace(VALID_PAYLOAD);

    expect(result).toEqual({
      ok: true,
      data: { id: "00000000-0000-4000-a000-000000000099" },
    });
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Kopi Ruang Batam Centre",
        city: "Batam",
        location: "SRID=4326;POINT(104.0532 1.1304)",
        status: "pending",
        created_by: "user-1",
      }),
    );
  });

  it("translates database daily rate-limit trigger error into friendly Indonesian message", async () => {
    vi.mocked(reverseGeocodeCity).mockResolvedValue(null);

    const singleMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Batas tambah tempat harian (5) tercapai" },
    });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const insertMock = vi.fn().mockReturnValue({ select: selectMock });

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn().mockReturnValue({ insert: insertMock }),
    } as never);

    const result = await createPlace(VALID_PAYLOAD);

    expect(result).toEqual({
      ok: false,
      error: {
        code: "RATE_LIMIT",
        message: APP_TEXT.newPlaceRateLimitError,
      },
    });
  });
});
