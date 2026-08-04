import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { getMuteBlockState } from "@/lib/social";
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

  const body = (await request.json().catch(() => null)) as { targetUserId?: string } | null;
  const targetUserId = body?.targetUserId ?? "";
  if (!targetUserId) {
    return NextResponse.json({ error: "targetUserId is required." }, { status: 400 });
  }

  await updateDatabase((db) => {
    const existing = db.muteBlocks.find(
      (entry) =>
        entry.sourceUserId === user.id &&
        entry.targetUserId === targetUserId &&
        entry.type === "mute",
    );

    if (existing) {
      db.muteBlocks = db.muteBlocks.filter((entry) => entry.id !== existing.id);
      return;
    }

    db.muteBlocks.push({
      id: randomUUID(),
      sourceUserId: user.id,
      targetUserId,
      type: "mute",
      createdAt: new Date().toISOString(),
    });
  });

  const db = await readDatabase();
  return NextResponse.json({ state: getMuteBlockState(db, user.id) });
}
