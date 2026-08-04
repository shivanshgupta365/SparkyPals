import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { getAcceptedFriends, getFriendGroups } from "@/lib/social";
import { captureServerEvent } from "@/lib/server/analytics";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { getClientIp } from "@/lib/server/request";
import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const db = await readDatabase();
  return NextResponse.json({ groups: getFriendGroups(db, user.id) });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:friends:groups:create:${user.id}:${ip}`, 20, 300);
  if (limited) {
    return NextResponse.json({ error: "Too many group creation attempts. Try again later." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { name?: string; memberUserIds?: string[] }
    | null;
  const name = body?.name?.trim() ?? "";
  const memberUserIds = Array.from(new Set(body?.memberUserIds ?? []));

  if (!name) {
    return NextResponse.json({ error: "Group name is required." }, { status: 400 });
  }

  if (name.length > 40) {
    return NextResponse.json({ error: "Group name must be 40 characters or fewer." }, { status: 400 });
  }

  const totalMembers = new Set([user.id, ...memberUserIds]);
  if (totalMembers.size > 10) {
    return NextResponse.json(
      { error: "Groups support up to 10 total members including the creator." },
      { status: 400 },
    );
  }

  const created = await updateDatabase((db) => {
    const acceptedFriendIds = new Set(getAcceptedFriends(db, user.id).map((friend) => friend.userId));
    const invalid = [...memberUserIds].find((id) => !acceptedFriendIds.has(id));
    if (invalid) {
      return { error: "Only accepted friends can be added to a group." } as const;
    }

    const now = new Date().toISOString();
    const group = {
      id: randomUUID(),
      ownerUserId: user.id,
      name,
      memberUserIds: [...totalMembers],
      createdAt: now,
      updatedAt: now,
    };
    db.friendGroups.unshift(group);
    return { groupId: group.id } as const;
  });

  if ("error" in created) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }

  const db = await readDatabase();
  await captureServerEvent({
    distinctId: user.id,
    event: "friend_group_created",
  });
  return NextResponse.json({ groups: getFriendGroups(db, user.id) }, { status: 201 });
}
