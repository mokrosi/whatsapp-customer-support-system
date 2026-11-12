/**
 * Polite greeting replies, mirrored from what the customer said:
 * "السلام عليكم" → "وعليكم السلام ورحمة الله", "hello" → "Hello!", "صباح الخير" → "صباح النور"…
 * Used by the welcome message and the offline bot; the AI prompt asks the model to do the same.
 */

type Rule = { test: RegExp; en: string; ar: string };

const RULES: Rule[] = [
  {
    // Islamic greeting in Arabic or transliterated.
    test: /(السلام عليكم|السلام عليك|سلام عليكم|^\s*سلام\b|as+alam|salam+u? ?alaikum|salamu ?alaykum|asalamualaikum|assalamu)/i,
    en: "Wa alaikum assalam 🌷",
    ar: "وعليكم السلام ورحمة الله وبركاته 🌷",
  },
  { test: /(صباح الخير|good ?morning|\bgm\b)/i, en: "Good morning! ☀️", ar: "صباح النور ☀️" },
  { test: /(مساء الخير|good ?(evening|afternoon))/i, en: "Good evening! 🌙", ar: "مساء النور 🌙" },
  { test: /(مرحبا|مرحباً|هلا|اهلا|أهلا|أهلاً|هاي|^\s*(hi|hello|hey|hii+|hey there|hola)\b)/i, en: "Hello! 👋", ar: "أهلاً وسهلاً 👋" },
];

/** The fitting reply to the customer's greeting, or null when the message is not a greeting. */
export function greetingReply(text: string | null | undefined, lang: "en" | "ar"): string | null {
  if (!text) return null;
  const rule = RULES.find((r) => r.test.test(text));
  return rule ? rule[lang] : null;
}

/** Default greeting when the customer didn't greet. */
export function defaultGreeting(lang: "en" | "ar") {
  return lang === "ar" ? "أهلاً وسهلاً 👋" : "Hello 👋";
}
