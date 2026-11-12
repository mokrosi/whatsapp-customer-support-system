import { action } from "@/server/lib/http";
import { SettingsController } from "@/server/controllers/settings.controller";

export const GET = action(SettingsController.get);
