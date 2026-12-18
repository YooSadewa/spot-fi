"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertCircle, Minus, Plus, X } from "lucide-react";
import type { GeoJSONSource } from "maplibre-gl";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, { Popup, type MapLayerMouseEvent, type MapRef } from "react-map-gl/maplibre";
import { FilterBar } from "@/components/map/filter-bar";
import { LocationButton } from "@/components/map/location-button";
import { registerMapPinImages } from "@/components/map/map-pins";
import {
  CLUSTER_LAYER_ID,
  MarkerLayer,
  PLACES_SOURCE_ID,
  UNCLUSTERED_FALLBACK_LAYER_ID,
  UNCLUSTERED_LAYER_ID,
} from "@/components/map/marker-layer";
import { PlaceSearchBox } from "@/components/map/place-search-box";
import {
  EmptyAreaCard,
  PlaceBottomSheet,
  PlacePopupContent,
  PlaceSummaryCard,
} from "@/components/places/place-card";
import { APP_TEXT, getDefaultMapView, getMapStyleUrl } from "@/lib/constants";
import { MAPLIBRE_WORKER_URL } from "@/lib/map-worker";
import {
  fetchPlacesInBbox,
  placesToGeoJson,
  type BBox,
  type MapPlace,
  type PlacesFilter,
  type SearchPlaceResult,
} from "@/lib/places-queries";
import { createClient } from "@/lib/supabase/client";

const BBOX_DEBOUNCE_MS = 300;

function roundCoord(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function readMapBbox(mapRef: MapRef | null): BBox | null {
  const bounds = mapRef?.getMap().getBounds();
  if (!bounds) return null;

  return {
    minLng: roundCoord(bounds.getWest()),
    minLat: roundCoord(bounds.getSouth()),
    maxLng: roundCoord(bounds.getEast()),
    maxLat: roundCoord(bounds.getNorth()),
  };
}

export function MapView({
  initialView,
}: {
  initialView?: { lng: number; lat: number; zoom: number };
} = {}) {
  const defaultView = useMemo(() => initialView ?? getDefaultMapView(), [initialView]);
  const mapStyleUrl = useMemo(() => getMapStyleUrl(), []);
  const supabase = useMemo(() => createClient(), []);

  const mapRef = useRef<MapRef | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [bbox, setBbox] = useState<BBox | null>(null);
  const [filter, setFilter] = useState<PlacesFilter>({
    onlyOutlet: false,
    onlyWifi: false,
  });
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [iconsReady, setIconsReady] = useState(false);
  const [clusterTextFont, setClusterTextFont] = useState<string[] | null>(null);
  const [cursor, setCursor] = useState<"grab" | "pointer">("grab");
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // Silent initial geolocation on mount; fallback stays on Batam if denied/unavailable.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const map = mapRef.current?.getMap();
        if (!map) return;
        map.jumpTo({
          center: [position.coords.longitude, position.coords.latitude],
          zoom: 14,
        });
        const nextBbox = readMapBbox(mapRef.current);
        if (nextBbox) {
          setBbox(nextBbox);
        }
      },
      () => {
        // Permission denied or unavailable: keep default center silently.
      },
      { timeout: 4000, maximumAge: 120_000 },
    );

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const scheduleBboxUpdate = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      const nextBbox = readMapBbox(mapRef.current);
      if (nextBbox) {
        setBbox(nextBbox);
      }
    }, BBOX_DEBOUNCE_MS);
  }, []);

  const handleMapLoad = useCallback(async () => {
    const map = mapRef.current?.getMap();
    if (!map) return;

    const initialBbox = readMapBbox(mapRef.current);
    if (initialBbox) {
      setBbox(initialBbox);
    }

    const styleLayers = map.getStyle()?.layers ?? [];
    for (const layer of styleLayers) {
      if (layer.type === "symbol" && layer.layout && "text-font" in layer.layout) {
        const fontValue = layer.layout["text-font"];
        if (Array.isArray(fontValue) && fontValue.every((f) => typeof f === "string")) {
          setClusterTextFont(fontValue as string[]);
          break;
        }
      }
    }

    try {
      await registerMapPinImages(map);
      setIconsReady(true);
    } catch {
      // Fallback circle layer stays active if SVG image registration fails.
    }
  }, []);

  const handleMoveEnd = useCallback(() => {
    scheduleBboxUpdate();
  }, [scheduleBboxUpdate]);

  const placesQuery = useQuery({
    queryKey: ["places", bbox, filter],
    queryFn: () => {
      if (!bbox) return Promise.resolve([] as MapPlace[]);
      return fetchPlacesInBbox(supabase, bbox, filter);
    },
    enabled: bbox !== null,
    placeholderData: keepPreviousData,
  });

  const places = useMemo(() => placesQuery.data ?? [], [placesQuery.data]);
  const geoJson = useMemo(() => placesToGeoJson(places), [places]);

  const selectedPlace = useMemo(
    () => places.find((place) => place.id === selectedPlaceId) ?? null,
    [places, selectedPlaceId],
  );

  const mapCenter = useMemo(() => {
    if (!bbox) {
      return { lng: defaultView.lng, lat: defaultView.lat };
    }
    return {
      lng: (bbox.minLng + bbox.maxLng) / 2,
      lat: (bbox.minLat + bbox.maxLat) / 2,
    };
  }, [bbox, defaultView.lat, defaultView.lng]);

  const handleMapClick = useCallback(async (event: MapLayerMouseEvent) => {
    const feature = event.features?.[0];
    if (!feature) {
      setSelectedPlaceId(null);
      return;
    }

    if (feature.layer.id === CLUSTER_LAYER_ID) {
      const clusterId = feature.properties?.cluster_id;
      const map = mapRef.current?.getMap();
      if (typeof clusterId !== "number" || !map) return;

      const source = map.getSource(PLACES_SOURCE_ID) as GeoJSONSource | undefined;
      if (!source) return;

      const zoom = await source.getClusterExpansionZoom(clusterId);
      if (feature.geometry.type === "Point") {
        const [lng, lat] = feature.geometry.coordinates as [number, number];
        map.easeTo({ center: [lng, lat], zoom });
      }
      return;
    }

    if (
      feature.layer.id === UNCLUSTERED_LAYER_ID ||
      feature.layer.id === UNCLUSTERED_FALLBACK_LAYER_ID
    ) {
      const placeId = feature.properties?.id;
      if (typeof placeId === "string") {
        setSelectedPlaceId(placeId);
      }
    }
  }, []);

  const handleSelectPlace = useCallback((place: MapPlace) => {
    setSelectedPlaceId(place.id);
    mapRef.current?.getMap().easeTo({
      center: [place.lng, place.lat],
      zoom: Math.max(mapRef.current?.getMap().getZoom() ?? 13, 14),
    });
  }, []);

  const handleSelectSearchResult = useCallback((place: SearchPlaceResult) => {
    setSelectedPlaceId(place.id);
    mapRef.current?.getMap().flyTo({
      center: [place.lng, place.lat],
      zoom: Math.max(mapRef.current?.getMap().getZoom() ?? 13, 15),
      essential: true,
    });
  }, []);

  const handleLocate = useCallback((coords: { lng: number; lat: number }) => {
    mapRef.current?.getMap().flyTo({
      center: [coords.lng, coords.lat],
      zoom: 15,
      essential: true,
    });
  }, []);

  const handleZoom = useCallback((delta: number) => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta });
  }, []);

  const isEmptyArea =
    bbox !== null && !placesQuery.isLoading && !placesQuery.isError && places.length === 0;

  return (
    <div className="relative flex h-[calc(100dvh-4rem)] w-full overflow-hidden bg-background">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Daftar spot"
        className="hidden w-[380px] shrink-0 flex-col border-r border-border bg-card md:flex lg:w-[400px]"
      >
        <div className="flex flex-col gap-3 border-b border-border p-4">
          <PlaceSearchBox center={mapCenter} onSelectPlace={handleSelectSearchResult} />
          <FilterBar filter={filter} onChange={setFilter} />

          <div className="flex items-center justify-between text-xs font-semibold text-secondary-text">
            <span>
              {placesQuery.isFetching
                ? APP_TEXT.mapLoading
                : APP_TEXT.spotCountLabel(places.length)}
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          {placesQuery.isError ? (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-2xl border border-error/25 bg-error-tint p-4 text-sm text-error"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{APP_TEXT.mapLoadError}</span>
              </div>
              <button
                type="button"
                onClick={() => placesQuery.refetch()}
                className="inline-flex min-h-[48px] items-center justify-center rounded-md border border-error/30 bg-card px-4 text-sm font-semibold text-error hover:bg-background"
              >
                {APP_TEXT.retryLabel}
              </button>
            </div>
          ) : isEmptyArea ? (
            <EmptyAreaCard />
          ) : (
            places.map((place) => (
              <PlaceSummaryCard
                key={place.id}
                place={place}
                selected={place.id === selectedPlaceId}
                onSelect={() => handleSelectPlace(place)}
              />
            ))
          )}
        </div>
      </aside>

      {/* Main Map Area */}
      <main className="relative flex-1 overflow-hidden">
        <Map
          ref={mapRef}
          initialViewState={{
            longitude: defaultView.lng,
            latitude: defaultView.lat,
            zoom: defaultView.zoom,
          }}
          mapStyle={mapStyleUrl}
          workerUrl={MAPLIBRE_WORKER_URL}
          style={{ width: "100%", height: "100%" }}
          cursor={cursor}
          attributionControl={{ compact: true }}
          interactiveLayerIds={[
            CLUSTER_LAYER_ID,
            UNCLUSTERED_LAYER_ID,
            UNCLUSTERED_FALLBACK_LAYER_ID,
          ]}
          onLoad={handleMapLoad}
          onMoveEnd={handleMoveEnd}
          onClick={handleMapClick}
          onMouseEnter={() => setCursor("pointer")}
          onMouseLeave={() => setCursor("grab")}
        >
          <MarkerLayer
            geoJson={geoJson}
            selectedPlaceId={selectedPlaceId}
            iconsReady={iconsReady}
            clusterTextFont={clusterTextFont}
          />

          {/* Desktop Marker Popup */}
          {selectedPlace ? (
            <div className="hidden md:block">
              <Popup
                longitude={selectedPlace.lng}
                latitude={selectedPlace.lat}
                anchor="bottom"
                offset={56}
                closeOnClick={false}
                onClose={() => setSelectedPlaceId(null)}
              >
                <PlacePopupContent place={selectedPlace} />
              </Popup>
            </div>
          ) : null}
        </Map>

        {/* Mobile Floating Search & Filter Chips */}
        <div className="pointer-events-none absolute inset-x-0 top-4 z-10 flex flex-col gap-2 px-4 md:hidden">
          <div className="pointer-events-auto">
            <PlaceSearchBox center={mapCenter} onSelectPlace={handleSelectSearchResult} />
          </div>
          <div className="pointer-events-auto">
            <FilterBar filter={filter} onChange={setFilter} />
          </div>

          {placesQuery.isError ? (
            <div
              role="alert"
              className="pointer-events-auto flex items-center justify-between gap-2 rounded-xl border border-error/25 bg-error-tint px-3 py-2 text-xs font-semibold text-error shadow-sm"
            >
              <span>{APP_TEXT.mapLoadError}</span>
              <button type="button" onClick={() => placesQuery.refetch()} className="underline">
                {APP_TEXT.retryLabel}
              </button>
            </div>
          ) : null}
        </div>

        {/* Geolocation Feedback Banner */}
        {locationNotice ? (
          <div
            role="status"
            className="absolute top-20 right-4 left-4 z-20 flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground shadow-[0_4px_16px_rgba(17,17,17,0.1)] md:top-4 md:left-auto md:max-w-sm"
          >
            <span>{locationNotice}</span>
            <button
              type="button"
              onClick={() => setLocationNotice(null)}
              aria-label={APP_TEXT.closeLabel}
              className="inline-flex min-h-[48px] min-w-[48px] -my-2 -mr-2 items-center justify-center rounded-full text-secondary-text hover:bg-muted"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Desktop Map Controls (Bottom Right) */}
        <div className="absolute right-6 bottom-8 z-10 hidden flex-col items-center gap-3 md:flex">
          <LocationButton onLocate={handleLocate} onStatusMessage={setLocationNotice} />

          <div className="flex flex-col overflow-hidden rounded-md border border-border bg-card shadow-[0_4px_12px_rgba(17,17,17,0.08)]">
            <button
              type="button"
              onClick={() => handleZoom(1)}
              aria-label={APP_TEXT.zoomIn}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center border-b border-border text-foreground transition-colors duration-150 hover:bg-background"
            >
              <Plus className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(-1)}
              aria-label={APP_TEXT.zoomOut}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center text-foreground transition-colors duration-150 hover:bg-background"
            >
              <Minus className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mobile Bottom Controls + Sheet / Empty State */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col gap-3 md:hidden">
          <div className="flex items-center justify-between px-4 pb-2">
            {!isEmptyArea ? (
              <Link
                href="/places/new"
                className="pointer-events-auto inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-[0_4px_16px_rgba(17,17,17,0.14)] transition-all duration-150 hover:opacity-95 active:scale-[0.98]"
              >
                <Plus className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                <span>{APP_TEXT.addSpot}</span>
              </Link>
            ) : (
              <span />
            )}

            <div className="pointer-events-auto">
              <LocationButton onLocate={handleLocate} onStatusMessage={setLocationNotice} />
            </div>
          </div>

          {selectedPlace ? (
            <div className="pointer-events-auto">
              <PlaceBottomSheet place={selectedPlace} onClose={() => setSelectedPlaceId(null)} />
            </div>
          ) : isEmptyArea ? (
            <div className="pointer-events-auto">
              <EmptyAreaCard />
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
