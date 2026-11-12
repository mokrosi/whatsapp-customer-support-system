import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { kbArticles } from "@/server/db/schema";
import type { KbArticleDTO } from "@/types/api";

type Row = typeof kbArticles.$inferSelect;

const toDTO = (r: Pick<Row, keyof KbArticleDTO>): KbArticleDTO => ({
  id: r.id,
  title: r.title,
  category: r.category,
  content: r.content,
  isPublished: r.isPublished,
  alwaysInclude: r.alwaysInclude,
  updatedAt: r.updatedAt.toISOString(),
});

const columns = {
  id: kbArticles.id,
  title: kbArticles.title,
  category: kbArticles.category,
  content: kbArticles.content,
  isPublished: kbArticles.isPublished,
  alwaysInclude: kbArticles.alwaysInclude,
  updatedAt: kbArticles.updatedAt,
};

// Common words that would otherwise match every article.
const STOPWORDS = new Set(
  (
    "the a an and or but if of to in on at for from by with about as is are was were be been do does did " +
    "you your yours we our us i me my it its this that these those can could would should will shall may " +
    "please hi hello hey what when where which who how why there here have has had any some much many " +
    "في من على الى إلى عن مع هل ما ماذا متى وين كيف لماذا هذا هذه ذلك انا أنا انت أنت نحن هو هي لو او أو و يا"
  ).split(" "),
);

export type KbInput = Pick<KbArticleDTO, "title" | "category" | "content" | "isPublished" | "alwaysInclude">;

export const KbModel = {
  async list() {
    const rows = await db
      .select(columns)
      .from(kbArticles)
      .orderBy(asc(kbArticles.category), asc(kbArticles.title));
    return rows.map(toDTO);
  },

  async alwaysIncluded() {
    const rows = await db
      .select(columns)
      .from(kbArticles)
      .where(and(eq(kbArticles.isPublished, true), eq(kbArticles.alwaysInclude, true)));
    return rows.map(toDTO);
  },

  /**
   * Full-text search over published articles. Words are OR-ed so short customer
   * questions still match; falls back to ILIKE for scripts the parser splits poorly.
   */
  async search(query: string, limit = 4) {
    const words = query
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w))
      .slice(0, 12);
    if (!words.length) return [];
    const tsq = words.map((w) => `${w.replace(/'/g, "")}:*`).join(" | ");
    const rows = await db
      .select(columns)
      .from(kbArticles)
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
    const [row] = await db.insert(kbArticles).values({ ...data, updatedBy: userId }).returning(columns);
    return toDTO(row);
  },

  async update(id: number, data: Partial<KbInput>, userId: number) {
    const [row] = await db
      .update(kbArticles)
      .set({ ...data, updatedBy: userId, updatedAt: new Date() })
      .where(eq(kbArticles.id, id))
      .returning(columns);
    return row ? toDTO(row) : undefined;
  },

  async remove(id: number) {
    await db.delete(kbArticles).where(eq(kbArticles.id, id));
  },
};
