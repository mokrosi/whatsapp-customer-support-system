"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { SWRConfig } from "swr";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useSocketEvent } from "@/hooks/use-socket";
import { SessionProvider, useSession } from "@/hooks/use-session";
import type { SessionUser } from "@/types/api";
import { MainNav } from "./main-nav";
import { ProfileSwitcher } from "./profile-switcher";
import { StatusSwitcher } from "./status-switcher";
import { KillSwitchBanner, SystemIndicators } from "./system-indicators";

function Notifications() {
  const router = useRouter();
  useSocketEvent("notify", (n) =>
    toast(n.title, {
      description: n.body,
      action: n.ticketId ? { label: "Open", onClick: () => router.push(`/inbox?ticket=${n.ticketId}`) } : undefined,
    }),
  );
  return null;
}

function TopBar() {
  const { isAdmin } = useSession();
  return (
    <header className="flex h-12 shrink-0 items-stretch gap-4 border-b bg-background px-4">
      <Link href="/inbox" className="flex items-center gap-2 pr-2">
        <span className="flex size-6 items-center justify-center rounded-sm bg-foreground font-mono text-[11px] font-bold text-background">
          SD
        </span>
        <span className="hidden text-sm font-semibold tracking-tight xl:inline">Support Desk</span>
      </Link>
      <div className="min-w-0 flex-1">
        <MainNav />
      </div>
      <div className="flex items-center gap-3">
        <SystemIndicators canConfigure={isAdmin} />
        <StatusSwitcher />
        <ProfileSwitcher />
      </div>
    </header>
  );
}

export function AppShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  return (
    <SWRConfig value={{ revalidateOnFocus: true, shouldRetryOnError: false }}>
      <SessionProvider initialUser={user}>
        <TooltipProvider delay={300}>
          <div className="flex h-dvh flex-col overflow-hidden">
            <TopBar />
            <KillSwitchBanner />
            <main className="min-h-0 flex-1 overflow-auto">{children}</main>
          </div>
          <Notifications />
          <Toaster position="bottom-right" toastOptions={{ classNames: { toast: "rounded-md border-foreground/20" } }} />
        </TooltipProvider>
      </SessionProvider>
    </SWRConfig>
  );
}
