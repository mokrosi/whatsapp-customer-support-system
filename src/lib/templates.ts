/**
 * Placeholders for staff-facing texts (quick replies, staff greeting):
 * {{customer}} {{agent}} {{company}} {{ticket}}. Shared by browser and server.
 */
export type TemplateVars = {
  customer?: string | null;
  agent?: string | null;
  company?: string | null;
  ticket?: string | number | null;
};

export const TEMPLATE_PLACEHOLDERS = ["customer", "agent", "company", "ticket"] as const;

/**
 * Fill placeholders. A missing value (e.g. a customer without a saved name) is
 * removed cleanly: "Hello {{customer}}, …" → "Hello, …".
 */
export function fillStaffTemplate(text: string, vars: TemplateVars): string {
  const out = text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => {
    const v = vars[k as keyof TemplateVars];
    return v === null || v === undefined ? "" : String(v).trim();
  });
  return out
    .replace(/[ \t]+([,،.!?؟])/g, "$1") // "Hello , …" → "Hello, …"
    .replace(/(يا)\s*([,،.!?؟🌷])/g, "$2") // "يا ،" when the name is missing
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[ \t]+|[ \t]+$/gm, "")
    .trim();
}

/** Arabic script in any recent customer text → Arabic. */
export function detectTextLang(text: string | null | undefined): "en" | "ar" {
  return text && /[؀-ۿ]/.test(text) ? "ar" : "en";
}
