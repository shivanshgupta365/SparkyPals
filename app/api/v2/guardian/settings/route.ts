import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/session";
import {
  hasActiveGuardianship,
  isGuardianIdentity,
} from "@/lib/server/guardian-authorization";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError } from "@/lib/server/v2/response";

const guardianSettingsSchema = z.object({
  childId: z.string().min(1),
  friendApprovalRequired: z.boolean(),
  clubApprovalRequired: z.boolean(),
  newDeviceApprovalRequired: z.boolean(),
  quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  privateLockScreenNotifications: z.boolean(),
  storageQuotaBytes: z.number().int().min(1024 * 1024 * 1024).max(50 * 1024 * 1024 * 1024),
});

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (!user) return unauthorized;
  if (!isGuardianIdentity(user)) {
    return NextResponse.json(
      { error: { code: "guardian_role_required", message: "A guardian account is required." } },
      { status: 403 },
    );
  }
  const childId = request.nextUrl.searchParams.get("childId") ?? user.id;
  const state = await readV2State();
  if (!hasActiveGuardianship(state.consents, user.id, childId)) {
    return NextResponse.json(
      { error: { code: "guardianship_required", message: "An active guardianship grant is required." } },
      { status: 403 },
    );
  }
  return NextResponse.json({
    settings: state.guardianSettings.find(
      (settings) => settings.guardianId === user.id && settings.childId === childId,
    ) ?? {
      guardianId: user.id,
      childId,
      friendApprovalRequired: true,
      clubApprovalRequired: true,
      newDeviceApprovalRequired: true,
      quietHoursStart: "21:00",
      quietHoursEnd: "07:00",
      privateLockScreenNotifications: true,
      storageQuotaBytes: 5 * 1024 * 1024 * 1024,
      updatedAt: null,
    },
  });
}

export async function PUT(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (!user) return unauthorized;
  if (!isGuardianIdentity(user)) {
    return NextResponse.json(
      { error: { code: "guardian_role_required", message: "A guardian account is required." } },
      { status: 403 },
    );
  }
  try {
    const input = guardianSettingsSchema.parse(await request.json());
    const state = await readV2State();
    if (!hasActiveGuardianship(state.consents, user.id, input.childId)) {
      return NextResponse.json(
        { error: { code: "guardianship_required", message: "An active guardianship grant is required." } },
        { status: 403 },
      );
    }
    const settings = { guardianId: user.id, ...input, updatedAt: new Date().toISOString() };
    await updateV2State((state) => {
      state.guardianSettings = state.guardianSettings.filter(
        (candidate) => !(candidate.guardianId === user.id && candidate.childId === input.childId),
      );
      state.guardianSettings.push(settings);
    });
    return NextResponse.json({ settings });
  } catch (error) {
    return parseJsonError(error);
  }
}
