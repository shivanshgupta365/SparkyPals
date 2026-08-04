import { readFile, writeFile, access, mkdir } from "node:fs/promises";
import path from "node:path";

import type { AppDatabase } from "@/types/backend";
import { serverConfig } from "@/lib/server/config";
import { getPool, hasDatabaseUrl } from "@/lib/server/db/client";

const DATA_DIRECTORY = path.join(process.cwd(), "data");
const DATABASE_PATH = path.join(DATA_DIRECTORY, "app-db.json");
const APP_STATE_KEY = "primary";

export async function ensureFileStore() {
  await mkdir(DATA_DIRECTORY, { recursive: true });
  try {
    await access(DATABASE_PATH);
  } catch {
    return false;
  }
  return true;
}

export async function readFileStoreRaw(): Promise<unknown> {
  const exists = await ensureFileStore();
  if (!exists) {
    return null;
  }
  const rawText = await readFile(DATABASE_PATH, "utf8");
  return JSON.parse(rawText) as unknown;
}

export async function writeFileStore(db: AppDatabase) {
  await mkdir(DATA_DIRECTORY, { recursive: true });
  await writeFile(DATABASE_PATH, `${JSON.stringify(db, null, 2)}\n`, "utf8");
}

async function ensurePostgresTable() {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_state (
      key text PRIMARY KEY,
      payload jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);
}

export async function readPostgresStoreRaw(): Promise<unknown | null> {
  await ensurePostgresTable();
  const pool = getPool();
  const result = await pool.query<{ payload: unknown }>(
    "SELECT payload FROM app_state WHERE key = $1 LIMIT 1",
    [APP_STATE_KEY],
  );
  return result.rows[0]?.payload ?? null;
}

export async function writePostgresStore(db: AppDatabase) {
  await ensurePostgresTable();
  const pool = getPool();
  await pool.query(
    `
      INSERT INTO app_state (key, payload, updated_at)
      VALUES ($1, $2::jsonb, now())
      ON CONFLICT (key)
      DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()
    `,
    [APP_STATE_KEY, JSON.stringify(db)],
  );
}

export function shouldUsePostgresStateStore() {
  return (
    serverConfig.dataBackend === "postgres" &&
    hasDatabaseUrl()
  );
}
