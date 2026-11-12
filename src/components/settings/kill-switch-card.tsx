"use client";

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
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Emergency master switch: mutes the AI and routes everything to humans. */
export function KillSwitchCard({ engaged, onChanged }: { engaged: boolean; onChanged: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function set(killSwitch: boolean) {
    setBusy(true);
    try {
      await api.post("/api/settings/kill-switch", { killSwitch });
      toast.success(killSwitch ? "AI switched off — all chats go to humans" : "AI switched back on");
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
        "flex flex-wrap items-center gap-4 rounded-md border-2 p-4",
        engaged ? "border-foreground bg-foreground text-background" : "border-foreground bg-background",
      )}
    >
      <div className={cn("h-12 w-16 shrink-0 rounded-sm border-2", engaged ? "bg-hatch border-background" : "border-foreground")} />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-wider">Emergency AI kill switch</div>
        <p className={cn("text-[13px]", engaged ? "text-background/80" : "text-muted-foreground")}>
          {engaged
            ? "ENGAGED — the AI is muted. Every incoming WhatsApp message goes straight to the human queues."
            : "Normal — the AI answers new conversations. Engage if it misbehaves; live bot chats are handed to humans immediately."}
        </p>
      </div>
      {engaged ? (
        <Button variant="outline" className="border-background bg-background text-foreground" onClick={() => set(false)} disabled={busy}>
          Turn AI back on
        </Button>
      ) : (
        <Button onClick={() => setConfirm(true)} disabled={busy}>
          Engage kill switch
        </Button>
      )}

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch the AI off now?</AlertDialogTitle>
            <AlertDialogDescription>
              Every conversation the AI is handling is escalated to a human queue, and new messages skip the AI until you
              turn it back on.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => set(true)} disabled={busy}>
              Engage
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
