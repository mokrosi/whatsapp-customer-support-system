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
    <article className="group flex flex-col rounded-lg border bg-card p-3 transition-colors hover:border-foreground/20">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-semibold">{reply.title}</h3>
          <span dir="ltr" className={cn("font-mono text-xs font-medium", template ? "text-hold-fg" : "text-primary")}>
            /{reply.shortcut}
          </span>
        </div>
        {canEdit && (
          <div className="-me-1 -mt-1 flex shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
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
      <p dir="auto" className="mt-1.5 line-clamp-3 flex-1 whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground">
        {reply.body}
      </p>
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{template ? t("quickReplies.kind.template") : t("quickReplies.usage", { shortcut: reply.shortcut })}</span>
        <span>{fmt.dateTime(reply.updatedAt)}</span>
      </div>
    </article>
  );
}
