"use client";

import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n/provider";
import type { MessageDTO } from "@/types/api";
import { MessageBubble } from "./message-bubble";

/** Scrolling transcript grouped by day; sticks to the bottom as messages arrive. */
export function MessageList({ messages }: { messages: MessageDTO[] }) {
  const { fmt } = useI18n();
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = messages.at(-1)?.id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  return (
    <div className="mx-auto max-w-4xl space-y-2.5 px-5 py-5">
      {messages.map((m, i) => {
        const day = fmt.dayLabel(m.createdAt);
        const showDay = i === 0 || day !== fmt.dayLabel(messages[i - 1].createdAt);
        return (
          <div key={m.id} className="space-y-2.5">
            {showDay && (
              <div className="sticky top-2 z-10 flex justify-center">
                <span className="rounded-full border bg-card px-3 py-0.5 text-[11px] font-medium text-muted-foreground shadow-xs">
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
