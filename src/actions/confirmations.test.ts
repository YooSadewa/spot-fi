import { beforeEach, describe, expect, it, vi } from "vitest";
import { APP_TEXT } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { submitConfirmation } from "./confirmations";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

const VALID_PLACE_ID = "00000000-0000-4000-a000-000000000001";

describe("submitConfirmation Server Action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns VALIDATION_ERROR when changed vote has no new values", async () => {
    const result = await submitConfirmation({
      placeId: VALID_PLACE_ID,
      vote: "changed",
    });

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

    const result = await submitConfirmation({
      placeId: VALID_PLACE_ID,
      vote: "still_correct",
    });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: APP_TEXT.confirmUnauthenticatedError,
      },
    });
  });

  it("rejects confirmations for non-approved places", async () => {
    const placesBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: VALID_PLACE_ID, status: "pending" },
        error: null,
      }),
    };

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn().mockReturnValue(placesBuilder),
    } as never);

    const result = await submitConfirmation({
      placeId: VALID_PLACE_ID,
      vote: "still_correct",
    });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "PLACE_UNAVAILABLE",
        message: APP_TEXT.confirmUnavailableError,
      },
    });
  });

  it("upserts confirmation on (place_id, user_id) and clears observed fields for still_correct", async () => {
    const placesBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: VALID_PLACE_ID, status: "approved" },
        error: null,
      }),
    };
    const singleMock = vi.fn().mockResolvedValue({
      data: { review_status: "applied", cycle_started_at: "2026-12-18T07:00:00Z" },
      error: null,
    });
    const upsertMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ single: singleMock }),
    });

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn((table: string) => (table === "places" ? placesBuilder : { upsert: upsertMock })),
    } as never);

    const result = await submitConfirmation({
      placeId: VALID_PLACE_ID,
      vote: "still_correct",
      outlet_level: "many",
    });

    expect(result).toEqual({
      ok: true,
      data: {
        vote: "still_correct",
        reviewStatus: "applied",
        cycleStartedAt: "2026-12-18T07:00:00Z",
      },
    });
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        place_id: VALID_PLACE_ID,
        user_id: "user-1",
        vote: "still_correct",
        observed_outlet_level: null,
        observed_wifi_quality: null,
        observed_wifi_speed_mbps: null,
      }),
      { onConflict: "place_id,user_id" },
    );
  });

  it("upserts observed values when vote is changed", async () => {
    const placesBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: VALID_PLACE_ID, status: "approved" },
        error: null,
      }),
    };
    const singleMock = vi.fn().mockResolvedValue({
      data: { review_status: "pending", cycle_started_at: "2026-12-18T07:00:00Z" },
      error: null,
    });
    const upsertMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ single: singleMock }),
    });

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn((table: string) => (table === "places" ? placesBuilder : { upsert: upsertMock })),
    } as never);

    const result = await submitConfirmation({
      placeId: VALID_PLACE_ID,
      vote: "changed",
      outlet_level: "few",
      wifi_quality: "ok",
      wifi_speed_mbps: 25,
      note: " Colokan tinggal sedikit ",
    });

    expect(result).toEqual({
      ok: true,
      data: {
        vote: "changed",
        reviewStatus: "pending",
        cycleStartedAt: "2026-12-18T07:00:00Z",
      },
    });
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        place_id: VALID_PLACE_ID,
        user_id: "user-1",
        vote: "changed",
        observed_outlet_level: "few",
        observed_wifi_quality: "ok",
        observed_wifi_speed_mbps: 25,
        note: "Colokan tinggal sedikit",
      }),
      { onConflict: "place_id,user_id" },
    );
  });

  it("maps COOLDOWN_ACTIVE trigger error to cooldown response", async () => {
    const placesBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: VALID_PLACE_ID, status: "approved" },
        error: null,
      }),
    };
    const singleMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "COOLDOWN_ACTIVE: Konfirmasi dibatasi 30 hari." },
    });
    const upsertMock = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ single: singleMock }),
    });

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn((table: string) => (table === "places" ? placesBuilder : { upsert: upsertMock })),
    } as never);

    const result = await submitConfirmation({
      placeId: VALID_PLACE_ID,
      vote: "still_correct",
    });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "COOLDOWN_ACTIVE",
        message: APP_TEXT.confirmCooldownError,
      },
    });
  });
});
