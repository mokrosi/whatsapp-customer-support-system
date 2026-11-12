"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export function CloseDialog({
  ticketId,
  open,
  onOpenChange,
  onDone,
  windowClosed,
}: {
  ticketId: number;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone: () => void;
  windowClosed: boolean;
}) {
  const [sendRating, setSendRating] = useState(!windowClosed);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api.post(`/api/tickets/${ticketId}/close`, { sendClosingMessage: sendRating });
      toast.success(`Ticket #${ticketId} closed`);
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close ticket #{ticketId}</DialogTitle>
          <DialogDescription>
            If the customer writes again within the reopen window, this ticket reopens automatically.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2">
          <Checkbox
            id="send-rating"
            checked={sendRating}
            disabled={windowClosed}
            onCheckedChange={(v) => setSendRating(Boolean(v))}
          />
          <Label htmlFor="send-rating" className="flex flex-col items-start gap-0.5">
            <span>Send closing message with 1–5 rating request</span>
            {windowClosed && (
              <span className="text-[11px] font-normal text-muted-foreground">Not possible: 24h window closed.</span>
            )}
          </Label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy}>
            Close ticket
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
