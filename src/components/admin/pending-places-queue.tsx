"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Inbox,
  Loader2,
  MapPin,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { approvePlace, rejectPlace } from "@/actions/admin";
import { PlaceMiniMap } from "@/components/map/place-mini-map";
import { OutletLevelIndicator, WifiQualityIndicator } from "@/components/places/level-indicator";
import type { PendingPlaceItem } from "@/lib/admin-queries";
import { APP_TEXT, CATEGORY_LABELS } from "@/lib/constants";
import { formatVerifiedDate } from "@/lib/staleness";

function PendingPlaceCard({
  place,
  onHandled,
}: {
  place: PendingPlaceItem;
  onHandled: (id: string, message: string) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [nameInput, setNameInput] = useState(place.name);
  const [cityInput, setCityInput] = useState(place.city ?? "");
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [busyAction, setBusyAction] = useState<"approve" | "reject" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submittedDate = formatVerifiedDate(place.created_at);

  async function handleApprove() {
    setBusyAction("approve");
    setErrorMessage(null);
    try {
      const result = await approvePlace({
        placeId: place.id,
        name: nameInput,
        city: cityInput.trim() || null,
      });

      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }

      onHandled(place.id, `${nameInput.trim()}: ${APP_TEXT.adminApproveSuccess}`);
      await queryClient.invalidateQueries({ queryKey: ["places"] });
      router.refresh();
    } catch {
      setErrorMessage(APP_TEXT.adminActionFailedError);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleReject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyAction("reject");
    setErrorMessage(null);
    try {
      const result = await rejectPlace({
        placeId: place.id,
        reason: rejectReason,
      });

      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }

      onHandled(place.id, `${place.name}: ${APP_TEXT.adminRejectSuccess}`);
      router.refresh();
    } catch {
      setErrorMessage(APP_TEXT.adminActionFailedError);
    } finally {
      setBusyAction(null);
    }
  }

  const isBusy = busyAction !== null;

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
              {CATEGORY_LABELS[place.category]}
            </span>
            <span className="text-xs text-secondary-text">
              {APP_TEXT.adminSubmittedBy}:{" "}
              <strong className="font-semibold text-foreground">{place.submitterName}</strong>
              {submittedDate ? ` · ${submittedDate}` : ""}
            </span>
          </div>
          <h2 className="text-lg font-bold text-foreground">{place.name}</h2>
        </div>

        <Link
          href={`/places/${place.id}`}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
        >
          <span>{APP_TEXT.adminReportViewPlace}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {place.lat !== null && place.lng !== null ? (
        <PlaceMiniMap lng={place.lng} lat={place.lat} name={place.name} />
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label
            htmlFor={`admin-place-name-${place.id}`}
            className="text-xs font-semibold text-secondary-text"
          >
            {APP_TEXT.adminPlaceNameLabel}
          </label>
          <input
            id={`admin-place-name-${place.id}`}
            type="text"
            maxLength={120}
            value={nameInput}
            onChange={(event) => setNameInput(event.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={`admin-place-city-${place.id}`}
            className="text-xs font-semibold text-secondary-text"
          >
            {APP_TEXT.adminPlaceCityLabel}
          </label>
          <input
            id={`admin-place-city-${place.id}`}
            type="text"
            maxLength={120}
            value={cityInput}
            onChange={(event) => setCityInput(event.target.value)}
            placeholder={APP_TEXT.adminPlaceCityPlaceholder}
            className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-background p-3.5 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-secondary-text">
            {APP_TEXT.detailOutletTitle}
          </span>
          <OutletLevelIndicator level={place.outlet_level} />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-secondary-text">
            {APP_TEXT.detailWifiTitle}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <WifiQualityIndicator quality={place.wifi_quality} />
            {place.wifi_speed_mbps !== null ? (
              <span className="text-xs text-secondary-text">
                {APP_TEXT.detailWifiSpeed(place.wifi_speed_mbps)}
              </span>
            ) : null}
          </div>
        </div>
        {place.address ? (
          <div className="flex items-start gap-1.5 text-xs text-secondary-text sm:col-span-2">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{place.address}</span>
          </div>
        ) : null}
        {place.opening_hours ? (
          <div className="flex items-center gap-1.5 text-xs text-secondary-text sm:col-span-2">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{place.opening_hours}</span>
          </div>
        ) : null}
        {place.notes ? (
          <p className="text-xs leading-5 text-foreground sm:col-span-2">{place.notes}</p>
        ) : null}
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
          onClick={() => void handleApprove()}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busyAction === "approve" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {busyAction === "approve" ? APP_TEXT.adminApprovingButton : APP_TEXT.adminApproveButton}
          </span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          aria-expanded={isRejectOpen}
          onClick={() => {
            setErrorMessage(null);
            setIsRejectOpen((prev) => !prev);
          }}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-error/30 bg-error-tint px-4 text-sm font-semibold text-error transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <XCircle className="h-4 w-4" aria-hidden="true" />
          <span>{APP_TEXT.adminRejectButton}</span>
        </button>
      </div>

      {isRejectOpen ? (
        <form
          onSubmit={(event) => void handleReject(event)}
          className="flex flex-col gap-3 rounded-xl border border-error/30 bg-background p-4"
        >
          <label
            htmlFor={`admin-reject-reason-${place.id}`}
            className="text-xs font-semibold text-foreground"
          >
            {APP_TEXT.adminRejectReasonLabel}
          </label>
          <textarea
            id={`admin-reject-reason-${place.id}`}
            rows={2}
            required
            minLength={5}
            maxLength={500}
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            placeholder={APP_TEXT.adminRejectReasonPlaceholder}
            className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-error px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {busyAction === "reject" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>
                {busyAction === "reject"
                  ? APP_TEXT.adminRejectingButton
                  : APP_TEXT.adminRejectConfirmButton}
              </span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIsRejectOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-60"
            >
              {APP_TEXT.reportCancelLabel}
            </button>
          </div>
        </form>
      ) : null}
    </article>
  );
}

export function PendingPlacesQueue({ initialPlaces }: { initialPlaces: PendingPlaceItem[] }) {
  const [handledIds, setHandledIds] = useState<string[]>([]);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const visiblePlaces = initialPlaces.filter((place) => !handledIds.includes(place.id));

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

      {visiblePlaces.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <Inbox className="h-8 w-8 text-secondary-text" strokeWidth={1.5} aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">
            {APP_TEXT.adminPlacesEmptyTitle}
          </h2>
          <p className="max-w-md text-sm text-secondary-text">{APP_TEXT.adminPlacesEmptyDesc}</p>
        </div>
      ) : (
        visiblePlaces.map((place) => (
          <PendingPlaceCard key={place.id} place={place} onHandled={handleCompleted} />
        ))
      )}
    </div>
  );
}
