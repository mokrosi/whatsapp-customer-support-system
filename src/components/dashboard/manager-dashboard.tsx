"use client";

import { ShieldAlert } from "lucide-react";
import useSWR from "swr";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, PageHeader, Panel } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import type { DashboardDTO } from "@/types/api";
import { InlineStat, StatCard } from "./stat-card";
import { StaffWorkloadTable } from "./staff-workload-table";

function QueueList({ rows }: { rows: DashboardDTO["queueByDepartment"] }) {
  const { t, fmt } = useI18n();
  const max = Math.max(1, ...rows.map((r) => r.queued + r.open));
  return (
    <ul className="divide-y">
      {rows.map((d) => (
        <li key={d.departmentId} className="space-y-1.5 px-3 py-2">
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="truncate">{fmt.department({ slug: d.slug, name: d.name })}</span>
            <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
              <span>
                <span className={d.queued > 0 ? "tabular font-semibold text-queued-fg" : "tabular"}>{d.queued}</span>{" "}
                {t("dashboard.queues.queued")}
              </span>
              <span>
                <span className={d.open > 0 ? "tabular font-semibold text-open-fg" : "tabular"}>{d.open}</span>{" "}
                {t("dashboard.queues.open")}
              </span>
            </span>
          </div>
          <div className="flex h-1 overflow-hidden rounded-full bg-muted">
            <span className="h-full bg-queued" style={{ width: `${(d.queued / max) * 100}%` }} />
            <span className="h-full bg-open" style={{ width: `${(d.open / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Page 3 — live numbers for supervisors and admins. */
export function ManagerDashboard() {
  const { isManager } = useSession();
  const { t, fmt } = useI18n();
  const { data, mutate } = useSWR<DashboardDTO>(isManager ? "/api/dashboard" : null, fetcher, {
    refreshInterval: 30_000,
  });
  useSocketEvent("staff:update", () => void mutate());
  useSocketEvent("ticket:update", () => void mutate());

  if (!isManager) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState icon={ShieldAlert} title={t("dashboard.title")} hint={t("common.errors.managersOnly")} />
      </div>
    );
  }

  const pct = data?.aiSolvedPctToday ?? null;

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        title={t("dashboard.title")}
        description={t("dashboard.description")}
        actions={<span className="text-xs text-muted-foreground">{fmt.date(new Date().toISOString())}</span>}
      />
      {!data ? (
        <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="space-y-3 p-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t("dashboard.kpi.conversations")}
              value={fmt.number(data.conversationsToday)}
              hint={t("dashboard.kpi.conversationsHint")}
            />
            <StatCard
              label={t("dashboard.kpi.aiSolved")}
              value={pct === null ? "—" : `${pct}%`}
              hint={t("dashboard.kpi.aiSolvedHint", { ai: data.aiSolvedToday, closed: data.closedToday })}
              footer={
                <div className="h-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-ai transition-[width]" style={{ width: `${pct ?? 0}%` }} />
                </div>
              }
            />
            <StatCard
              alert={data.waitingInQueue > 0 ? "queued" : undefined}
              label={t("dashboard.kpi.queue")}
              value={fmt.number(data.waitingInQueue)}
              hint={data.waitingInQueue ? t("dashboard.kpi.queueBusy") : t("dashboard.kpi.queueEmpty")}
            />
            <StatCard
              label={t("dashboard.kpi.avgWait")}
              value={data.avgWaitSeconds === null ? "—" : fmt.duration(data.avgWaitSeconds)}
              hint={t("dashboard.kpi.avgWaitHint")}
            />
          </div>

          <div className="grid divide-y rounded-lg border bg-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <InlineStat tone="ai" label={t("dashboard.strip.liveAi")} value={data.botActive} />
            <InlineStat tone="open" label={t("dashboard.strip.open")} value={data.openNow} />
            <InlineStat tone="hold" label={t("dashboard.strip.onHold")} value={data.onHold} />
            <InlineStat tone="closed" label={t("dashboard.strip.closed")} value={data.closedToday} />
          </div>

          <div className="grid gap-3 2xl:grid-cols-[minmax(0,1fr)_320px]">
            <Panel
              title={t("dashboard.team.title")}
              description={t("dashboard.team.subtitle", { n: data.staff.length })}
              bodyClassName="overflow-x-auto"
            >
              <StaffWorkloadTable staff={data.staff} onChanged={() => void mutate()} />
            </Panel>
            <Panel title={t("dashboard.queues.title")} className="self-start">
              <QueueList rows={data.queueByDepartment} />
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
