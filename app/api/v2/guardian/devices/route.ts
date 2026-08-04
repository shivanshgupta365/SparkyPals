import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { revokeDeviceGrants } from "@/lib/server/device-auth";
import { hasActiveGuardianship, isGuardianIdentity } from "@/lib/server/guardian-authorization";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";
import { requireUser } from "@/lib/session";

const actionSchema = z.object({
  childId: z.string().min(1),
  deviceId: z.string().uuid(),
  action: z.literal("revoke"),
});

async function authorize(request: NextRequest, childId: string) {
  const { user, unauthorized } = await requireUser(request);
  if (!user) return { user: null, state: null, response: unauthorized };
  if (!isGuardianIdentity(user)) return { user: null, state: null, response: v2Error("guardian_role_required", "Guardian access is required.", 403) };
  const state = await readV2State();
  if (!hasActiveGuardianship(state.consents, user.id, childId)) {
    return { user: null, state: null, response: v2Error("guardian_relationship_required", "This guardian is not linked to that child profile.", 403) };
  }
  return { user, state, response: null };
}

export async function GET(request: NextRequest) {
  const childId = request.nextUrl.searchParams.get("childId") ?? "";
  if (!childId) return v2Error("child_id_required", "Choose a linked child profile.", 400);
  const authorization = await authorize(request, childId);
  if (!authorization.user || !authorization.state) return authorization.response;
  return NextResponse.json({
    devices: authorization.state.devices
      .filter((device) => device.userId === childId)
      .map(({ publicKeyPackage: _publicKeyPackage, ...device }) => device)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
  });
}

export async function PATCH(request: NextRequest) {
  try {
    const input = actionSchema.parse(await request.json());
    const authorization = await authorize(request, input.childId);
    if (!authorization.user) return authorization.response;
    const device = await updateV2State((state) => {
      const candidate = state.devices.find((entry) => entry.id === input.deviceId && entry.userId === input.childId);
      if (!candidate) return null;
      candidate.approvalState = "revoked";
      candidate.revokedAt = new Date().toISOString();
      return candidate;
    });
    if (!device) return v2Error("device_not_found", "That device does not belong to this child profile.", 404);
    await revokeDeviceGrants(device.id);
    return NextResponse.json({ status: "revoked", device: { id: device.id, label: device.label, revokedAt: device.revokedAt } });
  } catch (error) {
    return parseJsonError(error);
  }
}
