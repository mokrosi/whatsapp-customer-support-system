import { Lock } from "lucide-react";
import { clockTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MessageDTO } from "@/types/api";
import { AudioPlayer } from "./audio-player";

const SENDER_LABEL = { customer: "Customer", ai: "AI Bot", system: "System" } as const;

/** Role badge — the only thing that tells senders apart besides alignment. */
function SenderTag({ m }: { m: MessageDTO }) {
  const internal = m.kind === "internal_note";
  const label = internal
    ? `Internal note · ${m.sender?.name ?? "Staff"}`
    : m.senderType === "staff"
      ? (m.sender?.name ?? "Staff")
      : SENDER_LABEL[m.senderType];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[2px] px-1 text-[9px] font-semibold uppercase leading-4 tracking-wider",
        m.senderType === "customer" && "border border-foreground/40",
        m.senderType === "ai" && "border border-dashed border-current",
        m.senderType === "staff" && !internal && "bg-background text-foreground",
        m.senderType === "system" && "border border-current",
        internal && "bg-foreground text-background",
      )}
    >
      {internal && <Lock className="size-2.5" />}
      {label}
    </span>
  );
}

function Delivery({ status }: { status: string | null }) {
  if (!status || status === "sent") return null;
  const label = status === "simulated" ? "sim" : status;
  return <span className={cn("font-mono", status === "failed" && "font-semibold underline")}>{label}</span>;
}

export function MessageBubble({ m }: { m: MessageDTO }) {
  // Lifecycle events render as a centred divider line.
  if (m.kind === "event") {
    return (
      <div className="my-1 flex items-center gap-3 text-[10px] uppercase tracking-wider text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        <span className="max-w-[70%] text-center normal-case tracking-normal">
          {m.body} · {clockTime(m.createdAt)}
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>
    );
  }

  const outbound = m.senderType !== "customer";
  const internal = m.kind === "internal_note";

  return (
    <div className={cn("flex", outbound ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[78%] rounded-md border px-3 py-2",
          !outbound && "border-border bg-background",
          m.senderType === "ai" && "border-dashed border-foreground/50 bg-muted",
          m.senderType === "system" && "border-foreground/30 bg-muted",
          m.senderType === "staff" && !internal && "border-foreground bg-foreground text-background",
          internal && "border-foreground border-l-4 bg-dashed-stripes bg-background text-foreground",
        )}
      >
        <div className="mb-1 flex items-center gap-2">
          <SenderTag m={m} />
        </div>
        {m.mediaType === "audio" && m.mediaUrl && (
          <AudioPlayer src={m.mediaUrl} inverted={m.senderType === "staff" && !internal} />
        )}
        {m.mediaType === "image" && m.mediaUrl && (
          <a href={m.mediaUrl} target="_blank" rel="noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.mediaUrl} alt="Customer image" className="max-h-64 rounded-sm border object-contain" />
          </a>
        )}
        {m.mediaType && !["audio", "image"].includes(m.mediaType) && (
          <a
            href={m.mediaUrl ?? undefined}
            target="_blank"
            rel="noreferrer"
            className="inline-block rounded-sm border px-2 py-1 font-mono text-[11px] underline-offset-2 hover:underline"
          >
            [{m.mediaType}] {m.mediaUrl ? "open file" : "not downloaded"}
          </a>
        )}
        {m.body && (
          <p dir="auto" className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
            {m.body}
          </p>
        )}
        <div className="mt-1 flex justify-end gap-2 text-[10px] opacity-60">
          <Delivery status={m.deliveryStatus} />
          <span className="tabular font-mono">{clockTime(m.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}
