import { and, asc, desc, eq, gte } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import { messages, users } from "@/server/db/schema";
import type { MessageDTO } from "@/types/api";

export type MessageRow = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;

export function toMessageDTO(m: MessageRow, senderName?: string | null): MessageDTO {
  return {
    id: m.id,
    ticketId: m.ticketId,
    kind: m.kind,
    senderType: m.senderType,
    sender: m.senderUserId ? { id: m.senderUserId, name: senderName ?? "Staff" } : null,
    body: m.body,
    mediaType: m.mediaType,
    mediaUrl: m.mediaPath ? `/api/media/${m.id}` : null,
    mediaMime: m.mediaMime,
    deliveryStatus: m.deliveryStatus,
    meta: m.meta ?? null,
    createdAt: m.createdAt.toISOString(),
  };
}

export const MessageModel = {
  /**
   * Insert a message. When `waMessageId` already exists the insert is skipped
   * and `undefined` is returned — this is the deduplication guard.
   */
  async insert(data: NewMessage, ex: Executor = db) {
    const [row] = await ex.insert(messages).values(data).onConflictDoNothing().returning();
    return row as MessageRow | undefined;
  },

  /** Has this staff member already written to the customer since `since`? */
  async staffWroteSince(ticketId: number, userId: number, since: Date) {
    const row = await db.query.messages.findFirst({
      where: and(
        eq(messages.ticketId, ticketId),
        eq(messages.senderUserId, userId),
        eq(messages.kind, "message"),
        gte(messages.createdAt, since),
      ),
      columns: { id: true },
    });
    return Boolean(row);
  },

  findById(id: number) {
    return db.query.messages.findFirst({ where: eq(messages.id, id) });
  },

  existsWaId(waMessageId: string) {
    return db.query.messages
      .findFirst({ where: eq(messages.waMessageId, waMessageId), columns: { id: true } })
      .then(Boolean);
  },

  async update(id: number, patch: Partial<NewMessage>) {
    const [row] = await db.update(messages).set(patch).where(eq(messages.id, id)).returning();
    return row;
  },

  async listByTicket(ticketId: number): Promise<MessageDTO[]> {
    const rows = await db
      .select({ m: messages, senderName: users.name })
      .from(messages)
      .leftJoin(users, eq(users.id, messages.senderUserId))
      .where(eq(messages.ticketId, ticketId))
      .orderBy(asc(messages.createdAt), asc(messages.id));
    return rows.map((r) => toMessageDTO(r.m, r.senderName));
  },

  /** Recent customer-visible conversation for the AI context window. */
  async recentConversation(ticketId: number, limit = 20) {
    const rows = await db
      .select()
      .from(messages)
      .where(eq(messages.ticketId, ticketId))
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(limit);
    return rows.reverse().filter((m) => m.kind === "message");
  },
};
