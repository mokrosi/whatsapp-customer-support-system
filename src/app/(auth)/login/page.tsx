import { Bot, MessagesSquare, Users, Zap } from "lucide-react";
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

  const features = [
    { icon: Bot, text: t("common.sender.ai") },
    { icon: Users, text: t("layout.nav.inbox") },
    { icon: Zap, text: t("layout.nav.quickReplies") },
  ];

  return (
    <TooltipProvider>
      <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <MessagesSquare className="size-5" />
            </span>
            <span className="text-base font-semibold text-sidebar-accent-foreground">{t("common.appName")}</span>
          </div>
          <div className="max-w-md space-y-6">
            <p className="text-3xl font-semibold leading-snug text-sidebar-accent-foreground">{t("layout.login.tagline")}</p>
            <ul className="space-y-3">
              {features.map((f) => (
                <li key={f.text} className="flex items-center gap-3 text-sm">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-primary">
                    <f.icon className="size-4" />
                  </span>
                  {f.text}
                </li>
              ))}
            </ul>
          </div>
          <span className="text-xs opacity-60">© {new Date().getFullYear()}</span>
        </aside>
        <main className="flex flex-col bg-background">
          <div className="flex justify-end gap-1 p-4">
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
          <div className="flex flex-1 items-center justify-center px-6 pb-16">
            <Suspense>
              <LoginForm testAccounts={accounts} testPassword={env.profileSwitcher && !env.isProd ? env.seedPassword : null} />
            </Suspense>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
