"use client";

import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { QuickReplyDTO } from "@/types/api";

export function QuickReplyCard({
  reply,
  canEdit,
  onEdit,
  onDelete,
}: {
  reply: QuickReplyDTO;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t, fmt } = useI18n();
  const template = reply.kind === "template";
  return (
    <article className="group flex flex-col rounded-xl border bg-card p-4 shadow-xs transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span
            dir="ltr"
            className={cn(
              "inline-flex rounded-md px-1.5 py-0.5 font-mono text-xs font-semibold",
              template ? "bg-hold/12 text-hold-fg" : "bg-primary/12 text-primary",
            )}
          >
            /{reply.shortcut}
          </span>
          <h3 className="mt-2 truncate text-sm font-semibold">{reply.title}</h3>
        </div>
        {canEdit && (
          <div className="flex shrink-0 gap-0.5 opacity-60 transition-opacity group-hover:opacity-100">
            <Button variant="ghost" size="icon-sm" aria-label={t("common.actions.edit")} onClick={onEdit}>
              <Pencil />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("common.actions.delete")}
              onClick={onDelete}
              className="hover:bg-danger/10 hover:text-danger-fg"
            >
              <Trash2 />
            </Button>
          </div>
        )}
      </div>
      <p dir="auto" className="mt-2 line-clamp-4 flex-1 whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground">
        {reply.body}
      </p>
      <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-[11px] text-muted-foreground">
        <span>{template ? t("quickReplies.kind.template") : t("quickReplies.usage", { shortcut: reply.shortcut })}</span>
        <span>{fmt.dateTime(reply.updatedAt)}</span>
      </div>
    </article>
  );
}
