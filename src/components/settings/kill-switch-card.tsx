"use client";

import { Bot, OctagonAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Emergency master switch. The switch shows "AI answering": turning it off
 * engages the kill switch (with confirmation) and hands every bot chat to humans.
 */
export function KillSwitchCard({ engaged, onChanged }: { engaged: boolean; onChanged: () => void }) {
  const { t } = useI18n();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function set(killSwitch: boolean) {
    setBusy(true);
    try {
      await api.post("/api/settings/kill-switch", { killSwitch });
      toast.success(killSwitch ? t("settings.ai.killSwitch.engaged") : t("settings.ai.killSwitch.released"));
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <section
      className={cn(
        "relative flex flex-wrap items-center gap-4 overflow-hidden rounded-xl p-5 ring-1 ring-inset",
        engaged ? "bg-danger/10 ring-danger/35" : "bg-open/10 ring-open/30",
      )}
    >
      {engaged && <span aria-hidden className="bg-hatch absolute inset-y-0 start-0 w-2" />}
      <span
        className={cn(
          "flex size-12 shrink-0 items-center justify-center rounded-full text-white",
          engaged ? "bg-danger" : "bg-open",
        )}
      >
        {engaged ? <OctagonAlert className="size-6" /> : <Bot className="size-6" />}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className={cn("text-base font-semibold", engaged ? "text-danger-fg" : "text-open-fg")}>
          {engaged ? t("settings.ai.killSwitch.offTitle") : t("settings.ai.killSwitch.onTitle")}
        </h2>
        <p className="text-[13px] text-muted-foreground">
          {engaged ? t("settings.ai.killSwitch.offBody") : t("settings.ai.killSwitch.onBody")}
        </p>
      </div>
      <label className="flex items-center gap-2.5 rounded-full bg-card px-3 py-2 text-[13px] font-medium shadow-xs ring-1 ring-border">
        {engaged ? t("settings.ai.killSwitch.release") : t("settings.ai.killSwitch.engage")}
        <Switch
          checked={!engaged}
          disabled={busy}
          onCheckedChange={(on) => (on ? void set(false) : setConfirm(true))}
          className="data-checked:bg-open"
        />
      </label>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("settings.ai.killSwitch.confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("settings.ai.killSwitch.confirmBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.actions.cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-danger text-white hover:bg-danger/90" onClick={() => set(true)} disabled={busy}>
              {t("settings.ai.killSwitch.confirmAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
