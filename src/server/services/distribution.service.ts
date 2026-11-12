import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, type Tx } from "@/server/db/client";
import { tickets, userDepartments, users } from "@/server/db/schema";
import { TicketEventModel } from "@/server/models/ticket-event.model";
import { TicketModel, type TicketRow } from "@/server/models/ticket.model";
import { UserModel } from "@/server/models/user.model";
import { greetOnAssign } from "./staff-greeting.service";
import { Realtime } from "./realtime.service";

/**
 * All automatic assignment runs under one Postgres advisory lock so two
 * concurrent events can never push an agent over their capacity.
 */
const ASSIGNMENT_LOCK = 4_202_611;

async function withAssignmentLock<T>(fn: (tx: Tx) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${ASSIGNMENT_LOCK})`);
    return fn(tx);
  });
}

type Candidate = { id: number; name: string; open: number; maxChats: number };

/**
 * Least-busy available staff member in a department with free capacity.
 * Ties go to whoever was assigned least recently (round-robin).
 */
async function pickAgent(departmentId: number, tx: Tx, excludeUserId?: number, preferUserId?: number) {
  const openCount = sql<number>`(
    select count(*) from ${tickets}
    where ${tickets.assignedTo} = ${users.id} and ${tickets.status} = 'open'
  )`.mapWith(Number);

  const rows: Candidate[] = await tx
    .select({ id: users.id, name: users.name, open: openCount, maxChats: users.maxChats })
    .from(users)
    .innerJoin(userDepartments, eq(userDepartments.userId, users.id))
    .where(
      and(
        eq(userDepartments.departmentId, departmentId),
        eq(users.status, "available"),
        eq(users.isActive, true),
      ),
    )
    .orderBy(asc(openCount), sql`${users.lastAssignedAt} asc nulls first`, asc(users.id));

  const free = rows.filter((r) => r.open < r.maxChats && r.id !== excludeUserId);
  return free.find((r) => r.id === preferUserId) ?? free[0];
}

async function assign(ticket: TicketRow, userId: number, tx: Tx, actorUserId: number | null, via: string) {
  const now = new Date();
  await TicketModel.update(
    ticket.id,
    {
      status: "open",
      assignedTo: userId,
      assignedAt: now,
      firstAssignedAt: ticket.firstAssignedAt ?? now,
      queuedAt: null,
      humanInvolved: true,
      holdReason: null,
      holdKeepAssigned: null,
    },
    tx,
  );
  await tx.update(users).set({ lastAssignedAt: now }).where(eq(users.id, userId));
  await TicketEventModel.add(ticket.id, "assigned", { userId, via }, actorUserId, tx);
}

export type RouteResult = { assignedTo: number | null };

export const DistributionService = {
  /**
   * Put a ticket into a department: assign it to the least-busy available
   * agent, or leave it Queued if everyone is busy / away.
   */
  async routeToDepartment(
    ticketId: number,
    departmentId: number,
    opts: { actorUserId?: number | null; excludeUserId?: number; preferUserId?: number } = {},
  ): Promise<RouteResult> {
    const result = await withAssignmentLock(async (tx) => {
      const ticket = await TicketModel.lock(ticketId, tx);
      if (!ticket || ticket.status === "closed") return { assignedTo: null };

      const agent = await pickAgent(departmentId, tx, opts.excludeUserId, opts.preferUserId);
      if (agent) {
        await TicketModel.update(ticket.id, { departmentId }, tx);
        await assign({ ...ticket, departmentId }, agent.id, tx, opts.actorUserId ?? null, "auto");
        return { assignedTo: agent.id };
      }
      await TicketModel.update(
        ticket.id,
        {
          status: "queued",
          departmentId,
          assignedTo: null,
          queuedAt: ticket.status === "queued" && ticket.queuedAt ? ticket.queuedAt : new Date(),
          holdReason: null,
          holdKeepAssigned: null,
        },
        tx,
      );
      await TicketEventModel.add(ticket.id, "queued", { departmentId }, opts.actorUserId ?? null, tx);
      return { assignedTo: null };
    });

    await Realtime.ticket(ticketId);
    if (result.assignedTo) {
      Realtime.notify(result.assignedTo, { title: `Ticket #${ticketId} assigned to you`, ticketId });
      void greetOnAssign(ticketId, result.assignedTo);
      await Realtime.staff();
    }
    return result;
  },

  /**
   * Give queued tickets to agents with free capacity. When `preferUserId` is
   * set (an agent just finished a chat) they are served first.
   */
  async drainQueue(preferUserId?: number) {
    const assigned: { ticketId: number; userId: number }[] = [];

    await withAssignmentLock(async (tx) => {
      if (preferUserId) {
        const user = await UserModel.findById(preferUserId, tx);
        if (user?.status === "available" && user.isActive) {
          const deptIds = await UserModel.departmentIds(user.id, tx);
          let open = await TicketModel.openCountFor(user.id, tx);
          while (open < user.maxChats) {
            const next = await TicketModel.nextQueued(deptIds, tx);
            if (!next) break;
            await assign(next, user.id, tx, null, "queue");
            assigned.push({ ticketId: next.id, userId: user.id });
            open++;
          }
        }
      }

      const queued = await tx
        .select()
        .from(tickets)
        .where(eq(tickets.status, "queued"))
        .orderBy(asc(tickets.queuedAt), asc(tickets.id))
        .for("update", { skipLocked: true });

      for (const t of queued) {
        if (!t.departmentId) continue;
        const agent = await pickAgent(t.departmentId, tx);
        if (!agent) continue;
        await assign(t, agent.id, tx, null, "queue");
        assigned.push({ ticketId: t.id, userId: agent.id });
      }
    });

    for (const a of assigned) {
      await Realtime.ticket(a.ticketId);
      Realtime.notify(a.userId, { title: `Ticket #${a.ticketId} assigned to you`, ticketId: a.ticketId });
      void greetOnAssign(a.ticketId, a.userId);
    }
    await Realtime.staff();
    return assigned;
  },

  /** Direct assignment to a named colleague (transfer / supervisor reassign). */
  async assignTo(ticketId: number, userId: number, actorUserId: number, via: string) {
    await withAssignmentLock(async (tx) => {
      const ticket = await TicketModel.lock(ticketId, tx);
      if (!ticket || ticket.status === "closed") return;
      const deptIds = await UserModel.departmentIds(userId, tx);
      // Keep the department if the colleague belongs to it; otherwise adopt theirs.
      const departmentId =
        ticket.departmentId && deptIds.includes(ticket.departmentId)
          ? ticket.departmentId
          : (deptIds[0] ?? ticket.departmentId);
      await TicketModel.update(ticket.id, { departmentId }, tx);
      await assign({ ...ticket, departmentId }, userId, tx, actorUserId, via);
    });
    await Realtime.ticket(ticketId);
    Realtime.notify(userId, { title: `Ticket #${ticketId} assigned to you`, ticketId });
    void greetOnAssign(ticketId, userId);
    await Realtime.staff();
  },

  /** Count of open tickets per user, for capacity checks outside the lock. */
  async openCounts(userIds: number[]) {
    if (!userIds.length) return new Map<number, number>();
    const rows = await db
      .select({ id: tickets.assignedTo, n: sql<number>`count(*)`.mapWith(Number) })
      .from(tickets)
      .where(and(eq(tickets.status, "open"), inArray(tickets.assignedTo, userIds)))
      .groupBy(tickets.assignedTo);
    return new Map(rows.map((r) => [r.id!, r.n]));
  },
};
