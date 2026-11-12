"use client";

import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { TransferDialog } from "@/components/inbox/transfer-dialog";
import { useSocketEvent } from "@/hooks/use-socket";
import { fetcher } from "@/lib/api";
import { formatPhone, timeAgo } from "@/lib/format";
import type { StaffDTO, TicketListItem } from "@/types/api";

/** Lists one staff member's open / on-hold tickets so a supervisor can move them. */
export function ReassignDialog({ staff, onOpenChange }: { staff: StaffDTO | null; onOpenChange: (o: boolean) => void }) {
  const key = staff ? `/api/tickets?assignedTo=${staff.id}&status=open,on_hold&limit=50` : null;
  const { data, mutate } = useSWR<{ rows: TicketListItem[]; total: number }>(key, fetcher);
  useSocketEvent("ticket:update", () => void mutate());
  const [moving, setMoving] = useState<number | null>(null);

  return (
    <>
      <Dialog open={staff !== null} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Reassign chats · {staff?.name}</DialogTitle>
            <DialogDescription>
              {staff ? `${staff.activeChats} open, ${staff.onHold} on hold. Move tickets to another department or colleague.` : ""}
            </DialogDescription>
          </DialogHeader>
          {!data ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : data.rows.length === 0 ? (
            <EmptyState title="No open tickets" hint="This staff member has nothing to hand over." />
          ) : (
            <ul className="max-h-80 divide-y overflow-y-auto rounded-sm border">
              {data.rows.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-3 py-2">
                  <span className="font-mono text-xs">#{t.id}</span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-xs font-medium">{t.customer.name ?? formatPhone(t.customer.phone)}</div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {t.department?.name ?? "—"} · last {timeAgo(t.lastMessageAt)}
                    </div>
                  </div>
                  <TicketStatusBadge status={t.status} />
                  <Button size="xs" variant="outline" onClick={() => setMoving(t.id)}>
                    Reassign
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
