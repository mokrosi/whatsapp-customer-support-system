import "dotenv/config";

function bool(value: string | undefined, fallback: boolean) {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

export const env = {
  databaseUrl:
    process.env.DATABASE_URL ?? "postgres://support:support@localhost:5433/support_desk",
  sessionSecret: process.env.SESSION_SECRET ?? "dev-only-secret-change-me-please-32chars",
  port: Number(process.env.PORT ?? 3000),
  isProd: process.env.NODE_ENV === "production",
  /** Start the Baileys WhatsApp connection on boot. */
  whatsappEnabled: bool(process.env.WHATSAPP_ENABLED, true),
  /** Directory for Baileys auth state and downloaded media. */
  dataDir: process.env.DATA_DIR ?? "./data",
  /** Prototype-only: header dropdown to switch between staff profiles. */
  profileSwitcher: bool(process.env.ENABLE_PROFILE_SWITCHER, true),
  seedPassword: process.env.SEED_PASSWORD ?? "Support@2026",
  /** Optional AI defaults; values saved in Settings override these. */
  ai: {
    baseUrl: process.env.AI_BASE_URL ?? "",
    apiKey: process.env.AI_API_KEY ?? "",
    model: process.env.AI_MODEL ?? "",
  },
};
