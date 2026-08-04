export type RealtimeEventName =
  | "thread:message_created"
  | "thread:message_reacted"
  | "safety:block_updated"
  | "sync:available"
  | "presence:update"
  | "relationship:update"
  | "call:invite"
  | "call:state"
  | "policy:update"
  | "device:revoked"
  | "moderation:restriction";

export const REALTIME_EVENT_NAMES = new Set<RealtimeEventName>([
  "thread:message_created",
  "thread:message_reacted",
  "safety:block_updated",
  "sync:available",
  "presence:update",
  "relationship:update",
  "call:invite",
  "call:state",
  "policy:update",
  "device:revoked",
  "moderation:restriction",
]);

export type RealtimeEnvelope = {
  event: RealtimeEventName;
  payload: Record<string, unknown>;
  targetRooms?: string[];
  emittedAt: string;
};

export const REALTIME_CHANNEL = "sparky:events";

const REALTIME_EVENT_PAYLOAD_KEYS: Record<RealtimeEventName, ReadonlySet<string>> = {
  "thread:message_created": new Set([
    "scope", "userId", "friendId", "threadId", "groupId", "serverId", "channelId", "messageId",
  ]),
  "thread:message_reacted": new Set([
    "scope", "userId", "friendId", "threadId", "groupId", "serverId", "channelId", "messageId", "emoji",
  ]),
  "safety:block_updated": new Set(["sourceUserId", "targetUserId", "blocked"]),
  "sync:available": new Set(["userId", "deviceId", "streamId", "cursor"]),
  "presence:update": new Set(["userId", "presence", "expiresAt"]),
  "relationship:update": new Set(["userId", "relationshipId", "status"]),
  "call:invite": new Set(["userId", "friendId", "callId", "scope", "roomName", "expiresAt"]),
  "call:state": new Set(["userId", "callId", "scope", "state"]),
  "policy:update": new Set(["userId", "childId", "policyVersion"]),
  "device:revoked": new Set(["userId", "deviceId"]),
  "moderation:restriction": new Set(["userId", "restrictionId", "kind", "expiresAt"]),
};

const FORBIDDEN_PLAINTEXT_KEYS = new Set([
  "body",
  "content",
  "journal",
  "journaltext",
  "message",
  "messagebody",
  "plaintext",
  "text",
  "transcript",
]);

function isSafeRealtimeScalar(key: string, value: unknown) {
  if (value === null || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "string") return false;
  return value.length <= (key === "emoji" ? 16 : 240);
}

export function isSafeRealtimePayload(value: unknown, depth = 0): boolean {
  if (depth > 8) return false;
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return true;
  }
  if (Array.isArray(value)) {
    return value.length <= 100 && value.every((entry) => isSafeRealtimePayload(entry, depth + 1));
  }
  if (typeof value !== "object") return false;
  const entries = Object.entries(value as Record<string, unknown>);
  return entries.length <= 100 && entries.every(
    ([key, entry]) =>
      !FORBIDDEN_PLAINTEXT_KEYS.has(key.toLowerCase()) &&
      isSafeRealtimePayload(entry, depth + 1),
  );
}

export function isSafeRealtimeEventPayload(
  event: RealtimeEventName,
  payload: unknown,
) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  const allowedKeys = REALTIME_EVENT_PAYLOAD_KEYS[event];
  return Object.entries(payload as Record<string, unknown>).every(
    ([key, value]) => allowedKeys.has(key) && isSafeRealtimeScalar(key, value),
  );
}

export function isRealtimeEnvelope(value: unknown): value is RealtimeEnvelope {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<RealtimeEnvelope>;
  return (
    typeof candidate.event === "string" &&
    REALTIME_EVENT_NAMES.has(candidate.event as RealtimeEventName) &&
    Boolean(candidate.payload) &&
    typeof candidate.payload === "object" &&
    !Array.isArray(candidate.payload) &&
    isSafeRealtimeEventPayload(
      candidate.event as RealtimeEventName,
      candidate.payload,
    ) &&
    typeof candidate.emittedAt === "string" &&
    Number.isFinite(Date.parse(candidate.emittedAt)) &&
    (
      candidate.targetRooms === undefined ||
      (
        Array.isArray(candidate.targetRooms) &&
        candidate.targetRooms.length <= 100 &&
        candidate.targetRooms.every((room) => typeof room === "string" && room.length <= 200)
      )
    )
  );
}
