"use client";

import { KeyRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { Field } from "../form-row";
import { PasswordField } from "./staff-fields";

export function ResetPasswordDialog({ staffId, name }: { staffId: number; name: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const tooShort = password.length > 0 && password.length < 8;
  const mismatch = confirm.length > 0 && confirm !== password;
  const valid = password.length >= 8 && confirm === password;

  function close(o: boolean) {
    setOpen(o);
    if (!o) {
      setPassword("");
      setConfirm("");
    }
  }

  async function save() {
    setBusy(true);
    try {
      await api.patch(`/api/staff/${staffId}`, { password });
      toast.success(t("settings.staff.password.done", { name }));
      close(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
        <KeyRound className="size-3.5" />
        {t("settings.staff.detail.resetPassword")}
      </Button>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="gap-4 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("settings.staff.password.title", { name })}</DialogTitle>
            <DialogDescription>{t("settings.staff.password.description")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field
              label={t("settings.staff.password.newPassword")}
              htmlFor="rp-new"
              hint={tooShort ? <span className="text-danger-fg">{t("settings.staff.password.tooShort")}</span> : t("settings.staff.password.tooShort")}
            >
              <PasswordField
                id="rp-new"
                value={password}
                autoFocus
                invalid={tooShort}
                onChange={(v) => {
                  setPassword(v);
                  // A generated password fills the confirmation too.
                  if (v.length === 12 && confirm === "") setConfirm(v);
                }}
              />
            </Field>
            <Field
              label={t("settings.staff.password.confirm")}
              htmlFor="rp-confirm"
              hint={mismatch ? <span className="text-danger-fg">{t("settings.staff.password.mismatch")}</span> : undefined}
            >
              <PasswordField id="rp-confirm" value={confirm} onChange={setConfirm} invalid={mismatch} generate={false} />
            </Field>
            <p className="text-[11px] text-muted-foreground">{t("settings.staff.detail.resetNote")}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => close(false)}>
              {t("common.actions.cancel")}
            </Button>
            <Button onClick={save} disabled={!valid || busy}>
              {busy ? t("common.state.saving") : t("settings.staff.password.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
