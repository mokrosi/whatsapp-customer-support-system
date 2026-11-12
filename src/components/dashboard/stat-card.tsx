import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tone = "primary" | "ai" | "queued" | "open" | "hold" | "closed" | "danger";

/** Static class strings per tone (Tailwind needs literal class names). */
export const TONE: Record<Tone, { text: string; dot: string; bar: string; edge: string }> = {
  primary: { text: "text-primary", dot: "bg-primary", bar: "bg-primary", edge: "border-s-primary" },
  ai: { text: "text-ai-fg", dot: "bg-ai", bar: "bg-ai", edge: "border-s-ai" },
  queued: { text: "text-queued-fg", dot: "bg-queued", bar: "bg-queued", edge: "border-s-queued" },
  open: { text: "text-open-fg", dot: "bg-open", bar: "bg-open", edge: "border-s-open" },
  hold: { text: "text-hold-fg", dot: "bg-hold", bar: "bg-hold", edge: "border-s-hold" },
  closed: { text: "text-closed-fg", dot: "bg-closed", bar: "bg-closed", edge: "border-s-closed" },
  danger: { text: "text-danger-fg", dot: "bg-danger", bar: "bg-danger", edge: "border-s-danger" },
};

/** KPI: label, big number, one line of context. `alert` adds a coloured start edge + number. */
export function StatCard({
  label,
  value,
  hint,
  alert,
  footer,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Needs attention: colours the number and the start edge in this tone. */
  alert?: Tone;
  footer?: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-lg border bg-card px-3 py-2.5", alert && cn("border-s-[3px]", TONE[alert].edge))}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className={cn("tabular text-2xl font-semibold leading-tight", alert && TONE[alert].text)}>{value}</div>
      {footer}
      {hint && <div className="truncate text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

/** One counter inside the secondary stats strip: dot, number, label. */
export function InlineStat({ label, value, tone }: { label: string; value: number; tone: Tone }) {
  return (
    <div className="flex min-w-0 items-center gap-2 px-3 py-2">
      <span className={cn("size-2 shrink-0 rounded-full", TONE[tone].dot)} />
      <span className="tabular text-[15px] font-semibold">{value}</span>
      <span className="truncate text-xs text-muted-foreground">{label}</span>
    </div>
  );
}
