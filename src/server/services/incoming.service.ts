import { CustomerModel } from "@/server/models/customer.model";
import { MessageModel, toMessageDTO } from "@/server/models/message.model";
import { TicketEventModel } from "@/server/models/ticket-event.model";
import { TicketModel, type TicketRow } from "@/server/models/ticket.model";
import { DepartmentModel } from "@/server/models/department.model";
import type { MediaType } from "@/types/domain";
import { AiService } from "./ai/ai.service";
import { parseRating } from "./ai/intent";
import { DistributionService } from "./distribution.service";
import { postMessage } from "./outbound.service";
import { Realtime } from "./realtime.service";
import { customerText, detectLang, SettingsService } from "./settings.service";
import { TicketService } from "./ticket.service";
import { WelcomeService } from "./welcome.service";

export type IncomingMessage = {
  phone: string;
  name?: string | null;
  waJid?: string | null;
  /** WhatsApp message id — used to drop re-delivered events. */
  waMessageId: string;
  body: string;
  mediaType?: MediaType | null;
  mediaPath?: string | null;
  mediaMime?: string | null;
  simulated?: boolean;
  at?: Date;
};

// Serialize processing per customer so two fast messages can't open two tickets.
const g = globalThis as unknown as { __inboundQueue?: Map<string, Promise<unknown>> };
const queue: Map<string, Promise<unknown>> = (g.__inboundQueue ??= new Map());

export function handleIncoming(msg: IncomingMessage) {
  const key = msg.phone.replace(/\D/g, "");
  const prev = queue.get(key) ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(() => process(msg))
    .finally(() => {
      if (queue.get(key) === next) queue.delete(key);
    });
  queue.set(key, next);
  return next;
}

const preview = (m: IncomingMessage) =>
  (m.body || (m.mediaType ? `[${m.mediaType === "audio" ? "Voice note" : m.mediaType}]` : "")).slice(0, 140);

async function process(msg: IncomingMessage) {
  // Stage 1a — deduplicate by WhatsApp message id.
  if (await MessageModel.existsWaId(msg.waMessageId)) return { duplicate: true as const };

  const settings = await SettingsService.get();
  const customer = await CustomerModel.upsert({
    phone: msg.phone,
    name: msg.name,
    waJid: msg.waJid,
    isSimulated: msg.simulated,
  });

  // Stage 1b — find the ticket this message belongs to.
  let ticket = await TicketModel.findActiveByCustomer(customer.id);
  let isNew = false;
  let reopened = false;

  if (!ticket) {
    const since = new Date(Date.now() - settings.routing.reopenWindowHours * 3600_000);
    const recent = await TicketModel.findLastClosedSince(customer.id, since);

    // A bare 1–5 right after a closing survey is a rating, not a new conversation.
    const rating = recent?.ratingRequestedAt && recent.rating === null ? parseRating(msg.body) : null;
    if (recent && rating) {
      await saveRating(recent, rating, msg);
      return { ticketId: recent.id, rated: rating };
    }

    if (recent) {
      ticket = await reopen(recent);
      reopened = true;
    } else {
      ticket = await TicketModel.create({ customerId: customer.id, status: "bot_active" });
      await TicketEventModel.add(ticket.id, "created", { simulated: Boolean(msg.simulated) });
      isNew = true;
    }
  }

  // Stage 1c — store the message (unique wa id is the final dedupe guard).
  const at = msg.at ?? new Date();
  const row = await MessageModel.insert({
    ticketId: ticket.id,
    waMessageId: msg.waMessageId,
    kind: "message",
    senderType: "customer",
    body: msg.body,
    mediaType: msg.mediaType ?? null,
    mediaPath: msg.mediaPath ?? null,
    mediaMime: msg.mediaMime ?? null,
    createdAt: at,
  });
  if (!row) return { duplicate: true as const };

  ticket = (await TicketModel.update(ticket.id, {
    lastCustomerMessageAt: at,
    lastMessageAt: at,
    lastMessagePreview: preview(msg),
    unreadCount: ticket.unreadCount + 1,
    subject: ticket.subject ?? (msg.body ? msg.body.slice(0, 120) : null),
  }))!;

  Realtime.message(toMessageDTO(row));
  await Realtime.ticket(ticket.id);

  // Stage 2 — AI handling.
  if (ticket.status === "bot_active") {
    if (settings.ai.killSwitch) {
      await TicketService.escalate(ticket.id, "ai_disabled");
    } else if (msg.mediaType && msg.mediaType !== "sticker") {
      await TicketService.escalate(ticket.id, "media_received");
    } else if ((isNew || reopened) && (await WelcomeService.isEnabled())) {
      // First contact (or a returning customer starting a new conversation):
      // greet in their language and show the department menu.
      await WelcomeService.send(ticket, detectLang(msg.body), msg.body);
    } else if (WelcomeService.isMenuRequest(msg.body) && (await WelcomeService.isEnabled())) {
      await WelcomeService.send(ticket, ticket.botState?.lang ?? detectLang(msg.body), msg.body);
    } else if (
      (ticket.botState?.stage === "menu" ||
        // A bare menu number right after "Ask a question" still picks that option.
        (ticket.botState?.stage === "faq" && /^\s*[\d٠-٩]{1,2}\s*$/.test(msg.body))) &&
      (await WelcomeService.handleReply(ticket, msg.body))
    ) {
      // Routed to a department or switched to Q&A.
    } else {
      void AiService.respond(ticket.id);
    }
  }
  return { ticketId: ticket.id, isNew, reopened };
}

/**
 * Reopen a ticket closed within the reopen window. The AI answers first again
 * (even if a human handled it before); if it hands over, the previous agent is
 * preferred. With the kill switch on, it goes straight to the department queue.
 */
async function reopen(t: TicketRow): Promise<TicketRow> {
  const settings = await SettingsService.get();
  const toHuman = settings.ai.killSwitch;

  await TicketModel.update(t.id, {
    status: toHuman ? "queued" : "bot_active",
    closedAt: null,
    closedBy: null,
    resolvedByAi: false,
    ratingRequestedAt: null,
    reopenCount: t.reopenCount + 1,
    aiFailedAttempts: 0,
    botState: {},
    assignedTo: null,
    queuedAt: toHuman ? new Date() : null,
  });
  await TicketEventModel.add(t.id, "reopened", { toHuman, previousAgent: t.closedBy ?? t.assignedTo });
  await postMessage({
    ticketId: t.id,
    body: "Ticket reopened — customer wrote again",
    senderType: "system",
    kind: "event",
    meta: { event: "reopened" },
  });

  if (toHuman) {
    const dept = (t.departmentId && (await DepartmentModel.findById(t.departmentId))) || (await DepartmentModel.fallback());
    await DistributionService.routeToDepartment(t.id, dept.id, { preferUserId: t.closedBy ?? t.assignedTo ?? undefined });
  }
  return (await TicketModel.findById(t.id))!;
}

async function saveRating(t: TicketRow, rating: number, msg: IncomingMessage) {
  const row = await MessageModel.insert({
    ticketId: t.id,
    waMessageId: msg.waMessageId,
    kind: "message",
    senderType: "customer",
    body: msg.body,
  });
  await TicketModel.update(t.id, { rating });
  await TicketEventModel.add(t.id, "rated", { rating });
  if (row) Realtime.message(toMessageDTO(row));
  const settings = await SettingsService.get();
  await postMessage({
    ticketId: t.id,
    body: customerText(settings, "ratingThanksMessage", t.botState?.lang ?? detectLang(msg.body), { ticket: t.id }),
    senderType: "system",
  });
  await Realtime.ticket(t.id);
}
