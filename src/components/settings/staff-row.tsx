"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/field-label";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StaffStatusDot } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { DepartmentDTO, StaffDTO } from "@/types/api";
import { ROLES, STAFF_STATUSES, type Role, type StaffStatus } from "@/types/domain";
import { Stepper, useDraft } from "./form-row";

/** Grid template shared by the header and every row. */
export const STAFF_GRID =
  "grid items-center gap-x-3 gap-y-2 lg:grid-cols-[minmax(210px,1.4fr)_108px_120px_minmax(200px,2fr)_150px_40px]";

/** Interactive membership toggle (the one place small chips are used). */
export function DepartmentToggle({ department, on, onToggle }: { department: DepartmentDTO; on: boolean; onToggle: () => void }) {
  const { fmt } = useI18n();
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={cn(
        "rounded-md border px-1.5 py-0.5 text-[11px] transition-colors",
        on ? "border-primary/40 bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {fmt.department(department)}
    </button>
  );
}

type Draft = Pick<StaffDTO, "name" | "title" | "role" | "maxChats" | "isActive" | "departmentIds" | "status">;

const pick = (s: StaffDTO): Draft => ({
  name: s.name,
  title: s.title,
  role: s.role,
  maxChats: s.maxChats,
  isActive: s.isActive,
  departmentIds: [...s.departmentIds].sort((a, b) => a - b),
  status: s.status,
});

export function StaffTableHeader() {
  const { t } = useI18n();
  return (
    <div className={cn(STAFF_GRID, "hidden border-b bg-muted/40 px-3 py-1.5 text-[11px] font-medium text-muted-foreground lg:grid")}>
      <span>{t("settings.staff.colPerson")}</span>
      <span>{t("settings.staff.role")}</span>
      <span>{t("settings.staff.status")}</span>
      <span>{t("settings.staff.departments")}</span>
      <span>{t("settings.staff.colMaxChats")}</span>
      <span>{t("settings.staff.colActive")}</span>
    </div>
  );
}

/** One editable staff member; a save strip appears only when something changed. */
export function StaffRow({ staff, departments }: { staff: StaffDTO; departments: DepartmentDTO[] }) {
  const { t } = useI18n();
  const { draft, set, dirty, reset } = useDraft<Draft>(pick(staff));
  const [saving, setSaving] = useState(false);

  const toggleDept = (id: number) =>
    set(
      "departmentIds",
      (draft.departmentIds.includes(id) ? draft.departmentIds.filter((x) => x !== id) : [...draft.departmentIds, id]).sort(
        (a, b) => a - b,
      ),
    );

  async function save() {
    setSaving(true);
    try {
      await api.patch(`/api/staff/${staff.id}`, draft);
      toast.success(t("settings.staff.updated", { name: draft.name }));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={cn("px-3 py-2", dirty && "bg-primary/5", !draft.isActive && "opacity-60")}>
      <div className={STAFF_GRID}>
        <div className="flex min-w-0 items-center gap-2">
          <Avatar name={draft.name} seed={staff.email} />
          <div className="min-w-0 flex-1">
            <Input
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              aria-label={t("settings.staff.dialog.fullName")}
              className="h-6 border-transparent px-1 text-[13px] font-medium shadow-none hover:border-input focus-visible:border-ring"
            />
            <div className="flex min-w-0 items-center gap-1 px-1 text-[11px] text-muted-foreground">
              <input
                value={draft.title ?? ""}
                onChange={(e) => set("title", e.target.value || null)}
                placeholder={t("settings.staff.jobTitle")}
                aria-label={t("settings.staff.jobTitle")}
                className="min-w-10 max-w-32 shrink bg-transparent outline-none [field-sizing:content] placeholder:text-muted-foreground/60 focus:text-foreground"
              />
              <span>·</span>
              <span className="truncate font-mono" dir="ltr">
                {staff.email}
              </span>
            </div>
          </div>
        </div>

        <SimpleSelect
          value={draft.role}
          onChange={(v) => set("role", v as Role)}
          options={ROLES.map((r) => ({ value: r, label: t(`common.role.${r}`) }))}
          className="h-7 w-full min-w-0"
          aria-label={t("settings.staff.role")}
        />

        <div className="flex min-w-0 items-center gap-1.5">
          <StaffStatusDot status={draft.status} />
          <SimpleSelect
            value={draft.status}
            onChange={(v) => set("status", v as StaffStatus)}
            options={STAFF_STATUSES.map((s) => ({ value: s, label: t(`common.staffStatus.${s}`) }))}
            className="h-7 w-full min-w-0"
            aria-label={t("settings.staff.status")}
          />
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {departments.map((d) => (
            <DepartmentToggle key={d.id} department={d} on={draft.departmentIds.includes(d.id)} onToggle={() => toggleDept(d.id)} />
          ))}
          {draft.role !== "agent" && draft.departmentIds.length === 0 && (
            <span className="text-[11px] text-muted-foreground">{t("settings.staff.noDepartmentsHint")}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Stepper value={draft.maxChats} min={1} max={20} onChange={(v) => set("maxChats", v)} label={t("settings.staff.maxChats")} />
          <span className="tabular whitespace-nowrap text-[11px] text-muted-foreground">
            {t("settings.staff.openNow", { n: staff.activeChats })}
          </span>
        </div>

        <Switch
          checked={draft.isActive}
          onCheckedChange={(v) => set("isActive", v)}
          aria-label={draft.isActive ? t("settings.staff.active") : t("settings.staff.inactive")}
        />
      </div>

      {dirty && (
        <div className="mt-1.5 flex items-center justify-end gap-2">
          <span className="me-auto text-[11px] font-medium text-primary">{t("settings.unsaved.title")}</span>
          <Button variant="ghost" size="xs" onClick={reset} disabled={saving}>
            {t("settings.unsaved.discard")}
          </Button>
          <Button size="xs" onClick={save} disabled={saving}>
            {saving ? t("common.state.saving") : t("settings.unsaved.save")}
          </Button>
        </div>
      )}
    </div>
  );
}
