/** Drops all tables and re-runs migrations + seed. Usage: npm run db:reset */
import { sql } from "drizzle-orm";
import { db, pool } from "@/server/db/client";
import { runMigrations } from "@/server/db/migrate";
import { seedIfEmpty } from "@/server/db/seed";

async function main() {
  await db.execute(sql`drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;`);
  await runMigrations();
  await seedIfEmpty();
  console.log("Database reset and seeded.");
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
