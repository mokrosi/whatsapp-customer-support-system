export const ROLES = ["admin", "supervisor", "agent"] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_STATUSES = ["available", "away", "offline"] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];

export const TICKET_STATUSES = ["bot_active", "queued", "open", "on_hold", "closed"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const SENDER_TYPES = ["customer", "ai", "staff", "system"] as const;
export type SenderType = (typeof SENDER_TYPES)[number];

export const MESSAGE_KINDS = ["message", "internal_note", "event"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const MEDIA_TYPES = ["audio", "image", "video", "document", "sticker"] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

export const ESCALATION_REASONS = [
  "customer_request",
  "media_received",
  "ai_unresolved",
  "complaint",
  "order_not_found",
  "ai_disabled",
  "ai_error",
  "manual_takeover",
  "menu_selection",
] as const;
export type EscalationReason = (typeof ESCALATION_REASONS)[number];

export const ESCALATION_LABELS: Record<EscalationReason, string> = {
  customer_request: "Customer asked for a human",
  media_received: "Voice note / media needs review",
  ai_unresolved: "AI could not resolve after 2 attempts",
  complaint: "Complaint, refund or upset customer",
  order_not_found: "Order lookup returned no match",
  ai_disabled: "AI is switched off",
  ai_error: "AI provider error",
  manual_takeover: "Staff took over from AI",
  menu_selection: "Customer chose a department from the welcome menu",
};

/** Department slugs the AI can route to. "general" is the fallback queue. */
export const DEPARTMENT_SLUGS = ["orders", "billing", "it", "general"] as const;
export type DepartmentSlug = (typeof DEPARTMENT_SLUGS)[number];

export const WHATSAPP_WINDOW_HOURS = 24;
