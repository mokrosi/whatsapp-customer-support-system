"use client";

import { Coffee, Shuffle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar } from "@/components/shared/field-label";
import { StaffStatusLabel } from "@/components/shared/status-badge";
import { useDepartments } from "@/hooks/use-directory";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { StaffDTO } from "@/types/api";
import { CapacityBar } from "./capacity-bar";
import { ReassignDialog } from "./reassign-dialog";

/** Live workload of every support staff member with supervisor controls. */
export function StaffWorkloadTable({ staff, onChanged }: { staff: StaffDTO[]; onChanged: () => void }) {
  const { t, fmt } = useI18n();
  const { data: departments } = useDepartments();
  const [reassigning, setReassigning] = useState<StaffDTO | null>(null);

  async function setAway(s: StaffDTO) {
    try {
      await api.patch(`/api/staff/${s.id}`, { status: "away" });
      toast.success(t("dashboard.team.setAwayDone", { name: s.name }));
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const head = "h-10 text-xs font-medium text-muted-foreground";

  return (
    <>
      <Table className="text-[13px]">
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            <TableHead className={cn(head, "ps-4")}>{t("dashboard.team.staff")}</TableHead>
            <TableHead className={head}>{t("dashboard.team.departments")}</TableHead>
            <TableHead className={head}>{t("dashboard.team.status")}</TableHead>
            <TableHead className={head}>{t("dashboard.team.activeChats")}</TableHead>
            <TableHead className={cn(head, "text-end")}>{t("dashboard.team.onHold")}</TableHead>
            <TableHead className={cn(head, "text-end")}>{t("dashboard.team.closedToday")}</TableHead>
            <TableHead className={cn(head, "pe-4 text-end")}>{t("dashboard.team.actions")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {staff.map((s) => {
            const atCapacity = s.activeChats >= s.maxChats;
            const awayWithChats = s.status !== "available" && s.activeChats + s.onHold > 0;
            const depts = (departments ?? []).filter((d) => s.departmentIds.includes(d.id));
            return (
              <TableRow
                key={s.id}
                className={cn(atCapacity && "bg-danger/6 hover:bg-danger/10", !atCapacity && awayWithChats && "bg-queued/8 hover:bg-queued/12")}
              >
                <TableCell className="py-2.5 ps-4">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={s.name} />
                    <div className="min-w-0 leading-tight">
                      <div className="truncate font-medium">{s.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{s.title ?? t(`common.role.${s.role}`)}</div>
                      {(atCapacity || awayWithChats) && (
                        <div className={cn("mt-0.5 text-[11px] font-medium", atCapacity ? "text-danger-fg" : "text-queued-fg")}>
                          {atCapacity ? t("dashboard.team.atCapacity") : t("dashboard.team.awayWithChats")}
                        </div>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex max-w-56 flex-wrap gap-1">
                    {depts.length ? (
                      depts.map((d) => (
                        <span key={d.id} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          {fmt.department(d)}
                        </span>
                      ))
                    ) : (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
                        {t("dashboard.team.allQueues")}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <StaffStatusLabel status={s.status} />
                </TableCell>
                <TableCell>
                  <CapacityBar used={s.activeChats} max={s.maxChats} />
                </TableCell>
                <TableCell className={cn("tabular text-end", s.onHold > 0 && "font-medium text-hold-fg")}>{s.onHold}</TableCell>
                <TableCell className="tabular text-end">{s.closedToday}</TableCell>
                <TableCell className="pe-4">
                  <div className="flex justify-end gap-1.5">
                    {s.status === "available" && s.role === "agent" && (
                      <Button size="xs" variant="ghost" className="gap-1" onClick={() => setAway(s)}>
                        <Coffee className="size-3.5" />
                        {t("dashboard.team.setAway")}
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant={atCapacity || awayWithChats ? "default" : "outline"}
                      className="gap-1"
                      disabled={s.activeChats + s.onHold === 0}
                      onClick={() => setReassigning(s)}
                    >
                      <Shuffle className="size-3.5" />
                      {t("dashboard.team.reassign")}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <ReassignDialog staff={reassigning} onOpenChange={(o) => !o && setReassigning(null)} />
    </>
  );
}
