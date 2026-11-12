"use client";

import { MessageSquareOff, Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { ChoiceCard } from "./choice-card";

/** Close a ticket, optionally sending the closing message with the 1–5 rating request. */
export function CloseDialog({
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
  const [sendRating, setSendRating] = useState(true);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api.post(`/api/tickets/${ticketId}/close`, { sendClosingMessage: sendRating });
      toast.success(t("inbox.closeDialog.done", { id: ticketId }));
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-4 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("inbox.closeDialog.title", { id: ticketId })}</DialogTitle>
          <DialogDescription>{t("inbox.closeDialog.description")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2" role="radiogroup">
          <ChoiceCard
            selected={sendRating}
            onSelect={() => setSendRating(true)}
            icon={Star}
            title={t("inbox.closeDialog.sendRating")}
          />
          <ChoiceCard
            selected={!sendRating}
            onSelect={() => setSendRating(false)}
            icon={MessageSquareOff}
            title={t("inbox.closeDialog.noMessage")}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.actions.cancel")}
          </Button>
          <Button onClick={submit} disabled={busy}>
            {t("inbox.closeDialog.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
