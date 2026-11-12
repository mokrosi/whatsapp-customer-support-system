"use client";

import { useTable, type ColumnDef, type PaginationState } from "@tanstack/react-table";
import { useMemo } from "react";
import { DataGrid, DataGridContainer, dataGridFeatures, type DataGridFeatures } from "@/components/reui/data-grid/data-grid";
import { DataGridColumnHeader } from "@/components/reui/data-grid/data-grid-column-header";
import { DataGridPagination } from "@/components/reui/data-grid/data-grid-pagination";
import { DataGridScrollArea } from "@/components/reui/data-grid/data-grid-scroll-area";
import { DataGridTable } from "@/components/reui/data-grid/data-grid-table";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { dateTime, ESCALATION_SHORT, formatPhone } from "@/lib/format";
import type { TicketListItem } from "@/types/api";

function Rating({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="font-mono text-[11px] tracking-tight" aria-label={`${value} of 5`}>
      {"■".repeat(value)}
      <span className="text-muted-foreground">{"□".repeat(5 - value)}</span>
    </span>
  );
}

function Outcome({ t }: { t: TicketListItem }) {
  if (t.resolvedByAi) {
    return (
      <span className="rounded-[2px] border border-dashed border-foreground/60 px-1 text-[10px] font-semibold uppercase tracking-wide">
        Solved by AI
      </span>
    );
  }
  if (t.escalationReason) return <span className="text-xs">{ESCALATION_SHORT[t.escalationReason]}</span>;
  return <span className="text-muted-foreground">—</span>;
}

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
  const columns = useMemo<ColumnDef<DataGridFeatures, TicketListItem>[]>(
    () => [
      {
        id: "id",
        accessorKey: "id",
        header: ({ column }) => <DataGridColumnHeader title="#" column={column} />,
        cell: ({ row }) => <span className="font-mono text-xs">#{row.original.id}</span>,
        size: 72,
        enableSorting: false,
      },
      {
        id: "customer",
        header: ({ column }) => <DataGridColumnHeader title="Customer" column={column} />,
        cell: ({ row }) => (
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[13px] font-medium">{row.original.customer.name ?? "Unknown"}</div>
            <div className="font-mono text-[11px] text-muted-foreground">{formatPhone(row.original.customer.phone)}</div>
          </div>
        ),
        size: 190,
        enableSorting: false,
      },
      {
        id: "status",
        header: ({ column }) => <DataGridColumnHeader title="Status" column={column} />,
        cell: ({ row }) => <TicketStatusBadge status={row.original.status} />,
        size: 100,
        enableSorting: false,
      },
      {
        id: "department",
        header: ({ column }) => <DataGridColumnHeader title="Department" column={column} />,
        cell: ({ row }) => <span className="text-xs">{row.original.department?.name ?? "—"}</span>,
        size: 160,
        enableSorting: false,
      },
      {
        id: "assignee",
        header: ({ column }) => <DataGridColumnHeader title="Assigned" column={column} />,
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.assignee?.name ?? (row.original.status === "bot_active" ? "AI Bot" : "—")}
          </span>
        ),
        size: 140,
        enableSorting: false,
      },
      {
        id: "outcome",
        header: ({ column }) => <DataGridColumnHeader title="Escalation / outcome" column={column} />,
        cell: ({ row }) => <Outcome t={row.original} />,
        size: 160,
        enableSorting: false,
      },
      {
        id: "rating",
        header: ({ column }) => <DataGridColumnHeader title="Rating" column={column} />,
        cell: ({ row }) => <Rating value={row.original.rating} />,
        size: 80,
        enableSorting: false,
      },
      {
        id: "created",
        header: ({ column }) => <DataGridColumnHeader title="Created" column={column} />,
        cell: ({ row }) => <span className="tabular font-mono text-[11px]">{dateTime(row.original.createdAt)}</span>,
        size: 120,
        enableSorting: false,
      },
      {
        id: "activity",
        header: ({ column }) => <DataGridColumnHeader title="Last activity" column={column} />,
        cell: ({ row }) => (
          <div className="min-w-0 leading-tight">
            <div className="tabular font-mono text-[11px]">{dateTime(row.original.lastMessageAt)}</div>
            <div dir="auto" className="truncate text-[11px] text-muted-foreground">
              {row.original.lastMessagePreview ?? ""}
            </div>
          </div>
        ),
        size: 220,
        enableSorting: false,
      },
    ],
    [],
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

  return (
    <DataGrid
      table={table}
      recordCount={total}
      isLoading={isLoading}
      loadingMode="skeleton"
      onRowClick={onRowClick}
      emptyMessage="No tickets match these filters."
      tableLayout={{ dense: true, headerBackground: true, headerSticky: true, rowBorder: true, width: "fixed" }}
      tableClassNames={{ bodyRow: "cursor-pointer" }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <DataGridContainer className="min-h-0 flex-1 rounded-sm">
          <DataGridScrollArea className="h-full">
            <DataGridTable />
          </DataGridScrollArea>
        </DataGridContainer>
        <DataGridPagination sizes={[25, 50, 100]} />
      </div>
    </DataGrid>
  );
}
