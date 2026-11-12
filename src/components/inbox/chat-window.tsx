"use client";

import { Hand, Radio } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { useNow } from "@/hooks/use-now";
import { useSession } from "@/hooks/use-session";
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
  const now = useNow(30_000);
  const [busy, setBusy] = useState(false);

  const mine = ticket.assignee?.id === user.id;
  const isBot = ticket.status === "bot_active";
  const claimable =
    (ticket.status === "queued" || ticket.status === "on_hold") && !ticket.assignee;

  const canReplyPublic = (ticket.status === "open" || ticket.status === "on_hold") && (mine || (isManager && !!ticket.assignee));
  const blockedReason = isBot
    ? "The AI is handling this chat — take over to reply."
    : ticket.status === "closed"
      ? "Ticket is closed — the customer reopens it by writing again."
      : claimable
        ? "Claim the ticket to reply on WhatsApp."
        : !mine
          ? `Assigned to ${ticket.assignee?.name ?? "someone else"} — you can leave internal notes.`
          : undefined;

  async function run(path: string, success: string) {
    setBusy(true);
    try {
      await api.post(`/api/tickets/${ticket.id}/${path}`);
      toast.success(success);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold">{ticket.customer.name ?? formatPhone(ticket.customer.phone)}</h2>
            <TicketStatusBadge status={ticket.status} />
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <span>#{ticket.id}</span>
            <span>{formatPhone(ticket.customer.phone)}</span>
            {ticket.customer.isSimulated && <span className="rounded-sm border px-1 text-[9px] uppercase">simulated</span>}
          </div>
        </div>
        <div className="ml-auto">
          <WindowTimer lastCustomerMessageAt={ticket.lastCustomerMessageAt} />
        </div>
      </header>

      {ticket.handoffSummary && <HandoffSummary summary={ticket.handoffSummary} />}

      {isBot && (
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-foreground/60 bg-muted px-4 py-2">
          <span className="flex items-center gap-2 text-xs">
            <Radio className="size-3.5 animate-pulse" />
            <span>
              <strong>Spectating.</strong> The AI is replying live. Taking over mutes the AI immediately.
            </span>
          </span>
          <Button size="sm" onClick={() => run("take-over", "You took over the conversation")} disabled={busy} className="gap-1.5">
            <Hand className="size-3.5" /> Take over from AI
          </Button>
        </div>
      )}

      {claimable && (
        <div className="flex items-center justify-between gap-3 border-b bg-muted px-4 py-2">
          <span className="text-xs">
            {ticket.status === "queued" ? "Waiting in the department queue." : `On hold: ${ticket.holdReason ?? ""}`}
          </span>
          <Button size="sm" onClick={() => run("claim", `Ticket #${ticket.id} is yours`)} disabled={busy}>
            Claim ticket
          </Button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto bg-muted/30 scrollbar-thin">
        {ticket.messages.length ? <MessageList messages={ticket.messages} /> : <EmptyState title="No messages yet" />}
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
        <div className="border-t bg-muted px-4 py-3 text-xs text-muted-foreground">{blockedReason}</div>
      )}
    </div>
  );
}
