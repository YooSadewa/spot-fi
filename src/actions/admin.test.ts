import { beforeEach, describe, expect, it, vi } from "vitest";
import { APP_TEXT } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import {
  approvePlace,
  deletePlaceByAdmin,
  rejectPlace,
  resolveReport,
  reviewPendingConfirmation,
  updatePlaceByAdmin,
} from "./admin";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

const VALID_ID = "00000000-0000-4000-a000-000000000001";

function mockAdminSession(tableHandlers: Record<string, unknown>) {
  const profilesBuilder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { role: "admin" }, error: null }),
  };

  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "admin-1" } } }) },
    from: vi.fn((table: string) => (table === "profiles" ? profilesBuilder : tableHandlers[table])),
  } as never);
}

describe("admin Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks unauthenticated and non-admin callers", async () => {
    vi.mocked(createClient).mockResolvedValueOnce({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);

    expect(await approvePlace({ placeId: VALID_ID, name: "Kafe Baru" })).toEqual({
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: APP_TEXT.adminUnauthenticatedError,
      },
    });

    const userProfileBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { role: "user" }, error: null }),
    };
    vi.mocked(createClient).mockResolvedValueOnce({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }) },
      from: vi.fn().mockReturnValue(userProfileBuilder),
    } as never);

    expect(await approvePlace({ placeId: VALID_ID, name: "Kafe Baru" })).toEqual({
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: APP_TEXT.adminForbiddenError,
      },
    });
  });

  it("approves a place with tidied name and city", async () => {
    const maybeSingleMock = vi.fn().mockResolvedValue({ data: { id: VALID_ID }, error: null });
    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock }),
      }),
    });
    mockAdminSession({ places: { update: updateMock } });

    const result = await approvePlace({
      placeId: VALID_ID,
      name: "  Kafe Batam  ",
      city: "  Batam  ",
    });

    expect(result).toEqual({ ok: true, data: { id: VALID_ID } });
    expect(updateMock).toHaveBeenCalledWith({
      status: "approved",
      name: "Kafe Batam",
      city: "Batam",
    });
  });

  it("validates mandatory reason on rejectPlace and updates status", async () => {
    expect(await rejectPlace({ placeId: VALID_ID, reason: "no" })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });

    const maybeSingleMock = vi.fn().mockResolvedValue({ data: { id: VALID_ID }, error: null });
    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock }),
      }),
    });
    mockAdminSession({ places: { update: updateMock } });

    const result = await rejectPlace({
      placeId: VALID_ID,
      reason: "  Bukan tempat umum  ",
    });

    expect(result).toEqual({ ok: true, data: { id: VALID_ID } });
    expect(updateMock).toHaveBeenCalledWith({
      status: "rejected",
      rejection_reason: "Bukan tempat umum",
    });
  });

  it("updates and deletes a place by admin", async () => {
    const updateMaybeSingle = vi.fn().mockResolvedValue({ data: { id: VALID_ID }, error: null });
    const updateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({ maybeSingle: updateMaybeSingle }),
      }),
    });
    mockAdminSession({ places: { update: updateMock } });

    expect(
      await updatePlaceByAdmin({
        placeId: VALID_ID,
        name: "Kafe Rapi",
        category: "cafe",
        city: "Batam",
        address: "Jl. Engku Putri",
        opening_hours: "08:00 - 22:00",
        outlet_level: "many",
        wifi_quality: "fast",
        wifi_speed_mbps: 80,
        notes: "",
      }),
    ).toEqual({ ok: true, data: { id: VALID_ID } });

    const deleteMaybeSingle = vi.fn().mockResolvedValue({ data: { id: VALID_ID }, error: null });
    const deleteMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({ maybeSingle: deleteMaybeSingle }),
      }),
    });
    mockAdminSession({ places: { delete: deleteMock } });

    expect(await deletePlaceByAdmin({ placeId: VALID_ID })).toEqual({
      ok: true,
      data: { id: VALID_ID },
    });
  });

  it("resolves a report and moderates a pending confirmation", async () => {
    const reportMaybeSingle = vi.fn().mockResolvedValue({
      data: { id: VALID_ID, place_id: VALID_ID, status: "resolved" },
      error: null,
    });
    const reportUpdateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({ maybeSingle: reportMaybeSingle }),
      }),
    });
    mockAdminSession({ place_reports: { update: reportUpdateMock } });

    expect(await resolveReport({ reportId: VALID_ID, status: "resolved" })).toEqual({
      ok: true,
      data: { id: VALID_ID, status: "resolved" },
    });

    const confMaybeSingle = vi.fn().mockResolvedValue({
      data: { id: VALID_ID, place_id: VALID_ID, review_status: "applied" },
      error: null,
    });
    const confUpdateMock = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({ maybeSingle: confMaybeSingle }),
      }),
    });
    mockAdminSession({ place_confirmations: { update: confUpdateMock } });

    expect(
      await reviewPendingConfirmation({ confirmationId: VALID_ID, status: "applied" }),
    ).toEqual({
      ok: true,
      data: { id: VALID_ID, reviewStatus: "applied" },
    });
  });
});
