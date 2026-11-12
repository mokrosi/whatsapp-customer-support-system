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
import type { DepartmentDTO } from "@/types/api";
import { AddStaffDialog } from "./add-staff-dialog";
import { StaffRow, StaffTableHeader } from "./staff-row";
import { useAppSettings } from "./use-app-settings";

/** Team: membership, capacity and roles; plus department names. */
export function StaffSection() {
  const { t } = useI18n();
  const { data: staff } = useStaff();
  const { data: departments, mutate: mutateDepartments } = useDepartments();
  const { data: settings } = useAppSettings();

  return (
    <div className="space-y-3">
      <Panel
        title={t("settings.staff.teamTitle")}
        description={t("settings.staff.teamHint", { n: staff?.length ?? 0 })}
        actions={departments && <AddStaffDialog departments={departments} defaultMaxChats={settings?.routing.defaultMaxChats ?? 4} />}
      >
        {!staff || !departments ? (
          <EmptyState icon={Users} title={t("settings.staff.loading")} />
        ) : (
          <div className="divide-y">
            <StaffTableHeader />
            {staff.map((s) => (
              <StaffRow
                key={`${s.id}-${s.role}-${s.status}-${s.maxChats}-${s.isActive}-${s.name}-${s.title}-${s.departmentIds.join(".")}`}
                staff={s}
                departments={departments}
              />
            ))}
          </div>
        )}
      </Panel>

      <Panel title={t("settings.staff.deptTitle")} description={t("settings.staff.deptHint")} bodyClassName="divide-y">
        {departments?.map((d) => (
          <DepartmentRow
            key={`${d.id}-${d.name}-${d.description}`}
            department={d}
            onSaved={() => void mutateDepartments()}
          />
        ))}
      </Panel>
    </div>
  );
}

function DepartmentRow({ department, onSaved }: { department: DepartmentDTO; onSaved: () => void }) {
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
    <div className="grid items-center gap-2 px-3 py-2 md:grid-cols-[minmax(0,220px)_minmax(0,1fr)_auto]">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label={t("settings.staff.deptName")}
        className="h-8 text-[13px] font-medium"
      />
      <Input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        aria-label={t("settings.staff.deptDescription")}
        placeholder={t("settings.staff.deptDescription")}
        className="h-8 text-xs"
      />
      <div className="flex min-w-16 items-center justify-end gap-2">
        {department.isFallback && <span className="text-[11px] text-muted-foreground">{t("settings.staff.fallback")}</span>}
        {dirty && (
          <>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setName(department.name);
                setDescription(department.description);
              }}
            >
              {t("settings.unsaved.discard")}
            </Button>
            <Button size="xs" onClick={save}>
              {t("settings.unsaved.save")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
