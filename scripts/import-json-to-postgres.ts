import { readFile } from "node:fs/promises";
import path from "node:path";

import { writePostgresStore } from "@/lib/server/persistence/app-state-store";
import type { AppDatabase } from "@/types/backend";

async function main() {
  const filePath = process.argv[2] ?? path.join(process.cwd(), "data", "app-db.json");
  const raw = await readFile(filePath, "utf8");
  const parsed = JSON.parse(raw) as AppDatabase;

  await writePostgresStore(parsed);
  console.log(`Imported JSON store into Postgres from ${filePath}`);
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
