import { NextRequest, NextResponse } from "next/server";

import { updateDatabase } from "@/lib/app-db";
import { FIXED_REACTION_SET } from "@/lib/social";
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
  const limited = await hitRateLimit(`rl:friends:group:react:${user.id}:${ip}`, 180, 60);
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

  const result = await updateDatabase((db) => {
    const group = db.friendGroups.find((entry) => entry.id === groupId);
    if (!group || !group.memberUserIds.includes(user.id)) {
      return { error: "Group not found." } as const;
    }

    const message = db.friendGroupMessages.find(
      (entry) => entry.id === messageId && entry.groupId === groupId,
    );
    if (!message) {
      return { error: "Message not found." } as const;
    }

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

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 404 });
  }

  await publishRealtimeEvent("thread:message_reacted", {
    scope: "group",
    userId: user.id,
    groupId,
    messageId,
    emoji,
  });
  return NextResponse.json({ ok: true });
}
