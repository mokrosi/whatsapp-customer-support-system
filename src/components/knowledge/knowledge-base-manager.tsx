"use client";

import { BookOpen, FileSearch, FileText, Plus, Search, Star } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { KbArticleDTO } from "@/types/api";
import { ArticleEditor, NEW_ARTICLE, type ArticleDraft } from "./article-editor";

// Stable colour per category for the small dot in the list.
const CATEGORY_DOTS = ["bg-primary", "bg-ai", "bg-open", "bg-hold", "bg-queued", "bg-danger"];

/** Company knowledge the AI answers from: list + editor + retrieval tester. */
export function KnowledgeBaseManager() {
  const { isManager } = useSession();
  const { t } = useI18n();
  const { data, mutate } = useSWR<KbArticleDTO[]>("/api/knowledge", fetcher);
  const [selected, setSelected] = useState<ArticleDraft | null>(null);
  const [filter, setFilter] = useState("");
  const [probe, setProbe] = useState("");
  const { data: hits } = useSWR<KbArticleDTO[]>(
    probe.trim().length > 1 ? `/api/knowledge?q=${encodeURIComponent(probe.trim())}` : null,
    fetcher,
  );

  const categories = useMemo(() => [...new Set((data ?? []).map((a) => a.category))].sort(), [data]);
  const grouped = useMemo(() => {
    const q = filter.toLowerCase();
    const list = (data ?? []).filter((a) => !q || a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q));
    return categories.map((c) => ({ category: c, items: list.filter((a) => a.category === c) })).filter((g) => g.items.length);
  }, [data, categories, filter]);
  const coreCount = data?.filter((a) => a.alwaysInclude).length ?? 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        icon={BookOpen}
        title={t("knowledge.title")}
        description={t("knowledge.description")}
        actions={
          isManager && (
            <Button className="gap-1.5" onClick={() => setSelected({ ...NEW_ARTICLE })}>
              <Plus className="size-4" /> {t("knowledge.newArticle")}
            </Button>
          )
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[290px_minmax(0,1fr)] xl:grid-cols-[290px_minmax(0,1fr)_320px]">
        <aside className="flex min-h-0 flex-col border-e bg-card">
          <div className="space-y-2 border-b p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("knowledge.filter")} className="h-8 rounded-full ps-8 text-xs" />
            </div>
            {data && (
              <p className="px-1 text-[11px] text-muted-foreground">{t("knowledge.stats", { total: data.length, core: coreCount })}</p>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2 scrollbar-thin">
            {grouped.map((g) => {
              const dot = CATEGORY_DOTS[categories.indexOf(g.category) % CATEGORY_DOTS.length];
              return (
                <div key={g.category} className="mb-2">
                  <div className="flex items-center gap-2 px-2 py-1.5 text-[11px] font-semibold text-muted-foreground">
                    <span className={cn("size-2 rounded-full", dot)} />
                    {g.category}
                    <span className="ms-auto font-normal">{g.items.length}</span>
                  </div>
                  <ul className="space-y-0.5">
                    {g.items.map((a) => (
                      <li key={a.id}>
                        <button
                          onClick={() => setSelected(a)}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-start text-[13px] transition-colors",
                            selected?.id === a.id ? "bg-accent font-medium text-accent-foreground" : "hover:bg-muted",
                          )}
                        >
                          <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                          <span dir="auto" className={cn("flex-1 truncate text-start", !a.isPublished && "text-muted-foreground line-through")}>{a.title}</span>
                          {!a.isPublished && (
                            <span className="rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground">{t("knowledge.draft")}</span>
                          )}
                          {a.alwaysInclude && <Star aria-label={t("knowledge.core")} className="size-3.5 shrink-0 fill-queued text-queued" />}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {data && grouped.length === 0 && <EmptyState icon={FileText} title={t("knowledge.emptyList")} />}
          </div>
        </aside>

        <section className="min-h-0 bg-background">
          {selected ? (
            <ArticleEditor
              key={selected.id ?? "new"}
              article={selected}
              categories={categories}
              readOnly={!isManager}
              onSaved={(a) => {
                setSelected(a);
                void mutate();
              }}
              onDeleted={() => {
                setSelected(null);
                void mutate();
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <EmptyState icon={BookOpen} title={t("knowledge.selectTitle")} hint={t("knowledge.selectHint")} />
            </div>
          )}
        </section>

        <aside className="hidden min-h-0 flex-col border-s bg-card xl:flex">
          <div className="border-b p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-md bg-ai/12 text-ai-fg">
                <FileSearch className="size-4" />
              </span>
              <h2 className="text-sm font-semibold">{t("knowledge.probe.title")}</h2>
            </div>
            <Input
              value={probe}
              onChange={(e) => setProbe(e.target.value)}
              placeholder={t("knowledge.probe.placeholder")}
              className="h-9"
              dir="auto"
            />
            <p className="mt-2 text-[11px] text-muted-foreground">{t("knowledge.probe.hint")}</p>
          </div>
          <ol className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 scrollbar-thin">
            {hits?.map((h, i) => (
              <li key={h.id}>
                <button
                  onClick={() => setSelected(h)}
                  className="w-full rounded-lg border bg-background p-3 text-start transition-colors hover:border-ai/40"
                >
                  <div className="flex items-center gap-2 text-[13px]">
                    <span className="flex size-5 items-center justify-center rounded-full bg-ai/12 text-[10px] font-semibold text-ai-fg">{i + 1}</span>
                    <span dir="auto" className="truncate font-medium">{h.title}</span>
                  </div>
                  <p dir="auto" className="mt-1.5 line-clamp-3 text-xs text-muted-foreground">
                    {h.content}
                  </p>
                </button>
              </li>
            ))}
            {hits && hits.length === 0 && <EmptyState icon={Search} title={t("knowledge.probe.noMatch")} hint={t("knowledge.probe.noMatchHint")} />}
          </ol>
        </aside>
      </div>
    </div>
  );
}
