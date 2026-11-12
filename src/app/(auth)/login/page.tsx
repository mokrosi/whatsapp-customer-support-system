import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/layout/login-form";
import { env } from "@/server/config/env";
import { UserModel } from "@/server/models/user.model";

export const metadata: Metadata = { title: "Sign in" };
// Reads the live account list, so never prerender.
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  // Prototype convenience: list seeded accounts while the profile switcher is enabled.
  const accounts = env.profileSwitcher
    ? (await UserModel.listStaff()).filter((s) => s.isActive).map((s) => ({ email: s.email, name: s.name, role: s.role }))
    : [];

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-muted/50 px-4 py-10">
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-sm bg-foreground font-mono text-xs font-bold text-background">
          SD
        </span>
        <span className="text-sm font-semibold tracking-tight">Support Desk</span>
      </div>
      <Suspense>
        <LoginForm testAccounts={accounts} testPassword={env.profileSwitcher && !env.isProd ? env.seedPassword : null} />
      </Suspense>
    </div>
  );
}
