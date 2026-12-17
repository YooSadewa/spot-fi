"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, AlertTriangle, CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { createPlace } from "@/actions/places";
import { LocationPicker } from "@/components/places/location-picker";
import { APP_TEXT, CATEGORY_LABELS, OUTLET_LABELS, WIFI_LABELS } from "@/lib/constants";
import { findSimilarPlaces, type SimilarPlaceCandidate } from "@/lib/places-queries";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  createPlaceSchema,
  OUTLET_LEVELS,
  PLACE_CATEGORIES,
  WIFI_QUALITIES,
  type CreatePlaceInput,
} from "@/lib/validation/place";

export function NewPlaceForm({
  defaultCoords,
}: {
  defaultCoords: { lng: number; lat: number };
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [submitPhase, setSubmitPhase] = useState<
    "idle" | "checking_duplicates" | "submitting"
  >("idle");
  const [duplicateCandidates, setDuplicateCandidates] = useState<SimilarPlaceCandidate[]>([]);
  const [pendingValues, setPendingValues] = useState<CreatePlaceInput | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdPlaceId, setCreatedPlaceId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreatePlaceInput>({
    resolver: zodResolver(createPlaceSchema),
    defaultValues: {
      name: "",
      category: "cafe",
      address: "",
      opening_hours: "",
      lat: defaultCoords.lat,
      lng: defaultCoords.lng,
      outlet_level: "enough",
      wifi_quality: "ok",
      wifi_speed_mbps: null,
      notes: "",
    },
  });

  const lat = useWatch({ control, name: "lat" });
  const lng = useWatch({ control, name: "lng" });
  const selectedCategory = useWatch({ control, name: "category" });
  const selectedOutlet = useWatch({ control, name: "outlet_level" });
  const selectedWifi = useWatch({ control, name: "wifi_quality" });

  const handleLocationChange = useCallback(
    (coords: { lng: number; lat: number }) => {
      setValue("lat", coords.lat, { shouldValidate: true });
      setValue("lng", coords.lng, { shouldValidate: true });
      setDuplicateCandidates([]);
      setPendingValues(null);
    },
    [setValue],
  );

  const executeCreatePlace = useCallback(
    async (values: CreatePlaceInput) => {
      setSubmitPhase("submitting");
      setServerError(null);

      try {
        const result = await createPlace(values);
        if (!result.ok) {
          if (result.error.code === "UNAUTHENTICATED") {
            router.push("/login?next=/places/new");
            return;
          }
          setServerError(result.error.message);
          return;
        }

        setDuplicateCandidates([]);
        setPendingValues(null);
        setCreatedPlaceId(result.data.id);
      } catch {
        setServerError(APP_TEXT.newPlaceSubmitError);
      } finally {
        setSubmitPhase("idle");
      }
    },
    [router],
  );

  const onFormSubmit = handleSubmit(async (values) => {
    setServerError(null);
    setSubmitPhase("checking_duplicates");

    try {
      const candidates = await findSimilarPlaces(supabase, {
        name: values.name,
        lng: values.lng,
        lat: values.lat,
      });

      if (candidates.length > 0) {
        setDuplicateCandidates(candidates);
        setPendingValues(values);
        setSubmitPhase("idle");
        return;
      }
    } catch {
      // Non-fatal: continue submission if similarity RPC fails transiently.
    }

    await executeCreatePlace(values);
  });

  function handleAddAnother() {
    setCreatedPlaceId(null);
    setDuplicateCandidates([]);
    setPendingValues(null);
    setServerError(null);
    reset({
      name: "",
      category: "cafe",
      address: "",
      opening_hours: "",
      lat: defaultCoords.lat,
      lng: defaultCoords.lng,
      outlet_level: "enough",
      wifi_quality: "ok",
      wifi_speed_mbps: null,
      notes: "",
    });
  }

  if (createdPlaceId) {
    return (
      <section
        role="status"
        className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card px-6 py-10 text-center"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success-tint text-success">
          <CheckCircle2 className="h-7 w-7" strokeWidth={2} aria-hidden="true" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-xl leading-[26px] font-semibold text-foreground">
            {APP_TEXT.newPlaceSuccessTitle}
          </h2>
          <p className="max-w-md text-sm leading-6 text-secondary-text">
            {APP_TEXT.newPlaceSuccessSubtitle}
          </p>
        </div>

        <div className="mt-2 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
          <Link
            href={`/places/${createdPlaceId}`}
            className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            {APP_TEXT.newPlaceSuccessViewDetail}
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center rounded-md border border-border bg-background px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            {APP_TEXT.backToMap}
          </Link>
          <button
            type="button"
            onClick={handleAddAnother}
            className="inline-flex min-h-[48px] items-center justify-center rounded-md px-4 text-sm font-semibold text-primary transition-opacity hover:opacity-80"
          >
            {APP_TEXT.newPlaceSuccessAddAnother}
          </button>
        </div>
      </section>
    );
  }

  const isBusy = submitPhase !== "idle";

  return (
    <form onSubmit={onFormSubmit} noValidate className="flex flex-col gap-5">
      {/* Location Picker Card */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground">
          {APP_TEXT.newPlaceLocationLabel}
        </h2>
        <LocationPicker lat={lat} lng={lng} onChange={handleLocationChange} />
        {(errors.lat || errors.lng) && (
          <p role="alert" className="text-xs font-medium text-error">
            {errors.lat?.message ?? errors.lng?.message}
          </p>
        )}
      </section>

      {/* Main Details Card */}
      <section className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5">
        {/* Place Name */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="place-name" className="text-sm font-semibold text-foreground">
            {APP_TEXT.newPlaceNameLabel} <span className="text-error">*</span>
          </label>
          <input
            id="place-name"
            type="text"
            maxLength={120}
            placeholder={APP_TEXT.newPlaceNamePlaceholder}
            aria-invalid={Boolean(errors.name)}
            {...register("name", {
              onChange: () => {
                if (duplicateCandidates.length > 0) {
                  setDuplicateCandidates([]);
                  setPendingValues(null);
                }
              },
            })}
            className={cn(
              "min-h-[48px] w-full rounded-xl border bg-background px-3.5 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none",
              errors.name ? "border-error" : "border-border",
            )}
          />
          {errors.name ? (
            <p role="alert" className="text-xs font-medium text-error">
              {errors.name.message}
            </p>
          ) : null}
        </div>

        {/* Category */}
        <div className="flex flex-col gap-2">
          <span id="category-label" className="text-sm font-semibold text-foreground">
            {APP_TEXT.newPlaceCategoryLabel} <span className="text-error">*</span>
          </span>
          <div
            role="radiogroup"
            aria-labelledby="category-label"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {PLACE_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setValue("category", category, { shouldValidate: true })}
                  className={cn(
                    "inline-flex min-h-[48px] items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-colors",
                    active
                      ? "border-primary bg-accent-tint text-primary"
                      : "border-border bg-background text-foreground hover:bg-muted",
                  )}
                >
                  {CATEGORY_LABELS[category]}
                </button>
              );
            })}
          </div>
          {errors.category ? (
            <p role="alert" className="text-xs font-medium text-error">
              {errors.category.message}
            </p>
          ) : null}
        </div>

        {/* Outlet Level */}
        <div className="flex flex-col gap-2">
          <span id="outlet-label" className="text-sm font-semibold text-foreground">
            {APP_TEXT.newPlaceOutletLabel} <span className="text-error">*</span>
          </span>
          <div
            role="radiogroup"
            aria-labelledby="outlet-label"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {OUTLET_LEVELS.map((level) => {
              const active = selectedOutlet === level;
              return (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setValue("outlet_level", level, { shouldValidate: true })}
                  className={cn(
                    "inline-flex min-h-[48px] items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-colors",
                    active
                      ? "border-primary bg-accent-tint text-primary"
                      : "border-border bg-background text-foreground hover:bg-muted",
                  )}
                >
                  {OUTLET_LABELS[level]}
                </button>
              );
            })}
          </div>
          {errors.outlet_level ? (
            <p role="alert" className="text-xs font-medium text-error">
              {errors.outlet_level.message}
            </p>
          ) : null}
        </div>

        {/* Wifi Quality */}
        <div className="flex flex-col gap-2">
          <span id="wifi-label" className="text-sm font-semibold text-foreground">
            {APP_TEXT.newPlaceWifiLabel} <span className="text-error">*</span>
          </span>
          <div
            role="radiogroup"
            aria-labelledby="wifi-label"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
          >
            {WIFI_QUALITIES.map((quality) => {
              const active = selectedWifi === quality;
              return (
                <button
                  key={quality}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setValue("wifi_quality", quality, { shouldValidate: true })}
                  className={cn(
                    "inline-flex min-h-[48px] items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-colors",
                    active
                      ? "border-primary bg-accent-tint text-primary"
                      : "border-border bg-background text-foreground hover:bg-muted",
                  )}
                >
                  {WIFI_LABELS[quality]}
                </button>
              );
            })}
          </div>
          {errors.wifi_quality ? (
            <p role="alert" className="text-xs font-medium text-error">
              {errors.wifi_quality.message}
            </p>
          ) : null}
        </div>

        {/* Optional Fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="wifi-speed" className="text-sm font-semibold text-foreground">
              {APP_TEXT.newPlaceWifiSpeedLabel}
            </label>
            <input
              id="wifi-speed"
              type="number"
              inputMode="decimal"
              step="any"
              min={0}
              max={10000}
              placeholder={APP_TEXT.newPlaceWifiSpeedPlaceholder}
              aria-invalid={Boolean(errors.wifi_speed_mbps)}
              {...register("wifi_speed_mbps", {
                setValueAs: (value: unknown) => {
                  if (value === "" || value === null || value === undefined) {
                    return null;
                  }
                  const parsed = Number(value);
                  return parsed;
                },
              })}
              className={cn(
                "min-h-[48px] w-full rounded-xl border bg-background px-3.5 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none",
                errors.wifi_speed_mbps ? "border-error" : "border-border",
              )}
            />
            {errors.wifi_speed_mbps ? (
              <p role="alert" className="text-xs font-medium text-error">
                {errors.wifi_speed_mbps.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="opening-hours" className="text-sm font-semibold text-foreground">
              {APP_TEXT.newPlaceHoursLabel}
            </label>
            <input
              id="opening-hours"
              type="text"
              maxLength={200}
              placeholder={APP_TEXT.newPlaceHoursPlaceholder}
              aria-invalid={Boolean(errors.opening_hours)}
              {...register("opening_hours")}
              className={cn(
                "min-h-[48px] w-full rounded-xl border bg-background px-3.5 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none",
                errors.opening_hours ? "border-error" : "border-border",
              )}
            />
            {errors.opening_hours ? (
              <p role="alert" className="text-xs font-medium text-error">
                {errors.opening_hours.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="place-address" className="text-sm font-semibold text-foreground">
            {APP_TEXT.newPlaceAddressLabel}
          </label>
          <input
            id="place-address"
            type="text"
            maxLength={300}
            placeholder={APP_TEXT.newPlaceAddressPlaceholder}
            aria-invalid={Boolean(errors.address)}
            {...register("address")}
            className={cn(
              "min-h-[48px] w-full rounded-xl border bg-background px-3.5 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none",
              errors.address ? "border-error" : "border-border",
            )}
          />
          {errors.address ? (
            <p role="alert" className="text-xs font-medium text-error">
              {errors.address.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="place-notes" className="text-sm font-semibold text-foreground">
            {APP_TEXT.newPlaceNotesLabel}
          </label>
          <textarea
            id="place-notes"
            rows={3}
            maxLength={500}
            placeholder={APP_TEXT.newPlaceNotesPlaceholder}
            aria-invalid={Boolean(errors.notes)}
            {...register("notes")}
            className={cn(
              "w-full rounded-xl border bg-background px-3.5 py-3 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none",
              errors.notes ? "border-error" : "border-border",
            )}
          />
          {errors.notes ? (
            <p role="alert" className="text-xs font-medium text-error">
              {errors.notes.message}
            </p>
          ) : null}
        </div>
      </section>

      {/* Duplicate Warning Confirmation */}
      {duplicateCandidates.length > 0 && pendingValues ? (
        <section
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-warning/40 bg-warning-tint p-5 text-warning"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-semibold">{APP_TEXT.newPlaceDuplicateTitle}</h2>
              <p className="text-xs leading-5">{APP_TEXT.newPlaceDuplicateSubtitle}</p>
            </div>
          </div>

          <ul className="flex flex-col gap-2">
            {duplicateCandidates.map((candidate) => (
              <li
                key={candidate.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-warning/25 bg-card px-3.5 py-2.5 text-sm text-foreground"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{candidate.name}</span>
                  <span className="text-xs text-secondary-text">
                    {Math.round(candidate.distance_m)} m ·{" "}
                    {candidate.status === "approved" ? "Sudah tampil di peta" : "Menunggu admin"}
                  </span>
                </div>
                {candidate.status === "approved" ? (
                  <Link
                    href={`/places/${candidate.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1 px-2 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>Lihat</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => executeCreatePlace(pendingValues)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {submitPhase === "submitting" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>{APP_TEXT.newPlaceDuplicateConfirm}</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setDuplicateCandidates([]);
                setPendingValues(null);
              }}
              className="inline-flex min-h-[48px] items-center justify-center rounded-md border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
            >
              {APP_TEXT.newPlaceDuplicateEdit}
            </button>
          </div>
        </section>
      ) : null}

      {/* Server Error Alert */}
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error-tint px-4 py-3 text-sm font-medium text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      {/* Submit Action */}
      {duplicateCandidates.length === 0 ? (
        <button
          type="submit"
          disabled={isBusy}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {isBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          <span>
            {submitPhase === "checking_duplicates"
              ? APP_TEXT.newPlaceCheckingDuplicate
              : submitPhase === "submitting"
                ? APP_TEXT.newPlaceSubmitting
                : APP_TEXT.newPlaceSubmit}
          </span>
        </button>
      ) : null}
    </form>
  );
}
