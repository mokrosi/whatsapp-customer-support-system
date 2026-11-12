import type { NextRequest } from "next/server";
import { z } from "zod";
import { intParam, parseBody, requireUser } from "@/server/lib/http";
import { TicketModel, type TicketFilters } from "@/server/models/ticket.model";
import { TicketService } from "@/server/services/ticket.service";
import { TICKET_STATUSES, type TicketStatus } from "@/types/domain";
import type { SessionUser } from "@/types/api";

const isManager = (u: SessionUser) => u.role !== "agent";

/** Inbox tabs map to fixed filters relative to the current user. */
const INBOX_VIEWS = ["mine", "queue", "ai", "hold"] as const;

function inboxFilters(view: (typeof INBOX_VIEWS)[number], u: SessionUser): TicketFilters {
  const deptScope = isManager(u) ? undefined : u.departmentIds;
  switch (view) {
    case "mine":
      return { statuses: ["open"], assignedTo: u.id };
    case "queue":
      return { statuses: ["queued"], departmentIds: deptScope ?? undefined, limit: 200 };
    case "ai":
      return { statuses: ["bot_active"] };
    case "hold":
      return isManager(u)
        ? { statuses: ["on_hold"] }
        : { statuses: ["on_hold"], visibleTo: { userId: u.id, departmentIds: u.departmentIds } };
  }
}

const ReplySchema = z
  .object({
    body: z.string().max(4000).default(""),
    internal: z.boolean().default(false),
    templateId: z.number().int().optional(),
  })
  .refine((v) => v.templateId || v.body.trim(), "Message is empty");
const HoldSchema = z.object({ reason: z.string().min(1, "Hold reason is required"), keepAssigned: z.boolean() });
const TransferSchema = z
  .object({
    departmentId: z.number().int().nullish(),
    toUserId: z.number().int().nullish(),
    note: z.string().min(3, "Write a handoff note for your colleague"),
  })
  .refine((v) => v.departmentId || v.toUserId, "Choose a department or a colleague");
const ToAiSchema = z.object({ note: z.string().max(500).optional(), notifyCustomer: z.boolean().optional() });
const CloseSchema = z.object({ sendClosingMessage: z.boolean().optional() });

export const TicketsController = {
  /** GET /api/inbox — counts + lists for the four inbox tabs. */
  async inbox() {
    const user = await requireUser();
    const [mine, queue, ai, hold] = await Promise.all(
      INBOX_VIEWS.map((v) => TicketModel.list(inboxFilters(v, user))),
    );
    return { mine, queue, ai, hold };
  },

  /** GET /api/tickets — archive search. */
  async list(req: NextRequest) {
    const user = await requireUser();
    const q = req.nextUrl.searchParams;
    const statuses = (q.get("status")?.split(",").filter((s) => (TICKET_STATUSES as readonly string[]).includes(s)) ??
      []) as TicketStatus[];
    const assigned = q.get("assignedTo");
    const filters: TicketFilters = {
      statuses,
      departmentIds: q.get("department") ? [Number(q.get("department"))] : undefined,
      assignedTo: assigned === "none" ? "none" : assigned ? Number(assigned) : undefined,
      search: q.get("q") ?? undefined,
      from: q.get("from") ? new Date(q.get("from")!) : undefined,
      to: q.get("to") ? new Date(`${q.get("to")}T23:59:59`) : undefined,
      visibleTo: isManager(user) ? undefined : { userId: user.id, departmentIds: user.departmentIds },
      limit: Math.min(Number(q.get("limit") ?? 50), 200),
      offset: Number(q.get("offset") ?? 0),
    };
    const [rows, total] = await Promise.all([TicketModel.list(filters), TicketModel.count(filters)]);
    return { rows, total };
  },

  async detail(_req: NextRequest, p: Record<string, string>) {
    const user = await requireUser();
    return TicketService.getDetail(intParam(p.id), user);
  },

  async markRead(_req: NextRequest, p: Record<string, string>) {
    await TicketService.markRead(intParam(p.id), await requireUser());
  },

  async reply(req: NextRequest, p: Record<string, string>) {
    const user = await requireUser();
    return TicketService.reply(intParam(p.id), user, await parseBody(req, ReplySchema));
  },

  async takeOver(_req: NextRequest, p: Record<string, string>) {
    await TicketService.takeOver(intParam(p.id), await requireUser());
  },

  async claim(_req: NextRequest, p: Record<string, string>) {
    await TicketService.claim(intParam(p.id), await requireUser());
  },

  async hold(req: NextRequest, p: Record<string, string>) {
    const user = await requireUser();
    await TicketService.hold(intParam(p.id), user, await parseBody(req, HoldSchema));
  },

  async resume(_req: NextRequest, p: Record<string, string>) {
    await TicketService.resume(intParam(p.id), await requireUser());
  },

  async transfer(req: NextRequest, p: Record<string, string>) {
    const user = await requireUser();
    await TicketService.transfer(intParam(p.id), user, await parseBody(req, TransferSchema));
  },

  /** Hand the chat back to the AI assistant. */
  async transferToAi(req: NextRequest, p: Record<string, string>) {
    const user = await requireUser();
    const body = await parseBody(req, ToAiSchema).catch(() => ({}) as z.infer<typeof ToAiSchema>);
    await TicketService.transferToAi(intParam(p.id), user, body);
  },

  /** Supervisor force-reassign. */
  async reassign(req: NextRequest, p: Record<string, string>) {
    const user = await requireUser(["admin", "supervisor"]);
    await TicketService.transfer(intParam(p.id), user, await parseBody(req, TransferSchema), "reassigned");
  },

  async close(req: NextRequest, p: Record<string, string>) {
    const user = await requireUser();
    const body = await parseBody(req, CloseSchema).catch(() => ({}) as z.infer<typeof CloseSchema>);
    await TicketService.close(intParam(p.id), user, body);
  },
};
