"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/provider";
import { api, ApiRequestError } from "@/lib/api";
import type { KbCategoryDTO } from "@/types/api";

/** Create or edit a category. The parent remounts it (key) per open. */
export function CategoryDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: KbCategoryDTO | null;
  onSaved: (category: { id: number }) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState(editing?.name ?? "");
  const [nameAr, setNameAr] = useState(editing?.nameAr ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { name: name.trim(), nameAr: nameAr.trim() || null, description: description.trim() };
      const row = editing
        ? await api.patch<{ id: number }>(`/api/knowledge/categories/${editing.id}`, body)
        : await api.post<{ id: number }>("/api/knowledge/categories", body);
      toast.success(editing ? t("knowledge.categoryDialog.saved") : t("knowledge.categoryDialog.created"));
      onOpenChange(false);
      onSaved(row);
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === "category_exists") setError(t("knowledge.categoryDialog.exists"));
      else setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={save} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{editing ? t("knowledge.categoryDialog.editTitle") : t("knowledge.categoryDialog.newTitle")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">{t("knowledge.categoryDialog.name")}</Label>
              <Input
                id="cat-name"
                dir="ltr"
                className="h-9"
                value={name}
                autoFocus
                aria-invalid={Boolean(error)}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-name-ar">{t("knowledge.categoryDialog.nameAr")}</Label>
              <Input id="cat-name-ar" dir="rtl" className="h-9" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cat-desc">{t("knowledge.categoryDialog.description")}</Label>
            <Input
              id="cat-desc"
              dir="auto"
              className="h-9"
              maxLength={200}
              placeholder={t("knowledge.categoryDialog.descriptionPlaceholder")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          {error && <p className="text-xs text-danger-fg">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="submit" disabled={busy || name.trim().length < 2}>
              {editing ? t("common.actions.save") : t("knowledge.categoryDialog.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
