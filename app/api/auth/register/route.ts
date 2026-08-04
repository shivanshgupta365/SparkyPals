import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { formatInitials, updateDatabase } from "@/lib/app-db";
import { hashPasswordArgon2 } from "@/lib/password";
import { captureServerEvent } from "@/lib/server/analytics";
import { canChildSelfRegister } from "@/lib/server/child-access-policy";
import { hitRateLimit } from "@/lib/server/rate-limit";
import { getClientIp } from "@/lib/server/request";
import { createSession, setSessionCookie } from "@/lib/session";
import { isAllowedEmailDomain, normalizeEmail, sanitizeHandle, serializeUser } from "@/lib/social";
import type { AgeBand } from "@/types/dashboard";

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #4f46e5 0%, #22d3ee 100%)",
  "linear-gradient(135deg, #f472b6 0%, #fb7185 100%)",
  "linear-gradient(135deg, #22c55e 0%, #14b8a6 100%)",
  "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)",
];

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limited = await hitRateLimit(`rl:auth:register:${ip}`, 8, 60);
  if (limited) {
    return NextResponse.json({ error: "Too many signup attempts. Try again soon." }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | {
        email?: string;
        password?: string;
        name?: string;
        ageBand?: AgeBand;
        accountRole?: "child" | "guardian";
      }
    | null;

  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";
  const name = body?.name?.trim() ?? "";
  const accountRole = body?.accountRole === "guardian" ? "guardian" as const : "child" as const;
  const ageBand = accountRole === "guardian" ? "14-16" : body?.ageBand;

  if (!email || !password || !name || !ageBand) {
    return NextResponse.json(
      { error: "Name, email, password, and age band are required." },
      { status: 400 },
    );
  }

  if (!isAllowedEmailDomain(email)) {
    return NextResponse.json(
      { error: "Use Gmail, Yahoo, Outlook, Hotmail, or Live to join SparkyPals." },
      { status: 400 },
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters long." },
      { status: 400 },
    );
  }

  if (accountRole === "child" && !canChildSelfRegister(ageBand)) {
    return NextResponse.json(
      {
        error: "Guardian setup and regional age approval are required before this child profile can register.",
        code: "guardian_consent_required",
      },
      { status: 403 },
    );
  }

  const passwordHash = await hashPasswordArgon2(password);

  const created = await updateDatabase((db) => {
    if (db.users.some((entry) => entry.email === email)) {
      return { error: "That email is already registered." } as const;
    }

    const baseHandle =
      sanitizeHandle(email.split("@")[0] ?? "") || sanitizeHandle(name) || "member";
    let handle = baseHandle;
    let suffix = 1;

    while (db.users.some((entry) => entry.handle === handle)) {
      suffix += 1;
      handle = `${baseHandle}${suffix}`;
    }

    const user = {
      id: randomUUID(),
      email,
      passwordHash,
      emailVerifiedAt: null,
      handle,
      name,
      ageBand,
      role: accountRole,
      avatarInitials: formatInitials(name),
      avatarColor: AVATAR_GRADIENTS[db.users.length % AVATAR_GRADIENTS.length],
      presence: "online" as const,
      currentStatus: "Just joined SparkyPals",
      streakDays: 1,
      kindnessScore: 72,
      funnyScore: 68,
      activityScore: 70,
      joinedAt: new Date().toISOString(),
      isAdmin: false,
    };

    db.users.push(user);
    return { user } as const;
  });

  if ("error" in created) {
    return NextResponse.json({ error: created.error }, { status: 409 });
  }

  const sessionToken = await createSession(created.user.id, {
    userAgent: request.headers.get("user-agent") ?? undefined,
    ipAddress: ip,
  });
  await captureServerEvent({
    distinctId: created.user.id,
    event: "auth_signup_succeeded",
  });
  const response = NextResponse.json(
    { user: serializeUser(created.user), needsEmailVerification: true },
    { status: 201 },
  );
  setSessionCookie(response, sessionToken);
  return response;
}
