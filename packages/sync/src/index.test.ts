import assert from "node:assert/strict";
import test from "node:test";

import type { SyncEvent } from "@sparkypals/contracts";

import {
  acknowledgeSyncEvents,
  authorizedUserIdsForSyncStream,
  canUserAccessClubChannel,
  canUserAccessSyncStream,
  classifySyncPushEvents,
  createInitialSyncState,
  enqueueSyncEvent,
  inspectOutgoingText,
  isApprovedDeviceForUser,
  markSyncFailure,
} from "./index";

const event: SyncEvent = {
  id: "01K4SPARKYPALSEVENT00001",
  streamId: "conversation:test",
  deviceId: "88e53311-f2a1-4ddb-88f1-68a9c8bfdbd1",
  sequence: 1,
  schemaVersion: 1,
  eventType: "message.created",
  ciphertext: "ciphertext",
  publicPayload: null,
  signature: "signature",
  idempotencyKey: "device:1",
  createdAt: "2026-07-24T00:00:00.000Z",
};

test("enqueue is idempotent and acknowledgement advances the cursor", () => {
  const initial = createInitialSyncState();
  const queued = enqueueSyncEvent(enqueueSyncEvent(initial, event), event);
  assert.equal(queued.pending.length, 1);
  const acknowledged = acknowledgeSyncEvents(queued, [event.id], "cursor-1");
  assert.equal(acknowledged.pending.length, 0);
  assert.equal(acknowledged.cursor, "cursor-1");
});

test("sync retry uses bounded exponential backoff", () => {
  const failed = markSyncFailure(createInitialSyncState(), 1000);
  assert.equal(failed.retryCount, 1);
  assert.equal(failed.nextRetryAt, 2000);
});

test("local safety warns before personal information is sent", () => {
  const signals = inspectOutgoingText("My phone number is +91 98765 43210");
  assert.equal(signals[0]?.kind, "personal_info");
});

const authorization = {
  devices: [
    { id: event.deviceId, userId: "user-a", approvalState: "approved" as const },
    { id: "device-b", userId: "user-b", approvalState: "approved" as const },
    { id: "device-revoked", userId: "user-a", approvalState: "revoked" as const },
  ],
  relationships: [
    {
      id: "friends",
      requesterId: "user-a",
      recipientId: "user-b",
      status: "approved" as const,
    },
  ],
  clubs: [
    {
      id: "club-a",
      channelNames: ["plaza"],
      memberIds: ["user-a", "user-b"],
      approvalState: "approved" as const,
    },
  ],
};

test("sync stream access is limited to approved relationships, clubs, and owned devices", () => {
  assert.equal(isApprovedDeviceForUser(authorization, "user-a", event.deviceId), true);
  assert.equal(isApprovedDeviceForUser(authorization, "user-a", "device-revoked"), false);
  assert.equal(canUserAccessSyncStream(authorization, "user-a", "conversation:friends"), true);
  assert.equal(canUserAccessSyncStream(authorization, "user-a", "club:club-a"), true);
  assert.equal(canUserAccessSyncStream(authorization, "user-a", "user:user-b"), false);
  assert.equal(canUserAccessSyncStream(authorization, "user-a", "conversation:unknown"), false);
  assert.deepEqual(
    [...(authorizedUserIdsForSyncStream(authorization, "user-a", "conversation:friends") ?? [])].sort(),
    ["user-a", "user-b"],
  );
  assert.equal(canUserAccessClubChannel(authorization, "user-a", "club-a", "plaza"), true);
  assert.equal(canUserAccessClubChannel(authorization, "user-a", "club-a", "secret"), false);
});

test("sync classification rejects foreign devices, forbidden streams, and sequence conflicts", () => {
  const existing = {
    ...event,
    streamId: "conversation:friends",
    idempotencyKey: "first",
  };
  const incoming: SyncEvent[] = [
    { ...event, id: "01K4SPARKYPALSEVENT00002", streamId: "conversation:friends", sequence: 2, idempotencyKey: "second" },
    { ...event, id: "01K4SPARKYPALSEVENT00003", streamId: "conversation:friends", deviceId: "device-b", sequence: 3, idempotencyKey: "third" },
    { ...event, id: "01K4SPARKYPALSEVENT00004", streamId: "conversation:unknown", sequence: 4, idempotencyKey: "fourth" },
    { ...event, id: "01K4SPARKYPALSEVENT00005", streamId: "conversation:friends", sequence: 1, idempotencyKey: "fifth" },
    { ...event, id: "01K4SPARKYPALSEVENT00006", streamId: "conversation:friends", sequence: 6, idempotencyKey: "first" },
    { ...event, id: "01K4SPARKYPALSEVENT00007", streamId: "conversation:friends", sequence: 7, idempotencyKey: "seventh", eventType: "device.revoked" },
  ];

  const result = classifySyncPushEvents({
    existing: [existing],
    incoming,
    deviceId: event.deviceId,
    canAccessStream: (streamId) => canUserAccessSyncStream(authorization, "user-a", streamId),
  });

  assert.deepEqual(result.accepted.map((candidate) => candidate.id), ["01K4SPARKYPALSEVENT00002"]);
  assert.deepEqual(result.duplicateEventIds, ["01K4SPARKYPALSEVENT00006"]);
  assert.deepEqual(
    result.rejected.map((candidate) => candidate.code),
    ["device_mismatch", "stream_forbidden", "sequence_conflict", "server_authoritative_event"],
  );
});
