import assert from "node:assert/strict";
import test from "node:test";

import {
  isRealtimeEnvelope,
  isSafeRealtimeEventPayload,
  isSafeRealtimePayload,
} from "../lib/server/realtime/events";

test("realtime coordination payloads reject plaintext message and journal fields", () => {
  assert.equal(isSafeRealtimePayload({ threadId: "thread-a", messageId: "message-a" }), true);
  assert.equal(isSafeRealtimePayload({ threadId: "thread-a", body: "readable message" }), false);
  assert.equal(isSafeRealtimePayload({ nested: { journalText: "private note" } }), false);
});

test("realtime envelopes require a known coordination event", () => {
  const base = {
    payload: { threadId: "thread-a", messageId: "message-a" },
    emittedAt: "2026-07-29T00:00:00.000Z",
  };
  assert.equal(isRealtimeEnvelope({ ...base, event: "thread:message_created" }), true);
  assert.equal(isRealtimeEnvelope({ ...base, event: "message:plaintext" }), false);
});

test("event payloads use strict allowlists instead of bypassable plaintext key matching", () => {
  assert.equal(
    isSafeRealtimeEventPayload("sync:available", {
      userId: "user-a",
      streamId: "conversation-a",
      cursor: "v1:4",
    }),
    true,
  );
  for (const payload of [
    { userId: "user-a", Body: "readable message" },
    { userId: "user-a", messageBody: "readable message" },
    { userId: "user-a", data: "readable message" },
    { userId: "user-a", nested: { value: "readable message" } },
  ]) {
    assert.equal(isSafeRealtimeEventPayload("sync:available", payload), false);
    assert.equal(
      isRealtimeEnvelope({
        event: "sync:available",
        payload,
        emittedAt: "2026-07-29T00:00:00.000Z",
      }),
      false,
    );
  }
});
