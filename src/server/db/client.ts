import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/server/config/env";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;

// The custom server and the Next.js bundle load this module separately;
// keep a single pool per process on globalThis.
const g = globalThis as unknown as { __pgPool?: Pool; __db?: DB };

export const pool = g.__pgPool ?? new Pool({ connectionString: env.databaseUrl, max: 10 });
export const db: DB = g.__db ?? drizzle(pool, { schema });

g.__pgPool = pool;
g.__db = db;

export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export type Executor = DB | Tx;

export { schema };
