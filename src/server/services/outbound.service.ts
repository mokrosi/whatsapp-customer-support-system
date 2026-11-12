import { CustomerModel } from "@/server/models/customer.model";
import { MessageModel, toMessageDTO } from "@/server/models/message.model";
import { TicketModel } from "@/server/models/ticket.model";
import { UserModel } from "@/server/models/user.model";
import type { MessageMeta } from "@/server/db/schema";
import type { MessageDTO } from "@/types/api";
import type { MessageKind, SenderType } from "@/types/domain";
import { Realtime } from "./realtime.service";
import { gateway, phoneToJid, type InteractiveMenu } from "./whatsapp/bridge";

type SendInput = {
  ticketId: number;
  body: string;
  senderType: Exclude<SenderType, "customer">;
  senderUserId?: number | null;
  kind?: MessageKind;
  meta?: MessageMeta;
  /** Send as WhatsApp buttons/list; falls back to the plain `body` text if that fails. */
  interactive?: InteractiveMenu;
};

const preview = (s: string) => s.replace(/\s+/g, " ").slice(0, 140);

/**
 * Persist an outgoing message and (for public messages) deliver it to WhatsApp.
 * Simulated customers and a disconnected WhatsApp are recorded as "simulated".
 */
export async function postMessage(input: SendInput): Promise<MessageDTO> {
  const kind = input.kind ?? "message";
  const ticket = await TicketModel.findById(input.ticketId);
  if (!ticket) throw new Error(`Ticket ${input.ticketId} not found`);

  const isPublic = kind === "message";
  const row = (await MessageModel.insert({
    ticketId: input.ticketId,
    kind,
    senderType: input.senderType,
    senderUserId: input.senderUserId ?? null,
    body: input.body,
    meta: input.meta ?? null,
    deliveryStatus: isPublic ? "pending" : null,
  }))!;

  if (isPublic) {
    await TicketModel.update(input.ticketId, {
      lastMessageAt: row.createdAt,
      lastMessagePreview: preview(input.body),
    });
  }

  let deliveryStatus: string | null = row.deliveryStatus;
  if (isPublic) deliveryStatus = await deliver(ticket.customerId, input.body, row.id, input.interactive);

  const sender = input.senderUserId ? await UserModel.findById(input.senderUserId) : null;
  const dto = toMessageDTO({ ...row, deliveryStatus }, sender?.name);
  Realtime.message(dto);
  if (isPublic) void Realtime.ticket(input.ticketId);
  return dto;
}

async function deliver(customerId: number, body: string, messageId: number, interactive?: InteractiveMenu) {
  const customer = await CustomerModel.findById(customerId);
  const wa = gateway();
  let status = "simulated";
  let waId: string | null = null;

  if (customer && !customer.isSimulated && wa?.getState().status === "connected") {
    const jid = customer.waJid ?? phoneToJid(customer.phone);
    try {
      if (interactive) {
        try {
          waId = await wa.sendInteractive(jid, interactive);
        } catch (err) {
          console.warn("[whatsapp] interactive menu failed, sending text instead:", (err as Error).message);
          waId = await wa.sendText(jid, body);
        }
      } else {
        waId = await wa.sendText(jid, body);
      }
      status = "sent";
    } catch (err) {
      console.error("[whatsapp] send failed", err);
      status = "failed";
    }
  } else if (customer && !customer.isSimulated) {
    status = "failed"; // real customer but WhatsApp not connected
  }
  await MessageModel.update(messageId, { deliveryStatus: status, waMessageId: waId ?? undefined });
  return status;
}
