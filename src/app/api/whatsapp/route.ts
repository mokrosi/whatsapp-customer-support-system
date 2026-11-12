import { action } from "@/server/lib/http";
import { SettingsController } from "@/server/controllers/settings.controller";

export const GET = action(SettingsController.whatsapp);
export const POST = action(SettingsController.whatsappAction);
