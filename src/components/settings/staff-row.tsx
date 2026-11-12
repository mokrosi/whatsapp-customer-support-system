"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/shared/field-label";
import { StaffStatusLabel } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { DepartmentDTO, StaffDTO } from "@/types/api";

/** Grid template shared by the header and every row. */
const STAFF_GRID =
  "grid items-center gap-x-3 gap-y-1 md:grid-cols-[minmax(220px,1.6fr)_96px_minmax(140px,1.4fr)_112px_88px_88px_72px]";

export function StaffTableHeader() {
  const { t } = useI18n();
  return (
    <div className={cn(STAFF_GRID, "hidden border-b bg-muted/40 px-3 py-1.5 text-[11px] font-medium text-muted-foreground md:grid")}>
      <span>{t("settings.staff.colPerson")}</span>
      <span>{t("settings.staff.role")}</span>
      <span>{t("settings.staff.list.colDepartments")}</span>
      <span>{t("settings.staff.list.colStatus")}</span>
      <span>{t("settings.staff.list.colLoad")}</span>
      <span>{t("settings.staff.list.colAccount")}</span>
      <span />
    </div>
  );
}

/** Read-only staff row; the whole row (or Edit) opens the staff page. */
export function StaffRow({ staff, departments }: { staff: StaffDTO; departments: DepartmentDTO[] }) {
  const { t, fmt } = useI18n();
  const router = useRouter();
  const href = `/settings/team/${staff.id}`;
  const names = departments.filter((d) => staff.departmentIds.includes(d.id)).map((d) => fmt.department(d));
  const atCapacity = staff.activeChats >= staff.maxChats;

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={() => router.push(href)}
      onKeyDown={(e) => {
        if (e.key === "Enter") router.push(href);
      }}
      className={cn(STAFF_GRID, "cursor-pointer px-3 py-2 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none")}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar name={staff.name} seed={staff.email} className={staff.isActive ? undefined : "opacity-50"} />
        <div className="min-w-0">
          <div className={cn("truncate text-[13px] font-medium", !staff.isActive && "text-muted-foreground")}>{staff.name}</div>
          <div className="truncate font-mono text-[11px] text-muted-foreground" dir="ltr">
            {staff.email}
          </div>
        </div>
      </div>

      <span className="text-xs">{t(`common.role.${staff.role}`)}</span>

      <span className="truncate text-xs text-muted-foreground" title={names.join(" · ")}>
        {names.length ? names.join(" · ") : staff.role === "agent" ? t("settings.staff.list.noDepartments") : t("settings.staff.list.allQueues")}
      </span>

      <span>{staff.isActive ? <StaffStatusLabel status={staff.status} /> : <span className="text-xs text-muted-foreground">—</span>}</span>

      <span className={cn("tabular text-xs", atCapacity && staff.isActive ? "font-medium text-danger-fg" : "text-muted-foreground")} dir="ltr">
        {staff.activeChats} / {staff.maxChats}
      </span>

      <span className={cn("text-xs", staff.isActive ? "text-muted-foreground" : "font-medium text-danger-fg")}>
        {staff.isActive ? t("settings.staff.list.activeAccount") : t("settings.staff.list.suspended")}
      </span>

      <div className="flex justify-end">
        <Button
          variant="outline"
          size="xs"
          className="gap-1"
          onClick={(e) => {
            e.stopPropagation();
            router.push(href);
          }}
        >
          <Pencil className="size-3" />
          {t("settings.staff.list.edit")}
        </Button>
      </div>
    </div>
  );
}
