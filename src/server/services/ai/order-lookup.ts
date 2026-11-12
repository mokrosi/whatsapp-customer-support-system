import { normalizePhone } from "@/server/models/customer.model";
import { OrderModel, toOrderDTO, type OrderRow } from "@/server/models/order.model";

export type OrderLookupResult =
  | { status: "found"; order: ReturnType<typeof publicOrder> }
  | { status: "not_found"; orderNumber: string }
  | { status: "verification_required"; orderNumber: string }
  | { status: "verification_failed"; orderNumber: string };

/** Only the fields the bot may tell the customer. */
function publicOrder(o: OrderRow) {
  const dto = toOrderDTO(o);
  return {
    orderNumber: dto.orderNumber,
    customerName: dto.customerName,
    status: dto.status,
    eta: dto.eta,
    items: dto.items.map((i) => `${i.qty} x ${i.name}`),
    total: `${dto.total} ${dto.currency}`,
    deliveryArea: dto.deliveryAddress?.split(",").slice(-2).join(",").trim() ?? null,
  };
}

/**
 * Identity rule: details are shared only when the WhatsApp number matches the
 * order's registered phone, or the customer supplies the registered number's
 * last 4 digits.
 */
export async function lookupOrder(
  orderNumber: string,
  customerPhone: string,
  last4?: string | null,
): Promise<OrderLookupResult> {
  const order = await OrderModel.findByNumber(orderNumber);
  if (!order) return { status: "not_found", orderNumber };

  if (normalizePhone(order.customerPhone) === normalizePhone(customerPhone)) {
    return { status: "found", order: publicOrder(order) };
  }
  if (!last4) return { status: "verification_required", orderNumber: order.orderNumber };
  if (order.customerPhone.slice(-4) === last4.replace(/\D/g, "")) {
    return { status: "found", order: publicOrder(order) };
  }
  return { status: "verification_failed", orderNumber: order.orderNumber };
}

export async function listOrdersForPhone(phone: string) {
  const orders = await OrderModel.listByPhone(phone);
  return orders.map((o) => ({ orderNumber: o.orderNumber, status: o.status, eta: o.eta }));
}
