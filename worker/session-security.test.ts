import assert from "node:assert/strict";
import test from "node:test";

import {
  hashSessionToken,
  sessionRecordMatchesToken,
} from "../lib/server/session-token";

test("session tokens are stored as non-replayable keyed hashes", () => {
  const token = "70dd3d92-c79b-4811-8c62-097660250b7b"; // gitleaks:allow - synthetic test UUID
  const stored = hashSessionToken(token);
  assert.match(stored, /^v1:[a-f0-9]{64}$/);
  assert.notEqual(stored, token);
  assert.equal(sessionRecordMatchesToken(stored, token), true);
  assert.equal(sessionRecordMatchesToken(stored, "other-token"), false);
});

test("stored session identifiers remain stable when passed to revocation", () => {
  const stored = hashSessionToken("2af25551-fdb5-4363-8f6d-2237a14b040d");
  assert.notEqual(hashSessionToken(stored), stored);
  assert.equal(sessionRecordMatchesToken(stored, stored), false);
});
