import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { getFriendRequestsForUser } from "@/lib/social";
import { requireUser } from "@/lib/session";

type RequestAction = "accept" | "decline" | "remove";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ requestId: string }> },
) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const body = (await request.json().catch(() => null)) as { action?: RequestAction } | null;
  const action = body?.action;
  const { requestId } = await context.params;

  if (!action) {
    return NextResponse.json({ error: "action is required." }, { status: 400 });
  }

  const result = await updateDatabase((db) => {
    const requestRecord = db.friendRequests.find((entry) => entry.id === requestId);

    if (!requestRecord) {
      return { error: "Friend request not found." } as const;
    }

    const isParticipant =
      requestRecord.fromUserId === user.id || requestRecord.toUserId === user.id;

    if (!isParticipant) {
      return { error: "You cannot edit this friend request." } as const;
    }

    if (action === "accept" || action === "decline") {
      if (requestRecord.toUserId !== user.id || requestRecord.status !== "pending") {
        return { error: "This request can no longer be updated." } as const;
      }
    }

    if (action === "remove" && requestRecord.status === "accepted") {
      requestRecord.status = "removed";
      requestRecord.respondedAt = new Date().toISOString();
      return { requestRecord } as const;
    }

    if (action === "accept") {
      requestRecord.status = "accepted";
      requestRecord.respondedAt = new Date().toISOString();

      const existingThread = db.directThreads.find(
        (entry) =>
          (entry.userAId === requestRecord.fromUserId &&
            entry.userBId === requestRecord.toUserId) ||
          (entry.userAId === requestRecord.toUserId &&
            entry.userBId === requestRecord.fromUserId),
      );

      if (!existingThread) {
        db.directThreads.unshift({
          id: randomUUID(),
          userAId: requestRecord.fromUserId,
          userBId: requestRecord.toUserId,
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (action === "decline") {
      requestRecord.status = "declined";
      requestRecord.respondedAt = new Date().toISOString();
    }

    if (action === "remove" && requestRecord.status === "pending") {
      requestRecord.status = "removed";
      requestRecord.respondedAt = new Date().toISOString();
    }

    return { requestRecord } as const;
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const db = await readDatabase();
  return NextResponse.json({
    request:
      getFriendRequestsForUser(db, user.id).find((entry) => entry.id === requestId) ?? null,
  });
}
