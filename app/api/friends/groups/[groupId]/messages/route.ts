import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { getFriendGroupThread } from "@/lib/social";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { publishRealtimeEvent } from "@/lib/server/realtime/publisher";
import { getClientIp } from "@/lib/server/request";
import { requireUser } from "@/lib/session";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> },
) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const { groupId } = await context.params;
  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:friends:group:create:${user.id}:${ip}`, 60, 60);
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
    const group = db.friendGroups.find((entry) => entry.id === groupId);
    if (!group || !group.memberUserIds.includes(user.id)) {
      return { error: "Group not found." } as const;
    }

    if (
      replyToMessageId &&
      !db.friendGroupMessages.some(
        (entry) => entry.id === replyToMessageId && entry.groupId === groupId,
      )
    ) {
      return { error: "Reply target not found." } as const;
    }

    db.friendGroupMessages.push({
      id: randomUUID(),
      groupId,
      senderId: user.id,
      body: messageBody,
      createdAt: new Date().toISOString(),
      reactions: [],
      replyToMessageId,
    });
    group.updatedAt = new Date().toISOString();

    return { ok: true } as const;
  });

  if ("error" in created) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }

  const db = await readDatabase();
  await publishRealtimeEvent("thread:message_created", {
    scope: "group",
    userId: user.id,
    groupId,
  });
  try {
    return NextResponse.json({ thread: getFriendGroupThread(db, user.id, groupId) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  }
}
