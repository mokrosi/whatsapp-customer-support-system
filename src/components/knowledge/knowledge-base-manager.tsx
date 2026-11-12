"use client";

import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { FieldLabel } from "@/components/shared/field-label";
import { useSession } from "@/hooks/use-session";
import { fetcher } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { KbArticleDTO } from "@/types/api";
import { ArticleEditor, NEW_ARTICLE, type ArticleDraft } from "./article-editor";

/** Company knowledge the AI answers from: list + editor + retrieval tester. */
export function KnowledgeBaseManager() {
  const { isManager } = useSession();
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
    const list = (data ?? []).filter(
      (a) => !q || a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q),
    );
    return categories
      .map((c) => ({ category: c, items: list.filter((a) => a.category === c) }))
      .filter((g) => g.items.length);
  }, [data, categories, filter]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Knowledge Base"
        description="Company facts the AI assistant answers from. Keep articles short and factual; the AI will not invent anything that is not here."
        actions={
          isManager && (
            <Button size="sm" className="gap-1.5" onClick={() => setSelected({ ...NEW_ARTICLE })}>
              <Plus className="size-3.5" /> New article
            </Button>
          )
        }
      />
      <div className="grid min-h-0 flex-1 grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_300px]">
        <aside className="flex min-h-0 flex-col border-r">
          <div className="border-b p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter articles" className="h-7 pl-7 text-xs" />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
            {grouped.map((g) => (
              <div key={g.category}>
                <FieldLabel className="sticky top-0 border-b bg-muted px-3 py-1">{g.category}</FieldLabel>
                <ul className="divide-y">
                  {g.items.map((a) => (
                    <li key={a.id}>
                      <button
                        onClick={() => setSelected(a)}
                        className={cn(
                          "flex w-full items-center gap-2 px-3 py-2 text-left text-[13px]",
                          selected?.id === a.id ? "bg-accent font-medium" : "hover:bg-muted/60",
                        )}
                      >
                        <span className={cn("flex-1 truncate", !a.isPublished && "text-muted-foreground line-through")}>
                          {a.title}
                        </span>
                        {a.alwaysInclude && (
                          <span className="rounded-[2px] border border-foreground px-1 text-[9px] font-semibold uppercase" title="Always in AI context">
                            core
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {data && grouped.length === 0 && <EmptyState title="No articles" />}
          </div>
        </aside>

        <section className="min-h-0">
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
              <EmptyState title="Select an article" hint="Articles marked CORE are sent with every AI conversation; the rest are searched on demand." />
            </div>
          )}
        </section>

        <aside className="hidden min-h-0 flex-col border-l xl:flex">
          <div className="border-b p-3">
            <FieldLabel className="mb-1.5">Test retrieval</FieldLabel>
            <Input
              value={probe}
              onChange={(e) => setProbe(e.target.value)}
              placeholder="e.g. do you deliver to Sohar?"
              className="h-8 text-xs"
              dir="auto"
            />
            <p className="mt-1.5 text-[11px] text-muted-foreground">Shows which articles the AI would pull for a customer question.</p>
          </div>
          <ol className="min-h-0 flex-1 divide-y overflow-y-auto scrollbar-thin">
            {hits?.map((h, i) => (
              <li key={h.id} className="p-3">
                <div className="flex items-baseline gap-2 text-xs">
                  <span className="font-mono text-muted-foreground">{i + 1}.</span>
                  <span className="font-semibold">{h.title}</span>
                </div>
                <p className="mt-1 line-clamp-4 text-[11px] text-muted-foreground">{h.content}</p>
              </li>
            ))}
            {hits && hits.length === 0 && <EmptyState title="No match" hint="The AI would say it doesn't know and offer a human." />}
          </ol>
        </aside>
      </div>
    </div>
  );
}
