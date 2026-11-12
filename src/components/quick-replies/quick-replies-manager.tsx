"use client";

import { Plus, Search, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import type { QuickReplyDTO } from "@/types/api";
import { QuickReplyCard } from "./quick-reply-card";
import { QuickReplyDialog } from "./quick-reply-dialog";

/** Quick replies: bilingual saved answers for the "/" menu in the chat box. */
export function QuickRepliesManager() {
  const { isManager } = useSession();
  const { t } = useI18n();
  const { data, mutate } = useSWR<QuickReplyDTO[]>("/api/quick-replies", fetcher);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<{ open: boolean; editing: QuickReplyDTO | null }>({ open: false, editing: null });
  const [deleting, setDeleting] = useState<QuickReplyDTO | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (r) =>
        !q ||
        r.shortcut.includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q) ||
        (r.bodyAr ?? "").includes(query.trim()),
    );
  }, [data, query]);

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await api.del(`/api/quick-replies/${deleting.id}`);
      toast.success(t("quickReplies.deletedToast", { shortcut: deleting.shortcut }));
      void mutate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="min-h-full bg-background">
      <PageHeader
        title={t("quickReplies.title")}
        description={isManager ? t("quickReplies.description") : t("quickReplies.readOnly")}
        actions={
          isManager && (
            <Button size="sm" className="gap-1.5" onClick={() => setDialog({ open: true, editing: null })}>
              <Plus className="size-4" />
              {t("quickReplies.newReply")}
            </Button>
          )
        }
      />

      <div className="space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-muted-foreground">{t("quickReplies.count", { n: data?.length ?? 0 })}</span>
          <div className="relative ms-auto w-full max-w-xs">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("quickReplies.searchPlaceholder")}
              className="h-8 bg-card ps-8"
            />
          </div>
        </div>

        {data && rows.length === 0 ? (
          <div className="rounded-lg border border-dashed bg-card">
            <EmptyState
              icon={query ? Search : Zap}
              title={query ? t("quickReplies.noMatch") : t("quickReplies.empty")}
              hint={query ? undefined : t("quickReplies.emptyHint")}
            />
          </div>
        ) : (
          <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
            {rows.map((r) => (
              <QuickReplyCard
                key={r.id}
                reply={r}
                canEdit={isManager}
                onEdit={() => setDialog({ open: true, editing: r })}
                onDelete={() => setDeleting(r)}
              />
            ))}
          </div>
        )}
      </div>

      <QuickReplyDialog
        key={`${dialog.editing?.id ?? "new"}-${dialog.open}`}
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        editing={dialog.editing}
        onSaved={() => void mutate()}
      />
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("quickReplies.deleteTitle", { shortcut: deleting?.shortcut ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("quickReplies.deleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.actions.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-danger text-white hover:bg-danger/90">
              {t("common.actions.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
