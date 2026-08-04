import { NextRequest, NextResponse } from "next/server";

import { deleteAllSessionsForUser, requireUser, SESSION_COOKIE } from "@/lib/session";

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const currentToken = request.cookies.get(SESSION_COOKIE)?.value;
  await deleteAllSessionsForUser(user.id, currentToken);
  return NextResponse.json({ ok: true });
}
