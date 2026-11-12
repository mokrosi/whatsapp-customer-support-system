"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { EmptyState } from "@/components/shared/page-header";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import type { KbArticleDTO } from "@/types/api";

/** Side panel: type a customer question and see which articles the AI would use. */
export function AiProbeSheet({
  open,
  onOpenChange,
  onOpenArticle,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onOpenArticle: (id: number) => void;
}) {
  const { t, dir } = useI18n();
  const [probe, setProbe] = useState("");
  const q = probe.trim();
  const { data: hits } = useSWR<KbArticleDTO[]>(q.length > 1 ? `/api/knowledge?q=${encodeURIComponent(q)}` : null, fetcher);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={dir === "rtl" ? "left" : "right"} className="gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b p-4">
          <SheetTitle>{t("knowledge.probe.title")}</SheetTitle>
          <SheetDescription>{t("knowledge.probe.hint")}</SheetDescription>
          <div className="relative pt-2">
            <Search className="pointer-events-none absolute start-2.5 top-[calc(50%+4px)] size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={probe}
              autoFocus
              onChange={(e) => setProbe(e.target.value)}
              placeholder={t("knowledge.probe.placeholder")}
              className="h-9 ps-8"
              dir="auto"
            />
          </div>
        </SheetHeader>
        <ol className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3 scrollbar-thin">
          {hits?.map((h, i) => (
            <li key={h.id}>
              <button
                onClick={() => {
                  onOpenArticle(h.id);
                  onOpenChange(false);
                }}
                className="w-full rounded-md border bg-background px-3 py-2 text-start transition-colors hover:border-ai/40 hover:bg-ai/5"
              >
                <div className="flex items-center gap-2 text-[13px]">
                  <span className="tabular text-xs font-semibold text-ai-fg">{i + 1}.</span>
                  <span dir="auto" className="flex-1 truncate font-medium">
                    {h.title}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{t("knowledge.probe.open")}</span>
                </div>
                <p dir="auto" className="mt-1 line-clamp-3 text-xs text-muted-foreground">
                  {h.content}
                </p>
              </button>
            </li>
          ))}
        </ol>
        {hits && hits.length === 0 && (
          <EmptyState icon={Search} title={t("knowledge.probe.noMatch")} hint={t("knowledge.probe.noMatchHint")} className="pb-16" />
        )}
      </SheetContent>
    </Sheet>
  );
}
