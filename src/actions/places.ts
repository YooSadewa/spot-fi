"use server";

import { revalidatePath } from "next/cache";
import { APP_TEXT } from "@/lib/constants";
import { reverseGeocodeCity } from "@/lib/geocode";
import { createClient } from "@/lib/supabase/server";
import {
  createPlaceSchema,
  normalizeOptionalText,
  type CreatePlaceInput,
} from "@/lib/validation/place";

export type ActionErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "RATE_LIMIT"
  | "INSERT_FAILED";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ActionErrorCode; message: string } };

function isRateLimitErrorMessage(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("batas tambah tempat harian") ||
    normalized.includes("rate limit") ||
    normalized.includes("tercapai")
  );
}

export async function createPlace(
  rawInput: CreatePlaceInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createPlaceSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: firstIssue?.message ?? APP_TEXT.newPlaceSubmitError,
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
        message: APP_TEXT.newPlaceUnauthenticatedError,
      },
    };
  }

  const { name, category, address, opening_hours, lat, lng, outlet_level, wifi_quality } =
    parsed.data;
  const city = await reverseGeocodeCity(lat, lng);
  const ewktPoint = `SRID=4326;POINT(${lng} ${lat})`;

  const { data, error } = await supabase
    .from("places")
    .insert({
      name,
      category,
      address: normalizeOptionalText(address),
      city,
      location: ewktPoint,
      opening_hours: normalizeOptionalText(opening_hours),
      outlet_level,
      wifi_quality,
      wifi_speed_mbps: parsed.data.wifi_speed_mbps ?? null,
      notes: normalizeOptionalText(parsed.data.notes),
      status: "pending",
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error && isRateLimitErrorMessage(error.message)) {
      return {
        ok: false,
        error: {
          code: "RATE_LIMIT",
          message: APP_TEXT.newPlaceRateLimitError,
        },
      };
    }

    return {
      ok: false,
      error: {
        code: "INSERT_FAILED",
        message: APP_TEXT.newPlaceSubmitError,
      },
    };
  }

  revalidatePath("/");

  return {
    ok: true,
    data: { id: data.id },
  };
}
