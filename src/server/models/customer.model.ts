import { eq, sql } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import { customers } from "@/server/db/schema";

export type CustomerRow = typeof customers.$inferSelect;

export function normalizePhone(raw: string) {
  return raw.replace(/\D/g, "");
}

export const CustomerModel = {
  findById(id: number, ex: Executor = db) {
    return ex.query.customers.findFirst({ where: eq(customers.id, id) });
  },

  findByPhone(phone: string, ex: Executor = db) {
    return ex.query.customers.findFirst({ where: eq(customers.phone, normalizePhone(phone)) });
  },

  /** Insert or refresh a customer by phone. Name is only filled when missing. */
  async upsert(
    data: { phone: string; name?: string | null; waJid?: string | null; isSimulated?: boolean },
    ex: Executor = db,
  ): Promise<CustomerRow> {
    const phone = normalizePhone(data.phone);
    const [row] = await ex
      .insert(customers)
      .values({
        phone,
        name: data.name ?? null,
        waJid: data.waJid ?? null,
        isSimulated: data.isSimulated ?? false,
      })
      .onConflictDoUpdate({
        target: customers.phone,
        set: {
          name: sql`coalesce(${customers.name}, excluded.name)`,
          waJid: sql`coalesce(excluded.wa_jid, ${customers.waJid})`,
        },
      })
      .returning();
    return row;
  },

  listSimulated() {
    return db.query.customers.findMany({ where: eq(customers.isSimulated, true) });
  },
};
