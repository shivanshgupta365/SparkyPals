import { NextRequest, NextResponse } from "next/server";

import { readDatabase } from "@/lib/app-db";
import { getFriendGroupThread } from "@/lib/social";
import { requireUser } from "@/lib/session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> },
) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const { groupId } = await context.params;
  const db = await readDatabase();

  try {
    return NextResponse.json({ thread: getFriendGroupThread(db, user.id, groupId) });
  } catch {
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  }
}
