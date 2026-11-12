import { CustomerModel } from "@/server/models/customer.model";
import { DepartmentModel } from "@/server/models/department.model";
import { MessageModel } from "@/server/models/message.model";
import { OrderModel } from "@/server/models/order.model";
import { QuickReplyModel } from "@/server/models/quick-reply.model";
import { TicketEventModel } from "@/server/models/ticket-event.model";
import { TicketModel, type TicketRow } from "@/server/models/ticket.model";
import { UserModel } from "@/server/models/user.model";
import { badRequest, conflict, forbidden, notFound } from "@/server/lib/errors";
import type { MessageMeta } from "@/server/db/schema";
import type { SessionUser, TicketDetail } from "@/types/api";
import { WHATSAPP_WINDOW_HOURS, type EscalationReason } from "@/types/domain";
import { buildHandoff } from "./ai/summary.service";
import { BusinessHoursService } from "./business-hours.service";
import { DistributionService } from "./distribution.service";
import { postMessage } from "./outbound.service";
import { Realtime } from "./realtime.service";
import { customerText, detectLang, fillTemplate, localized, SettingsService, type Lang } from "./settings.service";

const isManager = (u: SessionUser) => u.role === "admin" || u.role === "supervisor";

async function load(ticketId: number) {
  const t = await TicketModel.findById(ticketId);
  if (!t) throw notFound(`Ticket #${ticketId} not found`);
  return t;
}

function canView(u: SessionUser, t: TicketRow) {
  return (
    isManager(u) ||
    t.assignedTo === u.id ||
    t.status === "bot_active" ||
    (t.departmentId !== null && u.departmentIds.includes(t.departmentId))
  );
}

function assertOwnerOrManager(u: SessionUser, t: TicketRow) {
  if (t.assignedTo !== u.id && !isManager(u)) {
    throw forbidden("Only the assigned staff member or a supervisor can do this.", "not_owner");
  }
}

function windowExpired(t: Pick<TicketRow, "lastCustomerMessageAt">) {
  if (!t.lastCustomerMessageAt) return false;
  return Date.now() - t.lastCustomerMessageAt.getTime() > WHATSAPP_WINDOW_HOURS * 3600_000;
}

/** Language for customer-facing texts: the welcome choice, else their latest message. */
async function customerLang(t: TicketRow): Promise<Lang> {
  if (t.botState?.lang) return t.botState.lang;
  const recent = await MessageModel.recentConversation(t.id, 10);
  const last = [...recent].reverse().find((m) => m.senderType === "customer" && m.body);
  return detectLang(last?.body);
}

/** Lifecycle line in the transcript. `body` is the English fallback; `meta` lets the UI translate it. */
async function systemNote(ticketId: number, body: string, meta: MessageMeta, actorId?: number) {
  await postMessage({ ticketId, body, senderType: actorId ? "staff" : "system", senderUserId: actorId, kind: "event", meta });
}

export const TicketService = {
  canView,

  async getDetail(ticketId: number, user: SessionUser): Promise<TicketDetail> {
    const t = await load(ticketId);
    if (!canView(user, t)) throw forbidden("This ticket is outside your departments.", "outside_department");
    const [item, messages, events, customer] = await Promise.all([
      TicketModel.getListItem(ticketId),
      MessageModel.listByTicket(ticketId),
      TicketEventModel.listByTicket(ticketId),
      CustomerModel.findById(t.customerId),
    ]);
    const orders = customer ? await OrderModel.listByPhone(customer.phone) : [];
    return {
      ...item!,
      handoffSummary: t.handoffSummary ?? null,
      aiFailedAttempts: t.aiFailedAttempts,
      reopenCount: t.reopenCount,
      messages,
      orders,
      events,
    };
  },

  async markRead(ticketId: number, user: SessionUser) {
    const t = await load(ticketId);
    if (t.assignedTo === user.id && t.unreadCount > 0) {
      await TicketModel.update(ticketId, { unreadCount: 0 });
      await Realtime.ticket(ticketId);
    }
  },

  /**
   * AI → human handoff. Pins the summary, picks the department, distributes,
   * and tells the customer (with an out-of-hours notice when closed).
   */
  async escalate(
    ticketId: number,
    reason: EscalationReason,
    opts: { departmentSlug?: string | null; note?: string } = {},
  ) {
    const ticket = await load(ticketId);
    if (ticket.status !== "bot_active") return;

    const handoff = await buildHandoff(ticketId, reason, opts.note);
    const department =
      (opts.departmentSlug && (await DepartmentModel.findBySlug(opts.departmentSlug))) ||
      (await DepartmentModel.findBySlug(handoff.department)) ||
      (await DepartmentModel.fallback());

    // Only one escalation wins if two triggers race.
    const updated = await TicketModel.compareAndSet(ticketId, ["bot_active"], {
      status: "queued",
      escalationReason: reason,
      escalatedAt: new Date(),
      queuedAt: new Date(),
      departmentId: department.id,
      handoffSummary: { wants: handoff.wants, orderNumber: handoff.orderNumber, reason: handoff.reason },
      subject: ticket.subject ?? handoff.wants.slice(0, 120),
    });
    if (!updated) return;

    await TicketEventModel.add(ticketId, "escalated", { reason, department: department.slug });
    await systemNote(ticketId, `Escalated to ${department.name}: ${handoff.reason}`, {
      event: "escalated",
      vars: { department: department.name, departmentSlug: department.slug, reason, note: opts.note ?? null },
    });

    const settings = await SettingsService.get();
    const { businessHours } = settings;
    const lang = await customerLang(ticket);
    if (reason !== "ai_disabled") {
      await postMessage({ ticketId, body: customerText(settings, "handoffMessage", lang, { ticket: ticketId }), senderType: "system" });
    }
    if (!BusinessHoursService.isOpen(businessHours)) {
      await postMessage({
        ticketId,
        senderType: "system",
        body: fillTemplate(
          lang === "ar" && businessHours.outOfHoursMessageAr ? businessHours.outOfHoursMessageAr : businessHours.outOfHoursMessage,
          {
            hours: BusinessHoursService.describe(businessHours, lang),
            ticket: ticketId,
            agent: localized(settings.messaging, "agentName", lang),
            company: settings.messaging.companyName,
          },
        ),
      });
    }

    await DistributionService.routeToDepartment(ticketId, department.id, {
      preferUserId: (await TicketEventModel.lastAgent(ticketId)) ?? undefined,
    });
  },

  /** Staff presses "Take Over" while the AI is chatting. */
  async takeOver(ticketId: number, user: SessionUser) {
    const updated = await TicketModel.compareAndSet(ticketId, ["bot_active"], {
      status: "open",
      assignedTo: user.id,
      assignedAt: new Date(),
      firstAssignedAt: new Date(),
      escalatedAt: new Date(),
      escalationReason: "manual_takeover",
      humanInvolved: true,
      queuedAt: null,
    });
    if (!updated) {
      const t = await load(ticketId);
      const owner = t.assignedTo ? await UserModel.findById(t.assignedTo) : null;
      throw conflict(
        owner ? `${owner.name} already took over this conversation.` : "The AI is no longer handling this conversation.",
        owner ? "already_claimed" : "not_waiting",
        { assignee: owner ? { id: owner.id, name: owner.name } : null },
      );
    }
    await TicketEventModel.add(ticketId, "taken_over", {}, user.id);
    await systemNote(ticketId, `${user.name} took over from the AI`, { event: "taken_over", vars: { name: user.name } });
    await Realtime.ticket(ticketId);
    await Realtime.staff();

    // Pin the summary in the background; adopt its department if none yet.
    void buildHandoff(ticketId, "manual_takeover").then(async (h) => {
      const dept =
        (user.departmentIds[0] && (await DepartmentModel.findById(user.departmentIds[0]))) ||
        (await DepartmentModel.findBySlug(h.department)) ||
        (await DepartmentModel.fallback());
      const t = await TicketModel.findById(ticketId);
      await TicketModel.update(ticketId, {
        handoffSummary: { wants: h.wants, orderNumber: h.orderNumber, reason: h.reason },
        departmentId: t?.departmentId ?? dept.id,
        subject: t?.subject ?? h.wants.slice(0, 120),
      });
      await Realtime.ticket(ticketId);
    });
  },

  /** Claim a queued (or released on-hold) ticket. First click wins. */
  async claim(ticketId: number, user: SessionUser) {
    const t = await load(ticketId);
    if (!canView(user, t)) throw forbidden("This ticket is outside your departments.", "outside_department");
    if (user.role === "agent") {
      const open = await TicketModel.openCountFor(user.id);
      const me = await UserModel.findById(user.id);
      if (me && open >= me.maxChats) {
        throw conflict(`You already have ${open}/${me.maxChats} open chats. Close or hold one first.`, "at_capacity", {
          open,
          max: me.maxChats,
        });
      }
    }
    const now = new Date();
    const updated = await TicketModel.compareAndSet(
      ticketId,
      ["queued", "on_hold"],
      {
        status: "open",
        assignedTo: user.id,
        assignedAt: now,
        firstAssignedAt: t.firstAssignedAt ?? now,
        humanInvolved: true,
        queuedAt: null,
        holdReason: null,
        holdKeepAssigned: null,
      },
      { requireUnassigned: true },
    );
    if (!updated) {
      const fresh = await load(ticketId);
      const owner = fresh.assignedTo ? await UserModel.findById(fresh.assignedTo) : null;
      throw conflict(
        owner ? `${owner.name} already claimed ticket #${ticketId}.` : `Ticket #${ticketId} is no longer waiting.`,
        owner ? "already_claimed" : "not_waiting",
        { assignee: owner ? { id: owner.id, name: owner.name } : null },
      );
    }
    await TicketEventModel.add(ticketId, "claimed", {}, user.id);
    await Realtime.ticket(ticketId);
    await Realtime.staff();
  },

  async reply(
    ticketId: number,
    user: SessionUser,
    input: { body: string; internal: boolean; templateId?: number },
  ) {
    const t = await load(ticketId);
    if (!canView(user, t)) throw forbidden();
    let body = input.body.trim();
    if (input.templateId) {
      const template = await QuickReplyModel.findById(input.templateId);
      if (!template || template.kind !== "template") throw badRequest("Template not found.");
      body = template.body;
    }
    if (!body) throw badRequest("Message is empty.");

    if (input.internal) {
      return postMessage({ ticketId, body, senderType: "staff", senderUserId: user.id, kind: "internal_note" });
    }
    if (t.status === "bot_active") throw conflict("Take over from the AI before replying.", "bot_active");
    if (t.status === "closed") throw conflict("This ticket is closed.", "closed");
    if (t.status === "queued" || !t.assignedTo) throw conflict("Claim the ticket before replying.", "unassigned");
    assertOwnerOrManager(user, t);
    if (windowExpired(t) && !input.templateId) {
      throw conflict(
        "More than 24 hours since the customer's last message. Send an approved template instead.",
        "window_expired",
      );
    }
    return postMessage({ ticketId, body, senderType: "staff", senderUserId: user.id });
  },

  async hold(ticketId: number, user: SessionUser, input: { reason: string; keepAssigned: boolean }) {
    const t = await load(ticketId);
    assertOwnerOrManager(user, t);
    if (t.status !== "open") throw conflict("Only open tickets can be put on hold.", "not_open");
    if (!input.reason.trim()) throw badRequest("A hold reason is required.");
    const previousOwner = t.assignedTo;
    await TicketModel.update(ticketId, {
      status: "on_hold",
      holdReason: input.reason.trim(),
      holdKeepAssigned: input.keepAssigned,
      assignedTo: input.keepAssigned ? t.assignedTo : null,
    });
    await TicketEventModel.add(ticketId, "on_hold", input, user.id);
    await systemNote(
      ticketId,
      `On hold (${input.keepAssigned ? "kept by owner" : "released to queue"}): ${input.reason.trim()}`,
      { event: "on_hold", vars: { kept: input.keepAssigned, reason: input.reason.trim(), name: user.name } },
      user.id,
    );
    await Realtime.ticket(ticketId);
    await DistributionService.drainQueue(previousOwner ?? undefined);
  },

  async resume(ticketId: number, user: SessionUser) {
    const t = await load(ticketId);
    if (t.status !== "on_hold") throw conflict("Ticket is not on hold.", "not_on_hold");
    if (t.assignedTo && t.assignedTo !== user.id && !isManager(user)) {
      throw forbidden("This ticket is held by a colleague.", "held_by_colleague");
    }
    if (!t.assignedTo) return this.claim(ticketId, user);
    await TicketModel.update(ticketId, { status: "open", holdReason: null, holdKeepAssigned: null });
    await TicketEventModel.add(ticketId, "resumed", {}, user.id);
    await systemNote(ticketId, "Resumed from hold", { event: "resumed", vars: { name: user.name } }, user.id);
    await Realtime.ticket(ticketId);
    await Realtime.staff();
  },

  /**
   * Hand the conversation back to the AI. The ticket leaves the agent's list,
   * the AI answers the customer's next message, and a later escalation prefers
   * the same agent again.
   */
  async transferToAi(ticketId: number, user: SessionUser, input: { note?: string; notifyCustomer?: boolean } = {}) {
    const t = await load(ticketId);
    if (t.status === "bot_active") return;
    if (t.status === "closed") throw conflict("Closed tickets cannot be transferred.", "closed");
    if (t.assignedTo && t.assignedTo !== user.id && !isManager(user)) assertOwnerOrManager(user, t);
    if (!t.assignedTo && !isManager(user) && !(t.departmentId && user.departmentIds.includes(t.departmentId))) {
      throw forbidden("This ticket is outside your departments.", "outside_department");
    }
    const settings = await SettingsService.get();
    if (settings.ai.killSwitch) throw conflict("The AI is switched off (kill switch).", "ai_disabled");

    const previousOwner = t.assignedTo;
    const updated = await TicketModel.compareAndSet(ticketId, ["queued", "open", "on_hold"], {
      status: "bot_active",
      assignedTo: null,
      queuedAt: null,
      holdReason: null,
      holdKeepAssigned: null,
      aiFailedAttempts: 0,
      // Keep the customer's language; drop any half-finished menu / verification state.
      botState: t.botState?.lang ? { lang: t.botState.lang } : {},
    });
    if (!updated) throw conflict("This ticket changed meanwhile — refresh and try again.", "not_waiting");

    const note = input.note?.trim();
    await postMessage({
      ticketId,
      body: note ? `Transferred to the AI assistant: ${note}` : "Transferred to the AI assistant",
      senderType: "staff",
      senderUserId: user.id,
      kind: "internal_note",
      meta: { event: "to_ai", vars: { note: note ?? null, name: user.name } },
    });
    await TicketEventModel.add(ticketId, "to_ai", { from: previousOwner, note: note ?? null }, user.id);

    if (input.notifyCustomer !== false) {
      await postMessage({
        ticketId,
        body: customerText(settings, "backToAiMessage", await customerLang(t)),
        senderType: "ai",
      });
    }
    await Realtime.ticket(ticketId);
    await Realtime.staff();
    await DistributionService.drainQueue(previousOwner ?? undefined);
  },

  async transfer(
    ticketId: number,
    user: SessionUser,
    input: { departmentId?: number | null; toUserId?: number | null; note: string },
    eventType: "transferred" | "reassigned" = "transferred",
  ) {
    const t = await load(ticketId);
    if (eventType === "reassigned" && !isManager(user)) throw forbidden();
    if (eventType === "transferred") assertOwnerOrManager(user, t);
    if (t.status === "closed") throw conflict("Closed tickets cannot be transferred.", "closed");
    if (!input.note?.trim()) throw badRequest("A handoff note is required.");
    if (!input.departmentId && !input.toUserId) throw badRequest("Choose a department or a colleague.");

    const previousOwner = t.assignedTo;
    const target = input.toUserId ? await UserModel.findById(input.toUserId) : null;
    const dept = input.departmentId ? await DepartmentModel.findById(input.departmentId) : null;
    if (input.toUserId && !target) throw badRequest("Colleague not found.");
    if (input.departmentId && !dept) throw badRequest("Department not found.");

    const label = target ? target.name : dept!.name;
    await postMessage({
      ticketId,
      body: `${eventType === "reassigned" ? "Reassigned" : "Transferred"} to ${label}: ${input.note.trim()}`,
      senderType: "staff",
      senderUserId: user.id,
      kind: "internal_note",
      meta: { event: eventType, vars: { target: label, note: input.note.trim() } },
    });
    await TicketEventModel.add(
      ticketId,
      eventType,
      { from: previousOwner, toUserId: input.toUserId ?? null, departmentId: input.departmentId ?? null },
      user.id,
    );

    if (t.status === "bot_active") {
      await TicketModel.update(ticketId, { humanInvolved: true, escalatedAt: new Date(), escalationReason: "manual_takeover" });
    }
    if (target) {
      if (dept) await TicketModel.update(ticketId, { departmentId: dept.id });
      await DistributionService.assignTo(ticketId, target.id, user.id, eventType);
    } else {
      await TicketModel.update(ticketId, { assignedTo: null, status: "queued", queuedAt: new Date() });
      await DistributionService.routeToDepartment(ticketId, dept!.id, {
        actorUserId: user.id,
        excludeUserId: previousOwner ?? undefined,
      });
    }
    if (previousOwner) await DistributionService.drainQueue(previousOwner);
  },

  async close(ticketId: number, user: SessionUser | null, input: { sendClosingMessage?: boolean } = {}) {
    const t = await load(ticketId);
    if (user) {
      if (t.status === "bot_active") {
        if (!isManager(user)) throw forbidden("Take over before closing an AI conversation.", "bot_active");
      } else {
        assertOwnerOrManager(user, t);
      }
    }
    if (t.status === "closed") return;

    const settings = await SettingsService.get();
    const sendRating = input.sendClosingMessage ?? settings.messaging.sendClosingMessage;
    const now = new Date();
    const updated = await TicketModel.compareAndSet(ticketId, ["bot_active", "queued", "open", "on_hold"], {
      status: "closed",
      closedAt: now,
      closedBy: user?.id ?? null,
      resolvedByAi: !t.humanInvolved && !user,
      ratingRequestedAt: sendRating && !windowExpired(t) ? now : null,
      // A new survey replaces any earlier rating so the next 1–5 reply is captured.
      ...(sendRating && !windowExpired(t) ? { rating: null } : {}),
      unreadCount: 0,
      queuedAt: null,
    });
    if (!updated) return;
    await TicketEventModel.add(ticketId, user ? "closed" : "auto_closed", { sendRating }, user?.id ?? null);
    await systemNote(
      ticketId,
      user ? `Closed by ${user.name}` : "Closed automatically (resolved by AI)",
      user ? { event: "closed", vars: { name: user.name } } : { event: "auto_closed" },
    );
    if (sendRating && !windowExpired(t)) {
      await postMessage({
        ticketId,
        senderType: "system",
        body: customerText(settings, "closingMessage", await customerLang(t), { ticket: ticketId }),
      });
    }
    await Realtime.ticket(ticketId);
    await DistributionService.drainQueue(t.assignedTo ?? undefined);
  },
};
