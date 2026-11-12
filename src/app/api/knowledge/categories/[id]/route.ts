import { action } from "@/server/lib/http";
import { ContentController } from "@/server/controllers/content.controller";

export const PATCH = action(ContentController.updateKbCategory);
export const DELETE = action(ContentController.deleteKbCategory);
