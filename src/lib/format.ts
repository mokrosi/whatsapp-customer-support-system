/**
 * Locale-independent formatting helpers. Anything shown in a language
 * (times, durations, labels) lives in `useI18n().fmt` / `t` instead.
 */

/** 96890000001 → +968 9000 0001 (render inside dir="ltr"). */
export function formatPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("968") && d.length === 11) return `+968 ${d.slice(3, 7)} ${d.slice(7)}`;
  return `+${d}`;
}

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => [...p][0]!.toUpperCase())
    .join("");
}
