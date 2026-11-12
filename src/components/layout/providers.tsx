"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { I18nProvider } from "@/i18n/provider";

/** Global client providers: theme (light / dark / system) and language. */
export function Providers({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <I18nProvider locale={locale}>{children}</I18nProvider>
    </ThemeProvider>
  );
}
