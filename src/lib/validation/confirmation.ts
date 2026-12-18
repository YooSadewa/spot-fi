import { z } from "zod";
import { OUTLET_LEVELS, WIFI_QUALITIES } from "@/lib/validation/place";

export const CONFIRM_VOTES = ["still_correct", "changed"] as const;

export const submitConfirmationSchema = z
  .object({
    placeId: z.string().uuid("ID tempat tidak valid."),
    vote: z.enum(CONFIRM_VOTES, {
      message: "Pilih jenis konfirmasi.",
    }),
    outlet_level: z
      .enum(OUTLET_LEVELS, {
        message: "Pilih ketersediaan colokan.",
      })
      .nullable()
      .optional(),
    wifi_quality: z
      .enum(WIFI_QUALITIES, {
        message: "Pilih kualitas Wifi.",
      })
      .nullable()
      .optional(),
    wifi_speed_mbps: z
      .number({ message: "Kecepatan Wifi harus berupa angka." })
      .finite("Kecepatan Wifi harus berupa angka.")
      .min(0, "Kecepatan Wifi minimal 0 Mbps.")
      .max(10000, "Kecepatan Wifi maksimal 10.000 Mbps.")
      .nullable()
      .optional(),
    note: z.string().trim().max(300, "Catatan maksimal 300 karakter.").optional(),
  })
  .refine(
    (data) => {
      if (data.vote !== "changed") {
        return true;
      }
      return (
        (data.outlet_level !== undefined && data.outlet_level !== null) ||
        (data.wifi_quality !== undefined && data.wifi_quality !== null) ||
        (data.wifi_speed_mbps !== undefined && data.wifi_speed_mbps !== null)
      );
    },
    {
      message: "Pilih minimal satu perubahan kondisi colokan, Wifi, atau kecepatan.",
      path: ["outlet_level"],
    },
  );

export type SubmitConfirmationInput = z.infer<typeof submitConfirmationSchema>;
