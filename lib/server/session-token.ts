import { createHmac } from "node:crypto";

import { serverConfig } from "@/lib/server/config";

const SESSION_HASH_PREFIX = "v1:";

export function isStoredSessionId(value: string) {
  return /^v1:[a-f0-9]{64}$/.test(value);
}

export function hashSessionToken(token: string) {
  return `${SESSION_HASH_PREFIX}${createHmac("sha256", serverConfig.sessionSecret).update(token).digest("hex")}`;
}

export function sessionRecordMatchesToken(recordId: string, token: string | undefined) {
  return Boolean(
    token &&
    (
      recordId === hashSessionToken(token) ||
      (!isStoredSessionId(token) && recordId === token)
    ),
  );
}
