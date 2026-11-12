"use client";

import { Check, Pencil, X } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel } from "@/components/shared/page-header";
import { useSession } from "@/hooks/use-session";
import { api, fetcher } from "@/lib/api";
import { dateTime, formatPhone } from "@/lib/format";
import type { OrderDTO } from "@/types/api";

function EditableRow({ order, canEdit, onSaved }: { order: OrderDTO; canEdit: boolean; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState(order.status);
  const [eta, setEta] = useState(order.eta ?? "");

  async function save() {
    try {
      await api.patch(`/api/orders/${order.id}`, { status, eta: eta || null });
      toast.success(`${order.orderNumber} updated`);
      setEditing(false);
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <tr className="align-top hover:bg-muted/50">
      <td className="px-3 py-2 font-mono text-xs font-semibold">{order.orderNumber}</td>
      <td className="px-3 py-2">
        <div>{order.customerName}</div>
        <div className="font-mono text-[11px] text-muted-foreground">{formatPhone(order.customerPhone)}</div>
      </td>
      <td className="px-3 py-2 text-xs">
        {order.items.map((i) => (
          <div key={i.name}>
            {i.qty} × {i.name}
          </div>
        ))}
      </td>
      <td className="tabular px-3 py-2 text-right font-mono text-xs">
        {order.total} {order.currency}
      </td>
      <td className="px-3 py-2">
        {editing ? (
          <Input value={status} onChange={(e) => setStatus(e.target.value)} className="h-7 text-xs" />
        ) : (
          <span className="inline-block rounded-[2px] border border-foreground px-1 text-[10px] font-semibold uppercase tracking-wide">
            {order.status}
          </span>
        )}
      </td>
      <td className="px-3 py-2 text-xs">
        {editing ? <Input value={eta} onChange={(e) => setEta(e.target.value)} className="h-7 text-xs" /> : (order.eta ?? "—")}
      </td>
      <td className="px-3 py-2 text-xs text-muted-foreground">{order.deliveryAddress}</td>
      <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">{dateTime(order.placedAt)}</td>
      {canEdit && (
        <td className="px-2 py-1.5">
          {editing ? (
            <div className="flex gap-1">
              <Button size="icon-sm" aria-label="Save" onClick={save}>
                <Check />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Cancel" onClick={() => setEditing(false)}>
                <X />
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="icon-sm" aria-label={`Edit ${order.orderNumber}`} onClick={() => setEditing(true)}>
              <Pencil />
            </Button>
          )}
        </td>
      )}
    </tr>
  );
}

/** Mock order system used by the AI for order lookups. */
export function OrdersTable() {
  const { isManager } = useSession();
  const { data, mutate } = useSWR<OrderDTO[]>("/api/orders", fetcher);
  return (
    <div>
      <PageHeader
        title="Mock Order System"
        description="Sample orders the AI can look up. Details are only shared with the WhatsApp number on the order, or after the customer confirms its last 4 digits."
      />
      <div className="p-5">
        <Panel title={`Orders (${data?.length ?? 0})`} bodyClassName="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-[13px]">
            <thead className="border-b text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">Order</th>
                <th className="px-3 py-2 font-semibold">Customer</th>
                <th className="px-3 py-2 font-semibold">Items</th>
                <th className="px-3 py-2 text-right font-semibold">Total</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 font-semibold">ETA</th>
                <th className="px-3 py-2 font-semibold">Address</th>
                <th className="px-3 py-2 font-semibold">Placed</th>
                {isManager && <th className="w-16" />}
              </tr>
            </thead>
            <tbody className="divide-y">
              {data?.map((o) => (
                <EditableRow key={o.id} order={o} canEdit={isManager} onSaved={() => void mutate()} />
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
    </div>
  );
}
