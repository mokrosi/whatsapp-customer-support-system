import { env } from "@/server/config/env";
import { SettingModel } from "@/server/models/setting.model";
import type { AppSettings } from "@/types/settings";

export const DEFAULT_SYSTEM_PROMPT = `You are the WhatsApp customer support assistant for {{company}}.

Personality: polite, brief and practical. Write like a helpful shop employee, not a robot.
Keep replies short (1–4 sentences). Use plain text — no markdown headings or tables.
Always reply in the customer's language (Arabic or English).

Rules:
- Answer questions about the company (hours, location, delivery, returns, payments) ONLY from the knowledge base. Use the search_knowledge_base tool when unsure. Never invent policies, prices or dates.
- For order questions use the lookup_order or list_my_orders tools. Never reveal order details the tool did not return.
- If the tool says verification is required, ask the customer for the last 4 digits of the phone number registered on that order. Do not hint at the number.
- Hand the conversation to a human (escalate_to_human) when the customer asks for a person, is angry, makes a complaint, asks for a refund, or when you cannot help.
- When the customer says thanks/bye and has nothing else, call close_conversation.`;

export const DEFAULT_SETTINGS: AppSettings = {
  ai: {
    killSwitch: false,
    preset: "qwen",
    baseUrl: env.ai.baseUrl,
    apiKey: env.ai.apiKey,
    model: env.ai.model,
    temperature: 0.3,
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    maxFailedAttempts: 2,
    idleCloseMinutes: 60,
  },
  businessHours: {
    timezone: "Asia/Muscat",
    days: [
      { enabled: true, open: "08:00", close: "17:00" }, // Sun
      { enabled: true, open: "08:00", close: "17:00" }, // Mon
      { enabled: true, open: "08:00", close: "17:00" }, // Tue
      { enabled: true, open: "08:00", close: "17:00" }, // Wed
      { enabled: true, open: "08:00", close: "17:00" }, // Thu
      { enabled: false, open: "08:00", close: "17:00" }, // Fri
      { enabled: false, open: "08:00", close: "17:00" }, // Sat
    ],
    outOfHoursMessage:
      "Thank you for your patience. Our team works {{hours}}. Your request is saved as ticket #{{ticket}} and a team member will reply as soon as we open.",
  },
  routing: {
    reopenWindowHours: 4,
    defaultMaxChats: 4,
  },
  messaging: {
    companyName: "Our Store",
    sendClosingMessage: true,
    closingMessage:
      "Your ticket #{{ticket}} has been closed. How would you rate our service? Reply with a number from 1 (poor) to 5 (excellent).",
    ratingThanksMessage: "Thank you for your feedback!",
    handoffMessage: "I'm connecting you with a member of our team. Please hold on — they will reply here shortly.",
  },
};

type Cache = { value: AppSettings; at: number };
const g = globalThis as unknown as { __settingsCache?: Cache };
const TTL_MS = 3000;

function merge<T extends object>(base: T, override: unknown): T {
  if (!override || typeof override !== "object") return base;
  return { ...base, ...(override as Partial<T>) };
}

export const SettingsService = {
  async get(): Promise<AppSettings> {
    const c = g.__settingsCache;
    if (c && Date.now() - c.at < TTL_MS) return c.value;
    const stored = await SettingModel.all();
    const value: AppSettings = {
      ai: merge(DEFAULT_SETTINGS.ai, stored.ai),
      businessHours: merge(DEFAULT_SETTINGS.businessHours, stored.businessHours),
      routing: merge(DEFAULT_SETTINGS.routing, stored.routing),
      messaging: merge(DEFAULT_SETTINGS.messaging, stored.messaging),
    };
    // Fall back to env values when the admin has not saved provider details yet.
    if (!value.ai.baseUrl) value.ai.baseUrl = env.ai.baseUrl;
    if (!value.ai.apiKey) value.ai.apiKey = env.ai.apiKey;
    if (!value.ai.model) value.ai.model = env.ai.model;
    g.__settingsCache = { value, at: Date.now() };
    return value;
  },

  async update<K extends keyof AppSettings>(key: K, patch: Partial<AppSettings[K]>) {
    const current = await this.get();
    const next = { ...current[key], ...patch };
    await SettingModel.set(key, next);
    g.__settingsCache = undefined;
    return next as AppSettings[K];
  },

  /** Settings safe to send to the browser (API key masked). */
  async getPublic() {
    const s = await this.get();
    return {
      ...s,
      ai: { ...s.ai, apiKey: s.ai.apiKey ? maskKey(s.ai.apiKey) : "", hasApiKey: Boolean(s.ai.apiKey) },
    };
  },
};

function maskKey(key: string) {
  return key.length <= 8 ? "••••" : `${key.slice(0, 3)}••••${key.slice(-4)}`;
}

/** Fill {{placeholders}} in a message template. */
export function fillTemplate(text: string, vars: Record<string, string | number>) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? ""));
}
