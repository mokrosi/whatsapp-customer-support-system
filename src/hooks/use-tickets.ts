"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/api";
import type { TicketDetail, TicketListItem } from "@/types/api";
import { useSocketEvent } from "./use-socket";

export type InboxData = {
  mine: TicketListItem[];
  queue: TicketListItem[];
  ai: TicketListItem[];
  hold: TicketListItem[];
};

/** Inbox tab lists, refreshed whenever any ticket changes. */
export function useInbox() {
  const swr = useSWR<InboxData>("/api/inbox", fetcher);
  useSocketEvent("ticket:update", () => void swr.mutate());
  useSocketEvent("staff:update", () => void swr.mutate());
  return swr;
}

/** One ticket with messages; new messages are appended live. */
export function useTicket(id: number | null) {
  const key = id ? `/api/tickets/${id}` : null;
  const swr = useSWR<TicketDetail>(key, fetcher, { keepPreviousData: false });

  useSocketEvent("message:new", (m) => {
    if (m.ticketId !== id) return;
    void swr.mutate(
      (cur) => (cur && !cur.messages.some((x) => x.id === m.id) ? { ...cur, messages: [...cur.messages, m] } : cur),
      { revalidate: false },
    );
  });
  useSocketEvent("ticket:update", (t) => {
    if (t.id === id) void swr.mutate();
  });
  return swr;
}
