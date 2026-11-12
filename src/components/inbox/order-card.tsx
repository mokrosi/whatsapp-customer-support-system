"use client";

import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { orderStatusTone } from "@/lib/order-status";
import type { OrderDTO } from "@/types/api";

// Dot + text colours for the tone picked by orderStatusTone (static class names for Tailwind).
const TONES = {
  danger: { dot: "bg-danger", text: "text-danger-fg" },
  open: { dot: "bg-open", text: "text-open-fg" },
  hold: { dot: "bg-hold", text: "text-hold-fg" },
  queued: { dot: "bg-queued", text: "text-queued-fg" },
} as const;

function statusColours(status: string) {
  const key = orderStatusTone(status).match(/^bg-(danger|open|hold|queued)\//)?.[1] as keyof typeof TONES | undefined;
  return key ? TONES[key] : { dot: "bg-closed", text: "text-muted-foreground" };
}

/** Compact card for one order from the mock order system. */
export function OrderCard({ order }: { order: OrderDTO }) {
  const { t, fmt } = useI18n();
  const colours = statusColours(order.status);
  return (
    <div className="rounded-lg border bg-background px-2.5 py-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[13px] font-semibold" dir="ltr">
          {order.orderNumber}
        </span>
        <span className="tabular font-mono font-medium" dir="ltr">
          {order.total} {order.currency}
        </span>
      </div>
      <span className={cn("mt-1 inline-flex items-center gap-1.5 text-xs font-medium", colours.text)}>
        <span className={cn("size-2 rounded-full", colours.dot)} />
        <bdi>{order.status}</bdi>
      </span>
      <ul className="mt-1 space-y-0.5 text-muted-foreground">
        {order.items.map((i) => (
          <li key={i.name} className="truncate" dir="auto">
            {i.qty} × {i.name}
          </li>
        ))}
      </ul>
      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-t pt-1.5 text-[11px]">
        {order.eta && (
          <>
            <dt className="text-muted-foreground">{t("inbox.order.eta")}</dt>
            <dd dir="auto">{order.eta}</dd>
          </>
        )}
        {order.deliveryAddress && (
          <>
            <dt className="text-muted-foreground">{t("inbox.order.address")}</dt>
            <dd dir="auto">{order.deliveryAddress}</dd>
          </>
        )}
        <dt className="text-muted-foreground">{t("inbox.order.placed")}</dt>
        <dd className="tabular">{fmt.dateTime(order.placedAt)}</dd>
      </dl>
    </div>
  );
}
