"use client";

import useSWR from "swr";
import { useI18n } from "@/i18n/provider";
import { fetcher } from "@/lib/api";
import type { KbArticleDTO, KbCategoryDTO } from "@/types/api";

/** Articles + categories for the knowledge base, refreshed together. */
export function useKnowledge() {
  const articles = useSWR<KbArticleDTO[]>("/api/knowledge", fetcher);
  const categories = useSWR<KbCategoryDTO[]>("/api/knowledge/categories", fetcher);
  return {
    articles: articles.data,
    categories: categories.data,
    loading: !articles.data || !categories.data,
    refresh: async () => {
      await Promise.all([articles.mutate(), categories.mutate()]);
    },
  };
}

/** Category display name in the current UI language. */
export function useCategoryLabel() {
  const { locale } = useI18n();
  return (c: Pick<KbCategoryDTO, "name" | "nameAr"> | undefined | null) =>
    !c ? "" : locale === "ar" && c.nameAr ? c.nameAr : c.name;
}

/** Rough token estimate shown in the editor (≈4 chars/token Latin, ≈2.5 Arabic). */
export function estimateTokens(text: string) {
  const arabic = (text.match(/[؀-ۿ]/g) ?? []).length;
  const other = text.length - arabic;
  return Math.ceil(other / 4 + arabic / 2.5);
}
