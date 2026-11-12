"use client";

import { Clock4, Zap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { QuickReplyDTO } from "@/types/api";

type Kind = QuickReplyDTO["kind"];
const EMPTY = { kind: "quick_reply" as Kind, shortcut: "", title: "", body: "" };

/** Create / edit a saved answer. The parent remounts it (key) per open. */
export function QuickReplyDialog({
  open,
  onOpenChange,
  editing,
  defaultKind,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: QuickReplyDTO | null;
  defaultKind: Kind;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState(() => (editing ? { ...editing } : { ...EMPTY, kind: defaultKind }));
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setBusy(true);
    try {
      const body = { kind: form.kind, shortcut: form.shortcut.trim().toLowerCase(), title: form.title, body: form.body };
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

  const kinds = [
    { k: "quick_reply" as const, icon: Zap, title: t("quickReplies.kind.quick_reply"), hint: t("quickReplies.kind.quickHint"), tone: "primary" },
    { k: "template" as const, icon: Clock4, title: t("quickReplies.kind.template"), hint: t("quickReplies.kind.templateHint"), tone: "hold" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-5 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? t("quickReplies.dialog.editTitle") : t("quickReplies.dialog.newTitle")}</DialogTitle>
          {form.kind === "template" && <DialogDescription>{t("quickReplies.dialog.templateNote")}</DialogDescription>}
        </DialogHeader>

        <div className="grid gap-2 sm:grid-cols-2">
          {kinds.map(({ k, icon: Icon, title, hint, tone }) => (
            <button
              key={k}
              type="button"
              onClick={() => set("kind", k)}
              className={cn(
                "flex items-start gap-3 rounded-lg border p-3 text-start transition-colors",
                form.kind === k ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted",
              )}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-md",
                  tone === "primary" ? "bg-primary/12 text-primary" : "bg-hold/12 text-hold-fg",
                )}
              >
                <Icon className="size-4" />
              </span>
              <span>
                <span className="block text-[13px] font-medium">{title}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="qr-shortcut">{t("quickReplies.dialog.shortcut")}</Label>
            <div className="flex h-9 items-center rounded-lg border border-input ps-2.5 font-mono text-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50" dir="ltr">
              <span className="text-primary">/</span>
              <input
                id="qr-shortcut"
                value={form.shortcut}
                onChange={(e) => set("shortcut", e.target.value.replace(/[^a-z0-9-]/gi, "").toLowerCase())}
                className="h-full w-full bg-transparent px-1 outline-none"
                placeholder="bank"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">{t("quickReplies.dialog.shortcutHint")}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qr-title">{t("quickReplies.dialog.title")}</Label>
            <Input
              id="qr-title"
              className="h-9"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder={t("quickReplies.dialog.titlePlaceholder")}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="qr-body">{t("quickReplies.dialog.message")}</Label>
          <Textarea id="qr-body" dir="auto" rows={6} value={form.body} onChange={(e) => set("body", e.target.value)} />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.actions.cancel")}
          </Button>
          <Button onClick={save} disabled={busy || form.shortcut.length < 2 || form.title.length < 2 || form.body.length < 2}>
            {busy ? t("common.state.saving") : t("common.actions.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
