import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import type { AnalyticsDTO, AnalyticsKpis, AnalyticsRange } from "@/types/analytics";
import type { EscalationReason } from "@/types/domain";
import { SettingsService } from "./settings.service";

const DAYS: Record<AnalyticsRange, number> = { "7d": 7, "30d": 30, "90d": 90 };

type Row = Record<string, unknown>;

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const int = (v: unknown) => num(v) ?? 0;
const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

async function rows(query: ReturnType<typeof sql>) {
  const res = await db.execute(query);
  return res.rows as Row[];
}

/** Headline numbers for tickets in [from, to). */
async function kpis(from: Date, to: Date): Promise<AnalyticsKpis> {
  const [t, wait, frt, closed, cust] = await Promise.all([
    rows(sql`
      select count(*) as conversations,
             count(*) filter (where escalated_at is not null) as escalated
      from tickets where created_at >= ${from} and created_at < ${to}`),
    rows(sql`
      select avg(extract(epoch from (first_assigned_at - escalated_at))) as avg
      from tickets
      where escalated_at >= ${from} and escalated_at < ${to}
        and first_assigned_at is not null
        and escalation_reason is distinct from 'manual_takeover'`),
    rows(sql`
      select avg(extract(epoch from (fr.at - t.first_assigned_at))) as avg
      from tickets t
      cross join lateral (
        select min(m.created_at) as at from messages m
        where m.ticket_id = t.id and m.sender_type = 'staff' and m.kind = 'message'
          and m.created_at >= t.first_assigned_at
      ) fr
      where t.first_assigned_at >= ${from} and t.first_assigned_at < ${to} and fr.at is not null`),
    rows(sql`
      select count(*) as closed,
             count(*) filter (where resolved_by_ai) as ai,
             avg(extract(epoch from (closed_at - created_at))) as resolution,
             avg(rating) as csat,
             count(rating) as ratings
      from tickets where status = 'closed' and closed_at >= ${from} and closed_at < ${to}`),
    rows(sql`
      select count(*) filter (where first_at >= ${from}) as new_customers,
             count(*) filter (where first_at < ${from}) as returning_customers
      from (
        select t.customer_id, (select min(created_at) from tickets x where x.customer_id = t.customer_id) as first_at
        from tickets t
        where t.created_at >= ${from} and t.created_at < ${to}
        group by t.customer_id
      ) c`),
  ]);
  const conversations = int(t[0].conversations);
  const escalated = int(t[0].escalated);
  const closedCount = int(closed[0].closed);
  const aiResolved = int(closed[0].ai);
  return {
    conversations,
    closed: closedCount,
    aiResolved,
    aiResolutionRate: ratio(aiResolved, closedCount),
    escalated,
    escalationRate: ratio(escalated, conversations),
    avgWaitSeconds: num(wait[0].avg),
    avgFirstResponseSeconds: num(frt[0].avg),
    avgResolutionSeconds: num(closed[0].resolution),
    csat: num(closed[0].csat),
    ratingsCount: int(closed[0].ratings),
    newCustomers: int(cust[0].new_customers),
    returningCustomers: int(cust[0].returning_customers),
  };
}

export const AnalyticsService = {
  async report(range: AnalyticsRange): Promise<AnalyticsDTO> {
    const days = DAYS[range];
    const { businessHours } = await SettingsService.get();
    const tz = businessHours.timezone;

    // Period = the last `days` local calendar days including today; previous = the same length before it.
    const [bounds] = await rows(sql`
      select ((now() at time zone ${tz})::date - ${days - 1}::int)::timestamp at time zone ${tz} as from_at,
             ((now() at time zone ${tz})::date - ${2 * days - 1}::int)::timestamp at time zone ${tz} as prev_at,
             now() as to_at`);
    const from = new Date(bounds.from_at as string);
    const prev = new Date(bounds.prev_at as string);
    const to = new Date(bounds.to_at as string);

    const [current, previous, daily, reasons, departments, heatmap, ratings, languages, staff] = await Promise.all([
      kpis(from, to),
      kpis(prev, from),
      rows(sql`
        with d as (
          select generate_series((${from}::timestamptz at time zone ${tz})::date,
                                 (now() at time zone ${tz})::date, interval '1 day')::date as day
        )
        select to_char(d.day, 'YYYY-MM-DD') as date,
               count(t.id) filter (where t.status = 'closed' and t.resolved_by_ai) as ai,
               count(t.id) filter (where t.status = 'closed' and not t.resolved_by_ai) as staff,
               count(t.id) filter (where t.status <> 'closed') as open
        from d
        left join tickets t
          on (t.created_at at time zone ${tz})::date = d.day and t.created_at >= ${from}
        group by d.day order by d.day`),
      rows(sql`
        select escalation_reason as reason, count(*) as count
        from tickets
        where created_at >= ${from} and created_at < ${to} and escalation_reason is not null
        group by escalation_reason order by count desc`),
      rows(sql`
        select d.id, d.slug, d.name, d.name_ar, count(t.id) as count
        from departments d
        left join tickets t on t.department_id = d.id and t.created_at >= ${from} and t.created_at < ${to}
        group by d.id order by count desc, d.sort_order`),
      rows(sql`
        select extract(dow from m.created_at at time zone ${tz})::int as dow,
               extract(hour from m.created_at at time zone ${tz})::int as hour,
               count(*) as count
        from messages m
        where m.sender_type = 'customer' and m.created_at >= ${from} and m.created_at < ${to}
        group by 1, 2`),
      rows(sql`
        select rating, count(*) as count from tickets
        where rating is not null and closed_at >= ${from} and closed_at < ${to}
        group by rating order by rating`),
      rows(sql`
        select count(*) filter (where fm.body ~ '[؀-ۿ]') as ar,
               count(*) filter (where fm.body is not null and fm.body !~ '[؀-ۿ]') as en
        from tickets t
        cross join lateral (
          select m.body from messages m
          where m.ticket_id = t.id and m.sender_type = 'customer' and m.body <> ''
          order by m.created_at limit 1
        ) fm
        where t.created_at >= ${from} and t.created_at < ${to}`),
      rows(sql`
        select u.id, u.name,
               (select count(distinct m.ticket_id) from messages m
                 where m.sender_user_id = u.id and m.sender_type = 'staff' and m.kind = 'message'
                   and m.created_at >= ${from} and m.created_at < ${to}) as handled,
               (select count(*) from tickets t
                 where t.closed_by = u.id and t.closed_at >= ${from} and t.closed_at < ${to}) as closed,
               (select avg(extract(epoch from (t.closed_at - t.created_at))) from tickets t
                 where t.closed_by = u.id and t.closed_at >= ${from} and t.closed_at < ${to}) as resolution,
               (select avg(t.rating) from tickets t
                 where t.closed_by = u.id and t.closed_at >= ${from} and t.closed_at < ${to}) as rating,
               (select avg(extract(epoch from (fr.at - t.first_assigned_at)))
                  from tickets t
                  cross join lateral (
                    select min(m.created_at) as at, (array_agg(m.sender_user_id order by m.created_at))[1] as by
                    from messages m
                    where m.ticket_id = t.id and m.sender_type = 'staff' and m.kind = 'message'
                      and m.created_at >= t.first_assigned_at
                  ) fr
                 where fr.by = u.id and fr.at >= ${from} and fr.at < ${to}) as first_response
        from users u
        where u.role <> 'admin' and u.is_active
        order by u.id`),
    ]);

    return {
      range,
      days,
      timezone: tz,
      from: from.toISOString(),
      to: to.toISOString(),
      current,
      previous,
      daily: daily.map((r) => ({ date: String(r.date), ai: int(r.ai), staff: int(r.staff), open: int(r.open) })),
      escalationReasons: reasons.map((r) => ({ reason: r.reason as EscalationReason, count: int(r.count) })),
      departments: departments.map((r) => ({
        id: int(r.id),
        slug: String(r.slug),
        name: String(r.name),
        nameAr: (r.name_ar as string | null) ?? null,
        count: int(r.count),
      })),
      heatmap: heatmap.map((r) => ({ dow: int(r.dow), hour: int(r.hour), count: int(r.count) })),
      ratings: [1, 2, 3, 4, 5].map((rating) => ({
        rating,
        count: int(ratings.find((r) => int(r.rating) === rating)?.count),
      })),
      languages: { ar: int(languages[0]?.ar), en: int(languages[0]?.en) },
      staff: staff.map((r) => ({
        id: int(r.id),
        name: String(r.name),
        handled: int(r.handled),
        closed: int(r.closed),
        avgFirstResponseSeconds: num(r.first_response),
        avgResolutionSeconds: num(r.resolution),
        avgRating: num(r.rating),
      })),
    };
  },
};
