"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/shared/page-header";
import { SimpleSelect } from "@/components/shared/simple-select";
import { api } from "@/lib/api";
import { AI_PRESETS, type AiProviderPreset, type AiSettings } from "@/types/settings";
import { FormRow, SaveBar } from "./form-row";
import { KillSwitchCard } from "./kill-switch-card";
import { useAppSettings, type PublicSettings } from "./use-app-settings";

type AiForm = Omit<AiSettings, "killSwitch">;
type TestResult = { ok: true; reply: string; latencyMs: number; provider: string } | { ok: false; error: string };

/** Page 5 — AI control: kill switch, model provider and the editable system prompt. */
export function AiSection() {
  const { data, mutate } = useAppSettings();
  if (!data) return <div className="h-40 animate-pulse rounded-md border bg-muted" />;
  return (
    <div className="space-y-4">
      <KillSwitchCard engaged={data.ai.killSwitch} onChanged={() => void mutate()} />
      <AiProviderForm key={data.ai.model + data.ai.baseUrl + data.ai.apiKey} settings={data} onSaved={() => void mutate()} />
    </div>
  );
}

function AiProviderForm({ settings, onSaved }: { settings: PublicSettings; onSaved: () => void }) {
  const { hasApiKey } = settings.ai;
  const [form, setForm] = useState<AiForm>(() => {
    const a = settings.ai;
    return {
      preset: a.preset,
      baseUrl: a.baseUrl,
      apiKey: a.apiKey,
      model: a.model,
      temperature: a.temperature,
      systemPrompt: a.systemPrompt,
      maxFailedAttempts: a.maxFailedAttempts,
      idleCloseMinutes: a.idleCloseMinutes,
    };
  });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<TestResult | null>(null);

  const set = <K extends keyof AiForm>(k: K, v: AiForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const configured = Boolean(form.baseUrl && form.model);

  function pickPreset(p: AiProviderPreset) {
    const preset = AI_PRESETS[p];
    setForm((f) => ({
      ...f,
      preset: p,
      baseUrl: preset.baseUrl || f.baseUrl,
      model: f.preset === p ? f.model : preset.modelHint || f.model,
    }));
  }

  async function save() {
    setSaving(true);
    try {
      await api.patch("/api/settings/ai", form);
      toast.success("AI settings saved");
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
      const r = await api.post<{ reply: string; latencyMs: number; provider: string }>("/api/settings/ai/test", form);
      setTest({ ok: true, ...r });
    } catch (e) {
      setTest({ ok: false, error: (e as Error).message });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Panel title="Model provider">
        <div className="border-b bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
          Any OpenAI-compatible endpoint works (Qwen, OpenRouter, OpenAI, Ollama, vLLM…).{" "}
          {configured ? (
            <span className="font-semibold text-foreground">Status: model configured.</span>
          ) : (
            <span className="font-semibold text-foreground">Status: no model — the rule-based fallback bot is answering.</span>
          )}
        </div>
        <FormRow label="Preset">
          <SimpleSelect
            value={form.preset}
            onChange={(v) => pickPreset(v as AiProviderPreset)}
            options={Object.entries(AI_PRESETS).map(([value, p]) => ({ value, label: p.label }))}
            className="w-full max-w-sm"
            size="default"
          />
        </FormRow>
        <FormRow label="Base URL" htmlFor="ai-base">
          <Input id="ai-base" value={form.baseUrl} onChange={(e) => set("baseUrl", e.target.value)} className="font-mono text-xs" placeholder="https://…/v1" />
        </FormRow>
        <FormRow label="Model" htmlFor="ai-model" hint={AI_PRESETS[form.preset].modelHint ? `e.g. ${AI_PRESETS[form.preset].modelHint}` : undefined}>
          <Input id="ai-model" value={form.model} onChange={(e) => set("model", e.target.value)} className="font-mono text-xs" placeholder="model name" />
        </FormRow>
        <FormRow
          label="API key"
          htmlFor="ai-key"
          hint={hasApiKey ? "A key is stored. Leave the masked value to keep it, or paste a new one." : "Not needed for local Ollama."}
        >
          <Input id="ai-key" type="password" autoComplete="off" value={form.apiKey} onChange={(e) => set("apiKey", e.target.value)} className="font-mono text-xs" />
        </FormRow>
        <FormRow label="Temperature" htmlFor="ai-temp" hint="Lower = more predictable answers. 0.2–0.4 suits support.">
          <Input
            id="ai-temp"
            type="number"
            step={0.1}
            min={0}
            max={2}
            value={form.temperature}
            onChange={(e) => set("temperature", Number(e.target.value))}
            className="w-28 font-mono text-xs"
          />
        </FormRow>
        <FormRow label="Escalate after" htmlFor="ai-fails" hint="Consecutive replies the AI marks as “did not understand”.">
          <div className="flex items-center gap-2">
            <Input
              id="ai-fails"
              type="number"
              min={1}
              max={10}
              value={form.maxFailedAttempts}
              onChange={(e) => set("maxFailedAttempts", Number(e.target.value))}
              className="w-20 font-mono text-xs"
            />
            <span className="text-xs text-muted-foreground">failed attempts</span>
          </div>
        </FormRow>
        <FormRow label="Auto-close idle bot chats" htmlFor="ai-idle" hint="Counts as “solved by AI”. 0 disables auto-close.">
          <div className="flex items-center gap-2">
            <Input
              id="ai-idle"
              type="number"
              min={0}
              value={form.idleCloseMinutes}
              onChange={(e) => set("idleCloseMinutes", Number(e.target.value))}
              className="w-20 font-mono text-xs"
            />
            <span className="text-xs text-muted-foreground">minutes</span>
          </div>
        </FormRow>
        {test && (
          <div className="border-t px-4 py-2.5 font-mono text-[11px]">
            {test.ok ? (
              <span>
                OK · {test.provider} · {test.latencyMs} ms · reply: “{test.reply.slice(0, 120)}”
              </span>
            ) : (
              <span className="font-semibold">FAILED · {test.error}</span>
            )}
          </div>
        )}
        <SaveBar>
          <Button variant="outline" size="sm" onClick={runTest} disabled={testing || !configured}>
            {testing ? "Testing…" : "Test connection"}
          </Button>
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save provider"}
          </Button>
        </SaveBar>
      </Panel>

      <Panel
        title="Instructions, personality & rules"
        actions={
          <Button variant="ghost" size="xs" onClick={() => set("systemPrompt", settings.defaultSystemPrompt)}>
            Reset to default
          </Button>
        }
      >
        <div className="p-3">
          <Textarea
            value={form.systemPrompt}
            onChange={(e) => set("systemPrompt", e.target.value)}
            rows={22}
            className="min-h-[420px] resize-y font-mono text-xs leading-relaxed [field-sizing:fixed]"
          />
          <p className="mt-2 text-[11px] text-muted-foreground">
            <span className="font-mono">{"{{company}}"}</span> is replaced with the company name. Business hours, the current
            time and “always include” knowledge-base articles are appended automatically. Escalation rules (human request,
            complaints, voice notes, unknown orders) are enforced by the server regardless of this text.
          </p>
        </div>
        <SaveBar note="Saved with the provider settings.">
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save instructions"}
          </Button>
        </SaveBar>
      </Panel>
    </div>
  );
}
