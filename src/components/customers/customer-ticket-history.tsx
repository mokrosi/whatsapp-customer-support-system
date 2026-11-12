"use client";

import { ArrowUpRight, Bot, TicketX } from "lucide-react";
import Link from "next/link";
import { EmptyState, Panel } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { OutcomeChip, RatingStars } from "@/components/tickets/ticket-bits";
import { useI18n } from "@/i18n/provider";
import type { TicketListItem } from "@/types/api";

/** All tickets of one customer, newest first; a row opens the transcript. */
export function CustomerTicketHistory({ tickets, onOpen }: { tickets: TicketListItem[]; onOpen: (id: number) => void }) {
  const { t, fmt } = useI18n();
  const cols = ["id", "status", "department", "assignee", "outcome", "rating", "created", "activity"] as const;

  return (
    <Panel
      title={t("customers.history.title")}
      actions={<span className="tabular text-xs text-muted-foreground">{t("customers.history.count", { n: tickets.length })}</span>}
      bodyClassName="overflow-x-auto"
    >
      {tickets.length === 0 ? (
        <EmptyState icon={TicketX} title={t("customers.history.empty")} />
      ) : (
        <table className="w-full min-w-[860px] text-start text-[13px]">
          <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
            <tr>
              {cols.map((c) => (
                <th key={c} className="px-3 py-2 text-start font-medium">
                  {t(`customers.history.${c}`)}
                </th>
              ))}
              <th className="w-10" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {tickets.map((x) => (
              <tr key={x.id} onClick={() => onOpen(x.id)} className="cursor-pointer align-middle transition-colors hover:bg-accent/50">
                <td className="px-3 py-2">
                  <span className="font-mono text-xs text-muted-foreground" dir="ltr">
                    #{x.id}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <TicketStatusBadge status={x.status} />
                </td>
                <td className="px-3 py-2 text-xs text-muted-foreground">{x.department ? fmt.department(x.department) : "—"}</td>
                <td className="px-3 py-2 text-xs">
                  {x.assignee ? (
                    x.assignee.name
                  ) : x.status === "bot_active" || x.resolvedByAi ? (
                    <span className="inline-flex items-center gap-1 text-ai-fg">
                      <Bot className="size-3.5" />
                      {t("customers.history.aiBot")}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <OutcomeChip ticket={x} />
                </td>
                <td className="px-3 py-2">
                  <RatingStars value={x.rating} />
                </td>
                <td className="tabular whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{fmt.dateTime(x.createdAt)}</td>
                <td className="max-w-56 px-3 py-2">
                  <div className="tabular text-xs">{fmt.ago(x.lastMessageAt)}</div>
                  <div dir="auto" className="truncate text-[11px] text-muted-foreground">
                    {x.lastMessagePreview ?? ""}
                  </div>
                </td>
                <td className="px-2 py-2">
                  {x.status !== "closed" && (
                    <Link
                      href={`/inbox?ticket=${x.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      title={t("customers.profile.openInInbox")}
                      aria-label={t("customers.profile.openInInbox")}
                    >
                      <ArrowUpRight className="size-4 rtl-flip" />
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
