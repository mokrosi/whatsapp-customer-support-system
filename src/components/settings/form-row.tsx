"use client";

import { CircleDot } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/** Label + control + hint, stacked. Use inside a grid for multi-column forms. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-[13px] font-medium">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Label/description on the start side, control on the end side (settings rows). */
export function SettingRow({
  title,
  description,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4", className)}>
      <div className="min-w-0 max-w-xl flex-1">
        <div className="text-[13px] font-medium">{title}</div>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/**
 * Draft state for a settings form: `dirty` compares with the saved value,
 * `reset` discards edits. Remount (key) the form when the saved value changes.
 */
export function useDraft<T>(initial: T) {
  const [draft, setDraft] = useState<T>(initial);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const set = <K extends keyof T>(k: K, v: T[K]) => setDraft((d) => ({ ...d, [k]: v }));
  return { draft, setDraft, set, dirty, reset: () => setDraft(initial) };
}

/** Sticky bottom bar that only appears while a form has unsaved edits. */
export function UnsavedBar({
  dirty,
  saving,
  onDiscard,
  onSave,
  disabled,
}: {
  dirty: boolean;
  saving: boolean;
  onDiscard: () => void;
  onSave: () => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  if (!dirty) return null;
  return (
    <div className="sticky bottom-4 z-10 mt-4 flex justify-center">
      <div className="flex items-center gap-3 rounded-full border bg-popover py-1.5 ps-4 pe-1.5 shadow-lg ring-1 ring-primary/20 animate-in fade-in slide-in-from-bottom-2">
        <CircleDot className="size-4 text-queued" />
        <span className="text-[13px] font-medium">{t("settings.unsaved.title")}</span>
        <Button variant="ghost" size="sm" className="rounded-full" onClick={onDiscard} disabled={saving}>
          {t("settings.unsaved.discard")}
        </Button>
        <Button size="sm" className="rounded-full px-4" onClick={onSave} disabled={saving || disabled}>
          {saving ? t("common.state.saving") : t("settings.unsaved.save")}
        </Button>
      </div>
    </div>
  );
}

/** Number input with − / + buttons. */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
  return (
    <div className="inline-flex h-8 items-center overflow-hidden rounded-lg border bg-background" dir="ltr">
      <button
        type="button"
        className="h-full w-8 text-muted-foreground hover:bg-muted disabled:opacity-40"
        onClick={() => onChange(clamp(+(value - step).toFixed(2)))}
        disabled={value <= min}
        aria-label="−"
      >
        −
      </button>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        aria-label={label}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="tabular h-full w-12 border-x bg-transparent text-center font-mono text-[13px] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        className="h-full w-8 text-muted-foreground hover:bg-muted disabled:opacity-40"
        onClick={() => onChange(clamp(+(value + step).toFixed(2)))}
        disabled={value >= max}
        aria-label="+"
      >
        +
      </button>
    </div>
  );
}

export function SectionSkeleton() {
  return <div className="h-48 animate-pulse rounded-xl border bg-card" />;
}
