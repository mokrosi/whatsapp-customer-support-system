"use client";

import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SimpleSelect } from "@/components/shared/simple-select";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { TICKET_STATUS_LABEL } from "@/lib/format";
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

/** Search + status toggles + department / staff / date filters for the archive. */
export function TicketFilters({
  value,
  onChange,
}: {
  value: TicketFilterState;
  onChange: (next: TicketFilterState) => void;
}) {
  const { data: departments } = useDepartments();
  const { data: staff } = useStaff();
  const [search, setSearch] = useState(value.q);
  const [syncedQ, setSyncedQ] = useState(value.q);

  // Keep local input in sync when the query changes from outside (URL, Clear).
  if (value.q !== syncedQ) {
    setSyncedQ(value.q);
    setSearch(value.q);
  }

  // Debounce the free-text search.
  useEffect(() => {
    if (search === value.q) return;
    const t = setTimeout(() => onChange({ ...value, q: search }), 300);
    return () => clearTimeout(t);
  }, [search, value, onChange]);

  function toggleStatus(s: TicketStatus) {
    const statuses = value.statuses.includes(s) ? value.statuses.filter((x) => x !== s) : [...value.statuses, s];
    onChange({ ...value, statuses });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b px-5 py-2.5">
      <div className="relative w-64">
        <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search #ticket, name, phone, text"
          className="h-7 pl-7 text-xs"
          aria-label="Search tickets"
        />
      </div>

      <div className="inline-flex gap-0.5 rounded-sm border p-0.5" role="group" aria-label="Status">
        {TICKET_STATUSES.map((s) => {
          const on = value.statuses.includes(s);
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => toggleStatus(s)}
              className={cn(
                "rounded-[2px] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
                on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {TICKET_STATUS_LABEL[s]}
            </button>
          );
        })}
      </div>

      <SimpleSelect
        aria-label="Department"
        value={value.department || ALL}
        onChange={(v) => onChange({ ...value, department: v === ALL ? "" : v })}
        options={[
          { value: ALL, label: "All departments" },
          ...(departments ?? []).map((d) => ({ value: String(d.id), label: d.name })),
        ]}
        className="h-7 min-w-40 text-xs"
      />

      <SimpleSelect
        aria-label="Assigned staff"
        value={value.assignedTo || ALL}
        onChange={(v) => onChange({ ...value, assignedTo: v === ALL ? "" : v })}
        options={[
          { value: ALL, label: "Any assignee" },
          { value: "none", label: "Unassigned" },
          ...(staff ?? []).filter((s) => s.role !== "admin").map((s) => ({ value: String(s.id), label: s.name })),
        ]}
        className="h-7 min-w-40 text-xs"
      />

      <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <span>From</span>
        <Input
          type="date"
          value={value.from}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
          className="h-7 w-34 font-mono text-xs"
          aria-label="Created from"
        />
        <span>to</span>
        <Input
          type="date"
          value={value.to}
          onChange={(e) => onChange({ ...value, to: e.target.value })}
          className="h-7 w-34 font-mono text-xs"
          aria-label="Created to"
        />
      </div>

      {hasActiveFilters(value) && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1 text-xs"
          onClick={() => {
            setSearch("");
            onChange(EMPTY_FILTERS);
          }}
        >
          <X className="size-3.5" /> Clear
        </Button>
      )}
    </div>
  );
}
