"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  MapPin,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { createPlace } from "@/actions/places";
import { LocationPicker, type LocationChangeSource } from "@/components/places/location-picker";
import { APP_TEXT, CATEGORY_LABELS, OUTLET_LABELS, WIFI_LABELS } from "@/lib/constants";
import type { GeocodeSuggestion } from "@/lib/geocode";
import { parseGoogleMapsInput, type ParsedGoogleMapsLocation } from "@/lib/google-maps-link";
import { findSimilarPlaces, type SimilarPlaceCandidate } from "@/lib/places-queries";
import { createClient } from "@/lib/supabase/client";
import { cn, formatDistance } from "@/lib/utils";
import {
  createPlaceSchema,
  OUTLET_LEVELS,
  PLACE_CATEGORIES,
  WIFI_QUALITIES,
  type CreatePlaceInput,
} from "@/lib/validation/place";

const GEOCODE_DEBOUNCE_MS = 500;
const MIN_GEOCODE_QUERY_LENGTH = 3;

async function fetchGeocodeSuggestions(
  query: string,
  anchor: { lat: number; lng: number },
  signal?: AbortSignal,
): Promise<GeocodeSuggestion[]> {
  const params = new URLSearchParams({
    q: query,
    lat: String(anchor.lat),
    lng: String(anchor.lng),
  });

  const response = await fetch(`/api/geocode/search?${params.toString()}`, {
    method: "GET",
    signal,
  });
  if (!response.ok) {
    return [];
  }

  const payload = (await response.json()) as { results?: GeocodeSuggestion[] };
  return Array.isArray(payload.results) ? payload.results : [];
}

export function NewPlaceForm({ defaultCoords }: { defaultCoords: { lng: number; lat: number } }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const listboxId = useId();
  const nameFieldRef = useRef<HTMLDivElement | null>(null);

  const [submitPhase, setSubmitPhase] = useState<"idle" | "checking_duplicates" | "submitting">(
    "idle",
  );
  const [duplicateCandidates, setDuplicateCandidates] = useState<SimilarPlaceCandidate[]>([]);
  const [pendingValues, setPendingValues] = useState<CreatePlaceInput | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdPlaceId, setCreatedPlaceId] = useState<string | null>(null);

  const [debouncedName, setDebouncedName] = useState("");
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  const [searchAnchor, setSearchAnchor] = useState<{ lat: number; lng: number }>(() => ({
    lat: Math.round(defaultCoords.lat * 100) / 100,
    lng: Math.round(defaultCoords.lng * 100) / 100,
  }));

  const [skippedSearchQuery, setSkippedSearchQuery] = useState<string | null>(null);
  const [googleMapsInput, setGoogleMapsInput] = useState("");
  const [isResolvingGoogleMaps, setIsResolvingGoogleMaps] = useState(false);
  const [googleMapsError, setGoogleMapsError] = useState<string | null>(null);
  const viewportCenterRef = useRef<{ lat: number; lng: number }>({
    lat: defaultCoords.lat,
    lng: defaultCoords.lng,
  });
  const lastAutoAddressRef = useRef<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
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

  const watchedName = useWatch({ control, name: "name" }) ?? "";
  const lat = useWatch({ control, name: "lat" });
  const lng = useWatch({ control, name: "lng" });
  const selectedCategory = useWatch({ control, name: "category" });
  const selectedOutlet = useWatch({ control, name: "outlet_level" });
  const selectedWifi = useWatch({ control, name: "wifi_quality" });

  useEffect(() => {
    const trimmed = watchedName.trim();
    if (trimmed.length < MIN_GEOCODE_QUERY_LENGTH || skippedSearchQuery === trimmed) {
      return;
    }

    const timer = setTimeout(() => {
      const anchor = viewportCenterRef.current;
      setSearchAnchor({
        lat: Math.round(anchor.lat * 100) / 100,
        lng: Math.round(anchor.lng * 100) / 100,
      });
      setDebouncedName(trimmed);
    }, GEOCODE_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [skippedSearchQuery, watchedName]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (nameFieldRef.current && !nameFieldRef.current.contains(event.target as Node)) {
        setIsSuggestionsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const canGeocode =
    watchedName.trim().length >= MIN_GEOCODE_QUERY_LENGTH &&
    debouncedName.length >= MIN_GEOCODE_QUERY_LENGTH;

  const geocodeQuery = useQuery({
    queryKey: ["geocode-place", debouncedName, searchAnchor.lat, searchAnchor.lng],
    queryFn: ({ signal }) => fetchGeocodeSuggestions(debouncedName, searchAnchor, signal),
    enabled: canGeocode,
    staleTime: 60_000,
  });

  const suggestions = useMemo(() => geocodeQuery.data ?? [], [geocodeQuery.data]);

  const handleViewportCenterChange = useCallback((coords: { lng: number; lat: number }) => {
    viewportCenterRef.current = { lat: coords.lat, lng: coords.lng };
  }, []);

  const handleLocationChange = useCallback(
    (coords: { lng: number; lat: number }, source: LocationChangeSource = "manual") => {
      setValue("lat", coords.lat, { shouldValidate: true });
      setValue("lng", coords.lng, { shouldValidate: true });
      setDuplicateCandidates([]);
      setPendingValues(null);

      viewportCenterRef.current = { lat: coords.lat, lng: coords.lng };
      setSearchAnchor({
        lat: Math.round(coords.lat * 100) / 100,
        lng: Math.round(coords.lng * 100) / 100,
      });

      if (source === "manual") {
        setPinNotice(null);
      }
    },
    [setValue],
  );

  const handleSelectSuggestion = useCallback(
    (suggestion: GeocodeSuggestion) => {
      setSkippedSearchQuery(suggestion.name);
      setDebouncedName(suggestion.name);
      setIsSuggestionsOpen(false);
      setActiveSuggestionIndex(-1);

      setValue("name", suggestion.name, { shouldValidate: true });
      setValue("lat", suggestion.lat, { shouldValidate: true });
      setValue("lng", suggestion.lng, { shouldValidate: true });

      const currentAddress = (getValues("address") ?? "").trim();
      if (
        suggestion.shortAddress &&
        (!currentAddress || currentAddress === lastAutoAddressRef.current)
      ) {
        setValue("address", suggestion.shortAddress, { shouldValidate: true });
        lastAutoAddressRef.current = suggestion.shortAddress;
      }

      viewportCenterRef.current = { lat: suggestion.lat, lng: suggestion.lng };
      setSearchAnchor({
        lat: Math.round(suggestion.lat * 100) / 100,
        lng: Math.round(suggestion.lng * 100) / 100,
      });
      setPinNotice(APP_TEXT.newPlacePinAutoMoved(suggestion.name));
      setDuplicateCandidates([]);
      setPendingValues(null);
    },
    [getValues, setValue],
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
    setDebouncedName("");
    setIsSuggestionsOpen(false);
    setActiveSuggestionIndex(-1);
    setPinNotice(null);
    setSkippedSearchQuery(null);
    setGoogleMapsInput("");
    setGoogleMapsError(null);
    lastAutoAddressRef.current = null;
    viewportCenterRef.current = { lat: defaultCoords.lat, lng: defaultCoords.lng };
    setSearchAnchor({
      lat: Math.round(defaultCoords.lat * 100) / 100,
      lng: Math.round(defaultCoords.lng * 100) / 100,
    });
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

  const showSuggestionsDropdown =
    isSuggestionsOpen && watchedName.trim().length >= MIN_GEOCODE_QUERY_LENGTH;

  function handleNameKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!showSuggestionsDropdown || suggestions.length === 0) {
      if (event.key === "Escape") {
        setIsSuggestionsOpen(false);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveSuggestionIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveSuggestionIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (
      event.key === "Enter" &&
      activeSuggestionIndex >= 0 &&
      suggestions[activeSuggestionIndex]
    ) {
      event.preventDefault();
      handleSelectSuggestion(suggestions[activeSuggestionIndex]);
    } else if (event.key === "Escape") {
      setIsSuggestionsOpen(false);
    }
  }

  const applyResolvedGoogleMapsLocation = useCallback(
    (resolved: ParsedGoogleMapsLocation) => {
      setIsSuggestionsOpen(false);
      setGoogleMapsError(null);

      setValue("lat", resolved.lat, { shouldValidate: true });
      setValue("lng", resolved.lng, { shouldValidate: true });

      const currentName = (getValues("name") ?? "").trim();
      if (!currentName && resolved.name) {
        setSkippedSearchQuery(resolved.name);
        setDebouncedName(resolved.name);
        setValue("name", resolved.name, { shouldValidate: true });
      }

      viewportCenterRef.current = { lat: resolved.lat, lng: resolved.lng };
      setSearchAnchor({
        lat: Math.round(resolved.lat * 100) / 100,
        lng: Math.round(resolved.lng * 100) / 100,
      });
      setPinNotice(
        APP_TEXT.newPlacePinAutoMoved(resolved.name ?? APP_TEXT.newPlaceGoogleMapsPinLabel),
      );
      setDuplicateCandidates([]);
      setPendingValues(null);
    },
    [getValues, setValue],
  );

  const handleApplyGoogleMapsLink = useCallback(
    async (rawOverride?: string) => {
      const candidate = (rawOverride ?? googleMapsInput).trim();
      if (!candidate) {
        setGoogleMapsError(null);
        return;
      }

      const direct = parseGoogleMapsInput(candidate);
      if (direct) {
        applyResolvedGoogleMapsLocation(direct);
        return;
      }

      setIsResolvingGoogleMaps(true);
      setGoogleMapsError(null);

      try {
        const response = await fetch("/api/geocode/google-maps-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: candidate }),
        });

        if (!response.ok) {
          setGoogleMapsError(APP_TEXT.newPlaceGoogleMapsError);
          return;
        }

        const data = (await response.json()) as ParsedGoogleMapsLocation;
        if (typeof data?.lat === "number" && typeof data?.lng === "number") {
          applyResolvedGoogleMapsLocation(data);
        } else {
          setGoogleMapsError(APP_TEXT.newPlaceGoogleMapsError);
        }
      } catch {
        setGoogleMapsError(APP_TEXT.newPlaceGoogleMapsError);
      } finally {
        setIsResolvingGoogleMaps(false);
      }
    },
    [applyResolvedGoogleMapsLocation, googleMapsInput],
  );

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

  function handleNameInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const trimmed = event.target.value.trim();
    setSkippedSearchQuery(null);
    setActiveSuggestionIndex(-1);

    if (trimmed.length < MIN_GEOCODE_QUERY_LENGTH) {
      setDebouncedName("");
      setIsSuggestionsOpen(false);
    } else {
      setIsSuggestionsOpen(true);
    }

    if (duplicateCandidates.length > 0) {
      setDuplicateCandidates([]);
      setPendingValues(null);
    }
  }

  return (
    <form onSubmit={onFormSubmit} noValidate className="flex flex-col gap-5">
      {/* Place Name + Integrated Location Picker Card */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <div ref={nameFieldRef} className="relative flex flex-col gap-1.5">
          <label htmlFor="place-name" className="text-sm font-semibold text-foreground">
            {APP_TEXT.newPlaceNameLabel} <span className="text-error">*</span>
          </label>
          <div className="relative flex items-center">
            <input
              id="place-name"
              type="text"
              maxLength={120}
              role="combobox"
              aria-expanded={showSuggestionsDropdown}
              aria-controls={showSuggestionsDropdown ? listboxId : undefined}
              aria-activedescendant={
                showSuggestionsDropdown &&
                activeSuggestionIndex >= 0 &&
                suggestions[activeSuggestionIndex]
                  ? `${listboxId}-option-${suggestions[activeSuggestionIndex].id}`
                  : undefined
              }
              aria-autocomplete="list"
              placeholder={APP_TEXT.newPlaceNamePlaceholder}
              aria-invalid={Boolean(errors.name)}
              {...register("name", {
                onChange: handleNameInputChange,
              })}
              onFocus={() => {
                if (watchedName.trim().length >= MIN_GEOCODE_QUERY_LENGTH) {
                  setIsSuggestionsOpen(true);
                }
              }}
              onKeyDown={handleNameKeyDown}
              className={cn(
                "min-h-[48px] w-full rounded-xl border bg-background px-3.5 pr-10 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none",
                errors.name ? "border-error" : "border-border",
              )}
            />

            {geocodeQuery.isFetching ? (
              <Loader2
                className="pointer-events-none absolute right-3.5 h-4 w-4 animate-spin text-primary"
                aria-label={APP_TEXT.newPlaceGeocodeSearching}
              />
            ) : null}
          </div>

          <p className="text-xs text-secondary-text">{APP_TEXT.newPlaceNameSearchHint}</p>

          {errors.name ? (
            <p role="alert" className="text-xs font-medium text-error">
              {errors.name.message}
            </p>
          ) : null}

          {showSuggestionsDropdown ? (
            <div
              id={listboxId}
              role="listbox"
              aria-label={APP_TEXT.newPlaceSuggestionsAriaLabel}
              className="absolute inset-x-0 top-[76px] z-30 max-h-64 overflow-y-auto rounded-2xl border border-border bg-card p-1.5 shadow-[0_8px_24px_rgba(17,17,17,0.12)]"
            >
              {!canGeocode || (geocodeQuery.isFetching && suggestions.length === 0) ? (
                <p className="px-3 py-2.5 text-xs text-secondary-text">
                  {APP_TEXT.newPlaceGeocodeSearching}
                </p>
              ) : suggestions.length === 0 ? (
                <p className="px-3 py-2.5 text-xs text-secondary-text">
                  {APP_TEXT.newPlaceGeocodeEmpty}
                </p>
              ) : (
                suggestions.map((suggestion, index) => {
                  const isActive = index === activeSuggestionIndex;
                  const distanceLabel = formatDistance(suggestion.distanceMeters);
                  return (
                    <button
                      key={suggestion.id}
                      id={`${listboxId}-option-${suggestion.id}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveSuggestionIndex(index)}
                      onClick={() => handleSelectSuggestion(suggestion)}
                      className={cn(
                        "flex min-h-[48px] w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors",
                        isActive ? "bg-accent-tint" : "hover:bg-background",
                      )}
                    >
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {suggestion.name}
                          </span>
                          {suggestion.isNearby ? (
                            <span className="shrink-0 rounded-full bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-primary">
                              {APP_TEXT.newPlaceNearbyBadge}
                            </span>
                          ) : null}
                        </div>
                        {suggestion.shortAddress || distanceLabel ? (
                          <div className="flex items-center justify-between gap-2 text-xs text-secondary-text">
                            <span className="truncate">{suggestion.shortAddress ?? ""}</span>
                            {distanceLabel ? (
                              <span className="shrink-0 font-medium">{distanceLabel}</span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="google-maps-link" className="text-xs font-semibold text-secondary-text">
            {APP_TEXT.newPlaceGoogleMapsLabel}
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex flex-1 items-center">
              <Link2
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-secondary-text"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="google-maps-link"
                type="text"
                value={googleMapsInput}
                onChange={(event) => {
                  setGoogleMapsInput(event.target.value);
                  if (googleMapsError) setGoogleMapsError(null);
                }}
                onPaste={(event) => {
                  const pasted = event.clipboardData.getData("text").trim();
                  if (pasted) {
                    void handleApplyGoogleMapsLink(pasted);
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void handleApplyGoogleMapsLink();
                  }
                }}
                placeholder={APP_TEXT.newPlaceGoogleMapsPlaceholder}
                aria-invalid={Boolean(googleMapsError)}
                className={cn(
                  "min-h-[44px] w-full rounded-xl border bg-background pr-3.5 pl-10 text-sm text-foreground placeholder:text-secondary-text focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none",
                  googleMapsError ? "border-error" : "border-border",
                )}
              />
            </div>

            <button
              type="button"
              disabled={isResolvingGoogleMaps || googleMapsInput.trim().length === 0}
              onClick={() => void handleApplyGoogleMapsLink()}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isResolvingGoogleMaps ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              ) : null}
              <span>{APP_TEXT.newPlaceGoogleMapsApply}</span>
            </button>
          </div>
          {googleMapsError ? (
            <p role="alert" className="text-xs font-medium text-error">
              {googleMapsError}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            {APP_TEXT.newPlaceLocationLabel}
          </h2>
          <LocationPicker
            lat={lat}
            lng={lng}
            onChange={handleLocationChange}
            onViewportCenterChange={handleViewportCenterChange}
            pinNotice={pinNotice}
          />
          {(errors.lat || errors.lng) && (
            <p role="alert" className="text-xs font-medium text-error">
              {errors.lat?.message ?? errors.lng?.message}
            </p>
          )}
        </div>
      </section>

      {/* Main Details Card */}
      <section className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5">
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
