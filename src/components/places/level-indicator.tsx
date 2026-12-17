import { Wifi, Zap } from "lucide-react";
import { APP_TEXT, OUTLET_LEVEL_STEPS, WIFI_QUALITY_STEPS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Enums } from "@/types/database";

const TOTAL_STEPS = [1, 2, 3, 4] as const;

export function OutletLevelIndicator({ level }: { level: Enums<"outlet_level"> }) {
  const activeCount = OUTLET_LEVEL_STEPS[level];
  const isMax = activeCount === 4;

  return (
    <div
      role="img"
      aria-label={APP_TEXT.outletAriaLabel(activeCount)}
      className="inline-flex items-center gap-2"
    >
      <Zap
        className={cn("h-4 w-4", isMax ? "text-primary" : "text-level-active")}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <div className="flex items-center gap-1" aria-hidden="true">
        {TOTAL_STEPS.map((step) => (
          <span
            key={step}
            className={cn(
              "h-2 w-2 rounded-full",
              step <= activeCount
                ? isMax
                  ? "bg-primary"
                  : "bg-level-active"
                : "bg-level-inactive",
            )}
          />
        ))}
      </div>
    </div>
  );
}

export function WifiQualityIndicator({ quality }: { quality: Enums<"wifi_quality"> }) {
  const activeCount = WIFI_QUALITY_STEPS[quality];
  const isMax = activeCount === 4;

  return (
    <div
      role="img"
      aria-label={APP_TEXT.wifiAriaLabel(activeCount)}
      className="inline-flex items-center gap-2"
    >
      <Wifi
        className={cn("h-4 w-4", isMax ? "text-primary" : "text-level-active")}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <div className="flex items-center gap-1" aria-hidden="true">
        {TOTAL_STEPS.map((step) => (
          <span
            key={step}
            className={cn(
              "h-1.5 w-3.5 rounded-full",
              step <= activeCount
                ? isMax
                  ? "bg-primary"
                  : "bg-level-active"
                : "bg-level-inactive",
            )}
          />
        ))}
      </div>
    </div>
  );
}
