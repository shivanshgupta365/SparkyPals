import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireChildUser } from "@/lib/session";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";
import { isApprovedDeviceForUser } from "@sparkypals/sync";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";

const keyPackageSchema = z.object({
  deviceId: z.string().min(1),
  cipherSuite: z.string().min(1).default("MLS_128_DHKEMX25519_AES128GCM_SHA256_Ed25519"),
  encodedPackage: z.string().min(32).max(64 * 1024),
});

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const targetUserId = request.nextUrl.searchParams.get("userId") ?? user.id;
  const state = await readV2State();
  const isTrustedTarget =
    targetUserId === user.id ||
    state.relationships.some(
      (relationship) =>
        relationship.status === "approved" &&
        ((relationship.requesterId === user.id && relationship.recipientId === targetUserId) ||
          (relationship.requesterId === targetUserId && relationship.recipientId === user.id)),
    ) ||
    state.clubs.some(
      (club) =>
        club.approvalState === "approved" &&
        club.memberIds.includes(user.id) &&
        club.memberIds.includes(targetUserId),
    );
  if (!isTrustedTarget) {
    return v2Error("key_target_forbidden", "Key packages are only available inside approved relationships.", 403);
  }
  return NextResponse.json({
    keyPackages: state.keyPackages
      .filter((keyPackage) => keyPackage.userId === targetUserId && !keyPackage.consumedAt)
      .map(({ id, userId, deviceId, cipherSuite, encodedPackage, createdAt }) => ({
        id,
        userId,
        deviceId,
        cipherSuite,
        encodedPackage,
        createdAt,
      })),
  });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const limited = await enforceV2RateLimit({
    request,
    userId: user.id,
    scope: "key-package-publish",
    limit: 50,
    windowSeconds: 60 * 60,
  });
  if (limited) return limited;
  try {
    const input = keyPackageSchema.parse(await request.json());
    const state = await readV2State();
    if (!isApprovedDeviceForUser(state, user.id, input.deviceId)) {
      return v2Error(
        "approved_device_required",
        "Only an approved device can publish its key package.",
        403,
      );
    }
    const keyPackage = {
      id: randomUUID(),
      userId: user.id,
      deviceId: input.deviceId,
      cipherSuite: input.cipherSuite,
      encodedPackage: input.encodedPackage,
      createdAt: new Date().toISOString(),
      consumedAt: null,
    };
    await updateV2State((state) => state.keyPackages.push(keyPackage));
    return NextResponse.json({ keyPackage }, { status: 201 });
  } catch (error) {
    return parseJsonError(error);
  }
}
