"use client";

import { useTable, type ColumnDef, type PaginationState } from "@tanstack/react-table";
import { Bot, TicketX } from "lucide-react";
import { useMemo } from "react";
import { DataGrid, DataGridContainer, dataGridFeatures, type DataGridFeatures } from "@/components/reui/data-grid/data-grid";
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header";
import { DataGridPagination } from "@/components/reui/data-grid/data-grid-pagination";
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area";
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table";
import { Avatar } from "@/components/shared/field-label";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { useI18n } from "@/i18n/provider";
import { formatPhone } from "@/lib/format";
import type { TicketListItem } from "@/types/api";
import { OutcomeChip, RatingStars } from "./ticket-bits";

/** Server-paginated archive grid (ReUI Data Grid on TanStack Table v9). */
export function TicketsTable({
  rows,
  total,
  isLoading,
  pagination,
  onPaginationChange,
  onRowClick,
}: {
  rows: TicketListItem[];
  total: number;
  isLoading: boolean;
  pagination: PaginationState;
  onPaginationChange: (p: PaginationState) => void;
  onRowClick: (t: TicketListItem) => void;
}) {
  const { t, fmt, locale } = useI18n();

  const columns = useMemo<ColumnDef<DataGridFeatures, TicketListItem>[]>(
    () => [
      {
        id: "id",
        accessorKey: "id",
        header: ({ column }) => <DataGridColumnHeader title={t("tickets.columns.id")} column={column} />,
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground" dir="ltr">
            #{row.original.id}
          </span>
        ),
        size: 60,
        enableSorting: false,
      },
      {
        id: "customer",
        header: ({ column }) => <DataGridColumnHeader title={t("tickets.columns.customer")} column={column} />,
        cell: ({ row }) => {
          const c = row.original.customer;
          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar name={c.name ?? c.phone} seed={c.phone} className="size-7 text-[10px]" />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[13px] font-medium">{c.name ?? t("common.state.unknown")}</div>
                <div className="truncate font-mono text-[11px] text-muted-foreground" dir="ltr">
                  {formatPhone(c.phone)}
                </div>
              </div>
            </div>
          );
        },
        size: 190,
        enableSorting: false,
      },
      {
        id: "status",
        header: ({ column }) => <DataGridColumnHeader title={t("tickets.columns.status")} column={column} />,
        cell: ({ row }) => <TicketStatusBadge status={row.original.status} />,
        size: 120,
        enableSorting: false,
      },
      {
        id: "department",
        header: ({ column }) => <DataGridColumnHeader title={t("tickets.columns.department")} column={column} />,
        cell: ({ row }) => <span className="truncate text-xs">{row.original.department ? fmt.department(row.original.department) : "—"}</span>,
        size: 130,
        enableSorting: false,
      },
      {
        id: "assignee",
        header: ({ column }) => <DataGridColumnHeader title={t("tickets.columns.assignee")} column={column} />,
        cell: ({ row }) => {
          const a = row.original.assignee;
          if (a) {
            return (
              <span className="flex min-w-0 items-center gap-2">
                <Avatar name={a.name} className="size-6 text-[9px]" />
                <span className="truncate text-xs">{a.name}</span>
              </span>
            );
          }
          if (row.original.status === "bot_active") {
            return (
              <span className="flex items-center gap-1.5 text-xs text-ai-fg">
                <Bot className="size-4" /> {t("tickets.aiBot")}
              </span>
            );
          }
          return <span className="text-muted-foreground">—</span>;
        },
        size: 140,
        enableSorting: false,
      },
      {
        id: "outcome",
        header: ({ column }) => <DataGridColumnHeader title={t("tickets.columns.outcome")} column={column} />,
        cell: ({ row }) => <OutcomeChip ticket={row.original} />,
        size: 160,
        enableSorting: false,
      },
      {
        id: "rating",
        header: ({ column }) => <DataGridColumnHeader title={t("tickets.columns.rating")} column={column} />,
        cell: ({ row }) => <RatingStars value={row.original.rating} />,
        size: 92,
        enableSorting: false,
      },
      {
        id: "created",
        header: ({ column }) => <DataGridColumnHeader title={t("tickets.columns.created")} column={column} />,
        cell: ({ row }) => <span className="tabular text-xs text-muted-foreground">{fmt.dateTime(row.original.createdAt)}</span>,
        size: 104,
        enableSorting: false,
      },
      {
        id: "activity",
        header: ({ column }) => <DataGridColumnHeader title={t("tickets.columns.activity")} column={column} />,
        cell: ({ row }) => (
          <div className="min-w-0 leading-tight">
            <div className="tabular text-xs">{fmt.ago(row.original.lastMessageAt)}</div>
            <div dir="auto" className="truncate text-[11px] text-muted-foreground">
              {row.original.lastMessagePreview ?? ""}
            </div>
          </div>
        ),
        size: 160,
        enableSorting: false,
      },
    ],
    [t, fmt],
  );

  const table = useTable({
    features: dataGridFeatures,
    columns,
    data: rows,
    getRowId: (row: TicketListItem) => String(row.id),
    state: { pagination },
    onPaginationChange: (updater) =>
      onPaginationChange(typeof updater === "function" ? updater(pagination) : updater),
    manualPagination: true,
    rowCount: total,
  });

  const i18n = useMemo(
    () => ({
      labels: {
        rowsPerPage: t("tickets.grid.rowsPerPage"),
        paginationInfo: ({ from, to, count }: { from: number; to: number; count: number }) =>
          t("tickets.grid.info", { from, to, count }),
        previousPage: t("tickets.grid.previous"),
        nextPage: t("tickets.grid.next"),
        goToPage: (page: number) => t("tickets.grid.goTo", { page }),
        loading: t("tickets.grid.loading"),
        empty: t("tickets.noTickets"),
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
      onRowClick={onRowClick}
      i18n={i18n}
      emptyMessage={<EmptyState icon={TicketX} title={t("tickets.noTickets")} hint={t("tickets.noTicketsHint")} />}
      tableLayout={{ dense: false, headerBackground: true, headerSticky: true, rowBorder: true, width: "fixed" }}
      tableClassNames={{ bodyRow: "cursor-pointer transition-colors hover:bg-accent/50" }}
    >
      <div className="flex flex-col gap-3">
        <DataGridContainer className="rounded-xl bg-card shadow-xs">
          <DataGridScrollArea>
            <DataGridTable />
          </DataGridScrollArea>
        </DataGridContainer>
        <DataGridPagination sizes={[25, 50, 100]} />
      </div>
    </DataGrid>
  );
}
