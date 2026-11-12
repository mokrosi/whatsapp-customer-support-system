"use client";

import { Bot, Pin } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { HandoffSummaryDTO } from "@/types/api";
import type { EscalationReason } from "@/types/domain";

/** Pinned 3-line note written by the AI at escalation, so agents can skip the history. */
export function HandoffSummary({
  summary,
  escalationReason,
}: {
  summary: HandoffSummaryDTO;
  /** Preferred over summary.reason (an English label) so the row is translated. */
  escalationReason?: EscalationReason | null;
}) {
  const { t } = useI18n();
  // summary.reason is "Label — optional note"; keep the note, translate the label.
  const note = summary.reason.includes(" — ") ? summary.reason.split(" — ").slice(1).join(" — ") : "";
  const reason = escalationReason
    ? `${t(`common.escalation.${escalationReason}`)}${note ? ` — ${note}` : ""}`
    : summary.reason;
  const rows = [
    { k: t("inbox.summary.wants"), v: summary.wants, ltr: false },
    { k: t("inbox.summary.order"), v: summary.orderNumber ?? "—", ltr: true },
    { k: t("inbox.summary.escalated"), v: reason, ltr: false },
  ];
  return (
    <div className="border-b border-s-2 border-s-ai bg-ai/5 px-4 py-2">
      <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-ai-fg">
        <Bot className="size-3.5" />
        {t("inbox.summary.title")}
        <Pin className="ms-auto size-3 opacity-50" />
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-[13px]">
          {rows.map((r) => (
            <div key={r.k} className="contents">
              <dt className="text-xs text-muted-foreground">{r.k}</dt>
              {/* Keep the cell in the page direction; only the value's own text uses its direction. */}
              <dd className={r.ltr ? "font-mono text-xs leading-5" : ""}>
                <bdi dir={r.ltr ? "ltr" : "auto"}>{r.v}</bdi>
              </dd>
            </div>
          ))}
      </dl>
    </div>
  );
}
