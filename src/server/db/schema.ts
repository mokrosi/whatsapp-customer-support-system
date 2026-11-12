import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import {
  ESCALATION_REASONS,
  MEDIA_TYPES,
  MESSAGE_KINDS,
  ROLES,
  SENDER_TYPES,
  STAFF_STATUSES,
  TICKET_STATUSES,
} from "@/types/domain";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
const ts = (name: string) => timestamp(name, { withTimezone: true });

export const roleEnum = pgEnum("role", ROLES);
export const staffStatusEnum = pgEnum("staff_status", STAFF_STATUSES);
export const ticketStatusEnum = pgEnum("ticket_status", TICKET_STATUSES);
export const senderTypeEnum = pgEnum("sender_type", SENDER_TYPES);
export const messageKindEnum = pgEnum("message_kind", MESSAGE_KINDS);
export const mediaTypeEnum = pgEnum("media_type", MEDIA_TYPES);
export const escalationReasonEnum = pgEnum("escalation_reason", ESCALATION_REASONS);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("agent"),
  title: text("title"),
  status: staffStatusEnum("status").notNull().default("offline"),
  maxChats: integer("max_chats").notNull().default(4),
  isActive: boolean("is_active").notNull().default(true),
  lastAssignedAt: ts("last_assigned_at"),
  statusChangedAt: ts("status_changed_at").notNull().defaultNow(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  /** Arabic display name (customer menu + Arabic UI). Falls back to `name`. */
  nameAr: text("name_ar"),
  description: text("description").notNull().default(""),
  isFallback: boolean("is_fallback").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const userDepartments = pgTable(
  "user_departments",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    departmentId: integer("department_id")
      .notNull()
      .references(() => departments.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.departmentId] })],
);

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  /** Digits only, international format without "+", e.g. 96891234567. */
  phone: text("phone").notNull().unique(),
  name: text("name"),
  waJid: text("wa_jid"),
  /** Created from the in-app simulator; outbound messages are not sent to WhatsApp. */
  isSimulated: boolean("is_simulated").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const tickets = pgTable(
  "tickets",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity({ startWith: 1001 }),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id),
    status: ticketStatusEnum("status").notNull().default("bot_active"),
    departmentId: integer("department_id").references(() => departments.id),
    assignedTo: integer("assigned_to").references(() => users.id),
    subject: text("subject"),
    /** 3-line handoff summary written by the AI at escalation. */
    handoffSummary: jsonb("handoff_summary").$type<HandoffSummary>(),
    escalationReason: escalationReasonEnum("escalation_reason"),
    aiFailedAttempts: integer("ai_failed_attempts").notNull().default(0),
    /** Small scratch state for the rule-based fallback bot (e.g. pending order verification). */
    botState: jsonb("bot_state")
      .$type<{ pendingOrder?: string; stage?: "menu" | "faq"; lang?: "en" | "ar" }>()
      .notNull()
      .default({}),
    holdReason: text("hold_reason"),
    holdKeepAssigned: boolean("hold_keep_assigned"),
    lastCustomerMessageAt: ts("last_customer_message_at"),
    lastMessageAt: ts("last_message_at").notNull().defaultNow(),
    lastMessagePreview: text("last_message_preview"),
    unreadCount: integer("unread_count").notNull().default(0),
    escalatedAt: ts("escalated_at"),
    queuedAt: ts("queued_at"),
    assignedAt: ts("assigned_at"),
    firstAssignedAt: ts("first_assigned_at"),
    closedAt: ts("closed_at"),
    closedBy: integer("closed_by").references(() => users.id),
    /** True when the AI closed the conversation without any human involvement. */
    resolvedByAi: boolean("resolved_by_ai").notNull().default(false),
    humanInvolved: boolean("human_involved").notNull().default(false),
    reopenCount: integer("reopen_count").notNull().default(0),
    ratingRequestedAt: ts("rating_requested_at"),
    rating: integer("rating"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("tickets_status_idx").on(t.status),
    index("tickets_customer_idx").on(t.customerId),
    index("tickets_assigned_idx").on(t.assignedTo),
    index("tickets_department_idx").on(t.departmentId),
    // At most one unclosed ticket per customer.
    uniqueIndex("tickets_one_active_per_customer")
      .on(t.customerId)
      .where(sql`status <> 'closed'`),
  ],
);

export type MessageMeta = {
  event:
    | "escalated"
    | "taken_over"
    | "on_hold"
    | "resumed"
    | "closed"
    | "auto_closed"
    | "reopened"
    | "transferred"
    | "reassigned"
    /** Welcome menu sent to the customer; `options` are the numbered choices. */
    | "menu"
    /** Staff handed the conversation back to the AI. */
    | "to_ai";
  vars?: Record<string, string | number | boolean | null>;
  options?: { key: string; label: string }[];
};

export type HandoffSummary = {
  wants: string;
  orderNumber: string | null;
  reason: string;
};

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    /** WhatsApp message id; unique to deduplicate re-delivered events. */
    waMessageId: text("wa_message_id").unique(),
    kind: messageKindEnum("kind").notNull().default("message"),
    senderType: senderTypeEnum("sender_type").notNull(),
    senderUserId: integer("sender_user_id").references(() => users.id),
    body: text("body").notNull().default(""),
    mediaType: mediaTypeEnum("media_type"),
    mediaPath: text("media_path"),
    mediaMime: text("media_mime"),
    /** Structured data for lifecycle events so the UI can render them in any language. */
    meta: jsonb("meta").$type<MessageMeta>(),
    /** pending | sent | simulated | failed — outbound delivery state. */
    deliveryStatus: text("delivery_status"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("messages_ticket_idx").on(t.ticketId, t.createdAt)],
);

export const ticketEvents = pgTable(
  "ticket_events",
  {
    id: serial("id").primaryKey(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    actorUserId: integer("actor_user_id").references(() => users.id),
    data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("ticket_events_ticket_idx").on(t.ticketId)],
);

export const quickReplies = pgTable("quick_replies", {
  id: serial("id").primaryKey(),
  /** Always "quick_reply" now (24h templates were removed); kept for compatibility. */
  kind: text("kind").notNull().default("quick_reply"),
  shortcut: text("shortcut").notNull().unique(),
  title: text("title").notNull(),
  /** English text. Placeholders: {{customer}} {{agent}} {{company}} {{ticket}}. */
  body: text("body").notNull(),
  /** Arabic text (optional). Inserted when the customer writes in Arabic. */
  bodyAr: text("body_ar"),
  createdBy: integer("created_by").references(() => users.id),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const kbCategories = pgTable("kb_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  /** Arabic display name; falls back to `name`. */
  nameAr: text("name_ar"),
  description: text("description").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const kbArticles = pgTable(
  "kb_articles",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    categoryId: integer("category_id").references(() => kbCategories.id, { onDelete: "set null" }),
    /** Category name, kept in sync with kb_categories.name (feeds the search vector). */
    category: text("category").notNull().default("General"),
    content: text("content").notNull(),
    isPublished: boolean("is_published").notNull().default(true),
    /** Always injected into the AI prompt (short, essential facts). */
    alwaysInclude: boolean("always_include").notNull().default(false),
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      sql`to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(category,'') || ' ' || coalesce(content,''))`,
    ),
    updatedBy: integer("updated_by").references(() => users.id),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("kb_search_idx").using("gin", t.searchVector)],
);

export type OrderItem = { name: string; qty: number; price: number };

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  customerPhone: text("customer_phone").notNull(),
  customerName: text("customer_name").notNull(),
  items: jsonb("items").$type<OrderItem[]>().notNull().default([]),
  total: numeric("total", { precision: 10, scale: 3 }).notNull(),
  currency: text("currency").notNull().default("OMR"),
  status: text("status").notNull(),
  deliveryAddress: text("delivery_address"),
  eta: text("eta"),
  placedAt: ts("placed_at").notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});
