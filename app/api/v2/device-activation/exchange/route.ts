import { NextRequest, NextResponse } from "next/server";

import { deviceActivationExchangeSchema } from "@sparkypals/contracts";

import { exchangeDeviceActivation } from "@/lib/server/device-auth";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";

export async function POST(request: NextRequest) {
  try {
    const input = deviceActivationExchangeSchema.parse(await request.json());
    const limited = await enforceV2RateLimit({
      request,
      userId: input.activationId,
      scope: "device-activation-exchange",
      limit: 120,
      windowSeconds: 10 * 60,
    });
    if (limited) return limited;
    const result = await exchangeDeviceActivation(input.activationId, input.pollSecret);
    if (result.status === "pending") {
      return NextResponse.json({ status: "pending" }, { status: 202 });
    }
    if (result.status === "approved") {
      return NextResponse.json({ status: "approved", ...result.tokens });
    }
    if (result.status === "expired") {
      return v2Error("device_activation_expired", "This device code expired. Start again.", 410);
    }
    if (result.status === "denied") {
      return v2Error("device_activation_denied", "This device was not approved.", 403);
    }
    return v2Error("device_activation_invalid", "That device activation request is invalid.", 404);
  } catch (error) {
    return parseJsonError(error);
  }
}
