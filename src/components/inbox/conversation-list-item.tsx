"use client";

import { Avatar } from "@/components/shared/field-label";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { useNow } from "@/hooks/use-now";
import { useI18n } from "@/i18n/provider";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TicketListItem } from "@/types/api";

export function ConversationListItem({
  ticket: x,
  selected,
  onClick,
}: {
  ticket: TicketListItem;
  selected: boolean;
  onClick: () => void;
}) {
  const { t, fmt } = useI18n();
  const now = useNow(20_000);
  const waiting = x.status === "queued" && x.queuedAt;
  const unread = x.unreadCount > 0;

  return (
    <button
      onClick={onClick}
      className={cn(
        "relative flex w-full gap-2.5 rounded-lg px-2.5 py-2.5 text-start transition-colors",
        selected ? "bg-accent" : "hover:bg-muted/70",
      )}
    >
      {selected && <span className="absolute inset-y-2 start-0 w-1 rounded-full bg-primary" />}
      <Avatar name={x.customer.name ?? x.customer.phone} seed={x.customer.phone} className="mt-0.5 size-9" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate text-[13px]", unread ? "font-semibold" : "font-medium")}>
            {x.customer.name ?? <span dir="ltr">{formatPhone(x.customer.phone)}</span>}
          </span>
          <span
            className={cn(
              "tabular shrink-0 text-[11px]",
              waiting ? "font-medium text-queued-fg" : "text-muted-foreground",
            )}
          >
            {waiting ? t("inbox.list.waiting", { t: fmt.age(x.queuedAt, now) }) : fmt.age(x.lastMessageAt, now)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <p
            dir="auto"
            className={cn("line-clamp-1 flex-1 text-xs", unread ? "text-foreground" : "text-muted-foreground")}
          >
            {x.lastMessagePreview ?? "—"}
          </p>
          {unread && (
            <span
              aria-label={t("inbox.list.unread", { n: x.unreadCount })}
              className="tabular shrink-0 rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-4 text-primary-foreground"
            >
              {x.unreadCount}
            </span>
          )}
        </div>
        <div className="flex min-w-0 items-center gap-1.5">
          <TicketStatusBadge status={x.status} className="h-[18px] px-1.5 text-[10px]" />
          <span className="font-mono text-[10px] text-muted-foreground" dir="ltr">
            #{x.id}
          </span>
          {x.department && <span className="truncate text-[11px] text-muted-foreground">· {fmt.department(x.department)}</span>}
          {x.assignee && x.status !== "open" && (
            <span className="ms-auto shrink-0 truncate text-[11px] text-muted-foreground">{x.assignee.name.split(" ")[0]}</span>
          )}
        </div>
      </div>
    </button>
  );
}
