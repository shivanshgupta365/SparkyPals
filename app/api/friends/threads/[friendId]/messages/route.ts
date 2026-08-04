import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { getDirectThread, getFriendProfileById } from "@/lib/social";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { publishRealtimeEvent } from "@/lib/server/realtime/publisher";
import { getClientIp } from "@/lib/server/request";
import { requireUser } from "@/lib/session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ friendId: string }> },
) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const { friendId } = await context.params;
  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:friends:dm:create:${user.id}:${ip}`, 60, 60);
  if (limited) {
    return NextResponse.json({ error: "You are sending messages too quickly. Slow down a bit." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { body?: string; replyToMessageId?: string | null }
    | null;
  const messageBody = body?.body?.trim() ?? "";
  const replyToMessageId = body?.replyToMessageId ?? null;

  if (!messageBody) {
    return NextResponse.json({ error: "Message body is required." }, { status: 400 });
  }

  if (messageBody.length > 500) {
    return NextResponse.json({ error: "Message must be 500 characters or fewer." }, { status: 400 });
  }

  const created = await updateDatabase((db) => {
    const friend = getFriendProfileById(db, user.id, friendId);

    if (friend.friendshipStatus !== "accepted") {
      return { error: "Direct messages require accepted friends." } as const;
    }

    let thread = db.directThreads.find(
      (entry) =>
        (entry.userAId === user.id && entry.userBId === friendId) ||
        (entry.userAId === friendId && entry.userBId === user.id),
    );

    if (!thread) {
      thread = {
        id: randomUUID(),
        userAId: user.id,
        userBId: friendId,
        createdAt: new Date().toISOString(),
      };
      db.directThreads.unshift(thread);
    }

    if (
      replyToMessageId &&
      !db.directMessages.some(
        (entry) => entry.id === replyToMessageId && entry.threadId === thread.id,
      )
    ) {
      return { error: "Reply target not found." } as const;
    }

    const message = {
      id: randomUUID(),
      threadId: thread.id,
      senderId: user.id,
      body: messageBody,
      createdAt: new Date().toISOString(),
      reactions: [],
      replyToMessageId,
    };

    db.directMessages.push(message);
    return { threadId: thread.id, friendId } as const;
  });

  if ("error" in created) {
    return NextResponse.json({ error: created.error }, { status: 403 });
  }

  const db = await readDatabase();
  await publishRealtimeEvent("thread:message_created", {
    scope: "direct",
    userId: user.id,
    friendId: created.friendId,
    threadId: created.threadId,
  });
  return NextResponse.json(
    { thread: getDirectThread(db, user.id, friendId) },
    { status: 201 },
  );
}
