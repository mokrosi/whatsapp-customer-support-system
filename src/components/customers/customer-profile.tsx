"use client";

import { ArrowLeft, UserRoundX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { OrderCard } from "@/components/inbox/order-card";
import { EmptyState, Panel } from "@/components/shared/page-header";
import { TicketTranscriptSheet } from "@/components/tickets/ticket-transcript-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import type { CustomerProfile as Profile } from "@/types/api";
import { CustomerHeader } from "./customer-header";
import { CustomerStats } from "./customer-stats";
import { CustomerTicketHistory } from "./customer-ticket-history";

/** One customer: identity, contact statistics, ticket history and orders. */
export function CustomerProfile({ id }: { id: number }) {
  const { t } = useI18n();
  const { data, error, mutate } = useSWR<Profile>(`/api/customers/${id}`, fetcher);
  const [openTicket, setOpenTicket] = useState<number | null>(null);
  useSocketEvent("ticket:update", (x) => {
    if (x.customer.id === id) void mutate();
  });

  return (
    <div className="min-h-full">
      <div className="border-b bg-card px-5 py-3">
        <Link href="/customers" className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5 rtl-flip" />
          {t("customers.profile.back")}
        </Link>
        {data ? (
          // Remount on rename so the inline editor picks up the new value.
          <CustomerHeader key={data.name ?? ""} profile={data} onRenamed={() => void mutate()} />
        ) : !error ? (
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-64" />
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        <EmptyState icon={UserRoundX} title={t("customers.profile.notFound")} hint={(error as Error).message} />
      ) : !data ? (
        <div className="space-y-3 p-5">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <div className="space-y-3 p-5">
          <CustomerStats profile={data} />
          <div className={data.orders.length ? "grid gap-3 xl:grid-cols-[minmax(0,1fr)_300px]" : ""}>
            <CustomerTicketHistory tickets={data.tickets} onOpen={setOpenTicket} />
            {data.orders.length > 0 && (
              <Panel title={t("customers.orders.title")} bodyClassName="space-y-2 p-3">
                {data.orders.map((o) => (
                  <OrderCard key={o.id} order={o} />
                ))}
              </Panel>
            )}
          </div>
        </div>
      )}

      <TicketTranscriptSheet ticketId={openTicket} onClose={() => setOpenTicket(null)} />
    </div>
  );
}
