import IORedis from "ioredis";

import { serverConfig } from "@/lib/server/config";

let sharedRedis: IORedis | null = null;

export function getRedis() {
  if (!serverConfig.redisUrl) {
    return null;
  }

  if (!sharedRedis) {
    sharedRedis = new IORedis(serverConfig.redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
    });
  }

  return sharedRedis;
}
