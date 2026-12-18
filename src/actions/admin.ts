"use server";

import { revalidatePath } from "next/cache";
import { APP_TEXT } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import {
  approvePlaceSchema,
  deletePlaceSchema,
  rejectPlaceSchema,
  resolveReportSchema,
  reviewConfirmationSchema,
  updatePlaceAdminSchema,
  type ApprovePlaceInput,
  type DeletePlaceInput,
  type RejectPlaceInput,
  type ResolveReportInput,
  type ReviewConfirmationInput,
  type UpdatePlaceAdminInput,
} from "@/lib/validation/admin";
import { normalizeOptionalText } from "@/lib/validation/place";
import type { Enums } from "@/types/database";

export type AdminActionErrorCode =
  "VALIDATION_ERROR" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "ACTION_FAILED";

export type AdminActionResult<T = { id: string }> =
  { ok: true; data: T } | { ok: false; error: { code: AdminActionErrorCode; message: string } };

async function requireAdminSession(): Promise<
  | { ok: true; supabase: Awaited<ReturnType<typeof createClient>>; userId: string }
  | { ok: false; error: { code: AdminActionErrorCode; message: string } }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: {
        code: "UNAUTHENTICATED",
        message: APP_TEXT.adminUnauthenticatedError,
      },
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || profile?.role !== "admin") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: APP_TEXT.adminForbiddenError,
      },
    };
  }

  return { ok: true, supabase, userId: user.id };
}

function revalidateModerationPaths(placeId?: string) {
  revalidatePath("/");
  revalidatePath("/admin/places");
  revalidatePath("/admin/confirmations");
  revalidatePath("/admin/reports");
  revalidatePath("/sitemap.xml");
  if (placeId) {
    revalidatePath(`/places/${placeId}`);
  }
}

export async function approvePlace(rawInput: ApprovePlaceInput): Promise<AdminActionResult> {
  const parsed = approvePlaceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? APP_TEXT.adminActionFailedError,
      },
    };
  }

  const session = await requireAdminSession();
  if (!session.ok) return session;

  const { placeId, name, city } = parsed.data;
  const { data, error } = await session.supabase
    .from("places")
    .update({
      status: "approved",
      name,
      city: normalizeOptionalText(city),
    })
    .eq("id", placeId)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: { code: "ACTION_FAILED", message: APP_TEXT.adminActionFailedError },
    };
  }
  if (!data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: APP_TEXT.adminNotFoundError },
    };
  }

  revalidateModerationPaths(data.id);
  return { ok: true, data: { id: data.id } };
}

export async function rejectPlace(rawInput: RejectPlaceInput): Promise<AdminActionResult> {
  const parsed = rejectPlaceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? APP_TEXT.adminActionFailedError,
      },
    };
  }

  const session = await requireAdminSession();
  if (!session.ok) return session;

  const { placeId, reason } = parsed.data;
  const { data, error } = await session.supabase
    .from("places")
    .update({
      status: "rejected",
      rejection_reason: reason,
    })
    .eq("id", placeId)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: { code: "ACTION_FAILED", message: APP_TEXT.adminActionFailedError },
    };
  }
  if (!data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: APP_TEXT.adminNotFoundError },
    };
  }

  revalidateModerationPaths(data.id);
  return { ok: true, data: { id: data.id } };
}

export async function updatePlaceByAdmin(
  rawInput: UpdatePlaceAdminInput,
): Promise<AdminActionResult> {
  const parsed = updatePlaceAdminSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? APP_TEXT.adminActionFailedError,
      },
    };
  }

  const session = await requireAdminSession();
  if (!session.ok) return session;

  const {
    placeId,
    name,
    category,
    address,
    city,
    opening_hours,
    outlet_level,
    wifi_quality,
    wifi_speed_mbps,
    notes,
  } = parsed.data;

  const { data, error } = await session.supabase
    .from("places")
    .update({
      name,
      category,
      address: normalizeOptionalText(address),
      city: normalizeOptionalText(city),
      opening_hours: normalizeOptionalText(opening_hours),
      outlet_level,
      wifi_quality,
      wifi_speed_mbps: wifi_speed_mbps ?? null,
      notes: normalizeOptionalText(notes),
    })
    .eq("id", placeId)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: { code: "ACTION_FAILED", message: APP_TEXT.adminActionFailedError },
    };
  }
  if (!data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: APP_TEXT.adminNotFoundError },
    };
  }

  revalidateModerationPaths(data.id);
  return { ok: true, data: { id: data.id } };
}

export async function deletePlaceByAdmin(rawInput: DeletePlaceInput): Promise<AdminActionResult> {
  const parsed = deletePlaceSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? APP_TEXT.adminActionFailedError,
      },
    };
  }

  const session = await requireAdminSession();
  if (!session.ok) return session;

  const { data, error } = await session.supabase
    .from("places")
    .delete()
    .eq("id", parsed.data.placeId)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: { code: "ACTION_FAILED", message: APP_TEXT.adminActionFailedError },
    };
  }
  if (!data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: APP_TEXT.adminNotFoundError },
    };
  }

  revalidateModerationPaths(data.id);
  return { ok: true, data: { id: data.id } };
}

export async function resolveReport(
  rawInput: ResolveReportInput,
): Promise<AdminActionResult<{ id: string; status: Enums<"report_status"> }>> {
  const parsed = resolveReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? APP_TEXT.adminActionFailedError,
      },
    };
  }

  const session = await requireAdminSession();
  if (!session.ok) return session;

  const { reportId, status } = parsed.data;
  const { data, error } = await session.supabase
    .from("place_reports")
    .update({
      status,
      resolved_by: session.userId,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", reportId)
    .select("id, place_id, status")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: { code: "ACTION_FAILED", message: APP_TEXT.adminActionFailedError },
    };
  }
  if (!data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: APP_TEXT.adminNotFoundError },
    };
  }

  revalidateModerationPaths(data.place_id);
  return { ok: true, data: { id: data.id, status: data.status } };
}

export async function reviewPendingConfirmation(
  rawInput: ReviewConfirmationInput,
): Promise<AdminActionResult<{ id: string; reviewStatus: Enums<"confirmation_review_status"> }>> {
  const parsed = reviewConfirmationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? APP_TEXT.adminActionFailedError,
      },
    };
  }

  const session = await requireAdminSession();
  if (!session.ok) return session;

  const { confirmationId, status } = parsed.data;
  const { data, error } = await session.supabase
    .from("place_confirmations")
    .update({ review_status: status })
    .eq("id", confirmationId)
    .select("id, place_id, review_status")
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: { code: "ACTION_FAILED", message: APP_TEXT.adminActionFailedError },
    };
  }
  if (!data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: APP_TEXT.adminNotFoundError },
    };
  }

  revalidateModerationPaths(data.place_id);
  return { ok: true, data: { id: data.id, reviewStatus: data.review_status } };
}
