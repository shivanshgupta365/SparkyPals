import { appLog } from "@/lib/server/log";
import { getRedis } from "@/lib/server/queue/redis";
import {
  isSafeRealtimeEventPayload,
  REALTIME_CHANNEL,
  type RealtimeEnvelope,
  type RealtimeEventName,
} from "@/lib/server/realtime/events";

export async function publishRealtimeEvent(
  event: RealtimeEventName,
  payload: Record<string, unknown>,
  targetRooms?: string[],
) {
  if (!isSafeRealtimeEventPayload(event, payload)) {
    appLog.warn("Realtime publish dropped a payload containing plaintext content fields", { event });
    return;
  }
  const redis = getRedis();
  if (!redis) {
    return;
  }

  const envelope: RealtimeEnvelope = {
    event,
    payload,
    targetRooms,
    emittedAt: new Date().toISOString(),
  };

  try {
    await redis.publish(REALTIME_CHANNEL, JSON.stringify(envelope));
  } catch (error) {
    appLog.warn("Realtime publish failed", {
      event,
      error: error instanceof Error ? error.message : "unknown",
    });
  }
}
