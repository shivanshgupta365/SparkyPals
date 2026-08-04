import { NextRequest, NextResponse } from "next/server";

import { readDatabase } from "@/lib/app-db";
import { getDirectThread, getFriendProfileById } from "@/lib/social";
import { requireUser } from "@/lib/session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ friendId: string }> },
) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const { friendId } = await context.params;
  const db = await readDatabase();
  const friend = getFriendProfileById(db, user.id, friendId);

  if (friend.friendshipStatus !== "accepted") {
    return NextResponse.json({ error: "Direct threads require accepted friends." }, { status: 403 });
  }

  return NextResponse.json({ thread: getDirectThread(db, user.id, friendId) });
}
