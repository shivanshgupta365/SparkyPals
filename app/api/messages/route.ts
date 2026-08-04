import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { createUserLookup, getChannelMessages, serializeMessage } from "@/lib/social";
import { captureServerEvent } from "@/lib/server/analytics";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { publishRealtimeEvent } from "@/lib/server/realtime/publisher";
import { getClientIp } from "@/lib/server/request";
import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const channelId = request.nextUrl.searchParams.get("channelId");
  if (!channelId) {
    return NextResponse.json({ error: "channelId is required." }, { status: 400 });
  }

  const db = await readDatabase();
  return NextResponse.json({ messages: getChannelMessages(db, user.id, channelId) });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:messages:create:${user.id}:${ip}`, 60, 60);
  if (limited) {
    return NextResponse.json({ error: "You are sending messages too quickly. Slow down a bit." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { channelId?: string; body?: string; replyToMessageId?: string | null }
    | null;
  const channelId = body?.channelId ?? "";
  const messageBody = body?.body?.trim() ?? "";
  const replyToMessageId = body?.replyToMessageId ?? null;

  if (!channelId || !messageBody) {
    return NextResponse.json({ error: "Channel and message are required." }, { status: 400 });
  }

  if (messageBody.length > 500) {
    return NextResponse.json({ error: "Message must be 500 characters or fewer." }, { status: 400 });
  }

  const created = await updateDatabase((db) => {
    const channel = db.channels.find((entry) => entry.id === channelId);
    if (!channel) {
      return { error: "Channel not found." } as const;
    }

    if (
      replyToMessageId &&
      !db.messages.some((entry) => entry.id === replyToMessageId && entry.channelId === channelId)
    ) {
      return { error: "Reply target not found." } as const;
    }

    const message = {
      id: randomUUID(),
      serverId: channel.serverId,
      channelId,
      userId: user.id,
      body: messageBody,
      createdAt: new Date().toISOString(),
      role: "Member" as const,
      reactions: [],
      replyToMessageId,
    };

    db.messages.push(message);
    return { message } as const;
  });

  if ("error" in created) {
    return NextResponse.json({ error: created.error }, { status: 404 });
  }

  const db = await readDatabase();
  const message = db.messages.find((entry) => entry.id === created.message.id) ?? created.message;

  const channelMessages = db.messages
    .filter((entry) => entry.channelId === message.channelId)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));

  const serializedMessage = serializeMessage(message, user.id, createUserLookup(db), channelMessages);
  await publishRealtimeEvent("thread:message_created", {
    scope: "server",
    serverId: message.serverId,
    channelId: message.channelId,
    messageId: message.id,
    authorId: message.userId,
  });
  await captureServerEvent({
    distinctId: user.id,
    event: "chat_message_sent",
    properties: {
      scope: "server",
      reply: Boolean(replyToMessageId),
    },
  });

  return NextResponse.json({
    message: serializedMessage,
  }, { status: 201 });
}
