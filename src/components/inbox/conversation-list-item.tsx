"use client";

import { TicketStatusBadge } from "@/components/shared/status-badge";
import { useNow } from "@/hooks/use-now";
import { ESCALATION_SHORT, formatPhone, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TicketListItem } from "@/types/api";

export function ConversationListItem({
  ticket: t,
  selected,
  onClick,
}: {
  ticket: TicketListItem;
  selected: boolean;
  onClick: () => void;
}) {
  const now = useNow(20_000);
  const waiting = t.status === "queued" && t.queuedAt;

  return (
    <button
      onClick={onClick}
      className={cn(
        "relative flex w-full flex-col gap-1 px-3 py-2.5 text-left transition-colors",
        selected ? "bg-accent" : "hover:bg-muted/70",
      )}
    >
      {selected && <span className="absolute inset-y-0 left-0 w-0.5 bg-foreground" />}
      <div className="flex items-center justify-between gap-2">
        <span className={cn("truncate text-[13px]", t.unreadCount > 0 ? "font-semibold" : "font-medium")}>
          {t.customer.name ?? formatPhone(t.customer.phone)}
        </span>
        <span className="tabular shrink-0 font-mono text-[10px] text-muted-foreground">
          {waiting ? `waiting ${timeAgo(t.queuedAt, now)}` : timeAgo(t.lastMessageAt, now)}
        </span>
      </div>
      <p dir="auto" className="line-clamp-1 text-xs text-muted-foreground">
        {t.lastMessagePreview ?? "—"}
      </p>
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-[10px] text-muted-foreground">#{t.id}</span>
        <TicketStatusBadge status={t.status} />
        {t.department && (
          <span className="truncate text-[10px] text-muted-foreground">{t.department.name.split(" ")[0]}</span>
        )}
        {t.escalationReason && t.status !== "bot_active" && (
          <span className="truncate text-[10px] text-muted-foreground">· {ESCALATION_SHORT[t.escalationReason]}</span>
        )}
        <span className="ml-auto flex items-center gap-1">
          {t.assignee && t.status !== "open" && (
            <span className="text-[10px] text-muted-foreground">{t.assignee.name.split(" ")[0]}</span>
          )}
          {t.unreadCount > 0 && (
            <span className="tabular rounded-sm bg-foreground px-1 text-[10px] font-semibold leading-4 text-background">
              {t.unreadCount}
            </span>
          )}
        </span>
      </div>
    </button>
  );
}
