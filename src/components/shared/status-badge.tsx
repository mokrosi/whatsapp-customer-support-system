"use client";

import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { StaffStatus, TicketStatus } from "@/types/domain";

/** Soft tinted pill + solid dot; one hue per ticket state. */
export const TICKET_TONE: Record<TicketStatus, { pill: string; dot: string; text: string }> = {
  bot_active: { pill: "bg-ai/12 text-ai-fg ring-ai/25", dot: "bg-ai", text: "text-ai-fg" },
  queued: { pill: "bg-queued/15 text-queued-fg ring-queued/30", dot: "bg-queued", text: "text-queued-fg" },
  open: { pill: "bg-open/12 text-open-fg ring-open/25", dot: "bg-open", text: "text-open-fg" },
  on_hold: { pill: "bg-hold/12 text-hold-fg ring-hold/25", dot: "bg-hold", text: "text-hold-fg" },
  closed: { pill: "bg-closed/12 text-closed-fg ring-closed/25", dot: "bg-closed", text: "text-closed-fg" },
};

export function TicketStatusBadge({ status, className }: { status: TicketStatus; className?: string }) {
  const { t } = useI18n();
  const tone = TICKET_TONE[status];
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[11px] font-medium ring-1 ring-inset",
        tone.pill,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", tone.dot, status === "bot_active" && "animate-pulse")} />
      {t(`common.ticketStatus.${status}`)}
    </span>
  );
}

const STAFF_DOT: Record<StaffStatus, string> = {
  available: "bg-open",
  away: "bg-queued",
  offline: "bg-transparent ring-1 ring-inset ring-closed",
};

export function StaffStatusDot({
  status,
  className,
}: {
  status: StaffStatus;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <span
      aria-label={t(`common.staffStatus.${status}`)}
      className={cn("inline-block size-2.5 shrink-0 rounded-full", STAFF_DOT[status], className)}
    />
  );
}

export function StaffStatusLabel({ status }: { status: StaffStatus }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <StaffStatusDot status={status} />
      {t(`common.staffStatus.${status}`)}
    </span>
  );
}
