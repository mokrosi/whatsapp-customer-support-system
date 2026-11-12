"use client";

import { Lock, Send } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, fetcher } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { QuickReplyDTO } from "@/types/api";

type Mode = "whatsapp" | "internal";

/**
 * Composer with WhatsApp / Internal-note toggle, "/" quick-reply menu,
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
  const [mode, setMode] = useState<Mode>(canReplyPublic ? "whatsapp" : "internal");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { data: replies } = useSWR<QuickReplyDTO[]>("/api/quick-replies", fetcher);

  const effectiveMode: Mode = canReplyPublic ? mode : "internal";
  const templateOnly = effectiveMode === "whatsapp" && windowClosed;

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
    setText((t) => t.replace(/(?:^|\s)\/[\w-]*$/, (m) => (m.startsWith(" ") ? " " : "") + r.body));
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
        internal: effectiveMode === "internal",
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
        setText((t) => t.replace(/\/[\w-]*$/, ""));
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  }

  return (
    <div className={cn("border-t bg-background", effectiveMode === "internal" && "bg-dashed-stripes")}>
      <div className="flex items-center gap-2 border-b px-3 py-1.5">
        <div className="inline-flex rounded-sm border p-0.5" role="radiogroup" aria-label="Reply type">
          {(["whatsapp", "internal"] as const).map((m) => {
            const disabled = m === "whatsapp" && !canReplyPublic;
            return (
              <button
                key={m}
                role="radio"
                aria-checked={effectiveMode === m}
                disabled={disabled}
                onClick={() => setMode(m)}
                className={cn(
                  "flex items-center gap-1 rounded-[2px] px-2 py-0.5 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-40",
                  effectiveMode === m ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m === "internal" && <Lock className="size-3" />}
                {m === "whatsapp" ? "WhatsApp reply" : "Internal note"}
              </button>
            );
          })}
        </div>
        <span className="truncate text-[11px] text-muted-foreground">
          {!canReplyPublic && publicBlockedReason
            ? publicBlockedReason
            : effectiveMode === "internal"
              ? "Visible to staff only — never sent to the customer."
              : "Type / for quick replies · Enter to send · Shift+Enter for new line"}
        </span>
      </div>

      {templateOnly ? (
        <div className="space-y-2 p-3">
          <p className="flex items-center gap-1.5 text-xs font-medium">
            <Lock className="size-3.5" /> 24-hour window closed. Free-form messages are locked — send an approved template to
            re-open the conversation.
          </p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {templates.map((t) => (
              <button
                key={t.id}
                disabled={sending}
                onClick={() => send(t.id)}
                className="rounded-sm border px-2.5 py-2 text-left hover:border-foreground disabled:opacity-50"
              >
                <div className="text-xs font-semibold">{t.title}</div>
                <div className="line-clamp-2 text-[11px] text-muted-foreground">{t.body}</div>
              </button>
            ))}
            {templates.length === 0 && <p className="text-xs text-muted-foreground">No templates configured.</p>}
          </div>
        </div>
      ) : (
        <div className="relative p-2">
          {suggestions.length > 0 && (
            <ul className="absolute bottom-full left-2 right-2 mb-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-1 shadow-md">
              {suggestions.map((r, i) => (
                <li key={r.id}>
                  <button
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insert(r);
                    }}
                    onMouseEnter={() => setHighlight(i)}
                    className={cn(
                      "flex w-full items-baseline gap-2 rounded-sm px-2 py-1.5 text-left",
                      i === highlight && "bg-accent",
                    )}
                  >
                    <span className="shrink-0 font-mono text-[11px] font-semibold">/{r.shortcut}</span>
                    <span className="truncate text-xs text-muted-foreground">{r.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-end gap-2">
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
              placeholder={effectiveMode === "internal" ? "Write an internal note for colleagues…" : "Reply to the customer on WhatsApp…"}
              className="max-h-40 min-h-14 resize-none bg-background text-[13px]"
            />
            <Button onClick={() => send()} disabled={sending || !text.trim()} className="h-9 gap-1.5">
              <Send className="size-3.5" />
              {effectiveMode === "internal" ? "Add note" : "Send"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
