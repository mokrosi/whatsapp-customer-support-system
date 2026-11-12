"use client";

import { useState } from "react";
import { toast } from "sonner";
import { StatusDot } from "@/components/shared/status-badge";
import { Panel } from "@/components/shared/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import type { StaffDTO } from "@/types/api";
import { ResetPasswordDialog } from "./reset-password-dialog";

/** Password reset + suspend / reactivate. */
export function AccountPanel({ staff, isSelf, onChanged }: { staff: StaffDTO; isSelf: boolean; onChanged: () => void }) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function setActive(isActive: boolean) {
    setBusy(true);
    try {
      await api.patch(`/api/staff/${staff.id}`, { isActive });
      toast.success(
        isActive
          ? t("settings.staff.detail.reactivatedToast", { name: staff.name })
          : t("settings.staff.detail.suspendedToast", { name: staff.name }),
      );
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <>
      <Panel title={t("settings.staff.detail.securityTitle")} description={t("settings.staff.detail.securityHint")} bodyClassName="p-3">
        <ResetPasswordDialog staffId={staff.id} name={staff.name} />
        <p className="mt-2 text-[11px] text-muted-foreground">{t("settings.staff.detail.resetNote")}</p>
      </Panel>

      <Panel
        title={t("settings.staff.detail.accountTitle")}
        className={staff.isActive ? undefined : "border-danger/40"}
        bodyClassName="flex flex-wrap items-center justify-between gap-3 p-3"
      >
        <span className="flex items-center gap-2 text-[13px]">
          <StatusDot className={staff.isActive ? "bg-open" : "bg-danger"} />
          <span className={staff.isActive ? "" : "font-medium text-danger-fg"}>
            {staff.isActive ? t("settings.staff.detail.activeHint") : t("settings.staff.detail.suspendedHint")}
          </span>
        </span>
        {staff.isActive ? (
          <div className="flex flex-col items-end gap-1">
            <Button
              variant="outline"
              size="sm"
              className="border-danger/40 text-danger-fg hover:bg-danger/10"
              disabled={isSelf || busy}
              onClick={() => setConfirming(true)}
            >
              {t("settings.staff.detail.suspend")}
            </Button>
            {isSelf && <span className="text-[11px] text-muted-foreground">{t("settings.staff.detail.selfSuspendLocked")}</span>}
          </div>
        ) : (
          <Button size="sm" disabled={busy} onClick={() => setActive(true)}>
            {t("settings.staff.detail.reactivate")}
          </Button>
        )}
      </Panel>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("settings.staff.detail.suspendTitle", { name: staff.name })}</AlertDialogTitle>
            <AlertDialogDescription>{t("settings.staff.detail.suspendBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.actions.cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-danger text-white hover:bg-danger/90" disabled={busy} onClick={() => setActive(false)}>
              {t("settings.staff.detail.suspendConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
