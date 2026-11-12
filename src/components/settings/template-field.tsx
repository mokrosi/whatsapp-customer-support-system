"use client";

import { Eye } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { BusinessHoursSettings } from "@/types/settings";

const DAY_ABBR = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

/** Same wording the server uses for {{hours}}, e.g. "Sun–Thu 08:00–17:00". */
export function describeHours(cfg: BusinessHoursSettings, lang: "en" | "ar" = "en") {
  const groups: { from: number; to: number; open: string; close: string }[] = [];
  cfg.days.forEach((d, i) => {
    if (!d.enabled) return;
    const last = groups.at(-1);
    if (last && last.to === i - 1 && last.open === d.open && last.close === d.close) last.to = i;
    else groups.push({ from: i, to: i, open: d.open, close: d.close });
  });
  if (!groups.length) return lang === "ar" ? "بموعد مسبق" : "by appointment";
  return groups
    .map((g) =>
      lang === "ar"
        ? `${DAY_AR[g.from]}${g.to !== g.from ? " إلى " + DAY_AR[g.to] : ""} من ${g.open} إلى ${g.close}`
        : `${DAY_ABBR[g.from]}${g.to !== g.from ? "–" + DAY_ABBR[g.to] : ""} ${g.open}–${g.close}`,
    )
    .join(lang === "ar" ? "، " : ", ");
}

export const fillTemplate = (text: string, vars: Record<string, string>) =>
  text.replace(/\{\{(\w+)\}\}/g, (m, k: string) => vars[k] ?? m);

import { WhatsAppText } from "@/components/shared/whatsapp-text";

export { WhatsAppText };

/** Incoming-style WhatsApp bubble used in previews. */
export function PreviewBubble({
  children,
  dir,
  className,
}: {
  children: ReactNode;
  dir?: "ltr" | "rtl" | "auto";
  className?: string;
}) {
  return (
    <div
      dir={dir}
      className={cn(
        "w-fit max-w-[92%] rounded-lg rounded-ss-sm border bg-bubble-in px-2.5 py-1.5 text-[13px] leading-relaxed",
        className,
      )}
    >
      <div className="whitespace-pre-wrap break-words">{children}</div>
    </div>
  );
}

/**
 * Message template editor: clickable placeholder buttons that insert at the
 * cursor, plus a WhatsApp-style preview with sample values.
 * `stacked` puts the preview under the textarea; `preview={false}` hides it.
 */
export function TemplateField({
  id,
  value,
  onChange,
  placeholders,
  samples,
  rows = 3,
  dir = "auto",
  stacked = false,
  preview = true,
  ariaLabel,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholders: string[];
  samples: Record<string, string>;
  rows?: number;
  dir?: "auto" | "ltr" | "rtl";
  stacked?: boolean;
  preview?: boolean;
  ariaLabel?: string;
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
    <div className={cn("grid gap-2", !stacked && preview && "lg:grid-cols-2 lg:gap-3")}>
      <div className="space-y-1.5">
        <Textarea
          ref={ref}
          id={id}
          dir={dir}
          rows={rows}
          value={value}
          aria-label={ariaLabel}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-16 text-[13px] leading-relaxed"
        />
        {placeholders.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] text-muted-foreground">{t("settings.messages.placeholders")}:</span>
            {placeholders.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => insert(p)}
                dir="ltr"
                className="rounded-md border px-1.5 py-0.5 font-mono text-[11px] text-primary hover:bg-muted"
              >
                {`{{${p}}}`}
              </button>
            ))}
          </div>
        )}
      </div>
      {preview && (
        <div className="rounded-md border bg-chat p-2">
          <div className="mb-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Eye className="size-3.5" /> {t("settings.messages.preview")}
          </div>
          <div dir={dir === "auto" ? undefined : dir}>
            <PreviewBubble dir={dir}>
              {value ? <WhatsAppText text={fillTemplate(value, samples)} /> : "—"}
            </PreviewBubble>
          </div>
        </div>
      )}
    </div>
  );
}

/** English + Arabic versions of one template, side by side (each with its own preview). */
export function BilingualTemplateField({
  id,
  en,
  ar,
  onEn,
  onAr,
  placeholders,
  samplesEn,
  samplesAr,
  rows = 3,
  preview = true,
}: {
  id: string;
  en: string;
  ar: string;
  onEn: (v: string) => void;
  onAr: (v: string) => void;
  placeholders: string[];
  samplesEn: Record<string, string>;
  samplesAr: Record<string, string>;
  rows?: number;
  preview?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="min-w-0 space-y-1">
        <LangLabel htmlFor={`${id}-en`}>{t("settings.messages.english")}</LangLabel>
        <TemplateField
          id={`${id}-en`}
          value={en}
          onChange={onEn}
          placeholders={placeholders}
          samples={samplesEn}
          rows={rows}
          dir="ltr"
          stacked
          preview={preview}
        />
      </div>
      <div className="min-w-0 space-y-1">
        <LangLabel htmlFor={`${id}-ar`}>{t("settings.messages.arabic")}</LangLabel>
        <TemplateField
          id={`${id}-ar`}
          value={ar}
          onChange={onAr}
          placeholders={placeholders}
          samples={samplesAr}
          rows={rows}
          dir="rtl"
          stacked
          preview={preview}
        />
      </div>
    </div>
  );
}

export function LangLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-[11px] font-medium text-muted-foreground">
      {children}
    </label>
  );
}
