import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { FIXED_REACTION_SET } from "@/lib/social";
import { captureServerEvent } from "@/lib/server/analytics";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { publishRealtimeEvent } from "@/lib/server/realtime/publisher";
import { getClientIp } from "@/lib/server/request";
import { requireUser } from "@/lib/session";

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:messages:react:${user.id}:${ip}`, 180, 60);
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
    const message = db.messages.find((entry) => entry.id === messageId);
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

  if ("error" in outcome) {
    return NextResponse.json({ error: outcome.error }, { status: 404 });
  }

  const db = await readDatabase();
  const message = db.messages.find((entry) => entry.id === messageId);
  await publishRealtimeEvent("thread:message_reacted", {
    scope: "server",
    messageId,
    userId: user.id,
    emoji,
  });
  await captureServerEvent({
    distinctId: user.id,
    event: "chat_message_reacted",
    properties: { scope: "server" },
  });
  return NextResponse.json({ reactions: message?.reactions ?? [] });
}
