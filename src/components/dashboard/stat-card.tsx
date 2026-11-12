import type { ReactNode } from "react";
import { FieldLabel } from "@/components/shared/field-label";
import { cn } from "@/lib/utils";

/** Large KPI tile: label, big tabular number, one line of context. */
export function StatCard({
  label,
  value,
  hint,
  emphasis,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Inverted (black) tile for the number that needs attention. */
  emphasis?: boolean;
}) {
  return (
    <div className={cn("rounded-md border px-4 py-3", emphasis ? "border-foreground bg-foreground text-background" : "bg-card")}>
      <FieldLabel className={emphasis ? "text-background/70" : undefined}>{label}</FieldLabel>
      <div className="tabular mt-1 font-mono text-3xl font-semibold leading-none tracking-tight">{value}</div>
      {hint && <div className={cn("mt-2 text-[11px]", emphasis ? "text-background/70" : "text-muted-foreground")}>{hint}</div>}
    </div>
  );
}

/** Small inline counter used in the secondary strip. */
export function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline gap-2 px-4 py-2">
      <span className="tabular font-mono text-lg font-semibold">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}
