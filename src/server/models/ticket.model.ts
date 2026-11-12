import { and, desc, eq, gte, ilike, inArray, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Executor } from "@/server/db/client";
import { customers, departments, tickets, users } from "@/server/db/schema";
import type { TicketListItem } from "@/types/api";
import type { TicketStatus } from "@/types/domain";

export type TicketRow = typeof tickets.$inferSelect;
export type TicketPatch = Partial<Omit<TicketRow, "id" | "createdAt">>;

const assignee = alias(users, "assignee");

const listColumns = {
  id: tickets.id,
  status: tickets.status,
  subject: tickets.subject,
  escalationReason: tickets.escalationReason,
  holdReason: tickets.holdReason,
  holdKeepAssigned: tickets.holdKeepAssigned,
  lastMessageAt: tickets.lastMessageAt,
  lastMessagePreview: tickets.lastMessagePreview,
  lastCustomerMessageAt: tickets.lastCustomerMessageAt,
  unreadCount: tickets.unreadCount,
  resolvedByAi: tickets.resolvedByAi,
  humanInvolved: tickets.humanInvolved,
  rating: tickets.rating,
  queuedAt: tickets.queuedAt,
  createdAt: tickets.createdAt,
  closedAt: tickets.closedAt,
  customerId: customers.id,
  customerName: customers.name,
  customerPhone: customers.phone,
  customerSimulated: customers.isSimulated,
  departmentId: departments.id,
  departmentName: departments.name,
  departmentNameAr: departments.nameAr,
  departmentSlug: departments.slug,
  assigneeId: assignee.id,
  assigneeName: assignee.name,
};

type ListRow = {
  [K in keyof typeof listColumns]: unknown;
};

const iso = (d: unknown) => (d instanceof Date ? d.toISOString() : d ? String(d) : null);

function toListItem(r: ListRow): TicketListItem {
  return {
    id: r.id as number,
    status: r.status as TicketStatus,
    subject: r.subject as string | null,
    escalationReason: r.escalationReason as TicketListItem["escalationReason"],
    holdReason: r.holdReason as string | null,
    holdKeepAssigned: r.holdKeepAssigned as boolean | null,
    lastMessageAt: iso(r.lastMessageAt)!,
    lastMessagePreview: r.lastMessagePreview as string | null,
    lastCustomerMessageAt: iso(r.lastCustomerMessageAt),
    unreadCount: r.unreadCount as number,
    resolvedByAi: r.resolvedByAi as boolean,
    humanInvolved: r.humanInvolved as boolean,
    rating: r.rating as number | null,
    queuedAt: iso(r.queuedAt),
    createdAt: iso(r.createdAt)!,
    closedAt: iso(r.closedAt),
    customer: {
      id: r.customerId as number,
      name: r.customerName as string | null,
      phone: r.customerPhone as string,
      isSimulated: r.customerSimulated as boolean,
    },
    department: r.departmentId
      ? {
          id: r.departmentId as number,
          name: r.departmentName as string,
          nameAr: (r.departmentNameAr as string | null) ?? null,
          slug: r.departmentSlug as string,
        }
      : null,
    assignee: r.assigneeId ? { id: r.assigneeId as number, name: r.assigneeName as string } : null,
  };
}

function baseListQuery(ex: Executor = db) {
  return ex
    .select(listColumns)
    .from(tickets)
    .innerJoin(customers, eq(customers.id, tickets.customerId))
    .leftJoin(departments, eq(departments.id, tickets.departmentId))
    .leftJoin(assignee, eq(assignee.id, tickets.assignedTo));
}

export type TicketFilters = {
  statuses?: TicketStatus[];
  departmentIds?: number[];
  assignedTo?: number | "none";
  customerId?: number;
  search?: string;
  from?: Date;
  to?: Date;
  /** Restrict to tickets a given agent may see (assigned to them or in their departments). */
  visibleTo?: { userId: number; departmentIds: number[] };
  limit?: number;
  offset?: number;
};

function buildWhere(f: TicketFilters): SQL | undefined {
  const where: (SQL | undefined)[] = [];
  if (f.statuses?.length) where.push(inArray(tickets.status, f.statuses));
  if (f.departmentIds?.length) where.push(inArray(tickets.departmentId, f.departmentIds));
  if (f.assignedTo === "none") where.push(isNull(tickets.assignedTo));
  else if (typeof f.assignedTo === "number") where.push(eq(tickets.assignedTo, f.assignedTo));
  if (f.customerId) where.push(eq(tickets.customerId, f.customerId));
  if (f.from) where.push(gte(tickets.createdAt, f.from));
  if (f.to) where.push(lte(tickets.createdAt, f.to));
  if (f.search?.trim()) {
    const q = `%${f.search.trim()}%`;
    const asNumber = Number(f.search.replace(/\D/g, ""));
    where.push(
      or(
        ilike(customers.name, q),
        ilike(customers.phone, q),
        ilike(tickets.subject, q),
        ilike(tickets.lastMessagePreview, q),
        Number.isFinite(asNumber) && asNumber > 0 && asNumber < 2_000_000_000
          ? eq(tickets.id, asNumber)
          : undefined,
      ),
    );
  }
  if (f.visibleTo) {
    where.push(
      or(
        eq(tickets.assignedTo, f.visibleTo.userId),
        eq(tickets.status, "bot_active"),
        f.visibleTo.departmentIds.length
          ? inArray(tickets.departmentId, f.visibleTo.departmentIds)
          : undefined,
      ),
    );
  }
  return where.length ? and(...where) : undefined;
}

export const TicketModel = {
  findById(id: number, ex: Executor = db) {
    return ex.query.tickets.findFirst({ where: eq(tickets.id, id) });
  },

  /** Row lock for state transitions. */
  async lock(id: number, ex: Executor) {
    const [row] = await ex.select().from(tickets).where(eq(tickets.id, id)).for("update");
    return row as TicketRow | undefined;
  },

  findActiveByCustomer(customerId: number, ex: Executor = db) {
    return ex.query.tickets.findFirst({
      where: and(eq(tickets.customerId, customerId), ne(tickets.status, "closed")),
    });
  },

  findLatestByCustomer(customerId: number) {
    return db.query.tickets.findFirst({
      where: eq(tickets.customerId, customerId),
      orderBy: desc(tickets.createdAt),
    });
  },

  findLastClosedSince(customerId: number, since: Date, ex: Executor = db) {
    return ex.query.tickets.findFirst({
      where: and(
        eq(tickets.customerId, customerId),
        eq(tickets.status, "closed"),
        gte(tickets.closedAt, since),
      ),
      orderBy: desc(tickets.closedAt),
    });
  },

  async create(data: typeof tickets.$inferInsert, ex: Executor = db) {
    const [row] = await ex.insert(tickets).values(data).returning();
    return row;
  },

  async update(id: number, patch: TicketPatch, ex: Executor = db) {
    const [row] = await ex
      .update(tickets)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(tickets.id, id))
      .returning();
    return row;
  },

  /**
   * Atomic conditional update: only applies when the ticket is still in one of
   * `fromStatuses` (and optionally unassigned). Returns undefined if someone else won.
   */
  async compareAndSet(
    id: number,
    fromStatuses: TicketStatus[],
    patch: TicketPatch,
    opts: { requireUnassigned?: boolean } = {},
    ex: Executor = db,
  ) {
    const [row] = await ex
      .update(tickets)
      .set({ ...patch, updatedAt: new Date() })
      .where(
        and(
          eq(tickets.id, id),
          inArray(tickets.status, fromStatuses),
          opts.requireUnassigned ? isNull(tickets.assignedTo) : undefined,
        ),
      )
      .returning();
    return row as TicketRow | undefined;
  },

  async getListItem(id: number, ex: Executor = db) {
    const [row] = await baseListQuery(ex).where(eq(tickets.id, id));
    return row ? toListItem(row) : undefined;
  },

  async list(f: TicketFilters) {
    const where = buildWhere(f);
    const rows = await baseListQuery()
      .where(where)
      .orderBy(desc(tickets.lastMessageAt))
      .limit(f.limit ?? 200)
      .offset(f.offset ?? 0);
    return rows.map(toListItem);
  },

  async count(f: TicketFilters) {
    const [row] = await db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(tickets)
      .innerJoin(customers, eq(customers.id, tickets.customerId))
      .where(buildWhere(f));
    return row.n;
  },

  /** Number of open tickets currently held by each user. */
  async openCountFor(userId: number, ex: Executor = db) {
    const [row] = await ex
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(tickets)
      .where(and(eq(tickets.assignedTo, userId), eq(tickets.status, "open")));
    return row.n;
  },

  /** Oldest queued tickets in the given departments, locked & skipping ones in flight. */
  async nextQueued(departmentIds: number[], ex: Executor) {
    if (!departmentIds.length) return undefined;
    const [row] = await ex
      .select()
      .from(tickets)
      .where(and(eq(tickets.status, "queued"), inArray(tickets.departmentId, departmentIds)))
      .orderBy(tickets.queuedAt, tickets.id)
      .limit(1)
      .for("update", { skipLocked: true });
    return row as TicketRow | undefined;
  },

  listBotActiveIdleSince(before: Date) {
    return db.query.tickets.findMany({
      where: and(eq(tickets.status, "bot_active"), lte(tickets.lastMessageAt, before)),
    });
  },

  listByStatus(status: TicketStatus) {
    return db.query.tickets.findMany({ where: eq(tickets.status, status) });
  },

  listOpenAssignedTo(userId: number) {
    return db.query.tickets.findMany({
      where: and(eq(tickets.assignedTo, userId), inArray(tickets.status, ["open", "on_hold"])),
    });
  },
};
