import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { kbArticles, kbCategories, users } from "@/server/db/schema";
import type { KbArticleDTO, KbCategoryDTO } from "@/types/api";

type ArticleRow = {
  id: number;
  title: string;
  categoryId: number | null;
  category: string;
  content: string;
  isPublished: boolean;
  alwaysInclude: boolean;
  updatedAt: Date;
  updatedById: number | null;
  updatedByName: string | null;
};

const toDTO = (r: ArticleRow): KbArticleDTO => ({
  id: r.id,
  title: r.title,
  categoryId: r.categoryId,
  category: r.category,
  content: r.content,
  isPublished: r.isPublished,
  alwaysInclude: r.alwaysInclude,
  updatedAt: r.updatedAt.toISOString(),
  updatedBy: r.updatedById ? { id: r.updatedById, name: r.updatedByName ?? "" } : null,
});

const columns = {
  id: kbArticles.id,
  title: kbArticles.title,
  categoryId: kbArticles.categoryId,
  category: kbArticles.category,
  content: kbArticles.content,
  isPublished: kbArticles.isPublished,
  alwaysInclude: kbArticles.alwaysInclude,
  updatedAt: kbArticles.updatedAt,
  updatedById: kbArticles.updatedBy,
  updatedByName: users.name,
};

/** Articles joined with the editor's name. */
const selectArticles = () => db.select(columns).from(kbArticles).leftJoin(users, eq(users.id, kbArticles.updatedBy));

// Common words that would otherwise match every article.
const STOPWORDS = new Set(
  (
    "the a an and or but if of to in on at for from by with about as is are was were be been do does did " +
    "you your yours we our us i me my it its this that these those can could would should will shall may " +
    "please hi hello hey what when where which who how why there here have has had any some much many " +
    "في من على الى إلى عن مع هل ما ماذا متى وين كيف لماذا هذا هذه ذلك انا أنا انت أنت نحن هو هي لو او أو و يا"
  ).split(" "),
);

export type KbInput = Pick<KbArticleDTO, "title" | "content" | "isPublished" | "alwaysInclude"> & { categoryId: number };
export type KbCategoryInput = { name: string; nameAr?: string | null; description?: string };

async function categoryName(id: number) {
  const row = await db.query.kbCategories.findFirst({ where: eq(kbCategories.id, id) });
  return row?.name;
}

export const KbModel = {
  // ── Articles ────────────────────────────────────────────
  async list() {
    const rows = await selectArticles().orderBy(asc(kbArticles.category), asc(kbArticles.title));
    return rows.map(toDTO);
  },

  async findById(id: number) {
    const [row] = await selectArticles().where(eq(kbArticles.id, id));
    return row ? toDTO(row) : undefined;
  },

  /** Published "core" articles that go into every AI prompt. */
  async alwaysIncluded() {
    const rows = await selectArticles().where(and(eq(kbArticles.isPublished, true), eq(kbArticles.alwaysInclude, true)));
    return rows.map(toDTO);
  },

  /**
   * Full-text search over published articles. Words are OR-ed so short customer
   * questions still match; falls back to ILIKE for scripts the parser splits poorly.
   */
  async search(query: string, limit = 4) {
    const base = query
      .toLowerCase()
      .replace(/[ً-ْٰـ]/g, "") // Arabic diacritics / tatweel
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w));
    // "الدفع" should also find "دفع"/"دفعات": add the word without the article.
    const words = [
      ...new Set(base.flatMap((w) => (/^(ال|وال|بال)\p{L}{3,}$/u.test(w) ? [w, w.replace(/^(و|ب)?ال/, "")] : [w]))),
    ].slice(0, 12);
    if (!words.length) return [];
    const tsq = words.map((w) => `${w.replace(/'/g, "")}:*`).join(" | ");
    const rows = await selectArticles()
      .where(
        and(
          eq(kbArticles.isPublished, true),
          sql`(${kbArticles.searchVector} @@ to_tsquery('simple', ${tsq})
              or ${kbArticles.title} ilike ${"%" + query.trim() + "%"})`,
        ),
      )
      .orderBy(desc(sql`ts_rank(${kbArticles.searchVector}, to_tsquery('simple', ${tsq}))`))
      .limit(limit);
    return rows.map(toDTO);
  },

  async create(data: KbInput, userId: number) {
    const name = await categoryName(data.categoryId);
    if (!name) return undefined;
    const [row] = await db
      .insert(kbArticles)
      .values({ ...data, category: name, updatedBy: userId })
      .returning({ id: kbArticles.id });
    return this.findById(row.id);
  },

  async update(id: number, data: Partial<KbInput>, userId: number) {
    const patch: Partial<typeof kbArticles.$inferInsert> = { ...data, updatedBy: userId, updatedAt: new Date() };
    if (data.categoryId !== undefined) {
      const name = await categoryName(data.categoryId);
      if (!name) return undefined;
      patch.category = name;
    }
    const [row] = await db.update(kbArticles).set(patch).where(eq(kbArticles.id, id)).returning({ id: kbArticles.id });
    return row ? this.findById(row.id) : undefined;
  },

  async remove(id: number) {
    await db.delete(kbArticles).where(eq(kbArticles.id, id));
  },

  // ── Categories ──────────────────────────────────────────
  async listCategories(): Promise<KbCategoryDTO[]> {
    const rows = await db
      .select({
        id: kbCategories.id,
        name: kbCategories.name,
        nameAr: kbCategories.nameAr,
        description: kbCategories.description,
        sortOrder: kbCategories.sortOrder,
        articleCount: count(kbArticles.id),
      })
      .from(kbCategories)
      .leftJoin(kbArticles, eq(kbArticles.categoryId, kbCategories.id))
      .groupBy(kbCategories.id)
      .orderBy(asc(kbCategories.sortOrder), asc(kbCategories.name));
    return rows.map((r) => ({ ...r, articleCount: Number(r.articleCount) }));
  },

  findCategoryByName(name: string) {
    return db.query.kbCategories.findFirst({ where: sql`lower(${kbCategories.name}) = lower(${name.trim()})` });
  },

  async createCategory(data: KbCategoryInput) {
    const [{ max }] = await db
      .select({ max: sql<number>`coalesce(max(${kbCategories.sortOrder}), 0)`.mapWith(Number) })
      .from(kbCategories);
    const [row] = await db
      .insert(kbCategories)
      .values({
        name: data.name.trim(),
        nameAr: data.nameAr?.trim() || null,
        description: data.description?.trim() ?? "",
        sortOrder: max + 1,
      })
      .returning();
    return row;
  },

  /** Rename / edit; article `category` text follows the new name (keeps search in sync). */
  async updateCategory(id: number, data: Partial<KbCategoryInput>) {
    return db.transaction(async (tx) => {
      const patch: Partial<typeof kbCategories.$inferInsert> = {};
      if (data.name !== undefined) patch.name = data.name.trim();
      if (data.nameAr !== undefined) patch.nameAr = data.nameAr?.trim() || null;
      if (data.description !== undefined) patch.description = data.description.trim();
      const [row] = await tx.update(kbCategories).set(patch).where(eq(kbCategories.id, id)).returning();
      if (row && patch.name) {
        await tx.update(kbArticles).set({ category: row.name }).where(eq(kbArticles.categoryId, id));
      }
      return row;
    });
  },

  /** Delete a category; its articles move to `moveTo` (required when it isn't empty). */
  async removeCategory(id: number, moveTo?: number) {
    return db.transaction(async (tx) => {
      if (moveTo) {
        const target = await tx.query.kbCategories.findFirst({ where: eq(kbCategories.id, moveTo) });
        if (!target) return false;
        await tx
          .update(kbArticles)
          .set({ categoryId: target.id, category: target.name, updatedAt: new Date() })
          .where(eq(kbArticles.categoryId, id));
      }
      await tx.delete(kbCategories).where(eq(kbCategories.id, id));
      return true;
    });
  },

  async categoryArticleCount(id: number) {
    const [row] = await db.select({ n: count() }).from(kbArticles).where(eq(kbArticles.categoryId, id));
    return Number(row.n);
  },
};
