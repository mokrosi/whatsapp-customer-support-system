"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StaffStatusDot } from "@/components/shared/status-badge";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Transfer to a department (auto-distributed) or a named colleague.
 * `mode="reassign"` is the supervisor force-reassign variant.
 */
export function TransferDialog({
  ticketId,
  currentAssigneeId,
  open,
  onOpenChange,
  onDone,
  mode = "transfer",
}: {
  ticketId: number;
  currentAssigneeId?: number | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone: () => void;
  mode?: "transfer" | "reassign";
}) {
  const { data: departments } = useDepartments();
  const { data: staff } = useStaff();
  const [target, setTarget] = useState<"department" | "person">("department");
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const people = (staff ?? []).filter((s) => s.role !== "admin" && s.isActive && s.id !== currentAssigneeId);
  const ready = note.trim().length >= 3 && (target === "department" ? departmentId : userId);

  async function submit() {
    setBusy(true);
    try {
      await api.post(`/api/tickets/${ticketId}/${mode}`, {
        departmentId: target === "department" ? Number(departmentId) : null,
        toUserId: target === "person" ? Number(userId) : null,
        note,
      });
      toast.success(mode === "reassign" ? "Ticket reassigned" : "Ticket transferred");
      onOpenChange(false);
      setNote("");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "reassign" ? "Force reassign" : "Transfer"} ticket #{ticketId}
          </DialogTitle>
          <DialogDescription>
            A department transfer goes to its least-busy available agent (or the queue).
          </DialogDescription>
        </DialogHeader>

        <div className="inline-flex w-fit rounded-sm border p-0.5">
          {(["department", "person"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTarget(t)}
              className={cn(
                "rounded-[2px] px-3 py-1 text-xs font-medium",
                target === t ? "bg-foreground text-background" : "text-muted-foreground",
              )}
            >
              {t === "department" ? "To department" : "To colleague"}
            </button>
          ))}
        </div>

        {target === "department" ? (
          <div className="space-y-1.5">
            <Label>Department</Label>
            <SimpleSelect
              value={departmentId}
              onChange={setDepartmentId}
              options={(departments ?? []).map((d) => ({ value: String(d.id), label: d.name }))}
              placeholder="Choose department"
              className="w-full"
              size="default"
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label>Colleague</Label>
            <ul className="max-h-56 divide-y overflow-y-auto rounded-sm border">
              {people.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => setUserId(String(p.id))}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-2 text-left text-xs",
                      userId === String(p.id) ? "bg-foreground text-background" : "hover:bg-muted",
                    )}
                  >
                    <StaffStatusDot status={p.status} inverted={userId === String(p.id)} />
                    <span className="flex-1 font-medium">{p.name}</span>
                    <span className="tabular font-mono text-[11px] opacity-70">
                      {p.activeChats}/{p.maxChats}
                    </span>
                    <span className="w-28 truncate text-right text-[11px] opacity-70">
                      {(departments ?? [])
                        .filter((d) => p.departmentIds.includes(d.id))
                        .map((d) => d.name.split(" ")[0])
                        .join(", ") || "All"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="transfer-note">Handoff note (internal, required)</Label>
          <Textarea
            id="transfer-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Customer wants a refund for the duplicate charge — payment ref in the chat."
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || !ready}>
            {mode === "reassign" ? "Reassign" : "Transfer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
