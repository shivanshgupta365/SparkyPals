import { NextRequest, NextResponse } from "next/server";

import {
  deleteAllSessionsForUser,
  listSessionsForUser,
  requireUser,
  sessionRecordMatchesToken,
  SESSION_COOKIE,
} from "@/lib/session";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const currentToken = request.cookies.get(SESSION_COOKIE)?.value;
  const sessions = await listSessionsForUser(user.id);
  return NextResponse.json({
    sessions: sessions.map((entry) => ({
      id: entry.id,
      createdAt: entry.createdAt,
      expiresAt: entry.expiresAt,
      userAgent: entry.userAgent ?? null,
      ipAddress: entry.ipAddress ?? null,
      current: sessionRecordMatchesToken(entry.id, currentToken),
    })),
  });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const body = (await request.json().catch(() => null)) as { keepCurrent?: boolean } | null;
  const keepCurrent = body?.keepCurrent !== false;
  const currentToken = keepCurrent ? request.cookies.get(SESSION_COOKIE)?.value : undefined;

  await deleteAllSessionsForUser(user.id, currentToken);
  return NextResponse.json({ ok: true });
}
