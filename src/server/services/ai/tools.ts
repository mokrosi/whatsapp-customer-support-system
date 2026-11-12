import { KbModel } from "@/server/models/kb.model";
import { DEPARTMENT_SLUGS } from "@/types/domain";
import type { ToolDefinition } from "./providers";
import { listOrdersForPhone, lookupOrder } from "./order-lookup";

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: "search_knowledge_base",
    description:
      "Search the company knowledge base (hours, branches, delivery, returns, payments, warranty, contacts). Use before answering any company question.",
    parameters: {
      type: "object",
      properties: { query: { type: "string", description: "Short search keywords" } },
      required: ["query"],
    },
  },
  {
    name: "list_my_orders",
    description: "List orders registered to the customer's own WhatsApp number.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "lookup_order",
    description:
      "Look up one order by number. If the order belongs to another phone, the result asks for verification: ask the customer for the last 4 digits of the registered phone, then call again with phone_last4.",
    parameters: {
      type: "object",
      properties: {
        order_number: { type: "string", description: "e.g. ORD-1042 or 1042" },
        phone_last4: { type: "string", description: "Last 4 digits the customer typed, if provided" },
      },
      required: ["order_number"],
    },
  },
  {
    name: "escalate_to_human",
    description:
      "Hand the conversation to a human agent. Use when the customer asks for a person, is upset, complains, asks for a refund, or you cannot help.",
    parameters: {
      type: "object",
      properties: {
        reason: {
          type: "string",
          enum: ["customer_request", "complaint", "ai_unresolved"],
          description: "customer_request = asked for a human; complaint = anger/complaint/refund; ai_unresolved = you cannot help",
        },
        department: {
          type: "string",
          enum: [...DEPARTMENT_SLUGS],
          description: "orders = tracking/delivery; billing = invoices/payments/refunds; it = login/app/technical; general = unclear",
        },
        note: { type: "string", description: "One short sentence for the agent" },
      },
      required: ["reason", "department"],
    },
  },
  {
    name: "close_conversation",
    description: "The customer is satisfied and said goodbye/thanks. Sends a short goodbye and closes the chat.",
    parameters: {
      type: "object",
      properties: { goodbye: { type: "string", description: "Short goodbye message in the customer's language" } },
      required: ["goodbye"],
    },
  },
  {
    name: "send_reply",
    description: "Send your reply to the customer. This ends your turn.",
    parameters: {
      type: "object",
      properties: {
        message: { type: "string" },
        understood: {
          type: "boolean",
          description: "false if you did not understand or could not help with the request",
        },
      },
      required: ["message", "understood"],
    },
  },
];

export type ToolContext = {
  customerPhone: string;
  /** Recent customer text, used to confirm the model did not invent phone digits. */
  customerText: string;
};

/** Executes data tools. Control tools (escalate/close/send_reply) are handled by the agent loop. */
export async function runDataTool(name: string, args: Record<string, unknown>, ctx: ToolContext) {
  switch (name) {
    case "search_knowledge_base": {
      const hits = await KbModel.search(String(args.query ?? ""));
      return hits.length
        ? hits.map((h) => ({ title: h.title, content: h.content }))
        : { result: "No matching articles. Do not guess — offer to connect the customer with the team." };
    }
    case "list_my_orders": {
      const orders = await listOrdersForPhone(ctx.customerPhone);
      return orders.length ? orders : { result: "No orders registered to this WhatsApp number." };
    }
    case "lookup_order": {
      let last4 = args.phone_last4 ? String(args.phone_last4).replace(/\D/g, "") : null;
      // Only accept digits the customer actually typed.
      if (last4 && !ctx.customerText.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).includes(last4)) {
        last4 = null;
      }
      return lookupOrder(String(args.order_number ?? ""), ctx.customerPhone, last4);
    }
    default:
      return { error: `Unknown tool ${name}` };
  }
}
