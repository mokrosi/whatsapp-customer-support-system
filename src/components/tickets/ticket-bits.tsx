"use client";

import { Bot, Star } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { TicketListItem } from "@/types/api";

/** Five small stars, filled in amber up to the rating. */
export function RatingStars({ value }: { value: number | null }) {
  const { t } = useI18n();
  if (value === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={t("tickets.ratingOf", { n: value })} dir="ltr">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={cn("size-3.5", i < value ? "fill-queued text-queued" : "fill-transparent text-muted-foreground/40")}
        />
      ))}
    </span>
  );
}

/** "Solved by AI" (violet) or the escalation reason as a soft chip. */
export function OutcomeChip({ ticket }: { ticket: Pick<TicketListItem, "resolvedByAi" | "escalationReason"> }) {
  const { t } = useI18n();
  if (ticket.resolvedByAi) {
    return (
      <span className="inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full bg-ai/12 px-2 text-[11px] font-medium text-ai-fg ring-1 ring-inset ring-ai/25">
        <Bot className="size-3.5" />
        {t("tickets.solvedByAi")}
      </span>
    );
  }
  if (ticket.escalationReason) {
    return (
      <span className="inline-flex h-6 max-w-full items-center truncate rounded-full bg-muted px-2 text-[11px] text-muted-foreground ring-1 ring-inset ring-border">
        {t(`common.escalation.${ticket.escalationReason}`)}
      </span>
    );
  }
  return <span className="text-muted-foreground">—</span>;
}
