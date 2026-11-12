"use client";

import { ArrowRightLeft, CheckSquare, PauseCircle, PlayCircle, Shuffle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldLabel } from "@/components/shared/field-label";
import { useSession } from "@/hooks/use-session";
import { api } from "@/lib/api";
import { dateTime, ESCALATION_SHORT, formatPhone } from "@/lib/format";
import type { TicketDetail } from "@/types/api";
import { CloseDialog } from "./close-dialog";
import { HoldDialog } from "./hold-dialog";
import { OrderCard } from "./order-card";
import { TransferDialog } from "./transfer-dialog";
import { windowExpired } from "./window-timer";

const EVENT_LABEL: Record<string, string> = {
  created: "Created",
  reopened: "Reopened",
  escalated: "Escalated",
  assigned: "Assigned",
  queued: "Queued",
  claimed: "Claimed",
  taken_over: "Taken over",
  transferred: "Transferred",
  reassigned: "Reassigned",
  on_hold: "On hold",
  resumed: "Resumed",
  closed: "Closed",
  auto_closed: "Auto-closed",
  rated: "Rated",
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_1fr] items-baseline gap-2 py-1">
      <FieldLabel>{label}</FieldLabel>
      <div className="min-w-0 text-[13px]">{children}</div>
    </div>
  );
}

/** Right column: customer context, ticket controls, matching orders, activity. */
export function CustomerPanel({ ticket, onChanged }: { ticket: TicketDetail; onChanged: () => void }) {
  const { user, isManager } = useSession();
  const [dialog, setDialog] = useState<null | "hold" | "transfer" | "reassign" | "close">(null);

  const mine = ticket.assignee?.id === user.id;
  const canAct = mine || isManager;
  const open = ticket.status === "open";
  const closed = ticket.status === "closed";

  async function resume() {
    try {
      await api.post(`/api/tickets/${ticket.id}/resume`);
      toast.success("Ticket resumed");
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto scrollbar-thin">
      <section className="border-b p-4">
        <FieldLabel className="mb-2">Customer</FieldLabel>
        <Row label="Name">{ticket.customer.name ?? "Unknown"}</Row>
        <Row label="WhatsApp">
          <span className="font-mono text-xs">{formatPhone(ticket.customer.phone)}</span>
        </Row>
        <Row label="Department">{ticket.department?.name ?? "Not routed yet"}</Row>
        <Row label="Assigned to">{ticket.assignee?.name ?? (ticket.status === "bot_active" ? "AI Bot" : "Unassigned")}</Row>
        {ticket.escalationReason && <Row label="Escalation">{ESCALATION_SHORT[ticket.escalationReason]}</Row>}
        {ticket.status === "on_hold" && ticket.holdReason && <Row label="Hold reason">{ticket.holdReason}</Row>}
        {ticket.rating !== null && <Row label="Rating">{"■".repeat(ticket.rating) + "□".repeat(5 - ticket.rating)}</Row>}
        <Row label="Opened">{dateTime(ticket.createdAt)}</Row>
        {ticket.reopenCount > 0 && <Row label="Reopened">{ticket.reopenCount}×</Row>}
      </section>

      {!closed && (
        <section className="grid gap-1.5 border-b p-4">
          <FieldLabel className="mb-1">Actions</FieldLabel>
          {ticket.status === "on_hold" ? (
            <Button variant="outline" size="sm" className="justify-start gap-2" onClick={resume} disabled={!canAct && !!ticket.assignee}>
              <PlayCircle className="size-3.5" /> Resume ticket
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="justify-start gap-2"
              onClick={() => setDialog("hold")}
              disabled={!open || !canAct}
            >
              <PauseCircle className="size-3.5" /> Put on hold
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="justify-start gap-2"
            onClick={() => setDialog("transfer")}
            disabled={!canAct || ticket.status === "bot_active"}
          >
            <ArrowRightLeft className="size-3.5" /> Transfer ticket
          </Button>
          {isManager && (
            <Button variant="outline" size="sm" className="justify-start gap-2" onClick={() => setDialog("reassign")}>
              <Shuffle className="size-3.5" /> Force reassign
            </Button>
          )}
          <Button
            size="sm"
            className="justify-start gap-2"
            onClick={() => setDialog("close")}
            disabled={!canAct || (ticket.status === "bot_active" && !isManager)}
          >
            <CheckSquare className="size-3.5" /> Close ticket
          </Button>
        </section>
      )}

      <section className="border-b p-4">
        <FieldLabel className="mb-2">Orders on this number ({ticket.orders.length})</FieldLabel>
        {ticket.orders.length ? (
          <div className="space-y-2">
            {ticket.orders.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No orders registered to this WhatsApp number.</p>
        )}
      </section>

      <section className="p-4">
        <FieldLabel className="mb-2">Activity</FieldLabel>
        <ol className="space-y-1.5 border-l pl-3">
          {ticket.events
            .slice()
            .reverse()
            .map((e) => (
              <li key={e.id} className="relative text-xs">
                <span className="absolute -left-[16px] top-1.5 size-1.5 rounded-full bg-foreground" />
                <span className="font-medium">{EVENT_LABEL[e.type] ?? e.type}</span>
                {e.actor && <span className="text-muted-foreground"> · {e.actor.name}</span>}
                <span className="block font-mono text-[10px] text-muted-foreground">{dateTime(e.createdAt)}</span>
              </li>
            ))}
        </ol>
      </section>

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
        ticketId={ticket.id}
        open={dialog === "close"}
        onOpenChange={(o) => setDialog(o ? "close" : null)}
        onDone={onChanged}
        windowClosed={windowExpired(ticket.lastCustomerMessageAt)}
      />
    </div>
  );
}
