"use client";

import { Wifi, Zap } from "lucide-react";
import { APP_TEXT } from "@/lib/constants";
import type { PlacesFilter } from "@/lib/places-queries";
import { cn } from "@/lib/utils";

export function FilterBar({
  filter,
  onChange,
  className,
}: {
  filter: PlacesFilter;
  onChange: (next: PlacesFilter) => void;
  className?: string;
}) {
  return (
    <nav
      aria-label="Filter spot"
      className={cn("flex items-center gap-2 overflow-x-auto no-scrollbar", className)}
    >
      <button
        type="button"
        aria-pressed={filter.onlyOutlet}
        onClick={() => onChange({ ...filter, onlyOutlet: !filter.onlyOutlet })}
        className={cn(
          "inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors duration-150",
          filter.onlyOutlet
            ? "border-primary bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(17,17,17,0.06)]"
            : "border-border bg-card text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.05)] hover:bg-background",
        )}
      >
        <Zap
          className={cn(
            "h-4 w-4",
            filter.onlyOutlet ? "text-primary-foreground" : "text-secondary-text",
          )}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="whitespace-nowrap">{APP_TEXT.filterOutlet}</span>
      </button>

      <button
        type="button"
        aria-pressed={filter.onlyWifi}
        onClick={() => onChange({ ...filter, onlyWifi: !filter.onlyWifi })}
        className={cn(
          "inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors duration-150",
          filter.onlyWifi
            ? "border-primary bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(17,17,17,0.06)]"
            : "border-border bg-card text-foreground shadow-[0_2px_8px_rgba(17,17,17,0.05)] hover:bg-background",
        )}
      >
        <Wifi
          className={cn(
            "h-4 w-4",
            filter.onlyWifi ? "text-primary-foreground" : "text-secondary-text",
          )}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="whitespace-nowrap">{APP_TEXT.filterWifi}</span>
      </button>
    </nav>
  );
}
