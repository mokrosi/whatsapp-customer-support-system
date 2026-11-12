"use client";

import { CopyCheck, Globe } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useNow } from "@/hooks/use-now";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { BusinessHoursSettings, RoutingSettings } from "@/types/settings";
import { Field, SectionSkeleton, SettingRow, Stepper, UnsavedBar, useDraft } from "./form-row";
import { describeHours, TemplateField } from "./template-field";
import { useAppSettings } from "./use-app-settings";

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Mirrors the server check: is the desk open right now in the configured timezone? */
function isOpenNow(cfg: BusinessHoursSettings, now: number) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: cfg.timezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(now));
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    const day = cfg.days[WEEKDAY_NAMES.indexOf(get("weekday"))];
    if (!day?.enabled) return false;
    const mins = Number(get("hour")) * 60 + Number(get("minute"));
    const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
    return mins >= toMin(day.open) && mins < toMin(day.close);
  } catch {
    return null; // invalid timezone while typing
  }
}

type HoursDraft = { hours: BusinessHoursSettings; routing: RoutingSettings };

/** Business hours, out-of-hours message and routing rules. */
export function HoursSection() {
  const { data, mutate } = useAppSettings();
  if (!data) return <SectionSkeleton />;
  const initial: HoursDraft = { hours: data.businessHours, routing: data.routing };
  return (
    <HoursForm
      key={JSON.stringify(initial)}
      initial={initial}
      companyName={data.messaging.companyName}
      onSaved={() => void mutate()}
    />
  );
}

function HoursForm({ initial, companyName, onSaved }: { initial: HoursDraft; companyName: string; onSaved: () => void }) {
  const { t } = useI18n();
  const now = useNow(30_000);
  const { draft, setDraft, dirty, reset } = useDraft<HoursDraft>(initial);
  const [saving, setSaving] = useState(false);
  const hours = draft.hours;
  const open = isOpenNow(hours, now);

  const setHours = (patch: Partial<BusinessHoursSettings>) => setDraft((d) => ({ ...d, hours: { ...d.hours, ...patch } }));
  const setRouting = (patch: Partial<RoutingSettings>) => setDraft((d) => ({ ...d, routing: { ...d.routing, ...patch } }));
  const setDay = (i: number, patch: Partial<BusinessHoursSettings["days"][number]>) =>
    setHours({ days: hours.days.map((d, j) => (j === i ? { ...d, ...patch } : d)) });

  function copySunday() {
    const sun = hours.days[0];
    setHours({ days: hours.days.map((d, i) => (i >= 1 && i <= 4 ? { ...sun } : d)) });
  }

  async function save() {
    setSaving(true);
    try {
      if (JSON.stringify(draft.hours) !== JSON.stringify(initial.hours)) {
        await api.patch("/api/settings/business-hours", draft.hours);
      }
      if (JSON.stringify(draft.routing) !== JSON.stringify(initial.routing)) {
        await api.patch("/api/settings/routing", draft.routing);
      }
      toast.success(t("settings.unsaved.saved"));
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <Panel
        title={t("settings.hours.hoursTitle")}
        description={t("settings.hours.hoursHint")}
        actions={
          open !== null && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
                open ? "bg-open/10 text-open-fg ring-open/25" : "bg-closed/12 text-closed-fg ring-closed/25",
              )}
            >
              <span className={cn("size-1.5 rounded-full", open ? "bg-open animate-pulse" : "bg-closed")} />
              {open ? t("settings.hours.openNow") : t("settings.hours.closedNow")}
            </span>
          )
        }
        bodyClassName="space-y-5 p-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Field label={t("settings.hours.timezone")} htmlFor="tz" hint={t("settings.hours.timezoneHint")} className="w-64">
            <div className="relative">
              <Globe className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="tz"
                dir="ltr"
                value={hours.timezone}
                onChange={(e) => setHours({ timezone: e.target.value })}
                className="h-9 ps-8 font-mono text-xs"
              />
            </div>
          </Field>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={copySunday}>
            <CopyCheck className="size-4" /> {t("settings.hours.copySunday")}
          </Button>
        </div>

        <div className="overflow-hidden rounded-xl border">
          {hours.days.map((d, i) => (
            <div
              key={DAY_KEYS[i]}
              className={cn(
                "flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2.5 last:border-b-0",
                !d.enabled && "bg-muted/50",
              )}
            >
              <label className="flex w-40 items-center gap-3">
                <Switch checked={d.enabled} onCheckedChange={(v) => setDay(i, { enabled: v })} />
                <span className={cn("text-[13px] font-medium", !d.enabled && "text-muted-foreground")}>
                  {t(`settings.hours.days.${DAY_KEYS[i]}`)}
                </span>
              </label>
              {d.enabled ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{t("settings.hours.from")}</span>
                  <Input
                    type="time"
                    dir="ltr"
                    value={d.open}
                    onChange={(e) => setDay(i, { open: e.target.value })}
                    className="h-8 w-28 font-mono text-xs"
                    aria-label={`${t(`settings.hours.days.${DAY_KEYS[i]}`)} ${t("settings.hours.from")}`}
                  />
                  <span>{t("settings.hours.to")}</span>
                  <Input
                    type="time"
                    dir="ltr"
                    value={d.close}
                    onChange={(e) => setDay(i, { close: e.target.value })}
                    className="h-8 w-28 font-mono text-xs"
                    aria-label={`${t(`settings.hours.days.${DAY_KEYS[i]}`)} ${t("settings.hours.to")}`}
                  />
                </div>
              ) : (
                <span className="rounded-full bg-closed/12 px-2 py-0.5 text-[11px] font-medium text-closed-fg">
                  {t("settings.hours.closed")}
                </span>
              )}
            </div>
          ))}
        </div>

        <Field label={t("settings.hours.outOfHours")} htmlFor="ooh" hint={t("settings.hours.outOfHoursHint")}>
          <TemplateField
            id="ooh"
            value={hours.outOfHoursMessage}
            onChange={(v) => setHours({ outOfHoursMessage: v })}
            placeholders={["hours", "ticket"]}
            samples={{ hours: describeHours(hours), ticket: "1042", company: companyName }}
          />
        </Field>
      </Panel>

      <Panel title={t("settings.hours.routingTitle")} description={t("settings.hours.routingHint")} bodyClassName="divide-y">
        <SettingRow title={t("settings.hours.reopen")} description={t("settings.hours.reopenHint")}>
          <div className="flex items-center gap-2">
            <Stepper
              value={draft.routing.reopenWindowHours}
              min={0}
              max={168}
              onChange={(v) => setRouting({ reopenWindowHours: v })}
              label={t("settings.hours.reopen")}
            />
            <span className="text-xs text-muted-foreground">{t("settings.hours.reopenUnit")}</span>
          </div>
        </SettingRow>
        <SettingRow title={t("settings.hours.defaultMax")} description={t("settings.hours.defaultMaxHint")}>
          <Stepper
            value={draft.routing.defaultMaxChats}
            min={1}
            max={20}
            onChange={(v) => setRouting({ defaultMaxChats: v })}
            label={t("settings.hours.defaultMax")}
          />
        </SettingRow>
      </Panel>

      <UnsavedBar dirty={dirty} saving={saving} onDiscard={reset} onSave={save} />
    </div>
  );
}
