/**
 * Custom Node server: Next.js + Socket.IO + Baileys WhatsApp + background jobs
 * in one long-running process. The WhatsApp socket must stay connected, so it
 * can never run inside a serverless/request-scoped handler.
 */
import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { env } from "@/server/config/env";
import { runMigrations } from "@/server/db/migrate";
import { seedIfEmpty } from "@/server/db/seed";
import { startScheduler } from "@/server/jobs/scheduler";
import { AuthService, readCookie, SESSION_COOKIE } from "@/server/services/auth.service";
import { setIO, type IO } from "@/server/services/realtime.service";
import { whatsappState } from "@/server/services/whatsapp/bridge";
import { ROOMS } from "@/types/realtime";

async function main() {
  await runMigrations();
  if (await seedIfEmpty()) console.log("[db] seeded demo data");

  const app = next({ dev: !env.isProd, hostname: "localhost", port: env.port });
  const handle = app.getRequestHandler();
  await app.prepare();

  const httpServer = createServer((req, res) => handle(req, res));

  const io: IO = new Server(httpServer, { path: "/socket.io", serveClient: false });
  io.use(async (socket, nextFn) => {
    const token = readCookie(socket.handshake.headers.cookie, SESSION_COOKIE);
    const user = await AuthService.sessionUser(token);
    if (!user) return nextFn(new Error("unauthorized"));
    socket.data.user = user;
    nextFn();
  });
  io.on("connection", (socket) => {
    const user = socket.data.user as { id: number; role: string };
    socket.join(ROOMS.staff);
    socket.join(ROOMS.user(user.id));
    socket.join(ROOMS.simulator);
    socket.emit("wa:state", whatsappState());
  });
  setIO(io);

  if (env.whatsappEnabled) {
    // Imported lazily so Baileys never loads when disabled.
    const { startWhatsApp } = await import("@/server/services/whatsapp/whatsapp.service");
    startWhatsApp().catch((err) => console.error("[whatsapp] failed to start", err));
  } else {
    console.log("[whatsapp] disabled (WHATSAPP_ENABLED=false)");
  }

  startScheduler();

  httpServer.listen(env.port, () => {
    console.log(`> Support desk ready on http://localhost:${env.port} (${env.isProd ? "production" : "development"})`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
