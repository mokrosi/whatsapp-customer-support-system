"use client";

import { WhatsAppText } from "@/components/shared/whatsapp-text";
import { AlertCircle, Bot, Check, CheckCheck, Clock, FileText, Lock, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { TFunction } from "@/i18n/translate";
import type { MessageDTO } from "@/types/api";
import { ESCALATION_REASONS, type EscalationReason } from "@/types/domain";
import { AudioPlayer } from "./audio-player";

const DELIVERY: Record<string, { icon: LucideIcon; className: string; key: "sent" | "simulated" | "pending" | "failed" }> = {
  sent: { icon: CheckCheck, className: "", key: "sent" },
  simulated: { icon: Check, className: "opacity-70", key: "simulated" },
  pending: { icon: Clock, className: "opacity-70", key: "pending" },
  failed: { icon: AlertCircle, className: "text-danger-fg opacity-100", key: "failed" },
};

function Delivery({ status }: { status: string | null }) {
  const { t } = useI18n();
  if (!status) return null;
  const d = DELIVERY[status];
  if (!d) return null;
  const label = t(`inbox.bubble.delivery.${d.key}`);
  return (
    <span title={label} aria-label={label} className={cn("inline-flex", d.className)}>
      <d.icon className="size-3" />
    </span>
  );
}

/** Localised text for lifecycle lines; falls back to the stored English body. */
export function eventText(m: MessageDTO, t: TFunction): string {
  const meta = m.meta;
  if (!meta) return m.body;
  const v = meta.vars ?? {};
  const str = (k: string) => (v[k] === null || v[k] === undefined ? "" : String(v[k]));
  switch (meta.event) {
    case "escalated": {
      const r = str("reason");
      const reason = (ESCALATION_REASONS as readonly string[]).includes(r)
        ? t(`common.escalation.${r as EscalationReason}`)
        : r;
      return t("inbox.eventLine.escalated", { department: str("department"), reason });
    }
    case "taken_over":
      return t("inbox.eventLine.taken_over", { name: str("name") });
    case "on_hold":
      return t(v.kept ? "inbox.eventLine.on_hold_kept" : "inbox.eventLine.on_hold_released", {
        name: str("name"),
        reason: str("reason"),
      });
    case "resumed":
      return t("inbox.eventLine.resumed", { name: str("name") });
    case "closed":
      return t("inbox.eventLine.closed", { name: str("name") });
    case "auto_closed":
      return t("inbox.eventLine.auto_closed");
    case "reopened":
      return t("inbox.eventLine.reopened");
    case "to_ai":
      return str("note") ? t("inbox.eventLine.to_ai_note", { note: str("note") }) : t("inbox.eventLine.to_ai");
    case "transferred":
    case "reassigned":
      return t(`inbox.eventLine.${meta.event}`, { target: str("target"), note: str("note") });
    default:
      return m.body;
  }
}

type Variant = "customer" | "staff" | "ai" | "system" | "note";

const BUBBLE: Record<Variant, string> = {
  customer: "border bg-bubble-in text-foreground",
  staff: "bg-primary text-primary-foreground",
  ai: "bg-ai/10 text-foreground ring-1 ring-inset ring-ai/20",
  system: "bg-muted text-foreground",
  note: "border border-note/60 bg-note-bg text-note-fg",
};

const LABEL: Record<Variant, string> = {
  customer: "text-muted-foreground",
  staff: "text-primary-foreground/80",
  ai: "text-ai-fg",
  system: "text-muted-foreground",
  note: "text-note-fg",
};

export function MessageBubble({ m }: { m: MessageDTO }) {
  const { t, fmt } = useI18n();

  // Lifecycle events render as a divider line with centred text.
  if (m.kind === "event") {
    return (
      <div className="flex items-center gap-3 py-0.5 text-[11px] text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        <span className="max-w-[75%] text-center">
          <span dir="auto">{eventText(m, t)}</span>
          <span className="tabular opacity-70"> · {fmt.clock(m.createdAt)}</span>
        </span>
        <span className="h-px flex-1 bg-border" />
      </div>
    );
  }

  const variant: Variant =
    m.kind === "internal_note" ? "note" : m.senderType === "staff" ? "staff" : (m.senderType as Variant);
  const outbound = variant !== "customer";

  const label =
    variant === "note"
      ? `${t("inbox.bubble.internalNote")} · ${m.sender?.name ?? t("common.sender.staff")}`
      : variant === "staff"
        ? (m.sender?.name ?? t("common.sender.staff"))
        : t(`common.sender.${variant}`);
  const LabelIcon = variant === "ai" ? Bot : variant === "note" ? Lock : null;

  return (
    <div className={cn("flex", outbound ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[72%] rounded-lg px-3 py-1.5", BUBBLE[variant])}>
        {variant !== "customer" && (
          <div className={cn("flex items-center gap-1 text-[11px] font-medium", LABEL[variant])}>
            {LabelIcon && <LabelIcon className="size-3" />}
            <span className="truncate">{label}</span>
          </div>
        )}

        {m.mediaType === "audio" && m.mediaUrl && (
          <AudioPlayer src={m.mediaUrl} tone={variant === "staff" ? "inverse" : "default"} />
        )}
        {m.mediaType === "image" && m.mediaUrl && (
          <a href={m.mediaUrl} target="_blank" rel="noreferrer" className="my-1 block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.mediaUrl} alt={t("inbox.bubble.imageAlt")} className="max-h-60 rounded-md border object-contain" />
          </a>
        )}
        {m.mediaType && !["audio", "image"].includes(m.mediaType) && (
          <a
            href={m.mediaUrl ?? undefined}
            target="_blank"
            rel="noreferrer"
            className="my-1 inline-flex items-center gap-2 rounded-md border bg-background/60 px-2 py-1 text-xs text-foreground hover:bg-background"
          >
            <FileText className="size-4 text-primary" />
            <span>{t("inbox.bubble.file")}</span>
            <span className="text-muted-foreground">
              · {m.mediaUrl ? t("inbox.bubble.openFile") : t("inbox.bubble.notDownloaded")}
            </span>
          </a>
        )}
        {m.body && (
          <p dir="auto" className="whitespace-pre-wrap break-words text-[13px] leading-normal">
            <WhatsAppText text={m.meta ? eventText(m, t) : m.body} />
          </p>
        )}
        <div className={cn("mt-0.5 flex items-center justify-end gap-1 text-[10px]", variant === "staff" ? "text-primary-foreground/75" : "text-muted-foreground")}>
          <span className="tabular" dir="ltr">
            {fmt.clock(m.createdAt)}
          </span>
          {outbound && variant !== "note" && <Delivery status={m.deliveryStatus} />}
        </div>
      </div>
    </div>
  );
}
