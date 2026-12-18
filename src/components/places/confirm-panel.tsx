"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Clock, Loader2, RefreshCw, ThumbsUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { submitConfirmation } from "@/actions/confirmations";
import { APP_TEXT, OUTLET_LABELS, WIFI_LABELS } from "@/lib/constants";
import type { UserConfirmationRecord } from "@/lib/places-queries";
import { formatVerifiedDate, getConfirmationCycleStatus } from "@/lib/staleness";
import { cn } from "@/lib/utils";
import { OUTLET_LEVELS, WIFI_QUALITIES } from "@/lib/validation/place";
import type { Enums } from "@/types/database";

export function ConfirmPanel({
  placeId,
  currentOutletLevel,
  currentWifiQuality,
  currentWifiSpeedMbps,
  userConfirmation,
  pendingChangeCount = 0,
  isAdmin = false,
  isAuthenticated,
}: {
  placeId: string;
  currentOutletLevel: Enums<"outlet_level">;
  currentWifiQuality: Enums<"wifi_quality">;
  currentWifiSpeedMbps: number | null;
  userConfirmation: UserConfirmationRecord | null;
  pendingChangeCount?: number;
  isAdmin?: boolean;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [isChangedFormOpen, setIsChangedFormOpen] = useState(false);
  const [outletLevel, setOutletLevel] = useState<Enums<"outlet_level">>(currentOutletLevel);
  const [wifiQuality, setWifiQuality] = useState<Enums<"wifi_quality">>(currentWifiQuality);
  const [wifiSpeedInput, setWifiSpeedInput] = useState<string>(
    currentWifiSpeedMbps !== null ? String(currentWifiSpeedMbps) : "",
  );
  const [note, setNote] = useState<string>(userConfirmation?.note ?? "");
  const [submittingVote, setSubmittingVote] = useState<Enums<"confirm_vote"> | null>(null);
  const [justCycleStartedAt, setJustCycleStartedAt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null,
  );

  const loginRedirectHref = `/login?next=${encodeURIComponent(`/places/${placeId}`)}`;
  const effectiveCycleStartedAt = userConfirmation?.cycle_started_at ?? justCycleStartedAt;
  const cycleStatus = isAdmin
    ? {
        canEdit: true,
        isInRevisionWindow: false,
        revisionRemainingMinutes: 0,
        nextEligibleDateLabel: null,
      }
    : getConfirmationCycleStatus(effectiveCycleStartedAt);
  const isCooldownActive = !cycleStatus.canEdit;

  function openChangedForm() {
    if (!isAuthenticated) {
      router.push(loginRedirectHref);
      return;
    }

    if (isCooldownActive) {
      return;
    }

    if (userConfirmation?.vote === "changed") {
      setOutletLevel(userConfirmation.observed_outlet_level ?? currentOutletLevel);
      setWifiQuality(userConfirmation.observed_wifi_quality ?? currentWifiQuality);
      setWifiSpeedInput(
        userConfirmation.observed_wifi_speed_mbps !== null
          ? String(userConfirmation.observed_wifi_speed_mbps)
          : currentWifiSpeedMbps !== null
            ? String(currentWifiSpeedMbps)
            : "",
      );
      setNote(userConfirmation.note ?? "");
    } else {
      setOutletLevel(currentOutletLevel);
      setWifiQuality(currentWifiQuality);
      setWifiSpeedInput(currentWifiSpeedMbps !== null ? String(currentWifiSpeedMbps) : "");
    }
    setFeedback(null);
    setIsChangedFormOpen((prev) => !prev);
  }

  async function handleStillCorrect() {
    if (!isAuthenticated) {
      router.push(loginRedirectHref);
      return;
    }

    if (isCooldownActive) {
      return;
    }

    setSubmittingVote("still_correct");
    setFeedback(null);

    try {
      const result = await submitConfirmation({
        placeId,
        vote: "still_correct",
      });

      if (!result.ok) {
        if (result.error.code === "UNAUTHENTICATED") {
          router.push(loginRedirectHref);
          return;
        }
        setFeedback({ type: "error", message: result.error.message });
        return;
      }

      setJustCycleStartedAt(result.data.cycleStartedAt);
      setIsChangedFormOpen(false);
      setFeedback({ type: "success", message: APP_TEXT.confirmSuccessStillCorrect });
      await queryClient.invalidateQueries({ queryKey: ["places"] });
      router.refresh();
    } catch {
      setFeedback({ type: "error", message: APP_TEXT.confirmSubmitError });
    } finally {
      setSubmittingVote(null);
    }
  }

  async function handleSubmitChanged(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAuthenticated) {
      router.push(loginRedirectHref);
      return;
    }

    if (isCooldownActive) {
      return;
    }

    const trimmedSpeed = wifiSpeedInput.trim();
    const parsedSpeed = trimmedSpeed.length > 0 ? Number(trimmedSpeed) : null;
    if (trimmedSpeed.length > 0 && !Number.isFinite(parsedSpeed)) {
      setFeedback({ type: "error", message: "Kecepatan Wifi harus berupa angka." });
      return;
    }

    setSubmittingVote("changed");
    setFeedback(null);

    try {
      const result = await submitConfirmation({
        placeId,
        vote: "changed",
        outlet_level: outletLevel,
        wifi_quality: wifiQuality,
        wifi_speed_mbps: parsedSpeed,
        note,
      });

      if (!result.ok) {
        if (result.error.code === "UNAUTHENTICATED") {
          router.push(loginRedirectHref);
          return;
        }
        setFeedback({ type: "error", message: result.error.message });
        return;
      }

      setJustCycleStartedAt(result.data.cycleStartedAt);
      setIsChangedFormOpen(false);
      setFeedback({
        type: "success",
        message:
          result.data.reviewStatus === "pending"
            ? APP_TEXT.confirmSuccessPendingReview
            : APP_TEXT.confirmSuccessChanged,
      });
      await queryClient.invalidateQueries({ queryKey: ["places"] });
      router.refresh();
    } catch {
      setFeedback({ type: "error", message: APP_TEXT.confirmSubmitError });
    } finally {
      setSubmittingVote(null);
    }
  }

  const isBusy = submittingVote !== null;
  const userVotedDate = userConfirmation ? formatVerifiedDate(userConfirmation.updated_at) : null;
  const userStatusLabel = userConfirmation
    ? userConfirmation.vote === "still_correct"
      ? APP_TEXT.confirmUserStillCorrectStatus
      : userConfirmation.review_status === "pending"
        ? APP_TEXT.confirmUserPendingStatus
        : APP_TEXT.confirmUserChangedStatus
    : null;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground">{APP_TEXT.confirmSectionTitle}</h2>
        <p className="text-sm leading-5 text-secondary-text">{APP_TEXT.confirmSectionSubtitle}</p>
      </div>

      {pendingChangeCount > 0 ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-tint px-3.5 py-2.5 text-xs font-medium text-warning"
        >
          <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{APP_TEXT.confirmPendingChangesNotice(pendingChangeCount)}</span>
        </div>
      ) : null}

      {userConfirmation && userStatusLabel ? (
        <div
          role="status"
          className="flex flex-col gap-0.5 rounded-xl border border-primary/20 bg-accent-tint px-3.5 py-2.5 text-xs text-foreground"
        >
          <span className="font-semibold text-primary">
            {userStatusLabel}
            {userVotedDate ? ` (${userVotedDate})` : ""}
          </span>
          <span className="text-secondary-text">
            {isCooldownActive
              ? APP_TEXT.confirmCooldownStatus(cycleStatus.nextEligibleDateLabel)
              : cycleStatus.isInRevisionWindow
                ? APP_TEXT.confirmRevisionWindowHint(cycleStatus.revisionRemainingMinutes)
                : APP_TEXT.confirmUpdateHint}
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          disabled={isBusy || isCooldownActive}
          onClick={() => void handleStillCorrect()}
          className={cn(
            "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors disabled:opacity-60",
            userConfirmation?.vote === "still_correct"
              ? "border-primary bg-accent-tint text-primary"
              : "border-primary bg-primary text-primary-foreground hover:opacity-90",
          )}
        >
          {submittingVote === "still_correct" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ThumbsUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{APP_TEXT.confirmStillCorrect}</span>
        </button>

        <button
          type="button"
          disabled={isBusy || isCooldownActive}
          aria-expanded={isChangedFormOpen}
          onClick={openChangedForm}
          className={cn(
            "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors disabled:opacity-60",
            isChangedFormOpen || userConfirmation?.vote === "changed"
              ? "border-primary bg-accent-tint text-primary"
              : "border-border bg-background text-foreground hover:bg-muted",
          )}
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>{APP_TEXT.confirmChanged}</span>
        </button>
      </div>

      {isChangedFormOpen ? (
        <form
          onSubmit={(event) => void handleSubmitChanged(event)}
          className="flex flex-col gap-4 rounded-xl border border-border bg-background p-4"
        >
          <h3 className="text-sm font-semibold text-foreground">
            {APP_TEXT.confirmChangedFormTitle}
          </h3>

          <div className="flex flex-col gap-2">
            <span id="confirm-outlet-label" className="text-xs font-semibold text-secondary-text">
              {APP_TEXT.confirmOutletFieldLabel}
            </span>
            <div
              role="radiogroup"
              aria-labelledby="confirm-outlet-label"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {OUTLET_LEVELS.map((level) => {
                const active = outletLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setOutletLevel(level)}
                    className={cn(
                      "inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-colors",
                      active
                        ? "border-primary bg-accent-tint text-primary"
                        : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    {OUTLET_LABELS[level]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span id="confirm-wifi-label" className="text-xs font-semibold text-secondary-text">
              {APP_TEXT.confirmWifiFieldLabel}
            </span>
            <div
              role="radiogroup"
              aria-labelledby="confirm-wifi-label"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {WIFI_QUALITIES.map((quality) => {
                const active = wifiQuality === quality;
                return (
                  <button
                    key={quality}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setWifiQuality(quality)}
                    className={cn(
                      "inline-flex min-h-[44px] items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-colors",
                      active
                        ? "border-primary bg-accent-tint text-primary"
                        : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    {WIFI_LABELS[quality]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="confirm-wifi-speed"
                className="text-xs font-semibold text-secondary-text"
              >
                {APP_TEXT.confirmWifiSpeedLabel}
              </label>
              <input
                id="confirm-wifi-speed"
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={10000}
                value={wifiSpeedInput}
                onChange={(event) => setWifiSpeedInput(event.target.value)}
                placeholder={APP_TEXT.newPlaceWifiSpeedPlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="confirm-note" className="text-xs font-semibold text-secondary-text">
                {APP_TEXT.confirmNoteLabel}
              </label>
              <input
                id="confirm-note"
                type="text"
                maxLength={300}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={APP_TEXT.confirmNotePlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-border bg-card px-3 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {submittingVote === "changed" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>
                {submittingVote === "changed"
                  ? APP_TEXT.confirmSubmitting
                  : APP_TEXT.confirmSubmitUpdate}
              </span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIsChangedFormOpen(false)}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
            >
              {APP_TEXT.confirmCancelUpdate}
            </button>
          </div>
        </form>
      ) : null}

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
            feedback.type === "error"
              ? "border-error/30 bg-error-tint text-error"
              : "border-success/30 bg-success-tint text-success",
          )}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}
    </section>
  );
}
