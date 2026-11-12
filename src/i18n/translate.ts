import { intlLocale, type Locale } from "./config";
import { ar, en, type Messages } from "./messages";

/** Dot-path of every leaf string, e.g. "common.actions.save". */
type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;
export type Vars = Record<string, string | number>;
export type TFunction = (key: MessageKey, vars?: Vars) => string;

const DICTS: Record<Locale, Messages> = { en, ar };

function lookup(dict: Messages, key: string): string | undefined {
  let cur: unknown = dict;
  for (const part of key.split(".")) {
    if (cur && typeof cur === "object") cur = (cur as Record<string, unknown>)[part];
    else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}

export function createTranslator(locale: Locale): TFunction {
  const dict = DICTS[locale];
  return (key, vars) => {
    const raw = lookup(dict, key) ?? lookup(en, key) ?? key;
    return vars ? raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : raw;
  };
}

/** Locale-aware formatters for times, durations and phone numbers. */
export function createFormatter(locale: Locale, t: TFunction) {
  const tag = intlLocale(locale);

  function duration(totalSeconds: number) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (d > 0) return t("common.time.dh", { d, h });
    if (h > 0) return t("common.time.hm", { h, m });
    if (m > 0) return t("common.time.m", { n: m });
    return t("common.time.s", { n: s });
  }

  return {
    duration,
    /**
     * Department display name. Built-in departments are translated while they keep
     * their default English name; a custom name set by the admin is shown as-is.
     */
    department(d: { slug: string; name: string; nameAr?: string | null }) {
      if (locale === "ar" && d.nameAr) return d.nameAr;
      const key = `common.departments.${d.slug}` as MessageKey;
      const builtIn = lookup(en, key);
      return builtIn && builtIn === d.name ? t(key) : d.name;
    },
    /** Compact age, e.g. "5m" / "٥ د" ; "now" under 45 s. */
    age(iso: string | null | undefined, now = Date.now()) {
      if (!iso) return "—";
      const secs = (now - new Date(iso).getTime()) / 1000;
      return secs < 45 ? t("common.time.now") : duration(secs);
    },
    ago(iso: string | null | undefined, now = Date.now()) {
      if (!iso) return "—";
      const secs = (now - new Date(iso).getTime()) / 1000;
      return secs < 45 ? t("common.time.now") : t("common.time.ago", { t: duration(secs) });
    },
    clock(iso: string) {
      return new Date(iso).toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit", hour12: false });
    },
    dateTime(iso: string | null | undefined) {
      if (!iso) return "—";
      return new Date(iso).toLocaleString(tag, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
    },
    date(iso: string | null | undefined) {
      if (!iso) return "—";
      return new Date(iso).toLocaleDateString(tag, { day: "2-digit", month: "short", year: "numeric" });
    },
    dayLabel(iso: string) {
      const d = new Date(iso);
      if (d.toDateString() === new Date().toDateString()) return t("common.time.today");
      if (d.toDateString() === new Date(Date.now() - 86400_000).toDateString()) return t("common.time.yesterday");
      return d.toLocaleDateString(tag, { weekday: "short", day: "2-digit", month: "short" });
    },
    number(n: number) {
      return new Intl.NumberFormat(tag).format(n);
    },
  };
}

export type Formatter = ReturnType<typeof createFormatter>;
