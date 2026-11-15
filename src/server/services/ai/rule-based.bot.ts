import { KbModel } from "@/server/models/kb.model";
import type { TicketRow } from "@/server/models/ticket.model";
import type { AppSettings } from "@/types/settings";
import { BusinessHoursService } from "../business-hours.service";
import { greetingReply } from "./greetings";
import { extractLast4, extractOrderNumber } from "./intent";
import { listOrdersForPhone, lookupOrder, type OrderLookupResult } from "./order-lookup";

export type BotDecision =
  | { type: "reply"; message: string; understood: boolean; botState?: TicketRow["botState"] }
  | { type: "escalate"; reason: "order_not_found" | "ai_unresolved"; department: string; note?: string }
  | { type: "close"; goodbye: string };

const isArabic = (s: string) => /[؀-ۿ]/.test(s);

/** Arabic spelling variants customers mix freely: أ/إ/آ→ا, ة→ه, ى→ي, no diacritics or tatweel. */
export function normalizeArabic(s: string) {
  return s
    .replace(/[ً-ْٰـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

const CLOSING =
  /^(thanks|thank you|thx|bye|ok thanks|no thanks|that'?s all|شكرا|مشكور|يعطيك العافيه|الله يعطيك العافيه|مع السلامه|سلامتك|بالتوفيق|اغلق|ما بغيت شي)/i;
const HOW_ARE_YOU = /(how are you|how r u|how'?s it going|كيف حالك|كيفك|شلونك|شخبارك|كيف الحال|اخبارك)/i;
const ARE_YOU_BOT = /(are\s+you\s+(an?\s+)?(ai|bot|robot|human|real)|\bchat ?gpt\b|انت (ai|بوت|روبوت|انسان|ذكاء)|ذكاء اصطناعي|روبوت|\bbot\b)/i;
const SWITCH_LANG = /^(speak|reply|talk|write)( in)? english|^english( please)?$|^in english|كلمني (بالعربي|عربي)|^(بالعربي|عربي)( لو سمحت)?$/i;
const HOURS = /\b(hours|open|close|timing|working)\b|اوقات|الدوام|دوام|متي تفتح|ساعات العمل/i;

/**
 * Keyword bot used when no AI model is configured, so the full workflow can be
 * tested offline. Same rules as the AI: KB answers, verified order lookups,
 * escalation after repeated misunderstandings.
 */
export async function ruleBasedReply(
  text: string,
  ctx: { ticket: TicketRow; customerPhone: string; settings: AppSettings; lang?: "en" | "ar" },
): Promise<BotDecision> {
  // Use the conversation's language — a bare "1" or "ok" carries none of its own.
  const ar = ctx.lang ? ctx.lang === "ar" : isArabic(text);
  const lower = normalizeArabic(text.toLowerCase().trim());
  const state = ctx.ticket.botState ?? {};

  // Pending verification: expecting last 4 digits for an order.
  if (state.pendingOrder) {
    const last4 = extractLast4(text);
    if (last4) {
      const res = await lookupOrder(state.pendingOrder, ctx.customerPhone, last4);
      if (res.status === "found") return { type: "reply", understood: true, botState: {}, message: describeOrder(res, ar) };
      return {
        type: "reply",
        understood: false,
        botState: { pendingOrder: state.pendingOrder },
        message: ar
          ? "عذراً، الأرقام لا تطابق الرقم المسجل على هذا الطلب، لذلك لا يمكنني مشاركة التفاصيل."
          : "Sorry, those digits don't match the phone number registered on this order, so I can't share its details.",
      };
    }
  }

  if (CLOSING.test(lower)) {
    return { type: "close", goodbye: ar ? "العفو، سعدنا بخدمتك 🌷" : "You're welcome! Have a great day." };
  }

  if (SWITCH_LANG.test(lower)) {
    return {
      type: "reply",
      understood: true,
      botState: { ...state, lang: ar ? "ar" : "en" },
      message: ar ? "أبشر، نكمل بالعربي 👍 كيف أقدر أخدمك؟" : "Sure, let's continue in English 👍 How can I help?",
    };
  }

  if (ARE_YOU_BOT.test(lower)) {
    return {
      type: "reply",
      understood: true,
      message: ar
        ? "أنا المساعد الآلي لخدمة العملاء 🤖\nأقدر أساعدك في التسجيل، مبالغ التأمين، طريقة المزايدة وأوقات الدوام، ولو تحب أحولك لأحد زملائي في الفريق بأي وقت."
        : "I'm the virtual support assistant 🤖\nI can help with registration, deposits, how bidding works and working hours — and a team member can take over any time.",
    };
  }

  if (HOW_ARE_YOU.test(lower)) {
    return {
      type: "reply",
      understood: true,
      message: ar ? "بخير الحمد لله، الله يسلمك 🌷\nكيف أقدر أخدمك اليوم؟" : "I'm well, thank you! 🌷\nHow can I help you today?",
    };
  }

  const orderNumber = extractOrderNumber(text);
  if (orderNumber) {
    const res = await lookupOrder(orderNumber, ctx.customerPhone);
    if (res.status === "not_found") {
      return { type: "escalate", reason: "order_not_found", department: "orders", note: `${orderNumber} not found` };
    }
    if (res.status === "verification_required") {
      return {
        type: "reply",
        understood: true,
        botState: { pendingOrder: res.orderNumber },
        message: ar
          ? `الطلب ${res.orderNumber} مسجل برقم هاتف مختلف. للتحقق، أرسل آخر 4 أرقام من رقم الهاتف المسجل على الطلب.`
          : `Order ${res.orderNumber} is registered to a different phone number. To verify, please send the last 4 digits of the phone number on the order.`,
      };
    }
    return { type: "reply", understood: true, message: describeOrder(res, ar) };
  }

  if (/\b(my orders?|order status|where is my order)\b|طلباتي|وين طلبي|حالة الطلب/i.test(text)) {
    const orders = await listOrdersForPhone(ctx.customerPhone);
    if (!orders.length) {
      return { type: "escalate", reason: "order_not_found", department: "orders", note: "No orders on this number" };
    }
    return {
      type: "reply",
      understood: true,
      message: (ar ? "طلباتك:\n" : "Your orders:\n") + orders.map((o) => `• ${o.orderNumber} — ${o.status}${o.eta ? ` (${o.eta})` : ""}`).join("\n"),
    };
  }

  if (HOURS.test(lower)) {
    return {
      type: "reply",
      understood: true,
      message: ar
        ? `أوقات العمل: ${BusinessHoursService.describe(ctx.settings.businessHours)}.`
        : `Our working hours are ${BusinessHoursService.describe(ctx.settings.businessHours)}.`,
    };
  }

  const mirrored = greetingReply(text, ar ? "ar" : "en");
  if (mirrored && lower.split(/\s+/).length <= 4) {
    return {
      type: "reply",
      understood: true,
      message: ar
        ? `${mirrored}\nكيف أقدر أخدمك؟ تقدر تسأل عن خدماتنا، أوقات الدوام، طرق الدفع أو أي استفسار ثاني.`
        : `${mirrored}\nHow can I help? You can ask about our services, working hours, payments or anything else.`,
    };
  }

  const best = bestArticle(text, await KbModel.search(text, 4));
  const answer = best && articleExcerpt(best.content, ar);
  if (answer) return { type: "reply", understood: true, message: answer };

  return {
    type: "reply",
    understood: false,
    message: ar
      ? "اعذرني، ما فهمت طلبك 🙏 ممكن توضّح أكثر؟ مثلاً اسأل عن التسجيل، مبالغ التأمين، طريقة المزايدة أو أوقات الدوام.\nولو تحب، أحولك لأحد زملائي."
      : "Sorry, I didn't quite get that. Could you rephrase? For example, ask about registration, deposits, how bidding works or working hours.\nI can also connect you with a team member.",
  };
}

// Filler words that say nothing about the topic.
const FILLER = new Set(
  (
    "the and for you your can how what when where which who why does have has with about please tell want need much many " +
    "كيف كم متي وين ايش وش شو لازم ابي ابغي ابغا ممكن عندي بغيت اريد ودي لو سمحت هل انا انت عن على الى من في مع"
  ).split(" "),
);

/** Word forms to look for: "الدفع"→"دفع", "استرجع"→"استرج", "ادفع"→"دفع" (light Arabic stemming). */
function forms(w: string) {
  const out = new Set([w]);
  const noAl = w.replace(/^(و|ب|ل|لل)?ال(?=\p{L}{3,})/u, "");
  out.add(noAl);
  if (/^[اينت]\p{L}{3,}$/u.test(noAl)) out.add(noAl.slice(1));
  if (noAl.length >= 5) out.add(noAl.slice(0, -1));
  return [...out];
}

/**
 * The search hit that covers most of the question's words. Keyword search
 * alone is loose ("الدفع" also matches "دفعات" = batches), so a hit must cover
 * more than half of the meaningful words or the bot says it didn't understand.
 */
export function bestArticle<T extends { title: string; content: string }>(question: string, hits: T[]) {
  const words = normalizeArabic(question.toLowerCase())
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !FILLER.has(w));
  if (!words.length) return null;
  let best: { hit: T; coverage: number; rank: number } | null = null;
  for (const hit of hits) {
    const hay = normalizeArabic(`${hit.title}\n${hit.content}`.toLowerCase());
    const coverage = words.filter((w) => forms(w).some((f) => hay.includes(f))).length / words.length;
    // Tie-break: consecutive question words that also sit together in the article.
    const pairs = words
      .slice(1)
      .filter((w, i) => forms(words[i]).some((a) => forms(w).some((b) => hay.includes(`${a} ${b}`)))).length;
    const rank = coverage + pairs * 0.01;
    if (!best || rank > best.rank) best = { hit, coverage, rank };
  }
  return best && best.coverage > 0.5 ? best.hit : null;
}

/**
 * The part of a KB article in the customer's language (articles hold English
 * and Arabic lines), cut at a line break so nothing ends mid-sentence.
 */
export function articleExcerpt(content: string, ar: boolean, max = 700) {
  const lines = content.split("\n");
  const own = lines.filter((l) => !l.trim() || isArabic(l) === ar);
  const picked = (own.some((l) => l.trim()) ? own : lines).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (picked.length <= max) return picked;
  const cut = picked.slice(0, max);
  const end = Math.max(cut.lastIndexOf("\n"), cut.lastIndexOf(". "), cut.lastIndexOf("، "));
  return `${cut.slice(0, end > max / 2 ? end + 1 : max).trim()} …`;
}

function describeOrder(res: OrderLookupResult, ar: boolean) {
  if (res.status !== "found") return "";
  const o = res.order;
  return ar
    ? `الطلب ${o.orderNumber}\nالحالة: ${o.status}${o.eta ? `\nالموعد المتوقع: ${o.eta}` : ""}\nالمنتجات: ${o.items.join("، ")}\nالإجمالي: ${o.total}`
    : `Order ${o.orderNumber}\nStatus: ${o.status}${o.eta ? `\nETA: ${o.eta}` : ""}\nItems: ${o.items.join(", ")}\nTotal: ${o.total}`;
}
