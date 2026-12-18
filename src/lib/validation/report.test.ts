import { describe, expect, it } from "vitest";
import { createReportSchema } from "./report";

const VALID_PLACE_ID = "00000000-0000-4000-a000-000000000001";

describe("createReportSchema", () => {
  it("accepts valid reason and optional detail", () => {
    const parsed = createReportSchema.safeParse({
      placeId: VALID_PLACE_ID,
      reason: "closed",
      detail: "Sudah tutup permanen.",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid UUID, unknown reason, or overly long detail", () => {
    expect(
      createReportSchema.safeParse({
        placeId: "bad-id",
        reason: "spam",
      }).success,
    ).toBe(false);

    expect(
      createReportSchema.safeParse({
        placeId: VALID_PLACE_ID,
        reason: "unknown_reason",
      }).success,
    ).toBe(false);

    expect(
      createReportSchema.safeParse({
        placeId: VALID_PLACE_ID,
        reason: "other",
        detail: "x".repeat(501),
      }).success,
    ).toBe(false);
  });
});
