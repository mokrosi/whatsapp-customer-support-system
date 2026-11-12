"use client";

import { Info, Languages } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/shared/page-header";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useDepartments } from "@/hooks/use-directory";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { DepartmentDTO } from "@/types/api";
import type { BusinessHoursSettings, MessagingSettings } from "@/types/settings";
import { Field, SectionSkeleton, SettingRow, UnsavedBar, useDraft } from "./form-row";
import {
  BilingualTemplateField,
  describeHours,
  fillTemplate,
  LangLabel,
  PreviewBubble,
  WhatsAppText,
} from "./template-field";
import { useAppSettings } from "./use-app-settings";

type Lang = "en" | "ar";

/** Automatic WhatsApp texts sent by the system, in English and Arabic. */
export function MessagesSection() {
  const { data, mutate } = useAppSettings();
  if (!data) return <SectionSkeleton />;
  return (
    <MessagesForm
      key={JSON.stringify(data.messaging)}
      initial={data.messaging}
      businessHours={data.businessHours}
      onSaved={() => void mutate()}
    />
  );
}

function MessagesForm({
  initial,
  businessHours,
  onSaved,
}: {
  initial: MessagingSettings;
  businessHours: BusinessHoursSettings;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const { data: departments } = useDepartments();
  const { user } = useSession();
  const { draft, set, dirty, reset } = useDraft<MessagingSettings>(initial);
  const [saving, setSaving] = useState(false);

  const samples: Record<Lang, Record<string, string>> = {
    // {{greeting}} mirrors the customer's greeting at runtime ("السلام عليكم" → "وعليكم السلام…").
    en: {
      ticket: "1042",
      hours: describeHours(businessHours, "en"),
      company: draft.companyName,
      agent: draft.agentName,
      greeting: "Hello! 👋",
    },
    ar: {
      ticket: "1042",
      hours: describeHours(businessHours, "ar"),
      company: draft.companyName,
      agent: draft.agentNameAr.trim() || draft.agentName,
      greeting: "وعليكم السلام ورحمة الله وبركاته 🌷",
    },
  };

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
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Languages className="size-3.5 shrink-0" />
        {t("settings.messages.langNote")}
      </p>

      {/* ── Welcome menu ─────────────────────────────── */}
      <Panel title={t("settings.messages.welcomeTitle")} description={t("settings.messages.welcomeHint")} bodyClassName="divide-y">
        <SettingRow title={t("settings.messages.welcomeEnabled")} description={t("settings.messages.welcomeEnabledHint")}>
          <Switch checked={draft.welcomeEnabled} onCheckedChange={(v) => set("welcomeEnabled", v)} />
        </SettingRow>
        <SettingRow title={t("settings.messages.menuStyle")} description={t("settings.messages.menuStyleHint")}>
          <div className="inline-flex rounded-md border bg-card p-0.5" role="radiogroup" aria-label={t("settings.messages.menuStyle")}>
            {(["buttons", "text"] as const).map((style) => (
              <button
                key={style}
                type="button"
                role="radio"
                aria-checked={draft.menuStyle === style}
                onClick={() => set("menuStyle", style)}
                className={cn(
                  "h-7 rounded-[5px] px-2.5 text-xs font-medium transition-colors",
                  draft.menuStyle === style ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {style === "buttons" ? t("settings.messages.menuStyleButtons") : t("settings.messages.menuStyleText")}
              </button>
            ))}
          </div>
        </SettingRow>
        {draft.menuStyle === "buttons" && (
          <div className="grid gap-3 px-3 py-2.5 sm:grid-cols-2">
            <Field label={`${t("settings.messages.menuButtonLabel")} · English`}>
              <Input
                dir="ltr"
                maxLength={20}
                className="h-8"
                value={draft.menuButtonLabel}
                onChange={(e) => set("menuButtonLabel", e.target.value)}
              />
            </Field>
            <Field label={`${t("settings.messages.menuButtonLabel")} · العربية`}>
              <Input
                dir="rtl"
                maxLength={20}
                className="h-8"
                value={draft.menuButtonLabelAr}
                onChange={(e) => set("menuButtonLabelAr", e.target.value)}
              />
            </Field>
          </div>
        )}

        <div
          className={cn(
            "grid gap-4 p-3 xl:grid-cols-[minmax(0,1fr)_340px]",
            !draft.welcomeEnabled && "opacity-60",
          )}
        >
          <div className="min-w-0 space-y-4">
            <BilingualInput
              id="agent"
              label={t("settings.messages.agentName")}
              hint={t("settings.messages.agentNameHint")}
              en={draft.agentName}
              ar={draft.agentNameAr}
              onEn={(v) => set("agentName", v)}
              onAr={(v) => set("agentNameAr", v)}
              maxLength={40}
            />
            <Field label={t("settings.messages.welcomeText")}>
              <BilingualTemplateField
                id="welcome"
                en={draft.welcomeMessage}
                ar={draft.welcomeMessageAr}
                onEn={(v) => set("welcomeMessage", v)}
                onAr={(v) => set("welcomeMessageAr", v)}
                placeholders={["greeting", "agent", "company"]}
                samplesEn={samples.en}
                samplesAr={samples.ar}
                preview={false}
              />
            </Field>
            <BilingualInput
              id="menu-hint"
              label={t("settings.messages.menuHint")}
              hint={t("settings.messages.menuHintHint")}
              en={draft.menuHint}
              ar={draft.menuHintAr}
              onEn={(v) => set("menuHint", v)}
              onAr={(v) => set("menuHintAr", v)}
            />
            <BilingualInput
              id="ask-label"
              label={t("settings.messages.askLabel")}
              hint={t("settings.messages.askLabelHint")}
              en={draft.askQuestionLabel}
              ar={draft.askQuestionLabelAr}
              onEn={(v) => set("askQuestionLabel", v)}
              onAr={(v) => set("askQuestionLabelAr", v)}
              maxLength={40}
            />
            <Field label={t("settings.messages.faqPrompt")} hint={t("settings.messages.faqPromptHint")}>
              <BilingualTemplateField
                id="faq"
                en={draft.faqPrompt}
                ar={draft.faqPromptAr}
                onEn={(v) => set("faqPrompt", v)}
                onAr={(v) => set("faqPromptAr", v)}
                placeholders={["agent", "company"]}
                samplesEn={samples.en}
                samplesAr={samples.ar}
                rows={2}
                preview={false}
              />
            </Field>
          </div>

          <WelcomePreview draft={draft} departments={departments ?? []} samples={samples} />
        </div>
      </Panel>

      {/* ── Handoff ──────────────────────────────────── */}
      <Panel title={t("settings.messages.title")} description={t("settings.messages.hint")} bodyClassName="space-y-4 p-3">
        <Field label={t("settings.messages.company")} htmlFor="company" hint={t("settings.messages.companyHint")} className="max-w-sm">
          <Input id="company" value={draft.companyName} onChange={(e) => set("companyName", e.target.value)} className="h-8" />
        </Field>

        <Field label={t("settings.messages.handoff")} hint={t("settings.messages.handoffHint")}>
          <BilingualTemplateField
            id="handoff"
            en={draft.handoffMessage}
            ar={draft.handoffMessageAr}
            onEn={(v) => set("handoffMessage", v)}
            onAr={(v) => set("handoffMessageAr", v)}
            placeholders={["agent"]}
            samplesEn={samples.en}
            samplesAr={samples.ar}
            rows={2}
          />
        </Field>

        <Field label={t("settings.messages.backToAi")} hint={t("settings.messages.backToAiHint")}>
          <BilingualTemplateField
            id="back-to-ai"
            en={draft.backToAiMessage}
            ar={draft.backToAiMessageAr}
            onEn={(v) => set("backToAiMessage", v)}
            onAr={(v) => set("backToAiMessageAr", v)}
            placeholders={["agent"]}
            samplesEn={samples.en}
            samplesAr={samples.ar}
            rows={2}
          />
        </Field>
      </Panel>

      {/* ── Staff greeting ───────────────────────────── */}
      <Panel title={t("settings.messages.staffGreeting")} description={t("settings.messages.staffGreetingHint")} bodyClassName="divide-y">
        <SettingRow title={t("settings.messages.staffGreetingMode")} description={t("settings.messages.staffGreetingModeHint")}>
          <div className="inline-flex rounded-md border bg-card p-0.5" role="radiogroup" aria-label={t("settings.messages.staffGreetingMode")}>
            {(["suggest", "auto", "off"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={draft.staffGreetingMode === mode}
                onClick={() => set("staffGreetingMode", mode)}
                className={cn(
                  "h-7 rounded-[5px] px-2.5 text-xs font-medium transition-colors",
                  draft.staffGreetingMode === mode
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(`settings.messages.staffGreetingModes.${mode}`)}
              </button>
            ))}
          </div>
        </SettingRow>
        <div className={cn("px-3 py-2.5", draft.staffGreetingMode === "off" && "opacity-60")}>
          <BilingualTemplateField
            id="staff-greeting"
            en={draft.staffGreeting}
            ar={draft.staffGreetingAr}
            onEn={(v) => set("staffGreeting", v)}
            onAr={(v) => set("staffGreetingAr", v)}
            placeholders={["customer", "agent", "company"]}
            samplesEn={{ ...samples.en, customer: "Mohammed", agent: user.name }}
            samplesAr={{ ...samples.ar, customer: "محمد", agent: user.name }}
            rows={2}
          />
        </div>
      </Panel>

      {/* ── Closing survey ───────────────────────────── */}
      <Panel title={t("settings.messages.survey")} bodyClassName="divide-y">
        <SettingRow title={t("settings.messages.surveyLabel")} description={t("settings.messages.surveyHint")}>
          <Switch checked={draft.sendClosingMessage} onCheckedChange={(v) => set("sendClosingMessage", v)} />
        </SettingRow>
        <div className="space-y-4 p-3">
          <Field label={t("settings.messages.closing")} hint={t("settings.messages.closingHint")}>
            <BilingualTemplateField
              id="closing"
              en={draft.closingMessage}
              ar={draft.closingMessageAr}
              onEn={(v) => set("closingMessage", v)}
              onAr={(v) => set("closingMessageAr", v)}
              placeholders={["ticket"]}
              samplesEn={samples.en}
              samplesAr={samples.ar}
            />
          </Field>
          <Field label={t("settings.messages.thanks")} hint={t("settings.messages.thanksHint")}>
            <BilingualTemplateField
              id="thanks"
              en={draft.ratingThanksMessage}
              ar={draft.ratingThanksMessageAr}
              onEn={(v) => set("ratingThanksMessage", v)}
              onAr={(v) => set("ratingThanksMessageAr", v)}
              placeholders={[]}
              samplesEn={samples.en}
              samplesAr={samples.ar}
              rows={2}
            />
          </Field>
        </div>
      </Panel>

      <Link
        href="?tab=hours"
        className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Info className="size-3.5 shrink-0" />
        {t("settings.messages.outOfHoursNote")}
      </Link>

      <UnsavedBar dirty={dirty} saving={saving} onDiscard={reset} onSave={save} />
    </div>
  );
}

/** Two short inputs (English / Arabic) under one label. */
function BilingualInput({
  id,
  label,
  hint,
  en,
  ar,
  onEn,
  onAr,
  maxLength = 200,
}: {
  id: string;
  label: string;
  hint?: string;
  en: string;
  ar: string;
  onEn: (v: string) => void;
  onAr: (v: string) => void;
  maxLength?: number;
}) {
  const { t } = useI18n();
  return (
    <Field label={label} hint={hint}>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <LangLabel htmlFor={`${id}-en`}>{t("settings.messages.english")}</LangLabel>
          <Input id={`${id}-en`} dir="ltr" value={en} maxLength={maxLength} onChange={(e) => onEn(e.target.value)} className="h-8 text-[13px]" />
        </div>
        <div className="space-y-1">
          <LangLabel htmlFor={`${id}-ar`}>{t("settings.messages.arabic")}</LangLabel>
          <Input id={`${id}-ar`} dir="rtl" value={ar} maxLength={maxLength} onChange={(e) => onAr(e.target.value)} className="h-8 text-[13px]" />
        </div>
      </div>
    </Field>
  );
}

const KEYCAPS = ["0️⃣", "1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
const keycap = (n: number) => KEYCAPS[n] ?? `${n}.`;

/** WhatsApp-style preview of the full first-contact message, in either language. */
function WelcomePreview({
  draft,
  departments,
  samples,
}: {
  draft: MessagingSettings;
  departments: DepartmentDTO[];
  samples: Record<Lang, Record<string, string>>;
}) {
  const { t, locale } = useI18n();
  const [lang, setLang] = useState<Lang>(locale === "ar" ? "ar" : "en");
  const ar = lang === "ar";
  const pick = (enText: string, arText: string) => (ar && arText.trim() ? arText : enText);

  const welcome = fillTemplate(pick(draft.welcomeMessage, draft.welcomeMessageAr), samples[lang]);
  const hint = pick(draft.menuHint, draft.menuHintAr);
  const askLabel = pick(draft.askQuestionLabel, draft.askQuestionLabelAr);
  const options = [...departments.map((d) => (ar ? d.nameAr?.trim() || d.name : d.name)), askLabel];
  const menu = options.map((label, i) => `${keycap(i + 1)} ${label}`).join("\n");
  const faq = fillTemplate(pick(draft.faqPrompt, draft.faqPromptAr), samples[lang]);
  const dir = ar ? "rtl" : "ltr";

  return (
    <div className="min-w-0 xl:sticky xl:top-3 xl:self-start">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-xs font-medium">{t("settings.messages.customerPreview")}</span>
        <div role="radiogroup" className="inline-flex gap-0.5 rounded-md border bg-card p-0.5">
          {(["en", "ar"] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={lang === l}
              onClick={() => setLang(l)}
              className={cn(
                "h-6 rounded-[5px] px-2 text-[11px] font-medium transition-colors",
                lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {l === "en" ? t("settings.messages.english") : t("settings.messages.arabic")}
            </button>
          ))}
        </div>
      </div>
      <div dir={dir} className="space-y-2 rounded-md border bg-chat p-2.5">
        <PreviewBubble>
          <WhatsAppText text={welcome} />
          {"\n\n"}
          <WhatsAppText text={hint} />
          {"\n"}
          {departments.length === 0 && <span className="text-muted-foreground">{t("settings.messages.noDepartments")}{"\n"}</span>}
          {menu}
        </PreviewBubble>
        <div className="flex justify-end">
          <div className="w-fit rounded-lg rounded-se-sm bg-primary px-2.5 py-1 text-[13px] text-primary-foreground" dir="ltr">
            {options.length}
          </div>
        </div>
        <p className="text-center text-[10px] text-muted-foreground" dir={locale === "ar" ? "rtl" : "ltr"}>
          {t("settings.messages.afterAsk", { label: askLabel })}
        </p>
        <PreviewBubble>
          <WhatsAppText text={faq} />
        </PreviewBubble>
      </div>
    </div>
  );
}
