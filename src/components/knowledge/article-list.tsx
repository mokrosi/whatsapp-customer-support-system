"use client";

import { FileText, Plus, Search, Star } from "lucide-react";
import { EmptyState } from "@/components/shared/page-header";
import { StatusDot } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNow } from "@/hooks/use-now";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import type { KbArticleDTO } from "@/types/api";

export type ArticleFilter = "all" | "published" | "drafts" | "core";

const FILTERS: { key: ArticleFilter; label: MessageKey }[] = [
  { key: "all", label: "knowledge.list.filterAll" },
  { key: "published", label: "knowledge.list.filterPublished" },
  { key: "drafts", label: "knowledge.list.filterDrafts" },
  { key: "core", label: "knowledge.list.filterCore" },
];

/** First non-empty line of the content, for the row preview. */
const firstLine = (s: string) => s.split("\n").map((l) => l.trim()).find(Boolean) ?? "";

/** Middle pane: search, status filter and the article rows. */
export function ArticleList({
  articles,
  totalInScope,
  selectedId,
  onSelect,
  query,
  onQuery,
  filter,
  onFilter,
  canEdit,
  onNew,
}: {
  articles: KbArticleDTO[];
  totalInScope: number;
  selectedId: number | "new" | null;
  onSelect: (id: number) => void;
  query: string;
  onQuery: (q: string) => void;
  filter: ArticleFilter;
  onFilter: (f: ArticleFilter) => void;
  canEdit: boolean;
  onNew: () => void;
}) {
  const { t, fmt } = useI18n();
  const now = useNow(60_000);
  const filtering = query.trim() !== "" || filter !== "all";

  return (
    <section className="flex min-h-0 flex-col border-e bg-card">
      <div className="space-y-2 border-b p-2">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder={t("knowledge.list.search")}
              className="h-8 ps-8 text-xs"
              dir="auto"
            />
          </div>
          {canEdit && (
            <Button size="icon-sm" aria-label={t("knowledge.newArticle")} title={t("knowledge.newArticle")} onClick={onNew}>
              <Plus />
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-md bg-muted p-0.5" role="radiogroup" aria-label={t("knowledge.list.filterAll")}>
            {FILTERS.map((f) => (
              <button
                key={f.key}
                role="radio"
                aria-checked={filter === f.key}
                onClick={() => onFilter(f.key)}
                className={cn(
                  "rounded-[5px] px-2 py-0.5 text-[11px] font-medium transition-colors",
                  filter === f.key ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(f.label)}
              </button>
            ))}
          </div>
          <span className="tabular text-[11px] text-muted-foreground">{t("knowledge.list.count", { n: articles.length })}</span>
        </div>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto p-1.5 scrollbar-thin">
        {articles.map((a) => {
          const active = selectedId === a.id;
          return (
            <li key={a.id}>
              <button
                onClick={() => onSelect(a.id)}
                className={cn(
                  "relative flex w-full flex-col gap-0.5 rounded-md px-2.5 py-2 text-start transition-colors",
                  active ? "bg-accent" : "hover:bg-muted",
                )}
              >
                {active && <span className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-primary" />}
                <span className="flex items-center gap-1.5">
                  <span dir="auto" className={cn("flex-1 truncate text-[13px] font-medium", !a.isPublished && "text-muted-foreground")}>
                    {a.title}
                  </span>
                  {a.alwaysInclude && (
                    <span title={t("knowledge.list.core")} className="shrink-0">
                      <Star aria-label={t("knowledge.list.core")} className="size-3.5 fill-queued text-queued" />
                    </span>
                  )}
                </span>
                <span dir="auto" className="line-clamp-1 text-xs text-muted-foreground">
                  {firstLine(a.content)}
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <StatusDot className={a.isPublished ? "bg-open" : "bg-closed"} />
                  {a.isPublished ? t("knowledge.list.published") : t("knowledge.list.draft")}
                  <span aria-hidden>·</span>
                  <span title={fmt.dateTime(a.updatedAt)}>{fmt.ago(a.updatedAt, now)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {articles.length === 0 &&
        (filtering && totalInScope > 0 ? (
          <EmptyState icon={Search} title={t("knowledge.list.noResults")} hint={t("knowledge.list.noResultsHint")} className="flex-1" />
        ) : (
          <EmptyState
            icon={FileText}
            title={t("knowledge.list.empty")}
            hint={canEdit ? t("knowledge.list.emptyHint") : undefined}
            className="flex-1"
            action={
              canEdit && (
                <Button size="sm" variant="outline" className="mt-2 gap-1.5" onClick={onNew}>
                  <Plus className="size-3.5" /> {t("knowledge.newArticle")}
                </Button>
              )
            }
          />
        ))}
    </section>
  );
}
