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
    <span className="inline-flex items-center gap-px" aria-label={t("tickets.ratingOf", { n: value })} dir="ltr">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={cn("size-3", i < value ? "fill-queued text-queued" : "fill-transparent text-muted-foreground/35")}
        />
      ))}
    </span>
  );
}

/** "Solved by AI" in violet, otherwise the escalation reason as plain text. */
export function OutcomeChip({ ticket }: { ticket: Pick<TicketListItem, "resolvedByAi" | "escalationReason"> }) {
  const { t } = useI18n();
  if (ticket.resolvedByAi) {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-ai-fg">
        <Bot className="size-3.5" />
        {t("tickets.solvedByAi")}
      </span>
    );
  }
  if (ticket.escalationReason) {
    return <span className="block truncate text-xs text-muted-foreground">{t(`common.escalation.${ticket.escalationReason}`)}</span>;
  }
  return <span className="text-muted-foreground">—</span>;
}
