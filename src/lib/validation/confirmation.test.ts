import { describe, expect, it } from "vitest";
import { submitConfirmationSchema } from "./confirmation";

const VALID_PLACE_ID = "00000000-0000-4000-a000-000000000001";

describe("submitConfirmationSchema", () => {
  it("accepts still_correct without observed fields", () => {
    const parsed = submitConfirmationSchema.safeParse({
      placeId: VALID_PLACE_ID,
      vote: "still_correct",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects changed vote when no new outlet, wifi, or speed value is provided", () => {
    const parsed = submitConfirmationSchema.safeParse({
      placeId: VALID_PLACE_ID,
      vote: "changed",
      note: "Cuma catatan",
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts changed vote when at least one observed condition is provided", () => {
    const parsed = submitConfirmationSchema.safeParse({
      placeId: VALID_PLACE_ID,
      vote: "changed",
      outlet_level: "few",
      wifi_quality: "slow",
      wifi_speed_mbps: 12,
      note: "Colokan dikurangi",
    });
    expect(parsed.success).toBe(true);
  });
});
