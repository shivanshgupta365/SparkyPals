import { NextRequest, NextResponse } from "next/server";

import { deviceRefreshRequestSchema } from "@sparkypals/contracts";

import { refreshDeviceTokens } from "@/lib/server/device-auth";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";

export async function POST(request: NextRequest) {
  try {
    const input = deviceRefreshRequestSchema.parse(await request.json());
    const limited = await enforceV2RateLimit({
      request,
      userId: input.deviceId,
      scope: "device-token-refresh",
      limit: 30,
      windowSeconds: 10 * 60,
    });
    if (limited) return limited;
    const result = await refreshDeviceTokens(input);
    if ("error" in result) {
      return v2Error(result.error ?? "device_refresh_failed", "This device session could not be refreshed. Connect the device again.", 401);
    }
    return NextResponse.json(result.tokens);
  } catch (error) {
    return parseJsonError(error);
  }
}
