"use client";

import { Table2, BarChart3 } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/**
 * Chart colour roles, validated with the dataviz palette checker
 * (scripts/validate_palette.js — all checks PASS on the card surface in both modes):
 *   light  ai #7d53dc · staff #008f83 · open #d27908   on #ffffff
 *   dark   ai #9274e8 · staff #00a9a2 · open #cb7f00   on #15191f
 * Same hue families as the app tokens (AI violet, primary teal, queued amber),
 * stepped for chart marks. Single-series and sequential charts use the teal slot.
 */
export const VIZ_ROOT =
  "[--viz-ai:#7d53dc] [--viz-staff:#008f83] [--viz-open:#d27908] [--viz-surface:var(--card)] " +
  "dark:[--viz-ai:#9274e8] dark:[--viz-staff:#00a9a2] dark:[--viz-open:#cb7f00]";

export const SERIES = {
  ai: "var(--viz-ai)",
  staff: "var(--viz-staff)",
  open: "var(--viz-open)",
} as const;

/** Single-series colour (one series → one hue; the title names it, no legend). */
export const SINGLE = "var(--viz-staff)";

/** Sequential step: one hue mixed toward the surface (near zero recedes into the card). */
export function seqColor(t: number) {
  const pct = Math.round(24 + Math.max(0, Math.min(1, t)) * 76);
  return `color-mix(in oklch, var(--viz-staff) ${pct}%, var(--viz-surface))`;
}

// ── Tooltip ──────────────────────────────────────────────────────────

type TipState = { x: number; y: number; content: ReactNode } | null;
const TipContext = createContext<(t: TipState) => void>(() => {});

/** One floating tooltip for every mark inside; shows on hover and keyboard focus. */
export function TooltipLayer({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<TipState>(null);
  return (
    <TipContext.Provider value={setTip}>
      {children}
      {tip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-50 min-w-28 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.content}
        </div>
      )}
    </TipContext.Provider>
  );
}

/** Props that make an element a hover/focus target for the shared tooltip. */
export function useTip() {
  const setTip = useContext(TipContext);
  return useCallback(
    (content: ReactNode) => ({
      tabIndex: 0,
      onPointerMove: (e: React.PointerEvent) => setTip({ x: e.clientX, y: e.clientY, content }),
      onPointerLeave: () => setTip(null),
      onFocus: (e: React.FocusEvent<HTMLElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        setTip({ x: r.left + r.width / 2, y: r.top, content });
      },
      onBlur: () => setTip(null),
    }),
    [setTip],
  );
}

/** Tooltip body: value first (strong), label after; a short line-key carries the series colour. */
export function TipRow({ color, label, value }: { color?: string; label: string; value: ReactNode }) {
  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      {color && <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: color }} />}
      <span className="tabular font-semibold">{value}</span>
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}

// ── Legend ───────────────────────────────────────────────────────────

export function Legend({ items }: { items: { color: string; label: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

// ── Card ─────────────────────────────────────────────────────────────

/** Chart card: title, one-line hint, chart ⇄ table toggle. */
export function ChartCard({
  title,
  hint,
  chart,
  table,
  className,
  empty,
}: {
  title: string;
  hint?: string;
  chart: ReactNode;
  table?: ReactNode;
  className?: string;
  /** Rendered instead of chart/table when there is no data. */
  empty?: ReactNode;
}) {
  const { t } = useI18n();
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={cn("flex min-w-0 flex-col rounded-lg border bg-card", className)}>
      <header className="flex items-start justify-between gap-3 px-3 pt-3">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold">{title}</h2>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        {table && !empty && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-pressed={asTable}
                  aria-label={asTable ? t("analytics.table.hide") : t("analytics.table.show")}
                  onClick={() => setAsTable((v) => !v)}
                >
                  {asTable ? <BarChart3 /> : <Table2 />}
                </Button>
              }
            />
            <TooltipContent>{asTable ? t("analytics.table.hide") : t("analytics.table.show")}</TooltipContent>
          </Tooltip>
        )}
      </header>
      <div className="min-h-0 flex-1 p-3">{empty ?? (asTable ? table : chart)}</div>
    </section>
  );
}

/** Compact data table used by every chart's table view. */
export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="max-h-72 overflow-auto scrollbar-thin">
      <table className="w-full text-start text-xs">
        <thead className="sticky top-0 bg-card text-muted-foreground">
          <tr className="border-b">
            {head.map((h, i) => (
              <th key={h} className={cn("px-2 py-1.5 font-medium", i === 0 ? "text-start" : "text-end")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, ci) => (
                <td key={ci} className={cn("px-2 py-1.5", ci === 0 ? "text-start" : "tabular text-end")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Round axis maximum to a clean tick (1, 2, 5 × 10^n). */
export function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
