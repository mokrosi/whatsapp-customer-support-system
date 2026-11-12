"use client";

import { Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import type { KbArticleDTO } from "@/types/api";

export type ArticleDraft = Omit<KbArticleDTO, "id" | "updatedAt"> & { id?: number; updatedAt?: string };

export const NEW_ARTICLE: ArticleDraft = {
  title: "",
  category: "General",
  content: "",
  isPublished: true,
  alwaysInclude: false,
};

function ToggleRow({
  checked,
  onChange,
  disabled,
  title,
  hint,
  tone,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled: boolean;
  title: string;
  hint: string;
  tone: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1">
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} />
      <span className="min-w-0">
        <span className={`block text-[13px] font-medium ${checked ? tone : ""}`}>{title}</span>
        <span className="block text-[11px] text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}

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
  const { t, fmt } = useI18n();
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
      toast.success(t("knowledge.editor.saved"));
      onSaved(saved);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!form.id || !confirm(t("knowledge.editor.confirmDelete", { title: form.title }))) return;
    await api.del(`/api/knowledge/${form.id}`);
    toast.success(t("knowledge.editor.deleted"));
    onDeleted();
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="grid gap-3 border-b bg-card p-3 md:grid-cols-[1fr_220px]">
        <div className="space-y-1.5">
          <Label htmlFor="kb-title">{t("knowledge.editor.title")}</Label>
          <Input
            id="kb-title"
            dir="auto"
            className="h-9 text-[14px] font-medium"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            disabled={readOnly}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="kb-category">{t("knowledge.editor.category")}</Label>
          <Input
            id="kb-category"
            dir="auto"
            list="kb-categories"
            className="h-9"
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

      <div className="flex min-h-0 flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="kb-content">
            {t("knowledge.editor.content")}
            <span className="ms-2 font-normal text-muted-foreground">{t("knowledge.editor.contentHint")}</span>
          </Label>
          <span className="text-[11px] text-muted-foreground">{t("knowledge.editor.chars", { n: form.content.length })}</span>
        </div>
        <Textarea
          id="kb-content"
          dir="auto"
          value={form.content}
          onChange={(e) => set("content", e.target.value)}
          disabled={readOnly}
          className="min-h-48 flex-1 resize-none bg-card text-[14px] leading-relaxed [field-sizing:fixed]"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t bg-card px-3 py-2">
        <ToggleRow
          checked={form.isPublished}
          onChange={(v) => set("isPublished", v)}
          disabled={readOnly}
          title={t("knowledge.editor.published")}
          hint={t("knowledge.editor.publishedHint")}
          tone="text-open-fg"
        />
        <ToggleRow
          checked={form.alwaysInclude}
          onChange={(v) => set("alwaysInclude", v)}
          disabled={readOnly}
          title={t("knowledge.editor.alwaysInclude")}
          hint={t("knowledge.editor.alwaysIncludeHint")}
          tone="text-queued-fg"
        />
        {form.alwaysInclude && <Star className="size-4 fill-queued text-queued" />}
        <div className="ms-auto flex items-center gap-2">
          {form.updatedAt && (
            <span className="text-[11px] text-muted-foreground">{t("knowledge.editor.updated", { when: fmt.dateTime(form.updatedAt) })}</span>
          )}
          {!readOnly && (
            <>
              {form.id && (
                <Button variant="ghost" size="sm" className="gap-1.5 text-danger-fg hover:bg-danger/10" onClick={remove}>
                  <Trash2 className="size-4" /> {t("common.actions.delete")}
                </Button>
              )}
              <Button size="sm" onClick={save} disabled={busy || !dirty || form.title.length < 2 || form.content.length < 2}>
                {busy ? t("common.state.saving") : form.id ? t("common.actions.saveChanges") : t("knowledge.editor.create")}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
