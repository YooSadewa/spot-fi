"use client";

import { AlertCircle, CheckCircle2, ExternalLink, Flag, Loader2, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { resolveReport } from "@/actions/admin";
import type { AdminReportItem } from "@/lib/admin-queries";
import {
  APP_TEXT,
  PLACE_STATUS_LABELS,
  REPORT_REASON_LABELS,
  REPORT_STATUS_LABELS,
} from "@/lib/constants";
import { formatVerifiedDate } from "@/lib/staleness";
import { cn } from "@/lib/utils";

function AdminReportCard({
  report,
  onHandled,
}: {
  report: AdminReportItem;
  onHandled: (id: string, status: "resolved" | "dismissed", message: string) => void;
}) {
  const router = useRouter();
  const [busyStatus, setBusyStatus] = useState<"resolved" | "dismissed" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createdDate = formatVerifiedDate(report.created_at);

  async function handleAction(status: "resolved" | "dismissed") {
    setBusyStatus(status);
    setErrorMessage(null);

    try {
      const result = await resolveReport({ reportId: report.id, status });
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }

      onHandled(
        report.id,
        status,
        `${report.placeName}: ${
          status === "resolved"
            ? APP_TEXT.adminReportResolveSuccess
            : APP_TEXT.adminReportDismissSuccess
        }`,
      );
      router.refresh();
    } catch {
      setErrorMessage(APP_TEXT.adminActionFailedError);
    } finally {
      setBusyStatus(null);
    }
  }

  const isBusy = busyStatus !== null;

  return (
    <article className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-error/30 bg-error-tint px-2.5 py-0.5 text-xs font-semibold text-error">
              {REPORT_REASON_LABELS[report.reason]}
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                report.status === "open"
                  ? "border-warning/30 bg-warning-tint text-warning"
                  : report.status === "resolved"
                    ? "border-success/30 bg-success-tint text-success"
                    : "border-border bg-muted text-secondary-text",
              )}
            >
              {REPORT_STATUS_LABELS[report.status]}
            </span>
            <span className="text-xs text-secondary-text">
              Oleh <strong className="font-semibold text-foreground">{report.reporterName}</strong>
              {createdDate ? ` · ${createdDate}` : ""}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-foreground">{report.placeName}</h2>
            {report.placeCity ? (
              <span className="text-xs text-secondary-text">({report.placeCity})</span>
            ) : null}
            {report.placeStatus ? (
              <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-secondary-text">
                {PLACE_STATUS_LABELS[report.placeStatus]}
              </span>
            ) : null}
          </div>
        </div>

        <Link
          href={`/places/${report.place_id}`}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <span>{APP_TEXT.adminReportViewPlace}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {report.detail ? (
        <p className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm leading-5 text-foreground">
          {report.detail}
        </p>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-error/30 bg-error-tint px-3.5 py-2.5 text-xs font-medium text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {report.status === "open" ? (
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleAction("resolved")}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busyStatus === "resolved" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{APP_TEXT.adminReportResolveButton}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleAction("dismissed")}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            {busyStatus === "dismissed" ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <XCircle className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{APP_TEXT.adminReportDismissButton}</span>
          </button>
        </div>
      ) : null}
    </article>
  );
}

export function ReportsQueue({
  initialReports,
  activeFilter,
}: {
  initialReports: AdminReportItem[];
  activeFilter: "open" | "all";
}) {
  const [handledIds, setHandledIds] = useState<string[]>([]);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const visibleReports =
    activeFilter === "open"
      ? initialReports.filter((report) => !handledIds.includes(report.id))
      : initialReports;

  function handleCompleted(id: string, _status: "resolved" | "dismissed", message: string) {
    setHandledIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setBannerMessage(message);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/reports"
          className={cn(
            "inline-flex min-h-[40px] items-center rounded-full border px-4 text-xs font-semibold transition-colors",
            activeFilter === "open"
              ? "border-primary bg-accent-tint text-primary"
              : "border-border bg-card text-foreground hover:bg-muted",
          )}
        >
          {APP_TEXT.adminReportsTabOpen}
        </Link>
        <Link
          href="/admin/reports?status=all"
          className={cn(
            "inline-flex min-h-[40px] items-center rounded-full border px-4 text-xs font-semibold transition-colors",
            activeFilter === "all"
              ? "border-primary bg-accent-tint text-primary"
              : "border-border bg-card text-foreground hover:bg-muted",
          )}
        >
          {APP_TEXT.adminReportsTabAll}
        </Link>
      </div>

      {bannerMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-tint px-4 py-3 text-sm font-medium text-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{bannerMessage}</span>
        </div>
      ) : null}

      {visibleReports.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <Flag className="h-8 w-8 text-secondary-text" strokeWidth={1.5} aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">
            {APP_TEXT.adminReportsEmptyTitle}
          </h2>
          <p className="max-w-md text-sm text-secondary-text">{APP_TEXT.adminReportsEmptyDesc}</p>
        </div>
      ) : (
        visibleReports.map((report) => (
          <AdminReportCard key={report.id} report={report} onHandled={handleCompleted} />
        ))
      )}
    </div>
  );
}
