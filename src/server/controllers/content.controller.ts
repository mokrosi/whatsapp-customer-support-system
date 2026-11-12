import type { NextRequest } from "next/server";
import { z } from "zod";
import { notFound } from "@/server/lib/errors";
import { intParam, MANAGERS, parseBody, requireUser } from "@/server/lib/http";
import { KbModel } from "@/server/models/kb.model";
import { OrderModel } from "@/server/models/order.model";
import { QuickReplyModel } from "@/server/models/quick-reply.model";

const QuickReplySchema = z.object({
  kind: z.enum(["quick_reply", "template"]),
  shortcut: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Shortcut: lowercase letters, numbers and dashes only"),
  title: z.string().min(2).max(120),
  body: z.string().min(2).max(4000),
});

const KbSchema = z.object({
  title: z.string().min(2).max(200),
  category: z.string().min(1).max(60),
  content: z.string().min(2).max(20_000),
  isPublished: z.boolean().default(true),
  alwaysInclude: z.boolean().default(false),
});

/** Quick replies, knowledge base and the mock order system. */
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

  // ── Knowledge base ──
  async listKb(req: NextRequest) {
    await requireUser();
    const q = req.nextUrl.searchParams.get("q");
    return q ? KbModel.search(q, 20) : KbModel.list();
  },
  async createKb(req: NextRequest) {
    const user = await requireUser(MANAGERS);
    return KbModel.create(await parseBody(req, KbSchema), user.id);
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

  // ── Mock orders ──
  async listOrders() {
    await requireUser();
    return OrderModel.list();
  },
  async updateOrder(req: NextRequest, p: Record<string, string>) {
    await requireUser(MANAGERS);
    const data = await parseBody(
      req,
      z.object({ status: z.string().min(1).optional(), eta: z.string().nullish(), deliveryAddress: z.string().nullish() }),
    );
    return OrderModel.update(intParam(p.id), data);
  },
};
