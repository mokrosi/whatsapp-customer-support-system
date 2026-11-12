"use client";

import { AlertTriangle, Eye, MoreHorizontal, PenLine, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { SimpleSelect } from "@/components/shared/simple-select";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { KbArticleDTO, KbCategoryDTO } from "@/types/api";
import { estimateTokens, useCategoryLabel } from "./use-knowledge";

type Draft = {
  title: string;
  categoryId: number | null;
  content: string;
  isPublished: boolean;
  alwaysInclude: boolean;
};

const NEW_CATEGORY = "__new__";
const CORE_LIMIT = 800;

const toDraft = (a: KbArticleDTO | null, defaultCategoryId: number | null): Draft =>
  a
    ? { title: a.title, categoryId: a.categoryId, content: a.content, isPublished: a.isPublished, alwaysInclude: a.alwaysInclude }
    : { title: "", categoryId: defaultCategoryId, content: "", isPublished: true, alwaysInclude: false };

function SwitchRow({
  checked,
  onChange,
  disabled,
  title,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled: boolean;
  title: string;
  hint: string;
}) {
  return (
    <label className={cn("flex items-start justify-between gap-3 py-2.5", !disabled && "cursor-pointer")}>
      <span className="min-w-0">
        <span className="block text-[13px] font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} className="mt-0.5" />
    </label>
  );
}

/**
 * End pane: edit (or read) one article. The parent remounts it (key) per
 * article, so `article` seeds the draft once.
 */
export function ArticleEditor({
  article,
  defaultCategoryId,
  categories,
  readOnly,
  onSaved,
  onDeleted,
  onDiscardNew,
  onRequestCategory,
}: {
  article: KbArticleDTO | null;
  defaultCategoryId: number | null;
  categories: KbCategoryDTO[];
  readOnly: boolean;
  onSaved: (a: KbArticleDTO) => void;
  onDeleted: () => void;
  onDiscardNew: () => void;
  /** Open the "new category" dialog; resolves with the created id. */
  onRequestCategory: () => Promise<number | null>;
}) {
  const { t, fmt } = useI18n();
  const label = useCategoryLabel();
  const initial = toDraft(article, defaultCategoryId);
  const [draft, setDraft] = useState<Draft>(initial);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  const isNew = !article;
  const dirty = isNew || JSON.stringify(draft) !== JSON.stringify(initial);
  const valid = draft.title.trim().length >= 2 && draft.content.trim().length >= 2 && draft.categoryId !== null;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  useEffect(() => {
    if (isNew && !readOnly) titleRef.current?.focus();
  }, [isNew, readOnly]);

  async function save() {
    if (readOnly || busy || !valid || !dirty) return;
    setBusy(true);
    try {
      const body = { ...draft, title: draft.title.trim(), content: draft.content.trim() };
      const saved = article
        ? await api.patch<KbArticleDTO>(`/api/knowledge/${article.id}`, body)
        : await api.post<KbArticleDTO>("/api/knowledge", body);
      toast.success(article ? t("knowledge.editor.saved") : t("knowledge.editor.created"));
      onSaved(saved);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Ctrl/Cmd+S saves.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function remove() {
    if (!article) return;
    try {
      await api.del(`/api/knowledge/${article.id}`);
      toast.success(t("knowledge.editor.deleted"));
      onDeleted();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function pickCategory(value: string) {
    if (value !== NEW_CATEGORY) return set("categoryId", Number(value));
    const id = await onRequestCategory();
    if (id) set("categoryId", id);
  }

  const chars = draft.content.length;
  const coreTooLong = draft.alwaysInclude && chars > CORE_LIMIT;
  const categoryOptions = [
    ...categories.map((c) => ({ value: String(c.id), label: label(c) })),
    ...(readOnly ? [] : [{ value: NEW_CATEGORY, label: t("knowledge.editor.newCategory") }]),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        <div className="mx-auto max-w-3xl space-y-4 p-5">
          {/* Title + actions */}
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Label htmlFor="kb-title" className="sr-only">
                {t("knowledge.editor.title")}
              </Label>
              <input
                id="kb-title"
                ref={titleRef}
                dir="auto"
                value={draft.title}
                readOnly={readOnly}
                onChange={(e) => set("title", e.target.value)}
                placeholder={isNew ? t("knowledge.editor.titlePlaceholder") : t("knowledge.editor.title")}
                className="w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-xl font-semibold outline-none transition-colors placeholder:text-muted-foreground/60 hover:border-border focus:border-ring focus:ring-3 focus:ring-ring/30 read-only:hover:border-transparent"
              />
              <p className="px-2 text-xs text-muted-foreground">
                {isNew
                  ? t("knowledge.editor.newTitle")
                  : article.updatedBy
                    ? t("knowledge.editor.updated", { when: fmt.dateTime(article.updatedAt), name: article.updatedBy.name })
                    : t("knowledge.editor.updatedNoName", { when: fmt.dateTime(article.updatedAt) })}
              </p>
            </div>
            {!readOnly && article && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="ghost" size="icon-sm" aria-label={t("knowledge.editor.more")}>
                      <MoreHorizontal />
                    </Button>
                  }
                />
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
                    <Trash2 /> {t("knowledge.editor.delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {/* Category */}
          <div className="grid gap-1.5 px-2 sm:grid-cols-[120px_1fr] sm:items-center">
            <Label className="text-xs text-muted-foreground">{t("knowledge.editor.category")}</Label>
            {categories.length === 0 && readOnly ? (
              <span className="text-xs text-muted-foreground">{t("knowledge.editor.needCategory")}</span>
            ) : (
              <SimpleSelect
                value={draft.categoryId ? String(draft.categoryId) : null}
                onChange={(v) => void pickCategory(v)}
                options={categoryOptions}
                placeholder={t("knowledge.editor.chooseCategory")}
                className="w-full sm:w-64"
                size="default"
                disabled={readOnly}
              />
            )}
          </div>

          {/* Content: edit / preview */}
          <div className="rounded-lg border bg-card">
            <div className="flex items-center justify-between gap-2 border-b px-3 py-1.5">
              <div className="inline-flex rounded-md bg-muted p-0.5" role="tablist">
                {(
                  [
                    ["edit", PenLine, t("knowledge.editor.edit")],
                    ["preview", Eye, t("knowledge.editor.preview")],
                  ] as const
                ).map(([k, Icon, text]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={mode === k}
                    onClick={() => setMode(k)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-[5px] px-2 py-0.5 text-[11px] font-medium transition-colors",
                      mode === k ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-3.5" />
                    {text}
                  </button>
                ))}
              </div>
              <span className="tabular text-[11px] text-muted-foreground" dir="ltr">
                {t("knowledge.editor.stats", { chars: fmt.number(chars), tokens: fmt.number(estimateTokens(draft.content)) })}
              </span>
            </div>
            {mode === "edit" ? (
              <Textarea
                id="kb-content"
                dir="auto"
                value={draft.content}
                readOnly={readOnly}
                onChange={(e) => set("content", e.target.value)}
                placeholder={t("knowledge.editor.contentPlaceholder")}
                aria-label={t("knowledge.editor.content")}
                className="min-h-72 resize-none rounded-none border-0 bg-transparent px-3 py-2.5 text-[14px] leading-relaxed shadow-none focus-visible:ring-0"
              />
            ) : (
              <div className="space-y-2 px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">{t("knowledge.editor.previewHint")}</p>
                <pre
                  dir="auto"
                  className="whitespace-pre-wrap break-words rounded-md bg-muted/60 p-3 font-mono text-[12px] leading-relaxed"
                >{`### ${draft.title.trim() || "…"}\n${draft.content.trim() || "…"}`}</pre>
              </div>
            )}
            <p className="border-t px-3 py-1.5 text-[11px] text-muted-foreground">{t("knowledge.editor.contentHint")}</p>
          </div>

          {/* Visibility */}
          <div className="divide-y rounded-lg border bg-card px-3">
            <SwitchRow
              checked={draft.isPublished}
              onChange={(v) => set("isPublished", v)}
              disabled={readOnly}
              title={t("knowledge.editor.published")}
              hint={t("knowledge.editor.publishedHint")}
            />
            <SwitchRow
              checked={draft.alwaysInclude}
              onChange={(v) => set("alwaysInclude", v)}
              disabled={readOnly}
              title={t("knowledge.editor.core")}
              hint={t("knowledge.editor.coreHint")}
            />
            {coreTooLong && (
              <p className="flex items-start gap-2 py-2.5 text-xs text-queued-fg">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                {t("knowledge.editor.coreTooLong")}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Save bar — only when there is something to save */}
      {!readOnly && dirty && (
        <div className="flex items-center gap-2 border-t bg-card px-4 py-2">
          <span className="size-2 rounded-full bg-queued" aria-hidden />
          <span className="text-xs font-medium">{t("knowledge.editor.unsaved")}</span>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">· {t("knowledge.editor.saveShortcut")}</span>
          <div className="ms-auto flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => (isNew ? onDiscardNew() : setDraft(initial))}
              disabled={busy}
            >
              {t("knowledge.editor.discard")}
            </Button>
            <Button size="sm" onClick={() => void save()} disabled={busy || !valid}>
              {busy ? t("common.state.saving") : isNew ? t("knowledge.editor.create") : t("common.actions.saveChanges")}
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("knowledge.editor.confirmDeleteTitle", { title: article?.title ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("knowledge.editor.confirmDeleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.actions.cancel")}</AlertDialogCancel>
            <Button className="bg-danger text-white hover:bg-danger/90" onClick={() => void remove()}>
              {t("common.actions.delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
