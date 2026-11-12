"use client";

import { DirectionProvider } from "@base-ui/react/direction-provider";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { dirOf, LOCALE_COOKIE, type Locale } from "./config";
import { createFormatter, createTranslator, type Formatter, type TFunction } from "./translate";

type I18nValue = {
  locale: Locale;
  dir: "ltr" | "rtl";
  t: TFunction;
  fmt: Formatter;
  setLocale: (l: Locale) => void;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const router = useRouter();
  const setLocale = useCallback(
    (l: Locale) => {
      document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = l;
      document.documentElement.dir = dirOf(l);
      router.refresh();
    },
    [router],
  );
  const value = useMemo<I18nValue>(() => {
    const t = createTranslator(locale);
    return { locale, dir: dirOf(locale), t, fmt: createFormatter(locale, t), setLocale };
  }, [locale, setLocale]);

  return (
    <I18nContext.Provider value={value}>
      <DirectionProvider direction={value.dir}>{children}</DirectionProvider>
    </I18nContext.Provider>
  );
}

/** `const { t, fmt, locale, dir } = useI18n()` */
export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
