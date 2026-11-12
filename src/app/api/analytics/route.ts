import { action } from "@/server/lib/http";
import { AnalyticsController } from "@/server/controllers/analytics.controller";

export const GET = action(AnalyticsController.report);
