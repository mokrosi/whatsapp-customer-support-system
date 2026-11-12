"use client";

import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { Legend, niceMax, seqColor, SERIES, SINGLE, TipRow, useTip } from "./viz";

// ── Stacked columns: conversations per day ───────────────────────────

export type DailyPoint = { date: string; ai: number; staff: number; open: number };

const STACK = ["ai", "staff", "open"] as const; // bottom → top; validated adjacent order

/**
 * Stacked columns, one per local day. Time runs in reading direction (mirrors in
 * Arabic) and the y-axis sits on the start side, like the rest of the layout.
 */
export function DailyVolumeChart({ data }: { data: DailyPoint[] }) {
  const { t, locale } = useI18n();
  const tip = useTip();
  const totals = data.map((d) => d.ai + d.staff + d.open);
  const max = niceMax(Math.max(1, ...totals));
  const ticks = [...new Set([0, 0.5, 1].map((f) => Math.round(max * f)))];
  const labelEvery = data.length > 45 ? 14 : data.length > 10 ? 5 : 1;
  const dayFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-OM-u-nu-latn" : "en-GB", { day: "numeric", month: "short" });
  const label = (iso: string) => dayFmt.format(new Date(`${iso}T12:00:00`));
  const names = { ai: t("analytics.series.ai"), staff: t("analytics.series.staff"), open: t("analytics.series.open") };

  return (
    <div className="space-y-2">
      <Legend items={STACK.map((k) => ({ color: SERIES[k], label: names[k] }))} />
      <div className="flex gap-2">
        {/* y-axis (start side) */}
        <div className="relative h-44 w-7 shrink-0 text-[10px] text-muted-foreground">
          {ticks.map((v) => (
            <span key={v} className="tabular absolute end-0 translate-y-1/2" style={{ bottom: `${(v / max) * 100}%` }}>
              {v}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-44">
            {ticks.map((v) => (
              <div key={v} className={cn("absolute inset-x-0 h-px", v === 0 ? "bg-border" : "bg-border/50")} style={{ bottom: `${(v / max) * 100}%` }} />
            ))}
            <div className="absolute inset-0 flex items-end">
              {data.map((d, i) => {
                const total = totals[i];
                const segs = STACK.filter((k) => d[k] > 0);
                return (
                  <div
                    key={d.date}
                    {...tip(
                      <div className="space-y-0.5">
                        <div className="mb-1 font-medium">{label(d.date)}</div>
                        {[...STACK].reverse().map((k) => (
                          <TipRow key={k} color={SERIES[k]} label={names[k]} value={d[k]} />
                        ))}
                        <div className="mt-1 border-t pt-1">
                          <TipRow label={t("analytics.table.total")} value={total} />
                        </div>
                      </div>,
                    )}
                    aria-label={`${label(d.date)}: ${total}`}
                    className="group flex h-full min-w-0 flex-1 flex-col-reverse items-center justify-start outline-none"
                  >
                    {/* 2px surface gap between stacked segments; 4px rounded data-end on the top segment only */}
                    <div className="flex w-[70%] max-w-6 flex-col-reverse gap-[2px] transition-opacity group-hover:opacity-80 group-focus-visible:opacity-80">
                      {segs.map((k, si) => (
                        <div
                          key={k}
                          style={{ height: `calc(${(d[k] / max) * 11}rem - 2px)`, background: SERIES[k] }}
                          className={cn("min-h-[2px] w-full", si === segs.length - 1 && "rounded-t-[4px]")}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-1 flex text-[10px] text-muted-foreground">
            {data.map((d, i) => (
              <div key={d.date} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">
                {i % labelEvery === 0 || i === data.length - 1 ? label(d.date) : ""}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Horizontal ranked bars (single series) ───────────────────────────

/** One series → one hue for every bar; value at the bar tip; label on the start side. */
export function BarList({
  rows,
  valueLabel,
}: {
  rows: { key: string; label: string; value: number }[];
  valueLabel: string;
}) {
  const tip = useTip();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li
          key={r.key}
          {...tip(<TipRow color={SINGLE} label={`${r.label} · ${valueLabel}`} value={r.value} />)}
          aria-label={`${r.label}: ${r.value}`}
          className="group grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span className="truncate text-xs" dir="auto">
            {r.label}
          </span>
          <span className="flex items-center gap-2">
            <span
              className="h-3 rounded-e-[4px] transition-opacity group-hover:opacity-80"
              style={{ width: `max(${(r.value / max) * 85}%, ${r.value > 0 ? "3px" : "0px"})`, background: SINGLE }}
            />
            <span className="tabular text-xs text-muted-foreground">{r.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// ── Heatmap: weekday × hour ───────────────────────────────────────────

const DAY_ORDER = [0, 1, 2, 3, 4, 5, 6]; // Sun → Sat (Oman work week starts Sunday)

/** Sequential single hue; near-zero recedes into the surface. Scale legend below. */
export function HoursHeatmap({ cells }: { cells: { dow: number; hour: number; count: number }[] }) {
  const { t, locale } = useI18n();
  const tip = useTip();
  const max = Math.max(1, ...cells.map((c) => c.count));
  const get = (dow: number, hour: number) => cells.find((c) => c.dow === dow && c.hour === hour)?.count ?? 0;
  const dayName = (dow: number) =>
    new Intl.DateTimeFormat(locale === "ar" ? "ar-OM" : "en-GB", { weekday: "short" }).format(new Date(Date.UTC(2024, 0, 7 + dow)));

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto scrollbar-thin">
        <div className="min-w-[560px]">
          {DAY_ORDER.map((dow) => (
            <div key={dow} className="flex items-center gap-2">
              <span className="w-10 shrink-0 text-[11px] text-muted-foreground">{dayName(dow)}</span>
              <div className="grid flex-1 grid-cols-24 gap-[2px] py-[1px]">
                {Array.from({ length: 24 }, (_, hour) => {
                  const v = get(dow, hour);
                  return (
                    <div
                      key={hour}
                      {...tip(
                        <div>
                          <div className="mb-0.5 font-medium" dir="ltr">
                            {dayName(dow)} · {String(hour).padStart(2, "0")}:00
                          </div>
                          <TipRow label={t("analytics.heat.messages", { n: "" }).trim()} value={v} />
                        </div>,
                      )}
                      tabIndex={-1}
                      aria-label={`${dayName(dow)} ${hour}:00 — ${v}`}
                      className={cn("h-5 rounded-[3px] hover:ring-2 hover:ring-ring/60", v === 0 && "bg-muted/60")}
                      style={v > 0 ? { background: seqColor(v / max) } : undefined}
                    />
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <span className="w-10 shrink-0" />
            <div className="grid flex-1 grid-cols-24 gap-[2px] text-[10px] text-muted-foreground">
              {Array.from({ length: 24 }, (_, h) => (
                <span key={h} className="tabular text-center">
                  {h % 3 === 0 ? String(h).padStart(2, "0") : ""}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>{t("analytics.heat.fewer")}</span>
        <div className="flex gap-[2px]">
          {[0.05, 0.25, 0.5, 0.75, 1].map((s) => (
            <span key={s} className="h-3 w-5 rounded-[3px]" style={{ background: seqColor(s) }} />
          ))}
        </div>
        <span>{t("analytics.heat.more")}</span>
      </div>
    </div>
  );
}

// ── Tall segmented bar: one whole, two or three parts ────────────────

/** Part-to-whole at a glance: 28px bar, share printed inside where it fits, names-only legend. */
export function SegmentedBar({ parts, title }: { parts: { label: string; value: number; color: string }[]; title: string }) {
  const tip = useTip();
  const total = parts.reduce((n, p) => n + p.value, 0);
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium">{title}</div>
      <div className="flex h-7 gap-[2px]" role="img" aria-label={`${title}: ${parts.map((p) => `${p.label} ${pct(p.value)}%`).join(", ")}`}>
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <div
              key={p.label}
              {...tip(<TipRow color={p.color} label={p.label} value={`${p.value} · ${pct(p.value)}%`} />)}
              className="flex min-w-0 items-center rounded-[4px] px-2 text-[11px] font-semibold text-white outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
              style={{ flexGrow: p.value, flexBasis: 0, background: p.color }}
            >
              {pct(p.value) >= 12 && <span className="tabular truncate">{pct(p.value)}%</span>}
            </div>
          ))}
      </div>
      <Legend items={parts.map((p) => ({ color: p.color, label: p.label }))} />
    </div>
  );
}
