"use client";

import { Package } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { orderStatusTone } from "@/lib/order-status";
import type { OrderDTO } from "@/types/api";

/** Compact card for one order from the mock order system. */
export function OrderCard({ order }: { order: OrderDTO }) {
  const { t, fmt } = useI18n();
  return (
    <div className="rounded-xl border bg-background p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-mono text-[13px] font-semibold" dir="ltr">
          <Package className="size-3.5 text-primary" />
          {order.orderNumber}
        </span>
        <span className="tabular font-mono font-medium" dir="ltr">
          {order.total} {order.currency}
        </span>
      </div>
      <span
        className={cn(
          "mt-2 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
          orderStatusTone(order.status),
        )}
      >
        <bdi>{order.status}</bdi>
      </span>
      <ul className="mt-2 space-y-0.5 text-muted-foreground">
        {order.items.map((i) => (
          <li key={i.name} className="truncate" dir="auto">
            {i.qty} × {i.name}
          </li>
        ))}
      </ul>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t pt-2 text-[11px]">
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
