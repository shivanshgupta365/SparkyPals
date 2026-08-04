import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireChildUser } from "@/lib/session";
import { revokeDeviceGrants } from "@/lib/server/device-auth";
import { updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";

const deviceActionSchema = z.object({
  action: z.enum(["approve", "revoke"]),
});

export async function PATCH(request: NextRequest, context: { params: Promise<{ deviceId: string }> }) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  try {
    const { action } = deviceActionSchema.parse(await request.json());
    if (action === "approve" && process.env.NODE_ENV === "production") {
      return v2Error(
        "guardian_device_approval_required",
        "Device approval requires the verified guardian or recovery-code flow.",
        501,
      );
    }
    const { deviceId } = await context.params;
    const device = await updateV2State((state) => {
      const candidate = state.devices.find((entry) => entry.id === deviceId && entry.userId === user.id);
      if (!candidate) return null;
      candidate.approvalState = action === "approve" ? "approved" : "revoked";
      candidate.revokedAt = action === "revoke" ? new Date().toISOString() : null;
      return candidate;
    });
    if (!device) return v2Error("device_not_found", "That device does not belong to this account.", 404);
    if (action === "revoke") await revokeDeviceGrants(device.id);
    return NextResponse.json({ device, keyRotationRequired: action === "revoke" });
  } catch (error) {
    return parseJsonError(error);
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ deviceId: string }> }) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const { deviceId } = await context.params;
  const revoked = await updateV2State((state) => {
    const device = state.devices.find((candidate) => candidate.id === deviceId && candidate.userId === user.id);
    if (!device) return false;
    device.approvalState = "revoked";
    device.revokedAt = new Date().toISOString();
    return true;
  });
  if (!revoked) return v2Error("device_not_found", "That device does not belong to this account.", 404);
  await revokeDeviceGrants(deviceId);
  return NextResponse.json({ status: "revoked", deviceId });
}
