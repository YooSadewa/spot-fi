"use server";

import { revalidatePath } from "next/cache";
import { APP_TEXT } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { normalizeOptionalText } from "@/lib/validation/place";
import { createReportSchema, type CreateReportInput } from "@/lib/validation/report";

export type ReportActionErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "DUPLICATE_REPORT"
  | "COOLDOWN_ACTIVE"
  | "RATE_LIMIT"
  | "INSERT_FAILED";

export type ReportActionResult =
  | { ok: true; data: { id: string } }
  | { ok: false; error: { code: ReportActionErrorCode; message: string } };

function isCooldownErrorMessage(message: string): boolean {
  const normalized = message.toLowerCase();
  return normalized.includes("cooldown laporan") || normalized.includes("30 hari");
}

function isRateLimitErrorMessage(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("batas laporan harian") ||
    normalized.includes("rate limit") ||
    normalized.includes("tercapai")
  );
}

function isDuplicateOpenReportError(code: string | undefined, message: string): boolean {
  if (code === "23505") return true;
  const normalized = message.toLowerCase();
  return (
    normalized.includes("place_reports_one_open_per_user") || normalized.includes("duplicate key")
  );
}

export async function createReport(rawInput: CreateReportInput): Promise<ReportActionResult> {
  const parsed = createReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: firstIssue?.message ?? APP_TEXT.reportSubmitError,
      },
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: APP_TEXT.reportUnauthenticatedError,
      },
    };
  }

  const { placeId, reason, detail } = parsed.data;

  const { data, error } = await supabase
    .from("place_reports")
    .insert({
      place_id: placeId,
      reporter_id: user.id,
      reason,
      detail: normalizeOptionalText(detail),
      status: "open",
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error && isDuplicateOpenReportError(error.code, error.message)) {
      return {
        ok: false,
        error: {
          code: "DUPLICATE_REPORT",
          message: APP_TEXT.reportDuplicateError,
        },
      };
    }

    if (error && isCooldownErrorMessage(error.message)) {
      return {
        ok: false,
        error: {
          code: "COOLDOWN_ACTIVE",
          message: APP_TEXT.reportCooldownError,
        },
      };
    }

    if (error && isRateLimitErrorMessage(error.message)) {
      return {
        ok: false,
        error: {
          code: "RATE_LIMIT",
          message: APP_TEXT.reportRateLimitError,
        },
      };
    }

    return {
      ok: false,
      error: {
        code: "INSERT_FAILED",
        message: APP_TEXT.reportSubmitError,
      },
    };
  }

  revalidatePath(`/places/${placeId}`);
  revalidatePath("/admin/reports");

  return {
    ok: true,
    data: { id: data.id },
  };
}
