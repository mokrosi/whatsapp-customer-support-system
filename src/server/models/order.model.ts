import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { orders } from "@/server/db/schema";
import type { OrderDTO } from "@/types/api";
import { normalizePhone } from "./customer.model";

export type OrderRow = typeof orders.$inferSelect;

export function toOrderDTO(o: OrderRow): OrderDTO {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    customerPhone: o.customerPhone,
    customerName: o.customerName,
    items: o.items,
    total: o.total,
    currency: o.currency,
    status: o.status,
    deliveryAddress: o.deliveryAddress,
    eta: o.eta,
    placedAt: o.placedAt.toISOString(),
  };
}

/** Normalise "ord 1042", "#1042", "ORD-1042" → "ORD-1042". */
export function normalizeOrderNumber(raw: string) {
  const digits = raw.replace(/\D/g, "");
  return digits ? `ORD-${digits}` : raw.trim().toUpperCase();
}

export const OrderModel = {
  async list(): Promise<OrderDTO[]> {
    const rows = await db.select().from(orders).orderBy(asc(orders.orderNumber));
    return rows.map(toOrderDTO);
  },

  async findByNumber(orderNumber: string) {
    const normalized = normalizeOrderNumber(orderNumber);
    return db.query.orders.findFirst({
      where: sql`upper(${orders.orderNumber}) = ${normalized}`,
    });
  },

  async listByPhone(phone: string): Promise<OrderDTO[]> {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.customerPhone, normalizePhone(phone)))
      .orderBy(desc(orders.placedAt));
    return rows.map(toOrderDTO);
  },

  async update(id: number, patch: Partial<Pick<OrderRow, "status" | "eta" | "deliveryAddress">>) {
    const [row] = await db.update(orders).set(patch).where(eq(orders.id, id)).returning();
    return row;
  },
};
