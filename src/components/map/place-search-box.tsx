"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, MapPin, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { APP_TEXT, CATEGORY_LABELS } from "@/lib/constants";
import { searchPlaces, type SearchPlaceResult } from "@/lib/places-queries";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const SEARCH_DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;

function formatDistance(distanceMeters: number | null): string | null {
  if (distanceMeters === null || !Number.isFinite(distanceMeters)) {
    return null;
  }
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  const km = distanceMeters / 1000;
  return `${km.toFixed(1).replace(".", ",")} km`;
}

export function PlaceSearchBox({
  center,
  onSelectPlace,
  className,
}: {
  center: { lng: number; lat: number } | null;
  onSelectPlace: (place: SearchPlaceResult) => void;
  className?: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const roundedCenter = useMemo(() => {
    if (!center) return null;
    return {
      lng: Math.round(center.lng * 100) / 100,
      lat: Math.round(center.lat * 100) / 100,
    };
  }, [center]);

  const canSearch = debouncedQuery.length >= MIN_QUERY_LENGTH;

  const searchQuery = useQuery({
    queryKey: ["place-search", debouncedQuery, roundedCenter?.lng, roundedCenter?.lat],
    queryFn: () => searchPlaces(supabase, debouncedQuery, roundedCenter, 10),
    enabled: canSearch,
    staleTime: 30_000,
  });

  const results = useMemo(() => searchQuery.data ?? [], [searchQuery.data]);
  const showDropdown = isOpen && query.trim().length >= MIN_QUERY_LENGTH;

  function handleSelect(place: SearchPlaceResult) {
    setQuery(place.name);
    setIsOpen(false);
    setActiveIndex(-1);
    onSelectPlace(place);
  }

  function handleClear() {
    setQuery("");
    setDebouncedQuery("");
    setActiveIndex(-1);
    setIsOpen(false);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!showDropdown || results.length === 0) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (event.key === "Enter" && activeIndex >= 0 && results[activeIndex]) {
      event.preventDefault();
      handleSelect(results[activeIndex]);
    } else if (event.key === "Escape") {
      setIsOpen(false);
    }
  }

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <div className="relative flex min-h-[48px] items-center rounded-xl border border-border bg-card shadow-[0_2px_8px_rgba(17,17,17,0.05)] focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/20">
        <Search
          className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-secondary-text"
          strokeWidth={1.75}
          aria-hidden="true"
        />

        <input
          type="search"
          role="combobox"
          aria-label={APP_TEXT.searchAriaLabel}
          aria-expanded={showDropdown}
          aria-controls={showDropdown ? listboxId : undefined}
          aria-activedescendant={
            showDropdown && activeIndex >= 0 && results[activeIndex]
              ? `${listboxId}-option-${results[activeIndex].id}`
              : undefined
          }
          aria-autocomplete="list"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(-1);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={APP_TEXT.searchPlaceholder}
          className="min-h-[46px] w-full bg-transparent px-3 text-sm text-foreground placeholder:text-secondary-text focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />

        {searchQuery.isFetching ? (
          <Loader2
            className="mr-3 h-4 w-4 shrink-0 animate-spin text-primary"
            aria-label={APP_TEXT.searchLoading}
          />
        ) : query.length > 0 ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label={APP_TEXT.searchClearLabel}
            className="mr-1 inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-secondary-text transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label={APP_TEXT.searchAriaLabel}
          className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-72 overflow-y-auto rounded-2xl border border-border bg-card p-1.5 shadow-[0_8px_24px_rgba(17,17,17,0.12)]"
        >
          {searchQuery.isError ? (
            <p className="px-3 py-3 text-sm text-error">{APP_TEXT.searchError}</p>
          ) : !canSearch || (searchQuery.isLoading && results.length === 0) ? (
            <p className="px-3 py-3 text-sm text-secondary-text">{APP_TEXT.searchLoading}</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-3 text-sm text-secondary-text">{APP_TEXT.searchEmpty}</p>
          ) : (
            results.map((place, index) => {
              const distanceLabel = formatDistance(place.distance_m);
              const locationLine = [place.address, place.city].filter(Boolean).join(", ");
              const isActive = index === activeIndex;

              return (
                <button
                  key={place.id}
                  id={`${listboxId}-option-${place.id}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => handleSelect(place)}
                  className={cn(
                    "flex min-h-[48px] w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors",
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
                        {place.name}
                      </span>
                      <span className="shrink-0 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-semibold text-secondary-text">
                        {CATEGORY_LABELS[place.category]}
                      </span>
                    </div>
                    {(locationLine || distanceLabel) && (
                      <div className="flex items-center justify-between gap-2 text-xs text-secondary-text">
                        <span className="truncate">{locationLine || ""}</span>
                        {distanceLabel ? (
                          <span className="shrink-0 font-medium">{distanceLabel}</span>
                        ) : null}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
