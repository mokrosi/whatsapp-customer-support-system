"use client";

import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/** "n / max" with a slim bar; colour follows the load. */
export function CapacityBar({ used, max }: { used: number; max: number }) {
  const { t } = useI18n();
  const ratio = max > 0 ? used / max : 1;
  const fill = ratio >= 1 ? "bg-danger" : ratio >= 0.75 ? "bg-queued" : ratio >= 0.5 ? "bg-primary" : "bg-open";
  return (
    <div className="flex items-center gap-2" aria-label={t("dashboard.team.capacity", { used, max })}>
      <span
        className={cn("tabular min-w-10 text-xs", ratio >= 1 ? "font-semibold text-danger-fg" : "text-foreground")}
        dir="ltr"
      >
        {used} / {max}
      </span>
      <div className="h-1 w-20 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", fill)} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      </div>
    </div>
  );
}
