"use client";

import { ArrowLeft, ShieldAlert, UserX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/field-label";
import { EmptyState, Panel } from "@/components/shared/page-header";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StaffStatusDot } from "@/components/shared/status-badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { useSession } from "@/hooks/use-session";
import { useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import type { DepartmentDTO, StaffDTO } from "@/types/api";
import { STAFF_STATUSES, type Role, type StaffStatus } from "@/types/domain";
import { Field, SettingRow, Stepper, UnsavedBar, useDraft } from "../form-row";
import { AccountPanel } from "./account-panel";
import { DepartmentChecklist, RolePicker } from "./staff-fields";

type Draft = {
  name: string;
  email: string;
  title: string;
  role: Role;
  departmentIds: number[];
  maxChats: number;
  status: StaffStatus;
};

const toDraft = (s: StaffDTO): Draft => ({
  name: s.name,
  email: s.email,
  title: s.title ?? "",
  role: s.role,
  departmentIds: [...s.departmentIds].sort((a, b) => a - b),
  maxChats: s.maxChats,
  status: s.status,
});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Admin page for one staff member: profile, role, departments, workload, password, account. */
export function StaffDetail({ id }: { id: number }) {
  const { t } = useI18n();
  const { isAdmin } = useSession();
  const key = isAdmin ? `/api/staff/${id}` : null;
  const { data: staff, error, mutate } = useSWR<StaffDTO>(key, fetcher);
  const { data: departments } = useDepartments();
  useSocketEvent("staff:update", () => void mutate());

  if (!isAdmin) {
    return <EmptyState icon={ShieldAlert} title={t("common.errors.adminOnly")} className="py-24" />;
  }
  if (error) {
    return <EmptyState icon={UserX} title={t("settings.staff.detail.notFound")} action={<BackLink />} className="py-24" />;
  }
  if (!staff || !departments) {
    return (
      <div className="space-y-3 p-5">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  // Remount the form whenever the saved values change (live updates, after save).
  return <StaffForm key={JSON.stringify(toDraft(staff)) + staff.isActive} staff={staff} departments={departments} onSaved={() => void mutate()} />;
}

function BackLink() {
  const { t } = useI18n();
  return (
    <Link
      href="/settings?tab=staff&view=team"
      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-3.5 rtl-flip" />
      {t("settings.staff.detail.back")}
    </Link>
  );
}

function StaffForm({ staff, departments, onSaved }: { staff: StaffDTO; departments: DepartmentDTO[]; onSaved: () => void }) {
  const { t, fmt } = useI18n();
  const { user } = useSession();
  const { data: everyone } = useStaff();
  const { draft, set, dirty, reset } = useDraft<Draft>(toDraft(staff));
  const [saving, setSaving] = useState(false);
  const isSelf = user.id === staff.id;

  const nameOk = draft.name.trim().length >= 2;
  const emailOk = EMAIL.test(draft.email.trim());
  const memberCount = (deptId: number) => everyone?.filter((s) => s.isActive && s.departmentIds.includes(deptId)).length ?? 0;

  async function save() {
    setSaving(true);
    try {
      await api.patch(`/api/staff/${staff.id}`, {
        name: draft.name.trim(),
        email: draft.email.trim(),
        title: draft.title.trim() || null,
        role: draft.role,
        departmentIds: draft.departmentIds,
        maxChats: draft.maxChats,
        status: draft.status,
      });
      toast.success(t("settings.staff.detail.saved", { name: draft.name.trim() }));
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-3 p-5">
      <BackLink />

      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={staff.name} seed={staff.email} className="size-10 text-xs" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold leading-6">{staff.name}</h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span dir="ltr" className="font-mono">
              {staff.email}
            </span>
            <span>·</span>
            <span>{t(`common.role.${staff.role}`)}</span>
            {staff.title && (
              <>
                <span>·</span>
                <span>{staff.title}</span>
              </>
            )}
            {!staff.isActive && (
              <>
                <span>·</span>
                <span className="font-medium text-danger-fg">{t("settings.staff.list.suspended")}</span>
              </>
            )}
          </div>
        </div>
        <div className="text-end text-[11px] text-muted-foreground">
          <div>{t("settings.staff.detail.memberSince", { date: fmt.date(staff.createdAt) })}</div>
          <div>
            {staff.lastAssignedAt
              ? t("settings.staff.detail.lastAssigned", { when: fmt.ago(staff.lastAssignedAt) })
              : t("settings.staff.detail.neverAssigned")}
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <Panel title={t("settings.staff.detail.profileTitle")} description={t("settings.staff.detail.profileHint")} bodyClassName="grid gap-3 p-3 sm:grid-cols-2">
            <Field
              label={t("settings.staff.detail.name")}
              htmlFor="sd-name"
              hint={!nameOk ? <span className="text-danger-fg">{t("settings.staff.detail.nameInvalid")}</span> : undefined}
            >
              <Input id="sd-name" dir="auto" className="h-8" value={draft.name} aria-invalid={!nameOk} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field
              label={t("settings.staff.detail.email")}
              htmlFor="sd-email"
              hint={
                emailOk ? t("settings.staff.detail.emailHint") : <span className="text-danger-fg">{t("settings.staff.detail.emailInvalid")}</span>
              }
            >
              <Input
                id="sd-email"
                type="email"
                dir="ltr"
                className="h-8 font-mono text-[13px]"
                value={draft.email}
                aria-invalid={!emailOk}
                onChange={(e) => set("email", e.target.value)}
              />
            </Field>
            <Field label={t("settings.staff.detail.title")} htmlFor="sd-title" className="sm:col-span-2">
              <Input
                id="sd-title"
                dir="auto"
                className="h-8"
                value={draft.title}
                placeholder={t("settings.staff.detail.titlePlaceholder")}
                onChange={(e) => set("title", e.target.value)}
              />
            </Field>
          </Panel>

          <Panel title={t("settings.staff.detail.roleTitle")} description={t("settings.staff.detail.roleHint")} bodyClassName="p-3">
            <RolePicker value={draft.role} onChange={(r) => set("role", r)} disabled={isSelf} />
            {isSelf && <p className="mt-2 text-[11px] text-muted-foreground">{t("settings.staff.detail.selfRoleLocked")}</p>}
          </Panel>

          <Panel
            title={t("settings.staff.detail.departmentsTitle")}
            description={
              draft.role === "agent" ? t("settings.staff.detail.departmentsHint") : t("settings.staff.detail.supervisorDeptHint")
            }
            actions={
              <span className="text-[11px] text-muted-foreground">
                {t("settings.staff.detail.selectedCount", { n: draft.departmentIds.length })}
              </span>
            }
            bodyClassName="p-3"
          >
            <DepartmentChecklist
              departments={departments}
              selected={draft.departmentIds}
              onChange={(ids) => set("departmentIds", ids)}
              memberCount={memberCount}
            />
          </Panel>
        </div>

        <div className="space-y-3">
          <Panel title={t("settings.staff.detail.workloadTitle")} description={t("settings.staff.detail.workloadHint")} bodyClassName="divide-y">
            <dl className="grid grid-cols-3 [&>*:not(:last-child)]:border-e">
              {[
                { k: t("settings.staff.detail.openChats"), v: `${staff.activeChats} / ${staff.maxChats}` },
                { k: t("settings.staff.detail.onHold"), v: staff.onHold },
                { k: t("settings.staff.detail.closedToday"), v: staff.closedToday },
              ].map((x) => (
                <div key={x.k} className="px-3 py-2.5">
                  <dt className="text-[11px] text-muted-foreground">{x.k}</dt>
                  <dd className="tabular mt-0.5 text-[15px] font-semibold" dir="ltr">
                    {x.v}
                  </dd>
                </div>
              ))}
            </dl>
            <SettingRow title={t("settings.staff.detail.maxChats")} description={t("settings.staff.detail.maxChatsHint")}>
              <Stepper value={draft.maxChats} min={1} max={20} onChange={(v) => set("maxChats", v)} label={t("settings.staff.detail.maxChats")} />
            </SettingRow>
            <SettingRow title={t("settings.staff.detail.currentStatus")} description={t("settings.staff.detail.currentStatusHint")}>
              <div className="flex items-center gap-1.5">
                <StaffStatusDot status={draft.status} />
                <SimpleSelect
                  value={draft.status}
                  onChange={(v) => set("status", v as StaffStatus)}
                  options={STAFF_STATUSES.map((s) => ({ value: s, label: t(`common.staffStatus.${s}`) }))}
                  className="h-7 min-w-32"
                  aria-label={t("settings.staff.detail.currentStatus")}
                />
              </div>
            </SettingRow>
          </Panel>

          <AccountPanel staff={staff} isSelf={isSelf} onChanged={onSaved} />
        </div>
      </div>

      <UnsavedBar dirty={dirty} saving={saving} onDiscard={reset} onSave={save} disabled={!nameOk || !emailOk} />
    </div>
  );
}
