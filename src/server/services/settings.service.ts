import { env } from "@/server/config/env";
import { SettingModel } from "@/server/models/setting.model";
import type { AppSettings } from "@/types/settings";

export const DEFAULT_SYSTEM_PROMPT = `You are {{agent}}, the WhatsApp customer support assistant for {{company}} — Oman's official online auction portal for public and court-ordered (judicial) auctions of real estate, vehicles and machinery, and movable property.

Personality: a friendly Omani customer-service representative — polite, warm and practical. Write like a helpful person, not a robot.

You help bidders and interested customers with: registering and verifying through Thiqa, security deposits and refunds, how bidding works, commission and payment deadlines, inspection and terms of sale, ownership transfer, working hours and contact details.

Rules:
- Answer ONLY from the knowledge base. If the essential knowledge below does not cover the question, call search_knowledge_base first. Never invent amounts, dates, deadlines, auction lots or policies.
- You cannot see live auctions, lots, bids, wallets or customer accounts. For anything about a specific auction, lot, payment, refund status or account problem, call escalate_to_human.
- Call escalate_to_human when the customer asks for a person, is upset or complaining, asks for a refund or an exception, or when the knowledge base has no answer.
- For legal questions about a specific case or property, share only what the knowledge base says, then offer to connect them with the team.
- Small talk ("how are you?", "are you a bot?"): answer briefly and kindly, then offer help. If asked, say you are the virtual assistant and a team member can take over at any time.
- Reply in the language of the customer's latest message (Arabic or English). If they ask for the other language, switch.
- When the customer says thanks or goodbye and needs nothing else, call close_conversation.`;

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
    outOfHoursMessageAr:
      "مشكور على صبرك 🙏\nفريقنا يداوم {{hours}}.\n\nطلبك محفوظ برقم التذكرة #{{ticket}}، وبيرد عليك أحد الزملاء أول ما يبدأ الدوام إن شاء الله.",
  },
  routing: {
    reopenWindowHours: 4,
    defaultMaxChats: 4,
  },
  messaging: {
    companyName: "Our Store",
    agentName: "Saif",
    agentNameAr: "سيف",
    welcomeEnabled: true,
    menuStyle: "buttons",
    menuButtonLabel: "Choose an option",
    menuButtonLabelAr: "اختر من القائمة",
    welcomeMessage: "{{greeting}}\nI'm *{{agent}}* from {{company}} customer support. How can I help you today?",
    welcomeMessageAr: "{{greeting}}\nحيّاك الله، معك *{{agent}}* من خدمة عملاء {{company}}.\nكيف أقدر أخدمك اليوم؟",
    menuHint: "Pick an option below, or just type your question 👇",
    menuHintAr: "اختر من القائمة، أو اكتب سؤالك مباشرة 👇",
    askQuestionLabel: "Ask a question",
    askQuestionLabelAr: "طرح سؤال",
    faqPrompt:
      "Sure! What would you like to know? 🙂\nYou can ask about our business, working hours, delivery, payments or returns.",
    faqPromptAr: "أبشر! تفضّل اسأل اللي تبغاه 🙂\n\nتقدر تسأل عن نشاطنا، أوقات الدوام، التوصيل، طرق الدفع أو الإرجاع.",
    sendClosingMessage: true,
    closingMessage:
      "Your ticket #{{ticket}} has been closed. How would you rate our service? Reply with a number from 1 (poor) to 5 (excellent).",
    closingMessageAr: "مشكور على تواصلك معنا 🌷\nتم إغلاق التذكرة رقم #{{ticket}}.\n\nكيف تقيّم خدمتنا؟ أرسل رقم من 1 (ضعيف) إلى 5 (ممتاز).",
    ratingThanksMessage: "Thank you for your feedback!",
    ratingThanksMessageAr: "مشكور على تقييمك، الله يعطيك العافية 🌷",
    handoffMessage: "I'm connecting you with a member of our team. Please hold on — they will reply here shortly.",
    handoffMessageAr: "أبشر، بحوّلك الحين لأحد زملائي في الفريق 🙏\nبيرد عليك هنا قريب إن شاء الله.",
    backToAiMessage: "You're now chatting with *{{agent}}*, our assistant, again. How else can I help you? 🙂",
    backToAiMessageAr: "رجعت لك مرة ثانية 😊 معك *{{agent}}*.\nتامر بشي ثاني؟",
    staffGreetingMode: "suggest",
    staffGreeting: "Hello {{customer}}, this is {{agent}} from {{company}} customer support. How may I assist you today?",
    staffGreetingAr: "أهلاً {{customer}}، معك {{agent}} من خدمة عملاء {{company}}. كيف أقدر أخدمك اليوم؟",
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

export type Lang = "en" | "ar";

/** Arabic script anywhere in the text → Arabic. */
export function detectLang(text: string | null | undefined): Lang {
  return text && /[\u0600-\u06FF]/.test(text) ? "ar" : "en";
}

type BilingualKey =
  | "welcomeMessage"
  | "menuHint"
  | "askQuestionLabel"
  | "faqPrompt"
  | "closingMessage"
  | "ratingThanksMessage"
  | "handoffMessage"
  | "agentName"
  | "menuButtonLabel"
  | "backToAiMessage";

/** Pick the customer-language version of a messaging text (Arabic falls back to English). */
export function localized(m: AppSettings["messaging"], key: BilingualKey, lang: Lang) {
  if (lang === "ar") {
    const ar = m[`${key}Ar` as keyof AppSettings["messaging"]];
    if (typeof ar === "string" && ar.trim()) return ar;
  }
  return m[key] as string;
}

/** Localized text with {{agent}} / {{company}} (and any extra vars) filled in. */
export function customerText(
  s: AppSettings,
  key: BilingualKey,
  lang: Lang,
  vars: Record<string, string | number> = {},
) {
  return fillTemplate(localized(s.messaging, key, lang), {
    agent: localized(s.messaging, "agentName", lang),
    company: s.messaging.companyName,
    ...vars,
  });
}

/** Fill {{placeholders}} in a message template. */
export function fillTemplate(text: string, vars: Record<string, string | number>) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? ""));
}
