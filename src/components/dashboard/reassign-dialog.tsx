"use client";

import { Inbox, Shuffle } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar } from "@/components/shared/field-label";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { TransferDialog } from "@/components/inbox/transfer-dialog";
import { useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import { formatPhone } from "@/lib/format";
import type { StaffDTO, TicketListItem } from "@/types/api";

/** Lists one staff member's open / on-hold tickets so a supervisor can move them. */
export function ReassignDialog({ staff, onOpenChange }: { staff: StaffDTO | null; onOpenChange: (o: boolean) => void }) {
  const { t, fmt } = useI18n();
  const key = staff ? `/api/tickets?assignedTo=${staff.id}&status=open,on_hold&limit=50` : null;
  const { data, mutate } = useSWR<{ rows: TicketListItem[]; total: number }>(key, fetcher);
  useSocketEvent("ticket:update", () => void mutate());
  const [moving, setMoving] = useState<number | null>(null);

  return (
    <>
      <Dialog open={staff !== null} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {staff && <Avatar name={staff.name} className="size-7 text-[10px]" />}
              {t("dashboard.reassign.title", { name: staff?.name ?? "" })}
            </DialogTitle>
            <DialogDescription>
              {staff ? t("dashboard.reassign.summary", { open: staff.activeChats, hold: staff.onHold }) : ""}
            </DialogDescription>
          </DialogHeader>
          {!data ? (
            <div className="space-y-2">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : data.rows.length === 0 ? (
            <EmptyState icon={Inbox} title={t("dashboard.reassign.empty")} hint={t("dashboard.reassign.emptyHint")} />
          ) : (
            <ul className="max-h-80 space-y-1.5 overflow-y-auto">
              {data.rows.map((x) => (
                <li key={x.id} className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2">
                  <Avatar name={x.customer.name ?? x.customer.phone} seed={x.customer.phone} className="size-8 text-[10px]" />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-medium">
                        {x.customer.name ?? <span dir="ltr">{formatPhone(x.customer.phone)}</span>}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground" dir="ltr">
                        #{x.id}
                      </span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {x.department ? fmt.department(x.department) : "—"} · {t("dashboard.reassign.lastActivity", { t: fmt.ago(x.lastMessageAt) })}
                    </div>
                  </div>
                  <TicketStatusBadge status={x.status} />
                  <Button size="xs" variant="outline" className="gap-1" onClick={() => setMoving(x.id)}>
                    <Shuffle className="size-3" />
                    {t("dashboard.reassign.action")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
      {moving !== null && (
        <TransferDialog
          ticketId={moving}
          currentAssigneeId={staff?.id}
          mode="reassign"
          open
          onOpenChange={(o) => !o && setMoving(null)}
          onDone={() => {
            setMoving(null);
            void mutate();
          }}
        />
      )}
    </>
  );
}
