import type { MessageDTO, StaffDTO, TicketListItem, WhatsAppState } from "./api";

/** Events pushed from the server to browsers over Socket.IO. */
export type ServerToClientEvents = {
  "ticket:update": (ticket: TicketListItem) => void;
  "message:new": (message: MessageDTO) => void;
  "staff:update": (staff: StaffDTO[]) => void;
  "wa:state": (state: WhatsAppState) => void;
  "settings:update": () => void;
  /** Personal notification for one user (e.g. a ticket was assigned to you). */
  notify: (n: { title: string; body?: string; ticketId?: number }) => void;
};

export type ClientToServerEvents = {
  "ticket:watch": (ticketId: number) => void;
  "ticket:unwatch": (ticketId: number) => void;
};

export const ROOMS = {
  staff: "staff",
  simulator: "simulator",
  user: (id: number) => `user:${id}`,
};
