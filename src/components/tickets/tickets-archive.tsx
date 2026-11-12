"use client";

import type { PaginationState } from "@tanstack/react-table";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
import { Ticket } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import type { TicketListItem } from "@/types/api";
import { TICKET_STATUSES, type TicketStatus } from "@/types/domain";
import { TicketFilters, type TicketFilterState } from "./ticket-filters";
import { TicketTranscriptSheet } from "./ticket-transcript-sheet";
import { TicketsTable } from "./tickets-table";

type ListResponse = { rows: TicketListItem[]; total: number };

const DEFAULT_PAGE_SIZE = 25;

function filtersFromParams(p: URLSearchParams): TicketFilterState {
  return {
    q: p.get("q") ?? "",
    statuses: (p.get("status")?.split(",") ?? []).filter((s): s is TicketStatus =>
      (TICKET_STATUSES as readonly string[]).includes(s),
    ),
    department: p.get("department") ?? "",
    assignedTo: p.get("assignedTo") ?? "",
    from: p.get("from") ?? "",
    to: p.get("to") ?? "",
  };
}

function filtersToParams(f: TicketFilterState) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.statuses.length) p.set("status", f.statuses.join(","));
  if (f.department) p.set("department", f.department);
  if (f.assignedTo) p.set("assignedTo", f.assignedTo);
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  return p;
}

/** Page 2 — searchable archive of every current and past ticket. */
export function TicketsArchive() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { isManager } = useSession();
  const { t, fmt } = useI18n();

  const filters = useMemo(() => filtersFromParams(new URLSearchParams(params)), [params]);
  const page = Math.max(0, Number(params.get("page") ?? 0) || 0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [openId, setOpenId] = useState<number | null>(null);

  const pushParams = useCallback(
    (f: TicketFilterState, pageIndex: number) => {
      const p = filtersToParams(f);
      if (pageIndex > 0) p.set("page", String(pageIndex));
      const qs = p.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  const query = filtersToParams(filters);
  query.set("limit", String(pageSize));
  query.set("offset", String(page * pageSize));
  const { data, isLoading, mutate } = useSWR<ListResponse>(`/api/tickets?${query}`, fetcher, {
    keepPreviousData: true,
  });
  useSocketEvent("ticket:update", () => void mutate());

  const pagination: PaginationState = { pageIndex: page, pageSize };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        icon={Ticket}
        title={t("tickets.title")}
        description={isManager ? t("tickets.descManager") : t("tickets.descAgent")}
        actions={
          data && (
            <span className="tabular rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              {data.total === 1 ? t("tickets.countOne") : t("tickets.count", { n: fmt.number(data.total) })}
            </span>
          )
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-4 p-6">
        <TicketFilters value={filters} onChange={(f) => pushParams(f, 0)} />
        <TicketsTable
          rows={data?.rows ?? []}
          total={data?.total ?? 0}
          isLoading={isLoading && !data}
          pagination={pagination}
          onPaginationChange={(p) => {
            if (p.pageSize !== pageSize) {
              setPageSize(p.pageSize);
              pushParams(filters, 0);
            } else {
              pushParams(filters, p.pageIndex);
            }
          }}
          onRowClick={(row) => setOpenId(row.id)}
        />
      </div>
      <TicketTranscriptSheet ticketId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
