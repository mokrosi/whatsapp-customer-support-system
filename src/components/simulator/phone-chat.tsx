"use client";

import { WhatsAppText } from "@/components/shared/whatsapp-text";
import { Bot, CheckCheck, Headset, Info, MessageCircle, Mic, Paperclip, Send, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { AudioPlayer } from "@/components/inbox/audio-player";
import { Avatar } from "@/components/shared/field-label";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSocketEvent } from "@/hooks/use-socket";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import { formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MessageDTO } from "@/types/api";
import type { TicketStatus } from "@/types/domain";
import type { SimCustomer } from "./customer-picker";
import { useVoiceRecorder } from "./use-voice-recorder";

type Conversation = { ticket: { id: number; status: TicketStatus } | null; messages: MessageDTO[] };

/** Customer messages typed by testers; kept verbatim in both languages on purpose. */
const SAMPLES = [
  "Hi",
  "Where is my order ORD-1042?",
  "ORD-1046",
  "What are your working hours?",
  "Do you deliver to Nizwa?",
  "I want to speak to a human",
  "I want a refund, this is unacceptable",
  "وين طلبي ORD-1043؟",
  "متى تفتحون؟",
  "Thanks, bye",
];

function Bubble({ m }: { m: MessageDTO }) {
  const { t, fmt } = useI18n();
  const mine = m.senderType === "customer";
  const label =
    m.senderType === "ai"
      ? t("simulator.from.ai")
      : m.senderType === "staff"
        ? (m.sender?.name ?? t("simulator.from.staff"))
        : t("simulator.from.system");
  const Icon = m.senderType === "ai" ? Bot : m.senderType === "staff" ? Headset : Info;

  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[82%] rounded-lg px-2.5 py-1.5",
          mine && "rounded-se-sm bg-primary text-primary-foreground",
          m.senderType === "ai" && "rounded-ss-sm bg-ai/12 ring-1 ring-inset ring-ai/20",
          m.senderType === "staff" && "rounded-ss-sm bg-bubble-in ring-1 ring-inset ring-border/70",
          m.senderType === "system" && "rounded-ss-sm bg-muted text-muted-foreground",
        )}
      >
        {!mine && (
          <div
            className={cn(
              "mb-0.5 flex items-center gap-1 text-[11px] font-semibold",
              m.senderType === "ai" ? "text-ai-fg" : m.senderType === "staff" ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="size-3" />
            {label}
          </div>
        )}
        {m.mediaType === "audio" && m.mediaUrl && <AudioPlayer src={m.mediaUrl} tone={mine ? "inverse" : "default"} />}
        {m.mediaType === "image" && m.mediaUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.mediaUrl} alt={t("simulator.imageAlt")} className="max-h-48 rounded-lg" />
        )}
        {m.body && (
          <p dir="auto" className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
            <WhatsAppText text={m.body} />
          </p>
        )}
        <div className={cn("mt-0.5 flex items-center justify-end gap-1 text-[10px]", mine ? "opacity-80" : "opacity-60")}>
          <span className="tabular" dir="ltr">
            {fmt.clock(m.createdAt)}
          </span>
          {mine && <CheckCheck className="size-3.5" />}
        </div>
      </div>
    </div>
  );
}

/** The conversation as the customer sees it on their phone. */
export function PhoneChat({ customer }: { customer: SimCustomer }) {
  const { t } = useI18n();
  const key = `/api/simulator/conversation?phone=${customer.phone}`;
  const { data, mutate } = useSWR<Conversation>(key, fetcher);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recorder = useVoiceRecorder();

  const ticketId = data?.ticket?.id;
  useSocketEvent("message:new", (m) => {
    if (m.ticketId === ticketId || !ticketId) void mutate();
  });
  useSocketEvent("ticket:update", (tk) => {
    if (tk.customer.phone === customer.phone) void mutate();
  });

  const lastId = data?.messages.at(-1)?.id;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  async function send(body: string, attachment: File | null = file) {
    if (!body.trim() && !attachment) return;
    setSending(true);
    try {
      if (attachment) {
        const form = new FormData();
        form.set("phone", customer.phone);
        if (customer.name) form.set("name", customer.name);
        form.set("body", body);
        form.set("file", attachment);
        await api.post("/api/simulator/messages", form);
      } else {
        await api.post("/api/simulator/messages", { phone: customer.phone, name: customer.name ?? undefined, body });
      }
      setText("");
      setFile(null);
      await mutate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function toggleRecording() {
    if (recorder.recording) {
      const clip = await recorder.stop();
      if (clip) await send("", clip);
      return;
    }
    try {
      await recorder.start();
    } catch {
      toast.error(t("simulator.micUnavailable"));
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col items-center gap-3 overflow-y-auto bg-muted/40 p-4 scrollbar-thin">
      <div className="flex h-[min(720px,100%)] min-h-[520px] w-full max-w-[420px] flex-col overflow-hidden rounded-xl border bg-chat">
        <header className="flex items-center gap-2.5 border-b bg-card px-3 py-2">
          <Avatar name={customer.name ?? customer.phone} seed={customer.phone} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold">{t("simulator.supportLine")}</div>
            <div className="flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
              <span className="truncate">{t("simulator.youAre", { name: customer.name ?? t("simulator.aCustomer") })}</span>
              <span dir="ltr" className="font-mono">
                {formatPhone(customer.phone)}
              </span>
            </div>
          </div>
          {data?.ticket && (
            <div className="flex flex-col items-end gap-0.5">
              <span className="font-mono text-[10px] text-muted-foreground" dir="ltr">
                #{data.ticket.id}
              </span>
              <TicketStatusBadge status={data.ticket.status} />
            </div>
          )}
        </header>

        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-3 scrollbar-thin">
          {!data?.messages.length ? (
            <EmptyState icon={MessageCircle} title={t("simulator.emptyTitle")} hint={t("simulator.emptyHint")} />
          ) : (
            data.messages.map((m, i) => (
              <div key={m.id} className="space-y-1">
                <Bubble m={m} />
                {/* Welcome menu: the options a customer can reply with (only the latest menu is active). */}
                {m.meta?.options && m.meta.options.length > 0 && (
                  <div className="flex max-w-[85%] flex-col gap-1">
                    {m.meta.options.map((o) => (
                      <button
                        key={o.key}
                        type="button"
                        disabled={i !== data.messages.length - 1 || sending}
                        onClick={() => void send(o.key, null)}
                        className="flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-start text-[13px] text-primary transition-colors hover:bg-accent disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-card"
                      >
                        <span className="tabular w-4 shrink-0 text-xs font-semibold" dir="ltr">
                          {o.key}
                        </span>
                        <span dir="auto" className="truncate">
                          {o.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        {file && (
          <div className="flex items-center gap-2 border-t bg-card px-3 py-1.5 text-[11px]">
            <Paperclip className="size-3.5 text-primary" />
            <span className="min-w-0 flex-1 truncate font-mono" dir="ltr">
              {file.name} · {(file.size / 1024).toFixed(0)} KB
            </span>
            <button onClick={() => setFile(null)} aria-label={t("simulator.removeAttachment")} className="rounded-md p-0.5 hover:bg-muted">
              <X className="size-3.5" />
            </button>
          </div>
        )}

        <form
          className="flex items-center gap-1.5 border-t bg-card p-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send(text);
          }}
        >
          <input
            ref={fileInput}
            type="file"
            accept="audio/*,image/*"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => fileInput.current?.click()}
            aria-label={t("simulator.attach")}
          >
            <Paperclip className="size-4" />
          </Button>
          {recorder.recording ? (
            <div className="flex h-8 flex-1 items-center gap-2 rounded-md border border-danger/40 px-2.5 text-xs font-medium text-danger-fg">
              <span className="size-2 animate-pulse rounded-full bg-danger" />
              {t("simulator.recording")}
              <span className="tabular font-mono" dir="ltr">
                0:{String(recorder.seconds).padStart(2, "0")}
              </span>
              <button type="button" className="ms-auto text-[11px] underline" onClick={() => void recorder.stop(true)}>
                {t("simulator.discard")}
              </button>
            </div>
          ) : (
            <Input
              dir="auto"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("simulator.messagePlaceholder")}
              className="h-8 flex-1 bg-background text-[13px]"
              disabled={sending}
            />
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={toggleRecording}
            disabled={sending}
            className={cn(recorder.recording && "bg-danger text-white hover:bg-danger/90 hover:text-white")}
            aria-label={recorder.recording ? t("simulator.stopRecording") : t("simulator.record")}
          >
            {recorder.recording ? <Square className="size-3.5" /> : <Mic className="size-4" />}
          </Button>
          <Button
            type="submit"
            size="icon-sm"
            disabled={sending || recorder.recording || (!text.trim() && !file)}
            aria-label={t("simulator.send")}
          >
            <Send className="size-4 rtl-flip" />
          </Button>
        </form>
      </div>

      <div className="w-full max-w-[420px]">
        <div className="mb-1.5 text-xs font-medium text-muted-foreground">{t("simulator.samples")}</div>
        <div className="flex flex-wrap gap-1">
          {SAMPLES.map((s) => (
            <button
              key={s}
              dir="auto"
              disabled={sending}
              onClick={() => void send(s, null)}
              className="rounded-md border bg-card px-2 py-1 text-xs transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
