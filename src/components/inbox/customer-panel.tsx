"use client";

import { ArrowRightLeft, CheckCircle2, PauseCircle, PlayCircle, Shuffle, Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/field-label";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";
import { api } from "@/lib/api";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TicketDetail } from "@/types/api";
import { CloseDialog } from "./close-dialog";
import { HoldDialog } from "./hold-dialog";
import { OrderCard } from "./order-card";
import { TransferDialog } from "./transfer-dialog";
import { windowExpired } from "./window-timer";

/** Dot colour per activity event. */
const EVENT_DOT: Record<string, string> = {
  created: "bg-closed",
  reopened: "bg-queued",
  escalated: "bg-ai",
  assigned: "bg-open",
  queued: "bg-queued",
  claimed: "bg-open",
  taken_over: "bg-primary",
  transferred: "bg-hold",
  reassigned: "bg-hold",
  to_ai: "bg-ai",
  on_hold: "bg-hold",
  resumed: "bg-open",
  closed: "bg-closed",
  auto_closed: "bg-ai",
  rated: "bg-queued",
};
const KNOWN_EVENTS = Object.keys(EVENT_DOT);

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("border-b p-3", className)}>
      <h3 className="mb-2 text-xs font-medium text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5">
      <dt className="shrink-0 text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-end text-[13px]">{children}</dd>
    </div>
  );
}

/** Right column: customer context, ticket controls, matching orders, activity. */
export function CustomerPanel({ ticket, onChanged }: { ticket: TicketDetail; onChanged: () => void }) {
  const { user, isManager } = useSession();
  const { t, fmt } = useI18n();
  const [dialog, setDialog] = useState<null | "hold" | "transfer" | "reassign" | "close">(null);

  const mine = ticket.assignee?.id === user.id;
  const canAct = mine || isManager;
  const open = ticket.status === "open";
  const closed = ticket.status === "closed";

  async function resume() {
    try {
      await api.post(`/api/tickets/${ticket.id}/resume`);
      toast.success(t("inbox.panel.resumed"));
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-card scrollbar-thin">
      <section className="border-b p-3">
        <div className="flex items-center gap-2.5">
          <Avatar name={ticket.customer.name ?? ticket.customer.phone} seed={ticket.customer.phone} className="size-8" />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{ticket.customer.name ?? t("common.state.unknown")}</div>
            <div className="font-mono text-xs text-muted-foreground" dir="ltr">
              {formatPhone(ticket.customer.phone)}
            </div>
          </div>
        </div>
        <dl className="mt-2.5">
          <Row label={t("inbox.panel.department")}>{(ticket.department && fmt.department(ticket.department)) ?? t("inbox.panel.notRouted")}</Row>
          <Row label={t("inbox.panel.assignedTo")}>
            {ticket.assignee?.name ?? (ticket.status === "bot_active" ? t("inbox.panel.aiBot") : t("inbox.panel.unassigned"))}
          </Row>
          {ticket.escalationReason && (
            <Row label={t("inbox.panel.escalation")}>{t(`common.escalation.${ticket.escalationReason}`)}</Row>
          )}
          {ticket.status === "on_hold" && ticket.holdReason && (
            <Row label={t("inbox.panel.holdReason")}>
              <span dir="auto">{ticket.holdReason}</span>
            </Row>
          )}
          {ticket.rating !== null && (
            <Row label={t("inbox.panel.rating")}>
              <span className="inline-flex gap-0.5" dir="ltr">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={cn("size-3.5", n <= ticket.rating! ? "fill-queued text-queued" : "text-muted-foreground/40")}
                  />
                ))}
              </span>
            </Row>
          )}
          <Row label={t("inbox.panel.opened")}>{fmt.dateTime(ticket.createdAt)}</Row>
          {ticket.reopenCount > 0 && (
            <Row label={t("inbox.panel.reopened")}>{t("inbox.panel.reopenedTimes", { n: ticket.reopenCount })}</Row>
          )}
        </dl>
      </section>

      {!closed && (
        <Section title={t("inbox.panel.actions")}>
          <div className="grid gap-1.5">
            {ticket.status === "on_hold" ? (
              <Button
                variant="outline"
                size="sm"
                className="justify-start gap-2 border-hold/40 text-hold-fg hover:bg-hold/10 hover:text-hold-fg"
                onClick={resume}
                disabled={!canAct && !!ticket.assignee}
              >
                <PlayCircle className="size-3.5" /> {t("inbox.panel.resume")}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="justify-start gap-2 border-hold/40 text-hold-fg hover:bg-hold/10 hover:text-hold-fg"
                onClick={() => setDialog("hold")}
                disabled={!open || !canAct}
              >
                <PauseCircle className="size-3.5" /> {t("inbox.panel.hold")}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="justify-start gap-2"
              onClick={() => setDialog("transfer")}
              disabled={!canAct || ticket.status === "bot_active"}
            >
              <ArrowRightLeft className="size-3.5" /> {t("inbox.panel.transfer")}
            </Button>
            {isManager && (
              <Button variant="outline" size="sm" className="justify-start gap-2" onClick={() => setDialog("reassign")}>
                <Shuffle className="size-3.5" /> {t("inbox.panel.reassign")}
              </Button>
            )}
            <Button
              size="sm"
              className="justify-start gap-2"
              onClick={() => setDialog("close")}
              disabled={!canAct || (ticket.status === "bot_active" && !isManager)}
            >
              <CheckCircle2 className="size-3.5" /> {t("inbox.panel.close")}
            </Button>
          </div>
        </Section>
      )}

      <Section title={`${t("inbox.panel.orders")} (${ticket.orders.length})`}>
        {ticket.orders.length ? (
          <div className="space-y-2">
            {ticket.orders.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{t("inbox.panel.noOrders")}</p>
        )}
      </Section>

      <Section title={t("inbox.panel.activity")} className="border-b-0">
        <ol className="relative space-y-2 ps-4 before:absolute before:inset-y-1 before:start-[3px] before:w-px before:bg-border">
          {ticket.events
            .slice()
            .reverse()
            .map((e) => (
              <li key={e.id} className="relative text-xs">
                <span
                  className={cn(
                    "absolute -start-4 top-1 size-[7px] rounded-full ring-2 ring-card",
                    EVENT_DOT[e.type] ?? "bg-closed",
                  )}
                />
                <span className="font-medium">
                  {KNOWN_EVENTS.includes(e.type) ? t(`inbox.events.${e.type}` as MessageKey) : e.type}
                </span>
                {e.actor && <span className="text-muted-foreground"> · {e.actor.name}</span>}
                <span className="tabular block text-[11px] text-muted-foreground">{fmt.dateTime(e.createdAt)}</span>
              </li>
            ))}
        </ol>
      </Section>

      <HoldDialog ticketId={ticket.id} open={dialog === "hold"} onOpenChange={(o) => setDialog(o ? "hold" : null)} onDone={onChanged} />
      <TransferDialog
        ticketId={ticket.id}
        currentAssigneeId={ticket.assignee?.id}
        open={dialog === "transfer" || dialog === "reassign"}
        mode={dialog === "reassign" ? "reassign" : "transfer"}
        onOpenChange={(o) => !o && setDialog(null)}
        onDone={onChanged}
      />
      <CloseDialog
        key={`close-${ticket.id}-${dialog === "close"}`}
        ticketId={ticket.id}
        open={dialog === "close"}
        onOpenChange={(o) => setDialog(o ? "close" : null)}
        onDone={onChanged}
        windowClosed={windowExpired(ticket.lastCustomerMessageAt)}
      />
    </div>
  );
}
