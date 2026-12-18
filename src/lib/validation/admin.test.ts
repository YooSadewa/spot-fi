import { describe, expect, it } from "vitest";
import {
  approvePlaceSchema,
  deletePlaceSchema,
  rejectPlaceSchema,
  resolveReportSchema,
  reviewConfirmationSchema,
  updatePlaceAdminSchema,
} from "./admin";

const VALID_ID = "00000000-0000-4000-a000-000000000001";

describe("admin validation schemas", () => {
  it("validates approvePlaceSchema and trims name/city", () => {
    const parsed = approvePlaceSchema.parse({
      placeId: VALID_ID,
      name: "  Kopi Kenangan Batam  ",
      city: "  Batam  ",
    });
    expect(parsed.name).toBe("Kopi Kenangan Batam");
    expect(parsed.city).toBe("Batam");

    expect(
      approvePlaceSchema.safeParse({
        placeId: "bad-id",
        name: "A",
      }).success,
    ).toBe(false);
  });

  it("requires rejection reason of at least 5 characters", () => {
    expect(rejectPlaceSchema.safeParse({ placeId: VALID_ID, reason: "no" }).success).toBe(false);
    expect(
      rejectPlaceSchema.safeParse({ placeId: VALID_ID, reason: "  Duplikat dengan kafe sebelah  " })
        .success,
    ).toBe(true);
  });

  it("validates updatePlaceAdminSchema, deletePlaceSchema, resolveReportSchema, reviewConfirmationSchema", () => {
    expect(
      updatePlaceAdminSchema.safeParse({
        placeId: VALID_ID,
        name: "Ruang Kerja",
        category: "coworking",
        outlet_level: "many",
        wifi_quality: "fast",
        wifi_speed_mbps: 100,
      }).success,
    ).toBe(true);

    expect(deletePlaceSchema.safeParse({ placeId: VALID_ID }).success).toBe(true);
    expect(resolveReportSchema.safeParse({ reportId: VALID_ID, status: "resolved" }).success).toBe(
      true,
    );
    expect(resolveReportSchema.safeParse({ reportId: VALID_ID, status: "open" }).success).toBe(
      false,
    );
    expect(
      reviewConfirmationSchema.safeParse({ confirmationId: VALID_ID, status: "applied" }).success,
    ).toBe(true);
    expect(
      reviewConfirmationSchema.safeParse({ confirmationId: VALID_ID, status: "pending" }).success,
    ).toBe(false);
  });
});
