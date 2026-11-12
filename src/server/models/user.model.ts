import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import { tickets, userDepartments, users } from "@/server/db/schema";
import type { StaffDTO } from "@/types/api";
import type { Role, StaffStatus } from "@/types/domain";

export type UserRow = typeof users.$inferSelect;

export const UserModel = {
  findById(id: number, ex: Executor = db) {
    return ex.query.users.findFirst({ where: eq(users.id, id) });
  },

  findByEmail(email: string) {
    return db.query.users.findFirst({ where: sql`lower(${users.email}) = ${email.toLowerCase().trim()}` });
  },

  /** Active admins other than `exceptId` (guards against locking everyone out). */
  async countOtherActiveAdmins(exceptId: number) {
    const [row] = await db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.isActive, true), sql`${users.id} <> ${exceptId}`));
    return row.n;
  },

  async departmentIds(userId: number, ex: Executor = db) {
    const rows = await ex
      .select({ id: userDepartments.departmentId })
      .from(userDepartments)
      .where(eq(userDepartments.userId, userId));
    return rows.map((r) => r.id);
  },

  async setDepartments(userId: number, departmentIds: number[], ex: Executor = db) {
    await ex.delete(userDepartments).where(eq(userDepartments.userId, userId));
    if (departmentIds.length) {
      await ex
        .insert(userDepartments)
        .values(departmentIds.map((departmentId) => ({ userId, departmentId })));
    }
  },

  async update(
    id: number,
    patch: Partial<Pick<UserRow, "name" | "title" | "maxChats" | "role" | "isActive" | "email">>,
  ) {
    const [row] = await db.update(users).set(patch).where(eq(users.id, id)).returning();
    return row;
  },

  async setPasswordHash(id: number, passwordHash: string) {
    await db.update(users).set({ passwordHash }).where(eq(users.id, id));
  },

  async setStatus(id: number, status: StaffStatus) {
    const [row] = await db
      .update(users)
      .set({ status, statusChangedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return row;
  },

  async create(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
    title?: string | null;
    maxChats?: number;
  }) {
    const [row] = await db
      .insert(users)
      .values({ ...data, email: data.email.toLowerCase().trim() })
      .returning();
    return row;
  },

  /** Every staff member with departments and live workload numbers. */
  async listStaff(): Promise<StaffDTO[]> {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [rows, memberships, loads] = await Promise.all([
      db.select().from(users).orderBy(asc(users.id)),
      db.select().from(userDepartments),
      db
        .select({
          userId: tickets.assignedTo,
          open: sql<number>`count(*) filter (where ${tickets.status} = 'open')`.mapWith(Number),
          onHold: sql<number>`count(*) filter (where ${tickets.status} = 'on_hold')`.mapWith(Number),
        })
        .from(tickets)
        .where(inArray(tickets.status, ["open", "on_hold"]))
        .groupBy(tickets.assignedTo),
    ]);
    const closed = await db
      .select({
        userId: tickets.closedBy,
        n: sql<number>`count(*)`.mapWith(Number),
      })
      .from(tickets)
      .where(and(eq(tickets.status, "closed"), gte(tickets.closedAt, startOfDay)))
      .groupBy(tickets.closedBy);

    return rows.map((u) => {
      const load = loads.find((l) => l.userId === u.id);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        title: u.title,
        status: u.status,
        maxChats: u.maxChats,
        isActive: u.isActive,
        departmentIds: memberships.filter((m) => m.userId === u.id).map((m) => m.departmentId),
        activeChats: load?.open ?? 0,
        onHold: load?.onHold ?? 0,
        closedToday: closed.find((c) => c.userId === u.id)?.n ?? 0,
        createdAt: u.createdAt.toISOString(),
        lastAssignedAt: u.lastAssignedAt?.toISOString() ?? null,
        statusChangedAt: u.statusChangedAt.toISOString(),
      };
    });
  },
};
