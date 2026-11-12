import { asc, eq, sql } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import { departments } from "@/server/db/schema";
import type { DepartmentDTO } from "@/types/api";

export const DepartmentModel = {
  list(): Promise<DepartmentDTO[]> {
    return db
      .select({
        id: departments.id,
        slug: departments.slug,
        name: departments.name,
        nameAr: departments.nameAr,
        description: departments.description,
        isFallback: departments.isFallback,
      })
      .from(departments)
      .orderBy(asc(departments.sortOrder), asc(departments.id));
  },

  findById(id: number, ex: Executor = db) {
    return ex.query.departments.findFirst({ where: eq(departments.id, id) });
  },

  findBySlug(slug: string, ex: Executor = db) {
    return ex.query.departments.findFirst({ where: eq(departments.slug, slug) });
  },

  async fallback(ex: Executor = db) {
    const row = await ex.query.departments.findFirst({ where: eq(departments.isFallback, true) });
    if (row) return row;
    const first = await ex.query.departments.findFirst({ orderBy: asc(departments.id) });
    if (!first) throw new Error("No departments configured");
    return first;
  },

  /** Create a department with a unique slug derived from its name. */
  async create(data: { name: string; nameAr?: string | null; description?: string }) {
    const existing = await db.select({ slug: departments.slug }).from(departments);
    const taken = new Set(existing.map((d) => d.slug));
    const base =
      data.name
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || `dept-${existing.length + 1}`;
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;

    const [{ max }] = await db
      .select({ max: sql<number>`coalesce(max(${departments.sortOrder}), 0)`.mapWith(Number) })
      .from(departments);
    const [row] = await db
      .insert(departments)
      .values({
        slug,
        name: data.name.trim(),
        nameAr: data.nameAr?.trim() || null,
        description: data.description?.trim() ?? "",
        sortOrder: max + 1,
      })
      .returning();
    return row;
  },

  async update(id: number, patch: { name?: string; nameAr?: string | null; description?: string }) {
    const [row] = await db.update(departments).set(patch).where(eq(departments.id, id)).returning();
    return row;
  },
};
