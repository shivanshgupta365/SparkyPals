import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { futureIso, generateOpaqueToken, hashOpaqueToken } from "@/lib/auth-tokens";
import { readDatabase, updateDatabase } from "@/lib/app-db";
import { serverConfig } from "@/lib/server/config";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { getClientIp } from "@/lib/server/request";
import { isAllowedEmailDomain, normalizeEmail } from "@/lib/social";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:auth:verify:request:${ip}`, 20, 60);
  if (limited) {
    return NextResponse.json({ error: "Too many verification requests. Try again shortly." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { email?: string } | null;
  const email = normalizeEmail(body?.email ?? "");
  if (!email || !isAllowedEmailDomain(email)) {
    return NextResponse.json({ ok: true });
  }

  const db = await readDatabase();
  const user = db.users.find((entry) => entry.email === email);
  if (!user || user.emailVerifiedAt) {
    return NextResponse.json({ ok: true });
  }

  const rawToken = generateOpaqueToken();
  const tokenHash = hashOpaqueToken(rawToken);

  await updateDatabase((state) => {
    state.emailVerificationTokens = state.emailVerificationTokens.filter(
      (entry) => !(entry.userId === user.id && entry.consumedAt == null),
    );

    state.emailVerificationTokens.unshift({
      id: randomUUID(),
      userId: user.id,
      email,
      tokenHash,
      createdAt: new Date().toISOString(),
      expiresAt: futureIso(24),
      consumedAt: null,
    });
  });

  return NextResponse.json({
    ok: true,
    ...(process.env.NODE_ENV !== "production"
      ? {
          devPreview: {
            token: rawToken,
            verifyApiHint: `${serverConfig.appBaseUrl}/api/auth/verify/confirm`,
          },
        }
      : {}),
  });
}
