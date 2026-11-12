"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, Panel } from "@/components/shared/page-header";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { api } from "@/lib/api";
import type { DepartmentDTO } from "@/types/api";
import { AddStaffDialog } from "./add-staff-dialog";
import { StaffRow } from "./staff-row";
import { useAppSettings } from "./use-app-settings";

/** Page 5 — staff membership, capacity limits and department names. */
export function StaffSection() {
  const { data: staff } = useStaff();
  const { data: departments, mutate: mutateDepartments } = useDepartments();
  const { data: settings } = useAppSettings();

  return (
    <div className="space-y-4">
      <Panel
        title={`Staff (${staff?.length ?? 0})`}
        actions={departments && <AddStaffDialog departments={departments} defaultMaxChats={settings?.routing.defaultMaxChats ?? 4} />}
      >
        {!staff || !departments ? (
          <EmptyState title="Loading staff…" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="border-b bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-60 px-3 py-2 font-semibold">Name / title</th>
                  <th className="px-3 py-2 font-semibold">Role</th>
                  <th className="px-3 py-2 font-semibold">Departments</th>
                  <th className="px-3 py-2 font-semibold">Max chats</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Active</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {staff.map((s) => (
                  <StaffRow key={`${s.id}-${s.role}-${s.status}-${s.maxChats}-${s.isActive}-${s.name}-${s.title}-${s.departmentIds.join(".")}`} staff={s} departments={departments} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Departments (queues)">
        <div className="divide-y">
          {departments?.map((d) => (
            <DepartmentRow key={`${d.id}-${d.name}-${d.description}`} department={d} onSaved={() => void mutateDepartments()} />
          ))}
        </div>
      </Panel>
    </div>
  );
}

function DepartmentRow({ department, onSaved }: { department: DepartmentDTO; onSaved: () => void }) {
  const [name, setName] = useState(department.name);
  const [description, setDescription] = useState(department.description);
  const dirty = name !== department.name || description !== department.description;

  async function save() {
    try {
      await api.patch(`/api/departments/${department.id}`, { name, description });
      toast.success("Department saved");
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="grid items-center gap-2 px-4 py-2.5 md:grid-cols-[60px_220px_minmax(0,1fr)_auto]">
      <span className="font-mono text-[11px] text-muted-foreground">{department.slug}</span>
      <Input value={name} onChange={(e) => setName(e.target.value)} className="h-7 text-xs font-medium" />
      <Input value={description} onChange={(e) => setDescription(e.target.value)} className="h-7 text-xs" />
      <div className="flex items-center justify-end gap-2">
        {department.isFallback && (
          <span className="rounded-[2px] border border-dashed border-foreground px-1.5 text-[10px] font-semibold uppercase tracking-wider">
            Fallback
          </span>
        )}
        <Button size="xs" variant={dirty ? "default" : "outline"} disabled={!dirty} onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}
