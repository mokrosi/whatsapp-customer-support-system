"use client";

import { FolderOpen, Layers, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { KbCategoryDTO } from "@/types/api";
import { useCategoryLabel } from "./use-knowledge";

export type CategoryFilter = "all" | number;

/** Start pane: "All articles" + one row per category with its article count. */
export function CategorySidebar({
  categories,
  total,
  selected,
  onSelect,
  canEdit,
  onNew,
  onEdit,
  onDelete,
}: {
  categories: KbCategoryDTO[] | undefined;
  total: number;
  selected: CategoryFilter;
  onSelect: (c: CategoryFilter) => void;
  canEdit: boolean;
  onNew: () => void;
  onEdit: (c: KbCategoryDTO) => void;
  onDelete: (c: KbCategoryDTO) => void;
}) {
  const { t } = useI18n();
  const label = useCategoryLabel();

  const row = (key: CategoryFilter, name: string, count: number, icon: typeof Layers, c?: KbCategoryDTO) => {
    const Icon = icon;
    const active = selected === key;
    return (
      <li key={String(key)} className="group relative">
        <button
          onClick={() => onSelect(key)}
          title={c?.description || undefined}
          className={cn(
            "flex w-full items-center gap-2 rounded-md py-1.5 pe-8 ps-2 text-start text-[13px] transition-colors",
            active ? "bg-accent font-medium text-accent-foreground" : "hover:bg-muted",
          )}
        >
          <Icon className={cn("size-4 shrink-0", active ? "text-primary" : "text-muted-foreground")} />
          <span dir="auto" className="flex-1 truncate">
            {name}
          </span>
          <span className="tabular text-[11px] text-muted-foreground">{count}</span>
        </button>
        {canEdit && c && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("knowledge.categories.rename")}
                  className="absolute end-1 top-1/2 -translate-y-1/2 opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 data-popup-open:opacity-100"
                >
                  <MoreHorizontal />
                </Button>
              }
            />
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={() => onEdit(c)}>
                <Pencil /> {t("knowledge.categories.rename")}
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={() => onDelete(c)}>
                <Trash2 /> {t("knowledge.categories.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </li>
    );
  };

  return (
    <aside className="flex min-h-0 flex-col border-e bg-card">
      <div className="flex h-10 items-center justify-between border-b px-3">
        <h2 className="text-xs font-semibold text-muted-foreground">{t("knowledge.categories.title")}</h2>
        {canEdit && (
          <Button variant="ghost" size="icon-xs" aria-label={t("knowledge.categories.new")} title={t("knowledge.categories.new")} onClick={onNew}>
            <Plus />
          </Button>
        )}
      </div>
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2 scrollbar-thin">
        {row("all", t("knowledge.categories.all"), total, Layers)}
        {categories && categories.length > 0 && <li aria-hidden className="my-1.5 h-px bg-border" />}
        {categories?.map((c) => row(c.id, label(c), c.articleCount, FolderOpen, c))}
      </ul>
      {categories && categories.length === 0 && (
        <EmptyState
          icon={FolderOpen}
          title={t("knowledge.categories.empty")}
          hint={t("knowledge.categories.emptyHint")}
          action={
            canEdit && (
              <Button size="sm" variant="outline" className="mt-2 gap-1.5" onClick={onNew}>
                <Plus className="size-3.5" /> {t("knowledge.categories.new")}
              </Button>
            )
          }
        />
      )}
    </aside>
  );
}
