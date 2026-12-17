import { z } from "zod";

export const PLACE_CATEGORIES = [
  "cafe",
  "library",
  "coworking",
  "campus",
  "restaurant",
  "other",
] as const;

export const OUTLET_LEVELS = ["none", "few", "enough", "many"] as const;
export const WIFI_QUALITIES = ["none", "slow", "ok", "fast"] as const;

export const createPlaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama tempat minimal 2 karakter.")
    .max(120, "Nama tempat maksimal 120 karakter."),
  category: z.enum(PLACE_CATEGORIES, {
    message: "Pilih kategori tempat.",
  }),
  address: z.string().trim().max(300, "Alamat maksimal 300 karakter.").optional(),
  opening_hours: z.string().trim().max(200, "Jam buka maksimal 200 karakter.").optional(),
  lat: z
    .number({ message: "Pilih titik lokasi pada peta." })
    .finite("Latitude tidak valid.")
    .min(-90, "Latitude tidak valid.")
    .max(90, "Latitude tidak valid."),
  lng: z
    .number({ message: "Pilih titik lokasi pada peta." })
    .finite("Longitude tidak valid.")
    .min(-180, "Longitude tidak valid.")
    .max(180, "Longitude tidak valid."),
  outlet_level: z.enum(OUTLET_LEVELS, {
    message: "Pilih ketersediaan colokan.",
  }),
  wifi_quality: z.enum(WIFI_QUALITIES, {
    message: "Pilih kualitas Wifi.",
  }),
  wifi_speed_mbps: z
    .number({ message: "Kecepatan Wifi harus berupa angka." })
    .finite("Kecepatan Wifi harus berupa angka.")
    .min(0, "Kecepatan Wifi minimal 0 Mbps.")
    .max(10000, "Kecepatan Wifi maksimal 10.000 Mbps.")
    .nullable()
    .optional(),
  notes: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
});

export type CreatePlaceInput = z.infer<typeof createPlaceSchema>;

export function normalizeOptionalText(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
