import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Arabic } from "next/font/google";
import { Providers } from "@/components/layout/providers";
import { getI18n } from "@/i18n/server";
import "./globals.css";

const plexSans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500", "600"] });
const plexArabic = IBM_Plex_Sans_Arabic({ variable: "--font-plex-arabic", subsets: ["arabic"], weight: ["400", "500", "600", "700"] });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: { default: t("common.appName"), template: `%s · ${t("common.appName")}` } };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir } = await getI18n();
  return (
    // suppressHydrationWarning: next-themes sets the class before hydration, and browser
    // extensions (ColorZilla, Grammarly…) inject attributes. Applies to <html>/<body> only.
    <html
      lang={locale}
      dir={dir}
      className={`${plexSans.variable} ${plexMono.variable} ${plexArabic.variable} antialiased`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <Providers locale={locale}>{children}</Providers>
      </body>
    </html>
  );
}
