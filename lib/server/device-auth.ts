import {
  createPublicKey,
  randomBytes,
  randomUUID,
  timingSafeEqual,
  verify,
} from "node:crypto";
import type { JsonWebKey as NodeJsonWebKey } from "node:crypto";

import {
  deviceIdentitySchema,
  deviceTokenPairSchema,
  type DeviceActivationStart,
  type DeviceRefreshRequest,
  type DeviceTokenPair,
} from "@sparkypals/contracts";

import { readDatabase } from "@/lib/app-db";
import { generateOpaqueToken, hashOpaqueToken } from "@/lib/auth-tokens";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";
import { serializeUser } from "@/lib/social";
import type { AuthUser } from "@/types/dashboard";

const ACTIVATION_TTL_MS = 10 * 60 * 1000;
const ACCESS_TTL_MS = 15 * 60 * 1000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const REFRESH_PROOF_MAX_AGE_MS = 2 * 60 * 1000;
const ACTIVATION_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export interface DeviceAuthContext {
  user: AuthUser;
  deviceId: string;
  grantId: string;
}

function constantTimeHashMatch(value: string, expectedHash: string) {
  const actual = Buffer.from(hashOpaqueToken(value), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function makeUserCode() {
  const bytes = randomBytes(8);
  const value = Array.from(bytes, (byte) => ACTIVATION_ALPHABET[byte % ACTIVATION_ALPHABET.length]).join("");
  return `${value.slice(0, 4)}-${value.slice(4)}`;
}

export function validateDevicePublicKeyPackage(encoded: string) {
  let parsed: NodeJsonWebKey;
  try {
    parsed = JSON.parse(encoded) as NodeJsonWebKey;
  } catch {
    throw new Error("device_public_key_invalid");
  }
  if (
    parsed.kty !== "EC" ||
    parsed.crv !== "P-256" ||
    typeof parsed.x !== "string" ||
    typeof parsed.y !== "string" ||
    parsed.d
  ) {
    throw new Error("device_public_key_invalid");
  }
  createPublicKey({ key: parsed, format: "jwk" });
  return parsed;
}

export async function createDeviceActivation(input: DeviceActivationStart, appBaseUrl: string) {
  validateDevicePublicKeyPackage(input.publicKeyPackage);
  const now = new Date();
  const activation = await updateV2State((state) => {
    state.deviceActivations = state.deviceActivations.filter(
      (entry) => new Date(entry.expiresAt).getTime() > now.getTime() - ACTIVATION_TTL_MS,
    );
    let userCode = makeUserCode();
    while (state.deviceActivations.some((entry) => entry.userCode === userCode && entry.status === "pending")) {
      userCode = makeUserCode();
    }
    const record = {
      id: randomUUID(),
      userCode,
      pollSecretHash: input.pollSecretHash.toLowerCase(),
      platform: input.platform,
      label: input.label,
      publicKeyPackage: input.publicKeyPackage,
      status: "pending" as const,
      childUserId: null,
      approvedByUserId: null,
      deviceId: null,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + ACTIVATION_TTL_MS).toISOString(),
      approvedAt: null,
      redeemedAt: null,
    };
    state.deviceActivations.push(record);
    return record;
  });
  const verificationUri = new URL("/device-activation", appBaseUrl).toString();
  const complete = new URL(verificationUri);
  complete.searchParams.set("code", activation.userCode);
  return {
    activationId: activation.id,
    userCode: activation.userCode,
    verificationUri,
    verificationUriComplete: complete.toString(),
    expiresAt: activation.expiresAt,
    pollingIntervalSeconds: 3,
  };
}

export async function approveDeviceActivation(input: {
  userCode: string;
  childUserId: string;
  approvedByUserId: string;
}) {
  return updateV2State((state) => {
    const activation = state.deviceActivations.find(
      (entry) => entry.userCode === input.userCode.toUpperCase() && entry.status === "pending",
    );
    if (!activation) return { error: "activation_not_found" as const };
    if (new Date(activation.expiresAt).getTime() <= Date.now()) {
      activation.status = "denied";
      return { error: "activation_expired" as const };
    }
    const duplicate = state.devices.find(
      (device) =>
        device.userId === input.childUserId &&
        device.publicKeyPackage === activation.publicKeyPackage &&
        device.approvalState !== "revoked",
    );
    const device = duplicate ?? deviceIdentitySchema.parse({
      id: randomUUID(),
      userId: input.childUserId,
      label: activation.label,
      platform: activation.platform,
      publicKeyPackage: activation.publicKeyPackage,
      approvalState: "approved",
      lastSyncCursor: null,
      createdAt: new Date().toISOString(),
      revokedAt: null,
    });
    if (!duplicate) state.devices.push(device);
    activation.status = "approved";
    activation.childUserId = input.childUserId;
    activation.approvedByUserId = input.approvedByUserId;
    activation.deviceId = device.id;
    activation.approvedAt = new Date().toISOString();
    return { activation, device };
  });
}

function mintTokenPair(state: Awaited<ReturnType<typeof readV2State>>, deviceId: string, userId: string): DeviceTokenPair {
  const now = new Date();
  const accessToken = generateOpaqueToken();
  const refreshToken = generateOpaqueToken();
  for (const grant of state.deviceAccessGrants) {
    if (grant.deviceId === deviceId && !grant.revokedAt) grant.revokedAt = now.toISOString();
  }
  state.deviceAccessGrants.push({
    id: randomUUID(),
    userId,
    deviceId,
    accessTokenHash: hashOpaqueToken(accessToken),
    refreshTokenHash: hashOpaqueToken(refreshToken),
    accessExpiresAt: new Date(now.getTime() + ACCESS_TTL_MS).toISOString(),
    refreshExpiresAt: new Date(now.getTime() + REFRESH_TTL_MS).toISOString(),
    createdAt: now.toISOString(),
    lastUsedAt: now.toISOString(),
    revokedAt: null,
  });
  const device = state.devices.find((entry) => entry.id === deviceId && entry.userId === userId);
  if (!device || device.approvalState !== "approved") throw new Error("approved_device_required");
  return deviceTokenPairSchema.parse({
    tokenType: "Bearer",
    accessToken,
    accessTokenExpiresAt: new Date(now.getTime() + ACCESS_TTL_MS).toISOString(),
    refreshToken,
    refreshTokenExpiresAt: new Date(now.getTime() + REFRESH_TTL_MS).toISOString(),
    device,
  });
}

export async function exchangeDeviceActivation(activationId: string, pollSecret: string) {
  return updateV2State((state) => {
    const activation = state.deviceActivations.find((entry) => entry.id === activationId);
    if (!activation || !constantTimeHashMatch(pollSecret, activation.pollSecretHash)) {
      return { status: "invalid" as const };
    }
    if (new Date(activation.expiresAt).getTime() <= Date.now()) {
      activation.status = "denied";
      return { status: "expired" as const };
    }
    if (activation.status === "pending") return { status: "pending" as const };
    if (activation.status === "denied" || !activation.deviceId || !activation.childUserId) {
      return { status: "denied" as const };
    }
    const tokens = mintTokenPair(state, activation.deviceId, activation.childUserId);
    activation.status = "redeemed";
    activation.redeemedAt = new Date().toISOString();
    return { status: "approved" as const, tokens };
  });
}

export async function authenticateDeviceAccessToken(token: string): Promise<DeviceAuthContext | null> {
  const state = await readV2State();
  const tokenHash = hashOpaqueToken(token);
  const grant = state.deviceAccessGrants.find(
    (entry) =>
      entry.accessTokenHash === tokenHash &&
      !entry.revokedAt &&
      new Date(entry.accessExpiresAt).getTime() > Date.now(),
  );
  if (!grant) return null;
  const device = state.devices.find(
    (entry) => entry.id === grant.deviceId && entry.userId === grant.userId,
  );
  if (!device || device.approvalState !== "approved" || device.revokedAt) return null;
  const db = await readDatabase();
  const user = db.users.find((entry) => entry.id === grant.userId);
  return user ? { user: serializeUser(user), deviceId: device.id, grantId: grant.id } : null;
}

export function refreshProofMessage(input: Pick<DeviceRefreshRequest, "deviceId" | "timestamp" | "nonce">) {
  return `sparkypals-device-refresh-v1\n${input.deviceId}\n${input.timestamp}\n${input.nonce}`;
}

export async function refreshDeviceTokens(input: DeviceRefreshRequest) {
  const timestamp = new Date(input.timestamp).getTime();
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() - timestamp) > REFRESH_PROOF_MAX_AGE_MS) {
    return { error: "refresh_proof_expired" as const };
  }
  return updateV2State((state) => {
    const grant = state.deviceAccessGrants.find(
      (entry) =>
        entry.deviceId === input.deviceId &&
        !entry.revokedAt &&
        new Date(entry.refreshExpiresAt).getTime() > Date.now() &&
        constantTimeHashMatch(input.refreshToken, entry.refreshTokenHash),
    );
    if (!grant) return { error: "refresh_token_invalid" as const };
    const device = state.devices.find(
      (entry) => entry.id === grant.deviceId && entry.userId === grant.userId,
    );
    if (!device || device.approvalState !== "approved" || device.revokedAt) {
      return { error: "approved_device_required" as const };
    }
    try {
      const publicJwk = validateDevicePublicKeyPackage(device.publicKeyPackage);
      const key = createPublicKey({ key: publicJwk, format: "jwk" });
      const valid = verify(
        "sha256",
        Buffer.from(refreshProofMessage(input), "utf8"),
        { key, dsaEncoding: "ieee-p1363" },
        Buffer.from(input.signature, "base64url"),
      );
      if (!valid) return { error: "refresh_signature_invalid" as const };
    } catch {
      return { error: "refresh_signature_invalid" as const };
    }
    grant.revokedAt = new Date().toISOString();
    return { tokens: mintTokenPair(state, device.id, device.userId) };
  });
}

export async function revokeDeviceGrants(deviceId: string) {
  await updateV2State((state) => {
    const now = new Date().toISOString();
    for (const grant of state.deviceAccessGrants) {
      if (grant.deviceId === deviceId && !grant.revokedAt) grant.revokedAt = now;
    }
  });
}
