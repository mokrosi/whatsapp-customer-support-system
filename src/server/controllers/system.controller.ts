import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { env } from "@/server/config/env";
import { badRequest, notFound } from "@/server/lib/errors";
import { intParam, MANAGERS, requireUser } from "@/server/lib/http";
import { CustomerModel, normalizePhone } from "@/server/models/customer.model";
import { MessageModel } from "@/server/models/message.model";
import { TicketModel } from "@/server/models/ticket.model";
import { DashboardService } from "@/server/services/dashboard.service";
import { handleIncoming } from "@/server/services/incoming.service";
import { TicketService } from "@/server/services/ticket.service";
import type { MediaType } from "@/types/domain";

const MEDIA_DIR = path.resolve(env.dataDir, "media");

const SimSchema = z.object({
  phone: z.string().min(8, "Phone number is too short"),
  name: z.string().optional(),
  body: z.string().max(4000).default(""),
});

function mediaTypeFromMime(mime: string): MediaType {
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  return "document";
}

export const SystemController = {
  async dashboard() {
    await requireUser(MANAGERS);
    return DashboardService.summary();
  },

  /** Stream a stored WhatsApp media file (voice notes, images). */
  async media(_req: NextRequest, p: Record<string, string>) {
    const user = await requireUser();
    const message = await MessageModel.findById(intParam(p.id));
    if (!message?.mediaPath) throw notFound();
    const ticket = await TicketModel.findById(message.ticketId);
    if (!ticket || !TicketService.canView(user, ticket)) throw notFound();
    const file = path.join(MEDIA_DIR, path.basename(message.mediaPath));
    const data = await readFile(file).catch(() => null);
    if (!data) throw notFound("Media file missing");
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": message.mediaMime?.split(";")[0] ?? "application/octet-stream",
        "Cache-Control": "private, max-age=86400",
      },
    });
  },

  // ── Customer simulator (test the full flow without a phone) ──
  async simulatorCustomers() {
    await requireUser();
    const list = await CustomerModel.listSimulated();
    return list.map((c) => ({ id: c.id, phone: c.phone, name: c.name }));
  },

  async simulatorConversation(req: NextRequest) {
    await requireUser();
    const phone = normalizePhone(req.nextUrl.searchParams.get("phone") ?? "");
    const customer = await CustomerModel.findByPhone(phone);
    if (!customer) return { ticket: null, messages: [] };
    const active =
      (await TicketModel.findActiveByCustomer(customer.id)) ?? (await TicketModel.findLatestByCustomer(customer.id));
    if (!active) return { ticket: null, messages: [] };
    const messages = (await MessageModel.listByTicket(active.id)).filter((m) => m.kind === "message");
    return { ticket: { id: active.id, status: active.status }, messages };
  },

  /** Accepts JSON {phone,name,body} or multipart with a `file` (voice note / image). */
  async simulatorSend(req: NextRequest) {
    await requireUser();
    let input: z.infer<typeof SimSchema>;
    let media: { type: MediaType; path: string; mime: string } | null = null;

    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await req.formData();
      input = SimSchema.parse({
        phone: form.get("phone"),
        name: form.get("name") || undefined,
        body: form.get("body") || "",
      });
      const file = form.get("file");
      if (file instanceof File && file.size > 0) {
        if (file.size > 16 * 1024 * 1024) throw badRequest("File too large (16 MB max)");
        const mime = file.type || "application/octet-stream";
        const ext = (mime.split("/")[1] ?? "bin").split(";")[0];
        const name = `sim-${randomUUID()}.${ext}`;
        await mkdir(MEDIA_DIR, { recursive: true });
        await writeFile(path.join(MEDIA_DIR, name), Buffer.from(await file.arrayBuffer()));
        media = { type: mediaTypeFromMime(mime), path: name, mime };
      }
    } else {
      input = SimSchema.parse(await req.json());
    }
    if (!input.body.trim() && !media) throw badRequest("Type a message or attach a file");

    return handleIncoming({
      phone: input.phone,
      name: input.name ?? null,
      waMessageId: `sim-${randomUUID()}`,
      body: input.body.trim(),
      mediaType: media?.type ?? null,
      mediaPath: media?.path ?? null,
      mediaMime: media?.mime ?? null,
      simulated: true,
    });
  },
};
