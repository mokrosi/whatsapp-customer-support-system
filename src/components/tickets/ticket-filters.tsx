"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StatusDot, TICKET_TONE } from "@/components/shared/status-badge";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { useI18n } from "@/i18n/provider";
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

/** Multi-select status filter as a checkbox dropdown. */
function StatusFilter({ value, onChange }: { value: TicketStatus[]; onChange: (v: TicketStatus[]) => void }) {
  const { t } = useI18n();
  const label =
    value.length === 0
      ? t("tickets.filters.allStatuses")
      : value.length === 1
        ? t(`common.ticketStatus.${value[0]}`)
        : t("tickets.filters.nStatuses", { n: value.length });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" className="h-8 min-w-36 justify-between gap-2 text-[13px] font-normal">
            <span className="flex items-center gap-1.5">
              {value.length > 0 && (
                <span className="flex -space-x-0.5 rtl:space-x-reverse">
                  {value.map((s) => (
                    <StatusDot key={s} className={TICKET_TONE[s].dot} />
                  ))}
                </span>
              )}
              {label}
            </span>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </Button>
        }
      />
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuGroup>
          {TICKET_STATUSES.map((s) => (
            <DropdownMenuCheckboxItem
              key={s}
              checked={value.includes(s)}
              onCheckedChange={(on) => onChange(on ? [...value, s] : value.filter((x) => x !== s))}
              className="gap-2 text-[13px]"
            >
              <StatusDot className={TICKET_TONE[s].dot} />
              {t(`common.ticketStatus.${s}`)}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One-row toolbar: search, status, department, assignee, date range. */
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

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-64 flex-1 sm:max-w-80">
        <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("tickets.filters.search")}
          className="h-8 bg-card ps-8 text-[13px]"
          aria-label={t("tickets.filters.search")}
        />
      </div>

      <StatusFilter value={value.statuses} onChange={(statuses) => onChange({ ...value, statuses })} />

      <SimpleSelect
        aria-label={t("tickets.columns.department")}
        value={value.department || ALL}
        onChange={(v) => onChange({ ...value, department: v === ALL ? "" : v })}
        options={[
          { value: ALL, label: t("tickets.filters.allDepartments") },
          ...(departments ?? []).map((d) => ({ value: String(d.id), label: fmt.department(d) })),
        ]}
        className="h-8 min-w-40 bg-card text-[13px]"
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
        className="h-8 min-w-40 bg-card text-[13px]"
      />

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span>{t("tickets.filters.from")}</span>
        <Input
          type="date"
          dir="ltr"
          value={value.from}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
          className="h-8 w-34 bg-card text-xs"
          aria-label={t("tickets.filters.from")}
        />
        <span>{t("tickets.filters.to")}</span>
        <Input
          type="date"
          dir="ltr"
          value={value.to}
          onChange={(e) => onChange({ ...value, to: e.target.value })}
          className="h-8 w-34 bg-card text-xs"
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
  );
}
