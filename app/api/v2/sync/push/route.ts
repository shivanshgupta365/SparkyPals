import { NextRequest, NextResponse } from "next/server";

import { syncPushRequestSchema, syncPushResponseSchema } from "@sparkypals/contracts";
import {
  canUserAccessSyncStream,
  classifySyncPushEvents,
  isApprovedDeviceForUser,
} from "@sparkypals/sync";

import { requireChildUser } from "@/lib/session";
import { updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";

export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return v2Error(
      "sync_signature_verifier_required",
      "Sync writes are disabled until device event signatures are verified by the audited native provider.",
      503,
    );
  }
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const limited = await enforceV2RateLimit({
    request,
    userId: user.id,
    scope: "sync-push",
    limit: 120,
    windowSeconds: 60,
  });
  if (limited) return limited;
  try {
    const payload = syncPushRequestSchema.parse(await request.json());
    const result = await updateV2State((state) => {
      if (!isApprovedDeviceForUser(state, user.id, payload.deviceId)) {
        return { unauthorizedDevice: true as const };
      }

      const classified = classifySyncPushEvents({
        existing: state.syncEvents,
        incoming: payload.events,
        deviceId: payload.deviceId,
        canAccessStream: (streamId) => canUserAccessSyncStream(state, user.id, streamId),
      });
      state.syncEvents.push(...classified.accepted);
      const cursor = `v1:${state.syncEvents.length}`;
      const device = state.devices.find((candidate) => candidate.id === payload.deviceId);
      if (device) device.lastSyncCursor = cursor;
      return {
        unauthorizedDevice: false as const,
        response: syncPushResponseSchema.parse({
          acceptedEventIds: classified.accepted.map((event) => event.id),
          duplicateEventIds: classified.duplicateEventIds,
          rejected: classified.rejected,
          cursor,
        }),
      };
    });
    if (result.unauthorizedDevice) {
      return v2Error(
        "approved_device_required",
        "Sync requires an approved, non-revoked device belonging to this account.",
        403,
      );
    }
    return NextResponse.json(result.response);
  } catch (error) {
    return parseJsonError(error);
  }
}
