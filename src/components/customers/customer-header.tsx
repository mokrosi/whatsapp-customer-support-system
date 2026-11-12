"use client";

import { Check, Copy, Pencil, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/field-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CustomerProfile } from "@/types/api";

/** Avatar, inline-editable name, phone with copy, and contact timeline. */
export function CustomerHeader({ profile, onRenamed }: { profile: CustomerProfile; onRenamed: () => void }) {
  const { t, fmt } = useI18n();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await api.patch(`/api/customers/${profile.id}`, { name: name.trim() });
      toast.success(t("customers.profile.nameSaved"));
      setEditing(false);
      onRenamed();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function copyPhone() {
    try {
      await navigator.clipboard.writeText(`+${profile.phone}`);
      toast.success(t("customers.profile.copied"));
    } catch {
      /* clipboard unavailable */
    }
  }

  const meta = [
    t("customers.profile.firstSeen", { date: fmt.date(profile.firstSeen) }),
    profile.lastContactAt ? t("customers.profile.lastContact", { when: fmt.ago(profile.lastContactAt) }) : null,
    profile.preferredLanguage
      ? t("customers.profile.language", {
          lang: profile.preferredLanguage === "ar" ? t("customers.profile.langAr") : t("customers.profile.langEn"),
        })
      : null,
    profile.isSimulated ? t("customers.simulated") : null,
  ].filter(Boolean);

  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={profile.name ?? profile.phone} seed={profile.phone} className="size-10 text-xs" />
      <div className="min-w-0 flex-1">
        {editing ? (
          <form
            className="flex items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <Input
              autoFocus
              dir="auto"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
              placeholder={t("customers.profile.namePlaceholder")}
              className="h-8 max-w-64 text-[14px] font-semibold"
            />
            <Button type="submit" size="icon-sm" disabled={saving || !name.trim()} aria-label={t("common.actions.save")}>
              <Check />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setName(profile.name ?? "");
                setEditing(false);
              }}
              aria-label={t("common.actions.cancel")}
            >
              <X />
            </Button>
          </form>
        ) : (
          <div className="flex items-center gap-1">
            <h1 dir="auto" className={cn("truncate text-[15px] font-semibold leading-8", !profile.name && "text-muted-foreground")}>
              {profile.name ?? t("customers.unknown")}
            </h1>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setName(profile.name ?? "");
                setEditing(true);
              }}
              aria-label={t("customers.profile.editName")}
              title={t("customers.profile.editName")}
            >
              <Pencil className="size-3.5" />
            </Button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={copyPhone}
            className="inline-flex items-center gap-1 font-mono hover:text-foreground"
            title={t("customers.profile.copyPhone")}
            dir="ltr"
          >
            {formatPhone(profile.phone)}
            <Copy className="size-3" />
          </button>
          {meta.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
