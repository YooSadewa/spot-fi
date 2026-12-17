import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Enums } from "@/types/database";

export type MapPlace = Database["public"]["Functions"]["places_in_bbox"]["Returns"][number];

export interface BBox {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export interface PlacesFilter {
  onlyOutlet: boolean;
  onlyWifi: boolean;
}

export type MarkerKind = "both" | "outlet" | "wifi" | "none";

export interface PlaceFeatureProperties {
  id: string;
  name: string;
  category: Enums<"place_category">;
  outlet_level: Enums<"outlet_level">;
  wifi_quality: Enums<"wifi_quality">;
  last_verified_at: string | null;
  marker_kind: MarkerKind;
}

export interface PlacePointFeature {
  type: "Feature";
  geometry: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
  properties: PlaceFeatureProperties;
}

export interface PlaceFeatureCollection {
  type: "FeatureCollection";
  features: PlacePointFeature[];
}

export function getMarkerKind(
  outletLevel: Enums<"outlet_level">,
  wifiQuality: Enums<"wifi_quality">,
): MarkerKind {
  const hasOutlet = outletLevel !== "none";
  const hasWifi = wifiQuality !== "none";

  if (hasOutlet && hasWifi) return "both";
  if (hasOutlet) return "outlet";
  if (hasWifi) return "wifi";
  return "none";
}

export function placesToGeoJson(places: MapPlace[]): PlaceFeatureCollection {
  return {
    type: "FeatureCollection",
    features: places.map((place) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [place.lng, place.lat],
      },
      properties: {
        id: place.id,
        name: place.name,
        category: place.category,
        outlet_level: place.outlet_level,
        wifi_quality: place.wifi_quality,
        last_verified_at: place.last_verified_at,
        marker_kind: getMarkerKind(place.outlet_level, place.wifi_quality),
      },
    })),
  };
}

/**
 * Fetches approved places within the given bounding box via the `places_in_bbox` RPC.
 */
export async function fetchPlacesInBbox(
  client: SupabaseClient<Database>,
  bbox: BBox,
  filter: PlacesFilter,
): Promise<MapPlace[]> {
  const { data, error } = await client.rpc("places_in_bbox", {
    min_lng: bbox.minLng,
    min_lat: bbox.minLat,
    max_lng: bbox.maxLng,
    max_lat: bbox.maxLat,
    only_outlet: filter.onlyOutlet,
    only_wifi: filter.onlyWifi,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}
