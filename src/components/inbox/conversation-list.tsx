"use client";

import { Bot, Clock4, Inbox, PauseCircle, Search, type LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/page-header";
import type { InboxData } from "@/hooks/use-tickets";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import { ConversationListItem } from "./conversation-list-item";

export type InboxTab = keyof InboxData;

const TABS: {
  key: InboxTab;
  label: MessageKey;
  empty: MessageKey;
  hint: MessageKey;
  icon: LucideIcon;
  /** Chip colour when the count is above zero. */
  chip: string;
}[] = [
  { key: "mine", label: "inbox.tabs.mine", empty: "inbox.empty.mine", hint: "inbox.empty.mineHint", icon: Inbox, chip: "bg-primary text-primary-foreground" },
  { key: "queue", label: "inbox.tabs.queue", empty: "inbox.empty.queue", hint: "inbox.empty.queueHint", icon: Clock4, chip: "bg-queued text-[oklch(0.25_0.05_60)]" },
  { key: "ai", label: "inbox.tabs.ai", empty: "inbox.empty.ai", hint: "inbox.empty.aiHint", icon: Bot, chip: "bg-ai text-white" },
  { key: "hold", label: "inbox.tabs.hold", empty: "inbox.empty.hold", hint: "inbox.empty.holdHint", icon: PauseCircle, chip: "bg-hold text-white" },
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
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const items = useMemo(() => {
    const list = data?.[tab] ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (x) =>
        String(x.id).includes(q.replace("#", "")) ||
        x.customer.phone.includes(q.replace(/\D/g, "") || "\u0000") ||
        (x.customer.name ?? "").toLowerCase().includes(q) ||
        (x.lastMessagePreview ?? "").toLowerCase().includes(q),
    );
  }, [data, tab, query]);
  const current = TABS.find((x) => x.key === tab)!;

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="grid grid-cols-4 gap-1 border-b p-1.5" role="tablist" aria-label={t("inbox.pageTitle")}>
        {TABS.map((x) => {
          const count = data?.[x.key].length ?? 0;
          const active = tab === x.key;
          return (
            <button
              key={x.key}
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(x.key)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-colors",
                active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <span className="flex items-center gap-1">
                <x.icon className="size-3.5" />
                <span
                  className={cn(
                    "tabular min-w-5 rounded-full px-1.5 text-[10px] font-semibold leading-4",
                    count > 0 ? x.chip : "bg-muted text-muted-foreground",
                  )}
                >
                  {count}
                </span>
              </span>
              <span className="truncate">{t(x.label)}</span>
            </button>
          );
        })}
      </div>
      <div className="border-b p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("inbox.list.filter")}
            className="h-8 rounded-full ps-8 text-xs"
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        {items.length === 0 ? (
          <EmptyState
            icon={query ? Search : current.icon}
            title={query ? t("inbox.empty.noMatches") : t(current.empty)}
            hint={query ? undefined : t(current.hint)}
          />
        ) : (
          <ul className="space-y-0.5 p-1.5">
            {items.map((x) => (
              <li key={x.id}>
                <ConversationListItem ticket={x} selected={x.id === selectedId} onClick={() => onSelect(x.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
