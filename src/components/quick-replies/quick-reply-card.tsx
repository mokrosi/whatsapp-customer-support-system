"use client";

import { Pencil, Trash2 } from "lucide-react";
import { WhatsAppText } from "@/components/shared/whatsapp-text";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/provider";
import type { QuickReplyDTO } from "@/types/api";

/** Placeholders shown as readable chips inside the card text. */
function WithTokens({ text }: { text: string }) {
  const { t } = useI18n();
  const parts = text.split(/(\{\{\w+\}\})/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\{\{(\w+)\}\}$/);
        if (!m) return <WhatsAppText key={i} text={p} />;
        const key = m[1] as "customer" | "agent" | "company" | "ticket";
        const label = ["customer", "agent", "company", "ticket"].includes(key) ? t(`quickReplies.dialog.placeholderNames.${key}`) : key;
        return (
          <span key={i} className="mx-0.5 rounded bg-primary/10 px-1 text-[12px] font-medium text-primary">
            {label}
          </span>
        );
      })}
    </>
  );
}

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
  return (
    <article className="group flex flex-col rounded-lg border bg-card p-3 transition-colors hover:border-foreground/20">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-semibold">{reply.title}</h3>
          <span dir="ltr" className="font-mono text-xs font-medium text-primary">
            /{reply.shortcut}
          </span>
        </div>
        {canEdit && (
          <div className="-me-1 -mt-1 flex shrink-0 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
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

      <div className="mt-2 grid flex-1 gap-2 text-[13px] leading-relaxed text-muted-foreground">
        <div>
          <div className="mb-0.5 text-[10px] font-medium uppercase text-muted-foreground/70">{t("quickReplies.english")}</div>
          <p dir="ltr" className="line-clamp-3 whitespace-pre-wrap">
            <WithTokens text={reply.body} />
          </p>
        </div>
        <div className="border-t pt-2">
          <div className="mb-0.5 text-[10px] font-medium text-muted-foreground/70">{t("quickReplies.arabic")}</div>
          {reply.bodyAr ? (
            <p dir="rtl" className="line-clamp-3 whitespace-pre-wrap">
              <WithTokens text={reply.bodyAr} />
            </p>
          ) : (
            <p className="text-xs italic">{t("quickReplies.noArabic")}</p>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{t("quickReplies.usage", { shortcut: reply.shortcut })}</span>
        <span>{fmt.dateTime(reply.updatedAt)}</span>
      </div>
    </article>
  );
}
