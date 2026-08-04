import { NextRequest, NextResponse } from "next/server";

import { syncPullResponseSchema } from "@sparkypals/contracts";
import { canUserAccessSyncStream, isApprovedDeviceForUser } from "@sparkypals/sync";

import { requireChildUser } from "@/lib/session";
import { readV2State } from "@/lib/server/v2/local-state";
import { v2Error } from "@/lib/server/v2/response";

function readOffset(request: NextRequest) {
  const cursor = request.nextUrl.searchParams.get("cursor");
  if (cursor) {
    const match = /^v1:(\d+)$/.exec(cursor);
    return match ? Number(match[1]) : null;
  }
  const legacyOffset = Number(request.nextUrl.searchParams.get("offset") ?? 0);
  return Number.isSafeInteger(legacyOffset) && legacyOffset >= 0 ? legacyOffset : null;
}

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const deviceId = request.nextUrl.searchParams.get("deviceId") ?? "";
  const offset = readOffset(request);
  if (offset === null) return v2Error("invalid_cursor", "The sync cursor is malformed.", 400);
  const state = await readV2State();
  if (!isApprovedDeviceForUser(state, user.id, deviceId)) {
    return v2Error(
      "approved_device_required",
      "Sync requires an approved, non-revoked device belonging to this account.",
      403,
    );
  }

  let nextOffset = offset;
  const events = [];
  while (nextOffset < state.syncEvents.length && events.length < 250) {
    const event = state.syncEvents[nextOffset];
    nextOffset += 1;
    if (event && canUserAccessSyncStream(state, user.id, event.streamId)) events.push(event);
  }
  const response = syncPullResponseSchema.parse({
    events,
    cursor: `v1:${nextOffset}`,
    hasMore: nextOffset < state.syncEvents.length,
  });
  return NextResponse.json(response);
}
