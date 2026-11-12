"use client";

import { Check, CircleCheck, CircleX, Cpu, Globe, KeyRound, Plug, RotateCcw, Server, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Panel } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AI_PRESETS, type AiProviderPreset, type AiSettings } from "@/types/settings";
import { Field, SectionSkeleton, SettingRow, Stepper, UnsavedBar, useDraft } from "./form-row";
import { KillSwitchCard } from "./kill-switch-card";
import { useAppSettings, type PublicSettings } from "./use-app-settings";

type AiForm = Omit<AiSettings, "killSwitch">;
type TestResult = { ok: true; reply: string; latencyMs: number; provider: string } | { ok: false; error: string };

const PRESET_ICON: Record<AiProviderPreset, LucideIcon> = {
  qwen: Cpu,
  openrouter: Globe,
  openai: Plug,
  ollama: Server,
  custom: KeyRound,
};
const PRESET_NAME: Record<AiProviderPreset, string> = {
  qwen: "Qwen",
  openrouter: "OpenRouter",
  openai: "OpenAI",
  ollama: "Ollama",
  custom: "Custom",
};

/** AI assistant: kill switch, model provider, behaviour and the editable system prompt. */
export function AiSection() {
  const { data, mutate } = useAppSettings();
  if (!data) return <SectionSkeleton />;
  // Remount the form only when saved provider values change (not on kill-switch flips).
  const formKey = JSON.stringify({ ...data.ai, killSwitch: null });
  return (
    <div className="space-y-5">
      <KillSwitchCard engaged={data.ai.killSwitch} onChanged={() => void mutate()} />
      <AiForm key={formKey} settings={data} onSaved={() => void mutate()} />
    </div>
  );
}

function AiForm({ settings, onSaved }: { settings: PublicSettings; onSaved: () => void }) {
  const { t } = useI18n();
  const a = settings.ai;
  const { draft, set, setDraft, dirty, reset } = useDraft<AiForm>({
    preset: a.preset,
    baseUrl: a.baseUrl,
    apiKey: a.apiKey,
    model: a.model,
    temperature: a.temperature,
    systemPrompt: a.systemPrompt,
    maxFailedAttempts: a.maxFailedAttempts,
    idleCloseMinutes: a.idleCloseMinutes,
  });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);

  const savedConfigured = Boolean(a.baseUrl && a.model);
  const canTest = Boolean(draft.baseUrl && draft.model);

  function pickPreset(p: AiProviderPreset) {
    const preset = AI_PRESETS[p];
    setDraft((f) => ({
      ...f,
      preset: p,
      baseUrl: preset.baseUrl || f.baseUrl,
      model: f.preset === p ? f.model : preset.modelHint || f.model,
    }));
    setTest(null);
  }

  async function save() {
    setSaving(true);
    try {
      await api.patch("/api/settings/ai", draft);
      toast.success(t("settings.unsaved.saved"));
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function runTest() {
    setTesting(true);
    setTest(null);
    try {
      const r = await api.post<{ reply: string; latencyMs: number; provider: string }>("/api/settings/ai/test", draft);
      setTest({ ok: true, ...r });
    } catch (e) {
      setTest({ ok: false, error: (e as Error).message });
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <Panel
        title={t("settings.ai.providerTitle")}
        description={t("settings.ai.providerHint")}
        actions={
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset",
              savedConfigured ? "bg-open/10 text-open-fg ring-open/25" : "bg-queued/12 text-queued-fg ring-queued/30",
            )}
          >
            <span className={cn("size-1.5 rounded-full", savedConfigured ? "bg-open" : "bg-queued")} />
            {savedConfigured ? t("settings.ai.statusConnected", { model: a.model }) : t("settings.ai.statusFallback")}
          </span>
        }
        bodyClassName="space-y-5 p-5"
      >
        <div role="radiogroup" aria-label={t("settings.ai.providerTitle")} className="grid gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {(Object.keys(AI_PRESETS) as AiProviderPreset[]).map((p) => {
            const Icon = PRESET_ICON[p];
            const on = draft.preset === p;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => pickPreset(p)}
                className={cn(
                  "relative flex flex-col items-start gap-2 rounded-xl border p-3 text-start transition-colors",
                  on ? "border-primary bg-primary/8 ring-1 ring-primary" : "hover:border-primary/40 hover:bg-muted/50",
                )}
              >
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg",
                    on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span>
                  <span className="block text-[13px] font-semibold">{PRESET_NAME[p]}</span>
                  <span className="block text-[11px] leading-snug text-muted-foreground">{t(`settings.ai.presets.${p}`)}</span>
                </span>
                {on && <Check className="absolute end-2.5 top-2.5 size-4 text-primary" />}
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label={t("settings.ai.baseUrl")} htmlFor="ai-base" className="md:col-span-2">
            <Input
              id="ai-base"
              dir="ltr"
              value={draft.baseUrl}
              onChange={(e) => set("baseUrl", e.target.value)}
              className="h-9 font-mono text-xs"
              placeholder="https://…/v1"
            />
          </Field>
          <Field
            label={t("settings.ai.model")}
            htmlFor="ai-model"
            hint={AI_PRESETS[draft.preset].modelHint ? t("settings.ai.modelHint", { model: AI_PRESETS[draft.preset].modelHint }) : undefined}
          >
            <Input id="ai-model" dir="ltr" value={draft.model} onChange={(e) => set("model", e.target.value)} className="h-9 font-mono text-xs" />
          </Field>
          <Field
            label={t("settings.ai.apiKey")}
            htmlFor="ai-key"
            hint={a.hasApiKey ? t("settings.ai.apiKeyStored") : t("settings.ai.apiKeyOptional")}
          >
            <Input
              id="ai-key"
              dir="ltr"
              type="password"
              autoComplete="off"
              value={draft.apiKey}
              onChange={(e) => set("apiKey", e.target.value)}
              className="h-9 font-mono text-xs"
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={runTest} disabled={testing || !canTest} className="gap-1.5">
            <Plug className="size-4" />
            {testing ? t("settings.ai.testing") : t("settings.ai.test")}
          </Button>
        </div>
        {test &&
          (test.ok ? (
            <Alert variant="success">
              <CircleCheck />
              <AlertTitle>{t("settings.ai.testOk", { provider: test.provider, ms: test.latencyMs })}</AlertTitle>
              <AlertDescription>
                <span dir="auto">{t("settings.ai.testReply", { reply: test.reply.slice(0, 160) })}</span>
              </AlertDescription>
            </Alert>
          ) : (
            <Alert variant="destructive">
              <CircleX />
              <AlertTitle>{t("settings.ai.testFailed")}</AlertTitle>
              <AlertDescription>
                <span dir="ltr" className="font-mono text-xs">
                  {test.error}
                </span>
              </AlertDescription>
            </Alert>
          ))}
      </Panel>

      <Panel title={t("settings.ai.behaviourTitle")} className="mt-5" bodyClassName="divide-y">
        <SettingRow title={t("settings.ai.temperature")} description={t("settings.ai.temperatureHint")}>
          <Stepper value={draft.temperature} min={0} max={2} step={0.1} onChange={(v) => set("temperature", v)} label={t("settings.ai.temperature")} />
        </SettingRow>
        <SettingRow title={t("settings.ai.maxFailed")} description={t("settings.ai.maxFailedUnit")}>
          <Stepper value={draft.maxFailedAttempts} min={1} max={10} onChange={(v) => set("maxFailedAttempts", v)} label={t("settings.ai.maxFailed")} />
        </SettingRow>
        <SettingRow title={t("settings.ai.idleClose")} description={t("settings.ai.idleCloseHint")}>
          <div className="flex items-center gap-2">
            <Stepper value={draft.idleCloseMinutes} min={0} max={1440} step={5} onChange={(v) => set("idleCloseMinutes", v)} label={t("settings.ai.idleClose")} />
            <span className="text-xs text-muted-foreground">{t("settings.ai.idleCloseUnit")}</span>
          </div>
        </SettingRow>
      </Panel>

      <Panel
        title={t("settings.ai.promptTitle")}
        className="mt-5"
        actions={
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => set("systemPrompt", settings.defaultSystemPrompt)}>
            <RotateCcw className="size-3.5" /> {t("settings.ai.resetPrompt")}
          </Button>
        }
        bodyClassName="p-5"
      >
        <Textarea
          dir="ltr"
          value={draft.systemPrompt}
          onChange={(e) => set("systemPrompt", e.target.value)}
          rows={18}
          className="min-h-[360px] resize-y bg-muted/40 font-mono text-xs leading-relaxed [field-sizing:fixed]"
        />
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t("settings.ai.promptHint")}</p>
      </Panel>

      <UnsavedBar dirty={dirty} saving={saving} onDiscard={reset} onSave={save} />
    </>
  );
}
