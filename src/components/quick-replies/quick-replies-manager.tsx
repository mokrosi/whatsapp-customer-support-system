"use client";

import { Clock4, Plus, Search, Zap } from "lucide-react";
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
import { cn } from "@/lib/utils";
import type { QuickReplyDTO } from "@/types/api";
import { QuickReplyCard } from "./quick-reply-card";
import { QuickReplyDialog } from "./quick-reply-dialog";

type Kind = QuickReplyDTO["kind"];

/** Page 4 — saved answers for the "/" menu and 24h re-engagement templates. */
export function QuickRepliesManager() {
  const { isManager } = useSession();
  const { t } = useI18n();
  const { data, mutate } = useSWR<QuickReplyDTO[]>("/api/quick-replies", fetcher);
  const [kind, setKind] = useState<Kind>("quick_reply");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<{ open: boolean; editing: QuickReplyDTO | null }>({ open: false, editing: null });
  const [deleting, setDeleting] = useState<QuickReplyDTO | null>(null);

  const counts = {
    quick_reply: data?.filter((r) => r.kind === "quick_reply").length ?? 0,
    template: data?.filter((r) => r.kind === "template").length ?? 0,
  };
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? [])
      .filter((r) => r.kind === kind)
      .filter((r) => !q || r.shortcut.includes(q) || r.title.toLowerCase().includes(q) || r.body.toLowerCase().includes(q));
  }, [data, kind, query]);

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

  const tabs = [
    { k: "quick_reply" as const, label: t("quickReplies.tabs.quick"), icon: Zap },
    { k: "template" as const, label: t("quickReplies.tabs.templates"), icon: Clock4 },
  ];

  return (
    <div className="min-h-full bg-background">
      <PageHeader
        icon={Zap}
        title={t("quickReplies.title")}
        description={isManager ? t("quickReplies.description") : t("quickReplies.readOnly")}
        actions={
          isManager && (
            <Button className="gap-1.5" onClick={() => setDialog({ open: true, editing: null })}>
              <Plus className="size-4" />
              {kind === "template" ? t("quickReplies.newTemplate") : t("quickReplies.newReply")}
            </Button>
          )
        }
      />

      <div className="space-y-4 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border bg-card p-1" role="tablist">
            {tabs.map(({ k, label, icon: Icon }) => (
              <button
                key={k}
                role="tab"
                aria-selected={kind === k}
                onClick={() => setKind(k)}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                  kind === k ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {label}
                <span
                  className={cn(
                    "tabular rounded-full px-1.5 text-[11px]",
                    kind === k ? "bg-primary-foreground/20" : "bg-muted",
                  )}
                >
                  {counts[k]}
                </span>
              </button>
            ))}
          </div>
          <div className="relative ms-auto w-full max-w-xs">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("quickReplies.searchPlaceholder")}
              className="h-9 bg-card ps-8"
            />
          </div>
        </div>

        {data && rows.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card">
            <EmptyState icon={kind === "template" ? Clock4 : Zap} title={t("quickReplies.empty")} hint={t("quickReplies.emptyHint")} />
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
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
        key={`${dialog.editing?.id ?? "new"}-${kind}-${dialog.open}`}
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        editing={dialog.editing}
        defaultKind={kind}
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
