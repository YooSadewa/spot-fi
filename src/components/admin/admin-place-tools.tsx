"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Loader2, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deletePlaceByAdmin, updatePlaceByAdmin } from "@/actions/admin";
import { APP_TEXT, CATEGORY_LABELS, OUTLET_LABELS, WIFI_LABELS } from "@/lib/constants";
import type { PlaceDetail } from "@/lib/places-queries";
import { cn } from "@/lib/utils";
import { OUTLET_LEVELS, PLACE_CATEGORIES, WIFI_QUALITIES } from "@/lib/validation/place";
import type { Enums } from "@/types/database";

export function AdminPlaceTools({ place }: { place: PlaceDetail }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [name, setName] = useState(place.name);
  const [category, setCategory] = useState<Enums<"place_category">>(place.category);
  const [city, setCity] = useState(place.city ?? "");
  const [address, setAddress] = useState(place.address ?? "");
  const [openingHours, setOpeningHours] = useState(place.opening_hours ?? "");
  const [outletLevel, setOutletLevel] = useState<Enums<"outlet_level">>(place.outlet_level);
  const [wifiQuality, setWifiQuality] = useState<Enums<"wifi_quality">>(place.wifi_quality);
  const [wifiSpeedInput, setWifiSpeedInput] = useState(
    place.wifi_speed_mbps !== null ? String(place.wifi_speed_mbps) : "",
  );
  const [notes, setNotes] = useState(place.notes ?? "");

  const [busyAction, setBusyAction] = useState<"save" | "delete" | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null,
  );

  function openEditForm() {
    setName(place.name);
    setCategory(place.category);
    setCity(place.city ?? "");
    setAddress(place.address ?? "");
    setOpeningHours(place.opening_hours ?? "");
    setOutletLevel(place.outlet_level);
    setWifiQuality(place.wifi_quality);
    setWifiSpeedInput(place.wifi_speed_mbps !== null ? String(place.wifi_speed_mbps) : "");
    setNotes(place.notes ?? "");
    setFeedback(null);
    setIsEditing((prev) => !prev);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedSpeed = wifiSpeedInput.trim();
    const parsedSpeed = trimmedSpeed.length > 0 ? Number(trimmedSpeed) : null;
    if (trimmedSpeed.length > 0 && !Number.isFinite(parsedSpeed)) {
      setFeedback({ type: "error", message: "Kecepatan Wifi harus berupa angka." });
      return;
    }

    setBusyAction("save");
    setFeedback(null);
    try {
      const result = await updatePlaceByAdmin({
        placeId: place.id,
        name,
        category,
        city: city.trim() || null,
        address: address.trim() || null,
        opening_hours: openingHours.trim() || null,
        outlet_level: outletLevel,
        wifi_quality: wifiQuality,
        wifi_speed_mbps: parsedSpeed,
        notes: notes.trim() || null,
      });

      if (!result.ok) {
        setFeedback({ type: "error", message: result.error.message });
        return;
      }

      setIsEditing(false);
      setFeedback({ type: "success", message: APP_TEXT.adminUpdatePlaceSuccess });
      await queryClient.invalidateQueries({ queryKey: ["places"] });
      router.refresh();
    } catch {
      setFeedback({ type: "error", message: APP_TEXT.adminActionFailedError });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDelete() {
    setBusyAction("delete");
    setFeedback(null);
    try {
      const result = await deletePlaceByAdmin({ placeId: place.id });
      if (!result.ok) {
        setFeedback({ type: "error", message: result.error.message });
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ["places"] });
      router.push("/admin/places");
      router.refresh();
    } catch {
      setFeedback({ type: "error", message: APP_TEXT.adminActionFailedError });
    } finally {
      setBusyAction(null);
    }
  }

  const isBusy = busyAction !== null;

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-primary/25 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">
              {APP_TEXT.adminEditSectionTitle}
            </h2>
          </div>
          <p className="text-xs leading-5 text-secondary-text">
            {APP_TEXT.adminEditSectionSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isBusy}
            aria-expanded={isEditing}
            onClick={openEditForm}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{APP_TEXT.adminEditToggleButton}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            aria-expanded={isDeleteConfirmOpen}
            onClick={() => {
              setFeedback(null);
              setIsDeleteConfirmOpen((prev) => !prev);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-error/30 bg-error-tint px-3.5 text-xs font-semibold text-error transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{APP_TEXT.adminDeleteButton}</span>
          </button>
        </div>
      </div>

      {isDeleteConfirmOpen ? (
        <div className="flex flex-col gap-3 rounded-xl border border-error/30 bg-error-tint p-4">
          <p className="text-xs font-medium text-error">{APP_TEXT.adminDeleteConfirmPrompt}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleDelete()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-error px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {busyAction === "delete" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              <span>
                {busyAction === "delete"
                  ? APP_TEXT.adminDeletingButton
                  : APP_TEXT.adminDeleteConfirmButton}
              </span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIsDeleteConfirmOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-60"
            >
              {APP_TEXT.reportCancelLabel}
            </button>
          </div>
        </div>
      ) : null}

      {isEditing ? (
        <form
          onSubmit={(event) => void handleSave(event)}
          className="flex flex-col gap-3.5 rounded-xl border border-border bg-background p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="admin-edit-name" className="text-xs font-semibold text-foreground">
                {APP_TEXT.newPlaceNameLabel}
              </label>
              <input
                id="admin-edit-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="admin-edit-city" className="text-xs font-semibold text-foreground">
                {APP_TEXT.adminPlaceCityLabel}
              </label>
              <input
                id="admin-edit-city"
                type="text"
                maxLength={120}
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="admin-edit-category"
                className="text-xs font-semibold text-foreground"
              >
                {APP_TEXT.newPlaceCategoryLabel}
              </label>
              <select
                id="admin-edit-category"
                value={category}
                onChange={(event) => setCategory(event.target.value as Enums<"place_category">)}
                className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
              >
                {PLACE_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {CATEGORY_LABELS[item]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="admin-edit-hours" className="text-xs font-semibold text-foreground">
                {APP_TEXT.detailHoursLabel}
              </label>
              <input
                id="admin-edit-hours"
                type="text"
                maxLength={200}
                value={openingHours}
                onChange={(event) => setOpeningHours(event.target.value)}
                className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="admin-edit-address" className="text-xs font-semibold text-foreground">
              {APP_TEXT.newPlaceAddressLabel}
            </label>
            <input
              id="admin-edit-address"
              type="text"
              maxLength={300}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-foreground">
                {APP_TEXT.detailOutletTitle}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {OUTLET_LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setOutletLevel(level)}
                    className={cn(
                      "min-h-[40px] rounded-xl border px-2 text-xs font-semibold transition-colors",
                      outletLevel === level
                        ? "border-primary bg-accent-tint text-primary"
                        : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    {OUTLET_LABELS[level]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-foreground">
                {APP_TEXT.detailWifiTitle}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {WIFI_QUALITIES.map((quality) => (
                  <button
                    key={quality}
                    type="button"
                    onClick={() => setWifiQuality(quality)}
                    className={cn(
                      "min-h-[40px] rounded-xl border px-2 text-xs font-semibold transition-colors",
                      wifiQuality === quality
                        ? "border-primary bg-accent-tint text-primary"
                        : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    {WIFI_LABELS[quality]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="admin-edit-speed" className="text-xs font-semibold text-foreground">
                {APP_TEXT.confirmWifiSpeedLabel}
              </label>
              <input
                id="admin-edit-speed"
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={10000}
                value={wifiSpeedInput}
                onChange={(event) => setWifiSpeedInput(event.target.value)}
                className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="admin-edit-notes" className="text-xs font-semibold text-foreground">
                {APP_TEXT.detailNotesLabel}
              </label>
              <input
                id="admin-edit-notes"
                type="text"
                maxLength={500}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-ring/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {busyAction === "save" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>
                {busyAction === "save"
                  ? APP_TEXT.adminSavingChangesButton
                  : APP_TEXT.adminSaveChangesButton}
              </span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIsEditing(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-60"
            >
              {APP_TEXT.confirmCancelUpdate}
            </button>
          </div>
        </form>
      ) : null}

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
            feedback.type === "error"
              ? "border-error/30 bg-error-tint text-error"
              : "border-success/30 bg-success-tint text-success",
          )}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}
    </section>
  );
}
