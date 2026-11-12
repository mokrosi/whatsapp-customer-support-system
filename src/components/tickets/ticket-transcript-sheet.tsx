"use client";

import { ArrowUpRight, MessagesSquare, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, FieldLabel } from "@/components/shared/field-label";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { HandoffSummary } from "@/components/inbox/handoff-summary";
import { MessageList } from "@/components/inbox/message-list";
import { useTicket } from "@/hooks/use-tickets";
import { useI18n } from "@/i18n/provider";
import { formatPhone } from "@/lib/format";
import type { TicketDetail } from "@/types/api";
import { OutcomeChip, RatingStars } from "./ticket-bits";

function Details({ ticket }: { ticket: TicketDetail }) {
  const { t, fmt } = useI18n();
  const rows: [string, React.ReactNode][] = [
    [
      t("tickets.sheet.whatsapp"),
      <span key="p" className="font-mono text-xs" dir="ltr">
        {formatPhone(ticket.customer.phone)}
      </span>,
    ],
    [t("tickets.sheet.department"), ticket.department ? fmt.department(ticket.department) : "—"],
    [t("tickets.sheet.assignee"), ticket.assignee?.name ?? (ticket.status === "bot_active" ? t("tickets.aiBot") : "—")],
    [t("tickets.sheet.outcome"), <OutcomeChip key="o" ticket={ticket} />],
    [t("tickets.sheet.rating"), <RatingStars key="r" value={ticket.rating} />],
    [t("tickets.sheet.created"), fmt.dateTime(ticket.createdAt)],
    [t("tickets.sheet.closed"), fmt.dateTime(ticket.closedAt)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b px-5 py-4 sm:grid-cols-4">
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0 space-y-1">
          <FieldLabel>{k}</FieldLabel>
          <dd className="truncate text-[13px]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Read-only transcript of any ticket, including ones solved entirely by the AI. */
export function TicketTranscriptSheet({ ticketId, onClose }: { ticketId: number | null; onClose: () => void }) {
  const { t, dir } = useI18n();
  const { data, error } = useTicket(ticketId);
  const side = dir === "rtl" ? "left" : "right";

  return (
    <Sheet open={ticketId !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side={side} className="w-full gap-0 p-0 sm:max-w-2xl data-[side=left]:sm:max-w-2xl data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="border-b px-5 py-4">
          <div className="flex items-center gap-3 pe-8">
            {data && <Avatar name={data.customer.name ?? data.customer.phone} seed={data.customer.phone} className="size-10" />}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="truncate text-base">
                  {data
                    ? (data.customer.name ?? formatPhone(data.customer.phone))
                    : t("tickets.sheet.ticket", { id: ticketId ?? "" })}
                </SheetTitle>
                {data && <TicketStatusBadge status={data.status} />}
              </div>
              <SheetDescription className="flex items-center gap-2 text-xs">
                <span className="font-mono" dir="ltr">
                  #{ticketId}
                </span>
                {data?.customer.isSimulated && (
                  <span className="rounded-full bg-muted px-2 text-[10px] font-medium">{t("tickets.sheet.simulated")}</span>
                )}
              </SheetDescription>
            </div>
            {data && data.status !== "closed" && (
              <Button size="sm" className="gap-1.5" render={<Link href={`/inbox?ticket=${data.id}`} />} nativeButton={false}>
                {t("tickets.sheet.openInInbox")}
                <ArrowUpRight className="size-3.5 rtl-flip" />
              </Button>
            )}
          </div>
        </SheetHeader>

        {error ? (
          <EmptyState icon={TriangleAlert} title={t("tickets.sheet.cannotOpen")} hint={(error as Error).message} />
        ) : !data ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-2/3" />
            <Skeleton className="h-24 w-1/2" />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <Details ticket={data} />
            {data.handoffSummary && <HandoffSummary summary={data.handoffSummary} />}
            <div className="min-h-0 flex-1 overflow-y-auto bg-chat scrollbar-thin">
              {data.messages.length ? (
                <MessageList messages={data.messages} />
              ) : (
                <EmptyState icon={MessagesSquare} title={t("tickets.sheet.noMessages")} />
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
