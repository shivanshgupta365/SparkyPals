import assert from "node:assert/strict";
import test from "node:test";

import { NETWORK_CAPACITY } from "@sparkypals/contracts";

import { canUsePeerCallFallback, SlidingWindowGate } from "./network-capacity";

test("chat burst gate accepts only the configured number of events per window", () => {
  const gate = new SlidingWindowGate(NETWORK_CAPACITY.chatMessagesPerTenSeconds, 10_000);
  for (let index = 0; index < NETWORK_CAPACITY.chatMessagesPerTenSeconds; index += 1) {
    assert.equal(gate.accept(1_000), true);
  }
  assert.equal(gate.accept(1_000), false);
  assert.equal(gate.accept(11_001), true);
});

test("peer call fallback is bounded to small private rooms", () => {
  assert.equal(canUsePeerCallFallback(2), true);
  assert.equal(canUsePeerCallFallback(NETWORK_CAPACITY.peerFallbackParticipants), true);
  assert.equal(canUsePeerCallFallback(NETWORK_CAPACITY.peerFallbackParticipants + 1), false);
  assert.equal(canUsePeerCallFallback(1), false);
});
