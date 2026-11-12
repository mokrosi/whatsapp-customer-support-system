import { and, eq, gte, isNotNull, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { departments, tickets } from "@/server/db/schema";
import { UserModel } from "@/server/models/user.model";
import type { DashboardDTO } from "@/types/api";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

const count = sql<number>`count(*)`.mapWith(Number);

export const DashboardService = {
  async summary(): Promise<DashboardDTO> {
    const today = startOfToday();

    const [[created], [closed], statusCounts, [wait], perDept, staff] = await Promise.all([
      db.select({ n: count }).from(tickets).where(gte(tickets.createdAt, today)),
      db
        .select({
          total: count,
          ai: sql<number>`count(*) filter (where ${tickets.resolvedByAi})`.mapWith(Number),
        })
        .from(tickets)
        .where(and(eq(tickets.status, "closed"), gte(tickets.closedAt, today))),
      db.select({ status: tickets.status, n: count }).from(tickets).groupBy(tickets.status),
      db
        .select({
          avg: sql<number | null>`avg(extract(epoch from (${tickets.firstAssignedAt} - ${tickets.escalatedAt})))`.mapWith(
            (v) => (v === null ? null : Number(v)),
          ),
        })
        .from(tickets)
        .where(
          and(
            isNotNull(tickets.escalatedAt),
            isNotNull(tickets.firstAssignedAt),
            gte(tickets.firstAssignedAt, today),
            sql`${tickets.escalationReason} <> 'manual_takeover'`,
          ),
        ),
      db
        .select({
          departmentId: departments.id,
          slug: departments.slug,
          name: departments.name,
          queued: sql<number>`count(${tickets.id}) filter (where ${tickets.status} = 'queued')`.mapWith(Number),
          open: sql<number>`count(${tickets.id}) filter (where ${tickets.status} = 'open')`.mapWith(Number),
        })
        .from(departments)
        .leftJoin(tickets, eq(tickets.departmentId, departments.id))
        .groupBy(departments.id, departments.slug, departments.name, departments.sortOrder)
        .orderBy(departments.sortOrder),
      UserModel.listStaff(),
    ]);

    const by = (s: string) => statusCounts.find((r) => r.status === s)?.n ?? 0;
    return {
      conversationsToday: created.n,
      closedToday: closed.total,
      aiSolvedToday: closed.ai,
      aiSolvedPctToday: closed.total ? Math.round((closed.ai / closed.total) * 100) : null,
      waitingInQueue: by("queued"),
      avgWaitSeconds: wait.avg === null ? null : Math.round(wait.avg),
      botActive: by("bot_active"),
      openNow: by("open"),
      onHold: by("on_hold"),
      queueByDepartment: perDept,
      staff: staff.filter((s) => s.role !== "admin"),
    };
  },
};
