import { action } from "@/server/lib/http";
import { SystemController } from "@/server/controllers/system.controller";

export const GET = action(SystemController.simulatorConversation);
