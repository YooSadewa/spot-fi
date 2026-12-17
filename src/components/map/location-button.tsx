"use client";

import { Loader2, LocateFixed } from "lucide-react";
import { useState } from "react";
import { APP_TEXT } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function LocationButton({
  onLocate,
  onStatusMessage,
  className,
}: {
  onLocate: (coords: { lng: number; lat: number }) => void;
  onStatusMessage: (message: string | null) => void;
  className?: string;
}) {
  const [isLocating, setIsLocating] = useState(false);

  function handleClick() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      onStatusMessage(APP_TEXT.locationUnavailable);
      return;
    }

    setIsLocating(true);
    onStatusMessage(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        onLocate({
          lng: position.coords.longitude,
          lat: position.coords.latitude,
        });
      },
      (error) => {
        setIsLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          onStatusMessage(APP_TEXT.locationDenied);
        } else {
          onStatusMessage(APP_TEXT.locationUnavailable);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60_000,
      },
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isLocating}
      aria-label={isLocating ? APP_TEXT.locatingMe : APP_TEXT.locateMe}
      title={APP_TEXT.locateMe}
      className={cn(
        "inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border border-border bg-card text-foreground shadow-[0_4px_12px_rgba(17,17,17,0.08)] transition-colors duration-150 hover:bg-background disabled:opacity-60",
        className,
      )}
    >
      {isLocating ? (
        <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
      ) : (
        <LocateFixed className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  );
}
