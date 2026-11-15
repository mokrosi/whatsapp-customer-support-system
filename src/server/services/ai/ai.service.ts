import { CustomerModel } from "@/server/models/customer.model";
import { MessageModel } from "@/server/models/message.model";
import { TicketModel, type TicketRow } from "@/server/models/ticket.model";
import type { EscalationReason } from "@/types/domain";
import type { AppSettings } from "@/types/settings";
import { postMessage } from "../outbound.service";
import { Realtime } from "../realtime.service";
import { SettingsService } from "../settings.service";
import { TicketService } from "../ticket.service";
import { guessDepartment, isComplaint, wantsHuman } from "./intent";
import { claimsTransfer, formatForWhatsApp, stripStrayLead } from "./whatsapp-format";
import { screenInput, screenOutput } from "./guardrails";
import { AiHealthStore } from "./ai-health";
import { detectLang } from "../settings.service";
import { buildSystemPrompt } from "./prompt";
import { getProvider, type ChatMessage, type ChatProvider } from "./providers";
import { ruleBasedReply, type BotDecision } from "./rule-based.bot";
import { runDataTool, TOOL_DEFINITIONS } from "./tools";

const MAX_STEPS = 6;

// One AI run per ticket at a time (customers often send several messages quickly).
const g = globalThis as unknown as { __aiQueue?: Map<number, Promise<void>> };
const queue: Map<number, Promise<void>> = (g.__aiQueue ??= new Map());

export const AiService = {
  /** Queue an AI turn for a bot-active ticket. */
  respond(ticketId: number) {
    const prev = queue.get(ticketId) ?? Promise.resolve();
    const next = prev
      .then(() => runTurn(ticketId))
      .catch((err: unknown) => console.error(`[ai] ticket #${ticketId} failed`, err))
      .finally(() => {
        if (queue.get(ticketId) === next) queue.delete(ticketId);
      });
    queue.set(ticketId, next);
    return next;
  },

  /** Used by Settings → "Test connection". */
  async testConnection(cfg: AppSettings["ai"]) {
    const provider = getProvider(cfg);
    if (!provider) throw new Error("Base URL and model are required.");
    const started = Date.now();
    const res = await provider.chat({
      messages: [{ role: "user", content: "Reply with the single word: ready" }],
      maxTokens: 20,
      temperature: 0,
    });
    return { reply: res.content ?? "", latencyMs: Date.now() - started, provider: provider.name };
  },
};

async function runTurn(ticketId: number) {
  const ticket = await TicketModel.findById(ticketId);
  if (!ticket || ticket.status !== "bot_active") return; // a human may have taken over meanwhile

  const settings = await SettingsService.get();
  if (settings.ai.killSwitch) return TicketService.escalate(ticketId, "ai_disabled");

  const customer = await CustomerModel.findById(ticket.customerId);
  if (!customer) return;

  const history = await MessageModel.recentConversation(ticketId, 20);
  const lastCustomer = [...history].reverse().find((m) => m.senderType === "customer");
  const lastText = lastCustomer?.body ?? "";

  // Hard rules first — no model judgement needed.
  if (wantsHuman(lastText)) return TicketService.escalate(ticketId, "customer_request");
  if (isComplaint(lastText)) return TicketService.escalate(ticketId, "complaint");

  // Reply language: the latest message's own language ("Speak English" in an
  // Arabic chat gets English); a bare "1" or "ok" keeps the conversation's.
  const convoLang =
    ticket.botState?.lang ??
    (history.some((m) => m.senderType === "customer" && /[؀-ۿ]/.test(m.body)) ? "ar" : detectLang(lastText));
  const lang = /[؀-ۿ]/.test(lastText)
    ? "ar"
    : (lastText.match(/[a-z]{2,}/gi)?.length ?? 0) >= 2
      ? "en"
      : convoLang;

  // Guardrail 1: jailbreak / off-topic requests never reach the model.
  const blocked = screenInput(lastText, lang);
  if (blocked) {
    console.warn(`[ai] ticket #${ticketId} blocked input (${blocked.kind})`);
    await postMessage({ ticketId, body: blocked.reply, senderType: "ai" });
    return;
  }

  const provider = getProvider(settings.ai);
  const offline = () => ruleBasedReply(lastText, { ticket, customerPhone: customer.phone, settings, lang });
  let decision: BotDecision;
  if (!provider) {
    decision = await offline();
  } else {
    try {
      decision = await modelDecision(provider, settings, ticket, customer, history);
      AiHealthStore.ok();
    } catch (first) {
      const msg = (first as Error).message;
      // A rate/quota limit won't clear in a second — don't burn another request.
      const quota = /\b429\b|rate limit|quota|credits/i.test(msg);
      console.warn(`[ai] model error${quota ? " (rate/quota limit)" : ", retrying once"}:`, msg);
      try {
        if (quota) throw first;
        decision = await modelDecision(provider, settings, ticket, customer, history);
        AiHealthStore.ok();
      } catch (second) {
        // Keep the customer with the assistant: the offline bot answers this turn
        // (it still escalates after repeated misunderstandings).
        AiHealthStore.error((second as Error).message);
        console.error("[ai] model failed, using the offline bot for this turn:", (second as Error).message);
        decision = await offline();
      }
    }
  }

  // Re-check: a staff member may have taken over while the model was thinking.
  const fresh = await TicketModel.findById(ticketId);
  if (!fresh || fresh.status !== "bot_active") return;

  await applyDecision(fresh, decision, settings);
}

async function applyDecision(ticket: TicketRow, d: BotDecision, settings: AppSettings) {
  if (d.type === "escalate") {
    return TicketService.escalate(ticket.id, d.reason as EscalationReason, {
      departmentSlug: d.department,
      note: d.note,
    });
  }
  if (d.type === "close") {
    await postMessage({ ticketId: ticket.id, body: d.goodbye, senderType: "ai" });
    return TicketService.close(ticket.id, null, { sendClosingMessage: false });
  }

  // Safety net: the model *said* it is transferring but didn't call the tool.
  if (claimsTransfer(d.message)) {
    const recent = await MessageModel.recentConversation(ticket.id, 6);
    const customerText = recent.filter((m) => m.senderType === "customer").map((m) => m.body).join(" ");
    return TicketService.escalate(ticket.id, "customer_request", { departmentSlug: guessDepartment(`${customerText} ${d.message}`) });
  }

  const failed = d.understood ? 0 : ticket.aiFailedAttempts + 1;
  if (failed >= settings.ai.maxFailedAttempts) {
    await TicketModel.update(ticket.id, { aiFailedAttempts: failed });
    return TicketService.escalate(ticket.id, "ai_unresolved");
  }
  await TicketModel.update(ticket.id, {
    aiFailedAttempts: failed,
    ...(d.botState ? { botState: d.botState } : {}),
  });
  // Guardrail 2: never send code or leaked internals.
  const leak = screenOutput(d.message, ticket.botState?.lang ?? detectLang(d.message));
  if (leak) console.warn(`[ai] ticket #${ticket.id} blocked output (${leak.kind})`);
  await postMessage({ ticketId: ticket.id, body: leak ? leak.reply : formatForWhatsApp(d.message), senderType: "ai" });
  await Realtime.ticket(ticket.id);
}

async function modelDecision(
  provider: ChatProvider,
  settings: AppSettings,
  ticket: TicketRow,
  customer: { phone: string; name: string | null },
  history: Awaited<ReturnType<typeof MessageModel.recentConversation>>,
): Promise<BotDecision> {
  const messages: ChatMessage[] = [
    { role: "system", content: await buildSystemPrompt(settings, customer) },
    ...history.map<ChatMessage>((m) =>
      m.senderType === "customer"
        ? { role: "user", content: m.body || `[customer sent ${m.mediaType ?? "media"}]` }
        : { role: "assistant", content: stripStrayLead(m.body) },
    ),
  ];
  const customerText = history.filter((m) => m.senderType === "customer").map((m) => m.body).join("\n");

  for (let step = 0; step < MAX_STEPS; step++) {
    const res = await provider.chat({ messages, tools: TOOL_DEFINITIONS });

    if (!res.toolCalls.length) {
      const text = res.content?.trim();
      if (!text) return { type: "reply", understood: false, message: fallbackText(customerText) };
      return { type: "reply", understood: true, message: text };
    }

    messages.push({ role: "assistant", content: res.content, toolCalls: res.toolCalls });

    for (const call of res.toolCalls) {
      const a = call.arguments;
      switch (call.name) {
        case "send_reply":
          return { type: "reply", message: String(a.message ?? "").trim(), understood: a.understood !== false };
        case "escalate_to_human":
          return {
            type: "escalate",
            reason: (["customer_request", "complaint", "ai_unresolved"].includes(String(a.reason))
              ? a.reason
              : "ai_unresolved") as "ai_unresolved",
            department: String(a.department ?? "general"),
            note: a.note ? String(a.note) : undefined,
          };
        case "close_conversation":
          return { type: "close", goodbye: String(a.goodbye ?? "Thank you!") };
        default: {
          const result = await runDataTool(call.name, a, { customerPhone: customer.phone, customerText });
          // Rule: the order system returned no match → hand to a human.
          if (call.name === "lookup_order" && (result as { status?: string }).status === "not_found") {
            return {
              type: "escalate",
              reason: "order_not_found",
              department: "orders",
              note: `${String(a.order_number)} not found`,
            };
          }
          messages.push({ role: "tool", toolCallId: call.id, content: JSON.stringify(result) });
        }
      }
    }
  }
  return { type: "reply", understood: false, message: fallbackText(customerText) };
}

function fallbackText(text: string) {
  return /[؀-ۿ]/.test(text)
    ? "عذراً، لم أفهم طلبك. هل يمكنك توضيحه أكثر؟"
    : "Sorry, I didn't quite understand. Could you explain a bit more?";
}
