import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { getMuteBlockState } from "@/lib/social";
import { captureServerEvent } from "@/lib/server/analytics";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { publishRealtimeEvent } from "@/lib/server/realtime/publisher";
import { getClientIp } from "@/lib/server/request";
import { updateV2State } from "@/lib/server/v2/local-state";
import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const db = await readDatabase();
  return NextResponse.json({ state: getMuteBlockState(db, user.id) });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:safety:block:${user.id}:${ip}`, 60, 60);
  if (limited) {
    return NextResponse.json({ error: "Too many block updates. Try again shortly." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as {
    targetUserId?: string;
    blocked?: boolean;
  } | null;
  const targetUserId = body?.targetUserId ?? "";
  const blocked = body?.blocked !== false;
  if (!targetUserId) {
    return NextResponse.json({ error: "targetUserId is required." }, { status: 400 });
  }
  if (targetUserId === user.id) {
    return NextResponse.json({ error: "You cannot block your own account." }, { status: 400 });
  }

  const updated = await updateDatabase((db) => {
    if (!db.users.some((candidate) => candidate.id === targetUserId)) {
      return false;
    }
    const existing = db.muteBlocks.find(
      (entry) =>
        entry.sourceUserId === user.id &&
        entry.targetUserId === targetUserId &&
        entry.type === "block",
    );

    if (!blocked && existing) {
      db.muteBlocks = db.muteBlocks.filter((entry) => entry.id !== existing.id);
      return true;
    }

    if (blocked && !existing) db.muteBlocks.push({
      id: randomUUID(),
      sourceUserId: user.id,
      targetUserId,
      type: "block",
      createdAt: new Date().toISOString(),
    });
    if (blocked) {
      db.directCalls = db.directCalls.filter(
        (call) =>
          !(
            (call.userAId === user.id && call.userBId === targetUserId) ||
            (call.userAId === targetUserId && call.userBId === user.id)
          ),
      );
    }
    return true;
  });
  if (!updated) {
    return NextResponse.json({ error: "Target account not found." }, { status: 404 });
  }

  await updateV2State((state) => {
    const relationship = state.relationships.find(
      (candidate) =>
        (candidate.requesterId === user.id && candidate.recipientId === targetUserId) ||
        (candidate.requesterId === targetUserId && candidate.recipientId === user.id),
    );
    if (relationship) {
      relationship.status = blocked ? "blocked" : "rejected";
      relationship.updatedAt = new Date().toISOString();
    }
  });

  const db = await readDatabase();
  await publishRealtimeEvent("safety:block_updated", {
    sourceUserId: user.id,
    targetUserId,
    blocked,
  });
  await captureServerEvent({
    distinctId: user.id,
    event: blocked ? "safety_block_created" : "safety_block_removed",
  });
  return NextResponse.json({ state: getMuteBlockState(db, user.id) });
}
