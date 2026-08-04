import { NextRequest, NextResponse } from "next/server";

import { deviceActivationStartSchema } from "@sparkypals/contracts";

import { createDeviceActivation } from "@/lib/server/device-auth";
import { serverConfig } from "@/lib/server/config";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";

export async function POST(request: NextRequest) {
  const limited = await enforceV2RateLimit({
    request,
    userId: null,
    scope: "device-activation-start",
    limit: 8,
    windowSeconds: 10 * 60,
  });
  if (limited) return limited;
  try {
    const input = deviceActivationStartSchema.parse(await request.json());
    const origin = serverConfig.appBaseUrl || request.nextUrl.origin;
    return NextResponse.json(await createDeviceActivation(input, origin), { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "device_public_key_invalid") {
      return v2Error("device_public_key_invalid", "Use a public P-256 device identity key.", 400);
    }
    return parseJsonError(error);
  }
}
