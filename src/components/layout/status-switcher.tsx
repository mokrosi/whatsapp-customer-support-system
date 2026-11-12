"use client";

import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StaffStatusDot } from "@/components/shared/status-badge";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { STAFF_STATUSES, type StaffStatus } from "@/types/domain";

/** Live Available / Away / Offline switch for the signed-in staff member. */
export function StatusSwitcher() {
  const { user, refresh } = useSession();
  const { t } = useI18n();

  async function change(status: StaffStatus) {
    if (status === user.status) return;
    try {
      await api.post("/api/staff/me/status", { status });
      await refresh();
      toast.success(t("layout.header.statusChanged", { status: t(`common.staffStatus.${status}`) }));
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" className="h-8 gap-2 rounded-full ps-2.5 pe-2" aria-label={t("layout.header.myStatus")}>
            <StaffStatusDot status={user.status} />
            <span className="text-xs font-medium">{t(`common.staffStatus.${user.status}`)}</span>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-xs">{t("layout.header.myStatus")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={user.status} onValueChange={(v) => change(v as StaffStatus)}>
            {STAFF_STATUSES.map((s) => (
              <DropdownMenuRadioItem key={s} value={s} className="gap-2">
                <StaffStatusDot status={s} />
                {t(`common.staffStatus.${s}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
