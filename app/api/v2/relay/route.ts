import { randomBytes } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { relayObjectSchema } from "@sparkypals/contracts";
import {
  authorizedUserIdsForSyncStream,
  isApprovedDeviceForUser,
} from "@sparkypals/sync";
import { z } from "zod";

import { requireChildUser } from "@/lib/session";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";

const relayUploadRequestSchema = z.object({
  streamId: z.string().min(3).max(160),
  uploaderDeviceId: z.string().min(1).max(128),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/i),
  encryptedSize: z.number().int().positive().max(512 * 1024 * 1024),
  mimeClass: z.enum(["image", "audio", "video", "document"]),
  intendedDeviceIds: z.array(z.string().min(1).max(128)).min(1).max(100),
  acknowledgedDeviceIds: z.array(z.never()).max(0).default([]),
  deletionDeadline: z.string().datetime(),
});

const relayAcknowledgementSchema = z.object({
  id: z.string().min(20).max(128),
  deviceId: z.string().min(1).max(128),
  action: z.literal("acknowledge"),
});

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const id = request.nextUrl.searchParams.get("id");
  const deviceId = request.nextUrl.searchParams.get("deviceId") ?? "";
  const state = await readV2State();
  const relayObject = state.relayObjects.find((candidate) => candidate.id === id);
  if (!relayObject) return v2Error("relay_not_found", "The encrypted relay object is unavailable or expired.", 404);
  if (
    new Date(relayObject.deletionDeadline).getTime() <= Date.now() ||
    !isApprovedDeviceForUser(state, user.id, deviceId) ||
    !relayObject.intendedDeviceIds.includes(deviceId)
  ) {
    return v2Error("relay_not_found", "The encrypted relay object is unavailable or expired.", 404);
  }
  return NextResponse.json({ relayObject, readableContentAvailable: false });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  if (process.env.NODE_ENV === "production") {
    return v2Error(
      "ciphertext_relay_unconfigured",
      "The production ciphertext relay and signed upload provider are not configured.",
      501,
    );
  }
  const limited = await enforceV2RateLimit({
    request,
    userId: user.id,
    scope: "relay-create",
    limit: 30,
    windowSeconds: 60,
  });
  if (limited) return limited;
  try {
    const input = relayUploadRequestSchema.parse(await request.json());
    const now = Date.now();
    const deletionDeadline = new Date(input.deletionDeadline).getTime();
    if (deletionDeadline <= now || deletionDeadline > now + 7 * 24 * 60 * 60 * 1000) {
      return v2Error(
        "invalid_relay_expiry",
        "Encrypted relay objects must expire within seven days.",
        400,
      );
    }

    const state = await readV2State();
    if (!isApprovedDeviceForUser(state, user.id, input.uploaderDeviceId)) {
      return v2Error("approved_device_required", "An approved uploader device is required.", 403);
    }
    const authorizedUsers = authorizedUserIdsForSyncStream(state, user.id, input.streamId);
    if (!authorizedUsers) {
      return v2Error("stream_forbidden", "The active account cannot upload to this stream.", 403);
    }
    const intendedDevices = input.intendedDeviceIds.map((deviceId) =>
      state.devices.find((device) => device.id === deviceId && device.approvalState === "approved"),
    );
    if (
      new Set(input.intendedDeviceIds).size !== input.intendedDeviceIds.length ||
      intendedDevices.some((device) => !device || !authorizedUsers.has(device.userId))
    ) {
      return v2Error(
        "invalid_relay_recipients",
        "Every relay recipient must be an approved device in the authorized stream.",
        403,
      );
    }

    const relayObject = relayObjectSchema.parse({
      ...input,
      id: randomBytes(16).toString("hex"),
    });
    const storedRelayObject = {
      ...relayObject,
      ownerUserId: user.id,
      uploaderDeviceId: input.uploaderDeviceId,
      streamId: input.streamId,
      createdAt: new Date(now).toISOString(),
    };
    await updateV2State((current) => current.relayObjects.push(storedRelayObject));
    return NextResponse.json({
      relayObject: storedRelayObject,
      upload: {
        mode: "development-disabled",
        message: "Connect an S3-compatible ciphertext relay to issue a signed upload URL.",
      },
    }, { status: 201 });
  } catch (error) {
    return parseJsonError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  try {
    const input = relayAcknowledgementSchema.parse(await request.json());
    const result = await updateV2State((state) => {
      if (!isApprovedDeviceForUser(state, user.id, input.deviceId)) {
        return { kind: "forbidden" as const };
      }
      const relayObject = state.relayObjects.find(
        (candidate) =>
          candidate.id === input.id &&
          candidate.intendedDeviceIds.includes(input.deviceId) &&
          new Date(candidate.deletionDeadline).getTime() > Date.now(),
      );
      if (!relayObject) return { kind: "not_found" as const };
      if (!relayObject.acknowledgedDeviceIds.includes(input.deviceId)) {
        relayObject.acknowledgedDeviceIds.push(input.deviceId);
      }
      const allAcknowledged = relayObject.intendedDeviceIds.every((deviceId) =>
        relayObject.acknowledgedDeviceIds.includes(deviceId),
      );
      if (allAcknowledged) {
        const acknowledgedDeadline = Date.now() + 24 * 60 * 60 * 1000;
        relayObject.deletionDeadline = new Date(
          Math.min(new Date(relayObject.deletionDeadline).getTime(), acknowledgedDeadline),
        ).toISOString();
      }
      return { kind: "acknowledged" as const, relayObject, allAcknowledged };
    });
    if (result.kind === "forbidden") {
      return v2Error("approved_device_required", "An approved recipient device is required.", 403);
    }
    if (result.kind === "not_found") {
      return v2Error("relay_not_found", "The encrypted relay object is unavailable or expired.", 404);
    }
    return NextResponse.json({
      id: result.relayObject.id,
      acknowledgedDeviceIds: result.relayObject.acknowledgedDeviceIds,
      allAcknowledged: result.allAcknowledged,
      deletionDeadline: result.relayObject.deletionDeadline,
    });
  } catch (error) {
    return parseJsonError(error);
  }
}
