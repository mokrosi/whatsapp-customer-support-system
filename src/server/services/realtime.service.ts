import type { Server } from "socket.io";
import { TicketModel } from "@/server/models/ticket.model";
import { UserModel } from "@/server/models/user.model";
import type { MessageDTO, WhatsAppState } from "@/types/api";
import { ROOMS, type ClientToServerEvents, type ServerToClientEvents } from "@/types/realtime";

export type IO = Server<ClientToServerEvents, ServerToClientEvents>;

// Socket.IO is created by server.ts; route handlers reach it through globalThis.
const g = globalThis as unknown as { __io?: IO };

export function setIO(io: IO) {
  g.__io = io;
}

function io() {
  return g.__io;
}

export const Realtime = {
  async ticket(ticketId: number) {
    const server = io();
    if (!server) return;
    const item = await TicketModel.getListItem(ticketId);
    if (item) server.to(ROOMS.staff).emit("ticket:update", item);
  },

  message(message: MessageDTO) {
    const server = io();
    if (!server) return;
    server.to(ROOMS.staff).emit("message:new", message);
    if (message.kind === "message") server.to(ROOMS.simulator).emit("message:new", message);
  },

  async staff() {
    const server = io();
    if (!server) return;
    server.to(ROOMS.staff).emit("staff:update", await UserModel.listStaff());
  },

  whatsapp(state: WhatsAppState) {
    io()?.to(ROOMS.staff).emit("wa:state", state);
  },

  settings() {
    io()?.to(ROOMS.staff).emit("settings:update");
  },

  notify(userId: number, n: { title: string; body?: string; ticketId?: number }) {
    io()?.to(ROOMS.user(userId)).emit("notify", n);
  },
};
