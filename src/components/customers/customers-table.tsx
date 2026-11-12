"use client";

import { useTable, type ColumnDef, type PaginationState } from "@tanstack/react-table";
import { UserRoundX } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { DataGrid, DataGridContainer, dataGridFeatures, type DataGridFeatures } from "@/components/reui/data-grid/data-grid";
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header";
import { DataGridPagination } from "@/components/reui/data-grid/data-grid-pagination";
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area";
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table";
import { Avatar } from "@/components/shared/field-label";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { RatingStars } from "@/components/tickets/ticket-bits";
import { buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/i18n/provider";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CustomerListItem } from "@/types/api";

/** Server-paginated customer directory (ReUI Data Grid on TanStack Table v9). */
export function CustomersTable({
  rows,
  total,
  isLoading,
  searching,
  pagination,
  onPaginationChange,
  onOpen,
}: {
  rows: CustomerListItem[];
  total: number;
  isLoading: boolean;
  searching: boolean;
  pagination: PaginationState;
  onPaginationChange: (p: PaginationState) => void;
  onOpen: (c: CustomerListItem) => void;
}) {
  const { t, fmt, locale } = useI18n();

  const columns = useMemo<ColumnDef<DataGridFeatures, CustomerListItem>[]>(
    () => [
      {
        id: "customer",
        header: ({ column }) => <DataGridColumnHeader title={t("customers.columns.customer")} column={column} />,
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar name={c.name ?? c.phone} seed={c.phone} />
              <div className="min-w-0 leading-tight">
                <div className="flex items-baseline gap-1.5">
                  <span className={cn("truncate text-[13px] font-medium", !c.name && "text-muted-foreground")} dir="auto">
                    {c.name ?? t("customers.unknown")}
                  </span>
                  {c.isSimulated && <span className="shrink-0 text-[11px] text-muted-foreground">· {t("customers.simulated")}</span>}
                </div>
                <div className="truncate font-mono text-[11px] text-muted-foreground" dir="ltr">
                  {formatPhone(c.phone)}
                </div>
              </div>
            </div>
          );
        },
        size: 240,
        enableSorting: false,
      },
      {
        id: "tickets",
        header: ({ column }) => <DataGridColumnHeader title={t("customers.columns.tickets")} column={column} />,
        cell: ({ row }) => <span className="tabular text-[13px]">{fmt.number(row.original.ticketCount)}</span>,
        size: 80,
        enableSorting: false,
      },
      {
        id: "messages",
        header: ({ column }) => <DataGridColumnHeader title={t("customers.columns.messages")} column={column} />,
        cell: ({ row }) => <span className="tabular text-[13px]">{fmt.number(row.original.messageCount)}</span>,
        size: 88,
        enableSorting: false,
      },
      {
        id: "lastContact",
        header: ({ column }) => <DataGridColumnHeader title={t("customers.columns.lastContact")} column={column} />,
        cell: ({ row }) =>
          row.original.lastContactAt ? (
            <span className="tabular text-xs" title={fmt.dateTime(row.original.lastContactAt)}>
              {fmt.ago(row.original.lastContactAt)}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">{t("customers.never")}</span>
          ),
        size: 120,
        enableSorting: false,
      },
      {
        id: "status",
        header: ({ column }) => <DataGridColumnHeader title={t("customers.columns.status")} column={column} />,
        cell: ({ row }) => {
          const open = row.original.openTicket;
          return open ? (
            <span className="inline-flex items-center gap-2">
              <TicketStatusBadge status={open.status} />
              <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                #{open.id}
              </span>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">{t("customers.noOpenTicket")}</span>
          );
        },
        size: 170,
        enableSorting: false,
      },
      {
        id: "rating",
        header: ({ column }) => <DataGridColumnHeader title={t("customers.columns.rating")} column={column} />,
        cell: ({ row }) => (
          <RatingStars value={row.original.avgRating === null ? null : Math.round(row.original.avgRating)} />
        ),
        size: 100,
        enableSorting: false,
      },
      {
        id: "actions",
        header: () => null,
        cell: ({ row }) => (
          <Link
            href={`/customers/${row.original.id}`}
            onClick={(e) => e.stopPropagation()}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-7")}
          >
            {t("customers.view")}
          </Link>
        ),
        size: 80,
        enableSorting: false,
      },
    ],
    [t, fmt],
  );

  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: rows,
    getRowId: (row: CustomerListItem) => String(row.id),
    state: { pagination },
    onPaginationChange: (updater) =>
      onPaginationChange(typeof updater === "function" ? updater(pagination) : updater),
    manualPagination: true,
    rowCount: total,
  });

  const i18n = useMemo(
    () => ({
      labels: {
        rowsPerPage: t("customers.grid.rowsPerPage"),
        paginationInfo: ({ from, to, count }: { from: number; to: number; count: number }) =>
          t("customers.grid.info", { from, to, count }),
        previousPage: t("customers.grid.previous"),
        nextPage: t("customers.grid.next"),
        goToPage: (page: number) => t("customers.grid.goTo", { page }),
        loading: t("customers.grid.loading"),
        empty: t("customers.empty"),
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locale],
  );

  return (
    <DataGrid
      table={table}
      recordCount={total}
      isLoading={isLoading}
      loadingMode="skeleton"
      onRowClick={onOpen}
      i18n={i18n}
      emptyMessage={
        <EmptyState
          icon={UserRoundX}
          title={searching ? t("customers.noMatch") : t("customers.empty")}
          hint={searching ? undefined : t("customers.emptyHint")}
        />
      }
      tableLayout={{ dense: true, headerBackground: true, headerSticky: true, rowBorder: true, width: "fixed" }}
      tableClassNames={{ bodyRow: "cursor-pointer transition-colors hover:bg-accent/50" }}
    >
      <div className="flex flex-col gap-3">
        <DataGridContainer className="rounded-lg bg-card">
          <DataGridScrollArea>
            <DataGridTable />
          </DataGridScrollArea>
        </DataGridContainer>
        <DataGridPagination sizes={[25, 50, 100]} />
      </div>
    </DataGrid>
  );
}
