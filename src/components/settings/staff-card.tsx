"use client";

import { Check } from "lucide-react";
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

/** Colour per department position, so chips are easy to tell apart. */
export const DEPT_TONES = [
  "bg-hold/15 text-hold-fg ring-hold/40",
  "bg-ai/12 text-ai-fg ring-ai/35",
  "bg-queued/15 text-queued-fg ring-queued/40",
  "bg-primary/12 text-primary ring-primary/35",
  "bg-open/12 text-open-fg ring-open/35",
];

export function DepartmentChip({
  department,
  index,
  on,
  onToggle,
}: {
  department: DepartmentDTO;
  index: number;
  on: boolean;
  onToggle: () => void;
}) {
  const { fmt } = useI18n();
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-colors",
        on ? DEPT_TONES[index % DEPT_TONES.length] : "text-muted-foreground ring-border hover:bg-muted",
      )}
    >
      {on && <Check className="size-3" />}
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

const ROLE_TONE: Record<Role, string> = {
  admin: "bg-danger/10 text-danger-fg",
  supervisor: "bg-ai/12 text-ai-fg",
  agent: "bg-muted text-muted-foreground",
};

/** One editable staff member. A save footer appears only when something changed. */
export function StaffCard({ staff, departments }: { staff: StaffDTO; departments: DepartmentDTO[] }) {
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
    <article
      className={cn(
        "flex flex-col rounded-xl border bg-card shadow-xs transition-shadow",
        dirty && "ring-2 ring-primary/40",
        !draft.isActive && "opacity-70",
      )}
    >
      <div className="flex items-start gap-3 p-4">
        <Avatar name={draft.name} seed={staff.email} className="size-10 text-xs" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <Input
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              className="h-8 border-transparent px-1.5 text-[14px] font-semibold shadow-none hover:border-input focus-visible:border-ring"
              aria-label={t("settings.staff.dialog.fullName")}
            />
            <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", ROLE_TONE[draft.role])}>
              {t(`common.role.${draft.role}`)}
            </span>
          </div>
          <Input
            value={draft.title ?? ""}
            onChange={(e) => set("title", e.target.value || null)}
            placeholder={t("settings.staff.jobTitle")}
            className="h-7 border-transparent px-1.5 text-xs text-muted-foreground shadow-none hover:border-input focus-visible:border-ring"
          />
          <div className="truncate px-1.5 font-mono text-[11px] text-muted-foreground" dir="ltr">
            {staff.email}
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t px-4 py-3">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-muted-foreground">{t("settings.staff.departments")}</div>
          <div className="flex flex-wrap gap-1.5">
            {departments.map((d, i) => (
              <DepartmentChip key={d.id} department={d} index={i} on={draft.departmentIds.includes(d.id)} onToggle={() => toggleDept(d.id)} />
            ))}
          </div>
          {draft.role !== "agent" && draft.departmentIds.length === 0 && (
            <p className="text-[11px] text-muted-foreground">{t("settings.staff.noDepartmentsHint")}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted-foreground">{t("settings.staff.role")}</div>
            <SimpleSelect
              value={draft.role}
              onChange={(v) => set("role", v as Role)}
              options={ROLES.map((r) => ({ value: r, label: t(`common.role.${r}`) }))}
              className="w-full"
            />
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted-foreground">{t("settings.staff.status")}</div>
            <div className="flex items-center gap-2">
              <StaffStatusDot status={draft.status} />
              <SimpleSelect
                value={draft.status}
                onChange={(v) => set("status", v as StaffStatus)}
                options={STAFF_STATUSES.map((s) => ({ value: s, label: t(`common.staffStatus.${s}`) }))}
                className="w-full min-w-0"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted-foreground">{t("settings.staff.maxChats")}</div>
            <div className="flex items-center gap-2">
              <Stepper value={draft.maxChats} min={1} max={20} onChange={(v) => set("maxChats", v)} label={t("settings.staff.maxChats")} />
              <span className="tabular text-xs text-muted-foreground">{t("settings.staff.openNow", { n: staff.activeChats })}</span>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <Switch checked={draft.isActive} onCheckedChange={(v) => set("isActive", v)} />
            {draft.isActive ? t("settings.staff.active") : t("settings.staff.inactive")}
          </label>
        </div>
      </div>

      {dirty && (
        <div className="mt-auto flex items-center justify-end gap-2 rounded-b-xl border-t bg-primary/5 px-4 py-2">
          <span className="me-auto text-xs font-medium text-primary">{t("settings.unsaved.title")}</span>
          <Button variant="ghost" size="sm" onClick={reset} disabled={saving}>
            {t("settings.unsaved.discard")}
          </Button>
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? t("common.state.saving") : t("settings.unsaved.save")}
          </Button>
        </div>
      )}
    </article>
  );
}
