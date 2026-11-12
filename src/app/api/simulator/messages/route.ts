import { action } from "@/server/lib/http";
import { SystemController } from "@/server/controllers/system.controller";

export const POST = action(SystemController.simulatorSend);
