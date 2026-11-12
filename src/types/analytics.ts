import type { EscalationReason } from "./domain";

export const ANALYTICS_RANGES = ["7d", "30d", "90d"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

/** Headline numbers for one period. Durations are seconds; rates are 0–1. */
export type AnalyticsKpis = {
  conversations: number;
  closed: number;
  aiResolved: number;
  /** aiResolved / closed */
  aiResolutionRate: number | null;
  escalated: number;
  /** escalated / conversations */
  escalationRate: number | null;
  avgWaitSeconds: number | null;
  avgFirstResponseSeconds: number | null;
  avgResolutionSeconds: number | null;
  csat: number | null;
  ratingsCount: number;
  newCustomers: number;
  returningCustomers: number;
};

export type AnalyticsDTO = {
  range: AnalyticsRange;
  days: number;
  timezone: string;
  from: string;
  to: string;
  current: AnalyticsKpis;
  previous: AnalyticsKpis;
  /** One row per local day, oldest first. */
  daily: { date: string; ai: number; staff: number; open: number }[];
  escalationReasons: { reason: EscalationReason; count: number }[];
  departments: { id: number; slug: string; name: string; nameAr: string | null; count: number }[];
  /** Customer messages by local weekday (0 = Sunday) × hour. */
  heatmap: { dow: number; hour: number; count: number }[];
  ratings: { rating: number; count: number }[];
  languages: { ar: number; en: number };
  staff: {
    id: number;
    name: string;
    handled: number;
    closed: number;
    avgFirstResponseSeconds: number | null;
    avgResolutionSeconds: number | null;
    avgRating: number | null;
  }[];
};
