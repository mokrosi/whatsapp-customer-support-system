"use client";

import { Mic, Paperclip, Send, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { AudioPlayer } from "@/components/inbox/audio-player";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/page-header";
import { TicketStatusBadge } from "@/components/shared/status-badge";
import { useSocketEvent } from "@/hooks/use-socket";
import { api, fetcher } from "@/lib/api";
import { clockTime, formatPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MessageDTO } from "@/types/api";
import type { TicketStatus } from "@/types/domain";
import type { SimCustomer } from "./customer-picker";
import { useVoiceRecorder } from "./use-voice-recorder";

type Conversation = { ticket: { id: number; status: TicketStatus } | null; messages: MessageDTO[] };

const SAMPLES = [
  "Hi",
  "Where is my order ORD-1042?",
  "ORD-1046",
  "What are your working hours?",
  "Do you deliver to Nizwa?",
  "I want to speak to a human",
  "I want a refund, this is unacceptable",
  "وين طلبي ORD-1043؟",
  "Thanks, bye",
];

const FROM: Record<string, string> = { ai: "AI Bot", staff: "Staff", system: "Automated" };

/** Right column: the conversation as the customer sees it on their phone. */
export function PhoneChat({ customer }: { customer: SimCustomer }) {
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
  useSocketEvent("ticket:update", (t) => {
    if (t.customer.phone === customer.phone) void mutate();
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
      toast.error("Microphone not available — attach an audio file instead.");
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col items-center gap-3 overflow-y-auto bg-muted/40 p-4 scrollbar-thin">
      <div className="flex h-[min(720px,100%)] min-h-[520px] w-full max-w-[420px] flex-col overflow-hidden rounded-[22px] border-2 border-foreground bg-background">
        <header className="flex items-center gap-2 border-b bg-foreground px-4 py-2.5 text-background">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">Support line</div>
            <div className="truncate font-mono text-[10px] opacity-70">
              You are {customer.name ?? "a customer"} · {formatPhone(customer.phone)}
            </div>
          </div>
          {data?.ticket && (
            <div className="flex flex-col items-end gap-0.5">
              <span className="font-mono text-[10px] opacity-70">#{data.ticket.id}</span>
              <TicketStatusBadge status={data.ticket.status} className="border-background" />
            </div>
          )}
        </header>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-muted/30 px-3 py-3 scrollbar-thin">
          {!data?.messages.length ? (
            <EmptyState title="No conversation yet" hint="Send a message or tap a sample prompt below." />
          ) : (
            data.messages.map((m) => {
              const mine = m.senderType === "customer";
              return (
                <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                  <div
                    className={cn(
                      "max-w-[82%] rounded-md border px-2.5 py-1.5",
                      mine ? "border-foreground bg-foreground text-background" : "bg-background",
                    )}
                  >
                    {!mine && (
                      <div className="mb-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {m.senderType === "staff" ? (m.sender?.name ?? "Staff") : FROM[m.senderType]}
                      </div>
                    )}
                    {m.mediaType === "audio" && m.mediaUrl && <AudioPlayer src={m.mediaUrl} inverted={mine} />}
                    {m.mediaType === "image" && m.mediaUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.mediaUrl} alt="Sent image" className="max-h-48 rounded-sm" />
                    )}
                    {m.body && (
                      <p dir="auto" className="whitespace-pre-wrap break-words text-[13px] leading-snug">
                        {m.body}
                      </p>
                    )}
                    <div className="mt-0.5 text-right font-mono text-[9px] opacity-60">{clockTime(m.createdAt)}</div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {file && (
          <div className="flex items-center gap-2 border-t px-3 py-1.5 text-[11px]">
            <Paperclip className="size-3" />
            <span className="min-w-0 flex-1 truncate font-mono">
              {file.name} · {(file.size / 1024).toFixed(0)} KB
            </span>
            <button onClick={() => setFile(null)} aria-label="Remove attachment">
              <X className="size-3.5" />
            </button>
          </div>
        )}

        <form
          className="flex items-center gap-1.5 border-t p-2"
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
          <Button type="button" variant="ghost" size="icon-sm" onClick={() => fileInput.current?.click()} aria-label="Attach audio or image">
            <Paperclip className="size-4" />
          </Button>
          {recorder.recording ? (
            <div className="flex h-8 flex-1 items-center gap-2 rounded-lg border border-foreground px-2.5 text-xs">
              <span className="size-2 animate-pulse rounded-full bg-foreground" />
              Recording… <span className="tabular font-mono">{recorder.seconds}s</span>
              <button type="button" className="ml-auto text-[11px] underline" onClick={() => void recorder.stop(true)}>
                discard
              </button>
            </div>
          ) : (
            <Input
              dir="auto"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Message"
              className="h-8 flex-1 text-[13px]"
              disabled={sending}
            />
          )}
          <Button
            type="button"
            variant={recorder.recording ? "default" : "outline"}
            size="icon-sm"
            onClick={toggleRecording}
            disabled={sending}
            aria-label={recorder.recording ? "Stop and send voice note" : "Record voice note"}
          >
            {recorder.recording ? <Square className="size-3.5" /> : <Mic className="size-4" />}
          </Button>
          <Button type="submit" size="icon-sm" disabled={sending || recorder.recording || (!text.trim() && !file)} aria-label="Send">
            <Send className="size-3.5" />
          </Button>
        </form>
      </div>

      <div className="w-full max-w-[420px]">
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Sample prompts</div>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLES.map((s) => (
            <button
              key={s}
              dir="auto"
              disabled={sending}
              onClick={() => void send(s, null)}
              className="rounded-sm border bg-background px-2 py-1 text-[11px] hover:border-foreground disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
