import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import test from "node:test";

import { deviceActivationStartSchema } from "@sparkypals/contracts";

import {
  refreshProofMessage,
  validateDevicePublicKeyPackage,
} from "../lib/server/device-auth";

test("desktop activation accepts a public P-256 identity and rejects private key material", async () => {
  const pair = await webcrypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const publicJwk = await webcrypto.subtle.exportKey("jwk", pair.publicKey);
  const privateJwk = await webcrypto.subtle.exportKey("jwk", pair.privateKey);
  assert.equal(validateDevicePublicKeyPackage(JSON.stringify(publicJwk)).crv, "P-256");
  assert.throws(
    () => validateDevicePublicKeyPackage(JSON.stringify(privateJwk)),
    /device_public_key_invalid/,
  );
});

test("activation contracts require a bounded label and SHA-256 poll-secret hash", () => {
  assert.equal(deviceActivationStartSchema.safeParse({
    platform: "macos",
    label: "Family Mac",
    publicKeyPackage: JSON.stringify({ kty: "EC", crv: "P-256", x: "x".repeat(32), y: "y".repeat(32) }),
    pollSecretHash: "a".repeat(64),
  }).success, true);
  assert.equal(deviceActivationStartSchema.safeParse({
    platform: "macos",
    label: "Family Mac",
    publicKeyPackage: "short",
    pollSecretHash: "not-a-hash",
  }).success, false);
});

test("refresh proofs use a stable versioned canonical message", () => {
  assert.equal(
    refreshProofMessage({
      deviceId: "52f7f7a7-058d-42f1-aef3-4aba0dcd6921",
      timestamp: "2026-08-02T09:00:00.000Z",
      nonce: "nonce-1234567890",
    }),
    "sparkypals-device-refresh-v1\n52f7f7a7-058d-42f1-aef3-4aba0dcd6921\n2026-08-02T09:00:00.000Z\nnonce-1234567890",
  );
});
