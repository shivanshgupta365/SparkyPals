import { NextRequest, NextResponse } from "next/server";

import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (!user) return unauthorized;
  return NextResponse.json({
    entitlement: {
      familyId: `beta:${user.id}`,
      plan: "beta_family",
      capabilities: [
        "local_vault",
        "trusted_circle",
        "private_clubs",
        "e2ee_chat",
        "e2ee_rtc",
        "encrypted_backup_preview",
        "premium_activities",
      ],
      childDeviceLimit: 6,
      roomParticipantLimit: 24,
      startsAt: "2026-07-24T00:00:00.000Z",
      endsAt: null,
      purchaseOwnerId: null,
    },
  });
}
