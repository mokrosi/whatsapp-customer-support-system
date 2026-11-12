"use client";

import { Building2, Search, Users } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, Panel } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDepartments, useStaff } from "@/hooks/use-directory";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { DepartmentDTO } from "@/types/api";
import { DeleteDepartmentButton } from "./delete-department-dialog";
import { AddDepartmentDialog } from "./add-department-dialog";
import { AddStaffDialog } from "./add-staff-dialog";
import { StaffRow, StaffTableHeader } from "./staff-row";
import { useAppSettings } from "./use-app-settings";

type View = "team" | "departments";
const VIEWS: { key: View; icon: typeof Users }[] = [
  { key: "team", icon: Users },
  { key: "departments", icon: Building2 },
];

/** Team & departments: two sub-pages switched by a segmented control (?view=). */
export function StaffSection() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const view: View = params.get("view") === "departments" ? "departments" : "team";

  function setView(v: View) {
    const q = new URLSearchParams(params);
    q.set("tab", "staff");
    q.set("view", v);
    router.replace(`${pathname}?${q}`, { scroll: false });
  }

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label={t("settings.staff.viewsLabel")} className="inline-flex gap-0.5 rounded-md border bg-card p-0.5">
        {VIEWS.map(({ key, icon: Icon }) => {
          const on = view === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setView(key)}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-[5px] px-3 text-xs font-medium transition-colors",
                on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" />
              {t(`settings.staff.views.${key}`)}
            </button>
          );
        })}
      </div>

      {view === "team" ? <TeamView /> : <DepartmentsView />}
    </div>
  );
}

function TeamView() {
  const { t } = useI18n();
  const { data: staff } = useStaff();
  const { data: departments } = useDepartments();
  const { data: settings } = useAppSettings();
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  // Active people first, then suspended; each group by name.
  const rows = (staff ?? [])
    .filter((s) => !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q))
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name));

  return (
    <Panel
      title={t("settings.staff.teamTitle")}
      description={t("settings.staff.teamHint", { n: staff?.length ?? 0 })}
      actions={
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("settings.staff.list.search")}
              className="h-7 w-52 ps-7 text-xs"
            />
          </div>
          {departments && <AddStaffDialog departments={departments} defaultMaxChats={settings?.routing.defaultMaxChats ?? 4} />}
        </div>
      }
    >
      {!staff || !departments ? (
        <EmptyState icon={Users} title={t("settings.staff.loading")} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Search} title={t("common.state.noResults")} />
      ) : (
        <div className="divide-y">
          <StaffTableHeader />
          {rows.map((s) => (
            <StaffRow key={s.id} staff={s} departments={departments} />
          ))}
        </div>
      )}
    </Panel>
  );
}

function DepartmentsView() {
  const { t } = useI18n();
  const { data: departments, mutate } = useDepartments();
  const { data: staff } = useStaff();
  const memberCount = (id: number) => staff?.filter((s) => s.departmentIds.includes(id)).length ?? 0;

  return (
    <Panel
      title={t("settings.staff.deptTitle")}
      description={t("settings.staff.deptHint")}
      actions={<AddDepartmentDialog onCreated={() => void mutate()} />}
    >
      <div className="hidden grid-cols-[minmax(0,200px)_minmax(0,180px)_minmax(0,1fr)_96px_minmax(140px,auto)] gap-2 border-b bg-muted/40 px-3 py-1.5 text-[11px] font-medium text-muted-foreground md:grid">
        <span>{t("settings.staff.colDeptName")}</span>
        <span>{t("settings.staff.colDeptNameAr")}</span>
        <span>{t("settings.staff.colDeptDescription")}</span>
        <span>{t("settings.staff.colDeptMembers")}</span>
        <span />
      </div>
      <div className="divide-y">
        {departments?.map((d) => (
          <DepartmentRow
            key={`${d.id}-${d.name}-${d.nameAr ?? ""}-${d.description}`}
            department={d}
            departments={departments}
            members={memberCount(d.id)}
            onSaved={() => void mutate()}
          />
        ))}
      </div>
    </Panel>
  );
}

function DepartmentRow({
  department,
  departments,
  members,
  onSaved,
}: {
  department: DepartmentDTO;
  departments: DepartmentDTO[];
  members: number;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(department.name);
  const [nameAr, setNameAr] = useState(department.nameAr ?? "");
  const [description, setDescription] = useState(department.description);
  const dirty = name !== department.name || nameAr !== (department.nameAr ?? "") || description !== department.description;
  const valid = name.trim().length >= 2;

  async function save() {
    try {
      await api.patch(`/api/departments/${department.id}`, {
        name: name.trim(),
        nameAr: nameAr.trim() || null,
        description: description.trim(),
      });
      toast.success(t("settings.staff.deptSaved"));
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div
      className={cn(
        "grid items-center gap-2 px-3 py-2 md:grid-cols-[minmax(0,200px)_minmax(0,180px)_minmax(0,1fr)_96px_minmax(140px,auto)]",
        dirty && "bg-accent/40",
      )}
    >
      <Input
        value={name}
        dir="auto"
        onChange={(e) => setName(e.target.value)}
        aria-label={t("settings.staff.deptName")}
        aria-invalid={!valid}
        className="h-8 text-[13px] font-medium"
      />
      <Input
        value={nameAr}
        dir="rtl"
        onChange={(e) => setNameAr(e.target.value)}
        aria-label={t("settings.staff.deptNameAr")}
        placeholder={t("settings.staff.deptNameAr")}
        maxLength={60}
        className="h-8 text-[13px]"
      />
      <Input
        value={description}
        dir="auto"
        onChange={(e) => setDescription(e.target.value)}
        aria-label={t("settings.staff.deptDescription")}
        placeholder={t("settings.staff.deptDescription")}
        className="h-8 text-xs"
      />
      <span className={cn("tabular text-xs", members ? "text-foreground" : "text-muted-foreground")}>
        {members === 0
          ? t("settings.staff.noMembers")
          : members === 1
            ? t("settings.staff.member")
            : t("settings.staff.members", { n: members })}
      </span>
      <div className="flex items-center justify-end gap-2">
        {department.isFallback && !dirty && (
          <span className="text-[11px] text-muted-foreground">{t("settings.staff.fallback")}</span>
        )}
        {!dirty && (
          <DeleteDepartmentButton department={department} departments={departments} members={members} onDeleted={onSaved} />
        )}
        {dirty && (
          <>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => {
                setName(department.name);
                setNameAr(department.nameAr ?? "");
                setDescription(department.description);
              }}
            >
              {t("settings.unsaved.discard")}
            </Button>
            <Button size="xs" onClick={save} disabled={!valid}>
              {t("settings.unsaved.save")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
