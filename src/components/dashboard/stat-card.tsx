import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tone = "primary" | "ai" | "queued" | "open" | "hold" | "closed" | "danger";

/** Static class strings per tone (Tailwind needs literal class names). */
export const TONE: Record<Tone, { tile: string; text: string; soft: string; bar: string }> = {
  primary: { tile: "bg-primary/12 text-primary", text: "text-primary", soft: "bg-primary/8 ring-primary/25", bar: "bg-primary" },
  ai: { tile: "bg-ai/12 text-ai-fg", text: "text-ai-fg", soft: "bg-ai/8 ring-ai/25", bar: "bg-ai" },
  queued: { tile: "bg-queued/18 text-queued-fg", text: "text-queued-fg", soft: "bg-queued/10 ring-queued/35", bar: "bg-queued" },
  open: { tile: "bg-open/12 text-open-fg", text: "text-open-fg", soft: "bg-open/8 ring-open/25", bar: "bg-open" },
  hold: { tile: "bg-hold/12 text-hold-fg", text: "text-hold-fg", soft: "bg-hold/8 ring-hold/25", bar: "bg-hold" },
  closed: { tile: "bg-closed/15 text-closed-fg", text: "text-closed-fg", soft: "bg-closed/8 ring-closed/25", bar: "bg-closed" },
  danger: { tile: "bg-danger/12 text-danger-fg", text: "text-danger-fg", soft: "bg-danger/8 ring-danger/25", bar: "bg-danger" },
};

/** KPI card: coloured icon tile, big number, one line of context. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  highlight,
  footer,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  tone: Tone;
  /** Tint the whole card in its tone (needs attention). */
  highlight?: boolean;
  footer?: ReactNode;
}) {
  const t = TONE[tone];
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs transition-colors",
        highlight && cn("ring-1 ring-inset", t.soft),
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", t.tile)}>
          <Icon className="size-[18px]" />
        </span>
      </div>
      <div className={cn("tabular text-3xl font-semibold leading-none tracking-tight", highlight && t.text)}>{value}</div>
      {footer}
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

/** Small coloured counter used in the secondary strip. */
export function MiniStat({ label, value, tone, icon: Icon }: { label: string; value: number; tone: Tone; icon: LucideIcon }) {
  const t = TONE[tone];
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-xs">
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", t.tile)}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <div className={cn("tabular text-xl font-semibold leading-none", t.text)}>{value}</div>
        <div className="mt-1 truncate text-xs text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}
