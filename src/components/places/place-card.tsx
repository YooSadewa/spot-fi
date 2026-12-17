"use client";

import { AlertTriangle, CheckCircle2, MapPinOff, Plus, X } from "lucide-react";
import Link from "next/link";
import { OutletLevelIndicator, WifiQualityIndicator } from "@/components/places/level-indicator";
import { APP_TEXT, CATEGORY_LABELS } from "@/lib/constants";
import type { MapPlace } from "@/lib/places-queries";
import { formatVerificationStatus } from "@/lib/staleness";
import { cn } from "@/lib/utils";

export function PlaceSummaryCard({
  place,
  selected,
  onSelect,
}: {
  place: MapPlace;
  selected: boolean;
  onSelect: () => void;
}) {
  const verification = formatVerificationStatus(place.last_verified_at);

  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-2xl bg-card p-4 transition-colors duration-150",
        selected
          ? "border-2 border-primary"
          : "border border-border hover:border-secondary-text/60",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex w-full flex-col gap-2 text-left focus-visible:outline-none"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg leading-6 font-semibold tracking-[-0.1px] text-foreground">
            {place.name}
          </h2>
          <span className="shrink-0 rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-semibold text-secondary-text">
            {CATEGORY_LABELS[place.category]}
          </span>
        </div>

        <div className="flex items-center gap-4 pt-1">
          <OutletLevelIndicator level={place.outlet_level} />
          <WifiQualityIndicator quality={place.wifi_quality} />
        </div>
      </button>

      <div className="mt-1 flex items-center justify-between border-t border-border pt-2">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-xs font-semibold",
            verification.isStale ? "text-warning" : "text-success",
          )}
        >
          {verification.isStale ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{verification.label}</span>
        </span>

        <Link
          href={`/places/${place.id}`}
          className="inline-flex min-h-[48px] items-center px-2 text-sm font-semibold text-primary transition-opacity duration-150 hover:opacity-80"
        >
          {APP_TEXT.viewDetail}
        </Link>
      </div>
    </article>
  );
}

export function PlacePopupContent({ place }: { place: MapPlace }) {
  const verification = formatVerificationStatus(place.last_verified_at);

  return (
    <div className="flex min-w-[240px] max-w-[280px] flex-col gap-2.5 p-1 text-foreground">
      <div className="flex items-start justify-between gap-2 pr-4">
        <h3 className="text-base leading-6 font-semibold text-foreground">{place.name}</h3>
        <span className="shrink-0 rounded-full border border-border bg-background px-2 py-0.5 text-xs font-semibold text-secondary-text">
          {CATEGORY_LABELS[place.category]}
        </span>
      </div>

      <div className="flex items-center gap-4">
        <OutletLevelIndicator level={place.outlet_level} />
        <WifiQualityIndicator quality={place.wifi_quality} />
      </div>

      <div className="flex items-center justify-between border-t border-border pt-2">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
            verification.isStale ? "bg-warning-tint text-warning" : "bg-success-tint text-success",
          )}
        >
          {verification.isStale ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{verification.label}</span>
        </span>

        <Link
          href={`/places/${place.id}`}
          className="inline-flex min-h-[48px] items-center px-2 text-sm font-semibold text-primary hover:opacity-80"
        >
          {APP_TEXT.viewDetail}
        </Link>
      </div>
    </div>
  );
}

export function PlaceBottomSheet({ place, onClose }: { place: MapPlace; onClose: () => void }) {
  const verification = formatVerificationStatus(place.last_verified_at);

  return (
    <section
      aria-labelledby="spot-sheet-title"
      className="w-full rounded-t-[20px] border-t border-border bg-card px-4 pt-3 pb-6 text-card-foreground shadow-[0_-4px_20px_rgba(17,17,17,0.08)]"
    >
      <div className="flex justify-center pb-3" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-border" />
      </div>

      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="spot-sheet-title"
              className="text-xl leading-[26px] font-semibold tracking-[-0.2px] text-foreground"
            >
              {place.name}
            </h2>
            <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs font-semibold text-secondary-text">
              {CATEGORY_LABELS[place.category]}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <OutletLevelIndicator level={place.outlet_level} />
            <WifiQualityIndicator quality={place.wifi_quality} />
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={APP_TEXT.closeLabel}
          className="-mt-1 -mr-1 inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-full border border-border bg-background text-foreground transition-colors duration-150 hover:bg-muted"
        >
          <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
        <span
          role="status"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
            verification.isStale ? "bg-warning-tint text-warning" : "bg-success-tint text-success",
          )}
        >
          {verification.isStale ? (
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          )}
          <span>{verification.label}</span>
        </span>

        <Link
          href={`/places/${place.id}`}
          className="inline-flex min-h-[48px] items-center justify-center px-2 text-sm font-semibold text-primary transition-opacity duration-150 hover:opacity-80"
        >
          {APP_TEXT.viewDetail}
        </Link>
      </div>
    </section>
  );
}

export function EmptyAreaCard({ className }: { className?: string }) {
  return (
    <section
      aria-labelledby="empty-area-title"
      className={cn(
        "flex flex-col items-center rounded-t-[20px] border-t border-border bg-card px-6 pt-4 pb-6 text-center text-card-foreground shadow-[0_-4px_20px_rgba(17,17,17,0.08)] md:rounded-2xl md:border md:shadow-none",
        className,
      )}
    >
      <div className="mb-4 flex justify-center md:hidden" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-border" />
      </div>

      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-border bg-background">
        <MapPinOff className="h-6 w-6 text-secondary-text" strokeWidth={1.75} aria-hidden="true" />
      </div>

      <h2
        id="empty-area-title"
        className="mb-1 text-xl leading-[26px] font-semibold tracking-[-0.2px] text-foreground"
      >
        {APP_TEXT.emptyTitle}
      </h2>
      <p className="mb-5 text-base leading-6 text-secondary-text">{APP_TEXT.emptySubtitle}</p>

      <Link
        href="/places/new"
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground transition-all duration-150 hover:opacity-90 active:scale-[0.99]"
      >
        <Plus className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        <span>{APP_TEXT.addSpot}</span>
      </Link>
    </section>
  );
}
