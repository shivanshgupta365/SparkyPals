import type { StoredRelayObject } from "@/lib/server/v2/local-state";

export function keepRelayObject(relayObject: StoredRelayObject, now = Date.now()) {
  return new Date(relayObject.deletionDeadline).getTime() > now;
}
