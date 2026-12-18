"use client";

import { Layer, Source } from "react-map-gl/maplibre";
import { MAP_PIN_IDS } from "@/components/map/map-pins";
import type { PlaceFeatureCollection } from "@/lib/places-queries";

export const CLUSTER_LAYER_ID = "spot-clusters";
export const UNCLUSTERED_LAYER_ID = "spot-unclustered-point";
export const UNCLUSTERED_FALLBACK_LAYER_ID = "spot-unclustered-point-fallback";
export const PLACES_SOURCE_ID = "spot-places-source";

export function MarkerLayer({
  geoJson,
  selectedPlaceId,
  iconsReady,
  clusterTextFont,
}: {
  geoJson: PlaceFeatureCollection;
  selectedPlaceId: string | null;
  iconsReady: boolean;
  clusterTextFont: string[] | null;
}) {
  return (
    <Source
      id={PLACES_SOURCE_ID}
      type="geojson"
      data={geoJson}
      cluster
      clusterMaxZoom={14}
      clusterRadius={48}
    >
      <Layer
        id={CLUSTER_LAYER_ID}
        type="circle"
        filter={["has", "point_count"]}
        paint={{
          "circle-color": ["step", ["get", "point_count"], "#FFFFFF", 10, "#E8F3F0"],
          "circle-stroke-color": ["step", ["get", "point_count"], "#E5E7EB", 10, "#0F766E"],
          "circle-stroke-width": 2,
          "circle-radius": ["step", ["get", "point_count"], 20, 10, 24],
        }}
      />

      {clusterTextFont ? (
        <Layer
          id="spot-cluster-count"
          type="symbol"
          filter={["has", "point_count"]}
          layout={{
            "text-field": ["get", "point_count_abbreviated"],
            "text-font": clusterTextFont,
            "text-size": 14,
            "text-allow-overlap": true,
          }}
          paint={{
            "text-color": "#111111",
          }}
        />
      ) : null}

      {iconsReady ? (
        <Layer
          key={UNCLUSTERED_LAYER_ID}
          id={UNCLUSTERED_LAYER_ID}
          type="symbol"
          filter={["!", ["has", "point_count"]]}
          layout={{
            "icon-image": [
              "case",
              ["==", ["get", "id"], selectedPlaceId ?? ""],
              MAP_PIN_IDS.selected,
              [
                "match",
                ["get", "marker_kind"],
                "both",
                MAP_PIN_IDS.both,
                "outlet",
                MAP_PIN_IDS.outlet,
                "wifi",
                MAP_PIN_IDS.wifi,
                MAP_PIN_IDS.none,
              ],
            ],
            "icon-anchor": "bottom",
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
          }}
        />
      ) : (
        <Layer
          key={UNCLUSTERED_FALLBACK_LAYER_ID}
          id={UNCLUSTERED_FALLBACK_LAYER_ID}
          type="circle"
          filter={["!", ["has", "point_count"]]}
          paint={{
            "circle-color": [
              "case",
              ["==", ["get", "id"], selectedPlaceId ?? ""],
              "#0F766E",
              [
                "match",
                ["get", "marker_kind"],
                "both",
                "#0F766E",
                "outlet",
                "#374151",
                "wifi",
                "#374151",
                "#9CA3AF",
              ],
            ],
            "circle-radius": ["case", ["==", ["get", "id"], selectedPlaceId ?? ""], 11, 8],
            "circle-stroke-color": "#FFFFFF",
            "circle-stroke-width": 2,
          }}
        />
      )}
    </Source>
  );
}
