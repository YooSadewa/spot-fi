import { z } from "zod";

export const REPORT_REASONS = ["wrong_info", "closed", "duplicate", "spam", "other"] as const;

export const createReportSchema = z.object({
  placeId: z.string().uuid("ID tempat tidak valid."),
  reason: z.enum(REPORT_REASONS, {
    message: "Pilih alasan laporan.",
  }),
  detail: z.string().trim().max(500, "Detail laporan maksimal 500 karakter.").optional(),
});

export type CreateReportInput = z.infer<typeof createReportSchema>;
