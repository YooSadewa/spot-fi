"use server";

import { revalidatePath } from "next/cache";
import { APP_TEXT } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import {
  submitConfirmationSchema,
  type SubmitConfirmationInput,
} from "@/lib/validation/confirmation";
import { normalizeOptionalText } from "@/lib/validation/place";
import type { Enums } from "@/types/database";

export type ConfirmationActionErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "PLACE_UNAVAILABLE"
  | "COOLDOWN_ACTIVE"
  | "UPSERT_FAILED";

export type ConfirmationActionResult =
  | {
      ok: true;
      data: {
        vote: Enums<"confirm_vote">;
        reviewStatus: Enums<"confirmation_review_status">;
        cycleStartedAt: string;
      };
    }
  | { ok: false; error: { code: ConfirmationActionErrorCode; message: string } };

function isCooldownErrorMessage(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("cooldown_active") ||
    normalized.includes("cooldown konfirmasi") ||
    normalized.includes("30 hari")
  );
}

export async function submitConfirmation(
  rawInput: SubmitConfirmationInput,
): Promise<ConfirmationActionResult> {
  const parsed = submitConfirmationSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: firstIssue?.message ?? APP_TEXT.confirmSubmitError,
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
        message: APP_TEXT.confirmUnauthenticatedError,
      },
    };
  }

  const { placeId, vote, outlet_level, wifi_quality, wifi_speed_mbps, note } = parsed.data;

  const { data: place, error: placeError } = await supabase
    .from("places")
    .select("id, status")
    .eq("id", placeId)
    .maybeSingle();

  if (placeError || !place || place.status !== "approved") {
    return {
      ok: false,
      error: {
        code: "PLACE_UNAVAILABLE",
        message: APP_TEXT.confirmUnavailableError,
      },
    };
  }

  const isChanged = vote === "changed";

  const { data, error } = await supabase
    .from("place_confirmations")
    .upsert(
      {
        place_id: placeId,
        user_id: user.id,
        vote,
        observed_outlet_level: isChanged ? (outlet_level ?? null) : null,
        observed_wifi_quality: isChanged ? (wifi_quality ?? null) : null,
        observed_wifi_speed_mbps: isChanged ? (wifi_speed_mbps ?? null) : null,
        note: normalizeOptionalText(note),
      },
      { onConflict: "place_id,user_id" },
    )
    .select("review_status, cycle_started_at")
    .single();

  if (error || !data) {
    if (error && isCooldownErrorMessage(error.message)) {
      return {
        ok: false,
        error: {
          code: "COOLDOWN_ACTIVE",
          message: APP_TEXT.confirmCooldownError,
        },
      };
    }

    return {
      ok: false,
      error: {
        code: "UPSERT_FAILED",
        message: APP_TEXT.confirmSubmitError,
      },
    };
  }

  revalidatePath(`/places/${placeId}`);
  revalidatePath("/");
  revalidatePath("/admin/places");

  return {
    ok: true,
    data: {
      vote,
      reviewStatus: data.review_status,
      cycleStartedAt: data.cycle_started_at,
    },
  };
}
