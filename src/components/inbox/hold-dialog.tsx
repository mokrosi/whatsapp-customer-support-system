"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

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
  const [reason, setReason] = useState("");
  const [keepAssigned, setKeepAssigned] = useState(true);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api.post(`/api/tickets/${ticketId}/hold`, { reason, keepAssigned });
      toast.success("Ticket put on hold");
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Put ticket #{ticketId} on hold</DialogTitle>
          <DialogDescription>Use when you are waiting on someone else, e.g. the warehouse.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="hold-reason">Reason</Label>
          <Textarea
            id="hold-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Waiting for warehouse to confirm stock"
            rows={3}
          />
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">While on hold</legend>
          {[
            { v: true, title: "Keep it assigned to me", hint: "Stays in your On Hold list; nobody else picks it up." },
            { v: false, title: "Release to department queue", hint: "Any colleague in the department can claim it." },
          ].map((o) => (
            <button
              type="button"
              key={String(o.v)}
              onClick={() => setKeepAssigned(o.v)}
              className={cn(
                "rounded-sm border px-3 py-2 text-left",
                keepAssigned === o.v ? "border-foreground ring-1 ring-foreground" : "hover:border-foreground/50",
              )}
            >
              <div className="text-xs font-semibold">{o.title}</div>
              <div className="text-[11px] text-muted-foreground">{o.hint}</div>
            </button>
          ))}
        </fieldset>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || !reason.trim()}>
            Put on hold
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
