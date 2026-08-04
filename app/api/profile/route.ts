import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { buildProfileViewModel, serializeUser } from "@/lib/social";
import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const db = await readDatabase();
  return NextResponse.json({ profile: buildProfileViewModel(db, user.id) });
}

export async function PATCH(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const body = (await request.json().catch(() => null)) as
    | { displayName?: string; currentStatus?: string }
    | null;

  const displayName = body?.displayName?.trim();
  const currentStatus = body?.currentStatus?.trim();

  if (!displayName && !currentStatus) {
    return NextResponse.json(
      { error: "At least one profile field is required." },
      { status: 400 },
    );
  }

  const updated = await updateDatabase((db) => {
    const target = db.users.find((entry) => entry.id === user.id);
    if (!target) {
      return { error: "Profile not found." } as const;
    }

    if (displayName) {
      target.name = displayName.slice(0, 32);
      target.avatarInitials = target.name
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("")
        .slice(0, 2);
    }

    if (typeof currentStatus === "string" && currentStatus.length > 0) {
      target.currentStatus = currentStatus.slice(0, 72);
    }

    return { user: serializeUser(target) } as const;
  });

  if ("error" in updated) {
    return NextResponse.json({ error: updated.error }, { status: 404 });
  }

  return NextResponse.json({ user: updated.user });
}
