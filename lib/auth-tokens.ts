import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN_SIZE_BYTES = 24;

export function generateOpaqueToken() {
  return randomBytes(TOKEN_SIZE_BYTES).toString("base64url");
}

export function hashOpaqueToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function constantTimeTokenMatch(token: string, hashed: string) {
  const computed = Buffer.from(hashOpaqueToken(token), "hex");
  const expected = Buffer.from(hashed, "hex");
  if (computed.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(computed, expected);
}

export function futureIso(hoursFromNow: number) {
  const now = Date.now();
  return new Date(now + hoursFromNow * 60 * 60 * 1000).toISOString();
}
