import type { SyncEvent } from "@sparkypals/contracts";

export interface SyncAuthorizationContext {
  devices: Array<{
    id: string;
    userId: string;
    approvalState: "pending" | "approved" | "revoked";
  }>;
  relationships: Array<{
    id: string;
    requesterId: string;
    recipientId: string;
    status: "pending" | "approved" | "rejected" | "blocked";
  }>;
  clubs: Array<{
    id: string;
    channelNames?: string[];
    memberIds: string[];
    approvalState: "pending" | "approved" | "archived";
  }>;
}

export interface SyncEventRejection {
  id: string;
  code: string;
  message: string;
}

export interface ClassifiedSyncEvents {
  accepted: SyncEvent[];
  duplicateEventIds: string[];
  rejected: SyncEventRejection[];
}

export interface SyncState {
  cursor: string | null;
  pending: SyncEvent[];
  acceptedIds: Set<string>;
  retryCount: number;
  nextRetryAt: number | null;
}

export interface SafetySignal {
  kind: "personal_info" | "credential" | "coercion" | "threat";
  label: string;
  matchedText: string;
  severity: "warn" | "block";
}

const SAFETY_PATTERNS: Array<{
  kind: SafetySignal["kind"];
  label: string;
  severity: SafetySignal["severity"];
  pattern: RegExp;
}> = [
  {
    kind: "personal_info",
    label: "This may include a phone number",
    severity: "warn",
    pattern: /\b(?:\+?\d[\s().-]*){8,15}\b/,
  },
  {
    kind: "personal_info",
    label: "This may include a home address",
    severity: "warn",
    pattern: /\b\d{1,5}\s+[a-z][a-z\s]{2,}\s(?:street|st|road|rd|avenue|ave|lane|ln)\b/i,
  },
  {
    kind: "credential",
    label: "Never share a password or login code",
    severity: "block",
    pattern: /\b(?:password|passcode|otp|login code)\s*(?:is|:)\s*\S+/i,
  },
  {
    kind: "coercion",
    label: "Pause if someone is asking you to keep a secret",
    severity: "warn",
    pattern: /\b(?:don't tell|keep this secret|hide this from)\b/i,
  },
  {
    kind: "threat",
    label: "This sounds like a threat",
    severity: "block",
    pattern: /\b(?:i(?:'ll| will) hurt|kill you|find where you live)\b/i,
  },
];

export function inspectOutgoingText(text: string): SafetySignal[] {
  return SAFETY_PATTERNS.flatMap((entry) => {
    const match = text.match(entry.pattern);
    return match
      ? [{
          kind: entry.kind,
          label: entry.label,
          matchedText: match[0],
          severity: entry.severity,
        }]
      : [];
  });
}

export function createInitialSyncState(cursor: string | null = null): SyncState {
  return {
    cursor,
    pending: [],
    acceptedIds: new Set(),
    retryCount: 0,
    nextRetryAt: null,
  };
}

export function enqueueSyncEvent(state: SyncState, event: SyncEvent): SyncState {
  if (state.acceptedIds.has(event.id) || state.pending.some((candidate) => candidate.id === event.id)) {
    return state;
  }
  return { ...state, pending: [...state.pending, event] };
}

export function acknowledgeSyncEvents(
  state: SyncState,
  acceptedIds: string[],
  cursor: string,
): SyncState {
  const accepted = new Set(state.acceptedIds);
  acceptedIds.forEach((id) => accepted.add(id));
  return {
    cursor,
    pending: state.pending.filter((event) => !accepted.has(event.id)),
    acceptedIds: accepted,
    retryCount: 0,
    nextRetryAt: null,
  };
}

export function markSyncFailure(state: SyncState, now = Date.now()): SyncState {
  const retryCount = Math.min(state.retryCount + 1, 8);
  const delay = Math.min(30_000, 500 * 2 ** retryCount);
  return {
    ...state,
    retryCount,
    nextRetryAt: now + delay,
  };
}

export function compareSyncEvents(left: SyncEvent, right: SyncEvent): number {
  if (left.streamId !== right.streamId) return left.streamId.localeCompare(right.streamId);
  if (left.sequence !== right.sequence) return left.sequence - right.sequence;
  return left.id.localeCompare(right.id);
}

export function isApprovedDeviceForUser(
  context: Pick<SyncAuthorizationContext, "devices">,
  userId: string,
  deviceId: string,
) {
  return context.devices.some(
    (device) =>
      device.id === deviceId &&
      device.userId === userId &&
      device.approvalState === "approved",
  );
}

export function canUserAccessSyncStream(
  context: SyncAuthorizationContext,
  userId: string,
  streamId: string,
) {
  const separatorIndex = streamId.indexOf(":");
  if (separatorIndex < 1 || separatorIndex === streamId.length - 1) return false;
  const kind = streamId.slice(0, separatorIndex);
  const id = streamId.slice(separatorIndex + 1);

  if (kind === "user") return id === userId;
  if (kind === "device") {
    return context.devices.some(
      (device) =>
        device.id === id &&
        device.userId === userId &&
        device.approvalState !== "revoked",
    );
  }

  if (kind === "relationship" || kind === "conversation") {
    return context.relationships.some(
      (relationship) =>
        relationship.id === id &&
        relationship.status === "approved" &&
        (relationship.requesterId === userId || relationship.recipientId === userId),
    );
  }

  if (kind === "club") {
    return context.clubs.some(
      (club) =>
        club.id === id &&
        club.approvalState === "approved" &&
        club.memberIds.includes(userId),
    );
  }

  return false;
}

export function authorizedUserIdsForSyncStream(
  context: SyncAuthorizationContext,
  userId: string,
  streamId: string,
): Set<string> | null {
  if (!canUserAccessSyncStream(context, userId, streamId)) return null;
  const separatorIndex = streamId.indexOf(":");
  const kind = streamId.slice(0, separatorIndex);
  const id = streamId.slice(separatorIndex + 1);

  if (kind === "user" || kind === "device") return new Set([userId]);
  if (kind === "relationship" || kind === "conversation") {
    const relationship = context.relationships.find((candidate) => candidate.id === id);
    return relationship
      ? new Set([relationship.requesterId, relationship.recipientId])
      : null;
  }
  if (kind === "club") {
    const club = context.clubs.find((candidate) => candidate.id === id);
    return club ? new Set(club.memberIds) : null;
  }
  return null;
}

export function canUserAccessClubChannel(
  context: Pick<SyncAuthorizationContext, "clubs">,
  userId: string,
  clubId: string,
  channelName: string,
) {
  return context.clubs.some(
    (club) =>
      club.id === clubId &&
      club.approvalState === "approved" &&
      club.memberIds.includes(userId) &&
      club.channelNames?.includes(channelName) === true,
  );
}

const CLIENT_SYNC_EVENT_TYPES = new Set<SyncEvent["eventType"]>([
  "message.created",
  "message.edited",
  "message.deleted",
  "reaction.changed",
  "settings.changed",
]);

export function classifySyncPushEvents(input: {
  existing: SyncEvent[];
  incoming: SyncEvent[];
  deviceId: string;
  canAccessStream: (streamId: string) => boolean;
}): ClassifiedSyncEvents {
  const accepted: SyncEvent[] = [];
  const duplicateEventIds: string[] = [];
  const rejected: SyncEventRejection[] = [];
  const eventIds = new Set(input.existing.map((event) => event.id));
  const idempotencyKeys = new Set(
    input.existing.map((event) => `${event.deviceId}:${event.idempotencyKey}`),
  );
  const sequences = new Map(
    input.existing.map((event) => [
      `${event.deviceId}:${event.streamId}:${event.sequence}`,
      event.id,
    ]),
  );

  for (const event of input.incoming) {
    if (event.deviceId !== input.deviceId) {
      rejected.push({
        id: event.id,
        code: "device_mismatch",
        message: "The event device does not match the authenticated sync device.",
      });
      continue;
    }
    if (!input.canAccessStream(event.streamId)) {
      rejected.push({
        id: event.id,
        code: "stream_forbidden",
        message: "The active account cannot write to this sync stream.",
      });
      continue;
    }
    if (!CLIENT_SYNC_EVENT_TYPES.has(event.eventType)) {
      rejected.push({
        id: event.id,
        code: "server_authoritative_event",
        message: "This event type must be changed through its dedicated API.",
      });
      continue;
    }
    if (
      event.eventType !== "settings.changed" &&
      (!event.ciphertext || event.publicPayload !== null)
    ) {
      rejected.push({
        id: event.id,
        code: "encrypted_payload_required",
        message: "Social sync events must contain ciphertext and no public payload.",
      });
      continue;
    }
    if (eventIds.has(event.id)) {
      duplicateEventIds.push(event.id);
      continue;
    }

    const idempotencyKey = `${event.deviceId}:${event.idempotencyKey}`;
    if (idempotencyKeys.has(idempotencyKey)) {
      duplicateEventIds.push(event.id);
      continue;
    }

    const sequenceKey = `${event.deviceId}:${event.streamId}:${event.sequence}`;
    if (sequences.has(sequenceKey)) {
      rejected.push({
        id: event.id,
        code: "sequence_conflict",
        message: "Another event already uses this device, stream, and sequence.",
      });
      continue;
    }

    accepted.push(event);
    eventIds.add(event.id);
    idempotencyKeys.add(idempotencyKey);
    sequences.set(sequenceKey, event.id);
  }

  return { accepted, duplicateEventIds, rejected };
}
