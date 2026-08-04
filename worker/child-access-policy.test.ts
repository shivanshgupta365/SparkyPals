import assert from "node:assert/strict";
import test from "node:test";

import {
  canChildSelfRegister,
  hasRequiredChildAccountConsent,
} from "../lib/server/child-access-policy";

test("legacy child age bands fail closed and the straddling 11–13 band never self-registers", () => {
  assert.equal(canChildSelfRegister("8-10", "WW", "WW"), false);
  assert.equal(canChildSelfRegister("11-13", "WW", "WW"), false);
  assert.equal(canChildSelfRegister("14-16", "WW", ""), false);
  assert.equal(canChildSelfRegister("14-16", "WW", "US,WW"), true);
});

test("child account activation requires a live account-purpose consent grant", () => {
  const grant = {
    id: "db48d50e-e864-46f9-aa25-26d81a748b14",
    guardianId: "guardian-a",
    childId: "child-a",
    purpose: "account" as const,
    policyVersion: "2026-07-beta",
    assuranceReference: "verified-provider-token",
    issuedAt: "2026-07-30T00:00:00.000Z",
    withdrawnAt: null,
  };
  assert.equal(hasRequiredChildAccountConsent([grant], "child-a"), true);
  assert.equal(hasRequiredChildAccountConsent([grant], "child-b"), false);
  assert.equal(
    hasRequiredChildAccountConsent(
      [{ ...grant, withdrawnAt: "2026-07-30T01:00:00.000Z" }],
      "child-a",
    ),
    false,
  );
});
