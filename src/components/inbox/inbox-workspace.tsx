"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { EmptyState } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/hooks/use-session";
import { useInbox, useTicket } from "@/hooks/use-tickets";
import { api } from "@/lib/api";
import { ChatWindow } from "./chat-window";
import { ConversationList, type InboxTab } from "./conversation-list";
import { CustomerPanel } from "./customer-panel";

const TAB_FOR_STATUS: Record<string, InboxTab> = { open: "mine", queued: "queue", bot_active: "ai", on_hold: "hold" };

/** Page 1 — three-column live support workspace. */
export function InboxWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { user } = useSession();
  const selectedId = params.get("ticket") ? Number(params.get("ticket")) : null;
  const [tab, setTab] = useState<InboxTab>((params.get("tab") as InboxTab) || "mine");

  const inbox = useInbox();
  const ticket = useTicket(selectedId);

  const select = useCallback(
    (id: number) => {
      const q = new URLSearchParams(params);
      q.set("ticket", String(id));
      router.replace(`${pathname}?${q}`, { scroll: false });
    },
    [params, pathname, router],
  );

  // Jumping in from a notification: once per ticket, switch to the tab it lives in.
  const status = ticket.data?.status;
  const ticketId = ticket.data?.id;
  const [tabSyncedFor, setTabSyncedFor] = useState<number | null>(null);
  if (ticketId && status && inbox.data && tabSyncedFor !== ticketId) {
    setTabSyncedFor(ticketId);
    const inCurrent = inbox.data[tab].some((t) => t.id === ticketId);
    if (!inCurrent && TAB_FOR_STATUS[status]) setTab(TAB_FOR_STATUS[status]);
  }

  // Clear unread badge when viewing my own ticket.
  const unread = ticket.data?.unreadCount ?? 0;
  const assigneeId = ticket.data?.assignee?.id;
  useEffect(() => {
    if (ticketId && unread > 0 && assigneeId === user.id) void api.post(`/api/tickets/${ticketId}/read`);
  }, [ticketId, unread, assigneeId, user.id]);

  const refresh = () => {
    void ticket.mutate();
    void inbox.mutate();
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_320px]">
      <aside className="min-h-0 border-r">
        <ConversationList data={inbox.data} tab={tab} onTabChange={setTab} selectedId={selectedId} onSelect={select} />
      </aside>

      <section className="min-h-0">
        {!selectedId ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState title="Select a conversation" hint="Pick a chat from the list, or claim one waiting in the queue." />
          </div>
        ) : ticket.error ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState title="Cannot open this ticket" hint={(ticket.error as Error).message} />
          </div>
        ) : !ticket.data ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-2/3" />
          </div>
        ) : (
          <ChatWindow ticket={ticket.data} onChanged={refresh} />
        )}
      </section>

      <aside className="hidden min-h-0 border-l xl:block">
        {ticket.data ? (
          <CustomerPanel ticket={ticket.data} onChanged={refresh} />
        ) : (
          <EmptyState title="Customer details" hint="Customer info, orders and actions show here." />
        )}
      </aside>
    </div>
  );
}
