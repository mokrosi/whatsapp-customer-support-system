import type { EscalationReason, Role, StaffStatus, TicketStatus } from "@/types/domain";

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  bot_active: "Bot Active",
  queued: "Queued",
  open: "Open",
  on_hold: "On Hold",
  closed: "Closed",
};

export const STAFF_STATUS_LABEL: Record<StaffStatus, string> = {
  available: "Available",
  away: "Away / Break",
  offline: "Offline",
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  supervisor: "Supervisor",
  agent: "Agent",
};

export const ESCALATION_SHORT: Record<EscalationReason, string> = {
  customer_request: "Asked for human",
  media_received: "Voice note / media",
  ai_unresolved: "AI unresolved ×2",
  complaint: "Complaint / refund",
  order_not_found: "Order not found",
  ai_disabled: "AI switched off",
  ai_error: "AI error",
  manual_takeover: "Taken over",
};

/** 96890000001 → +968 9000 0001 */
export function formatPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("968") && d.length === 11) return `+968 ${d.slice(3, 7)} ${d.slice(7)}`;
  return `+${d}`;
}

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function formatDuration(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

export function timeAgo(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "—";
  const secs = (now - new Date(iso).getTime()) / 1000;
  if (secs < 45) return "now";
  return formatDuration(secs);
}

export function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString([], {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export const isArabic = (s: string) => /[؀-ۿ]/.test(s);
