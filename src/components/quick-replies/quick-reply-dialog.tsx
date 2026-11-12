"use client";

import { useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { WhatsAppText } from "@/components/shared/whatsapp-text";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import { fillStaffTemplate, TEMPLATE_PLACEHOLDERS } from "@/lib/templates";
import type { QuickReplyDTO } from "@/types/api";

const EMPTY = { shortcut: "", title: "", body: "", bodyAr: "" };
type Form = typeof EMPTY;

function MessageField({
  id,
  label,
  value,
  onChange,
  dir,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  dir: "ltr" | "rtl";
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLTextAreaElement>(null);

  function insert(token: string) {
    const el = ref.current;
    const text = `{{${token}}}`;
    if (!el) return onChange(value + text);
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
    });
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea ref={ref} id={id} dir={dir} rows={4} value={value} onChange={(e) => onChange(e.target.value)} className="text-[13px]" />
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] text-muted-foreground">{t("quickReplies.dialog.placeholders")}:</span>
        {TEMPLATE_PLACEHOLDERS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => insert(p)}
            className="rounded-md border px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {t(`quickReplies.dialog.placeholderNames.${p}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Create / edit a quick reply in English + Arabic. The parent remounts it per open. */
export function QuickReplyDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: QuickReplyDTO | null;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const { user } = useSession();
  const { data: settings } = useSWR<{ messaging: { companyName: string } }>("/api/settings", fetcher);
  const [form, setForm] = useState<Form>(() =>
    editing ? { shortcut: editing.shortcut, title: editing.title, body: editing.body, bodyAr: editing.bodyAr ?? "" } : EMPTY,
  );
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const sample = { customer: "Mohammed", agent: user.name, company: settings?.messaging.companyName, ticket: 1042 };
  const sampleAr = { ...sample, customer: "محمد" };

  async function save() {
    setBusy(true);
    try {
      const body = {
        shortcut: form.shortcut.trim().toLowerCase(),
        title: form.title.trim(),
        body: form.body,
        bodyAr: form.bodyAr.trim() ? form.bodyAr : null,
      };
      if (editing) await api.patch(`/api/quick-replies/${editing.id}`, body);
      else await api.post("/api/quick-replies", body);
      toast.success(t("common.state.saved"));
      onOpenChange(false);
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] gap-4 overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{editing ? t("quickReplies.dialog.editTitle") : t("quickReplies.dialog.newTitle")}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="qr-shortcut">{t("quickReplies.dialog.shortcut")}</Label>
            <div
              className="flex h-8 items-center rounded-lg border border-input ps-2.5 font-mono text-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
              dir="ltr"
            >
              <span className="text-primary">/</span>
              <input
                id="qr-shortcut"
                value={form.shortcut}
                onChange={(e) => set("shortcut", e.target.value.replace(/[^a-z0-9-]/gi, "").toLowerCase())}
                className="h-full w-full bg-transparent px-1 outline-none"
                placeholder="hello"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">{t("quickReplies.dialog.shortcutHint")}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qr-title">{t("quickReplies.dialog.title")}</Label>
            <Input
              id="qr-title"
              className="h-8"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder={t("quickReplies.dialog.titlePlaceholder")}
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <MessageField id="qr-body" label={t("quickReplies.dialog.messageEn")} value={form.body} onChange={(v) => set("body", v)} dir="ltr" />
          <MessageField id="qr-body-ar" label={t("quickReplies.dialog.messageAr")} value={form.bodyAr} onChange={(v) => set("bodyAr", v)} dir="rtl" />
        </div>

        {(form.body.trim() || form.bodyAr.trim()) && (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium">{t("quickReplies.dialog.preview")}</span>
              <span className="text-[11px] text-muted-foreground">{t("quickReplies.dialog.previewHint")}</span>
            </div>
            <div className="grid gap-2 rounded-lg bg-chat p-2.5 md:grid-cols-2">
              {form.body.trim() && (
                <p dir="ltr" className="w-fit max-w-full whitespace-pre-wrap rounded-lg bg-primary px-3 py-1.5 text-[13px] text-primary-foreground">
                  <WhatsAppText text={fillStaffTemplate(form.body, sample)} />
                </p>
              )}
              {form.bodyAr.trim() && (
                <p dir="rtl" className="w-fit max-w-full whitespace-pre-wrap rounded-lg bg-primary px-3 py-1.5 text-[13px] text-primary-foreground md:col-start-2">
                  <WhatsAppText text={fillStaffTemplate(form.bodyAr, sampleAr)} />
                </p>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.actions.cancel")}
          </Button>
          <Button onClick={save} disabled={busy || form.shortcut.length < 2 || form.title.trim().length < 2 || form.body.trim().length < 2}>
            {busy ? t("common.state.saving") : t("common.actions.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
