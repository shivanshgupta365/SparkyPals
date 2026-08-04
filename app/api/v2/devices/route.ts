import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { deviceIdentitySchema, devicePlatformSchema } from "@sparkypals/contracts";
import { z } from "zod";

import { requireChildUser } from "@/lib/session";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError } from "@/lib/server/v2/response";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";

const registerDeviceSchema = z.object({
  platform: devicePlatformSchema,
  label: z.string().trim().min(1).max(80),
  publicKeyPackage: z.string().min(32).max(64 * 1024),
});

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const state = await readV2State();
  return NextResponse.json({ devices: state.devices.filter((device) => device.userId === user.id) });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const limited = await enforceV2RateLimit({
    request,
    userId: user.id,
    scope: "device-register",
    limit: 10,
    windowSeconds: 60 * 60,
  });
  if (limited) return limited;
  try {
    const body = registerDeviceSchema.parse(await request.json());
    const platform = body.platform;
    // Registration and approval are separate trust steps. A stolen web session
    // must never mint an immediately trusted desktop device.
    const approvalState = "pending";
    const device = deviceIdentitySchema.parse({
      id: randomUUID(),
      userId: user.id,
      label: body.label,
      platform,
      publicKeyPackage: body.publicKeyPackage,
      approvalState,
      lastSyncCursor: null,
      createdAt: new Date().toISOString(),
      revokedAt: null,
    });
    const inserted = await updateV2State((state) => {
      if (
        state.devices.some(
          (candidate) =>
            candidate.userId === user.id &&
            candidate.publicKeyPackage === device.publicKeyPackage &&
            candidate.approvalState !== "revoked",
        )
      ) {
        return false;
      }
      state.devices.push(device);
      return true;
    });
    if (!inserted) {
      return NextResponse.json(
        { error: { code: "device_key_conflict", message: "That active device key is already registered." } },
        { status: 409 },
      );
    }
    return NextResponse.json({ device }, { status: 201 });
  } catch (error) {
    return parseJsonError(error);
  }
}
