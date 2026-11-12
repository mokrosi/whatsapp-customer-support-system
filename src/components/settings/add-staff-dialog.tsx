"use client";

import { UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import type { DepartmentDTO } from "@/types/api";
import type { Role } from "@/types/domain";
import { Field, Stepper } from "./form-row";
import { DepartmentChecklist, PasswordField, RolePicker } from "./staff-detail/staff-fields";

const EMPTY = { name: "", email: "", title: "", role: "agent" as Role, maxChats: 4, departmentIds: [] as number[], password: "" };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** New staff member: same groups as the staff page (profile, role, departments, password). */
export function AddStaffDialog({ departments, defaultMaxChats }: { departments: DepartmentDTO[]; defaultMaxChats: number }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY, maxChats: defaultMaxChats });
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const valid = form.name.trim().length >= 2 && EMAIL.test(form.email.trim()) && form.password.length >= 8;

  async function submit() {
    setBusy(true);
    try {
      await api.post("/api/staff", { ...form, name: form.name.trim(), email: form.email.trim(), title: form.title.trim() || null });
      toast.success(t("settings.staff.dialog.added", { name: form.name.trim() }));
      setForm({ ...EMPTY, maxChats: defaultMaxChats });
      setOpen(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="sm" className="h-7 gap-1.5" onClick={() => setOpen(true)}>
        <UserPlus className="size-3.5" /> {t("settings.staff.add")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] gap-4 overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("settings.staff.dialog.title")}</DialogTitle>
            <DialogDescription>{t("settings.staff.dialog.description")}</DialogDescription>
          </DialogHeader>

          <section className="grid gap-3 sm:grid-cols-2">
            <Field label={t("settings.staff.dialog.fullName")} htmlFor="ns-name">
              <Input id="ns-name" dir="auto" className="h-8" value={form.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label={t("settings.staff.dialog.email")} htmlFor="ns-email" hint={t("settings.staff.detail.emailHint")}>
              <Input
                id="ns-email"
                dir="ltr"
                type="email"
                className="h-8 font-mono text-[13px]"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </Field>
            <Field label={t("settings.staff.detail.title")} htmlFor="ns-title">
              <Input
                id="ns-title"
                dir="auto"
                className="h-8"
                placeholder={t("settings.staff.detail.titlePlaceholder")}
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
              />
            </Field>
            <Field label={t("settings.staff.dialog.password")} htmlFor="ns-pw" hint={t("settings.staff.dialog.passwordHint")}>
              <PasswordField id="ns-pw" value={form.password} onChange={(v) => set("password", v)} invalid={form.password.length > 0 && form.password.length < 8} />
            </Field>
          </section>

          <section className="space-y-1.5">
            <div className="text-xs font-medium">{t("settings.staff.detail.roleTitle")}</div>
            <RolePicker value={form.role} onChange={(r) => set("role", r)} />
          </section>

          <section className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-xs font-medium">{t("settings.staff.detail.departmentsTitle")}</div>
              <span className="text-[11px] text-muted-foreground">
                {t("settings.staff.detail.selectedCount", { n: form.departmentIds.length })}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {form.role === "agent" ? t("settings.staff.detail.departmentsHint") : t("settings.staff.detail.supervisorDeptHint")}
            </p>
            <DepartmentChecklist departments={departments} selected={form.departmentIds} onChange={(ids) => set("departmentIds", ids)} />
          </section>

          <section className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
            <div>
              <div className="text-[13px] font-medium">{t("settings.staff.detail.maxChats")}</div>
              <div className="text-[11px] text-muted-foreground">{t("settings.staff.detail.maxChatsHint")}</div>
            </div>
            <Stepper value={form.maxChats} min={1} max={20} onChange={(v) => set("maxChats", v)} label={t("settings.staff.detail.maxChats")} />
          </section>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("common.actions.cancel")}
            </Button>
            <Button onClick={submit} disabled={busy || !valid}>
              {busy ? t("common.state.saving") : t("settings.staff.add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
