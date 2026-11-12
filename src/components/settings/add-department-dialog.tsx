"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import type { DepartmentDTO } from "@/types/api";
import { Field } from "./form-row";

const EMPTY = { name: "", nameAr: "", description: "" };

/** "Add department" button + dialog. Calls `onCreated` so the list can refresh. */
export function AddDepartmentDialog({ onCreated }: { onCreated: (d: DepartmentDTO) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const name = form.name.trim();
  const nameError =
    name.length < 2
      ? t("settings.staff.deptDialog.nameTooShort")
      : name.length > 60
        ? t("settings.staff.deptDialog.nameTooLong")
        : null;
  const descriptionError = form.description.trim().length > 200 ? t("settings.staff.deptDialog.descriptionTooLong") : null;
  const valid = !nameError && !descriptionError;

  function reset(o: boolean) {
    setOpen(o);
    if (!o) {
      setForm(EMPTY);
      setTouched(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    try {
      const created = await api.post<DepartmentDTO>("/api/departments", {
        name,
        nameAr: form.nameAr.trim() || undefined,
        description: form.description.trim() || undefined,
      });
      toast.success(t("settings.staff.deptDialog.created", { name: created.name }));
      onCreated(created);
      reset(false);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
        <Plus className="size-3.5" /> {t("settings.staff.addDept")}
      </Button>
      <Dialog open={open} onOpenChange={reset}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={submit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{t("settings.staff.deptDialog.title")}</DialogTitle>
              <DialogDescription>{t("settings.staff.deptDialog.description")}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <Field label={t("settings.staff.deptDialog.name")} htmlFor="nd-name">
                <Input
                  id="nd-name"
                  dir="auto"
                  autoFocus
                  value={form.name}
                  maxLength={80}
                  placeholder={t("settings.staff.deptDialog.namePlaceholder")}
                  aria-invalid={touched && !!nameError}
                  onBlur={() => setTouched(true)}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
                {touched && nameError && <p className="mt-1 text-[11px] text-danger-fg">{nameError}</p>}
              </Field>
              <Field label={t("settings.staff.deptDialog.nameAr")} htmlFor="nd-name-ar" hint={t("settings.staff.deptDialog.nameArHint")}>
                <Input
                  id="nd-name-ar"
                  dir="rtl"
                  value={form.nameAr}
                  maxLength={60}
                  placeholder={t("settings.staff.deptDialog.nameArPlaceholder")}
                  onChange={(e) => setForm((f) => ({ ...f, nameAr: e.target.value }))}
                />
              </Field>
              <Field label={t("settings.staff.deptDialog.descriptionLabel")} htmlFor="nd-desc">
                <Textarea
                  id="nd-desc"
                  dir="auto"
                  rows={3}
                  value={form.description}
                  aria-invalid={!!descriptionError}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="min-h-16 resize-none text-[13px]"
                />
                <div className="mt-1 flex justify-between gap-2 text-[11px]">
                  {descriptionError ? (
                    <span className="text-danger-fg">{descriptionError}</span>
                  ) : (
                    <span className="text-muted-foreground">{t("settings.staff.deptDialog.descriptionHint")}</span>
                  )}
                  <span className="tabular text-muted-foreground">{form.description.trim().length}/200</span>
                </div>
              </Field>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => reset(false)}>
                {t("common.actions.cancel")}
              </Button>
              <Button type="submit" disabled={busy || (touched && !valid)}>
                {busy ? t("common.state.saving") : t("settings.staff.deptDialog.create")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
