import { Badge } from "@/components/reui/badge";
import { STAFF_STATUS_LABEL, TICKET_STATUS_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StaffStatus, TicketStatus } from "@/types/domain";

/**
 * Ticket states are told apart by fill and border style, never colour:
 * Bot Active = dashed, Queued = outline, Open = solid black,
 * On Hold = striped gray, Closed = muted text.
 */
const TICKET_STYLE: Record<TicketStatus, string> = {
  bot_active: "border-dashed border-foreground/60 bg-background text-foreground",
  queued: "border-foreground bg-background text-foreground",
  open: "border-foreground bg-foreground text-background",
  on_hold: "border-foreground/30 bg-dashed-stripes text-foreground",
  closed: "border-border bg-muted text-muted-foreground",
};

export function TicketStatusBadge({ status, className }: { status: TicketStatus; className?: string }) {
  return (
    <Badge variant="outline" size="sm" className={cn("uppercase tracking-wide font-semibold", TICKET_STYLE[status], className)}>
      {TICKET_STATUS_LABEL[status]}
    </Badge>
  );
}

/** Available = filled, Away = half-filled, Offline = hollow. */
export function StaffStatusDot({
  status,
  inverted,
  className,
}: {
  status: StaffStatus;
  /** Use on dark (pressed) backgrounds. */
  inverted?: boolean;
  className?: string;
}) {
  const ink = inverted ? "var(--background)" : "var(--foreground)";
  return (
    <span
      aria-label={STAFF_STATUS_LABEL[status]}
      style={{
        borderColor: status === "offline" && !inverted ? "var(--muted-foreground)" : ink,
        background:
          status === "available" ? ink : status === "away" ? `linear-gradient(90deg, ${ink} 50%, transparent 50%)` : "transparent",
      }}
      className={cn("inline-block size-2.5 shrink-0 rounded-full border", className)}
    />
  );
}

export function StaffStatusLabel({ status }: { status: StaffStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <StaffStatusDot status={status} />
      {STAFF_STATUS_LABEL[status]}
    </span>
  );
}
