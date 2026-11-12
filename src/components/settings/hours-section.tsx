"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/shared/page-header";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { BusinessHoursSettings, RoutingSettings } from "@/types/settings";
import { FormRow, SaveBar } from "./form-row";
import { useAppSettings } from "./use-app-settings";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Page 5 — business hours (out-of-hours notice) and routing limits. */
export function HoursSection() {
  const { data, mutate } = useAppSettings();
  if (!data) return <div className="h-40 animate-pulse rounded-md border bg-muted" />;
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <HoursForm key={JSON.stringify(data.businessHours)} initial={data.businessHours} onSaved={() => void mutate()} />
      <RoutingForm key={JSON.stringify(data.routing)} initial={data.routing} onSaved={() => void mutate()} />
    </div>
  );
}

function HoursForm({ initial, onSaved }: { initial: BusinessHoursSettings; onSaved: () => void }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);

  const setDay = (i: number, patch: Partial<BusinessHoursSettings["days"][number]>) =>
    setForm((f) => ({ ...f, days: f.days.map((d, j) => (j === i ? { ...d, ...patch } : d)) }));

  async function save() {
    setSaving(true);
    try {
      await api.patch("/api/settings/business-hours", form);
      toast.success("Business hours saved");
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title="Business hours">
      <FormRow label="Timezone" htmlFor="tz" hint="IANA name, e.g. Asia/Muscat">
        <Input id="tz" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className="w-56 font-mono text-xs" />
      </FormRow>
      <div className="border-b px-4 py-3">
        <table className="w-full text-xs">
          <thead className="text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="pb-1.5 text-left font-semibold">Day</th>
              <th className="pb-1.5 text-left font-semibold">Open</th>
              <th className="pb-1.5 text-left font-semibold">From</th>
              <th className="pb-1.5 text-left font-semibold">To</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {form.days.map((d, i) => (
              <tr key={DAYS[i]} className={cn(!d.enabled && "text-muted-foreground")}>
                <td className="py-1.5 font-medium">{DAYS[i]}</td>
                <td className="py-1.5">
                  <Switch size="sm" checked={d.enabled} onCheckedChange={(v) => setDay(i, { enabled: v })} aria-label={`${DAYS[i]} open`} />
                </td>
                <td className="py-1.5">
                  <Input type="time" value={d.open} disabled={!d.enabled} onChange={(e) => setDay(i, { open: e.target.value })} className="h-7 w-28 font-mono text-xs" />
                </td>
                <td className="py-1.5">
                  <Input type="time" value={d.close} disabled={!d.enabled} onChange={(e) => setDay(i, { close: e.target.value })} className="h-7 w-28 font-mono text-xs" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <FormRow
        label="Out-of-hours message"
        htmlFor="ooh"
        hint={
          <>
            Sent on WhatsApp when a chat is escalated while closed. Placeholders: <span className="font-mono">{"{{hours}}"}</span>,{" "}
            <span className="font-mono">{"{{ticket}}"}</span>
          </>
        }
      >
        <Textarea id="ooh" dir="auto" rows={3} value={form.outOfHoursMessage} onChange={(e) => setForm({ ...form, outOfHoursMessage: e.target.value })} className="text-xs" />
      </FormRow>
      <SaveBar>
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save hours"}
        </Button>
      </SaveBar>
    </Panel>
  );
}

function RoutingForm({ initial, onSaved }: { initial: RoutingSettings; onSaved: () => void }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await api.patch("/api/settings/routing", form);
      toast.success("Routing saved");
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title="Routing" className="h-fit">
      <FormRow label="Reopen window" htmlFor="reopen" hint="A customer writing again within this window reopens their last ticket.">
        <div className="flex items-center gap-2">
          <Input
            id="reopen"
            type="number"
            min={0}
            max={168}
            value={form.reopenWindowHours}
            onChange={(e) => setForm({ ...form, reopenWindowHours: Number(e.target.value) })}
            className="w-20 font-mono text-xs"
          />
          <span className="text-xs text-muted-foreground">hours</span>
        </div>
      </FormRow>
      <FormRow label="Default max chats" htmlFor="maxchats" hint="Used for new staff. Edit existing people in Staff & Departments.">
        <Input
          id="maxchats"
          type="number"
          min={1}
          max={20}
          value={form.defaultMaxChats}
          onChange={(e) => setForm({ ...form, defaultMaxChats: Number(e.target.value) })}
          className="w-20 font-mono text-xs"
        />
      </FormRow>
      <SaveBar>
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save routing"}
        </Button>
      </SaveBar>
    </Panel>
  );
}
