import type { DepartmentSlug } from "@/types/domain";

/**
 * Deterministic keyword checks (English + Arabic). They run before the model so
 * the hard escalation rules hold even if the model misses them.
 */

const HUMAN = [
  /\b(human|real person|agent|representative|staff|operator|customer service|talk to (some|a )?one|speak to (some|a )?one|call me)\b/i,
  /(موظف|شخص حقيقي|انسان|إنسان|خدمة العملاء|اكلم احد|أكلم أحد|ابي اكلم|أبي أكلم|كلمني|اتصلوا|اتصل علي)/,
];

const COMPLAINT = [
  /\b(refund|money back|complain(t)?|unacceptable|terrible|worst|scam|fraud|angry|furious|disgusting|lawyer|report you|useless)\b/i,
  /(استرجاع|استرداد|ارجاع المبلغ|إرجاع المبلغ|شكوى|اشتكي|أشتكي|زعلان|غاضب|سيء|سيئ|نصب|احتيال|مهزلة)/,
];

const DEPARTMENT_KEYWORDS: Record<Exclude<DepartmentSlug, "general">, RegExp[]> = {
  orders: [
    /\b(order|delivery|deliver|shipping|shipment|courier|track|tracking|address|late|delayed|package|parcel)\b/i,
    /(طلب|طلبي|توصيل|شحن|الشحنة|تتبع|عنوان|تأخير|متأخر|الطرد|مندوب)/,
  ],
  billing: [
    /\b(invoice|bill|billing|payment|pay|paid|charge|charged|refund|receipt|bank|transfer|card|vat)\b/i,
    /(فاتورة|دفع|دفعت|مبلغ|خصم|استرجاع|استرداد|ايصال|إيصال|بنك|تحويل|بطاقة|ضريبة)/,
  ],
  it: [
    /\b(login|log in|password|account|app|website|site|error|bug|crash|otp|code|not working|technical)\b/i,
    /(تسجيل الدخول|كلمة المرور|كلمة السر|حساب|التطبيق|الموقع|خطأ|مشكلة تقنية|رمز التحقق|لا يعمل|ما يشتغل)/,
  ],
};

const any = (patterns: RegExp[], text: string) => patterns.some((p) => p.test(text));

export function wantsHuman(text: string) {
  return any(HUMAN, text);
}

export function isComplaint(text: string) {
  return any(COMPLAINT, text);
}

export function guessDepartment(text: string): DepartmentSlug {
  const scores = Object.entries(DEPARTMENT_KEYWORDS).map(([slug, patterns]) => ({
    slug: slug as DepartmentSlug,
    score: patterns.reduce((n, p) => n + (text.match(new RegExp(p, p.flags + "g"))?.length ?? 0), 0),
  }));
  const best = scores.sort((a, b) => b.score - a.score)[0];
  return best && best.score > 0 ? best.slug : "general";
}

export function extractOrderNumber(text: string) {
  const western = text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const m = western.match(/(?:ord(?:er)?|طلب|#)\s*[-#:]?\s*(\d{3,})/i) ?? western.match(/\b(\d{4,6})\b/);
  return m ? `ORD-${m[1]}` : null;
}

export function extractLast4(text: string) {
  const western = text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const m = western.match(/(?:^|\D)(\d{4})(?:\D|$)/);
  return m ? m[1] : null;
}

export function parseRating(text: string) {
  const western = text.trim().replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const m = western.match(/^([1-5])(\s*\/\s*5)?\s*[.!⭐]*$/);
  return m ? Number(m[1]) : null;
}
