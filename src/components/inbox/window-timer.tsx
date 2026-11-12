"use client";

import { Timer } from "lucide-react";
import { useNow } from "@/hooks/use-now";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { WHATSAPP_WINDOW_HOURS } from "@/types/domain";

export function windowExpired(lastCustomerMessageAt: string | null, now = Date.now()) {
  if (!lastCustomerMessageAt) return false;
  return now - new Date(lastCustomerMessageAt).getTime() > WHATSAPP_WINDOW_HOURS * 3600_000;
}

/**
 * Remaining time in WhatsApp's 24h customer-service window as a small meter:
 * green while plenty is left, amber under 4 hours, red once it has closed.
 */
export function WindowTimer({ lastCustomerMessageAt }: { lastCustomerMessageAt: string | null }) {
  const { t, fmt } = useI18n();
  const now = useNow(30_000);
  if (!lastCustomerMessageAt) return null;

  const total = WHATSAPP_WINDOW_HOURS * 3600;
  const elapsed = (now - new Date(lastCustomerMessageAt).getTime()) / 1000;
  const left = total - elapsed;
  const expired = left <= 0;
  const low = !expired && left < 4 * 3600;
  const pctLeft = Math.max(0, Math.min(100, (left / total) * 100));

  const tone = expired
    ? { bar: "bg-danger", text: "text-danger-fg" }
    : low
      ? { bar: "bg-queued", text: "text-queued-fg" }
      : { bar: "bg-open", text: "text-muted-foreground" };

  return (
    <div
      title={`${t("inbox.header.windowTitle")} · ${t("inbox.header.lastMessage", { t: fmt.ago(lastCustomerMessageAt, now) })}`}
      className="flex items-center gap-2"
    >
      <Timer className={cn("size-3.5", tone.text)} />
      <div className="hidden h-1 w-14 overflow-hidden rounded-full bg-foreground/10 sm:block">
        <div className={cn("h-full rounded-full", tone.bar)} style={{ width: `${expired ? 100 : pctLeft}%` }} />
      </div>
      <span className={cn("tabular whitespace-nowrap text-xs", tone.text, (expired || low) && "font-medium")}>
        {expired ? t("inbox.header.windowClosed") : t("inbox.header.windowLeft", { t: fmt.duration(left) })}
      </span>
    </div>
  );
}
