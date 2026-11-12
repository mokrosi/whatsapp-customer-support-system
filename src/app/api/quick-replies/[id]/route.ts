import { action } from "@/server/lib/http";
import { ContentController } from "@/server/controllers/content.controller";

export const PATCH = action(ContentController.updateQuickReply);
export const DELETE = action(ContentController.deleteQuickReply);
