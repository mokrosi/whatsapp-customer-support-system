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
    <div className="border-b bg-card px-4 py-3">
      <div className="rounded-xl bg-ai/8 p-3 ring-1 ring-inset ring-ai/20">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-ai-fg">
          <span className="flex size-5 items-center justify-center rounded-md bg-ai/15">
            <Bot className="size-3.5" />
          </span>
          {t("inbox.summary.title")}
          <Pin className="ms-auto size-3.5 opacity-60" />
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
          {rows.map((r) => (
            <div key={r.k} className="contents">
              <dt className="text-xs text-muted-foreground">{r.k}</dt>
              <dd dir={r.ltr ? "ltr" : "auto"} className={r.ltr ? "justify-self-start font-mono text-xs leading-5" : ""}>
                {r.v}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
