"use client";

import { Bot, Building2, UserRound } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/field-label";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StaffStatusDot } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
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
  const { data: settings } = useSWR<{ ai: { killSwitch: boolean } }>("/api/settings", fetcher);
  const aiOff = Boolean(settings?.ai.killSwitch);
  const [target, setTarget] = useState<"department" | "person" | "ai">("department");
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const people = (staff ?? []).filter((s) => s.role !== "admin" && s.isActive && s.id !== currentAssigneeId);
  // Handing back to the AI needs no note; the other targets need a handoff note.
  const ready =
    target === "ai" ? !aiOff : note.trim().length >= 3 && (target === "department" ? departmentId : userId);

  async function submit() {
    setBusy(true);
    try {
      if (target === "ai") {
        await api.post(`/api/tickets/${ticketId}/to-ai`, { note: note.trim() || undefined, notifyCustomer });
        toast.success(t("inbox.transferDialog.toAiDone"));
      } else {
        await api.post(`/api/tickets/${ticketId}/${mode}`, {
          departmentId: target === "department" ? Number(departmentId) : null,
          toUserId: target === "person" ? Number(userId) : null,
          note,
        });
        toast.success(mode === "reassign" ? t("inbox.transferDialog.reassigned") : t("inbox.transferDialog.transferred"));
      }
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
      <DialogContent className="gap-4 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "reassign"
              ? t("inbox.transferDialog.reassignTitle", { id: ticketId })
              : t("inbox.transferDialog.transferTitle", { id: ticketId })}
          </DialogTitle>
          <DialogDescription>{t("inbox.transferDialog.description")}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-1 rounded-md bg-muted p-0.5" role="radiogroup">
          {(
            [
              ["department", Building2, t("inbox.transferDialog.toDepartment")],
              ["person", UserRound, t("inbox.transferDialog.toColleague")],
              ["ai", Bot, t("inbox.transferDialog.toAi")],
            ] as const
          ).map(([k, Icon, label]) => (
            <button
              key={k}
              role="radio"
              aria-checked={target === k}
              onClick={() => setTarget(k)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded py-1 text-xs font-medium transition-colors",
                target === k ? "bg-card text-foreground" : "text-muted-foreground hover:text-foreground",
                k === "ai" && target === k && "text-ai-fg",
              )}
            >
              <Icon className="size-3.5" />
              {label}
            </button>
          ))}
        </div>

        {target === "ai" ? (
          <div className="space-y-2 rounded-lg border border-ai/25 bg-ai/5 px-3 py-2.5">
            <p className="text-[13px]">{aiOff ? t("inbox.transferDialog.toAiDisabled") : t("inbox.transferDialog.toAiHint")}</p>
            {!aiOff && (
              <label className="flex items-center gap-2 text-xs">
                <Checkbox checked={notifyCustomer} onCheckedChange={(v) => setNotifyCustomer(Boolean(v))} />
                {t("inbox.transferDialog.toAiNotify")}
              </label>
            )}
          </div>
        ) : target === "department" ? (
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
            <ul className="max-h-60 overflow-y-auto rounded-lg border p-1" role="radiogroup">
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
                        "flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-start transition-colors",
                        selected ? "bg-accent" : "hover:bg-muted",
                      )}
                    >
                      <span className="relative">
                        <Avatar name={p.name} />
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
          <Label htmlFor="transfer-note">
            {target === "ai" ? t("inbox.transferDialog.noteOptional") : t("inbox.transferDialog.note")}
          </Label>
          <Textarea
            id="transfer-note"
            dir="auto"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder={t("inbox.transferDialog.notePlaceholder")}
          />
          {target !== "ai" && <p className="text-[11px] text-muted-foreground">{t("inbox.transferDialog.noteHint")}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.actions.cancel")}
          </Button>
          <Button onClick={submit} disabled={busy || !ready}>
            {target === "ai"
              ? t("inbox.transferDialog.toAiSubmit")
              : mode === "reassign"
                ? t("inbox.transferDialog.reassign")
                : t("inbox.transferDialog.transfer")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
