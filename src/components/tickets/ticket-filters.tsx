"use client";

import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SimpleSelect } from "@/components/shared/simple-select";
import { TICKET_TONE } from "@/components/shared/status-badge";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { TICKET_STATUSES, type TicketStatus } from "@/types/domain";

export type TicketFilterState = {
  q: string;
  statuses: TicketStatus[];
  department: string;
  assignedTo: string;
  from: string;
  to: string;
};

export const EMPTY_FILTERS: TicketFilterState = { q: "", statuses: [], department: "", assignedTo: "", from: "", to: "" };

export function hasActiveFilters(f: TicketFilterState) {
  return Boolean(f.q || f.statuses.length || f.department || f.assignedTo || f.from || f.to);
}

const ALL = "all";

/** Search, coloured status chips, department / staff / date filters for the archive. */
export function TicketFilters({
  value,
  onChange,
}: {
  value: TicketFilterState;
  onChange: (next: TicketFilterState) => void;
}) {
  const { t, fmt } = useI18n();
  const { data: departments } = useDepartments();
  const { data: staff } = useStaff();
  const [search, setSearch] = useState(value.q);
  const [syncedQ, setSyncedQ] = useState(value.q);

  // Keep the local input in sync when the query changes from outside (URL, Clear).
  if (value.q !== syncedQ) {
    setSyncedQ(value.q);
    setSearch(value.q);
  }

  // Debounce free-text search.
  useEffect(() => {
    if (search === value.q) return;
    const timer = setTimeout(() => onChange({ ...value, q: search }), 300);
    return () => clearTimeout(timer);
  }, [search, value, onChange]);

  function toggleStatus(s: TicketStatus) {
    const statuses = value.statuses.includes(s) ? value.statuses.filter((x) => x !== s) : [...value.statuses, s];
    onChange({ ...value, statuses });
  }

  return (
    <div className="space-y-3 rounded-xl border bg-card p-3 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1 sm:max-w-80">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("tickets.filters.search")}
            className="h-8 ps-8 text-[13px]"
            aria-label={t("tickets.filters.search")}
          />
        </div>

        <SimpleSelect
          aria-label={t("tickets.columns.department")}
          value={value.department || ALL}
          onChange={(v) => onChange({ ...value, department: v === ALL ? "" : v })}
          options={[
            { value: ALL, label: t("tickets.filters.allDepartments") },
            ...(departments ?? []).map((d) => ({ value: String(d.id), label: fmt.department(d) })),
          ]}
          className="h-8 min-w-44 text-[13px]"
        />

        <SimpleSelect
          aria-label={t("tickets.columns.assignee")}
          value={value.assignedTo || ALL}
          onChange={(v) => onChange({ ...value, assignedTo: v === ALL ? "" : v })}
          options={[
            { value: ALL, label: t("tickets.filters.anyAssignee") },
            { value: "none", label: t("tickets.filters.unassigned") },
            ...(staff ?? []).filter((s) => s.role !== "admin").map((s) => ({ value: String(s.id), label: s.name })),
          ]}
          className="h-8 min-w-44 text-[13px]"
        />

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>{t("tickets.filters.from")}</span>
          <Input
            type="date"
            dir="ltr"
            value={value.from}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
            className="h-8 w-36 text-xs"
            aria-label={t("tickets.filters.from")}
          />
          <span>{t("tickets.filters.to")}</span>
          <Input
            type="date"
            dir="ltr"
            value={value.to}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
            className="h-8 w-36 text-xs"
            aria-label={t("tickets.filters.to")}
          />
        </div>

        {hasActiveFilters(value) && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1 text-xs text-muted-foreground"
            onClick={() => {
              setSearch("");
              onChange(EMPTY_FILTERS);
            }}
          >
            <X className="size-3.5" /> {t("tickets.filters.clear")}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("tickets.filters.status")}>
        <span className="me-1 text-xs text-muted-foreground">{t("tickets.filters.status")}</span>
        {TICKET_STATUSES.map((s) => {
          const on = value.statuses.includes(s);
          const tone = TICKET_TONE[s];
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => toggleStatus(s)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-medium ring-1 ring-inset transition-colors",
                on ? tone.pill : "bg-background text-muted-foreground ring-border hover:bg-muted hover:text-foreground",
              )}
            >
              <span className={cn("size-2 rounded-full", tone.dot)} />
              {t(`common.ticketStatus.${s}`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
