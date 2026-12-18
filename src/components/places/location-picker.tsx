"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { MapPin, Minus, Plus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, {
  Marker,
  type MapLayerMouseEvent,
  type MapRef,
  type MarkerDragEvent,
} from "react-map-gl/maplibre";
import { LocationButton } from "@/components/map/location-button";
import { APP_TEXT, getMapStyleUrl } from "@/lib/constants";
import { MAPLIBRE_WORKER_URL } from "@/lib/map-worker";

export type LocationChangeSource = "auto" | "manual";

export function LocationPicker({
  lat,
  lng,
  onChange,
  onViewportCenterChange,
  pinNotice,
}: {
  lat: number;
  lng: number;
  onChange: (coords: { lng: number; lat: number }, source?: LocationChangeSource) => void;
  onViewportCenterChange?: (coords: { lng: number; lat: number }) => void;
  pinNotice?: string | null;
}) {
  const mapStyleUrl = useMemo(() => getMapStyleUrl(), []);
  const mapRef = useRef<MapRef | null>(null);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const hasAttemptedAutoLocateRef = useRef(false);
  const lastInternalCoordsRef = useRef<{ lat: number; lng: number }>({ lat, lng });

  // Try centering on user's location once on mount if geolocation is already allowed.
  useEffect(() => {
    if (hasAttemptedAutoLocateRef.current) return;
    hasAttemptedAutoLocateRef.current = true;

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextCoords = {
          lng: position.coords.longitude,
          lat: position.coords.latitude,
        };
        lastInternalCoordsRef.current = nextCoords;
        onChange(nextCoords, "auto");
        mapRef.current?.getMap().jumpTo({
          center: [nextCoords.lng, nextCoords.lat],
          zoom: 15,
        });
      },
      () => {
        // Fallback silently to default coordinates.
      },
      { timeout: 3500, maximumAge: 120_000 },
    );
  }, [onChange]);

  // Smoothly fly the map when coordinates change externally (e.g. from place name suggestions).
  useEffect(() => {
    const prev = lastInternalCoordsRef.current;
    if (Math.abs(lat - prev.lat) <= 1e-6 && Math.abs(lng - prev.lng) <= 1e-6) {
      return;
    }

    lastInternalCoordsRef.current = { lat, lng };
    const map = mapRef.current?.getMap();
    if (!map) return;

    map.flyTo({
      center: [lng, lat],
      zoom: Math.max(map.getZoom(), 16),
      essential: true,
    });
  }, [lat, lng]);

  const handleMapClick = useCallback(
    (event: MapLayerMouseEvent) => {
      const nextCoords = {
        lng: event.lngLat.lng,
        lat: event.lngLat.lat,
      };
      lastInternalCoordsRef.current = nextCoords;
      onChange(nextCoords, "manual");
    },
    [onChange],
  );

  const handleMarkerDragEnd = useCallback(
    (event: MarkerDragEvent) => {
      const nextCoords = {
        lng: event.lngLat.lng,
        lat: event.lngLat.lat,
      };
      lastInternalCoordsRef.current = nextCoords;
      onChange(nextCoords, "manual");
    },
    [onChange],
  );

  const handleLocate = useCallback(
    (coords: { lng: number; lat: number }) => {
      lastInternalCoordsRef.current = coords;
      onChange(coords, "manual");
      mapRef.current?.getMap().flyTo({
        center: [coords.lng, coords.lat],
        zoom: 16,
        essential: true,
      });
    },
    [onChange],
  );

  const handleZoom = useCallback((delta: number) => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta });
  }, []);

  const handleMoveEnd = useCallback(() => {
    if (!onViewportCenterChange) return;
    const center = mapRef.current?.getMap().getCenter();
    if (!center) return;
    onViewportCenterChange({ lng: center.lng, lat: center.lat });
  }, [onViewportCenterChange]);

  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-64 w-full overflow-hidden rounded-xl border border-border bg-muted sm:h-72">
        <Map
          ref={mapRef}
          initialViewState={{
            longitude: lng,
            latitude: lat,
            zoom: 14,
          }}
          mapStyle={mapStyleUrl}
          workerUrl={MAPLIBRE_WORKER_URL}
          style={{ width: "100%", height: "100%" }}
          cursor="crosshair"
          attributionControl={{ compact: true }}
          onClick={handleMapClick}
          onMoveEnd={handleMoveEnd}
        >
          <Marker
            longitude={lng}
            latitude={lat}
            anchor="bottom"
            draggable
            onDragEnd={handleMarkerDragEnd}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/pin-solid.png"
              alt="Pin lokasi spot baru"
              className="h-12 w-auto cursor-grab drop-shadow-[0_3px_8px_rgba(17,17,17,0.3)] active:cursor-grabbing"
            />
          </Marker>
        </Map>

        {locationNotice ? (
          <div
            role="status"
            className="absolute top-3 right-3 left-3 z-10 flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground shadow-sm"
          >
            <span>{locationNotice}</span>
            <button
              type="button"
              onClick={() => setLocationNotice(null)}
              aria-label={APP_TEXT.closeLabel}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-secondary-text hover:bg-muted"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : pinNotice ? (
          <div
            role="status"
            className="pointer-events-none absolute top-3 right-3 left-3 z-10 flex items-center gap-2 rounded-xl border border-primary/25 bg-card/95 px-3 py-2 text-xs font-medium text-foreground shadow-sm backdrop-blur-xs"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{pinNotice}</span>
          </div>
        ) : null}

        <div className="absolute right-3 bottom-3 z-10 flex flex-col items-center gap-2">
          <LocationButton onLocate={handleLocate} onStatusMessage={setLocationNotice} />

          <div className="flex flex-col overflow-hidden rounded-md border border-border bg-card shadow-[0_4px_12px_rgba(17,17,17,0.08)]">
            <button
              type="button"
              onClick={() => handleZoom(1)}
              aria-label={APP_TEXT.zoomIn}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center border-b border-border text-foreground transition-colors hover:bg-background"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(-1)}
              aria-label={APP_TEXT.zoomOut}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center text-foreground transition-colors hover:bg-background"
            >
              <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-secondary-text">
        <span>{APP_TEXT.newPlaceLocationHint}</span>
        <span className="font-mono">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
      </div>
    </div>
  );
}
