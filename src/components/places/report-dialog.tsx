"use client";

import { AlertCircle, CheckCircle2, Clock, Flag, Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createReport } from "@/actions/reports";
import { APP_TEXT, REPORT_REASON_LABELS } from "@/lib/constants";
import type { UserLatestReportRecord, UserOpenReportRecord } from "@/lib/places-queries";
import { getFeedbackCooldownStatus } from "@/lib/staleness";
import { cn } from "@/lib/utils";
import { REPORT_REASONS } from "@/lib/validation/report";
import type { Enums } from "@/types/database";

export function ReportDialog({
  placeId,
  placeName,
  userOpenReport,
  userLatestReport = null,
  isAdmin = false,
  isAuthenticated,
}: {
  placeId: string;
  placeName: string;
  userOpenReport: UserOpenReportRecord | null;
  userLatestReport?: UserLatestReportRecord | null;
  isAdmin?: boolean;
  isAuthenticated: boolean;
}) {
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState<Enums<"report_reason">>("wrong_info");
  const [detail, setDetail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedReason, setSubmittedReason] = useState<Enums<"report_reason"> | null>(
    userOpenReport?.reason ?? null,
  );
  const [justSubmittedAt, setJustSubmittedAt] = useState<string | null>(null);

  const loginRedirectHref = `/login?next=${encodeURIComponent(`/places/${placeId}`)}`;
  const lastReportAt = userLatestReport?.created_at ?? justSubmittedAt;
  const cooldown = isAdmin
    ? { isCoolingDown: false, nextEligibleDateLabel: null }
    : getFeedbackCooldownStatus(lastReportAt);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        setIsOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting]);

  function handleOpenDialog() {
    if (!isAuthenticated) {
      router.push(loginRedirectHref);
      return;
    }

    setErrorMessage(null);
    setIsOpen(true);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAuthenticated) {
      router.push(loginRedirectHref);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await createReport({
        placeId,
        reason,
        detail,
      });

      if (!result.ok) {
        if (result.error.code === "UNAUTHENTICATED") {
          router.push(loginRedirectHref);
          return;
        }
        setErrorMessage(result.error.message);
        return;
      }

      setSubmittedReason(reason);
      setJustSubmittedAt(new Date().toISOString());
      setDetail("");
      setIsOpen(false);
      router.refresh();
    } catch {
      setErrorMessage(APP_TEXT.reportSubmitError);
    } finally {
      setIsSubmitting(false);
    }
  }

  const activeOpenReason = userOpenReport?.reason ?? submittedReason;

  if (activeOpenReason) {
    return (
      <div
        role="status"
        className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-4 py-3.5 text-sm text-secondary-text"
      >
        <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          {APP_TEXT.reportOpenStatusMessage} ({REPORT_REASON_LABELS[activeOpenReason]})
        </span>
      </div>
    );
  }

  if (cooldown.isCoolingDown) {
    return (
      <div
        role="status"
        className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-4 py-3.5 text-sm text-secondary-text"
      >
        <Clock className="h-4 w-4 shrink-0 text-secondary-text" aria-hidden="true" />
        <span>{APP_TEXT.reportCooldownStatusMessage(cooldown.nextEligibleDateLabel)}</span>
      </div>
    );
  }

  return (
    <>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleOpenDialog}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-secondary-text transition-colors hover:bg-muted hover:text-foreground"
        >
          <Flag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>{APP_TEXT.reportButtonLabel}</span>
        </button>
      </div>

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-0 sm:items-center sm:p-4"
          onClick={() => {
            if (!isSubmitting) setIsOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-dialog-title"
            className="flex w-full flex-col gap-4 rounded-t-[20px] border border-border bg-card p-5 text-card-foreground shadow-[0_-4px_24px_rgba(17,17,17,0.16)] sm:max-w-md sm:rounded-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 id="report-dialog-title" className="text-lg font-semibold text-foreground">
                  {APP_TEXT.reportDialogTitle}
                </h2>
                <p className="text-xs leading-5 text-secondary-text">
                  {placeName} — {APP_TEXT.reportDialogSubtitle}
                </p>
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsOpen(false)}
                aria-label={APP_TEXT.closeLabel}
                className="-mt-1 -mr-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-secondary-text hover:bg-muted"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <span id="report-reason-label" className="text-xs font-semibold text-foreground">
                  {APP_TEXT.reportReasonLabel}
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="report-reason-label"
                  className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                >
                  {REPORT_REASONS.map((option) => {
                    const active = reason === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setReason(option)}
                        className={cn(
                          "inline-flex min-h-[44px] items-center justify-start rounded-xl border px-3.5 text-sm font-semibold transition-colors",
                          active
                            ? "border-primary bg-accent-tint text-primary"
                            : "border-border bg-background text-foreground hover:bg-muted",
                        )}
                      >
                        {REPORT_REASON_LABELS[option]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="report-detail" className="text-xs font-semibold text-foreground">
                  {APP_TEXT.reportDetailLabel}
                </label>
                <textarea
                  id="report-detail"
                  rows={3}
                  maxLength={500}
                  value={detail}
                  onChange={(event) => setDetail(event.target.value)}
                  placeholder={APP_TEXT.reportDetailPlaceholder}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
                />
              </div>

              {errorMessage ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-error/30 bg-error-tint px-3.5 py-2.5 text-xs font-medium text-error"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-2 sm:flex-row-reverse">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>
                    {isSubmitting ? APP_TEXT.reportSubmittingLabel : APP_TEXT.reportSubmitLabel}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsOpen(false)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
                >
                  {APP_TEXT.reportCancelLabel}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
