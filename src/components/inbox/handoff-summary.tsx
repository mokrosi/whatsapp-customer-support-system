import { Pin } from "lucide-react";
import type { HandoffSummaryDTO } from "@/types/api";

/** Pinned 3-line note written at escalation so agents can skip the history. */
export function HandoffSummary({ summary }: { summary: HandoffSummaryDTO }) {
  const rows: [string, string][] = [
    ["Wants", summary.wants],
    ["Order", summary.orderNumber ?? "—"],
    ["Escalated", summary.reason],
  ];
  return (
    <div className="border-b bg-muted/60 px-4 py-2.5">
      <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Pin className="size-3" /> Handoff summary
      </div>
      <dl className="grid grid-cols-[72px_1fr] gap-x-3 gap-y-1 text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd dir="auto" className={k === "Order" ? "font-mono text-xs leading-5" : ""}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
