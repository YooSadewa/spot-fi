"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, RefreshCw, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { reviewPendingConfirmation } from "@/actions/admin";
import { OutletLevelIndicator, WifiQualityIndicator } from "@/components/places/level-indicator";
import type { PendingConfirmationItem } from "@/lib/admin-queries";
import { APP_TEXT } from "@/lib/constants";
import { formatVerifiedDate } from "@/lib/staleness";

function PendingConfirmationCard({
  item,
  onHandled,
}: {
  item: PendingConfirmationItem;
  onHandled: (id: string, message: string) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [busyStatus, setBusyStatus] = useState<"applied" | "rejected" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const updatedDate = formatVerifiedDate(item.updated_at);

  async function handleReview(status: "applied" | "rejected") {
    setBusyStatus(status);
    setErrorMessage(null);

    try {
      const result = await reviewPendingConfirmation({
        confirmationId: item.id,
        status,
      });

      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }

      onHandled(
        item.id,
        status === "applied"
          ? `${item.placeName}: ${APP_TEXT.adminConfirmApplySuccess}`
          : `${item.placeName}: ${APP_TEXT.adminConfirmRejectSuccess}`,
      );
      if (status === "applied") {
        await queryClient.invalidateQueries({ queryKey: ["places"] });
      }
      router.refresh();
    } catch {
      setErrorMessage(APP_TEXT.adminActionFailedError);
    } finally {
      setBusyStatus(null);
    }
  }

  const isBusy = busyStatus !== null;

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-secondary-text">
            Oleh <strong className="font-semibold text-foreground">{item.reviewerName}</strong>
            {updatedDate ? ` · ${updatedDate}` : ""}
          </span>
          <h2 className="text-lg font-bold text-foreground">{item.placeName}</h2>
        </div>

        <Link
          href={`/places/${item.place_id}`}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <span>{APP_TEXT.adminReportViewPlace}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-background p-3.5">
          <span className="text-xs font-semibold text-secondary-text">
            {APP_TEXT.adminConfirmCurrentLabel}
          </span>
          {item.currentOutletLevel ? (
            <OutletLevelIndicator level={item.currentOutletLevel} />
          ) : null}
          {item.currentWifiQuality ? (
            <div className="flex flex-wrap items-center gap-2">
              <WifiQualityIndicator quality={item.currentWifiQuality} />
              {item.currentWifiSpeedMbps !== null ? (
                <span className="text-xs text-secondary-text">
                  {APP_TEXT.detailWifiSpeed(item.currentWifiSpeedMbps)}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-2.5 rounded-xl border border-primary/30 bg-accent-tint p-3.5">
          <span className="text-xs font-semibold text-primary">
            {APP_TEXT.adminConfirmProposedLabel}
          </span>
          {item.observed_outlet_level ? (
            <OutletLevelIndicator level={item.observed_outlet_level} />
          ) : null}
          {item.observed_wifi_quality ? (
            <div className="flex flex-wrap items-center gap-2">
              <WifiQualityIndicator quality={item.observed_wifi_quality} />
              {item.observed_wifi_speed_mbps !== null ? (
                <span className="text-xs text-secondary-text">
                  {APP_TEXT.detailWifiSpeed(item.observed_wifi_speed_mbps)}
                </span>
              ) : null}
            </div>
          ) : null}
          {item.note ? <p className="text-xs leading-5 text-foreground">{item.note}</p> : null}
        </div>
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

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleReview("applied")}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busyStatus === "applied" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{APP_TEXT.adminConfirmApproveButton}</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleReview("rejected")}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-error/30 bg-error-tint px-4 text-sm font-semibold text-error transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busyStatus === "rejected" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <XCircle className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{APP_TEXT.adminConfirmRejectButton}</span>
        </button>
      </div>
    </article>
  );
}

export function PendingConfirmationsQueue({
  initialItems,
}: {
  initialItems: PendingConfirmationItem[];
}) {
  const [handledIds, setHandledIds] = useState<string[]>([]);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const visibleItems = initialItems.filter((item) => !handledIds.includes(item.id));

  function handleCompleted(id: string, message: string) {
    setHandledIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setBannerMessage(message);
  }

  return (
    <div className="flex flex-col gap-4">
      {bannerMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-tint px-4 py-3 text-sm font-medium text-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{bannerMessage}</span>
        </div>
      ) : null}

      {visibleItems.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <RefreshCw className="h-8 w-8 text-secondary-text" strokeWidth={1.5} aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">
            {APP_TEXT.adminConfirmationsEmptyTitle}
          </h2>
          <p className="max-w-md text-sm text-secondary-text">
            {APP_TEXT.adminConfirmationsEmptyDesc}
          </p>
        </div>
      ) : (
        visibleItems.map((item) => (
          <PendingConfirmationCard key={item.id} item={item} onHandled={handleCompleted} />
        ))
      )}
    </div>
  );
}
