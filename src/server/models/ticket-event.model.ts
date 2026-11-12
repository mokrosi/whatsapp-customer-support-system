import { asc, desc, eq } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import { ticketEvents, users } from "@/server/db/schema";
import type { TicketEventDTO } from "@/types/api";

export type TicketEventType =
  | "created"
  | "reopened"
  | "escalated"
  | "assigned"
  | "queued"
  | "claimed"
  | "taken_over"
  | "transferred"
  | "reassigned"
  | "on_hold"
  | "resumed"
  | "closed"
  | "auto_closed"
  | "rated"
  | "to_ai";

export const TicketEventModel = {
  async add(
    ticketId: number,
    type: TicketEventType,
    data: Record<string, unknown> = {},
    actorUserId: number | null = null,
    ex: Executor = db,
  ) {
    await ex.insert(ticketEvents).values({ ticketId, type, data, actorUserId });
  },

  /** The staff member who last owned this ticket (assigned, claimed or took over). */
  async lastAgent(ticketId: number): Promise<number | null> {
    const rows = await db
      .select()
      .from(ticketEvents)
      .where(eq(ticketEvents.ticketId, ticketId))
      .orderBy(desc(ticketEvents.id))
      .limit(50);
    for (const e of rows) {
      if (e.type === "assigned" && typeof e.data.userId === "number") return e.data.userId;
      if ((e.type === "claimed" || e.type === "taken_over") && e.actorUserId) return e.actorUserId;
    }
    return null;
  },

  async listByTicket(ticketId: number): Promise<TicketEventDTO[]> {
    const rows = await db
      .select({ e: ticketEvents, actorName: users.name })
      .from(ticketEvents)
      .leftJoin(users, eq(users.id, ticketEvents.actorUserId))
      .where(eq(ticketEvents.ticketId, ticketId))
      .orderBy(asc(ticketEvents.createdAt), asc(ticketEvents.id));
    return rows.map(({ e, actorName }) => ({
      id: e.id,
      type: e.type,
      actor: e.actorUserId ? { id: e.actorUserId, name: actorName ?? "" } : null,
      data: e.data,
      createdAt: e.createdAt.toISOString(),
    }));
  },
};
