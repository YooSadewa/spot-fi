import { describe, expect, it } from "vitest";
import { formatVerificationStatus, isPlaceStale } from "./staleness";

describe("staleness", () => {
  const now = new Date("2026-12-17T12:00:00Z");

  it("marks null or >90 days as stale", () => {
    expect(isPlaceStale(null, now)).toBe(true);
    expect(isPlaceStale(undefined, now)).toBe(true);
    expect(isPlaceStale("2026-09-17T11:59:59Z", now)).toBe(true); // 91 days
    expect(isPlaceStale("2026-09-18T12:00:00Z", now)).toBe(false); // exactly 90 days
    expect(isPlaceStale("2026-12-15T12:00:00Z", now)).toBe(false); // 2 days
  });

  it("formats verification status in Indonesian", () => {
    expect(formatVerificationStatus("2026-12-17T08:00:00Z", now)).toEqual({
      label: "Diverifikasi hari ini",
      isStale: false,
    });
    expect(formatVerificationStatus("2026-12-16T08:00:00Z", now)).toEqual({
      label: "Diverifikasi kemarin",
      isStale: false,
    });
    expect(formatVerificationStatus("2026-12-14T08:00:00Z", now)).toEqual({
      label: "Diverifikasi 3 hari lalu",
      isStale: false,
    });
    expect(formatVerificationStatus("2026-11-26T08:00:00Z", now)).toEqual({
      label: "Diverifikasi 3 minggu lalu",
      isStale: false,
    });
    expect(formatVerificationStatus("2026-08-01T08:00:00Z", now)).toEqual({
      label: "Perlu dicek ulang",
      isStale: true,
    });
  });
});
