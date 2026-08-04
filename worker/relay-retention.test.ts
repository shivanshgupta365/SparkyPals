import assert from "node:assert/strict";
import test from "node:test";

import type { StoredRelayObject } from "../lib/server/v2/local-state";
import { keepRelayObject } from "../lib/server/v2/relay-retention";

const relayObject: StoredRelayObject = {
  id: "01K4SPARKYPALSRELAY000001",
  ownerUserId: "user-a",
  uploaderDeviceId: "device-a",
  streamId: "conversation:friends",
  contentHash: "a".repeat(64),
  encryptedSize: 1024,
  mimeClass: "image",
  intendedDeviceIds: ["device-b"],
  acknowledgedDeviceIds: [],
  createdAt: "2026-07-29T00:00:00.000Z",
  deletionDeadline: "2026-07-30T00:00:00.000Z",
};

test("relay retention removes expired metadata and keeps active ciphertext references", () => {
  assert.equal(keepRelayObject(relayObject, Date.parse("2026-07-29T12:00:00.000Z")), true);
  assert.equal(keepRelayObject(relayObject, Date.parse("2026-07-30T00:00:00.000Z")), false);
});
