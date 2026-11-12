import type { NextRequest } from "next/server";
import { z } from "zod";
import { badRequest, conflict, notFound } from "@/server/lib/errors";
import { intParam, MANAGERS, parseBody, requireUser } from "@/server/lib/http";
import { KbModel } from "@/server/models/kb.model";
import { QuickReplyModel } from "@/server/models/quick-reply.model";

const QuickReplySchema = z.object({
  shortcut: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Shortcut: lowercase letters, numbers and dashes only"),
  title: z.string().min(2).max(120),
  body: z.string().min(2).max(4000),
  bodyAr: z.string().max(4000).nullish().transform((v) => (v?.trim() ? v : null)),
});

const KbSchema = z.object({
  title: z.string().trim().min(2).max(200),
  categoryId: z.number().int().positive(),
  content: z.string().trim().min(2).max(20_000),
  isPublished: z.boolean().default(true),
  alwaysInclude: z.boolean().default(false),
});

const KbCategorySchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  nameAr: z.string().trim().max(60).nullish(),
  description: z.string().trim().max(200).optional(),
});

/** Quick replies and the knowledge base. */
export const ContentController = {
  // ── Quick replies & templates ──
  async listQuickReplies() {
    await requireUser();
    return QuickReplyModel.list();
  },
  async createQuickReply(req: NextRequest) {
    const user = await requireUser(MANAGERS);
    return QuickReplyModel.create(await parseBody(req, QuickReplySchema), user.id);
  },
  async updateQuickReply(req: NextRequest, p: Record<string, string>) {
    await requireUser(MANAGERS);
    const row = await QuickReplyModel.update(intParam(p.id), await parseBody(req, QuickReplySchema.partial()));
    if (!row) throw notFound();
    return row;
  },
  async deleteQuickReply(_req: NextRequest, p: Record<string, string>) {
    await requireUser(MANAGERS);
    await QuickReplyModel.remove(intParam(p.id));
  },

  // ── Knowledge base: articles ──
  async listKb(req: NextRequest) {
    await requireUser();
    const q = req.nextUrl.searchParams.get("q");
    return q ? KbModel.search(q, 20) : KbModel.list();
  },
  async createKb(req: NextRequest) {
    const user = await requireUser(MANAGERS);
    const row = await KbModel.create(await parseBody(req, KbSchema), user.id);
    if (!row) throw badRequest("Category not found");
    return row;
  },
  async updateKb(req: NextRequest, p: Record<string, string>) {
    const user = await requireUser(MANAGERS);
    const row = await KbModel.update(intParam(p.id), await parseBody(req, KbSchema.partial()), user.id);
    if (!row) throw notFound();
    return row;
  },
  async deleteKb(_req: NextRequest, p: Record<string, string>) {
    await requireUser(MANAGERS);
    await KbModel.remove(intParam(p.id));
  },

  // ── Knowledge base: categories ──
  async listKbCategories() {
    await requireUser();
    return KbModel.listCategories();
  },
  async createKbCategory(req: NextRequest) {
    await requireUser(MANAGERS);
    const data = await parseBody(req, KbCategorySchema);
    if (await KbModel.findCategoryByName(data.name)) throw conflict("A category with this name already exists", "category_exists");
    return KbModel.createCategory(data);
  },
  async updateKbCategory(req: NextRequest, p: Record<string, string>) {
    await requireUser(MANAGERS);
    const id = intParam(p.id);
    const data = await parseBody(req, KbCategorySchema.partial());
    if (data.name) {
      const clash = await KbModel.findCategoryByName(data.name);
      if (clash && clash.id !== id) throw conflict("A category with this name already exists", "category_exists");
    }
    const row = await KbModel.updateCategory(id, data);
    if (!row) throw notFound();
    return row;
  },
  /** DELETE ?moveTo=<categoryId> — required when the category still has articles. */
  async deleteKbCategory(req: NextRequest, p: Record<string, string>) {
    await requireUser(MANAGERS);
    const id = intParam(p.id);
    const moveTo = Number(req.nextUrl.searchParams.get("moveTo")) || undefined;
    if (moveTo === id) throw badRequest("Choose a different category");
    if (!moveTo && (await KbModel.categoryArticleCount(id)) > 0) {
      throw conflict("Move this category's articles to another category first", "category_not_empty");
    }
    if (!(await KbModel.removeCategory(id, moveTo))) throw badRequest("Target category not found");
  },
};
