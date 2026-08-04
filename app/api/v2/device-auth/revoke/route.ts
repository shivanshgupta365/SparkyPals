import { NextRequest, NextResponse } from "next/server";

import { revokeDeviceGrants } from "@/lib/server/device-auth";
import { requireChildUser } from "@/lib/session";
import { v2Error } from "@/lib/server/v2/response";

export async function POST(request: NextRequest) {
  const { user, deviceId, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  if (!deviceId) return v2Error("device_token_required", "Use the connected desktop device to disconnect it.", 400);
  await revokeDeviceGrants(deviceId);
  return NextResponse.json({ status: "revoked", deviceId });
}
