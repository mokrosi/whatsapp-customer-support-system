import type { NextRequest } from "next/server";
import { MANAGERS, requireUser } from "@/server/lib/http";
import { AnalyticsService } from "@/server/services/analytics.service";
import { ANALYTICS_RANGES, type AnalyticsRange } from "@/types/analytics";

export const AnalyticsController = {
  /** GET /api/analytics?range=7d|30d|90d — service analytics for admins and supervisors. */
  async report(req: NextRequest) {
    await requireUser(MANAGERS);
    const raw = req.nextUrl.searchParams.get("range");
    const range: AnalyticsRange = (ANALYTICS_RANGES as readonly string[]).includes(raw ?? "") ? (raw as AnalyticsRange) : "30d";
    return AnalyticsService.report(range);
  },
};
