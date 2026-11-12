"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/shared/page-header";
import { api } from "@/lib/api";
import type { MessagingSettings } from "@/types/settings";
import { FormRow, SaveBar } from "./form-row";
import { useAppSettings } from "./use-app-settings";

/** Page 5 — automatic WhatsApp texts sent by the system. */
export function MessagesSection() {
  const { data, mutate } = useAppSettings();
  if (!data) return <div className="h-40 animate-pulse rounded-md border bg-muted" />;
  return <MessagesForm key={JSON.stringify(data.messaging)} initial={data.messaging} onSaved={() => void mutate()} />;
}

const ph = (s: string) => <span className="font-mono">{`{{${s}}}`}</span>;

function MessagesForm({ initial, onSaved }: { initial: MessagingSettings; onSaved: () => void }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof MessagingSettings>(k: K, v: MessagingSettings[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setSaving(true);
    try {
      await api.patch("/api/settings/messaging", form);
      toast.success("Messages saved");
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title="Automatic messages" className="max-w-4xl">
      <FormRow label="Company name" htmlFor="company" hint={<>Used as {ph("company")} in the AI instructions.</>}>
        <Input id="company" value={form.companyName} onChange={(e) => set("companyName", e.target.value)} className="max-w-sm" />
      </FormRow>
      <FormRow label="Handoff message" htmlFor="handoff" hint="Sent to the customer when the AI escalates to a human.">
        <Textarea id="handoff" dir="auto" rows={2} value={form.handoffMessage} onChange={(e) => set("handoffMessage", e.target.value)} className="text-xs" />
      </FormRow>
      <FormRow label="Closing survey" hint="Default for the “send closing message” checkbox when an agent closes a ticket.">
        <label className="flex items-center gap-2 pt-1 text-xs">
          <Switch checked={form.sendClosingMessage} onCheckedChange={(v) => set("sendClosingMessage", v)} />
          Send closing message with rating request
        </label>
      </FormRow>
      <FormRow
        label="Closing message"
        htmlFor="closing"
        hint={<>Placeholder: {ph("ticket")}. The customer replies 1–5; the reply is stored as the rating.</>}
      >
        <Textarea id="closing" dir="auto" rows={3} value={form.closingMessage} onChange={(e) => set("closingMessage", e.target.value)} className="text-xs" />
      </FormRow>
      <FormRow label="Rating thank-you" htmlFor="thanks">
        <Input id="thanks" dir="auto" value={form.ratingThanksMessage} onChange={(e) => set("ratingThanksMessage", e.target.value)} />
      </FormRow>
      <SaveBar note={<>Out-of-hours text lives under Hours &amp; Routing ({ph("hours")}, {ph("ticket")}).</>}>
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save messages"}
        </Button>
      </SaveBar>
    </Panel>
  );
}
