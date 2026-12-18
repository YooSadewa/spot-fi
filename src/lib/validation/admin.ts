import { z } from "zod";
import { OUTLET_LEVELS, PLACE_CATEGORIES, WIFI_QUALITIES } from "@/lib/validation/place";

export const approvePlaceSchema = z.object({
  placeId: z.string().uuid("ID tempat tidak valid."),
  name: z
    .string()
    .trim()
    .min(2, "Nama tempat minimal 2 karakter.")
    .max(120, "Nama tempat maksimal 120 karakter."),
  city: z.string().trim().max(120, "Nama kota maksimal 120 karakter.").nullable().optional(),
});

export const rejectPlaceSchema = z.object({
  placeId: z.string().uuid("ID tempat tidak valid."),
  reason: z
    .string()
    .trim()
    .min(5, "Alasan penolakan minimal 5 karakter.")
    .max(500, "Alasan penolakan maksimal 500 karakter."),
});

export const updatePlaceAdminSchema = z.object({
  placeId: z.string().uuid("ID tempat tidak valid."),
  name: z
    .string()
    .trim()
    .min(2, "Nama tempat minimal 2 karakter.")
    .max(120, "Nama tempat maksimal 120 karakter."),
  category: z.enum(PLACE_CATEGORIES, {
    message: "Pilih kategori tempat.",
  }),
  address: z.string().trim().max(300, "Alamat maksimal 300 karakter.").nullable().optional(),
  city: z.string().trim().max(120, "Nama kota maksimal 120 karakter.").nullable().optional(),
  opening_hours: z
    .string()
    .trim()
    .max(200, "Jam buka maksimal 200 karakter.")
    .nullable()
    .optional(),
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
  notes: z.string().trim().max(500, "Catatan maksimal 500 karakter.").nullable().optional(),
});

export const deletePlaceSchema = z.object({
  placeId: z.string().uuid("ID tempat tidak valid."),
});

export const REPORT_ACTION_STATUSES = ["resolved", "dismissed"] as const;
export const resolveReportSchema = z.object({
  reportId: z.string().uuid("ID laporan tidak valid."),
  status: z.enum(REPORT_ACTION_STATUSES, {
    message: "Status laporan tidak valid.",
  }),
});

export const CONFIRMATION_MODERATION_STATUSES = ["applied", "rejected"] as const;
export const reviewConfirmationSchema = z.object({
  confirmationId: z.string().uuid("ID konfirmasi tidak valid."),
  status: z.enum(CONFIRMATION_MODERATION_STATUSES, {
    message: "Status moderasi konfirmasi tidak valid.",
  }),
});

export type ApprovePlaceInput = z.infer<typeof approvePlaceSchema>;
export type RejectPlaceInput = z.infer<typeof rejectPlaceSchema>;
export type UpdatePlaceAdminInput = z.infer<typeof updatePlaceAdminSchema>;
export type DeletePlaceInput = z.infer<typeof deletePlaceSchema>;
export type ResolveReportInput = z.infer<typeof resolveReportSchema>;
export type ReviewConfirmationInput = z.infer<typeof reviewConfirmationSchema>;
