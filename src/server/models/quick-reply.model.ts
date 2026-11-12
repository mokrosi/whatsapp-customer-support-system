import { asc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { quickReplies } from "@/server/db/schema";
import type { QuickReplyDTO } from "@/types/api";

type Row = typeof quickReplies.$inferSelect;

const toDTO = (r: Row): QuickReplyDTO => ({
  id: r.id,
  shortcut: r.shortcut,
  title: r.title,
  body: r.body,
  bodyAr: r.bodyAr,
  updatedAt: r.updatedAt.toISOString(),
});

export type QuickReplyInput = Pick<QuickReplyDTO, "shortcut" | "title" | "body" | "bodyAr">;

export const QuickReplyModel = {
  async list() {
    const rows = await db.select().from(quickReplies).where(eq(quickReplies.kind, "quick_reply"))
      .orderBy(asc(quickReplies.shortcut));
    return rows.map(toDTO);
  },

  async findById(id: number) {
    const row = await db.query.quickReplies.findFirst({ where: eq(quickReplies.id, id) });
    return row ? toDTO(row) : undefined;
  },

  async create(data: QuickReplyInput, userId: number) {
    const [row] = await db
      .insert(quickReplies)
      .values({ ...data, kind: "quick_reply", createdBy: userId })
      .returning();
    return toDTO(row);
  },

  async update(id: number, data: Partial<QuickReplyInput>) {
    const [row] = await db
      .update(quickReplies)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(quickReplies.id, id))
      .returning();
    return row ? toDTO(row) : undefined;
  },

  async remove(id: number) {
    await db.delete(quickReplies).where(eq(quickReplies.id, id));
  },
};
