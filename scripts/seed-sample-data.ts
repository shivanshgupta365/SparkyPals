import { readFile } from "node:fs/promises";
import path from "node:path";

import { writeFileStore, writePostgresStore } from "@/lib/server/persistence/app-state-store";
import { serverConfig } from "@/lib/server/config";
import type { AppDatabase } from "@/types/backend";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Sample seeding is disabled in production.");
  }

  const filePath = process.argv[2] ?? path.join(process.cwd(), "data", "app-db.json");
  const raw = await readFile(filePath, "utf8");
  const parsed = JSON.parse(raw) as AppDatabase;

  if (serverConfig.dataBackend === "postgres") {
    await writePostgresStore(parsed);
  } else {
    await writeFileStore(parsed);
  }

  console.log(`Seeded sample data from ${filePath} using ${serverConfig.dataBackend} backend`);
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
