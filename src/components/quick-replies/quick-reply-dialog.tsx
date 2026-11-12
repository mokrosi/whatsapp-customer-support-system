"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { QuickReplyDTO } from "@/types/api";

type Kind = QuickReplyDTO["kind"];
const EMPTY = { kind: "quick_reply" as Kind, shortcut: "", title: "", body: "" };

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
  // Parent remounts this dialog (key) for each open, so props seed the form once.
  const [form, setForm] = useState(() => (editing ? { ...editing } : { ...EMPTY, kind: defaultKind }));
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setBusy(true);
    try {
      const body = { kind: form.kind, shortcut: form.shortcut.trim().toLowerCase(), title: form.title, body: form.body };
      if (editing) await api.patch(`/api/quick-replies/${editing.id}`, body);
      else await api.post("/api/quick-replies", body);
      toast.success("Saved");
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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit" : "New"} {form.kind === "template" ? "template" : "quick reply"}</DialogTitle>
        </DialogHeader>
        <div className="inline-flex w-fit rounded-sm border p-0.5">
          {(["quick_reply", "template"] as const).map((k) => (
            <button
              key={k}
              onClick={() => set("kind", k)}
              className={cn(
                "rounded-[2px] px-3 py-1 text-xs font-medium",
                form.kind === k ? "bg-foreground text-background" : "text-muted-foreground",
              )}
            >
              {k === "quick_reply" ? "Quick reply (/ shortcut)" : "24h re-engagement template"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[160px_1fr] gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="qr-shortcut">Shortcut</Label>
            <div className="flex items-center rounded-lg border border-input pl-2 font-mono text-sm">
              /
              <input
                id="qr-shortcut"
                value={form.shortcut}
                onChange={(e) => set("shortcut", e.target.value.replace(/[^a-z0-9-]/gi, "").toLowerCase())}
                className="h-8 w-full bg-transparent px-1 outline-none"
                placeholder="bank"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qr-title">Title</Label>
            <Input id="qr-title" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Bank transfer details" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="qr-body">Message</Label>
          <Textarea id="qr-body" dir="auto" rows={6} value={form.body} onChange={(e) => set("body", e.target.value)} />
          {form.kind === "template" && (
            <p className="text-[11px] text-muted-foreground">
              Templates are sent as-is once the 24h window closes. In production these must match templates approved by WhatsApp.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || form.shortcut.length < 2 || form.title.length < 2 || form.body.length < 2}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
