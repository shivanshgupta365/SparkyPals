import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { getFriendRequestsForUser } from "@/lib/social";
import { captureServerEvent } from "@/lib/server/analytics";
import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const db = await readDatabase();
  return NextResponse.json({ requests: getFriendRequestsForUser(db, user.id) });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const body = (await request.json().catch(() => null)) as { targetUserId?: string } | null;
  const targetUserId = body?.targetUserId?.trim() ?? "";

  if (!targetUserId) {
    return NextResponse.json({ error: "targetUserId is required." }, { status: 400 });
  }

  if (targetUserId === user.id) {
    return NextResponse.json({ error: "You cannot friend yourself." }, { status: 400 });
  }

  const created = await updateDatabase((db) => {
    const target = db.users.find((entry) => entry.id === targetUserId);
    if (!target) {
      return { error: "Friend not found." } as const;
    }

    const blocked = db.muteBlocks.some(
      (entry) =>
        entry.type === "block" &&
        ((entry.sourceUserId === user.id && entry.targetUserId === targetUserId) ||
          (entry.sourceUserId === targetUserId && entry.targetUserId === user.id)),
    );

    if (blocked) {
      return { error: "This connection is blocked." } as const;
    }

    const latest =
      [...db.friendRequests]
        .filter(
          (entry) =>
            (entry.fromUserId === user.id && entry.toUserId === targetUserId) ||
            (entry.fromUserId === targetUserId && entry.toUserId === user.id),
        )
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0] ?? null;

    if (latest?.status === "accepted") {
      return { error: "You are already connected." } as const;
    }

    if (latest?.status === "pending") {
      return { error: "A request is already pending." } as const;
    }

    const createdRequest = {
      id: randomUUID(),
      fromUserId: user.id,
      toUserId: targetUserId,
      status: "pending" as const,
      createdAt: new Date().toISOString(),
      respondedAt: null,
    };

    db.friendRequests.unshift(createdRequest);
    return { createdRequest } as const;
  });

  if ("error" in created) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }

  const db = await readDatabase();
  await captureServerEvent({
    distinctId: user.id,
    event: "friend_request_sent",
  });
  return NextResponse.json(
    {
      request:
        getFriendRequestsForUser(db, user.id).find((entry) => entry.id === created.createdRequest.id) ??
        null,
    },
    { status: 201 },
  );
}
