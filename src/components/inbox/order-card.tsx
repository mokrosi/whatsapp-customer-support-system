import { dateTime } from "@/lib/format";
import type { OrderDTO } from "@/types/api";

/** Compact card for one order from the mock order system. */
export function OrderCard({ order }: { order: OrderDTO }) {
  return (
    <div className="rounded-sm border p-2.5 text-xs">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono font-semibold">{order.orderNumber}</span>
        <span className="tabular font-mono">
          {order.total} {order.currency}
        </span>
      </div>
      <div className="mt-1 inline-block rounded-[2px] border border-foreground px-1 text-[10px] font-semibold uppercase tracking-wide">
        {order.status}
      </div>
      <ul className="mt-1.5 space-y-0.5 text-muted-foreground">
        {order.items.map((i) => (
          <li key={i.name} className="flex justify-between gap-2">
            <span className="truncate">
              {i.qty} × {i.name}
            </span>
          </li>
        ))}
      </ul>
      <dl className="mt-1.5 grid grid-cols-[48px_1fr] gap-x-2 gap-y-0.5 text-[11px]">
        {order.eta && (
          <>
            <dt className="text-muted-foreground">ETA</dt>
            <dd>{order.eta}</dd>
          </>
        )}
        {order.deliveryAddress && (
          <>
            <dt className="text-muted-foreground">Address</dt>
            <dd>{order.deliveryAddress}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Placed</dt>
        <dd>{dateTime(order.placedAt)}</dd>
      </dl>
    </div>
  );
}
