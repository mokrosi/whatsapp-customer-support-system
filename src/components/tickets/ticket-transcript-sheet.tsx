"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldLabel } from "@/components/shared/field-label";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { HandoffSummary } from "@/components/inbox/handoff-summary";
import { MessageList } from "@/components/inbox/message-list";
import { useTicket } from "@/hooks/use-tickets";
import { dateTime, ESCALATION_SHORT, formatPhone } from "@/lib/format";
import type { TicketDetail } from "@/types/api";

function Meta({ t }: { t: TicketDetail }) {
  const rows: [string, React.ReactNode][] = [
    ["WhatsApp", <span key="p" className="font-mono text-xs">{formatPhone(t.customer.phone)}</span>],
    ["Department", t.department?.name ?? "—"],
    ["Assigned", t.assignee?.name ?? (t.status === "bot_active" ? "AI Bot" : "—")],
    ["Outcome", t.resolvedByAi ? "Solved by AI alone" : t.escalationReason ? ESCALATION_SHORT[t.escalationReason] : "—"],
    ["Rating", t.rating !== null ? `${t.rating} / 5` : "—"],
    ["Created", dateTime(t.createdAt)],
    ["Closed", dateTime(t.closedAt)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-b px-4 py-3 sm:grid-cols-4">
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <FieldLabel>{k}</FieldLabel>
          <dd className="truncate text-xs">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Read-only transcript of any ticket, including ones solved entirely by the AI. */
export function TicketTranscriptSheet({ ticketId, onClose }: { ticketId: number | null; onClose: () => void }) {
  const { data, error } = useTicket(ticketId);

  return (
    <Sheet open={ticketId !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full gap-0 p-0 data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="border-b px-4 py-3">
          <div className="flex items-center gap-2 pr-8">
            <SheetTitle className="truncate text-sm">
              {data ? (data.customer.name ?? formatPhone(data.customer.phone)) : `Ticket #${ticketId ?? ""}`}
            </SheetTitle>
            {data && <TicketStatusBadge status={data.status} />}
          </div>
          <SheetDescription className="flex items-center justify-between gap-2 font-mono text-[11px]">
            <span>
              #{ticketId} {data?.customer.isSimulated ? "· simulated" : ""}
            </span>
            {data && data.status !== "closed" && (
              <Button
                variant="outline"
                size="xs"
                render={<Link href={`/inbox?ticket=${data.id}`} />}
                nativeButton={false}
              >
                Open in inbox
              </Button>
            )}
          </SheetDescription>
        </SheetHeader>

        {error ? (
          <EmptyState title="Cannot open this ticket" hint={(error as Error).message} />
        ) : !data ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-24 w-2/3" />
            <Skeleton className="h-24 w-1/2" />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <Meta t={data} />
            {data.handoffSummary && <HandoffSummary summary={data.handoffSummary} />}
            <div className="min-h-0 flex-1 overflow-y-auto bg-muted/30 scrollbar-thin">
              {data.messages.length ? <MessageList messages={data.messages} /> : <EmptyState title="No messages" />}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
