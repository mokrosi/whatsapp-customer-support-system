"use client";

import { useState } from "react";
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
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import type { KbCategoryDTO } from "@/types/api";
import { useCategoryLabel } from "./use-knowledge";

/** Delete a category; when it still has articles they must be moved first. */
export function DeleteCategoryDialog({
  category,
  categories,
  onOpenChange,
  onDeleted,
}: {
  category: KbCategoryDTO | null;
  categories: KbCategoryDTO[];
  onOpenChange: (o: boolean) => void;
  onDeleted: () => void;
}) {
  const { t } = useI18n();
  const label = useCategoryLabel();
  const [moveTo, setMoveTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hasArticles = (category?.articleCount ?? 0) > 0;
  const targets = categories.filter((c) => c.id !== category?.id);

  async function remove() {
    if (!category) return;
    setBusy(true);
    try {
      await api.del(`/api/knowledge/categories/${category.id}${hasArticles ? `?moveTo=${moveTo}` : ""}`);
      toast.success(t("knowledge.deleteCategory.done"));
      onOpenChange(false);
      onDeleted();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog open={Boolean(category)} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("knowledge.deleteCategory.title", { name: label(category) })}</AlertDialogTitle>
          <AlertDialogDescription>
            {hasArticles
              ? t("knowledge.deleteCategory.moveBody", { n: category?.articleCount ?? 0 })
              : t("knowledge.deleteCategory.emptyBody")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {hasArticles && (
          <div className="space-y-1.5">
            <Label>{t("knowledge.deleteCategory.moveTo")}</Label>
            <SimpleSelect
              value={moveTo}
              onChange={setMoveTo}
              options={targets.map((c) => ({ value: String(c.id), label: label(c) }))}
              placeholder={t("knowledge.deleteCategory.choose")}
              className="w-full"
              size="default"
            />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.actions.cancel")}</AlertDialogCancel>
          <Button
            className="bg-danger text-white hover:bg-danger/90"
            disabled={busy || (hasArticles && !moveTo)}
            onClick={remove}
          >
            {t("knowledge.deleteCategory.confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
