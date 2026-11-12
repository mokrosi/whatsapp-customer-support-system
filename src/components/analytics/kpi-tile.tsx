"use client";

import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

export type Delta = {
  /** Signed change; null when there is nothing to compare against. */
  value: number | null;
  /** How to print the change. */
  kind: "percent" | "points" | "duration" | "rating";
  /** Is a rise good (conversations, CSAT) or bad (wait time, escalation)? */
  upIsGood: boolean;
};

/** Stat tile: label · value · one-line context · delta vs the previous period. */
export function KpiTile({
  label,
  value,
  hint,
  delta,
  days,
  valueDir,
}: {
  label: string;
  value: string;
  hint?: string;
  delta?: Delta;
  days: number;
  /** Force "ltr" for values like "3.7 / 5" that must not mirror in Arabic. */
  valueDir?: "ltr";
}) {
  const { t, fmt } = useI18n();

  let deltaText: string | null = null;
  let tone = "text-muted-foreground";
  let arrow = "";
  if (delta && delta.value !== null && Number.isFinite(delta.value)) {
    const v = delta.value;
    const abs = Math.abs(v);
    const shown =
      delta.kind === "percent"
        ? `${Math.round(abs)}%`
        : delta.kind === "points"
          ? t("analytics.points", { n: Math.round(abs) })
          : delta.kind === "duration"
            ? fmt.duration(abs)
            : abs.toFixed(1);
    if (abs < 0.05) {
      deltaText = t("analytics.noChange");
    } else {
      const good = v > 0 === delta.upIsGood;
      tone = good ? "text-open-fg" : "text-danger-fg";
      arrow = v > 0 ? "▲" : "▼";
      deltaText = v > 0 ? t("analytics.up", { value: shown }) : t("analytics.down", { value: shown });
    }
  }

  return (
    <div className="flex flex-col gap-0.5 rounded-lg border bg-card px-3 py-2.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-[22px] font-semibold leading-tight">
        <bdi dir={valueDir}>{value}</bdi>
      </span>
      {hint && <span className="truncate text-[11px] text-muted-foreground">{hint}</span>}
      <span className={cn("text-[11px]", tone)}>
        {deltaText ? (
          <>
            <span aria-hidden className="me-1 text-[9px]">
              {arrow}
            </span>
            {deltaText} <span className="text-muted-foreground">{t("analytics.vsPrevious", { days })}</span>
          </>
        ) : (
          <span className="text-muted-foreground">{t("analytics.noPrevious")}</span>
        )}
      </span>
    </div>
  );
}
