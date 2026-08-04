import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { getBlockedAccounts, getSafetySettings } from "@/lib/social";
import { requireUser } from "@/lib/session";
import type { SafetyDmScope } from "@/types/dashboard";

const DM_SCOPE_VALUES: SafetyDmScope[] = [
  "friends_only",
  "friends_and_mutuals",
  "everyone",
];

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const db = await readDatabase();
  return NextResponse.json({
    settings: getSafetySettings(db, user.id),
    blockedAccounts: getBlockedAccounts(db, user.id),
  });
}

export async function PATCH(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const body = (await request.json().catch(() => null)) as
    | {
        dmScope?: SafetyDmScope;
        safeContentFilter?: boolean;
        quietHoursEnabled?: boolean;
        dailyTimeLimitHours?: number;
      }
    | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (body.dmScope && !DM_SCOPE_VALUES.includes(body.dmScope)) {
    return NextResponse.json({ error: "Invalid dmScope value." }, { status: 400 });
  }

  if (
    typeof body.dailyTimeLimitHours === "number" &&
    (body.dailyTimeLimitHours < 1 || body.dailyTimeLimitHours > 12)
  ) {
    return NextResponse.json(
      { error: "dailyTimeLimitHours must be between 1 and 12." },
      { status: 400 },
    );
  }

  await updateDatabase((db) => {
    const existing = db.safetySettings.find((entry) => entry.userId === user.id);
    const now = new Date().toISOString();

    if (!existing) {
      db.safetySettings.push({
        userId: user.id,
        dmScope: body.dmScope ?? "friends_only",
        safeContentFilter: body.safeContentFilter ?? true,
        quietHoursEnabled: body.quietHoursEnabled ?? false,
        dailyTimeLimitHours: body.dailyTimeLimitHours ?? 2,
        updatedAt: now,
      });
      return;
    }

    if (body.dmScope) {
      existing.dmScope = body.dmScope;
    }
    if (typeof body.safeContentFilter === "boolean") {
      existing.safeContentFilter = body.safeContentFilter;
    }
    if (typeof body.quietHoursEnabled === "boolean") {
      existing.quietHoursEnabled = body.quietHoursEnabled;
    }
    if (typeof body.dailyTimeLimitHours === "number") {
      existing.dailyTimeLimitHours = body.dailyTimeLimitHours;
    }
    existing.updatedAt = now;
  });

  const db = await readDatabase();
  return NextResponse.json({
    settings: getSafetySettings(db, user.id),
    blockedAccounts: getBlockedAccounts(db, user.id),
  });
}
