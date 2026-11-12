import type { NextRequest } from "next/server";
import { z } from "zod";
import { notFound } from "@/server/lib/errors";
import { intParam, parseBody, requireUser } from "@/server/lib/http";
import { CustomerModel } from "@/server/models/customer.model";
import { OrderModel } from "@/server/models/order.model";
import { TicketModel } from "@/server/models/ticket.model";
import { Realtime } from "@/server/services/realtime.service";
import type { CustomerProfile, CustomerSort } from "@/types/api";

const SORTS: CustomerSort[] = ["recent", "tickets", "name"];
const NameSchema = z.object({ name: z.string().trim().min(1, "Name is required").max(80, "Name is too long") });

/** Customer directory: everyone who has contacted the support number. */
export const CustomersController = {
  /** GET /api/customers?q=&sort=recent|tickets|name&limit=&offset= */
  async list(req: NextRequest) {
    await requireUser();
    const q = req.nextUrl.searchParams;
    const sort = SORTS.find((s) => s === q.get("sort")) ?? "recent";
    const search = q.get("q") ?? undefined;
    const [rows, total] = await Promise.all([
      CustomerModel.listWithStats({
        search,
        sort,
        limit: Math.min(Number(q.get("limit") ?? 25) || 25, 100),
        offset: Math.max(Number(q.get("offset") ?? 0) || 0, 0),
      }),
      CustomerModel.count(search),
    ]);
    return { rows, total };
  },

  async detail(_req: NextRequest, p: Record<string, string>): Promise<CustomerProfile> {
    await requireUser();
    const profile = await CustomerModel.profileStats(intParam(p.id));
    if (!profile) throw notFound("Customer not found");
    const [tickets, orders] = await Promise.all([
      TicketModel.list({ customerId: profile.id, limit: 200 }),
      OrderModel.listByPhone(profile.phone),
    ]);
    return { ...profile, tickets, orders };
  },

  /** Any staff member can correct a customer's display name. */
  async rename(req: NextRequest, p: Record<string, string>) {
    await requireUser();
    const id = intParam(p.id);
    const { name } = await parseBody(req, NameSchema);
    const row = await CustomerModel.updateName(id, name);
    if (!row) throw notFound("Customer not found");
    // Open tickets show the customer name in inbox lists — push the change.
    const open = await TicketModel.findActiveByCustomer(id);
    if (open) await Realtime.ticket(open.id);
    return { id: row.id, name: row.name };
  },
};
