"use client";

import { ChartColumn, ShieldAlert } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { Avatar } from "@/components/shared/field-label";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AnalyticsDTO, AnalyticsKpis, AnalyticsRange } from "@/types/analytics";
import { ANALYTICS_RANGES } from "@/types/analytics";
import { BarList, DailyVolumeChart, HoursHeatmap, SegmentedBar } from "./charts";
import { KpiTile, type Delta } from "./kpi-tile";
import { ChartCard, DataTable, SERIES, TooltipLayer, VIZ_ROOT } from "./viz";

const pctChange = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null);
const diff = (cur: number | null, prev: number | null) => (cur !== null && prev !== null ? cur - prev : null);

function RangeSelector({ value, onChange }: { value: AnalyticsRange; onChange: (r: AnalyticsRange) => void }) {
  const { t } = useI18n();
  return (
    <div className="inline-flex rounded-md border bg-card p-0.5" role="radiogroup" aria-label={t("analytics.range.label")}>
      {ANALYTICS_RANGES.map((r) => (
        <button
          key={r}
          role="radio"
          aria-checked={value === r}
          onClick={() => onChange(r)}
          className={cn(
            "h-7 rounded-[5px] px-3 text-xs font-medium transition-colors",
            value === r ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t(`analytics.range.${r}`)}
        </button>
      ))}
    </div>
  );
}

function Kpis({ cur, prev, days }: { cur: AnalyticsKpis; prev: AnalyticsKpis; days: number }) {
  const { t, fmt } = useI18n();
  const hasPrev = prev.conversations > 0 || prev.closed > 0;
  const d = (value: number | null, kind: Delta["kind"], upIsGood: boolean): Delta => ({
    value: hasPrev ? value : null,
    kind,
    upIsGood,
  });
  const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);
  const dur = (s: number | null) => (s === null ? "—" : fmt.duration(s));
  const pts = (a: number | null, b: number | null) => (a !== null && b !== null ? (a - b) * 100 : null);

  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      <KpiTile
        label={t("analytics.kpi.conversations")}
        value={fmt.number(cur.conversations)}
        hint={t("analytics.kpi.conversationsHint")}
        delta={d(pctChange(cur.conversations, prev.conversations), "percent", true)}
        days={days}
      />
      <KpiTile
        label={t("analytics.kpi.aiRate")}
        value={pct(cur.aiResolutionRate)}
        hint={t("analytics.kpi.aiRateHint", { ai: cur.aiResolved, closed: cur.closed })}
        delta={d(pts(cur.aiResolutionRate, prev.aiResolutionRate), "points", true)}
        days={days}
      />
      <KpiTile
        label={t("analytics.kpi.escalationRate")}
        value={pct(cur.escalationRate)}
        hint={t("analytics.kpi.escalationRateHint", { n: cur.escalated })}
        delta={d(pts(cur.escalationRate, prev.escalationRate), "points", false)}
        days={days}
      />
      <KpiTile
        label={t("analytics.kpi.csat")}
        value={cur.csat === null ? "—" : `${cur.csat.toFixed(1)} / 5`}
        valueDir="ltr"
        hint={t("analytics.kpi.csatHint", { n: cur.ratingsCount })}
        delta={d(diff(cur.csat, prev.csat), "rating", true)}
        days={days}
      />
      <KpiTile
        label={t("analytics.kpi.wait")}
        value={dur(cur.avgWaitSeconds)}
        hint={t("analytics.kpi.waitHint")}
        delta={d(diff(cur.avgWaitSeconds, prev.avgWaitSeconds), "duration", false)}
        days={days}
      />
      <KpiTile
        label={t("analytics.kpi.firstResponse")}
        value={dur(cur.avgFirstResponseSeconds)}
        hint={t("analytics.kpi.firstResponseHint")}
        delta={d(diff(cur.avgFirstResponseSeconds, prev.avgFirstResponseSeconds), "duration", false)}
        days={days}
      />
      <KpiTile
        label={t("analytics.kpi.resolution")}
        value={dur(cur.avgResolutionSeconds)}
        hint={t("analytics.kpi.resolutionHint")}
        delta={d(diff(cur.avgResolutionSeconds, prev.avgResolutionSeconds), "duration", false)}
        days={days}
      />
      <KpiTile
        label={t("analytics.kpi.customers")}
        value={fmt.number(cur.newCustomers + cur.returningCustomers)}
        hint={t("analytics.kpi.customersHint", { new: cur.newCustomers, returning: cur.returningCustomers })}
        delta={d(
          pctChange(cur.newCustomers + cur.returningCustomers, prev.newCustomers + prev.returningCustomers),
          "percent",
          true,
        )}
        days={days}
      />
    </div>
  );
}

function StaffTable({ rows }: { rows: AnalyticsDTO["staff"] }) {
  const { t, fmt } = useI18n();
  const dur = (s: number | null) => (s === null ? "—" : fmt.duration(s));
  const maxClosed = Math.max(1, ...rows.map((r) => r.closed));
  const cols = ["handled", "closed", "firstResponse", "resolution", "rating"] as const;
  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className="w-full min-w-[560px] text-start text-xs">
        <thead className="text-muted-foreground">
          <tr className="border-b">
            <th className="px-2 py-1.5 text-start font-medium">{t("analytics.staffCols.name")}</th>
            {cols.map((c) => (
              <th key={c} className="px-2 py-1.5 text-end font-medium">
                {t(`analytics.staffCols.${c}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-muted/40">
              <td className="px-2 py-1.5">
                <span className="flex items-center gap-2">
                  <Avatar name={r.name} className="size-6 text-[9px]" />
                  <span className="truncate font-medium">{r.name}</span>
                </span>
              </td>
              <td className="tabular px-2 py-1.5 text-end">{r.handled}</td>
              <td className="px-2 py-1.5">
                {/* thin in-row bar: closed relative to the busiest agent */}
                <span className="flex items-center justify-end gap-2">
                  <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block">
                    <span className="block h-full rounded-full" style={{ width: `${(r.closed / maxClosed) * 100}%`, background: SERIES.staff }} />
                  </span>
                  <span className="tabular w-6 text-end">{r.closed}</span>
                </span>
              </td>
              <td className="tabular px-2 py-1.5 text-end">{dur(r.avgFirstResponseSeconds)}</td>
              <td className="tabular px-2 py-1.5 text-end">{dur(r.avgResolutionSeconds)}</td>
              <td className="tabular px-2 py-1.5 text-end">{r.avgRating === null ? "—" : r.avgRating.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Admin / supervisor analytics: KPIs vs previous period and the charts below them. */
export function AnalyticsDashboard() {
  const { isManager } = useSession();
  const { t, fmt } = useI18n();
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const { data, isValidating } = useSWR<AnalyticsDTO>(isManager ? `/api/analytics?range=${range}` : null, fetcher, {
    keepPreviousData: true,
    refreshInterval: 60_000,
  });

  if (!isManager) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState icon={ShieldAlert} title={t("common.errors.managersOnly")} />
      </div>
    );
  }

  const noData = data && data.current.conversations === 0 && data.heatmap.length === 0;
  const empty = <EmptyState icon={ChartColumn} title={t("analytics.empty")} hint={t("analytics.emptyHint")} className="py-8" />;

  const reasons = (data?.escalationReasons ?? []).map((r) => ({
    key: r.reason,
    label: t(`common.escalation.${r.reason}`),
    value: r.count,
  }));
  const departments = (data?.departments ?? []).map((d) => ({ key: d.slug, label: fmt.department(d), value: d.count }));
  const ratings = [...(data?.ratings ?? [])].reverse().map((r) => ({ key: String(r.rating), label: t("analytics.stars", { n: r.rating }), value: r.count }));
  const names = { ai: t("analytics.series.ai"), staff: t("analytics.series.staff"), open: t("analytics.series.open") };

  return (
    <div className={cn("min-h-full", VIZ_ROOT)}>
      <PageHeader
        title={t("analytics.title")}
        description={t("analytics.description")}
        actions={<RangeSelector value={range} onChange={setRange} />}
      />
      <TooltipLayer>
        <div className={cn("space-y-3 p-5 transition-opacity", isValidating && data && "opacity-60")}>
          {!data ? (
            <div className="h-96" />
          ) : (
            <>
              <Kpis cur={data.current} prev={data.previous} days={data.days} />

              <div className="grid gap-3 lg:grid-cols-3">
                <ChartCard
                  className="lg:col-span-2"
                  title={t("analytics.charts.daily")}
                  hint={t("analytics.charts.dailyHint")}
                  empty={noData ? empty : undefined}
                  chart={<DailyVolumeChart data={data.daily} />}
                  table={
                    <DataTable
                      head={[t("analytics.table.date"), names.ai, names.staff, names.open, t("analytics.table.total")]}
                      rows={[...data.daily].reverse().map((d) => [d.date, d.ai, d.staff, d.open, d.ai + d.staff + d.open])}
                    />
                  }
                />
                <ChartCard
                  title={t("analytics.charts.reasons")}
                  hint={t("analytics.charts.reasonsHint")}
                  empty={reasons.length === 0 ? empty : undefined}
                  chart={<BarList rows={reasons} valueLabel={t("analytics.table.count")} />}
                  table={<DataTable head={[t("analytics.table.reason"), t("analytics.table.count")]} rows={reasons.map((r) => [r.label, r.value])} />}
                />

                <ChartCard
                  className="lg:col-span-2"
                  title={t("analytics.charts.heatmap")}
                  hint={t("analytics.charts.heatmapHint", { tz: data.timezone })}
                  empty={data.heatmap.length === 0 ? empty : undefined}
                  chart={<HoursHeatmap cells={data.heatmap} />}
                  table={
                    <DataTable
                      head={[t("analytics.table.day"), t("analytics.heat.hour"), t("analytics.table.count")]}
                      rows={[...data.heatmap]
                        .sort((a, b) => b.count - a.count)
                        .map((c) => [
                          new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(new Date(Date.UTC(2024, 0, 7 + c.dow))),
                          `${String(c.hour).padStart(2, "0")}:00`,
                          c.count,
                        ])}
                    />
                  }
                />
                <ChartCard
                  title={t("analytics.charts.departments")}
                  hint={t("analytics.charts.departmentsHint")}
                  empty={departments.every((d) => d.value === 0) ? empty : undefined}
                  chart={<BarList rows={departments} valueLabel={t("analytics.table.count")} />}
                  table={<DataTable head={[t("analytics.table.department"), t("analytics.table.count")]} rows={departments.map((r) => [r.label, r.value])} />}
                />

                <ChartCard
                  className="lg:col-span-2"
                  title={t("analytics.charts.staff")}
                  hint={t("analytics.charts.staffHint")}
                  empty={data.staff.length === 0 ? empty : undefined}
                  chart={<StaffTable rows={data.staff} />}
                />
                <div className="flex flex-col gap-3">
                  <ChartCard
                    title={t("analytics.charts.ratings")}
                    hint={t("analytics.charts.ratingsHint")}
                    empty={ratings.every((r) => r.value === 0) ? empty : undefined}
                    chart={<BarList rows={ratings} valueLabel={t("analytics.table.count")} />}
                    table={<DataTable head={[t("analytics.table.rating"), t("analytics.table.count")]} rows={ratings.map((r) => [r.label, r.value])} />}
                  />
                  <ChartCard
                    title={t("analytics.charts.mix")}
                    hint={t("analytics.charts.mixHint")}
                    empty={noData ? empty : undefined}
                    chart={
                      <div className="space-y-4">
                        <SegmentedBar
                          title={t("layout.header.language")}
                          parts={[
                            { label: t("analytics.series.arabic"), value: data.languages.ar, color: SERIES.staff },
                            { label: t("analytics.series.english"), value: data.languages.en, color: SERIES.ai },
                          ]}
                        />
                        <SegmentedBar
                          title={t("analytics.kpi.customers")}
                          parts={[
                            { label: t("analytics.series.newCustomers"), value: data.current.newCustomers, color: SERIES.staff },
                            { label: t("analytics.series.returning"), value: data.current.returningCustomers, color: SERIES.ai },
                          ]}
                        />
                      </div>
                    }
                    table={
                      <DataTable
                        head={[t("analytics.table.group"), t("analytics.table.count")]}
                        rows={[
                          [t("analytics.series.arabic"), data.languages.ar],
                          [t("analytics.series.english"), data.languages.en],
                          [t("analytics.series.newCustomers"), data.current.newCustomers],
                          [t("analytics.series.returning"), data.current.returningCustomers],
                        ]}
                      />
                    }
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </TooltipLayer>
    </div>
  );
}
