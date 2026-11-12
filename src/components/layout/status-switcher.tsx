"use client";

import { toast } from "sonner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { StaffStatusDot } from "@/components/shared/status-badge";
import { useSession } from "@/hooks/use-session";
import { api } from "@/lib/api";
import { STAFF_STATUS_LABEL } from "@/lib/format";
import { STAFF_STATUSES, type StaffStatus } from "@/types/domain";

const SHORT: Record<StaffStatus, string> = { available: "Available", away: "Away", offline: "Offline" };

/** Live Available / Away / Offline toggle for the signed-in staff member. */
export function StatusSwitcher() {
  const { user, refresh } = useSession();

  async function change(status: StaffStatus) {
    if (status === user.status) return;
    try {
      await api.post("/api/staff/me/status", { status });
      await refresh();
      toast(`Status: ${STAFF_STATUS_LABEL[status]}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <ToggleGroup
      value={[user.status]}
      onValueChange={(v: string[]) => v[0] && change(v[0] as StaffStatus)}
      variant="outline"
      size="sm"
      aria-label="My availability"
    >
      {STAFF_STATUSES.map((s) => (
        <ToggleGroupItem
          key={s}
          value={s}
          className="gap-1.5 px-2 text-xs data-[pressed]:bg-foreground data-[pressed]:text-background"
          aria-label={STAFF_STATUS_LABEL[s]}
        >
          <StaffStatusDot status={s} inverted={user.status === s} />
          {SHORT[s]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
