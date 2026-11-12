"use client";

import { Check, Package, Pencil, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Avatar } from "@/components/shared/field-label";
import { EmptyState, PageHeader } from "@/components/shared/page-header";
import { StatusDot } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/i18n/provider";
import { api, fetcher } from "@/lib/api";
import { formatPhone } from "@/lib/format";
import { orderStatusDot } from "@/lib/order-status";
import { cn } from "@/lib/utils";
import type { OrderDTO } from "@/types/api";

function OrderRow({ order, canEdit, onSaved }: { order: OrderDTO; canEdit: boolean; onSaved: () => void }) {
  const { t, fmt } = useI18n();
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState(order.status);
  const [eta, setEta] = useState(order.eta ?? "");

  async function save() {
    try {
      await api.patch(`/api/orders/${order.id}`, { status, eta: eta || null });
      toast.success(t("orders.updated", { order: order.orderNumber }));
      setEditing(false);
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <tr className="align-top transition-colors hover:bg-muted/50">
      <td className="px-3 py-2">
        <span dir="ltr" className="font-mono text-[13px] font-semibold">
          {order.orderNumber}
        </span>
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-2.5">
          <Avatar name={order.customerName} seed={order.customerPhone} />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium" dir="auto">{order.customerName}</div>
            <div dir="ltr" className="text-start font-mono text-[11px] text-muted-foreground">
              {formatPhone(order.customerPhone)}
            </div>
          </div>
        </div>
      </td>
      <td className="px-3 py-2 text-xs">
        {order.items.map((i) => (
          <div key={i.name} className="whitespace-nowrap" dir="auto">
            <span className="tabular text-muted-foreground">{i.qty} ×</span> {i.name}
          </div>
        ))}
      </td>
      <td className="tabular whitespace-nowrap px-3 py-2 text-end font-mono text-[13px]">
        {order.total} <span className="text-[11px] text-muted-foreground">{order.currency}</span>
      </td>
      <td className="px-3 py-2">
        {editing ? (
          <Input value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 min-w-40 text-xs" dir="ltr" />
        ) : (
          <span dir="auto" className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium", orderStatusDot(order.status).text)}>
            <StatusDot className={orderStatusDot(order.status).dot} />
            {order.status}
          </span>
        )}
      </td>
      <td className="px-3 py-2 text-xs" dir="auto">
        {editing ? <Input value={eta} onChange={(e) => setEta(e.target.value)} className="h-8 min-w-36 text-xs" dir="ltr" /> : (order.eta ?? "—")}
      </td>
      <td className="max-w-56 px-3 py-2 text-xs text-muted-foreground" dir="auto">{order.deliveryAddress}</td>
      <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{fmt.dateTime(order.placedAt)}</td>
      {canEdit && (
        <td className="px-3 py-2.5">
          {editing ? (
            <div className="flex gap-1">
              <Button size="icon-sm" aria-label={t("common.actions.save")} onClick={save}>
                <Check />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label={t("common.actions.cancel")} onClick={() => setEditing(false)}>
                <X />
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="icon-sm" aria-label={t("common.actions.edit")} onClick={() => setEditing(true)}>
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
  const { t } = useI18n();
  const { data, mutate } = useSWR<OrderDTO[]>("/api/orders", fetcher);
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data ?? [];
    const digits = q.replace(/\D/g, "");
    return (data ?? []).filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (digits.length > 2 && o.customerPhone.includes(digits)),
    );
  }, [data, query]);

  const cols = ["order", "customer", "items", "total", "status", "eta", "address", "placed"] as const;

  return (
    <div className="min-h-full">
      <PageHeader title={t("orders.title")} description={t("orders.description")} />
      <div className="space-y-3 p-5">
        <div className="flex items-center gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("orders.search")} className="h-8 bg-card ps-8" />
          </div>
          <span className="text-xs text-muted-foreground">{t("orders.count", { n: rows.length })}</span>
        </div>
        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-start text-[13px]">
              <thead className="border-b bg-muted/50 text-[11px] text-muted-foreground">
                <tr>
                  {cols.map((c) => (
                    <th key={c} className={cn("px-3 py-2 text-start font-medium", c === "total" && "text-end")}>
                      {t(`orders.columns.${c}`)}
                    </th>
                  ))}
                  {isManager && <th className="w-16" />}
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((o) => (
                  <OrderRow key={o.id} order={o} canEdit={isManager} onSaved={() => void mutate()} />
                ))}
              </tbody>
            </table>
          </div>
          {data && rows.length === 0 && <EmptyState icon={Package} title={t("orders.empty")} />}
        </div>
      </div>
    </div>
  );
}
