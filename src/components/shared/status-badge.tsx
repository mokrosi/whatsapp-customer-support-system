"use client";

import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { StaffStatus, TicketStatus } from "@/types/domain";

/**
 * One hue per ticket state. Render status as a dot + coloured text;
 * `tint` is a faint background for selected rows / active filters only.
 */
export const TICKET_TONE: Record<TicketStatus, { dot: string; text: string; tint: string }> = {
  bot_active: { dot: "bg-ai", text: "text-ai-fg", tint: "bg-ai/8" },
  queued: { dot: "bg-queued", text: "text-queued-fg", tint: "bg-queued/10" },
  open: { dot: "bg-open", text: "text-open-fg", tint: "bg-open/8" },
  on_hold: { dot: "bg-hold", text: "text-hold-fg", tint: "bg-hold/8" },
  closed: { dot: "bg-closed", text: "text-closed-fg", tint: "bg-closed/8" },
};

/** Small coloured dot; `pulse` only for live states (e.g. AI chatting). */
export function StatusDot({ className, pulse }: { className?: string; pulse?: boolean }) {
  return (
    <span className={cn("relative inline-flex size-2 shrink-0 rounded-full", className)}>
      {pulse && <span className={cn("absolute inset-0 animate-ping rounded-full opacity-50", className)} />}
    </span>
  );
}

export function TicketStatusBadge({ status, className }: { status: TicketStatus; className?: string }) {
  const { t } = useI18n();
  const tone = TICKET_TONE[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium", tone.text, className)}>
      <StatusDot className={tone.dot} pulse={status === "bot_active"} />
      {t(`common.ticketStatus.${status}`)}
    </span>
  );
}

const STAFF_DOT: Record<StaffStatus, string> = {
  available: "bg-open",
  away: "bg-queued",
  offline: "bg-transparent ring-1 ring-inset ring-closed",
};

export function StaffStatusDot({ status, className }: { status: StaffStatus; className?: string }) {
  const { t } = useI18n();
  return (
    <span
      aria-label={t(`common.staffStatus.${status}`)}
      className={cn("inline-block size-2 shrink-0 rounded-full", STAFF_DOT[status], className)}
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
