"use client";

import { Hand, Lock, MessageCircle, Send, X, Zap } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import { fillStaffTemplate, type TemplateVars } from "@/lib/templates";
import { cn } from "@/lib/utils";
import type { QuickReplyDTO } from "@/types/api";

type Mode = "whatsapp" | "internal";
type Lang = "en" | "ar";

/** Language names in their own script, whatever the UI language. */
const LANG_NAME: Record<Lang, string> = { en: "English", ar: "العربية" };

/**
 * Composer: WhatsApp reply / internal note toggle, "/" quick-reply menu
 * (inserts the customer's language with names filled in) and an optional
 * one-click staff greeting when the chat has just become yours.
 */
export function ReplyBox({
  ticketId,
  canReplyPublic,
  publicBlockedReason,
  customerLang,
  vars,
  greeting,
}: {
  ticketId: number;
  canReplyPublic: boolean;
  publicBlockedReason?: string;
  /** Language the customer writes in — picks the quick-reply version. */
  customerLang: "en" | "ar";
  vars: TemplateVars;
  /** Filled greeting to suggest (null = don't suggest). */
  greeting?: string | null;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>(
    canReplyPublic ? "whatsapp" : "internal",
  );
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [greetingDismissed, setGreetingDismissed] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { data: replies } = useSWR<QuickReplyDTO[]>(
    "/api/quick-replies",
    fetcher,
  );

  const effectiveMode: Mode = canReplyPublic ? mode : "internal";
  const internal = effectiveMode === "internal";
  const showGreeting = Boolean(greeting) && !greetingDismissed && !internal;

  // "/" menu: active while the current word starts with a slash.
  const slashQuery = useMemo(() => {
    const m = text.match(/(?:^|\s)\/([\w-]*)$/);
    return m ? m[1].toLowerCase() : null;
  }, [text]);
  const suggestions = useMemo(() => {
    if (slashQuery === null || !replies) return [];
    return replies
      .filter(
        (r) =>
          r.shortcut.includes(slashQuery) ||
          r.title.toLowerCase().includes(slashQuery),
      )
      .slice(0, 8);
  }, [slashQuery, replies]);

  // Quick-reply language: the customer's by default, switchable in the menu.
  const [pickedLang, setPickedLang] = useState<Lang | null>(null);
  const qrLang: Lang = pickedLang ?? customerLang;

  /** Language actually inserted: the chosen one, or the other if that text is empty. */
  const langOf = (r: QuickReplyDTO): Lang => {
    const has = (l: Lang) => Boolean((l === "ar" ? r.bodyAr : r.body)?.trim());
    return has(qrLang) || !has(qrLang === "ar" ? "en" : "ar") ? qrLang : qrLang === "ar" ? "en" : "ar";
  };

  /** The text that will be inserted for a reply, names filled. */
  const render = (r: QuickReplyDTO) =>
    fillStaffTemplate((langOf(r) === "ar" ? r.bodyAr : r.body) ?? "", vars);

  function insert(r: QuickReplyDTO) {
    setText((v) =>
      v.replace(
        /(?:^|\s)\/[\w-]*$/,
        (m) => (m.startsWith(" ") ? " " : "") + render(r),
      ),
    );
    setHighlight(0);
    textareaRef.current?.focus();
  }

  async function send(body = text.trim()) {
    if (!body) return;
    setSending(true);
    try {
      await api.post(`/api/tickets/${ticketId}/messages`, { body, internal });
      if (body === text.trim()) setText("");
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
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
    <div
      className={cn(
        "border-t px-3 py-2 transition-colors",
        internal ? "bg-note-bg" : "bg-card",
      )}
    >
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <div
          className="inline-flex rounded-md bg-muted p-0.5"
          role="radiogroup"
          aria-label={t("inbox.reply.whatsapp")}
        >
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
                  "flex items-center gap-1.5 rounded px-2.5 py-0.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  active &&
                    m === "whatsapp" &&
                    "bg-primary text-primary-foreground",
                  active &&
                    m === "internal" &&
                    "bg-note text-[oklch(0.28_0.06_70)]",
                  !active && "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3" />
                {m === "whatsapp"
                  ? t("inbox.reply.whatsapp")
                  : t("inbox.reply.internal")}
              </button>
            );
          })}
        </div>
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-[11px]",
            internal ? "text-note-fg" : "text-muted-foreground",
          )}
        >
          {hint}
        </span>
      </div>

      {showGreeting && (
        <div className="mb-2 flex items-start gap-2 rounded-lg border border-primary/25 bg-primary/5 px-2.5 py-2">
          <Hand className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-primary">
              {t("inbox.reply.greetingTitle")}
            </div>
            <p dir="auto" className="mt-0.5 line-clamp-2 text-[13px]">
              {greeting}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              size="sm"
              className="h-7"
              disabled={sending}
              onClick={async () => {
                if (await send(greeting!)) setGreetingDismissed(true);
              }}
            >
              {t("inbox.reply.greetingSend")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7"
              onClick={() => {
                setText(greeting!);
                setGreetingDismissed(true);
                textareaRef.current?.focus();
              }}
            >
              {t("common.actions.edit")}
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t("inbox.reply.greetingDismiss")}
              onClick={() => setGreetingDismissed(true)}
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
      <div className="relative">
        {suggestions.length > 0 && (
          <div className="absolute inset-x-0 bottom-full z-20 mb-2 overflow-hidden rounded-lg border bg-popover shadow-md">
            <div className="flex items-center gap-1.5 border-b px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
              <Zap className="size-3" />
              <span className="flex-1">{t("inbox.reply.quickReplies")}</span>
              <div
                className="inline-flex rounded-md bg-muted p-0.5"
                role="radiogroup"
                aria-label={t("inbox.reply.qrLanguage")}
              >
                {(["en", "ar"] as const).map((l) => (
                  <button
                    key={l}
                    role="radio"
                    aria-checked={qrLang === l}
                    lang={l}
                    // Keep focus in the textarea so the "/" menu stays open.
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setPickedLang(l);
                    }}
                    className={cn(
                      "rounded px-2 py-0.5 text-xs font-medium transition-colors",
                      qrLang === l
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {LANG_NAME[l]}
                  </button>
                ))}
              </div>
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
                      "flex w-full items-baseline gap-2 rounded-md px-2.5 py-1.5 text-start",
                      i === highlight && "bg-accent",
                    )}
                  >
                    <span
                      className="shrink-0 font-mono text-[11px] font-semibold text-primary"
                      dir="ltr"
                    >
                      /{r.shortcut}
                    </span>
                    <span className="shrink-0 text-xs font-medium">
                      {r.title}
                    </span>
                    <span
                      dir="auto"
                      className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground"
                    >
                      {render(r)}
                    </span>
                    {langOf(r) !== qrLang && (
                      <span className="shrink-0 rounded bg-muted px-1.5 text-[11px] text-muted-foreground">
                        {t("inbox.reply.qrOnlyIn", { lang: LANG_NAME[langOf(r)] })}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div
          className={cn(
            "flex items-end gap-2 rounded-lg border bg-background p-1 transition-colors focus-within:ring-3",
            internal
              ? "border-note/70 focus-within:ring-note/30"
              : "focus-within:border-ring focus-within:ring-ring/30",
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
            rows={1}
            placeholder={
              internal
                ? t("inbox.reply.placeholderInternal")
                : t("inbox.reply.placeholderPublic")
            }
            className="max-h-40 min-h-9 resize-none border-0 bg-transparent px-2 py-1.5 text-[13px] shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
          <Button
            onClick={() => void send()}
            disabled={sending || !text.trim()}
            className={cn(
              "h-8 shrink-0 gap-1.5 px-3",
              internal && "bg-note text-[oklch(0.28_0.06_70)] hover:bg-note/85",
            )}
          >
            {internal ? (
              <Lock className="size-3.5" />
            ) : (
              <Send className="size-3.5 rtl-flip" />
            )}
            {internal ? t("inbox.reply.addNote") : t("inbox.reply.send")}
          </Button>
        </div>
      </div>
    </div>
  );
}
