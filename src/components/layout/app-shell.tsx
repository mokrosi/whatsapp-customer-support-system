"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { toast } from "sonner";
import { SWRConfig } from "swr";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useSocketEvent } from "@/hooks/use-socket";
import { SessionProvider, useSession } from "@/hooks/use-session";
import { useInbox } from "@/hooks/use-tickets";
import { useI18n } from "@/i18n/provider";
import { playChime } from "@/lib/notification-sound";
import type { SessionUser } from "@/types/api";
import { LanguageSwitcher, SoundToggle, ThemeSwitcher } from "./preferences";
import { ProfileSwitcher } from "./profile-switcher";
import { Sidebar } from "./sidebar";
import { StatusSwitcher } from "./status-switcher";
import { KillSwitchBanner, SystemIndicators } from "./system-indicators";

/**
 * Toasts + chime for things that need the agent's attention:
 * a ticket assigned to me, a customer writing in one of my chats,
 * and a new ticket arriving in my queue. Also shows the count in the tab title.
 */
function Notifications() {
  const router = useRouter();
  const { t } = useI18n();
  const { data: inbox } = useInbox();

  useSocketEvent("notify", (n) => {
    playChime("ticket");
    toast.info(n.ticketId ? t("layout.notify.assigned", { id: n.ticketId }) : n.title, {
      description: n.body,
      action: n.ticketId
        ? { label: t("layout.notify.open"), onClick: () => router.push(`/inbox?ticket=${n.ticketId}`) }
        : undefined,
    });
  });

  // A customer wrote in one of my open chats.
  useSocketEvent("message:new", (m) => {
    if (m.kind !== "message" || m.senderType !== "customer") return;
    if (inbox?.mine.some((x) => x.id === m.ticketId)) playChime("message");
  });

  // New tickets in my queue (skip the first load).
  const seenQueue = useRef<Set<number> | null>(null);
  const queueIds = inbox?.queue.map((x) => x.id).join(",");
  useEffect(() => {
    if (queueIds === undefined) return;
    const ids = new Set(queueIds ? queueIds.split(",").map(Number) : []);
    if (seenQueue.current && [...ids].some((id) => !seenQueue.current!.has(id))) playChime("ticket");
    seenQueue.current = ids;
  }, [queueIds]);

  // "(3) Inbox · Support Desk" — unread in my chats + waiting in queue.
  const pending = (inbox?.mine.reduce((n, x) => n + x.unreadCount, 0) ?? 0) + (inbox?.queue.length ?? 0);
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, "");
    document.title = pending > 0 ? `(${pending}) ${base}` : base;
  }, [pending]);

  return null;
}

function TopBar() {
  const { isAdmin } = useSession();
  return (
    <header className="flex h-12 shrink-0 items-center justify-end gap-2 border-b bg-card px-4">
      <SystemIndicators canConfigure={isAdmin} />
      <div className="mx-1 hidden h-6 w-px bg-border lg:block" />
      <StatusSwitcher />
      <SoundToggle />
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
          <div className="relative flex h-dvh overflow-hidden">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <TopBar />
              <KillSwitchBanner />
              <main className="relative min-h-0 flex-1 overflow-auto">{children}</main>
            </div>
          </div>
          <Notifications />
          <Toaster position={dir === "rtl" ? "bottom-left" : "bottom-right"} richColors closeButton />
        </TooltipProvider>
      </SessionProvider>
    </SWRConfig>
  );
}
