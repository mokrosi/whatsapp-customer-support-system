"use client";

import { BookOpen, FileSearch, Plus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import type { KbCategoryDTO } from "@/types/api";
import { AiProbeSheet } from "./ai-probe-sheet";
import { ArticleEditor } from "./article-editor";
import { ArticleList, type ArticleFilter } from "./article-list";
import { CategoryDialog } from "./category-dialog";
import { CategorySidebar, type CategoryFilter } from "./category-sidebar";
import { DeleteCategoryDialog } from "./delete-category-dialog";
import { useKnowledge } from "./use-knowledge";

/**
 * Knowledge base: categories (start) · articles (middle) · editor (end).
 * Published articles are what the AI searches; "core" ones go into every prompt.
 */
export function KnowledgeBaseManager() {
  const { isManager } = useSession();
  const { t } = useI18n();
  const { articles, categories, loading, refresh } = useKnowledge();

  const [category, setCategory] = useState<CategoryFilter>("all");
  const [filter, setFilter] = useState<ArticleFilter>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number | "new" | null>(null);
  const [probeOpen, setProbeOpen] = useState(false);
  const [categoryDialog, setCategoryDialog] = useState<{ open: boolean; editing: KbCategoryDTO | null }>({
    open: false,
    editing: null,
  });
  const [deleting, setDeleting] = useState<KbCategoryDTO | null>(null);
  // Resolves the editor's "New category…" request once the dialog saves or closes.
  const pendingCategory = useRef<((id: number | null) => void) | null>(null);

  const inScope = useMemo(
    () => (articles ?? []).filter((a) => category === "all" || a.categoryId === category),
    [articles, category],
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inScope
      .filter((a) =>
        filter === "published" ? a.isPublished : filter === "drafts" ? !a.isPublished : filter === "core" ? a.alwaysInclude : true,
      )
      .filter((a) => !q || a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q))
      .sort((a, b) => Number(b.alwaysInclude) - Number(a.alwaysInclude) || a.title.localeCompare(b.title));
  }, [inScope, filter, query]);

  const current = typeof selected === "number" ? ((articles ?? []).find((a) => a.id === selected) ?? null) : null;
  const defaultCategoryId = category === "all" ? (categories?.[0]?.id ?? null) : category;

  function openCategoryDialog(editing: KbCategoryDTO | null) {
    setCategoryDialog({ open: true, editing });
  }

  function requestCategory() {
    return new Promise<number | null>((resolve) => {
      pendingCategory.current = resolve;
      openCategoryDialog(null);
    });
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title={t("knowledge.title")}
        description={isManager ? t("knowledge.description") : t("knowledge.readOnly")}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setProbeOpen(true)}>
              <FileSearch className="size-3.5" /> {t("knowledge.testAi")}
            </Button>
            {isManager && (
              <Button size="sm" className="gap-1.5" onClick={() => setSelected("new")} disabled={!categories?.length}>
                <Plus className="size-3.5" /> {t("knowledge.newArticle")}
              </Button>
            )}
          </>
        }
      />

      {loading ? (
        <div className="grid flex-1 grid-cols-[220px_300px_1fr] gap-px">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2 p-3">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-6 w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[200px_280px_minmax(0,1fr)] xl:grid-cols-[230px_320px_minmax(0,1fr)]">
          <CategorySidebar
            categories={categories}
            total={articles?.length ?? 0}
            selected={category}
            onSelect={(c) => {
              setCategory(c);
              if (selected === "new") setSelected(null);
            }}
            canEdit={isManager}
            onNew={() => openCategoryDialog(null)}
            onEdit={(c) => openCategoryDialog(c)}
            onDelete={setDeleting}
          />
          <ArticleList
            articles={visible}
            totalInScope={inScope.length}
            selectedId={selected}
            onSelect={setSelected}
            query={query}
            onQuery={setQuery}
            filter={filter}
            onFilter={setFilter}
            canEdit={isManager && Boolean(categories?.length)}
            onNew={() => setSelected("new")}
          />
          <section className="min-h-0">
            {selected === "new" || current ? (
              <ArticleEditor
                key={current ? `a-${current.id}-${current.updatedAt}` : `new-${defaultCategoryId}`}
                article={current}
                defaultCategoryId={defaultCategoryId}
                categories={categories ?? []}
                readOnly={!isManager}
                onSaved={async (a) => {
                  await refresh();
                  setSelected(a.id);
                }}
                onDeleted={async () => {
                  setSelected(null);
                  await refresh();
                }}
                onDiscardNew={() => setSelected(null)}
                onRequestCategory={requestCategory}
              />
            ) : (
              <div className="flex h-full items-center justify-center bg-background">
                <EmptyState icon={BookOpen} title={t("knowledge.editor.selectTitle")} hint={t("knowledge.editor.selectHint")} />
              </div>
            )}
          </section>
        </div>
      )}

      <CategoryDialog
        key={`${categoryDialog.editing?.id ?? "new"}-${categoryDialog.open}`}
        open={categoryDialog.open}
        editing={categoryDialog.editing}
        onOpenChange={(open) => {
          setCategoryDialog((d) => ({ ...d, open }));
          if (!open && pendingCategory.current) {
            // Closed without saving → the editor keeps its current category.
            const resolve = pendingCategory.current;
            pendingCategory.current = null;
            queueMicrotask(() => resolve(null));
          }
        }}
        onSaved={async (row) => {
          await refresh();
          if (pendingCategory.current) {
            pendingCategory.current(row.id);
            pendingCategory.current = null;
          } else if (!categoryDialog.editing) {
            setCategory(row.id);
          }
        }}
      />
      <DeleteCategoryDialog
        key={deleting?.id ?? "none"}
        category={deleting}
        categories={categories ?? []}
        onOpenChange={(o) => !o && setDeleting(null)}
        onDeleted={async () => {
          if (deleting && category === deleting.id) setCategory("all");
          await refresh();
        }}
      />
      <AiProbeSheet
        open={probeOpen}
        onOpenChange={setProbeOpen}
        onOpenArticle={(id) => {
          setCategory("all");
          setSelected(id);
        }}
      />
    </div>
  );
}
