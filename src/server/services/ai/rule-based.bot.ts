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
  const lower = text.toLowerCase().trim();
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

  if (/^(thanks|thank you|thx|bye|ok thanks|شكرا|شكراً|مشكور|يعطيك العافية|مع السلامة)\b/i.test(lower)) {
    return { type: "close", goodbye: ar ? "العفو! سعدنا بخدمتك." : "You're welcome! Have a great day." };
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

  if (/\b(hours|open|close|timing|working)\b|أوقات|الدوام|متى تفتح|ساعات/i.test(text)) {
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

  const hits = await KbModel.search(text, 1);
  if (hits[0]) return { type: "reply", understood: true, message: hits[0].content.slice(0, 700) };

  return {
    type: "reply",
    understood: false,
    message: ar
      ? "اعذرني، ما فهمت طلبك 🙏 ممكن توضّح أكثر؟ مثلاً اسأل عن خدماتنا، أوقات الدوام أو طرق الدفع."
      : "Sorry, I didn't quite get that. Could you rephrase? For example, ask about our services, working hours or payments.",
  };
}

function describeOrder(res: OrderLookupResult, ar: boolean) {
  if (res.status !== "found") return "";
  const o = res.order;
  return ar
    ? `الطلب ${o.orderNumber}\nالحالة: ${o.status}${o.eta ? `\nالموعد المتوقع: ${o.eta}` : ""}\nالمنتجات: ${o.items.join("، ")}\nالإجمالي: ${o.total}`
    : `Order ${o.orderNumber}\nStatus: ${o.status}${o.eta ? `\nETA: ${o.eta}` : ""}\nItems: ${o.items.join(", ")}\nTotal: ${o.total}`;
}
