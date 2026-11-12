"use client";

import { Building2, UserRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/field-label";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StaffStatusDot } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

function LoadBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const tone = value >= max ? "bg-danger" : value >= max - 1 ? "bg-queued" : "bg-open";
  return (
    <span className="flex items-center gap-1.5" dir="ltr">
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-muted">
        <span className={cn("block h-full rounded-full", tone)} style={{ width: `${pct}%` }} />
      </span>
      <span className="tabular w-7 text-[11px] text-muted-foreground">
        {value}/{max}
      </span>
    </span>
  );
}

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
  const { t, fmt } = useI18n();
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
      toast.success(mode === "reassign" ? t("inbox.transferDialog.reassigned") : t("inbox.transferDialog.transferred"));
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
      <DialogContent className="gap-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "reassign"
              ? t("inbox.transferDialog.reassignTitle", { id: ticketId })
              : t("inbox.transferDialog.transferTitle", { id: ticketId })}
          </DialogTitle>
          <DialogDescription>{t("inbox.transferDialog.description")}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="radiogroup">
          {(
            [
              ["department", Building2, t("inbox.transferDialog.toDepartment")],
              ["person", UserRound, t("inbox.transferDialog.toColleague")],
            ] as const
          ).map(([k, Icon, label]) => (
            <button
              key={k}
              role="radio"
              aria-checked={target === k}
              onClick={() => setTarget(k)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-colors",
                target === k ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>

        {target === "department" ? (
          <div className="space-y-1.5">
            <Label>{t("inbox.transferDialog.department")}</Label>
            <SimpleSelect
              value={departmentId}
              onChange={setDepartmentId}
              options={(departments ?? []).map((d) => ({ value: String(d.id), label: fmt.department(d) }))}
              placeholder={t("inbox.transferDialog.chooseDepartment")}
              className="w-full"
              size="default"
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label>{t("inbox.transferDialog.colleague")}</Label>
            <ul className="max-h-60 space-y-1 overflow-y-auto rounded-xl border p-1" role="radiogroup">
              {people.map((p) => {
                const selected = userId === String(p.id);
                const depts =
                  (departments ?? [])
                    .filter((d) => p.departmentIds.includes(d.id))
                    .map((d) => fmt.department(d))
                    .join(", ") || t("inbox.transferDialog.allDepartments");
                return (
                  <li key={p.id}>
                    <button
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setUserId(String(p.id))}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start transition-colors",
                        selected ? "bg-accent ring-1 ring-primary" : "hover:bg-muted",
                      )}
                    >
                      <span className="relative">
                        <Avatar name={p.name} className="size-8" />
                        <StaffStatusDot status={p.status} className="absolute -bottom-0.5 -end-0.5 ring-2 ring-card" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{p.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {t(`common.staffStatus.${p.status}`)} · {depts}
                        </span>
                      </span>
                      <LoadBar value={p.activeChats} max={p.maxChats} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="transfer-note">{t("inbox.transferDialog.note")}</Label>
          <Textarea
            id="transfer-note"
            dir="auto"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder={t("inbox.transferDialog.notePlaceholder")}
          />
          <p className="text-[11px] text-muted-foreground">{t("inbox.transferDialog.noteHint")}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.actions.cancel")}
          </Button>
          <Button onClick={submit} disabled={busy || !ready}>
            {mode === "reassign" ? t("inbox.transferDialog.reassign") : t("inbox.transferDialog.transfer")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
