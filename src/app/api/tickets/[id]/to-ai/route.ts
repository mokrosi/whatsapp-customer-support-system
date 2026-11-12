import { action } from "@/server/lib/http";
import { TicketsController } from "@/server/controllers/tickets.controller";

export const POST = action(TicketsController.transferToAi);
