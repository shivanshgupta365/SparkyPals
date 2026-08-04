import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

import { serverConfig } from "@/lib/server/config";

let pool: Pool | null = null;
let dbClient: ReturnType<typeof drizzle> | null = null;

export function hasDatabaseUrl() {
  return Boolean(serverConfig.databaseUrl);
}
export function getPool() {
  if (!serverConfig.databaseUrl) {
    throw new Error("DATABASE_URL is required for PostgreSQL mode.");
  }

  if (!pool) {
    pool = new Pool({
      connectionString: serverConfig.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
    });
  }

  return pool;
}

export function getDb() {
  if (!dbClient) {
    dbClient = drizzle(getPool());
  }
  return dbClient;
}
