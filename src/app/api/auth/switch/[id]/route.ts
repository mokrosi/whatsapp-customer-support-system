import { action } from "@/server/lib/http";
import { AuthController } from "@/server/controllers/auth.controller";

export const POST = action(AuthController.switchProfile);
