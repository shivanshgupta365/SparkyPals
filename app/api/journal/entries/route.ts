import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { getClientIp } from "@/lib/server/request";
import { requireUser } from "@/lib/session";
import type { JournalMood } from "@/types/dashboard";

const VALID_MOODS: JournalMood[] = ["Proud", "Calm", "Curious", "Energetic"];

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const db = await readDatabase();
  return NextResponse.json({
    entries: db.journalEntries
      .filter((entry) => entry.userId === user.id)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    reflections: db.journalReflections
      .filter((entry) => entry.userId === user.id)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
  });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:journal:entries:${user.id}:${ip}`, 30, 60);
  if (limited) {
    return NextResponse.json({ error: "Too many journal saves. Try again shortly." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { title?: string; body?: string; mood?: JournalMood }
    | null;
  const title = body?.title?.trim() ?? "";
  const content = body?.body?.trim() ?? "";
  const mood = body?.mood;

  if (!title || !content || !mood || !VALID_MOODS.includes(mood)) {
    return NextResponse.json({ error: "Title, mood, and entry text are required." }, { status: 400 });
  }

  const created = await updateDatabase((db) => {
    const entry = {
      id: randomUUID(),
      userId: user.id,
      title,
      body: content,
      mood,
      createdAt: new Date().toISOString(),
    };

    db.journalEntries.push(entry);
    return entry;
  });

  return NextResponse.json({ entry: created }, { status: 201 });
}
