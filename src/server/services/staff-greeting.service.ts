import { CustomerModel } from "@/server/models/customer.model";
import { MessageModel } from "@/server/models/message.model";
import { TicketModel } from "@/server/models/ticket.model";
import { UserModel } from "@/server/models/user.model";
import { fillStaffTemplate } from "@/lib/templates";
import { postMessage } from "./outbound.service";
import { detectLang, SettingsService } from "./settings.service";

/**
 * When a chat becomes a staff member's (take over, claim, transfer, auto-assign)
 * and Settings → Customer messages → Staff greeting is "Send automatically",
 * greet the customer in their language on that staff member's behalf.
 * ("Suggest" mode is handled in the inbox UI.)
 */
export async function greetOnAssign(ticketId: number, userId: number) {
  try {
    const settings = await SettingsService.get();
    if (settings.messaging.staffGreetingMode !== "auto") return;

    const ticket = await TicketModel.findById(ticketId);
    if (!ticket || ticket.status !== "open" || ticket.assignedTo !== userId) return;
    const since = ticket.assignedAt ?? new Date(Date.now() - 60_000);
    if (await MessageModel.staffWroteSince(ticketId, userId, since)) return;

    const [user, customer, recent] = await Promise.all([
      UserModel.findById(userId),
      CustomerModel.findById(ticket.customerId),
      MessageModel.recentConversation(ticketId, 10),
    ]);
    if (!user) return;
    const lastCustomer = [...recent].reverse().find((m) => m.senderType === "customer" && m.body);
    const lang = ticket.botState?.lang ?? detectLang(lastCustomer?.body);
    const template =
      lang === "ar" && settings.messaging.staffGreetingAr.trim()
        ? settings.messaging.staffGreetingAr
        : settings.messaging.staffGreeting;

    await postMessage({
      ticketId,
      senderType: "staff",
      senderUserId: userId,
      body: fillStaffTemplate(template, {
        customer: customer?.name,
        agent: user.name,
        company: settings.messaging.companyName,
        ticket: ticketId,
      }),
    });
  } catch (err) {
    console.error("[greeting] failed", err);
  }
}
