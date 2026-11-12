import { asc, eq } from "drizzle-orm";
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
  | "rated";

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
