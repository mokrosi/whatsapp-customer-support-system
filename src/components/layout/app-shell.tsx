"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { SWRConfig } from "swr";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useSocketEvent } from "@/hooks/use-socket";
import { SessionProvider, useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import type { SessionUser } from "@/types/api";
import { LanguageSwitcher, ThemeSwitcher } from "./preferences";
import { ProfileSwitcher } from "./profile-switcher";
import { Sidebar } from "./sidebar";
import { StatusSwitcher } from "./status-switcher";
import { KillSwitchBanner, SystemIndicators } from "./system-indicators";

function Notifications() {
  const router = useRouter();
  const { t } = useI18n();
  useSocketEvent("notify", (n) =>
    toast.info(n.ticketId ? t("layout.notify.assigned", { id: n.ticketId }) : n.title, {
      description: n.body,
      action: n.ticketId
        ? { label: t("layout.notify.open"), onClick: () => router.push(`/inbox?ticket=${n.ticketId}`) }
        : undefined,
    }),
  );
  return null;
}

function TopBar() {
  const { isAdmin } = useSession();
  return (
    <header className="flex h-12 shrink-0 items-center justify-end gap-2 border-b bg-card px-4">
      <SystemIndicators canConfigure={isAdmin} />
      <div className="mx-1 hidden h-6 w-px bg-border lg:block" />
      <StatusSwitcher />
      <LanguageSwitcher />
      <ThemeSwitcher />
      <ProfileSwitcher />
    </header>
  );
}

export function AppShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const { dir } = useI18n();
  return (
    <SWRConfig value={{ revalidateOnFocus: true, shouldRetryOnError: false }}>
      <SessionProvider initialUser={user}>
        <TooltipProvider delay={300}>
          <div className="flex h-dvh overflow-hidden">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <TopBar />
              <KillSwitchBanner />
              <main className="min-h-0 flex-1 overflow-auto">{children}</main>
            </div>
          </div>
          <Notifications />
          <Toaster position={dir === "rtl" ? "bottom-left" : "bottom-right"} richColors closeButton />
        </TooltipProvider>
      </SessionProvider>
    </SWRConfig>
  );
}
