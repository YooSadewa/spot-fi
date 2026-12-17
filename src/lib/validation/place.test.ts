import { describe, expect, it } from "vitest";
import { createPlaceSchema, normalizeOptionalText } from "./place";

const VALID_INPUT = {
  name: "Kopi Ruang Batam Centre",
  category: "cafe" as const,
  address: "Jl. Raja M. Tahir No. 12",
  opening_hours: "08:00 - 22:00",
  lat: 1.1304,
  lng: 104.0532,
  outlet_level: "many" as const,
  wifi_quality: "fast" as const,
  wifi_speed_mbps: 75,
  notes: "Colokan di setiap meja.",
};

describe("createPlaceSchema", () => {
  it("accepts valid place input and trims strings", () => {
    const parsed = createPlaceSchema.safeParse({
      ...VALID_INPUT,
      name: "  Kopi Ruang  ",
      address: "  Batam Kota  ",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Kopi Ruang");
      expect(parsed.data.address).toBe("Batam Kota");
    }
  });

  it("rejects short names, out-of-range coordinates, and invalid wifi speed", () => {
    expect(createPlaceSchema.safeParse({ ...VALID_INPUT, name: "A" }).success).toBe(false);
    expect(createPlaceSchema.safeParse({ ...VALID_INPUT, lat: 95 }).success).toBe(false);
    expect(createPlaceSchema.safeParse({ ...VALID_INPUT, lng: 185 }).success).toBe(false);
    expect(createPlaceSchema.safeParse({ ...VALID_INPUT, wifi_speed_mbps: -5 }).success).toBe(
      false,
    );
    expect(createPlaceSchema.safeParse({ ...VALID_INPUT, wifi_speed_mbps: 10001 }).success).toBe(
      false,
    );
  });

  it("normalizes blank optional text to null", () => {
    expect(normalizeOptionalText("")).toBeNull();
    expect(normalizeOptionalText("   ")).toBeNull();
    expect(normalizeOptionalText(undefined)).toBeNull();
    expect(normalizeOptionalText("  Jl. Sudirman  ")).toBe("Jl. Sudirman");
  });
});
