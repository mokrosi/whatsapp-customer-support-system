"use client";

import { Clock4, Hand, Inbox, Lock, MessagesSquare } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/field-label";
import { EmptyState } from "@/components/shared/page-header";
import { StatusDot, TicketStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import { formatPhone } from "@/lib/format";
import { detectTextLang, fillStaffTemplate } from "@/lib/templates";
import type { TicketDetail } from "@/types/api";
import { HandoffSummary } from "./handoff-summary";
import { MessageList } from "./message-list";
import { ReplyBox } from "./reply-box";

type GreetingSettings = {
  messaging: {
    companyName: string;
    staffGreetingMode: "suggest" | "auto" | "off";
    staffGreeting: string;
    staffGreetingAr: string;
  };
};

/** Middle column: header, pinned summary, transcript and composer. */
export function ChatWindow({ ticket, onChanged }: { ticket: TicketDetail; onChanged: () => void }) {
  const { user, isManager } = useSession();
  const { t, fmt } = useI18n();
  const [busy, setBusy] = useState(false);
  const { data: settings } = useSWR<GreetingSettings>("/api/settings", fetcher);

  const mine = ticket.assignee?.id === user.id;
  const isBot = ticket.status === "bot_active";
  const claimable = (ticket.status === "queued" || ticket.status === "on_hold") && !ticket.assignee;

  const canReplyPublic =
    (ticket.status === "open" || ticket.status === "on_hold") && (mine || (isManager && !!ticket.assignee));
  // Language the customer writes in (latest customer text).
  const customerLang = useMemo(() => {
    const last = [...ticket.messages].reverse().find((m) => m.senderType === "customer" && m.body);
    return detectTextLang(last?.body);
  }, [ticket.messages]);
  const vars = {
    customer: ticket.customer.name,
    agent: user.name,
    company: settings?.messaging.companyName,
    ticket: ticket.id,
  };

  // Suggest a greeting when the chat just became mine and I haven't written yet.
  const greeting = useMemo(() => {
    const m = settings?.messaging;
    if (!m || m.staffGreetingMode !== "suggest" || !mine || !canReplyPublic) return null;
    const mineSince = [...ticket.events].reverse().find(
      (e) =>
        (e.type === "assigned" && e.data.userId === user.id) ||
        ((e.type === "claimed" || e.type === "taken_over" || e.type === "resumed") && e.actor?.id === user.id) ||
        ((e.type === "transferred" || e.type === "reassigned") && e.data.toUserId === user.id),
    )?.createdAt;
    if (!mineSince) return null;
    const wrote = ticket.messages.some(
      (x) => x.kind === "message" && x.senderType === "staff" && x.sender?.id === user.id && x.createdAt >= mineSince,
    );
    if (wrote) return null;
    const template = customerLang === "ar" && m.staffGreetingAr.trim() ? m.staffGreetingAr : m.staffGreeting;
    return fillStaffTemplate(template, {
      customer: ticket.customer.name,
      agent: user.name,
      company: m.companyName,
      ticket: ticket.id,
    });
  }, [settings, mine, canReplyPublic, ticket.events, ticket.messages, ticket.customer.name, ticket.id, user.id, user.name, customerLang]);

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
      <header className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-b bg-card px-4 py-1.5">
        <Avatar name={ticket.customer.name ?? ticket.customer.phone} seed={ticket.customer.phone} className="size-8" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold">
              {ticket.customer.name ?? <span dir="ltr">{formatPhone(ticket.customer.phone)}</span>}
            </h2>
            <TicketStatusBadge status={ticket.status} />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span dir="ltr" className="font-mono">
              #{ticket.id}
            </span>
            <span aria-hidden>·</span>
            <span dir="ltr" className="font-mono">
              {formatPhone(ticket.customer.phone)}
            </span>
            {ticket.customer.isSimulated && (
              <>
                <span aria-hidden>·</span>
                <span>{t("inbox.header.simulated")}</span>
              </>
            )}
          </div>
        </div>
      </header>

      {ticket.handoffSummary && <HandoffSummary summary={ticket.handoffSummary} escalationReason={ticket.escalationReason} />}

      {isBot && (
        <div className="flex items-center justify-between gap-3 border-b bg-ai/8 px-4 py-1.5">
          <span className="flex items-center gap-2 text-[13px]">
            <StatusDot className="bg-ai" pulse />
            <span>
              <strong className="font-semibold text-ai-fg">{t("inbox.spectate.title")}</strong>{" "}
              <span className="text-muted-foreground">{t("inbox.spectate.body")}</span>
            </span>
          </span>
          <Button
            size="sm"
            onClick={() => run("take-over", t("inbox.spectate.tookOver"))}
            disabled={busy}
            className="shrink-0 gap-1.5"
          >
            <Hand className="size-3.5" /> {t("inbox.spectate.takeOver")}
          </Button>
        </div>
      )}

      {claimable && (
        <div className="flex items-center justify-between gap-3 border-b bg-queued/10 px-4 py-1.5">
          <span className="flex items-center gap-2 text-[13px] text-queued-fg">
            <Clock4 className="size-3.5 shrink-0" />
            <span dir="auto">
              {ticket.status === "queued"
                ? ticket.department
                  ? t("inbox.claim.queued", { dept: fmt.department(ticket.department) })
                  : t("inbox.claim.queuedNoDept")
                : t("inbox.claim.released", { reason: ticket.holdReason ?? "" })}
            </span>
          </span>
          <Button size="sm" onClick={() => run("claim", t("inbox.claim.claimed", { id: ticket.id }))} disabled={busy} className="shrink-0 gap-1.5">
            <Inbox className="size-3.5" /> {t("inbox.claim.action")}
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
          customerLang={customerLang}
          vars={vars}
          greeting={greeting}
        />
      ) : (
        <div className="flex items-center gap-2 border-t bg-muted px-4 py-2 text-xs text-muted-foreground">
          <Lock className="size-3.5" />
          {blockedReason}
        </div>
      )}
    </div>
  );
}
