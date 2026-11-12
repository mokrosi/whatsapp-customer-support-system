import { eq, sql, type SQL } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import { customers } from "@/server/db/schema";
import type { CustomerListItem, CustomerProfile, CustomerSort } from "@/types/api";
import type { TicketStatus } from "@/types/domain";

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

  /** Customers with contact statistics for the Customers list. */
  async listWithStats(opts: { search?: string; sort?: CustomerSort; limit?: number; offset?: number }) {
    const where = searchClause(opts.search);
    const order =
      opts.sort === "tickets"
        ? sql`ticket_count desc, last_contact desc nulls last`
        : opts.sort === "name"
          ? sql`lower(c.name) asc nulls last, c.phone asc`
          : sql`last_contact desc nulls last, c.created_at desc`;

    const result = await db.execute(sql`
      select c.id, c.name, c.phone, c.is_simulated, c.created_at,
             coalesce(t.ticket_count, 0) as ticket_count,
             t.avg_rating,
             coalesce(m.message_count, 0) as message_count,
             m.last_contact,
             o.id as open_id, o.status as open_status
      from customers c
      left join lateral (
        select count(*) as ticket_count, avg(rating) as avg_rating
        from tickets where customer_id = c.id
      ) t on true
      left join lateral (
        select count(*) as message_count, max(msg.created_at) as last_contact
        from messages msg join tickets tk on tk.id = msg.ticket_id
        where tk.customer_id = c.id and msg.sender_type = 'customer'
      ) m on true
      left join lateral (
        select id, status from tickets where customer_id = c.id and status <> 'closed' limit 1
      ) o on true
      ${where ? sql`where ${where}` : sql``}
      order by ${order}
      limit ${opts.limit ?? 25} offset ${opts.offset ?? 0}
    `);
    return (result.rows as Record<string, unknown>[]).map(toListItem);
  },

  async count(search?: string) {
    const where = searchClause(search);
    const result = await db.execute(
      sql`select count(*) as n from customers c ${where ? sql`where ${where}` : sql``}`,
    );
    return Number((result.rows[0] as { n: string }).n);
  },

  /** Contact statistics for one customer (tickets & orders are added by the controller). */
  async profileStats(id: number): Promise<Omit<CustomerProfile, "tickets" | "orders"> | null> {
    const customer = await this.findById(id);
    if (!customer) return null;
    const [ticketAgg, msgAgg, dept] = await Promise.all([
      db.execute(sql`
        select count(*) as ticket_count,
               count(*) filter (where resolved_by_ai) as resolved_by_ai,
               count(*) filter (where escalated_at is not null) as escalated,
               avg(rating) as avg_rating,
               count(rating) as ratings_count,
               avg(extract(epoch from (closed_at - created_at))) filter (where status = 'closed' and closed_at is not null) as avg_resolution
        from tickets where customer_id = ${id}
      `),
      db.execute(sql`
        select count(*) as message_count,
               max(m.created_at) as last_contact,
               count(*) filter (where m.body ~ '[؀-ۿ]') as arabic,
               count(*) filter (where m.body <> '' and m.body !~ '[؀-ۿ]') as latin
        from messages m join tickets t on t.id = m.ticket_id
        where t.customer_id = ${id} and m.sender_type = 'customer'
      `),
      db.execute(sql`
        select d.id, d.slug, d.name, d.name_ar, count(*) as n
        from tickets t join departments d on d.id = t.department_id
        where t.customer_id = ${id}
        group by d.id order by n desc limit 1
      `),
    ]);
    const ta = ticketAgg.rows[0] as Record<string, unknown>;
    const ma = msgAgg.rows[0] as Record<string, unknown>;
    const d = dept.rows[0] as Record<string, unknown> | undefined;
    const arabic = num(ma.arabic) ?? 0;
    const latin = num(ma.latin) ?? 0;
    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      isSimulated: customer.isSimulated,
      firstSeen: customer.createdAt.toISOString(),
      lastContactAt: iso(ma.last_contact),
      preferredLanguage: arabic + latin === 0 ? null : arabic >= latin ? "ar" : "en",
      stats: {
        ticketCount: num(ta.ticket_count) ?? 0,
        messageCount: num(ma.message_count) ?? 0,
        resolvedByAi: num(ta.resolved_by_ai) ?? 0,
        escalated: num(ta.escalated) ?? 0,
        avgRating: num(ta.avg_rating),
        ratingsCount: num(ta.ratings_count) ?? 0,
        avgResolutionSeconds: num(ta.avg_resolution),
        mostCommonDepartment: d
          ? { id: Number(d.id), slug: String(d.slug), name: String(d.name), nameAr: (d.name_ar as string | null) ?? null }
          : null,
      },
    };
  },

  async updateName(id: number, name: string) {
    const [row] = await db.update(customers).set({ name: name.trim() }).where(eq(customers.id, id)).returning();
    return row;
  },

  listSimulated() {
    return db.query.customers.findMany({ where: eq(customers.isSimulated, true) });
  },
};

function searchClause(search?: string): SQL | undefined {
  const q = search?.trim();
  if (!q) return undefined;
  const digits = q.replace(/\D/g, "");
  return digits.length >= 3
    ? sql`(c.name ilike ${"%" + q + "%"} or c.phone like ${"%" + digits + "%"})`
    : sql`c.name ilike ${"%" + q + "%"}`;
}

function num(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function iso(v: unknown): string | null {
  if (!v) return null;
  return v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString();
}

function toListItem(r: Record<string, unknown>): CustomerListItem {
  return {
    id: Number(r.id),
    name: (r.name as string | null) ?? null,
    phone: String(r.phone),
    isSimulated: Boolean(r.is_simulated),
    firstSeen: iso(r.created_at)!,
    ticketCount: num(r.ticket_count) ?? 0,
    messageCount: num(r.message_count) ?? 0,
    lastContactAt: iso(r.last_contact),
    openTicket: r.open_id ? { id: Number(r.open_id), status: r.open_status as TicketStatus } : null,
    avgRating: num(r.avg_rating),
  };
}
