import { NextRequest, NextResponse } from "next/server";

import { updateDatabase } from "@/lib/app-db";
import { FIXED_REACTION_SET, getFriendProfileById } from "@/lib/social";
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
  const limited = await hitRateLimit(`rl:friends:dm:react:${user.id}:${ip}`, 180, 60);
  if (limited) {
    return NextResponse.json({ error: "Too many reaction updates. Try again shortly." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { messageId?: string; emoji?: string }
    | null;
  const messageId = body?.messageId ?? "";
  const emoji = body?.emoji ?? "";

  if (!messageId || !emoji) {
    return NextResponse.json({ error: "messageId and emoji are required." }, { status: 400 });
  }

  if (!FIXED_REACTION_SET.includes(emoji as (typeof FIXED_REACTION_SET)[number])) {
    return NextResponse.json({ error: "Unsupported emoji." }, { status: 400 });
  }

  const outcome = await updateDatabase((db) => {
    const friend = getFriendProfileById(db, user.id, friendId);
    if (friend.friendshipStatus !== "accepted") {
      return { error: "Direct messages require accepted friends." } as const;
    }

    const thread = db.directThreads.find(
      (entry) =>
        (entry.userAId === user.id && entry.userBId === friendId) ||
        (entry.userAId === friendId && entry.userBId === user.id),
    );
    if (!thread) {
      return { error: "Thread not found." } as const;
    }

    const message = db.directMessages.find(
      (entry) => entry.id === messageId && entry.threadId === thread.id,
    );
    if (!message) {
      return { error: "Message not found." } as const;
    }

    message.reactions = message.reactions ?? [];
    let reaction = message.reactions.find((entry) => entry.emoji === emoji);
    if (!reaction) {
      reaction = { emoji, userIds: [] };
      message.reactions.push(reaction);
    }

    if (reaction.userIds.includes(user.id)) {
      reaction.userIds = reaction.userIds.filter((id) => id !== user.id);
    } else {
      reaction.userIds.push(user.id);
    }

    message.reactions = message.reactions.filter((entry) => entry.userIds.length > 0);
    return { ok: true } as const;
  });

  if ("error" in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: 404 });
  }

  await publishRealtimeEvent("thread:message_reacted", {
    scope: "direct",
    userId: user.id,
    friendId,
    messageId,
    emoji,
  });
  return NextResponse.json({ ok: true });
}
