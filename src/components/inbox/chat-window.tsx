"use client";

import { Clock4, Hand, Inbox, Lock, MessagesSquare } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/field-label";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatPhone } from "@/lib/format";
import type { TicketDetail } from "@/types/api";
import { HandoffSummary } from "./handoff-summary";
import { MessageList } from "./message-list";
import { ReplyBox } from "./reply-box";
import { WindowTimer, windowExpired } from "./window-timer";

/** Middle column: header, pinned summary, transcript and composer. */
export function ChatWindow({ ticket, onChanged }: { ticket: TicketDetail; onChanged: () => void }) {
  const { user, isManager } = useSession();
  const { t, fmt } = useI18n();
  const now = useNow(30_000);
  const [busy, setBusy] = useState(false);

  const mine = ticket.assignee?.id === user.id;
  const isBot = ticket.status === "bot_active";
  const claimable = (ticket.status === "queued" || ticket.status === "on_hold") && !ticket.assignee;

  const canReplyPublic =
    (ticket.status === "open" || ticket.status === "on_hold") && (mine || (isManager && !!ticket.assignee));
  const blockedReason = isBot
    ? t("inbox.blocked.bot")
    : ticket.status === "closed"
      ? t("inbox.blocked.closed")
      : claimable
        ? t("inbox.blocked.claim")
        : !mine
          ? t("inbox.blocked.notMine", { name: ticket.assignee?.name ?? t("inbox.blocked.someoneElse") })
          : undefined;

  async function run(path: string, success: string) {
    setBusy(true);
    try {
      await api.post(`/api/tickets/${ticket.id}/${path}`);
      toast.success(success);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      onChanged();
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 border-b bg-card px-4 py-2.5">
        <Avatar name={ticket.customer.name ?? ticket.customer.phone} seed={ticket.customer.phone} className="size-10 text-xs" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-[15px] font-semibold">
              {ticket.customer.name ?? <span dir="ltr">{formatPhone(ticket.customer.phone)}</span>}
            </h2>
            <TicketStatusBadge status={ticket.status} />
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
            <span dir="ltr" className="font-mono">
              #{ticket.id}
            </span>
            <span aria-hidden>·</span>
            <span dir="ltr" className="font-mono">
              {formatPhone(ticket.customer.phone)}
            </span>
            {ticket.customer.isSimulated && (
              <span className="rounded-full bg-muted px-2 text-[10px] font-medium ring-1 ring-inset ring-border">
                {t("inbox.header.simulated")}
              </span>
            )}
          </div>
        </div>
        <div className="ms-auto">
          <WindowTimer lastCustomerMessageAt={ticket.lastCustomerMessageAt} />
        </div>
      </header>

      {ticket.handoffSummary && <HandoffSummary summary={ticket.handoffSummary} escalationReason={ticket.escalationReason} />}

      {isBot && (
        <div className="flex items-center justify-between gap-3 border-b bg-ai/10 px-4 py-2.5">
          <span className="flex items-center gap-2.5 text-[13px]">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-ai opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-ai" />
            </span>
            <span>
              <strong className="font-semibold text-ai-fg">{t("inbox.spectate.title")}</strong>{" "}
              <span className="text-muted-foreground">{t("inbox.spectate.body")}</span>
            </span>
          </span>
          <Button
            onClick={() => run("take-over", t("inbox.spectate.tookOver"))}
            disabled={busy}
            className="shrink-0 gap-1.5"
          >
            <Hand className="size-4" /> {t("inbox.spectate.takeOver")}
          </Button>
        </div>
      )}

      {claimable && (
        <div className="flex items-center justify-between gap-3 border-b bg-queued/12 px-4 py-2.5">
          <span className="flex items-center gap-2 text-[13px] text-queued-fg">
            <Clock4 className="size-4 shrink-0" />
            <span dir="auto">
              {ticket.status === "queued"
                ? ticket.department
                  ? t("inbox.claim.queued", { dept: fmt.department(ticket.department) })
                  : t("inbox.claim.queuedNoDept")
                : t("inbox.claim.released", { reason: ticket.holdReason ?? "" })}
            </span>
          </span>
          <Button onClick={() => run("claim", t("inbox.claim.claimed", { id: ticket.id }))} disabled={busy} className="shrink-0 gap-1.5">
            <Inbox className="size-4" /> {t("inbox.claim.action")}
          </Button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto bg-chat scrollbar-thin">
        {ticket.messages.length ? (
          <MessageList messages={ticket.messages} />
        ) : (
          <EmptyState icon={MessagesSquare} title={t("inbox.empty.noMessages")} />
        )}
      </div>

      {ticket.status !== "closed" ? (
        <ReplyBox
          key={ticket.id}
          ticketId={ticket.id}
          canReplyPublic={canReplyPublic}
          publicBlockedReason={blockedReason}
          windowClosed={windowExpired(ticket.lastCustomerMessageAt, now)}
        />
      ) : (
        <div className="flex items-center gap-2 border-t bg-muted px-4 py-3 text-xs text-muted-foreground">
          <Lock className="size-3.5" />
          {blockedReason}
        </div>
      )}
    </div>
  );
}
