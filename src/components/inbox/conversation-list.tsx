"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/page-header";
import type { InboxData } from "@/hooks/use-tickets";
import { cn } from "@/lib/utils";
import { ConversationListItem } from "./conversation-list-item";

export type InboxTab = keyof InboxData;

const TABS: { key: InboxTab; label: string; empty: string; hint: string }[] = [
  { key: "mine", label: "My Chats", empty: "No open chats", hint: "Tickets assigned to you appear here." },
  { key: "queue", label: "Queue", empty: "Queue is empty", hint: "Escalated tickets waiting for a free agent." },
  { key: "ai", label: "Live AI", empty: "No live AI chats", hint: "Conversations the AI is handling right now." },
  { key: "hold", label: "On Hold", empty: "Nothing on hold", hint: "Tickets parked while waiting on someone else." },
];

export function ConversationList({
  data,
  tab,
  onTabChange,
  selectedId,
  onSelect,
}: {
  data: InboxData | undefined;
  tab: InboxTab;
  onTabChange: (t: InboxTab) => void;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const [query, setQuery] = useState("");
  const items = useMemo(() => {
    const list = data?.[tab] ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (t) =>
        String(t.id).includes(q) ||
        t.customer.phone.includes(q) ||
        (t.customer.name ?? "").toLowerCase().includes(q) ||
        (t.lastMessagePreview ?? "").toLowerCase().includes(q),
    );
  }, [data, tab, query]);
  const current = TABS.find((t) => t.key === tab)!;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid grid-cols-4 border-b" role="tablist" aria-label="Conversation lists">
        {TABS.map((t) => {
          const count = data?.[t.key].length ?? 0;
          const unread = t.key === "mine" ? (data?.mine.reduce((n, x) => n + x.unreadCount, 0) ?? 0) : 0;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => onTabChange(t.key)}
              className={cn(
                "flex flex-col items-center gap-0.5 border-b-2 px-1 py-2 text-[11px] font-medium",
                tab === t.key ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="whitespace-nowrap">{t.label}</span>
              <span
                className={cn(
                  "tabular min-w-6 rounded-sm border px-1 text-[11px] leading-4",
                  unread > 0 ? "border-foreground bg-foreground text-background" : "border-border",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
      <div className="border-b p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, phone, #ticket"
            className="h-7 pl-7 text-xs"
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        {items.length === 0 ? (
          <EmptyState title={query ? "No matches" : current.empty} hint={query ? undefined : current.hint} />
        ) : (
          <ul className="divide-y">
            {items.map((t) => (
              <li key={t.id}>
                <ConversationListItem ticket={t} selected={t.id === selectedId} onClick={() => onSelect(t.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
