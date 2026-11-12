"use client";

import { Bot, CheckCircle2, Clock, LayoutDashboard, MessagesSquare, PauseCircle, ShieldAlert, Timer, UserRound } from "lucide-react";
import useSWR from "swr";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, PageHeader, Panel } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import type { DashboardDTO } from "@/types/api";
import { MiniStat, StatCard } from "./stat-card";
import { StaffWorkloadTable } from "./staff-workload-table";

function QueueList({ rows }: { rows: DashboardDTO["queueByDepartment"] }) {
  const { t, fmt } = useI18n();
  const max = Math.max(1, ...rows.map((r) => r.queued + r.open));
  return (
    <ul className="divide-y">
      {rows.map((d) => {
        const total = d.queued + d.open;
        return (
          <li key={d.departmentId} className="space-y-2 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="truncate text-[13px] font-medium">{fmt.department({ slug: d.slug, name: d.name })}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-xs">
                <span
                  className={
                    d.queued > 0
                      ? "tabular rounded-full bg-queued/18 px-2 py-0.5 font-semibold text-queued-fg"
                      : "tabular rounded-full bg-muted px-2 py-0.5 text-muted-foreground"
                  }
                  title={t("dashboard.queues.queued")}
                >
                  {d.queued} {t("dashboard.queues.queued")}
                </span>
                <span className="tabular rounded-full bg-open/12 px-2 py-0.5 text-open-fg" title={t("dashboard.queues.open")}>
                  {d.open} {t("dashboard.queues.open")}
                </span>
              </span>
            </div>
            <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
              <span className="h-full bg-queued" style={{ width: `${(d.queued / max) * 100}%` }} />
              <span className="h-full bg-open" style={{ width: `${(d.open / max) * 100}%` }} />
              {total === 0 && <span className="h-full" />}
            </div>
          </li>
        );
      })}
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
        icon={LayoutDashboard}
        title={t("dashboard.title")}
        description={t("dashboard.description")}
        actions={
          <span className="rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground">
            {fmt.date(new Date().toISOString())}
          </span>
        }
      />
      {!data ? (
        <div className="grid gap-4 p-6 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={MessagesSquare}
              tone="primary"
              label={t("dashboard.kpi.conversations")}
              value={fmt.number(data.conversationsToday)}
              hint={t("dashboard.kpi.conversationsHint")}
            />
            <StatCard
              icon={Bot}
              tone="ai"
              label={t("dashboard.kpi.aiSolved")}
              value={pct === null ? "—" : `${pct}%`}
              hint={t("dashboard.kpi.aiSolvedHint", { ai: data.aiSolvedToday, closed: data.closedToday })}
              footer={
                <div className="h-1.5 overflow-hidden rounded-full bg-ai/12">
                  <div className="h-full rounded-full bg-ai transition-[width]" style={{ width: `${pct ?? 0}%` }} />
                </div>
              }
            />
            <StatCard
              icon={Clock}
              tone="queued"
              highlight={data.waitingInQueue > 0}
              label={t("dashboard.kpi.queue")}
              value={fmt.number(data.waitingInQueue)}
              hint={data.waitingInQueue ? t("dashboard.kpi.queueBusy") : t("dashboard.kpi.queueEmpty")}
            />
            <StatCard
              icon={Timer}
              tone="hold"
              label={t("dashboard.kpi.avgWait")}
              value={data.avgWaitSeconds === null ? "—" : fmt.duration(data.avgWaitSeconds)}
              hint={t("dashboard.kpi.avgWaitHint")}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MiniStat icon={Bot} tone="ai" label={t("dashboard.strip.liveAi")} value={data.botActive} />
            <MiniStat icon={UserRound} tone="open" label={t("dashboard.strip.open")} value={data.openNow} />
            <MiniStat icon={PauseCircle} tone="hold" label={t("dashboard.strip.onHold")} value={data.onHold} />
            <MiniStat icon={CheckCircle2} tone="closed" label={t("dashboard.strip.closed")} value={data.closedToday} />
          </div>

          <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_340px]">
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
