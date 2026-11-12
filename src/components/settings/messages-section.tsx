"use client";

import { Info } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/shared/page-header";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import type { MessagingSettings } from "@/types/settings";
import { Field, SectionSkeleton, SettingRow, UnsavedBar, useDraft } from "./form-row";
import { describeHours, TemplateField } from "./template-field";
import { useAppSettings } from "./use-app-settings";

/** Automatic WhatsApp texts sent by the system. */
export function MessagesSection() {
  const { data, mutate } = useAppSettings();
  if (!data) return <SectionSkeleton />;
  return (
    <MessagesForm
      key={JSON.stringify(data.messaging)}
      initial={data.messaging}
      hours={describeHours(data.businessHours)}
      onSaved={() => void mutate()}
    />
  );
}

function MessagesForm({ initial, hours, onSaved }: { initial: MessagingSettings; hours: string; onSaved: () => void }) {
  const { t } = useI18n();
  const { draft, set, dirty, reset } = useDraft<MessagingSettings>(initial);
  const [saving, setSaving] = useState(false);
  const samples = { ticket: "1042", hours, company: draft.companyName };

  async function save() {
    setSaving(true);
    try {
      await api.patch("/api/settings/messaging", draft);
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
      <Panel title={t("settings.messages.title")} description={t("settings.messages.hint")} bodyClassName="space-y-6 p-5">
        <Field label={t("settings.messages.company")} htmlFor="company" hint={t("settings.messages.companyHint")} className="max-w-sm">
          <Input id="company" value={draft.companyName} onChange={(e) => set("companyName", e.target.value)} className="h-9" />
        </Field>

        <Field label={t("settings.messages.handoff")} htmlFor="handoff" hint={t("settings.messages.handoffHint")}>
          <TemplateField
            id="handoff"
            value={draft.handoffMessage}
            onChange={(v) => set("handoffMessage", v)}
            placeholders={[]}
            samples={samples}
            rows={2}
          />
        </Field>
      </Panel>

      <Panel title={t("settings.messages.survey")} bodyClassName="divide-y">
        <SettingRow title={t("settings.messages.surveyLabel")} description={t("settings.messages.surveyHint")}>
          <Switch checked={draft.sendClosingMessage} onCheckedChange={(v) => set("sendClosingMessage", v)} />
        </SettingRow>
        <div className="space-y-6 p-5">
          <Field label={t("settings.messages.closing")} htmlFor="closing" hint={t("settings.messages.closingHint")}>
            <TemplateField
              id="closing"
              value={draft.closingMessage}
              onChange={(v) => set("closingMessage", v)}
              placeholders={["ticket"]}
              samples={samples}
            />
          </Field>
          <Field label={t("settings.messages.thanks")} htmlFor="thanks" hint={t("settings.messages.thanksHint")}>
            <TemplateField
              id="thanks"
              value={draft.ratingThanksMessage}
              onChange={(v) => set("ratingThanksMessage", v)}
              placeholders={[]}
              samples={samples}
              rows={2}
            />
          </Field>
        </div>
      </Panel>

      <Link
        href="?tab=hours"
        className="flex items-center gap-2 rounded-xl bg-hold/10 px-4 py-3 text-[13px] text-hold-fg ring-1 ring-inset ring-hold/25 hover:bg-hold/15"
      >
        <Info className="size-4 shrink-0" />
        {t("settings.messages.outOfHoursNote")}
      </Link>

      <UnsavedBar dirty={dirty} saving={saving} onDiscard={reset} onSave={save} />
    </div>
  );
}
