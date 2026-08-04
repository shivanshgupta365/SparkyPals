import { NextRequest, NextResponse } from "next/server";

import {
  clearSessionCookie,
  deleteSessionByToken,
  listSessionsForUser,
  requireUser,
  sessionRecordMatchesToken,
  SESSION_COOKIE,
} from "@/lib/session";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> },
) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const { sessionId } = await context.params;
  const sessions = await listSessionsForUser(user.id);
  const target = sessions.find((entry) => entry.id === sessionId);
  if (!target) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  await deleteSessionByToken(sessionId);

  const response = NextResponse.json({ ok: true });
  const currentToken = request.cookies.get(SESSION_COOKIE)?.value;
  if (sessionRecordMatchesToken(sessionId, currentToken)) {
    clearSessionCookie(response);
  }
  return response;
}
