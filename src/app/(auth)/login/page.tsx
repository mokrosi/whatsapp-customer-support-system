import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/layout/login-form";
import { LanguageSwitcher, ThemeSwitcher } from "@/components/layout/preferences";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getI18n } from "@/i18n/server";
import { env } from "@/server/config/env";
import { UserModel } from "@/server/models/user.model";

// Reads the live account list, so never prerender.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("layout.login.title") };
}

export default async function LoginPage() {
  const { t } = await getI18n();
  // Prototype convenience: list seeded accounts while the profile switcher is enabled.
  const accounts = env.profileSwitcher
    ? (await UserModel.listStaff()).filter((s) => s.isActive).map((s) => ({ email: s.email, name: s.name, role: s.role }))
    : [];

  return (
    <TooltipProvider>
      <div className="flex min-h-dvh flex-col bg-background">
        <header className="flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="size-7" />
            <span className="text-sm font-semibold">{t("common.appName")}</span>
          </div>
          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
        </header>
        <main className="flex flex-1 items-start justify-center px-5 pb-12 pt-[8vh]">
          <Suspense>
            <LoginForm testAccounts={accounts} testPassword={env.profileSwitcher && !env.isProd ? env.seedPassword : null} />
          </Suspense>
        </main>
      </div>
    </TooltipProvider>
  );
}
