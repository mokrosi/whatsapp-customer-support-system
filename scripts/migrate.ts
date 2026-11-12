/** Apply pending migrations without starting the server. Usage: npm run db:migrate */
import { pool } from "@/server/db/client";
import { runMigrations } from "@/server/db/migrate";

runMigrations()
  .then(() => console.log("Migrations applied."))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
