"use client";

import { Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, Panel } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { DepartmentDTO } from "@/types/api";
import { AddStaffDialog } from "./add-staff-dialog";
import { DEPT_TONES, StaffCard } from "./staff-card";
import { useAppSettings } from "./use-app-settings";

/** Team: membership, capacity and roles; plus department names. */
export function StaffSection() {
  const { t } = useI18n();
  const { data: staff } = useStaff();
  const { data: departments, mutate: mutateDepartments } = useDepartments();
  const { data: settings } = useAppSettings();

  return (
    <div className="space-y-5">
      <Panel
        title={t("settings.staff.teamTitle")}
        description={t("settings.staff.teamHint", { n: staff?.length ?? 0 })}
        actions={departments && <AddStaffDialog departments={departments} defaultMaxChats={settings?.routing.defaultMaxChats ?? 4} />}
        bodyClassName="bg-muted/30 p-4"
      >
        {!staff || !departments ? (
          <EmptyState icon={Users} title={t("settings.staff.loading")} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {staff.map((s) => (
              <StaffCard
                key={`${s.id}-${s.role}-${s.status}-${s.maxChats}-${s.isActive}-${s.name}-${s.title}-${s.departmentIds.join(".")}`}
                staff={s}
                departments={departments}
              />
            ))}
          </div>
        )}
      </Panel>

      <Panel title={t("settings.staff.deptTitle")} description={t("settings.staff.deptHint")} bodyClassName="divide-y">
        {departments?.map((d, i) => (
          <DepartmentRow
            key={`${d.id}-${d.name}-${d.description}`}
            department={d}
            index={i}
            onSaved={() => void mutateDepartments()}
          />
        ))}
      </Panel>
    </div>
  );
}

function DepartmentRow({ department, index, onSaved }: { department: DepartmentDTO; index: number; onSaved: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(department.name);
  const [description, setDescription] = useState(department.description);
  const dirty = name !== department.name || description !== department.description;

  async function save() {
    try {
      await api.patch(`/api/departments/${department.id}`, { name, description });
      toast.success(t("settings.staff.deptSaved"));
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="grid items-center gap-3 px-5 py-3 md:grid-cols-[36px_minmax(0,220px)_minmax(0,1fr)_auto]">
      <span
        className={cn(
          "flex size-9 items-center justify-center rounded-lg text-xs font-bold uppercase ring-1 ring-inset",
          DEPT_TONES[index % DEPT_TONES.length],
        )}
      >
        {department.name.slice(0, 2)}
      </span>
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label={t("settings.staff.deptName")}
        className="h-9 font-medium"
      />
      <Input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        aria-label={t("settings.staff.deptDescription")}
        placeholder={t("settings.staff.deptDescription")}
        className="h-9 text-[13px]"
      />
      <div className="flex items-center justify-end gap-2">
        {department.isFallback && (
          <span className="rounded-full bg-queued/15 px-2 py-0.5 text-[11px] font-medium text-queued-fg">
            {t("settings.staff.fallback")}
          </span>
        )}
        {dirty && (
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setName(department.name);
                setDescription(department.description);
              }}
            >
              {t("settings.unsaved.discard")}
            </Button>
            <Button size="sm" onClick={save}>
              {t("settings.unsaved.save")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
