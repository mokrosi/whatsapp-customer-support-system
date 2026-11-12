import type {
  EscalationReason,
  MediaType,
  MessageKind,
  Role,
  SenderType,
  StaffStatus,
  TicketStatus,
} from "./domain";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  status: StaffStatus;
  maxChats: number;
  departmentIds: number[];
};

export type DepartmentDTO = {
  id: number;
  slug: string;
  name: string;
  nameAr: string | null;
  description: string;
  isFallback: boolean;
  /** All tickets ever routed to this department / those not closed yet. */
  ticketCount: number;
  openTicketCount: number;
};

export type StaffDTO = {
  id: number;
  name: string;
  email: string;
  role: Role;
  title: string | null;
  status: StaffStatus;
  maxChats: number;
  isActive: boolean;
  departmentIds: number[];
  activeChats: number;
  onHold: number;
  closedToday: number;
  createdAt: string;
  lastAssignedAt: string | null;
  statusChangedAt: string;
};

export type HandoffSummaryDTO = { wants: string; orderNumber: string | null; reason: string };

export type TicketListItem = {
  id: number;
  status: TicketStatus;
  customer: { id: number; name: string | null; phone: string; isSimulated: boolean };
  department: { id: number; name: string; nameAr: string | null; slug: string } | null;
  assignee: { id: number; name: string } | null;
  subject: string | null;
  escalationReason: EscalationReason | null;
  holdReason: string | null;
  holdKeepAssigned: boolean | null;
  lastMessageAt: string;
  lastMessagePreview: string | null;
  lastCustomerMessageAt: string | null;
  unreadCount: number;
  resolvedByAi: boolean;
  humanInvolved: boolean;
  rating: number | null;
  queuedAt: string | null;
  createdAt: string;
  closedAt: string | null;
};

export type MessageDTO = {
  id: number;
  ticketId: number;
  kind: MessageKind;
  senderType: SenderType;
  sender: { id: number; name: string } | null;
  body: string;
  mediaType: MediaType | null;
  mediaUrl: string | null;
  mediaMime: string | null;
  deliveryStatus: string | null;
  /** Lifecycle event data (kind = "event" and transfer notes); render via i18n when present. */
  meta: {
    event: string;
    vars?: Record<string, string | number | boolean | null>;
    /** Welcome-menu choices the customer can reply with. */
    options?: { key: string; label: string }[];
  } | null;
  createdAt: string;
};

export type OrderDTO = {
  id: number;
  orderNumber: string;
  customerPhone: string;
  customerName: string;
  items: { name: string; qty: number; price: number }[];
  total: string;
  currency: string;
  status: string;
  deliveryAddress: string | null;
  eta: string | null;
  placedAt: string;
};

export type TicketEventDTO = {
  id: number;
  type: string;
  actor: { id: number; name: string } | null;
  data: Record<string, unknown>;
  createdAt: string;
};

export type TicketDetail = TicketListItem & {
  handoffSummary: HandoffSummaryDTO | null;
  aiFailedAttempts: number;
  reopenCount: number;
  messages: MessageDTO[];
  orders: OrderDTO[];
  events: TicketEventDTO[];
};

export type QuickReplyDTO = {
  id: number;
  shortcut: string;
  title: string;
  /** English text; placeholders {{customer}} {{agent}} {{company}} {{ticket}}. */
  body: string;
  /** Arabic text, used when the customer writes in Arabic. */
  bodyAr: string | null;
  updatedAt: string;
};

export type KbArticleDTO = {
  id: number;
  title: string;
  categoryId: number | null;
  /** Category name (English); kept in sync with the category. */
  category: string;
  content: string;
  isPublished: boolean;
  alwaysInclude: boolean;
  updatedAt: string;
  updatedBy: { id: number; name: string } | null;
};

export type KbCategoryDTO = {
  id: number;
  name: string;
  nameAr: string | null;
  description: string;
  sortOrder: number;
  articleCount: number;
};

export type WhatsAppState = {
  status: "disabled" | "connecting" | "qr" | "connected" | "disconnected";
  qrDataUrl: string | null;
  me: { id: string; name: string | null } | null;
  lastError: string | null;
  updatedAt: string;
};

export type DashboardDTO = {
  conversationsToday: number;
  aiSolvedPctToday: number | null;
  aiSolvedToday: number;
  closedToday: number;
  waitingInQueue: number;
  avgWaitSeconds: number | null;
  botActive: number;
  openNow: number;
  onHold: number;
  queueByDepartment: { departmentId: number; slug: string; name: string; queued: number; open: number }[];
  staff: StaffDTO[];
};

export type CustomerSort = "recent" | "tickets" | "name";

export type CustomerListItem = {
  id: number;
  name: string | null;
  phone: string;
  isSimulated: boolean;
  firstSeen: string;
  ticketCount: number;
  messageCount: number;
  lastContactAt: string | null;
  openTicket: { id: number; status: TicketStatus } | null;
  avgRating: number | null;
};

export type CustomerProfile = {
  id: number;
  name: string | null;
  phone: string;
  isSimulated: boolean;
  firstSeen: string;
  lastContactAt: string | null;
  preferredLanguage: "en" | "ar" | null;
  stats: {
    ticketCount: number;
    messageCount: number;
    resolvedByAi: number;
    escalated: number;
    avgRating: number | null;
    ratingsCount: number;
    avgResolutionSeconds: number | null;
    mostCommonDepartment: { id: number; slug: string; name: string; nameAr: string | null } | null;
  };
  tickets: TicketListItem[];
  orders: OrderDTO[];
};

export type ApiError = { error: string; code?: string; details?: unknown };
