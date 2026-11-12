"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StaffStatusDot } from "@/components/shared/status-badge";
import { api } from "@/lib/api";
import { ROLE_LABEL, STAFF_STATUS_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DepartmentDTO, StaffDTO } from "@/types/api";
import { ROLES, STAFF_STATUSES, type Role, type StaffStatus } from "@/types/domain";

type Draft = Pick<StaffDTO, "name" | "title" | "role" | "maxChats" | "isActive" | "departmentIds" | "status">;

const pick = (s: StaffDTO): Draft => ({
  name: s.name,
  title: s.title,
  role: s.role,
  maxChats: s.maxChats,
  isActive: s.isActive,
  departmentIds: [...s.departmentIds].sort(),
  status: s.status,
});

/** One editable staff row: departments, capacity, role, active flag. */
export function StaffRow({ staff, departments }: { staff: StaffDTO; departments: DepartmentDTO[] }) {
  const [draft, setDraft] = useState<Draft>(() => pick(staff));
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(pick(staff));

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const toggleDept = (id: number) =>
    set(
      "departmentIds",
      (draft.departmentIds.includes(id) ? draft.departmentIds.filter((x) => x !== id) : [...draft.departmentIds, id]).sort(),
    );

  async function save() {
    setSaving(true);
    try {
      await api.patch(`/api/staff/${staff.id}`, draft);
      toast.success(`${draft.name} updated`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <tr className={cn("border-b align-top last:border-b-0", !draft.isActive && "text-muted-foreground")}>
      <td className="px-3 py-2">
        <Input value={draft.name} onChange={(e) => set("name", e.target.value)} className="h-7 text-xs font-medium" />
        <Input
          value={draft.title ?? ""}
          onChange={(e) => set("title", e.target.value || null)}
          placeholder="Job title"
          className="mt-1 h-7 text-[11px]"
        />
        <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground">{staff.email}</div>
      </td>
      <td className="px-3 py-2">
        <SimpleSelect
          value={draft.role}
          onChange={(v) => set("role", v as Role)}
          options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
          className="h-7 min-w-28"
        />
      </td>
      <td className="px-3 py-2">
        <div className="flex max-w-64 flex-wrap gap-1">
          {departments.map((d) => {
            const on = draft.departmentIds.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => toggleDept(d.id)}
                aria-pressed={on}
                className={cn(
                  "rounded-[2px] border px-1.5 py-0.5 text-[11px]",
                  on ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground/50",
                )}
              >
                {d.name.split(" ")[0]}
              </button>
            );
          })}
        </div>
        {draft.role !== "agent" && draft.departmentIds.length === 0 && (
          <div className="mt-1 text-[10px] text-muted-foreground">Sees all queues; not auto-assigned.</div>
        )}
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Input
            type="number"
            min={1}
            max={20}
            value={draft.maxChats}
            onChange={(e) => set("maxChats", Number(e.target.value))}
            className="h-7 w-14 font-mono text-xs"
            aria-label="Max concurrent chats"
          />
          <span className="tabular font-mono text-[11px] text-muted-foreground">
            {staff.activeChats} open
          </span>
        </div>
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-1.5">
          <StaffStatusDot status={draft.status} />
          <SimpleSelect
            value={draft.status}
            onChange={(v) => set("status", v as StaffStatus)}
            options={STAFF_STATUSES.map((s) => ({ value: s, label: STAFF_STATUS_LABEL[s] }))}
            className="h-7 min-w-28"
          />
        </div>
      </td>
      <td className="px-3 py-2">
        <Switch checked={draft.isActive} onCheckedChange={(v) => set("isActive", v)} aria-label="Account active" />
      </td>
      <td className="px-3 py-2 text-right">
        <Button size="xs" variant={dirty ? "default" : "outline"} disabled={!dirty || saving} onClick={save}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </td>
    </tr>
  );
}
