import { TicketModel } from "@/server/models/ticket.model";
import { DistributionService } from "@/server/services/distribution.service";
import { SettingsService } from "@/server/services/settings.service";
import { TicketService } from "@/server/services/ticket.service";

const EVERY_MS = 60_000;

/** Close bot conversations that went quiet — they count as "solved by AI". */
async function autoCloseIdleBotChats() {
  const { ai } = await SettingsService.get();
  if (!ai.idleCloseMinutes) return;
  const before = new Date(Date.now() - ai.idleCloseMinutes * 60_000);
  const idle = await TicketModel.listBotActiveIdleSince(before);
  for (const t of idle) {
    await TicketService.close(t.id, null, { sendClosingMessage: false });
  }
}

/** Safety net: hand queued tickets to anyone who has free capacity. */
async function drainQueues() {
  await DistributionService.drainQueue();
}

export function startScheduler() {
  const tick = async () => {
    for (const job of [autoCloseIdleBotChats, drainQueues]) {
      try {
        await job();
      } catch (err) {
        console.error(`[jobs] ${job.name} failed`, err);
      }
    }
  };
  const timer = setInterval(tick, EVERY_MS);
  timer.unref();
  return () => clearInterval(timer);
}
