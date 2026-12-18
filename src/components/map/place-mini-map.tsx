"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { useMemo } from "react";
import Map, { Marker } from "react-map-gl/maplibre";
import { getMapStyleUrl } from "@/lib/constants";
import { MAPLIBRE_WORKER_URL } from "@/lib/map-worker";

export function PlaceMiniMap({ lng, lat, name }: { lng: number; lat: number; name: string }) {
  const mapStyleUrl = useMemo(() => getMapStyleUrl(), []);

  return (
    <div className="relative h-56 w-full overflow-hidden rounded-xl border border-border bg-muted sm:h-64">
      <Map
        initialViewState={{
          longitude: lng,
          latitude: lat,
          zoom: 15,
        }}
        mapStyle={mapStyleUrl}
        workerUrl={MAPLIBRE_WORKER_URL}
        style={{ width: "100%", height: "100%" }}
        interactive={false}
        attributionControl={{ compact: true }}
      >
        <Marker longitude={lng} latitude={lat} anchor="bottom">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/pin-solid.png"
            alt={name}
            className="h-11 w-auto drop-shadow-[0_2px_6px_rgba(17,17,17,0.28)]"
          />
        </Marker>
      </Map>
    </div>
  );
}
