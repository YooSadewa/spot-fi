import { describe, expect, it } from "vitest";
import {
  formatVerificationStatus,
  formatVerifiedDate,
  getConfirmationCycleStatus,
  getFeedbackCooldownCutoff,
  getFeedbackCooldownStatus,
  getRecentConfirmationCutoff,
  isPlaceStale,
} from "./staleness";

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

  it("computes the 90-day confirmation cutoff accurately", () => {
    expect(getRecentConfirmationCutoff(now).toISOString()).toBe("2026-09-18T12:00:00.000Z");
  });

  it("formats verified date in Indonesian or returns null", () => {
    expect(formatVerifiedDate(null)).toBeNull();
    expect(formatVerifiedDate("not-a-date")).toBeNull();
    expect(formatVerifiedDate("2026-12-14T10:00:00Z")).toBe("14 Desember 2026");
  });

  it("computes the 30-day feedback cooldown cutoff and status", () => {
    expect(getFeedbackCooldownCutoff(now).toISOString()).toBe("2026-11-17T12:00:00.000Z");

    expect(getFeedbackCooldownStatus(null, now)).toEqual({
      isCoolingDown: false,
      nextEligibleDateLabel: null,
    });
    expect(getFeedbackCooldownStatus("not-a-date", now)).toEqual({
      isCoolingDown: false,
      nextEligibleDateLabel: null,
    });
    expect(getFeedbackCooldownStatus("2026-11-17T12:00:00Z", now)).toEqual({
      isCoolingDown: false,
      nextEligibleDateLabel: null,
    });
    expect(getFeedbackCooldownStatus("2026-12-01T12:00:00Z", now)).toEqual({
      isCoolingDown: true,
      nextEligibleDateLabel: "31 Desember 2026",
    });
  });

  it("evaluates the 15-minute revision window and 30-day lock for confirmations", () => {
    expect(getConfirmationCycleStatus(null, now)).toEqual({
      canEdit: true,
      isInRevisionWindow: false,
      revisionRemainingMinutes: 0,
      nextEligibleDateLabel: null,
    });

    // 5 minutes after cycle start: inside 15-minute grace window (10 minutes left)
    expect(getConfirmationCycleStatus("2026-12-17T11:55:00Z", now)).toEqual({
      canEdit: true,
      isInRevisionWindow: true,
      revisionRemainingMinutes: 10,
      nextEligibleDateLabel: "16 Januari 2027",
    });

    // Exactly at 15 minutes: still editable with >= 1 minute remaining display
    expect(getConfirmationCycleStatus("2026-12-17T11:45:00Z", now)).toEqual({
      canEdit: true,
      isInRevisionWindow: true,
      revisionRemainingMinutes: 1,
      nextEligibleDateLabel: "16 Januari 2027",
    });

    // 16 minutes after cycle start: locked until 30 days later
    expect(getConfirmationCycleStatus("2026-12-17T11:44:00Z", now)).toEqual({
      canEdit: false,
      isInRevisionWindow: false,
      revisionRemainingMinutes: 0,
      nextEligibleDateLabel: "16 Januari 2027",
    });

    // Past 30 days: unlocked for a new cycle
    expect(getConfirmationCycleStatus("2026-11-17T12:00:00Z", now)).toEqual({
      canEdit: true,
      isInRevisionWindow: false,
      revisionRemainingMinutes: 0,
      nextEligibleDateLabel: null,
    });
  });
});
