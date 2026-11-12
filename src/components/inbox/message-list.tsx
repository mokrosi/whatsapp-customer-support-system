"use client";

import { useEffect, useRef } from "react";
import type { MessageDTO } from "@/types/api";
import { MessageBubble } from "./message-bubble";

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", day: "2-digit", month: "short" });
}

/** Scrolling transcript, grouped by day; sticks to the bottom as messages arrive. */
export function MessageList({ messages }: { messages: MessageDTO[] }) {
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = messages.at(-1)?.id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  return (
    <div className="space-y-2 px-4 py-4">
      {messages.map((m, i) => {
        const day = dayLabel(m.createdAt);
        const showDay = i === 0 || day !== dayLabel(messages[i - 1].createdAt);
        return (
          <div key={m.id} className="space-y-2">
            {showDay && (
              <div className="flex justify-center">
                <span className="rounded-sm border bg-background px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {day}
                </span>
              </div>
            )}
            <MessageBubble m={m} />
          </div>
        );
      })}
      <div ref={endRef} />
    </div>
  );
}
