import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache, Suspense } from "react";
import { AdminPlaceTools } from "@/components/admin/admin-place-tools";
import { PlaceMiniMap } from "@/components/map/place-mini-map";
import { ConfirmPanel } from "@/components/places/confirm-panel";
import { OutletLevelIndicator, WifiQualityIndicator } from "@/components/places/level-indicator";
import { ReportDialog } from "@/components/places/report-dialog";
import { getCurrentUserProfile } from "@/lib/auth";
import { APP_TEXT, CATEGORY_LABELS, OUTLET_LABELS, WIFI_LABELS } from "@/lib/constants";
import {
  fetchPendingChangeCount,
  fetchPlaceDetail,
  fetchUserPlaceFeedback,
} from "@/lib/places-queries";
import { formatVerificationStatus, formatVerifiedDate } from "@/lib/staleness";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

const getPlaceDetail = cache(async (id: string) => {
  const supabase = await createClient();
  return fetchPlaceDetail(supabase, id);
});

export async function generateMetadata({ params }: PageProps<"/places/[id]">): Promise<Metadata> {
  const { id } = await params;
  const place = await getPlaceDetail(id).catch(() => null);

  if (!place) {
    return {
      title: `${APP_TEXT.detailNotFoundTitle} — ${APP_TEXT.brandName}`,
      description: APP_TEXT.detailNotFoundDescription,
    };
  }

  const categoryLabel = CATEGORY_LABELS[place.category];
  const outletLabel = OUTLET_LABELS[place.outlet_level];
  const wifiLabel = WIFI_LABELS[place.wifi_quality];
  const locationSuffix = place.city ? ` di ${place.city}` : "";
  const speedSuffix = place.wifi_speed_mbps !== null ? ` (${place.wifi_speed_mbps} Mbps)` : "";

  const description = `${categoryLabel}${locationSuffix} · Colokan: ${outletLabel} · Wifi: ${wifiLabel}${speedSuffix}`;

  return {
    title: `${place.name} — ${APP_TEXT.brandName}`,
    description,
    openGraph: {
      title: `${place.name} — ${APP_TEXT.brandName}`,
      description,
      type: "website",
    },
  };
}

async function PlaceDetailContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [{ userId, profile }, place] = await Promise.all([
    getCurrentUserProfile(),
    getPlaceDetail(id),
  ]);

  if (!place) {
    notFound();
  }

  const isAdmin = profile?.role === "admin";
  const supabase = await createClient();
  const [userFeedback, pendingChangeCount] = await Promise.all([
    fetchUserPlaceFeedback(supabase, place.id, userId),
    place.status === "approved" ? fetchPendingChangeCount(supabase, place.id) : Promise.resolve(0),
  ]);

  const verification = formatVerificationStatus(place.last_verified_at);
  const verifiedDateLabel = formatVerifiedDate(place.last_verified_at);
  const hasCoordinates = place.lat !== null && place.lng !== null;
  const googleMapsHref = hasCoordinates
    ? `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`
    : null;

  return (
    <div className="flex flex-col gap-5">
      {place.status === "pending" ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning-tint px-4 py-3 text-sm font-semibold text-warning"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{APP_TEXT.detailPendingBanner}</span>
        </div>
      ) : place.status === "rejected" ? (
        <div
          role="alert"
          className="flex flex-col gap-1 rounded-xl border border-error/30 bg-error-tint px-4 py-3 text-sm font-semibold text-error"
        >
          <span>{APP_TEXT.detailRejectedBanner}</span>
          {place.rejection_reason ? (
            <span className="font-normal">{place.rejection_reason}</span>
          ) : null}
        </div>
      ) : null}

      {/* Header Card */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-secondary-text">
            {CATEGORY_LABELS[place.category]}
          </span>

          <span
            role="status"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
              verification.isStale
                ? "bg-warning-tint text-warning"
                : "bg-success-tint text-success",
            )}
          >
            {verification.isStale ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{verification.label}</span>
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-2xl leading-[30px] font-bold tracking-[-0.3px] text-foreground sm:text-3xl sm:leading-9">
            {place.name}
          </h1>

          <div className="flex flex-col gap-1.5 text-sm text-secondary-text">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {[place.address, place.city].filter(Boolean).join(", ") ||
                  APP_TEXT.detailAddressEmpty}
              </span>
            </div>

            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{place.opening_hours || APP_TEXT.detailHoursEmpty}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Outlet & Wifi Conditions */}
      <section
        aria-label="Kondisi colokan dan wifi"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <span className="text-xs font-semibold tracking-wide text-secondary-text uppercase">
            {APP_TEXT.detailOutletTitle}
          </span>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xl font-semibold text-foreground">
              {OUTLET_LABELS[place.outlet_level]}
            </span>
            <OutletLevelIndicator level={place.outlet_level} />
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <span className="text-xs font-semibold tracking-wide text-secondary-text uppercase">
            {APP_TEXT.detailWifiTitle}
          </span>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xl font-semibold text-foreground">
              {WIFI_LABELS[place.wifi_quality]}
            </span>
            <WifiQualityIndicator quality={place.wifi_quality} />
          </div>
          {place.wifi_speed_mbps !== null ? (
            <p className="text-xs font-medium text-secondary-text">
              {APP_TEXT.detailWifiSpeed(place.wifi_speed_mbps)}
            </p>
          ) : null}
        </div>
      </section>

      {/* Verification & Staleness Info */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
          <h2>{APP_TEXT.detailVerificationTitle}</h2>
        </div>

        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="flex flex-col gap-0.5 rounded-xl bg-background px-3.5 py-2.5">
            <dt className="text-xs font-medium text-secondary-text">
              {APP_TEXT.detailLastVerifiedLabel}
            </dt>
            <dd className="font-semibold text-foreground">
              {verifiedDateLabel ?? APP_TEXT.detailNeverVerifiedDate}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5 rounded-xl bg-background px-3.5 py-2.5">
            <dt className="text-xs font-medium text-secondary-text">
              {APP_TEXT.detailConfirmationsLabel}
            </dt>
            <dd className="font-semibold text-foreground">
              {APP_TEXT.detailConfirmationsCount(place.recentStillCorrectCount)}
            </dd>
          </div>
        </dl>

        {verification.isStale ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-tint px-3.5 py-3 text-xs leading-5 font-medium text-warning"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{APP_TEXT.detailStaleNotice}</span>
          </div>
        ) : null}
      </section>

      {/* Contributor Notes */}
      {place.notes ? (
        <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground">{APP_TEXT.detailNotesLabel}</h2>
          <p className="text-sm leading-6 whitespace-pre-line text-secondary-text">{place.notes}</p>
        </section>
      ) : null}

      {/* Location Map & Coordinates */}
      {hasCoordinates && place.lat !== null && place.lng !== null ? (
        <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {APP_TEXT.detailCoordinatesLabel}
              </h2>
              <p className="font-mono text-xs text-secondary-text">
                {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
              </p>
            </div>

            {googleMapsHref ? (
              <a
                href={googleMapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
              >
                <span>{APP_TEXT.detailOpenGoogleMaps}</span>
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </a>
            ) : null}
          </div>

          <PlaceMiniMap lng={place.lng} lat={place.lat} name={place.name} />
        </section>
      ) : null}

      {/* Confirmation & Report Actions (only for approved public spots) */}
      {place.status === "approved" ? (
        <>
          <ConfirmPanel
            placeId={place.id}
            currentOutletLevel={place.outlet_level}
            currentWifiQuality={place.wifi_quality}
            currentWifiSpeedMbps={place.wifi_speed_mbps}
            userConfirmation={userFeedback.confirmation}
            pendingChangeCount={pendingChangeCount}
            isAdmin={isAdmin}
            isAuthenticated={Boolean(userId)}
          />

          <ReportDialog
            placeId={place.id}
            placeName={place.name}
            userOpenReport={userFeedback.openReport}
            userLatestReport={userFeedback.latestReport}
            isAdmin={isAdmin}
            isAuthenticated={Boolean(userId)}
          />
        </>
      ) : null}

      {isAdmin ? <AdminPlaceTools place={place} /> : null}
    </div>
  );
}

function PlaceDetailSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <div className="h-44 animate-pulse rounded-2xl border border-border bg-card" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
      </div>
      <div className="h-36 animate-pulse rounded-2xl border border-border bg-card" />
    </div>
  );
}

export default function PlaceDetailPage({ params }: PageProps<"/places/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6 sm:py-8">
      <div>
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-md px-2 -ml-2 text-sm font-semibold text-secondary-text transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>{APP_TEXT.backToMap}</span>
        </Link>
      </div>

      <Suspense fallback={<PlaceDetailSkeleton />}>
        <PlaceDetailContent params={params} />
      </Suspense>
    </main>
  );
}
