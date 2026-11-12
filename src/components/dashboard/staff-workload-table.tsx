"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Monogram } from "@/components/shared/field-label";
import { StaffStatusLabel } from "@/components/shared/status-badge";
import { useDepartments } from "@/hooks/use-directory";
import { api } from "@/lib/api";
import { initials, ROLE_LABEL } from "@/lib/format";
import type { StaffDTO } from "@/types/api";
import { CapacityBar } from "./capacity-bar";
import { ReassignDialog } from "./reassign-dialog";

/** Live workload of every support staff member with supervisor controls. */
export function StaffWorkloadTable({ staff, onChanged }: { staff: StaffDTO[]; onChanged: () => void }) {
  const { data: departments } = useDepartments();
  const [reassigning, setReassigning] = useState<StaffDTO | null>(null);

  const deptNames = (s: StaffDTO) =>
    s.departmentIds.length
      ? (departments ?? []).filter((d) => s.departmentIds.includes(d.id)).map((d) => d.name).join(", ")
      : "All queues";

  async function setAway(s: StaffDTO) {
    try {
      await api.patch(`/api/staff/${s.id}`, { status: "away" });
      toast.success(`${s.name} set to Away`);
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <>
      <Table className="text-xs">
        <TableHeader>
          <TableRow className="bg-muted/60 hover:bg-muted/60">
            <TableHead className="h-8 pl-3 text-[10px] uppercase tracking-wider">Staff</TableHead>
            <TableHead className="h-8 text-[10px] uppercase tracking-wider">Department</TableHead>
            <TableHead className="h-8 text-[10px] uppercase tracking-wider">Status</TableHead>
            <TableHead className="h-8 text-[10px] uppercase tracking-wider">Active chats</TableHead>
            <TableHead className="h-8 text-right text-[10px] uppercase tracking-wider">On hold</TableHead>
            <TableHead className="h-8 text-right text-[10px] uppercase tracking-wider">Closed today</TableHead>
            <TableHead className="h-8 pr-3 text-right text-[10px] uppercase tracking-wider">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {staff.map((s) => {
            const overloaded = s.activeChats >= s.maxChats;
            const needsAttention = (s.status !== "available" && s.activeChats + s.onHold > 0) || overloaded;
            return (
              <TableRow key={s.id} className={needsAttention ? "bg-dashed-stripes" : undefined}>
                <TableCell className="py-2 pl-3">
                  <div className="flex items-center gap-2">
                    <Monogram text={initials(s.name)} />
                    <div className="leading-tight">
                      <div className="text-[13px] font-medium">{s.name}</div>
                      <div className="text-[11px] text-muted-foreground">{s.title ?? ROLE_LABEL[s.role]}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="max-w-48 truncate">{deptNames(s)}</TableCell>
                <TableCell>
                  <StaffStatusLabel status={s.status} />
                </TableCell>
                <TableCell>
                  <CapacityBar used={s.activeChats} max={s.maxChats} />
                </TableCell>
                <TableCell className="tabular text-right font-mono">{s.onHold}</TableCell>
                <TableCell className="tabular text-right font-mono">{s.closedToday}</TableCell>
                <TableCell className="pr-3 text-right">
                  <div className="flex justify-end gap-1.5">
                    {s.status === "available" && s.role === "agent" && (
                      <Button size="xs" variant="ghost" onClick={() => setAway(s)}>
                        Set away
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant={needsAttention ? "default" : "outline"}
                      disabled={s.activeChats + s.onHold === 0}
                      onClick={() => setReassigning(s)}
                    >
                      Reassign chats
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
