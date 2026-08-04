import { getRedis } from "@/lib/server/queue/redis";

const memoryCounters = new Map<string, { count: number; expiresAt: number }>();

export async function hitRateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const redis = getRedis();
  if (redis) {
    const current = await redis.incr(key);
    if (current === 1) {
      await redis.expire(key, windowSeconds);
    }
    return current > limit;
  }

  const now = Date.now();
  const current = memoryCounters.get(key);
  if (!current || current.expiresAt <= now) {
    memoryCounters.set(key, {
      count: 1,
      expiresAt: now + windowSeconds * 1000,
    });
    return false;
  }

  current.count += 1;
  memoryCounters.set(key, current);
  return current.count > limit;
}
