"use client";

import { FileText, Lock, MessageCircle, Send, Zap } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { QuickReplyDTO } from "@/types/api";

type Mode = "whatsapp" | "internal";

/**
 * Composer: WhatsApp reply / internal note toggle, "/" quick-reply menu,
 * and a template-only lock once the 24h window has closed.
 */
export function ReplyBox({
  ticketId,
  canReplyPublic,
  publicBlockedReason,
  windowClosed,
}: {
  ticketId: number;
  canReplyPublic: boolean;
  publicBlockedReason?: string;
  windowClosed: boolean;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>(canReplyPublic ? "whatsapp" : "internal");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { data: replies } = useSWR<QuickReplyDTO[]>("/api/quick-replies", fetcher);

  const effectiveMode: Mode = canReplyPublic ? mode : "internal";
  const internal = effectiveMode === "internal";
  const templateOnly = !internal && windowClosed;

  // "/" menu: active while the current word starts with a slash.
  const slashQuery = useMemo(() => {
    const m = text.match(/(?:^|\s)\/([\w-]*)$/);
    return m ? m[1].toLowerCase() : null;
  }, [text]);
  const suggestions = useMemo(() => {
    if (slashQuery === null || !replies) return [];
    return replies
      .filter((r) => r.kind === "quick_reply")
      .filter((r) => r.shortcut.includes(slashQuery) || r.title.toLowerCase().includes(slashQuery))
      .slice(0, 8);
  }, [slashQuery, replies]);
  const templates = replies?.filter((r) => r.kind === "template") ?? [];

  function insert(r: QuickReplyDTO) {
    setText((v) => v.replace(/(?:^|\s)\/[\w-]*$/, (m) => (m.startsWith(" ") ? " " : "") + r.body));
    setHighlight(0);
    textareaRef.current?.focus();
  }

  async function send(templateId?: number) {
    const body = text.trim();
    if (!templateId && !body) return;
    setSending(true);
    try {
      await api.post(`/api/tickets/${ticketId}/messages`, {
        body: templateId ? "" : body,
        internal,
        templateId,
      });
      if (!templateId) setText("");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (suggestions.length) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlight((h) => (h + 1) % suggestions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlight((h) => (h - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insert(suggestions[Math.min(highlight, suggestions.length - 1)]);
        return;
      }
      if (e.key === "Escape") {
        setText((v) => v.replace(/\/[\w-]*$/, ""));
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  }

  const hint =
    !canReplyPublic && publicBlockedReason
      ? publicBlockedReason
      : internal
        ? t("inbox.reply.hintInternal")
        : t("inbox.reply.hintPublic");

  return (
    <div className={cn("border-t p-3 transition-colors", internal ? "bg-note-bg" : "bg-card")}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-full bg-muted p-0.5" role="radiogroup" aria-label={t("inbox.reply.whatsapp")}>
          {(["whatsapp", "internal"] as const).map((m) => {
            const disabled = m === "whatsapp" && !canReplyPublic;
            const active = effectiveMode === m;
            const Icon = m === "whatsapp" ? MessageCircle : Lock;
            return (
              <button
                key={m}
                role="radio"
                aria-checked={active}
                disabled={disabled}
                onClick={() => setMode(m)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  active && m === "whatsapp" && "bg-primary text-primary-foreground shadow-xs",
                  active && m === "internal" && "bg-note text-[oklch(0.28_0.06_70)] shadow-xs",
                  !active && "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                {m === "whatsapp" ? t("inbox.reply.whatsapp") : t("inbox.reply.internal")}
              </button>
            );
          })}
        </div>
        <span className={cn("min-w-0 flex-1 truncate text-[11px]", internal ? "text-note-fg" : "text-muted-foreground")}>{hint}</span>
      </div>

      {templateOnly ? (
        <div className="space-y-2.5 rounded-xl bg-danger/8 p-3 ring-1 ring-inset ring-danger/20">
          <div>
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-danger-fg">
              <Lock className="size-3.5" /> {t("inbox.reply.windowTitle")}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("inbox.reply.windowBody")}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                disabled={sending}
                onClick={() => send(tpl.id)}
                className="group rounded-lg border bg-card p-2.5 text-start transition-colors hover:border-primary hover:bg-accent disabled:opacity-50"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <FileText className="size-3.5 text-primary" />
                  {tpl.title}
                </div>
                <div dir="auto" className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                  {tpl.body}
                </div>
                <div className="mt-1.5 text-[11px] font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                  {t("inbox.reply.sendTemplate")}
                </div>
              </button>
            ))}
            {templates.length === 0 && <p className="text-xs text-muted-foreground">{t("inbox.reply.noTemplates")}</p>}
          </div>
        </div>
      ) : (
        <div className="relative">
          {suggestions.length > 0 && (
            <div className="absolute inset-x-0 bottom-full z-20 mb-2 overflow-hidden rounded-xl border bg-popover shadow-lg">
              <div className="flex items-center gap-1.5 border-b px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
                <Zap className="size-3 text-queued-fg" />
                {t("inbox.reply.quickReplies")}
              </div>
              <ul className="max-h-64 overflow-y-auto p-1">
                {suggestions.map((r, i) => (
                  <li key={r.id}>
                    <button
                      onMouseDown={(e) => {
                        e.preventDefault();
                        insert(r);
                      }}
                      onMouseEnter={() => setHighlight(i)}
                      className={cn(
                        "flex w-full items-baseline gap-2 rounded-lg px-2.5 py-1.5 text-start",
                        i === highlight && "bg-accent",
                      )}
                    >
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-primary" dir="ltr">
                        /{r.shortcut}
                      </span>
                      <span className="shrink-0 text-xs font-medium">{r.title}</span>
                      <span dir="auto" className="truncate text-[11px] text-muted-foreground">
                        {r.body}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div
            className={cn(
              "flex items-end gap-2 rounded-xl border bg-background p-1.5 transition-colors focus-within:ring-3",
              internal ? "border-note/70 focus-within:ring-note/30" : "focus-within:border-ring focus-within:ring-ring/30",
            )}
          >
            <Textarea
              ref={textareaRef}
              dir="auto"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setHighlight(0);
              }}
              onKeyDown={onKeyDown}
              rows={2}
              placeholder={internal ? t("inbox.reply.placeholderInternal") : t("inbox.reply.placeholderPublic")}
              className="max-h-40 min-h-12 resize-none border-0 bg-transparent px-2 text-[13.5px] shadow-none focus-visible:ring-0 dark:bg-transparent"
            />
            <Button
              onClick={() => send()}
              disabled={sending || !text.trim()}
              className={cn(
                "h-9 shrink-0 gap-1.5 rounded-lg px-3.5",
                internal && "bg-note text-[oklch(0.28_0.06_70)] hover:bg-note/85",
              )}
            >
              {internal ? <Lock className="size-3.5" /> : <Send className="size-3.5 rtl-flip" />}
              {internal ? t("inbox.reply.addNote") : t("inbox.reply.send")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
