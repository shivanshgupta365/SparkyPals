import { NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { hashPasswordArgon2, verifyPasswordWithMigration } from "@/lib/password";
import { captureServerEvent } from "@/lib/server/analytics";
import {
  canChildSelfRegister,
  hasRequiredChildAccountConsent,
} from "@/lib/server/child-access-policy";
import { isProduction } from "@/lib/server/config";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { getClientIp } from "@/lib/server/request";
import { readV2State } from "@/lib/server/v2/local-state";
import { createSession, setSessionCookie } from "@/lib/session";
import { normalizeEmail, serializeUser } from "@/lib/social";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:auth:login:${ip}`, 20, 60);
  if (limited) {
    return NextResponse.json({ error: "Too many login attempts. Try again soon." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { email?: string; password?: string }
    | null;

  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
  }

  const emailLimited = await hitRateLimit(`rl:auth:login-email:${email}`, 15, 60);
  if (emailLimited) {
    return NextResponse.json({ error: "Too many login attempts. Try again in a minute." }, { status: 429 });
  }

  const db = await readDatabase();
  const user = db.users.find((entry) => entry.email === email);

  if (!user) {
    return NextResponse.json({ error: "Incorrect email or password." }, { status: 401 });
  }

  const verification = await verifyPasswordWithMigration(password, user.passwordHash);
  if (!verification.valid) {
    return NextResponse.json({ error: "Incorrect email or password." }, { status: 401 });
  }

  if (isProduction() && !user.emailVerifiedAt) {
    return NextResponse.json(
      { error: "Verify this account’s approved email before signing in.", code: "email_verification_required" },
      { status: 403 },
    );
  }

  if (
    isProduction() &&
    (user.role ?? "child") === "child" &&
    !canChildSelfRegister(user.ageBand)
  ) {
    const state = await readV2State();
    if (!hasRequiredChildAccountConsent(state.consents, user.id)) {
      return NextResponse.json(
        {
          error: "Guardian consent is required before this child profile can sign in.",
          code: "guardian_consent_required",
        },
        { status: 403 },
      );
    }
  }

  if (verification.needsRehash) {
    const nextHash = await hashPasswordArgon2(password);
    await updateDatabase((state) => {
      const target = state.users.find((entry) => entry.id === user.id);
      if (target) {
        target.passwordHash = nextHash;
      }
    });
    user.passwordHash = nextHash;
  }

  const sessionToken = await createSession(user.id, {
    userAgent: request.headers.get("user-agent") ?? undefined,
    ipAddress: ip,
  });
  await captureServerEvent({
    distinctId: user.id,
    event: "auth_login_succeeded",
  });
  const response = NextResponse.json({ user: serializeUser(user) });
  setSessionCookie(response, sessionToken);
  return response;
}
