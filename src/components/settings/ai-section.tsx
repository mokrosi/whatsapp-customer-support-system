"use client";

import { CircleCheck, CircleX, FileText, Gauge, Plug, RotateCcw, ServerCog, UserRound, type LucideIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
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

const PRESET_NAME: Record<AiProviderPreset, string> = {
  qwen: "Qwen",
  openrouter: "OpenRouter",
  openai: "OpenAI",
  ollama: "Ollama",
  custom: "Custom",
};

type AiView = "overview" | "model" | "behaviour" | "instructions";

const AI_VIEWS: { key: AiView; icon: LucideIcon }[] = [
  { key: "overview", icon: UserRound },
  { key: "model", icon: ServerCog },
  { key: "behaviour", icon: Gauge },
  { key: "instructions", icon: FileText },
];

/**
 * AI assistant settings, split into sub-pages (?view=):
 * overview (on/off + name) · model (provider) · behaviour · instructions (prompt).
 */
export function AiSection() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const view: AiView = AI_VIEWS.some((v) => v.key === params.get("view")) ? (params.get("view") as AiView) : "overview";
  const { data, mutate } = useAppSettings();

  function setView(v: AiView) {
    const q = new URLSearchParams(params);
    q.set("view", v);
    router.replace(`${pathname}?${q}`, { scroll: false });
  }

  if (!data) return <SectionSkeleton />;
  // Remount the form only when saved provider values change (not on kill-switch flips).
  const formKey = JSON.stringify({ ...data.ai, killSwitch: null });
  return (
    <div className="space-y-3">
      <div role="tablist" aria-label={t("settings.ai.viewsLabel")} className="inline-flex flex-wrap gap-0.5 rounded-md border bg-card p-0.5">
        {AI_VIEWS.map(({ key, icon: Icon }) => {
          const on = view === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setView(key)}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-[5px] px-3 text-xs font-medium transition-colors",
                on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" />
              {t(`settings.ai.views.${key}`)}
            </button>
          );
        })}
      </div>

      {(view === "overview" || view === "model") && data.aiHealth?.failing && (
        <AiHealthAlert health={data.aiHealth} onTest={view === "overview" ? () => setView("model") : undefined} />
      )}
      {view === "overview" && (
        <>
          <KillSwitchCard engaged={data.ai.killSwitch} onChanged={() => void mutate()} />
          <IdentityCard
            key={`${data.messaging.agentName}|${data.messaging.agentNameAr}`}
            initial={{ agentName: data.messaging.agentName, agentNameAr: data.messaging.agentNameAr }}
            company={data.messaging.companyName}
            onSaved={() => void mutate()}
          />
        </>
      )}
      {/* Always mounted so unsaved edits survive switching sub-pages; renders only the current part. */}
      <AiForm key={formKey} settings={data} view={view} onSaved={() => void mutate()} />
    </div>
  );
}

/** Shown while the model is failing: the exact provider error + what to do. */
function AiHealthAlert({
  health,
  onTest,
}: {
  health: NonNullable<PublicSettings["aiHealth"]>;
  onTest?: () => void;
}) {
  const { t, fmt } = useI18n();
  const quota = /\b429\b|rate limit|quota|credits/i.test(health.lastError ?? "");
  return (
    <Alert variant="destructive">
      <CircleX />
      <AlertTitle>{t("settings.ai.healthTitle")}</AlertTitle>
      <AlertDescription className="space-y-1.5">
        <p>{quota ? t("settings.ai.healthQuota") : t("settings.ai.healthGeneric")}</p>
        <p dir="ltr" className="break-words rounded bg-danger/5 px-2 py-1 font-mono text-[11px] text-start">
          {health.lastError}
        </p>
        <p className="text-[11px] text-muted-foreground">
          {t("settings.ai.healthSince", { when: fmt.ago(health.lastErrorAt) })}
          {onTest && (
            <>
              {" · "}
              <button type="button" onClick={onTest} className="font-medium text-foreground underline-offset-2 hover:underline">
                {t("settings.ai.healthCheck")}
              </button>
            </>
          )}
        </p>
      </AlertDescription>
    </Alert>
  );
}

/**
 * The name the assistant uses with customers ({{agent}}). Same setting as in
 * Customer messages → Welcome; editing it here updates both.
 */
function IdentityCard({
  initial,
  company,
  onSaved,
}: {
  initial: { agentName: string; agentNameAr: string };
  company: string;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(initial.agentName);
  const [nameAr, setNameAr] = useState(initial.agentNameAr);
  const [saving, setSaving] = useState(false);
  const dirty = name !== initial.agentName || nameAr !== initial.agentNameAr;

  async function save() {
    setSaving(true);
    try {
      await api.patch("/api/settings/messaging", { agentName: name.trim(), agentNameAr: nameAr.trim() });
      toast.success(t("common.state.saved"));
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel
      title={t("settings.ai.identityTitle")}
      description={t("settings.ai.identityHint")}
      actions={
        dirty && (
          <div className="flex gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setName(initial.agentName);
                setNameAr(initial.agentNameAr);
              }}
            >
              {t("common.actions.cancel")}
            </Button>
            <Button size="sm" onClick={save} disabled={saving || name.trim().length < 1}>
              {saving ? t("common.state.saving") : t("common.actions.save")}
            </Button>
          </div>
        )
      }
    >
      <div className="grid gap-3 p-3 sm:grid-cols-2">
        <Field label={`${t("settings.ai.assistantName")} · English`}>
          <Input dir="ltr" maxLength={40} className="h-8" value={name} onChange={(e) => setName(e.target.value)} placeholder="Saif" />
        </Field>
        <Field label={`${t("settings.ai.assistantName")} · العربية`}>
          <Input dir="rtl" maxLength={40} className="h-8" value={nameAr} onChange={(e) => setNameAr(e.target.value)} placeholder="سيف" />
        </Field>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          {t("settings.ai.identityExample")}{" "}
          <span dir="ltr" className="text-foreground">
            “I&apos;m <strong>{name.trim() || "…"}</strong> from {company} customer support.”
          </span>{" "}
          ·{" "}
          <span dir="rtl" className="text-foreground">
            «معك <strong>{nameAr.trim() || name.trim() || "…"}</strong> من خدمة عملاء {company}»
          </span>
        </p>
      </div>
    </Panel>
  );
}

function AiForm({ settings, view, onSaved }: { settings: PublicSettings; view: AiView; onSaved: () => void }) {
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
      {view === "model" && (
        <>
      <Panel
        title={t("settings.ai.providerTitle")}
        description={t("settings.ai.providerHint")}
        actions={
          <span
            dir="auto"
            className={cn(
              "inline-flex min-w-0 items-center gap-1.5 truncate text-xs font-medium",
              savedConfigured ? "text-open-fg" : "text-queued-fg",
            )}
          >
            <span className={cn("size-2 shrink-0 rounded-full", savedConfigured ? "bg-open" : "bg-queued")} />
            {savedConfigured ? t("settings.ai.statusConnected", { model: a.model }) : t("settings.ai.statusFallback")}
          </span>
        }
        bodyClassName="space-y-3 p-3"
      >
        <div
          role="radiogroup"
          aria-label={t("settings.ai.providerTitle")}
          className="inline-flex max-w-full flex-wrap gap-0.5 rounded-md border bg-muted/40 p-0.5"
        >
          {(Object.keys(AI_PRESETS) as AiProviderPreset[]).map((p) => {
            const on = draft.preset === p;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={on}
                title={t(`settings.ai.presets.${p}`)}
                onClick={() => pickPreset(p)}
                className={cn(
                  "rounded-[5px] px-3 py-1 text-xs font-medium transition-colors",
                  on ? "bg-card text-foreground shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {PRESET_NAME[p]}
              </button>
            );
          })}
        </div>
        <p className="-mt-1.5 text-[11px] text-muted-foreground">{t(`settings.ai.presets.${draft.preset}`)}</p>

        <div className="grid gap-3 md:grid-cols-2">
          <Field label={t("settings.ai.baseUrl")} htmlFor="ai-base" className="md:col-span-2">
            <Input
              id="ai-base"
              dir="ltr"
              value={draft.baseUrl}
              onChange={(e) => set("baseUrl", e.target.value)}
              className="h-8 font-mono text-xs"
              placeholder="https://…/v1"
            />
          </Field>
          <Field
            label={t("settings.ai.model")}
            htmlFor="ai-model"
            hint={AI_PRESETS[draft.preset].modelHint ? t("settings.ai.modelHint", { model: AI_PRESETS[draft.preset].modelHint }) : undefined}
          >
            <Input id="ai-model" dir="ltr" value={draft.model} onChange={(e) => set("model", e.target.value)} className="h-8 font-mono text-xs" />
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
              className="h-8 font-mono text-xs"
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={runTest} disabled={testing || !canTest} className="gap-1.5">
            <Plug className="size-3.5" />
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
        </>
      )}

      {view === "behaviour" && (
        <>
      <Panel title={t("settings.ai.behaviourTitle")} bodyClassName="divide-y">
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
        </>
      )}

      {view === "instructions" && (
        <>
      <Panel
        title={t("settings.ai.promptTitle")}
        
        actions={
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => set("systemPrompt", settings.defaultSystemPrompt)}>
            <RotateCcw className="size-3.5" /> {t("settings.ai.resetPrompt")}
          </Button>
        }
        bodyClassName="p-3"
      >
        <Textarea
          dir="ltr"
          value={draft.systemPrompt}
          onChange={(e) => set("systemPrompt", e.target.value)}
          rows={18}
          className="min-h-[320px] resize-y bg-muted/40 font-mono text-xs leading-relaxed [field-sizing:fixed]"
        />
        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{t("settings.ai.promptHint")}</p>
      </Panel>
        </>
      )}

      <UnsavedBar dirty={dirty} saving={saving} onDiscard={reset} onSave={save} />
    </>
  );
}
