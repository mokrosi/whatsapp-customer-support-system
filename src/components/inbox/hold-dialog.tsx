"use client";

import { Lock, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { ChoiceCard } from "./choice-card";

export function HoldDialog({
  ticketId,
  open,
  onOpenChange,
  onDone,
}: {
  ticketId: number;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const [keepAssigned, setKeepAssigned] = useState(true);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api.post(`/api/tickets/${ticketId}/hold`, { reason, keepAssigned });
      toast.success(t("inbox.holdDialog.done"));
      onOpenChange(false);
      setReason("");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("inbox.holdDialog.title", { id: ticketId })}</DialogTitle>
          <DialogDescription>{t("inbox.holdDialog.description")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="hold-reason">{t("inbox.holdDialog.reason")}</Label>
          <Textarea
            id="hold-reason"
            dir="auto"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("inbox.holdDialog.reasonPlaceholder")}
            rows={3}
          />
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">{t("inbox.holdDialog.whileOnHold")}</legend>
          <ChoiceCard
            selected={keepAssigned}
            onSelect={() => setKeepAssigned(true)}
            icon={Lock}
            title={t("inbox.holdDialog.keepTitle")}
            hint={t("inbox.holdDialog.keepHint")}
          />
          <ChoiceCard
            selected={!keepAssigned}
            onSelect={() => setKeepAssigned(false)}
            icon={Users}
            title={t("inbox.holdDialog.releaseTitle")}
            hint={t("inbox.holdDialog.releaseHint")}
          />
        </fieldset>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.actions.cancel")}
          </Button>
          <Button onClick={submit} disabled={busy || !reason.trim()}>
            {t("inbox.holdDialog.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
