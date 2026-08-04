import { NextRequest, NextResponse } from "next/server";

import { constantTimeTokenMatch } from "@/lib/auth-tokens";
import { updateDatabase } from "@/lib/app-db";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { getClientIp } from "@/lib/server/request";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:auth:verify:confirm:${ip}`, 30, 60);
  if (limited) {
    return NextResponse.json({ error: "Too many verification attempts. Try again shortly." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  const token = body?.token?.trim() ?? "";
  if (!token) {
    return NextResponse.json({ error: "Token is required." }, { status: 400 });
  }

  const updated = await updateDatabase((db) => {
    const now = Date.now();
    const tokenRecord = db.emailVerificationTokens.find(
      (entry) =>
        entry.consumedAt == null &&
        new Date(entry.expiresAt).getTime() > now &&
        constantTimeTokenMatch(token, entry.tokenHash),
    );

    if (!tokenRecord) {
      return { error: "Invalid or expired token." } as const;
    }

    const user = db.users.find((entry) => entry.id === tokenRecord.userId);
    if (!user) {
      return { error: "User not found." } as const;
    }

    user.emailVerifiedAt = new Date().toISOString();
    tokenRecord.consumedAt = new Date().toISOString();
    return { ok: true } as const;
  });

  if ("error" in updated) {
    return NextResponse.json({ error: updated.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
