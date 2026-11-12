"use client";

import { useI18n } from "@/i18n/provider";
import type { CustomerProfile } from "@/types/api";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <div className="truncate text-xs text-muted-foreground">{label}</div>
      <div className="tabular mt-0.5 truncate text-lg font-semibold leading-7">{value}</div>
      {sub && (
        <div className="truncate text-[11px] text-muted-foreground" title={sub}>
          {sub}
        </div>
      )}
    </div>
  );
}

/** One bordered row of plain stat blocks (no icons, dividers between). */
export function CustomerStats({ profile }: { profile: CustomerProfile }) {
  const { t, fmt } = useI18n();
  const s = profile.stats;
  const pct = (n: number) => (s.ticketCount ? `${Math.round((n / s.ticketCount) * 100)}%` : undefined);

  return (
    <div className="grid grid-cols-2 divide-y rounded-lg border bg-card sm:grid-cols-3 sm:divide-y-0 lg:grid-cols-6 lg:divide-x rtl:lg:divide-x-reverse">
      <Stat
        label={t("customers.stats.tickets")}
        value={fmt.number(s.ticketCount)}
        sub={s.mostCommonDepartment ? `${t("customers.stats.topDepartment")}: ${fmt.department(s.mostCommonDepartment)}` : undefined}
      />
      <Stat label={t("customers.stats.messages")} value={fmt.number(s.messageCount)} />
      <Stat label={t("customers.stats.solvedByAi")} value={fmt.number(s.resolvedByAi)} sub={pct(s.resolvedByAi)} />
      <Stat label={t("customers.stats.escalated")} value={fmt.number(s.escalated)} sub={pct(s.escalated)} />
      <Stat
        label={t("customers.stats.avgRating")}
        value={s.avgRating === null ? "—" : `${s.avgRating.toFixed(1)} / 5`}
        sub={s.ratingsCount ? t("customers.stats.ratingsCount", { n: s.ratingsCount }) : undefined}
      />
      <Stat
        label={t("customers.stats.avgResolution")}
        value={s.avgResolutionSeconds === null ? "—" : fmt.duration(s.avgResolutionSeconds)}
      />
    </div>
  );
}
