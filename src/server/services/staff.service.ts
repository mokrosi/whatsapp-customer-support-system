import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db/client";
import { tickets } from "@/server/db/schema";
import { DepartmentModel } from "@/server/models/department.model";
import { TicketEventModel } from "@/server/models/ticket-event.model";
import { TicketModel } from "@/server/models/ticket.model";
import { UserModel } from "@/server/models/user.model";
import { DistributionService } from "./distribution.service";
import { postMessage } from "./outbound.service";
import { Realtime } from "./realtime.service";

export const StaffService = {
  /**
   * Suspend an account: they go offline, can no longer sign in (AuthService
   * rejects inactive users), and their open / on-hold chats return to the
   * department queue for colleagues to pick up.
   */
  async suspend(userId: number, actorId: number) {
    const user = await UserModel.findById(userId);
    if (!user) return { released: 0 };
    await UserModel.update(userId, { isActive: false });
    await UserModel.setStatus(userId, "offline");

    const held = await db
      .select()
      .from(tickets)
      .where(and(eq(tickets.assignedTo, userId), inArray(tickets.status, ["open", "on_hold"])));

    for (const t of held) {
      const dept = (t.departmentId && (await DepartmentModel.findById(t.departmentId))) || (await DepartmentModel.fallback());
      await TicketModel.update(t.id, {
        status: "queued",
        assignedTo: null,
        departmentId: dept.id,
        queuedAt: new Date(),
        holdReason: null,
        holdKeepAssigned: null,
      });
      await TicketEventModel.add(t.id, "reassigned", { from: userId, reason: "account_suspended" }, actorId);
      await postMessage({
        ticketId: t.id,
        body: `Reassigned to ${dept.name}: ${user.name}'s account was suspended`,
        senderType: "staff",
        senderUserId: actorId,
        kind: "internal_note",
        meta: { event: "reassigned", vars: { target: dept.name, note: `${user.name} — account suspended` } },
      });
      await Realtime.ticket(t.id);
    }

    Realtime.notify(userId, { title: "Your account was suspended" });
    await DistributionService.drainQueue();
    await Realtime.staff();
    return { released: held.length };
  },
};
