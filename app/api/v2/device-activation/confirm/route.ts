import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { readDatabase } from "@/lib/app-db";
import { canChildSelfRegister } from "@/lib/server/child-access-policy";
import { approveDeviceActivation } from "@/lib/server/device-auth";
import { activeGuardianChildIds, hasActiveGuardianship } from "@/lib/server/guardian-authorization";
import { readV2State } from "@/lib/server/v2/local-state";
import { getUserFromSessionToken, SESSION_COOKIE } from "@/lib/session";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";

const confirmationSchema = z.object({
  code: z.string().trim().transform((value) => value.toUpperCase().replace(/[^A-Z2-9]/g, "")).refine((value) => value.length === 8),
  childId: z.string().min(1).optional(),
});

function normalizeCode(value: string) {
  const compact = value.toUpperCase().replace(/[^A-Z2-9]/g, "");
  return compact.length === 8 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : null;
}

export async function GET(request: NextRequest) {
  const confirmer = await getUserFromSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!confirmer) return v2Error("browser_sign_in_required", "Sign in in this browser before approving a device.", 401);
  const code = normalizeCode(request.nextUrl.searchParams.get("code") ?? "");
  if (!code) return v2Error("device_code_invalid", "Enter the eight-character code from the desktop app.", 400);
  const [state, db] = await Promise.all([readV2State(), readDatabase()]);
  const activation = state.deviceActivations.find((entry) => entry.userCode === code && entry.status === "pending");
  if (!activation) return v2Error("device_activation_not_found", "This device code was not found or is no longer pending.", 404);
  if (new Date(activation.expiresAt).getTime() <= Date.now()) {
    return v2Error("device_activation_expired", "This device code expired. Start again from the app.", 410);
  }
  const childIds = confirmer.role === "guardian"
    ? activeGuardianChildIds(state.consents, confirmer.id)
    : confirmer.role === "child"
      ? [confirmer.id]
      : [];
  const children = db.users
    .filter((entry) => childIds.includes(entry.id) && entry.role === "child")
    .map((entry) => ({ id: entry.id, name: entry.name, handle: entry.handle, ageBand: entry.ageBand }));
  return NextResponse.json({
    activation: { label: activation.label, platform: activation.platform, expiresAt: activation.expiresAt },
    children,
    confirmer: { name: confirmer.name, role: confirmer.role },
  });
}

export async function POST(request: NextRequest) {
  const confirmer = await getUserFromSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!confirmer) return v2Error("browser_sign_in_required", "Sign in in this browser before approving a device.", 401);
  try {
    const input = confirmationSchema.parse(await request.json());
    const code = `${input.code.slice(0, 4)}-${input.code.slice(4)}`;
    const state = await readV2State();
    const db = await readDatabase();
    let childId: string;

    if (confirmer.role === "child") {
      childId = confirmer.id;
      const guardianSetting = state.guardianSettings.find((entry) => entry.childId === childId);
      const canSelfApprove =
        process.env.NODE_ENV !== "production" ||
        (canChildSelfRegister(confirmer.ageBand) && !guardianSetting?.newDeviceApprovalRequired);
      if (!canSelfApprove) {
        return v2Error("guardian_device_approval_required", "A linked guardian must approve this device.", 403);
      }
    } else if (confirmer.role === "guardian") {
      childId = input.childId ?? "";
      if (!childId || !hasActiveGuardianship(state.consents, confirmer.id, childId)) {
        return v2Error("guardian_relationship_required", "This guardian is not linked to that child profile.", 403);
      }
    } else {
      return v2Error("guardian_or_child_required", "Use a linked guardian or eligible child profile.", 403);
    }

    const child = db.users.find((entry) => entry.id === childId && entry.role === "child");
    if (!child) return v2Error("child_not_found", "That child profile was not found.", 404);
    const result = await approveDeviceActivation({ userCode: code, childUserId: childId, approvedByUserId: confirmer.id });
    if ("error" in result) {
      return result.error === "activation_expired"
        ? v2Error("device_activation_expired", "This code expired. Start again from the desktop app.", 410)
        : v2Error("device_activation_not_found", "Check the code and try again.", 404);
    }
    return NextResponse.json({
      status: "approved",
      device: {
        id: result.device.id,
        label: result.device.label,
        platform: result.device.platform,
        childName: child.name,
      },
    });
  } catch (error) {
    return parseJsonError(error);
  }
}
