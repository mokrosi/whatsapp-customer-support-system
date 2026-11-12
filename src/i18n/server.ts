import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, dirOf, isLocale, LOCALE_COOKIE } from "./config";
import { createTranslator } from "./translate";

/** Locale for server components (from the cookie set by the language switch). */
export async function getI18n() {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(value) ? value : DEFAULT_LOCALE;
  return { locale, dir: dirOf(locale), t: createTranslator(locale) };
}
