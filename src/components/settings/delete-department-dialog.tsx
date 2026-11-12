"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SimpleSelect } from "@/components/shared/simple-select";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import type { DepartmentDTO } from "@/types/api";

/**
 * Delete a department. Its tickets (open and closed) are moved to another
 * department so no history is lost; staff simply lose the membership.
 * The fallback queue can't be deleted.
 */
export function DeleteDepartmentButton({
  department,
  departments,
  members,
  onDeleted,
}: {
  department: DepartmentDTO;
  departments: DepartmentDTO[];
  members: number;
  onDeleted: () => void;
}) {
  const { t, fmt } = useI18n();
  const [open, setOpen] = useState(false);
  const [moveTo, setMoveTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const others = departments.filter((d) => d.id !== department.id);
  const needsMove = department.ticketCount > 0;
  const name = fmt.department(department);

  async function remove() {
    setBusy(true);
    try {
      await api.del(`/api/departments/${department.id}${needsMove && moveTo ? `?moveTo=${moveTo}` : ""}`);
      toast.success(t("settings.staff.deptDeleted", { name }));
      setOpen(false);
      onDeleted();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (department.isFallback) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <span className="inline-flex">
              <Button variant="ghost" size="icon-sm" disabled aria-label={t("settings.staff.deptDelete")}>
                <Trash2 />
              </Button>
            </span>
          }
        />
        <TooltipContent>{t("settings.staff.deptFallbackNoDelete")}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("settings.staff.deptDelete")}
        className="hover:bg-danger/10 hover:text-danger-fg"
        onClick={() => {
          setMoveTo(others.find((d) => d.isFallback)?.id.toString() ?? others[0]?.id.toString() ?? null);
          setOpen(true);
        }}
      >
        <Trash2 />
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("settings.staff.deptDeleteTitle", { name })}</AlertDialogTitle>
            <AlertDialogDescription>{t("settings.staff.deptDeleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>

          <ul className="space-y-1 rounded-md border bg-muted/40 px-3 py-2 text-[13px]">
            <li className="flex justify-between gap-3">
              <span className="text-muted-foreground">{t("settings.staff.deptDeleteMembers")}</span>
              <span className="tabular">{members}</span>
            </li>
            <li className="flex justify-between gap-3">
              <span className="text-muted-foreground">{t("settings.staff.deptDeleteTickets")}</span>
              <span className="tabular">
                {department.ticketCount}
                {department.openTicketCount > 0 && (
                  <span className="text-queued-fg"> · {t("settings.staff.deptDeleteOpen", { n: department.openTicketCount })}</span>
                )}
              </span>
            </li>
          </ul>

          {needsMove && (
            <div className="space-y-1.5">
              <Label>{t("settings.staff.deptMoveTo")}</Label>
              <SimpleSelect
                value={moveTo}
                onChange={setMoveTo}
                options={others.map((d) => ({ value: String(d.id), label: fmt.department(d) }))}
                className="w-full"
                size="default"
              />
              <p className="text-[11px] text-muted-foreground">{t("settings.staff.deptMoveToHint")}</p>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.actions.cancel")}</AlertDialogCancel>
            <Button
              onClick={remove}
              disabled={busy || (needsMove && !moveTo)}
              className="bg-danger text-white hover:bg-danger/90"
            >
              {busy ? t("common.state.saving") : t("settings.staff.deptDeleteConfirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
