import { db } from "@/server/db/client";
import { settings } from "@/server/db/schema";

export const SettingModel = {
  async all(): Promise<Record<string, unknown>> {
    const rows = await db.select().from(settings);
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  },

  async set(key: string, value: unknown) {
    await db
      .insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
  },
};
