"use client";

import { UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SimpleSelect } from "@/components/shared/simple-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import type { DepartmentDTO } from "@/types/api";
import { ROLES, type Role } from "@/types/domain";
import { Field, Stepper } from "./form-row";
import { DepartmentChip } from "./staff-card";

const EMPTY = { name: "", email: "", title: "", role: "agent" as Role, maxChats: 4, departmentIds: [] as number[], password: "" };

export function AddStaffDialog({ departments, defaultMaxChats }: { departments: DepartmentDTO[]; defaultMaxChats: number }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY, maxChats: defaultMaxChats });
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    setBusy(true);
    try {
      await api.post("/api/staff", { ...form, title: form.title || null });
      toast.success(t("settings.staff.dialog.added", { name: form.name }));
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
      <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
        <UserPlus className="size-4" /> {t("settings.staff.add")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("settings.staff.dialog.title")}</DialogTitle>
            <DialogDescription>{t("settings.staff.dialog.description")}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <Field label={t("settings.staff.dialog.fullName")} htmlFor="ns-name" className="col-span-2">
              <Input id="ns-name" value={form.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label={t("settings.staff.dialog.email")} htmlFor="ns-email">
              <Input id="ns-email" dir="ltr" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
            </Field>
            <Field label={t("settings.staff.dialog.password")} htmlFor="ns-pw" hint={t("settings.staff.dialog.passwordHint")}>
              <Input id="ns-pw" dir="ltr" type="password" value={form.password} onChange={(e) => set("password", e.target.value)} />
            </Field>
            <Field label={t("settings.staff.jobTitle")} htmlFor="ns-title">
              <Input id="ns-title" value={form.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field label={t("settings.staff.role")}>
              <SimpleSelect
                value={form.role}
                onChange={(v) => set("role", v as Role)}
                options={ROLES.map((r) => ({ value: r, label: t(`common.role.${r}`) }))}
                className="w-full"
                size="default"
              />
            </Field>
            <Field label={t("settings.staff.maxChats")}>
              <Stepper value={form.maxChats} min={1} max={20} onChange={(v) => set("maxChats", v)} label={t("settings.staff.maxChats")} />
            </Field>
            <Field label={t("settings.staff.departments")} className="col-span-2">
              <div className="flex flex-wrap gap-1.5">
                {departments.map((d, i) => {
                  const on = form.departmentIds.includes(d.id);
                  return (
                    <DepartmentChip
                      key={d.id}
                      department={d}
                      index={i}
                      on={on}
                      onToggle={() =>
                        set("departmentIds", on ? form.departmentIds.filter((x) => x !== d.id) : [...form.departmentIds, d.id])
                      }
                    />
                  );
                })}
              </div>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("common.actions.cancel")}
            </Button>
            <Button onClick={submit} disabled={busy || !form.name || !form.email || form.password.length < 8}>
              {t("settings.staff.add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
