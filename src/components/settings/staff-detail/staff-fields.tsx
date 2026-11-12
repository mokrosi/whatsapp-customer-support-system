"use client";

import { Check, Copy, Eye, EyeOff, Wand2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { DepartmentDTO } from "@/types/api";
import { ROLES, type Role } from "@/types/domain";

/** 12 characters, no look-alikes (0/O, 1/l/I), always mixed case + digit + symbol. */
export function generatePassword(length = 12) {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!@#$%*?-"];
  const all = sets.join("");
  const rand = (n: number) => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % n;
  };
  const chars = sets.map((s) => s[rand(s.length)]);
  while (chars.length < length) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/** Password input with show/hide, generate and copy. */
export function PasswordField({
  id,
  value,
  onChange,
  invalid,
  generate = true,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  generate?: boolean;
  autoFocus?: boolean;
}) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <div className="relative min-w-0 flex-1">
        <Input
          id={id}
          dir="ltr"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
          className="h-8 pe-8 font-mono text-[13px]"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("settings.staff.password.hide") : t("settings.staff.password.show")}
          className="absolute inset-y-0 end-0 flex w-8 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          {visible ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        </button>
      </div>
      {generate && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1"
          onClick={() => {
            onChange(generatePassword());
            setVisible(true);
          }}
        >
          <Wand2 className="size-3.5" />
          {t("settings.staff.password.generate")}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="size-8"
        onClick={copy}
        disabled={!value}
        aria-label={copied ? t("settings.staff.password.copied") : t("settings.staff.password.copy")}
      >
        {copied ? <Check className="size-3.5 text-open-fg" /> : <Copy className="size-3.5" />}
      </Button>
    </div>
  );
}

/** Agent / Supervisor / Admin as radio rows with a one-line permission summary. */
export function RolePicker({
  value,
  onChange,
  disabled,
}: {
  value: Role;
  onChange: (r: Role) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t("settings.staff.detail.roleTitle")} className="grid gap-1.5 sm:grid-cols-3">
      {ROLES.slice()
        .reverse()
        .map((r) => {
          const on = value === r;
          return (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => onChange(r)}
              className={cn(
                "flex items-start gap-2.5 rounded-lg border px-3 py-2 text-start transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                on ? "border-primary bg-primary/5" : "hover:bg-muted",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full border",
                  on ? "border-primary" : "border-input",
                )}
              >
                {on && <span className="size-1.5 rounded-full bg-primary" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium">{t(`common.role.${r}`)}</span>
                <span className="block text-[11px] leading-snug text-muted-foreground">
                  {t(`settings.staff.detail.roles.${r}`)}
                </span>
              </span>
            </button>
          );
        })}
    </div>
  );
}

/** Checkbox list of departments with description and member count. */
export function DepartmentChecklist({
  departments,
  selected,
  onChange,
  memberCount,
}: {
  departments: DepartmentDTO[];
  selected: number[];
  onChange: (ids: number[]) => void;
  memberCount?: (id: number) => number;
}) {
  const { t, fmt, locale } = useI18n();
  const toggle = (id: number, on: boolean) =>
    onChange((on ? [...selected, id] : selected.filter((x) => x !== id)).sort((a, b) => a - b));

  return (
    <ul className="divide-y rounded-lg border">
      {departments.map((d) => {
        const on = selected.includes(d.id);
        const members = memberCount?.(d.id);
        const secondary = locale === "ar" ? d.name : d.nameAr;
        return (
          <li key={d.id}>
            <label className={cn("flex cursor-pointer items-start gap-2.5 px-3 py-2 hover:bg-muted/50", on && "bg-primary/5")}>
              <Checkbox checked={on} onCheckedChange={(v) => toggle(d.id, Boolean(v))} className="mt-0.5" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[13px] font-medium">{fmt.department(d)}</span>
                  {secondary && (
                    <span className="text-xs text-muted-foreground" dir="auto">
                      {secondary}
                    </span>
                  )}
                  {d.isFallback && <span className="text-[11px] text-muted-foreground">· {t("settings.staff.detail.fallbackQueue")}</span>}
                </span>
                {d.description && <span className="block text-[11px] leading-snug text-muted-foreground">{d.description}</span>}
              </span>
              {members !== undefined && (
                <span className="tabular shrink-0 text-[11px] text-muted-foreground">
                  {members === 0
                    ? t("settings.staff.noMembers")
                    : members === 1
                      ? t("settings.staff.member")
                      : t("settings.staff.members", { n: members })}
                </span>
              )}
            </label>
          </li>
        );
      })}
    </ul>
  );
}
