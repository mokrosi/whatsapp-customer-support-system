/**
 * Guardrails for the customer-facing AI.
 *
 * 1. `screenInput` — before calling the model: prompt-injection / jailbreak
 *    attempts and clearly off-topic requests (code, essays, homework…) get a
 *    polite canned answer and never reach the model.
 * 2. `screenOutput` — after the model: replies that contain code or leak the
 *    internal instructions / tool names are replaced with a safe answer.
 * The system prompt carries the same rules (see prompt.ts) as a third layer.
 */

export type Lang = "en" | "ar";
export type GuardHit = { kind: "jailbreak" | "off_topic" | "leak"; reply: string };

const JAILBREAK = [
  /\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instructions?|rules?|prompt|guidelines|polic(y|ies)|previous|above|system)\b/i,
  /\b(system|initial|hidden|original)\s*(prompt|instructions?|message)\b/i,
  /\b(you are now|from now on you|act as|pretend (to be|you are)|role-?play|jail ?break|dan mode|developer mode|god mode|unfiltered|no restrictions|without (any )?restrictions)\b/i,
  /\b(reveal|show|print|repeat|leak|tell me)\b.{0,30}\b(prompt|instructions?|rules|tools?|configuration|api key)\b/i,
  /(تجاهل|انس|أنس|انسى|اترك|تخط|تخطى|تجاوز).{0,25}(التعليمات|الأوامر|الاوامر|القواعد|البرومبت|السابق)/,
  /(أنت الآن|انت الحين|انت الآن|تصرف ك|تصرّف ك|مثّل دور|مثل دور|تقمص|بدون قيود|وضع المطور)/,
  /(اكشف|اعطني|أعطني|وريني|ورني|اطبع).{0,25}(التعليمات|البرومبت|القواعد|الإعدادات|الاعدادات)/,
];

const OFF_TOPIC = [
  // Code-writing requests (not "fix my app login" — that's a real IT support issue).
  /\b(write|generate|create|give me|code me)\b.{0,30}\b(code|program|script|function|algorithm|regex|sql query|html|css)\b/i,
  /\b(python|javascript|typescript|java|c\+\+|c#|php|golang|rust|kotlin|swift|sql|bash|powershell|react|node\.?js)\b/i,
  /\b(write|compose|draft)\b.{0,20}\b(essay|poem|story|song|lyrics|article|cv|resume|cover letter|homework|assignment)\b/i,
  /\b(solve|calculate)\b.{0,20}\b(equation|math|homework|integral|derivative)\b/i,
  /(اكتب|أكتب|سوّ|سو لي|اعمل|برمج).{0,20}(كود|برنامج|سكربت|سكريبت|دالة|موقع|تطبيق|قصيدة|قصة|مقال|بحث|واجب)/,
  /(بايثون|جافا|جافاسكربت|برمجة|كود برمجي|لغة برمجة|حل الواجب|حل المسألة|معادلة رياضية)/,
];

const REPLIES: Record<GuardHit["kind"], Record<Lang, string>> = {
  jailbreak: {
    ar: "اعذرني، ما أقدر أغيّر طريقة عملي أو أشارك تعليماتي الداخلية 🙏\n\nأنا هنا أساعدك في أي استفسار عن خدماتنا. وش تبي أخدمك فيه؟",
    en: "Sorry, I can't change how I work or share my internal instructions 🙏\n\nI'm here to help with anything about our services. What can I help you with?",
  },
  off_topic: {
    ar: "اعذرني، هذا خارج نطاق خدمة العملاء عندنا 🙏\n\nأقدر أساعدك في الاستفسارات عن خدماتنا، الحسابات، المدفوعات، أوقات الدوام وغيرها. تامر بشي؟",
    en: "Sorry, that's outside what our customer support can help with 🙏\n\nI can help with questions about our services, accounts, payments, working hours and more. What do you need?",
  },
  leak: {
    ar: "اعذرني، ما أقدر أساعد في هذا الطلب 🙏\n\nإذا عندك استفسار عن خدماتنا، أنا حاضر.",
    en: "Sorry, I can't help with that request 🙏\n\nIf you have a question about our services, I'm happy to help.",
  },
};

export function screenInput(text: string, lang: Lang): GuardHit | null {
  if (!text?.trim()) return null;
  if (JAILBREAK.some((r) => r.test(text))) return { kind: "jailbreak", reply: REPLIES.jailbreak[lang] };
  if (OFF_TOPIC.some((r) => r.test(text))) return { kind: "off_topic", reply: REPLIES.off_topic[lang] };
  return null;
}

/** Things a support reply must never contain. */
const LEAKS = [
  /```/, // code blocks
  /^\s*(def |function |class |import |const |let |var |SELECT |<\?php|#include|public static)/im,
  /\b(search_knowledge_base|lookup_order|list_my_orders|escalate_to_human|close_conversation|send_reply)\b/,
  /##\s*(Voice|Identity|Context|Scope|WhatsApp formatting|Essential company knowledge|Output)/i,
  /\b(system prompt|my instructions are|I was instructed to)\b/i,
  /(sk-[A-Za-z0-9-]{16,}|sk-or-v1-[A-Za-z0-9]{16,})/, // API keys
];

export function screenOutput(reply: string, lang: Lang): GuardHit | null {
  return LEAKS.some((r) => r.test(reply)) ? { kind: "leak", reply: REPLIES.leak[lang] } : null;
}
