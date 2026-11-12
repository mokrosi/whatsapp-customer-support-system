"use client";

import useSWR from "swr";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, PageHeader, Panel } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { useSocketEvent } from "@/hooks/use-socket";
import { fetcher } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import type { DashboardDTO } from "@/types/api";
import { MiniStat, StatCard } from "./stat-card";
import { StaffWorkloadTable } from "./staff-workload-table";

/** Page 3 — live numbers for supervisors and admins. */
export function ManagerDashboard() {
  const { isManager } = useSession();
  const { data, mutate } = useSWR<DashboardDTO>(isManager ? "/api/dashboard" : null, fetcher, {
    refreshInterval: 30_000,
  });
  useSocketEvent("staff:update", () => void mutate());
  useSocketEvent("ticket:update", () => void mutate());

  if (!isManager) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState title="Supervisors only" hint="The dashboard is available to supervisors and admins." />
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        title="Dashboard"
        description="Today's activity and live team workload. Updates in real time."
        actions={
          <span className="font-mono text-[11px] text-muted-foreground">
            {new Date().toLocaleDateString([], { weekday: "short", day: "2-digit", month: "short" })}
          </span>
        }
      />
      {!data ? (
        <div className="grid gap-3 p-5 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <div className="space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Conversations today" value={data.conversationsToday} hint="New tickets created since midnight" />
            <StatCard
              label="Solved by AI alone"
              value={data.aiSolvedPctToday === null ? "—" : `${data.aiSolvedPctToday}%`}
              hint={`${data.aiSolvedToday} of ${data.closedToday} closed today without a human`}
            />
            <StatCard
              label="Waiting in queue"
              value={data.waitingInQueue}
              hint={data.waitingInQueue ? "No available agent with free capacity" : "Nobody is waiting"}
              emphasis={data.waitingInQueue > 0}
            />
            <StatCard
              label="Average wait time"
              value={data.avgWaitSeconds === null ? "—" : formatDuration(data.avgWaitSeconds)}
              hint="Escalation → first agent assigned, today"
            />
          </div>

          <div className="flex flex-wrap divide-x rounded-md border">
            <MiniStat label="Live AI chats" value={data.botActive} />
            <MiniStat label="Open with agents" value={data.openNow} />
            <MiniStat label="On hold" value={data.onHold} />
            <MiniStat label="Closed today" value={data.closedToday} />
          </div>

          <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_320px]">
            <Panel title={`Team workload (${data.staff.length} staff)`} bodyClassName="overflow-x-auto">
              <StaffWorkloadTable staff={data.staff} onChanged={() => void mutate()} />
            </Panel>

            <Panel title="Queues by department">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-3 py-2 text-left font-semibold">Department</th>
                    <th className="px-3 py-2 text-right font-semibold">Queued</th>
                    <th className="px-3 py-2 text-right font-semibold">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.queueByDepartment.map((d) => (
                    <tr key={d.departmentId}>
                      <td className="px-3 py-2">{d.name}</td>
                      <td className="tabular px-3 py-2 text-right font-mono">
                        {d.queued > 0 ? (
                          <span className="rounded-[2px] bg-foreground px-1.5 font-semibold text-background">{d.queued}</span>
                        ) : (
                          0
                        )}
                      </td>
                      <td className="tabular px-3 py-2 text-right font-mono">{d.open}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
