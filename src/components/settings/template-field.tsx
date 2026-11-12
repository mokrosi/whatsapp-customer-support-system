"use client";

import { Eye } from "lucide-react";
import { useRef } from "react";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import type { BusinessHoursSettings } from "@/types/settings";

const DAY_ABBR = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Same wording the server uses for {{hours}}, e.g. "Sun–Thu 08:00–17:00". */
export function describeHours(cfg: BusinessHoursSettings) {
  const groups: { from: number; to: number; open: string; close: string }[] = [];
  cfg.days.forEach((d, i) => {
    if (!d.enabled) return;
    const last = groups.at(-1);
    if (last && last.to === i - 1 && last.open === d.open && last.close === d.close) last.to = i;
    else groups.push({ from: i, to: i, open: d.open, close: d.close });
  });
  if (!groups.length) return "by appointment";
  return groups
    .map((g) => `${DAY_ABBR[g.from]}${g.to !== g.from ? "–" + DAY_ABBR[g.to] : ""} ${g.open}–${g.close}`)
    .join(", ");
}

const fill = (text: string, vars: Record<string, string>) => text.replace(/\{\{(\w+)\}\}/g, (m, k: string) => vars[k] ?? m);

/**
 * Message template editor: clickable placeholder chips that insert at the
 * cursor, plus a WhatsApp-style preview with sample values.
 */
export function TemplateField({
  id,
  value,
  onChange,
  placeholders,
  samples,
  rows = 3,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholders: string[];
  samples: Record<string, string>;
  rows?: number;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLTextAreaElement>(null);

  function insert(name: string) {
    const token = `{{${name}}}`;
    const el = ref.current;
    if (!el) return onChange(value + token);
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + token + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="space-y-2">
        <Textarea
          ref={ref}
          id={id}
          dir="auto"
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-24 text-[13px] leading-relaxed"
        />
        {placeholders.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground">{t("settings.messages.placeholders")}:</span>
            {placeholders.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => insert(p)}
                dir="ltr"
                className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[11px] text-primary ring-1 ring-inset ring-primary/25 hover:bg-primary/20"
              >
                {`{{${p}}}`}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="rounded-xl bg-chat p-3 ring-1 ring-inset ring-border">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <Eye className="size-3.5" /> {t("settings.messages.preview")}
        </div>
        <div className="max-w-[90%] rounded-2xl rounded-ss-sm bg-bubble-in px-3 py-2 text-[13px] leading-relaxed shadow-xs ring-1 ring-border/60">
          <p dir="auto" className="whitespace-pre-wrap break-words">
            {fill(value, samples) || "—"}
          </p>
        </div>
      </div>
    </div>
  );
}
