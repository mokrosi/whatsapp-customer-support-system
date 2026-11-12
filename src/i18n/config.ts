export const LOCALES = ["en", "ar"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "wsd_locale";

export const isLocale = (v: unknown): v is Locale => LOCALES.includes(v as Locale);
export const dirOf = (l: Locale) => (l === "ar" ? "rtl" : "ltr");

/** Intl tag: Arabic UI keeps Latin digits for ticket numbers, phones and times. */
export const intlLocale = (l: Locale) => (l === "ar" ? "ar-OM-u-nu-latn" : "en-GB");
