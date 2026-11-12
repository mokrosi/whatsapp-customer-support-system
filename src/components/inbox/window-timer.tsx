"use client";

import { useNow } from "@/hooks/use-now";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { WHATSAPP_WINDOW_HOURS } from "@/types/domain";

export function windowExpired(lastCustomerMessageAt: string | null, now = Date.now()) {
  if (!lastCustomerMessageAt) return false;
  return now - new Date(lastCustomerMessageAt).getTime() > WHATSAPP_WINDOW_HOURS * 3600_000;
}

/** Time since the customer's last message, with the 24h WhatsApp window as a bar. */
export function WindowTimer({ lastCustomerMessageAt }: { lastCustomerMessageAt: string | null }) {
  const now = useNow(30_000);
  if (!lastCustomerMessageAt) return null;
  const elapsed = (now - new Date(lastCustomerMessageAt).getTime()) / 1000;
  const total = WHATSAPP_WINDOW_HOURS * 3600;
  const expired = elapsed > total;
  const pct = Math.min(100, (elapsed / total) * 100);

  return (
    <div className="flex items-center gap-2" title="WhatsApp only allows free-form replies within 24h of the customer's last message">
      <div className="hidden w-20 sm:block">
        <div className="h-1.5 overflow-hidden rounded-full border border-foreground/40">
          <div className={cn("h-full", expired ? "bg-hatch" : "bg-foreground")} style={{ width: `${pct}%` }} />
        </div>
      </div>
      <span className={cn("tabular whitespace-nowrap font-mono text-[11px]", expired && "font-semibold underline")}>
        {expired ? "24h window closed" : `last msg ${formatDuration(elapsed)} ago · ${formatDuration(total - elapsed)} left`}
      </span>
    </div>
  );
}
