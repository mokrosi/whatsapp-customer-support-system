import type { WhatsAppState } from "@/types/api";

/**
 * The Baileys socket lives in the long-running custom server process
 * (see whatsapp.service.ts, loaded only by server.ts). Next.js route handlers
 * run in the same process but in a separate module graph, so they talk to it
 * through this small interface stored on globalThis — never importing Baileys.
 */
export interface WhatsAppGateway {
  getState(): WhatsAppState;
  /** Returns the WhatsApp message id of the sent message. */
  sendText(jid: string, text: string): Promise<string | null>;
  logout(): Promise<void>;
  restart(): Promise<void>;
}

const g = globalThis as unknown as { __wa?: WhatsAppGateway };

export function registerGateway(gateway: WhatsAppGateway) {
  g.__wa = gateway;
}

export function gateway(): WhatsAppGateway | undefined {
  return g.__wa;
}

export function whatsappState(): WhatsAppState {
  return (
    g.__wa?.getState() ?? {
      status: "disabled",
      qrDataUrl: null,
      me: null,
      lastError: "WhatsApp service is not running (WHATSAPP_ENABLED=false or server not started via server.ts).",
      updatedAt: new Date().toISOString(),
    }
  );
}

export function phoneToJid(phone: string) {
  return `${phone.replace(/\D/g, "")}@s.whatsapp.net`;
}
