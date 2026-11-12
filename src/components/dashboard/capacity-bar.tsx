"use client";

import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/** Segmented bar, one segment per chat slot; colour follows the load. */
export function CapacityBar({ used, max }: { used: number; max: number }) {
  const { t } = useI18n();
  const ratio = max > 0 ? used / max : 1;
  const fill = ratio >= 1 ? "bg-danger" : ratio >= 0.75 ? "bg-queued" : ratio >= 0.5 ? "bg-primary" : "bg-open";
  const slots = Math.max(max, used);
  return (
    <div className="flex items-center gap-2.5" aria-label={t("dashboard.team.capacity", { used, max })}>
      <div className="flex gap-1" dir="ltr">
        {Array.from({ length: slots }, (_, i) => (
          <span
            key={i}
            className={cn("h-2 w-5 rounded-full", i < used ? fill : "bg-muted ring-1 ring-inset ring-border")}
          />
        ))}
      </div>
      <span className={cn("tabular text-xs", ratio >= 1 ? "font-semibold text-danger-fg" : "text-muted-foreground")} dir="ltr">
        {used}/{max}
      </span>
    </div>
  );
}
