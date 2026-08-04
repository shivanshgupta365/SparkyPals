import { NextRequest, NextResponse } from "next/server";

import { constantTimeTokenMatch } from "@/lib/auth-tokens";
import { updateDatabase } from "@/lib/app-db";
import { hashPasswordArgon2 } from "@/lib/password";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { getClientIp } from "@/lib/server/request";
import { createSession, setSessionCookie } from "@/lib/session";
import { serializeUser } from "@/lib/social";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:auth:password:reset:${ip}`, 20, 60);
  if (limited) {
    return NextResponse.json({ error: "Too many reset attempts. Try again shortly." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { token?: string; password?: string } | null;
  const token = body?.token?.trim() ?? "";
  const password = body?.password ?? "";

  if (!token || !password) {
    return NextResponse.json({ error: "Token and password are required." }, { status: 400 });
  }

  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters long." }, { status: 400 });
  }

  const nextHash = await hashPasswordArgon2(password);
  const result = await updateDatabase((db) => {
    const now = Date.now();
    const tokenRecord = db.passwordResetTokens.find(
      (entry) =>
        entry.consumedAt == null &&
        new Date(entry.expiresAt).getTime() > now &&
        constantTimeTokenMatch(token, entry.tokenHash),
    );

    if (!tokenRecord) {
      return { error: "Invalid or expired reset token." } as const;
    }

    const user = db.users.find((entry) => entry.id === tokenRecord.userId);
    if (!user) {
      return { error: "User not found." } as const;
    }

    user.passwordHash = nextHash;
    tokenRecord.consumedAt = new Date().toISOString();
    return { user: serializeUser(user) } as const;
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const sessionToken = await createSession(result.user.id, {
    userAgent: request.headers.get("user-agent") ?? undefined,
    ipAddress: ip,
  });

  const response = NextResponse.json({ user: result.user });
  setSessionCookie(response, sessionToken);
  return response;
}
