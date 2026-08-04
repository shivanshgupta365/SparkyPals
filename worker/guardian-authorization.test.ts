import assert from "node:assert/strict";
import test from "node:test";

import type { ConsentGrant } from "@sparkypals/contracts";

import {
  activeGuardianChildIds,
  hasActiveGuardianship,
  isGuardianIdentity,
} from "../lib/server/guardian-authorization";

const activeGrant: ConsentGrant = {
  id: "ed56c9a0-fcaa-4cf5-a0bf-49e6a857d310",
  guardianId: "guardian-a",
  childId: "child-a",
  purpose: "account",
  policyVersion: "2026-07-beta",
  assuranceReference: "verified-provider-token",
  issuedAt: "2026-07-30T00:00:00.000Z",
  withdrawnAt: null,
};

test("guardian pages reject child identities while allowing guardian and admin roles", () => {
  assert.equal(isGuardianIdentity({ id: "child-a", role: "child" }), false);
  assert.equal(isGuardianIdentity({ id: "guardian-a", role: "guardian" }), true);
  assert.equal(isGuardianIdentity({ id: "admin-a", role: "admin" }), true);
});

test("guardian settings require an active account-purpose grant for the exact child", () => {
  assert.equal(hasActiveGuardianship([activeGrant], "guardian-a", "child-a"), true);
  assert.equal(hasActiveGuardianship([activeGrant], "guardian-a", "child-b"), false);
  assert.equal(hasActiveGuardianship([activeGrant], "guardian-b", "child-a"), false);
  assert.equal(
    hasActiveGuardianship(
      [{ ...activeGrant, withdrawnAt: "2026-07-30T01:00:00.000Z" }],
      "guardian-a",
      "child-a",
    ),
    false,
  );
  assert.deepEqual(activeGuardianChildIds([activeGrant], "guardian-a"), ["child-a"]);
});
