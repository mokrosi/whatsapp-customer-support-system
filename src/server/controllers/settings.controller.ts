import type { NextRequest } from "next/server";
import { z } from "zod";
import { badRequest } from "@/server/lib/errors";
import { MANAGERS, parseBody, requireUser } from "@/server/lib/http";
import { TicketModel } from "@/server/models/ticket.model";
import { AiService } from "@/server/services/ai/ai.service";
import { AiHealthStore } from "@/server/services/ai/ai-health";
import { Realtime } from "@/server/services/realtime.service";
import { DEFAULT_SYSTEM_PROMPT, SettingsService } from "@/server/services/settings.service";
import { TicketService } from "@/server/services/ticket.service";
import { gateway, whatsappState } from "@/server/services/whatsapp/bridge";

const hhmm = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM");

const AiSchema = z.object({
  preset: z.enum(["qwen", "openrouter", "openai", "ollama", "custom"]).optional(),
  baseUrl: z.string().url("Base URL must be a full URL").or(z.literal("")).optional(),
  /** Omit or send the masked value to keep the stored key. */
  apiKey: z.string().optional(),
  model: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  systemPrompt: z.string().min(20).optional(),
  maxFailedAttempts: z.number().int().min(1).max(10).optional(),
  idleCloseMinutes: z.number().int().min(0).max(24 * 60).optional(),
});
const KillSwitchSchema = z.object({ killSwitch: z.boolean() });
const HoursSchema = z.object({
  timezone: z.string().optional(),
  days: z.array(z.object({ enabled: z.boolean(), open: hhmm, close: hhmm })).length(7).optional(),
  outOfHoursMessage: z.string().min(5).optional(),
  outOfHoursMessageAr: z.string().max(1000).optional(),
});
const RoutingSchema = z.object({
  reopenWindowHours: z.number().min(0).max(168).optional(),
  defaultMaxChats: z.number().int().min(1).max(20).optional(),
});
const text = z.string().max(1000).optional();
const MessagingSchema = z.object({
  companyName: z.string().min(1).optional(),
  agentName: z.string().min(1).max(40).optional(),
  agentNameAr: z.string().max(40).optional(),
  welcomeEnabled: z.boolean().optional(),
  menuStyle: z.enum(["buttons", "text"]).optional(),
  menuButtonLabel: z.string().min(1).max(20).optional(),
  menuButtonLabelAr: z.string().max(20).optional(),
  welcomeMessage: text,
  welcomeMessageAr: text,
  menuHint: text,
  menuHintAr: text,
  askQuestionLabel: z.string().max(40).optional(),
  askQuestionLabelAr: z.string().max(40).optional(),
  faqPrompt: text,
  faqPromptAr: text,
  sendClosingMessage: z.boolean().optional(),
  closingMessage: text,
  closingMessageAr: text,
  ratingThanksMessage: text,
  ratingThanksMessageAr: text,
  handoffMessage: text,
  handoffMessageAr: text,
  backToAiMessage: text,
  backToAiMessageAr: text,
  staffGreetingMode: z.enum(["suggest", "auto", "off"]).optional(),
  staffGreeting: text,
  staffGreetingAr: text,
});

async function saved() {
  Realtime.settings();
  return SettingsService.getPublic();
}

export const SettingsController = {
  async get() {
    await requireUser();
    return {
      ...(await SettingsService.getPublic()),
      defaultSystemPrompt: DEFAULT_SYSTEM_PROMPT,
      aiHealth: AiHealthStore.get(),
    };
  },

  async updateAi(req: NextRequest) {
    await requireUser(["admin"]);
    const data = await parseBody(req, AiSchema);
    if (data.apiKey !== undefined && data.apiKey.includes("••••")) delete data.apiKey;
    await SettingsService.update("ai", data);
    return saved();
  },

  async testAi(req: NextRequest) {
    await requireUser(["admin"]);
    const data = await parseBody(req, AiSchema);
    const current = (await SettingsService.get()).ai;
    const cfg = { ...current, ...data };
    if (!data.apiKey || data.apiKey.includes("••••")) cfg.apiKey = current.apiKey;
    try {
      const result = await AiService.testConnection(cfg);
      AiHealthStore.ok();
      return result;
    } catch (err) {
      throw badRequest(`Connection failed: ${(err as Error).message}`);
    }
  },

  /** Emergency kill switch. Turning it on hands every live bot chat to humans. */
  async killSwitch(req: NextRequest) {
    await requireUser(MANAGERS);
    const { killSwitch } = await parseBody(req, KillSwitchSchema);
    await SettingsService.update("ai", { killSwitch });
    if (killSwitch) {
      const live = await TicketModel.listByStatus("bot_active");
      for (const t of live) await TicketService.escalate(t.id, "ai_disabled");
    }
    return saved();
  },

  async updateHours(req: NextRequest) {
    await requireUser(["admin"]);
    const data = await parseBody(req, HoursSchema);
    if (data.timezone) {
      try {
        new Intl.DateTimeFormat("en", { timeZone: data.timezone });
      } catch {
        throw badRequest("Unknown timezone");
      }
    }
    await SettingsService.update("businessHours", data);
    return saved();
  },

  async updateRouting(req: NextRequest) {
    await requireUser(["admin"]);
    await SettingsService.update("routing", await parseBody(req, RoutingSchema));
    return saved();
  },

  async updateMessaging(req: NextRequest) {
    await requireUser(["admin"]);
    await SettingsService.update("messaging", await parseBody(req, MessagingSchema));
    return saved();
  },

  async whatsapp() {
    await requireUser();
    return whatsappState();
  },

  async whatsappAction(req: NextRequest) {
    await requireUser(["admin"]);
    const { action } = await parseBody(req, z.object({ action: z.enum(["logout", "restart"]) }));
    const wa = gateway();
    if (!wa) throw badRequest("WhatsApp service is not running.");
    if (action === "logout") await wa.logout();
    else await wa.restart();
    return whatsappState();
  },
};
