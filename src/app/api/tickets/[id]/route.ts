import { action } from "@/server/lib/http";
import { TicketsController } from "@/server/controllers/tickets.controller";

export const GET = action(TicketsController.detail);
