import { asc, eq } from "drizzle-orm";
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

  async update(id: number, patch: { name?: string; description?: string }) {
    const [row] = await db.update(departments).set(patch).where(eq(departments.id, id)).returning();
    return row;
  },
};
