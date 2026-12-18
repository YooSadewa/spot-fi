import { beforeEach, describe, expect, it, vi } from "vitest";
import { APP_TEXT } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { createReport } from "./reports";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

const VALID_PLACE_ID = "00000000-0000-4000-a000-000000000001";

describe("createReport Server Action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns VALIDATION_ERROR for invalid payload", async () => {
    const result = await createReport({
      placeId: "bad-id",
      reason: "spam",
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

    const result = await createReport({
      placeId: VALID_PLACE_ID,
      reason: "wrong_info",
    });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: APP_TEXT.reportUnauthenticatedError,
      },
    });
  });

  it("inserts an open report with normalized detail", async () => {
    const singleMock = vi.fn().mockResolvedValue({
      data: { id: "00000000-0000-4000-a000-000000000088" },
      error: null,
    });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const insertMock = vi.fn().mockReturnValue({ select: selectMock });

    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn().mockReturnValue({ insert: insertMock }),
    } as never);

    const result = await createReport({
      placeId: VALID_PLACE_ID,
      reason: "closed",
      detail: "  Sudah tutup permanen  ",
    });

    expect(result).toEqual({
      ok: true,
      data: { id: "00000000-0000-4000-a000-000000000088" },
    });
    expect(insertMock).toHaveBeenCalledWith({
      place_id: VALID_PLACE_ID,
      reporter_id: "user-1",
      reason: "closed",
      detail: "Sudah tutup permanen",
      status: "open",
    });
  });

  it("maps duplicate open report and daily rate limit errors cleanly", async () => {
    const dupSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "23505", message: "duplicate key value violates unique constraint" },
    });
    vi.mocked(createClient).mockResolvedValueOnce({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single: dupSingle }) }),
      }),
    } as never);

    expect(
      await createReport({
        placeId: VALID_PLACE_ID,
        reason: "spam",
      }),
    ).toEqual({
      ok: false,
      error: {
        code: "DUPLICATE_REPORT",
        message: APP_TEXT.reportDuplicateError,
      },
    });

    const rateSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Batas laporan harian (10) tercapai" },
    });
    vi.mocked(createClient).mockResolvedValueOnce({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn().mockReturnValue({
        insert: vi
          .fn()
          .mockReturnValue({ select: vi.fn().mockReturnValue({ single: rateSingle }) }),
      }),
    } as never);

    expect(
      await createReport({
        placeId: VALID_PLACE_ID,
        reason: "spam",
      }),
    ).toEqual({
      ok: false,
      error: {
        code: "RATE_LIMIT",
        message: APP_TEXT.reportRateLimitError,
      },
    });

    const cooldownSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "COOLDOWN_ACTIVE: Batas 30 hari per tempat" },
    });
    vi.mocked(createClient).mockResolvedValueOnce({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn().mockReturnValue({
        insert: vi
          .fn()
          .mockReturnValue({ select: vi.fn().mockReturnValue({ single: cooldownSingle }) }),
      }),
    } as never);

    expect(
      await createReport({
        placeId: VALID_PLACE_ID,
        reason: "spam",
      }),
    ).toEqual({
      ok: false,
      error: {
        code: "COOLDOWN_ACTIVE",
        message: APP_TEXT.reportCooldownError,
      },
    });
  });
});
