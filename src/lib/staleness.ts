import { APP_TEXT } from "@/lib/constants";

export const STALE_AFTER_DAYS = 90;
export const FEEDBACK_COOLDOWN_DAYS = 30;
export const CONFIRMATION_CONSENSUS_THRESHOLD = 3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getRecentConfirmationCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - STALE_AFTER_DAYS * MS_PER_DAY);
}

export function getFeedbackCooldownCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - FEEDBACK_COOLDOWN_DAYS * MS_PER_DAY);
}

export function getFeedbackCooldownStatus(
  lastActionAt: string | null | undefined,
  now: Date = new Date(),
): { isCoolingDown: boolean; nextEligibleDateLabel: string | null } {
  if (!lastActionAt) {
    return { isCoolingDown: false, nextEligibleDateLabel: null };
  }

  const parsed = new Date(lastActionAt);
  if (Number.isNaN(parsed.getTime())) {
    return { isCoolingDown: false, nextEligibleDateLabel: null };
  }

  const unlockAt = new Date(parsed.getTime() + FEEDBACK_COOLDOWN_DAYS * MS_PER_DAY);
  if (now.getTime() >= unlockAt.getTime()) {
    return { isCoolingDown: false, nextEligibleDateLabel: null };
  }

  return {
    isCoolingDown: true,
    nextEligibleDateLabel: formatVerifiedDate(unlockAt.toISOString()),
  };
}

export function getDaysSinceVerification(
  lastVerifiedAt: string | null | undefined,
  now: Date = new Date(),
): number | null {
  if (!lastVerifiedAt) {
    return null;
  }

  const verifiedDate = new Date(lastVerifiedAt);
  if (Number.isNaN(verifiedDate.getTime())) {
    return null;
  }

  const diffDays = Math.floor((now.getTime() - verifiedDate.getTime()) / MS_PER_DAY);
  return Math.max(0, diffDays);
}

export function isPlaceStale(
  lastVerifiedAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  const days = getDaysSinceVerification(lastVerifiedAt, now);
  if (days === null) {
    return true;
  }
  return days > STALE_AFTER_DAYS;
}

export function formatVerificationStatus(
  lastVerifiedAt: string | null | undefined,
  now: Date = new Date(),
): { label: string; isStale: boolean } {
  const days = getDaysSinceVerification(lastVerifiedAt, now);
  if (days === null) {
    return { label: APP_TEXT.neverVerified, isStale: true };
  }

  if (days > STALE_AFTER_DAYS) {
    return { label: APP_TEXT.needsRecheck, isStale: true };
  }

  if (days === 0) {
    return { label: APP_TEXT.verifiedToday, isStale: false };
  }

  if (days === 1) {
    return { label: APP_TEXT.verifiedYesterday, isStale: false };
  }

  if (days < 14) {
    return { label: APP_TEXT.verifiedDaysAgo(days), isStale: false };
  }

  const weeks = Math.floor(days / 7);
  return { label: APP_TEXT.verifiedWeeksAgo(weeks), isStale: false };
}

export function formatVerifiedDate(lastVerifiedAt: string | null | undefined): string | null {
  if (!lastVerifiedAt) {
    return null;
  }

  const verifiedDate = new Date(lastVerifiedAt);
  if (Number.isNaN(verifiedDate.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(verifiedDate);
}
