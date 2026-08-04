import { NextRequest, NextResponse } from "next/server";

import { readDatabase } from "@/lib/app-db";
import { getFriendProfiles } from "@/lib/social";
import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const db = await readDatabase();
  return NextResponse.json({ friends: getFriendProfiles(db, user.id) });
}
