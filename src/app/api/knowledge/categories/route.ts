import { action } from "@/server/lib/http";
import { ContentController } from "@/server/controllers/content.controller";

export const GET = action(ContentController.listKbCategories);
export const POST = action(ContentController.createKbCategory);
