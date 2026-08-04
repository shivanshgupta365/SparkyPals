import { NextResponse } from "next/server";

import { getPool, hasDatabaseUrl } from "@/lib/server/db/client";
import { getRedis } from "@/lib/server/queue/redis";

export async function GET() {
  const checks = {
    database: {
      enabled: hasDatabaseUrl(),
      ok: true,
    },
    redis: {
      enabled: Boolean(getRedis()),
      ok: true,
    },
  };

  if (checks.database.enabled) {
    try {
      const pool = getPool();
      await pool.query("SELECT 1");
    } catch {
      checks.database.ok = false;
    }
  }

  if (checks.redis.enabled) {
    try {
      const redis = getRedis();
      if (redis) {
        await redis.ping();
      }
    } catch {
      checks.redis.ok = false;
    }
  }

  const ok = checks.database.ok && checks.redis.ok;
  return NextResponse.json(
    {
      status: ok ? "ok" : "degraded",
      checks,
      timestamp: new Date().toISOString(),
    },
    {
      status: ok ? 200 : 503,
    },
  );
}
