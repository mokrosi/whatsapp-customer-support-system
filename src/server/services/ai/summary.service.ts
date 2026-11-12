import { MessageModel } from "@/server/models/message.model";
import { DEPARTMENT_SLUGS, ESCALATION_LABELS, type DepartmentSlug, type EscalationReason } from "@/types/domain";
import type { HandoffSummaryDTO } from "@/types/api";
import { SettingsService } from "../settings.service";
import { extractOrderNumber, guessDepartment } from "./intent";
import { getProvider } from "./providers";

export type Handoff = HandoffSummaryDTO & { department: DepartmentSlug };

/**
 * Builds the 3-line handoff note pinned to the ticket at escalation:
 * what the customer wants, their order number, and why it escalated.
 */
export async function buildHandoff(ticketId: number, reason: EscalationReason, note?: string): Promise<Handoff> {
  const history = await MessageModel.recentConversation(ticketId, 30);
  const customerText = history
    .filter((m) => m.senderType === "customer")
    .map((m) => m.body || (m.mediaType ? `[${m.mediaType}]` : ""))
    .join("\n");
  const reasonText = note ? `${ESCALATION_LABELS[reason]} — ${note}` : ESCALATION_LABELS[reason];

  const heuristic: Handoff = {
    wants: summarizeHeuristic(customerText),
    orderNumber: extractOrderNumber(customerText),
    reason: reasonText,
    department: guessDepartment(customerText),
  };

  const { ai } = await SettingsService.get();
  const provider = ai.killSwitch ? null : getProvider(ai);
  if (!provider || !customerText.trim()) return heuristic;

  const transcript = history
    .map((m) => `${m.senderType.toUpperCase()}: ${m.body || (m.mediaType ? `[${m.mediaType}]` : "")}`)
    .join("\n");

  try {
    const res = await provider.chat({
      temperature: 0,
      maxTokens: 300,
      messages: [
        {
          role: "system",
          content:
            "You write handoff notes for support agents. Reply with JSON only, no prose: " +
            '{"wants": string (one short sentence in English: what the customer wants), ' +
            '"orderNumber": string|null (e.g. "ORD-1042"), ' +
            `"department": one of ${JSON.stringify(DEPARTMENT_SLUGS)} ` +
            '(orders = tracking/delivery/address, billing = invoices/payments/refunds, it = login/app/technical, general = unclear)}',
        },
        { role: "user", content: transcript.slice(-6000) },
      ],
    });
    const json = parseJsonObject(res.content);
    if (!json) return heuristic;
    const dept = String(json.department ?? "");
    return {
      wants: typeof json.wants === "string" && json.wants ? json.wants : heuristic.wants,
      orderNumber:
        typeof json.orderNumber === "string" && json.orderNumber ? json.orderNumber : heuristic.orderNumber,
      reason: reasonText,
      department: (DEPARTMENT_SLUGS as readonly string[]).includes(dept)
        ? (dept as DepartmentSlug)
        : heuristic.department,
    };
  } catch (err) {
    console.error("[ai] handoff summary failed", err);
    return heuristic;
  }
}

function summarizeHeuristic(text: string) {
  const lines = text.split("\n").filter(Boolean);
  if (!lines.length) return "No text messages (media only).";
  const last = lines.slice(-2).join(" / ");
  return last.length > 160 ? last.slice(0, 157) + "…" : last;
}

export function parseJsonObject(s: string | null): Record<string, unknown> | null {
  if (!s) return null;
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch {
    return null;
  }
}
