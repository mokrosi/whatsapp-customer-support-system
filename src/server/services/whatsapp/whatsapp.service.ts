/**
 * Baileys (WhatsApp Web multi-device) connection.
 * Loaded ONLY by server.ts — it needs a permanent socket, so it can never live
 * inside a request handler. Route handlers use ./bridge.ts instead.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  generateWAMessageFromContent,
  getContentType,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  isJidStatusBroadcast,
  isLidUser,
  jidNormalizedUser,
  normalizeMessageContent,
  useMultiFileAuthState as loadMultiFileAuthState, // not a React hook
  type WAMessage,
  type WASocket,
} from "baileys";
import pino from "pino";
import QRCode from "qrcode";
import { env } from "@/server/config/env";
import type { WhatsAppState } from "@/types/api";
import type { MediaType } from "@/types/domain";
import { handleIncoming } from "../incoming.service";
import { Realtime } from "../realtime.service";
import { registerGateway, type InteractiveMenu, type WhatsAppGateway } from "./bridge";

const AUTH_DIR = path.resolve(env.dataDir, "wa-auth");
export const MEDIA_DIR = path.resolve(env.dataDir, "media");

const logger = pino({ level: process.env.BAILEYS_LOG_LEVEL ?? "warn" });

class WhatsAppConnection implements WhatsAppGateway {
  private sock: WASocket | null = null;
  private retries = 0;
  private state: WhatsAppState = {
    status: "connecting",
    qrDataUrl: null,
    me: null,
    lastError: null,
    updatedAt: new Date().toISOString(),
  };

  getState() {
    return this.state;
  }

  private setState(patch: Partial<WhatsAppState>) {
    this.state = { ...this.state, ...patch, updatedAt: new Date().toISOString() };
    Realtime.whatsapp(this.state);
  }

  async start() {
    await mkdir(AUTH_DIR, { recursive: true });
    await mkdir(MEDIA_DIR, { recursive: true });
    const { state, saveCreds } = await loadMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));

    this.setState({ status: "connecting", qrDataUrl: null, lastError: null });
    const sock = makeWASocket({
      auth: state,
      version,
      logger,
      browser: Browsers.ubuntu("Support Desk"),
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });
    this.sock = sock;

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (u) => {
      if (u.qr) {
        const qrDataUrl = await QRCode.toDataURL(u.qr, { margin: 1, width: 280 });
        this.setState({ status: "qr", qrDataUrl });
      }
      if (u.connection === "open") {
        this.retries = 0;
        this.setState({
          status: "connected",
          qrDataUrl: null,
          lastError: null,
          me: sock.user ? { id: jidNormalizedUser(sock.user.id), name: sock.user.name ?? null } : null,
        });
        console.log("[whatsapp] connected as", sock.user?.id);
      }
      if (u.connection === "close") {
        if (this.sock !== sock) return; // replaced by restart()/logout()
        const code = (u.lastDisconnect?.error as { output?: { statusCode?: number } })?.output?.statusCode;
        const loggedOut = code === DisconnectReason.loggedOut;
        this.setState({
          status: "disconnected",
          qrDataUrl: null,
          lastError: u.lastDisconnect?.error?.message ?? null,
        });
        if (loggedOut) {
          // Session revoked from the phone — wipe credentials and show a fresh QR.
          await rm(AUTH_DIR, { recursive: true, force: true });
          this.me = null;
          setTimeout(() => void this.start(), 1000);
        } else {
          const delay = Math.min(30_000, 1000 * 2 ** this.retries++);
          setTimeout(() => void this.start(), delay);
        }
      }
    });

    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify") return;
      for (const m of messages) {
        try {
          await this.onMessage(m);
        } catch (err) {
          console.error("[whatsapp] failed to handle message", err);
        }
      }
    });
  }

  private set me(v: WhatsAppState["me"]) {
    this.state.me = v;
  }

  private async resolvePhoneJid(m: WAMessage) {
    const jid = m.key.remoteJid!;
    if (!isLidUser(jid)) return jid;
    // WhatsApp now addresses many chats by LID; map back to the phone number.
    if (m.key.remoteJidAlt) return m.key.remoteJidAlt;
    const pn = await this.sock?.signalRepository.lidMapping.getPNForLID(jid).catch(() => null);
    return pn ?? jid;
  }

  private async onMessage(m: WAMessage) {
    const jid = m.key.remoteJid;
    if (!jid || m.key.fromMe || !m.message || !m.key.id) return;
    if (isJidGroup(jid) || isJidBroadcast(jid) || isJidStatusBroadcast(jid) || isJidNewsletter(jid)) return;

    const content = normalizeMessageContent(m.message);
    const type = getContentType(content);
    if (!content || !type || type === "protocolMessage" || type === "reactionMessage") return;

    const phoneJid = jidNormalizedUser(await this.resolvePhoneJid(m));
    const phone = phoneJid.split("@")[0].split(":")[0];

    let body = content.conversation ?? content.extendedTextMessage?.text ?? "";
    let mediaType: MediaType | null = null;
    let mime: string | null = null;

    const mediaMap: Partial<Record<string, MediaType>> = {
      audioMessage: "audio",
      imageMessage: "image",
      videoMessage: "video",
      documentMessage: "document",
      stickerMessage: "sticker",
    };
    if (type in mediaMap) {
      mediaType = mediaMap[type]!;
      const media = content[type as "imageMessage"] as { caption?: string | null; mimetype?: string | null };
      body = media?.caption ?? "";
      mime = media?.mimetype ?? null;
    } else if (!body) {
      // A tap on an interactive button / list row: use the option id as the text.
      body = interactiveReplyId(content) ?? `[${type.replace(/Message$/, "")}]`;
    }

    let mediaPath: string | null = null;
    if (mediaType && mediaType !== "sticker") {
      try {
        const buf = await downloadMediaMessage(m, "buffer", {}, {
          logger,
          reuploadRequest: this.sock!.updateMediaMessage,
        });
        const ext = (mime?.split("/")[1] ?? "bin").split(";")[0];
        const file = `${m.key.id}.${ext}`;
        await writeFile(path.join(MEDIA_DIR, file), buf);
        mediaPath = file;
      } catch (err) {
        console.error("[whatsapp] media download failed", err);
      }
    }

    await handleIncoming({
      phone,
      name: m.pushName ?? null,
      waJid: phoneJid,
      waMessageId: m.key.id,
      body,
      mediaType,
      mediaPath,
      mediaMime: mime,
      at: m.messageTimestamp ? new Date(Number(m.messageTimestamp) * 1000) : new Date(),
    });
  }

  async sendInteractive(jid: string, menu: InteractiveMenu) {
    if (!this.sock?.user || this.state.status !== "connected") throw new Error("WhatsApp is not connected");
    const buttons =
      menu.options.length <= 3
        ? menu.options.map((o) => ({
            name: "quick_reply",
            buttonParamsJson: JSON.stringify({ display_text: o.title.slice(0, 20), id: o.id }),
          }))
        : [
            {
              name: "single_select",
              buttonParamsJson: JSON.stringify({
                title: menu.buttonText.slice(0, 20),
                sections: [
                  {
                    title: (menu.sectionTitle ?? menu.buttonText).slice(0, 24),
                    rows: menu.options.slice(0, 10).map((o) => ({
                      header: "",
                      title: o.title.slice(0, 24),
                      description: (o.description ?? "").slice(0, 72),
                      id: o.id,
                    })),
                  },
                ],
              }),
            },
          ];

    const msg = generateWAMessageFromContent(
      jid,
      {
        viewOnceMessage: {
          message: {
            messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
            interactiveMessage: {
              header: { title: "", hasMediaAttachment: false },
              body: { text: menu.body },
              footer: menu.footer ? { text: menu.footer } : undefined,
              nativeFlowMessage: { buttons, messageParamsJson: "", messageVersion: 1 },
            },
          },
        },
      },
      { userJid: this.sock.user.id },
    );
    // The "biz → interactive → native_flow" node tells WhatsApp to render the buttons.
    await this.sock.relayMessage(jid, msg.message!, {
      messageId: msg.key.id!,
      additionalNodes: [
        {
          tag: "biz",
          attrs: {},
          content: [
            {
              tag: "interactive",
              attrs: { type: "native_flow", v: "1" },
              content: [{ tag: "native_flow", attrs: { v: "9", name: "mixed" } }],
            },
          ],
        },
      ],
    });
    return msg.key.id ?? null;
  }

  async sendText(jid: string, text: string) {
    if (!this.sock || this.state.status !== "connected") throw new Error("WhatsApp is not connected");
    const sent = await this.sock.sendMessage(jid, { text });
    return sent?.key.id ?? null;
  }

  async logout() {
    const old = this.sock;
    this.sock = null;
    try {
      await old?.logout();
    } catch {
      /* already closed */
    }
    await rm(AUTH_DIR, { recursive: true, force: true });
    this.state.me = null;
    await this.start();
  }

  async restart() {
    const old = this.sock;
    this.sock = null;
    old?.end(undefined);
    await this.start();
  }
}

/** Option id from a tapped native-flow button, list row or legacy button. */
function interactiveReplyId(content: NonNullable<WAMessage["message"]>): string | null {
  const flow = content.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
  if (flow) {
    try {
      const params = JSON.parse(flow) as { id?: string; selectedRowId?: string };
      if (params.id || params.selectedRowId) return String(params.id ?? params.selectedRowId);
    } catch {
      /* fall through */
    }
  }
  return (
    content.listResponseMessage?.singleSelectReply?.selectedRowId ??
    content.buttonsResponseMessage?.selectedButtonId ??
    content.templateButtonReplyMessage?.selectedId ??
    content.interactiveResponseMessage?.body?.text ??
    null
  );
}

export async function startWhatsApp() {
  const conn = new WhatsAppConnection();
  registerGateway(conn);
  await conn.start();
  return conn;
}
