"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { KbArticleDTO } from "@/types/api";

export type ArticleDraft = Omit<KbArticleDTO, "id" | "updatedAt"> & { id?: number; updatedAt?: string };

export const NEW_ARTICLE: ArticleDraft = {
  title: "",
  category: "General",
  content: "",
  isPublished: true,
  alwaysInclude: false,
};

/** Edit form for one knowledge-base article. Remount (key) per article. */
export function ArticleEditor({
  article,
  categories,
  readOnly,
  onSaved,
  onDeleted,
}: {
  article: ArticleDraft;
  categories: string[];
  readOnly: boolean;
  onSaved: (a: KbArticleDTO) => void;
  onDeleted: () => void;
}) {
  const [form, setForm] = useState<ArticleDraft>(article);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ArticleDraft>(k: K, v: ArticleDraft[K]) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = JSON.stringify(form) !== JSON.stringify(article);

  async function save() {
    setBusy(true);
    try {
      const body = {
        title: form.title,
        category: form.category,
        content: form.content,
        isPublished: form.isPublished,
        alwaysInclude: form.alwaysInclude,
      };
      const saved = form.id
        ? await api.patch<KbArticleDTO>(`/api/knowledge/${form.id}`, body)
        : await api.post<KbArticleDTO>("/api/knowledge", body);
      toast.success("Article saved");
      onSaved(saved);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!form.id || !confirm(`Delete "${form.title}"?`)) return;
    await api.del(`/api/knowledge/${form.id}`);
    toast.success("Article deleted");
    onDeleted();
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid gap-3 border-b p-4 md:grid-cols-[1fr_200px]">
        <div className="space-y-1.5">
          <Label htmlFor="kb-title">Title</Label>
          <Input id="kb-title" value={form.title} onChange={(e) => set("title", e.target.value)} disabled={readOnly} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="kb-category">Category</Label>
          <Input
            id="kb-category"
            list="kb-categories"
            value={form.category}
            onChange={(e) => set("category", e.target.value)}
            disabled={readOnly}
          />
          <datalist id="kb-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col p-4">
        <Label htmlFor="kb-content" className="mb-1.5">
          Content <span className="font-normal text-muted-foreground">— plain text the AI quotes from</span>
        </Label>
        <Textarea
          id="kb-content"
          dir="auto"
          value={form.content}
          onChange={(e) => set("content", e.target.value)}
          disabled={readOnly}
          className="min-h-48 flex-1 resize-none font-mono text-[13px] leading-relaxed [field-sizing:fixed]"
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t px-4 py-3">
        <label className="flex items-center gap-2 text-xs">
          <Switch checked={form.isPublished} onCheckedChange={(v) => set("isPublished", v)} disabled={readOnly} />
          Published (AI can use it)
        </label>
        <label className="flex items-center gap-2 text-xs" title="Short essential facts injected into every AI conversation">
          <Switch checked={form.alwaysInclude} onCheckedChange={(v) => set("alwaysInclude", v)} disabled={readOnly} />
          Always include in AI context
        </label>
        {form.updatedAt && <span className="font-mono text-[11px] text-muted-foreground">updated {dateTime(form.updatedAt)}</span>}
        {!readOnly && (
          <div className="ml-auto flex gap-2">
            {form.id && (
              <Button variant="ghost" size="sm" className="gap-1.5" onClick={remove}>
                <Trash2 className="size-3.5" /> Delete
              </Button>
            )}
            <Button size="sm" onClick={save} disabled={busy || !dirty || form.title.length < 2 || form.content.length < 2}>
              {form.id ? "Save changes" : "Create article"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
