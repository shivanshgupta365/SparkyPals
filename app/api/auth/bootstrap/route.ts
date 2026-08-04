import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { formatInitials, updateDatabase } from "@/lib/app-db";
import { hashPasswordArgon2 } from "@/lib/password";
import { isProduction } from "@/lib/server/config";
import { getClientIp } from "@/lib/server/request";
import { createSession, setSessionCookie } from "@/lib/session";
import { isAllowedEmailDomain, normalizeEmail, sanitizeHandle, serializeUser } from "@/lib/social";
import type { AgeBand } from "@/types/dashboard";

const DEFAULT_AGE_BAND: AgeBand = "14-16";

export async function POST(request: NextRequest) {
  if (isProduction()) {
    return NextResponse.json(
      { error: "HTTP admin bootstrap is disabled in production. Use the audited bootstrap CLI." },
      { status: 503 },
    );
  }
  const body = (await request.json().catch(() => null)) as
    | {
        email?: string;
        password?: string;
        name?: string;
        ageBand?: AgeBand;
        includeSampleSpaces?: boolean;
      }
    | null;

  const email = normalizeEmail(body?.email ?? "");
  const password = body?.password ?? "";
  const name = body?.name?.trim() ?? "";
  const ageBand = body?.ageBand ?? DEFAULT_AGE_BAND;
  const includeSampleSpaces = body?.includeSampleSpaces === true;

  if (!email || !password || !name) {
    return NextResponse.json({ error: "Name, email, and password are required." }, { status: 400 });
  }
  if (!isAllowedEmailDomain(email)) {
    return NextResponse.json({ error: "Email domain is not allowed." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters long." }, { status: 400 });
  }

  const passwordHash = await hashPasswordArgon2(password);
  const created = await updateDatabase((db) => {
    if (db.users.length > 0) {
      return { error: "Bootstrap is only allowed when no users exist." } as const;
    }

    const baseHandle =
      sanitizeHandle(email.split("@")[0] ?? "") || sanitizeHandle(name) || "admin";
    const user = {
      id: randomUUID(),
      email,
      passwordHash,
      emailVerifiedAt: new Date().toISOString(),
      handle: baseHandle,
      name,
      ageBand,
      role: "admin" as const,
      avatarInitials: formatInitials(name),
      avatarColor: "linear-gradient(140deg, #5f86ff 0%, #3ad8ff 100%)",
      presence: "online" as const,
      currentStatus: "Account owner",
      streakDays: 1,
      kindnessScore: 70,
      funnyScore: 70,
      activityScore: 70,
      joinedAt: new Date().toISOString(),
      isAdmin: true,
    };
    db.users.push(user);

    if (!isProduction() && includeSampleSpaces && db.servers.length === 0) {
      const serverId = "server-bootstrap-chat";
      const channelId = "channel-bootstrap-general";
      db.servers.push({
        id: serverId,
        kind: "chat",
        slug: "starter-space",
        name: "Starter Space",
        emoji: "🌌",
        description: "Initial community room",
        memberCount: 1,
        onlineCount: 1,
        unreadCount: 0,
        isOfficial: true,
        coverGradient: "linear-gradient(135deg, rgba(79,70,229,0.92), rgba(34,211,238,0.82))",
        accentColor: "#22d3ee",
        defaultChannelId: channelId,
        rules: [
          { id: "rule-bootstrap-1", title: "Keep it kind", detail: "No bullying or harassment." },
        ],
      });

      db.channels.push({
        id: channelId,
        serverId,
        kind: "chat",
        name: "general",
        description: "General chat",
        topic: "Welcome to SparkyPals",
        unreadCount: 0,
        memberCount: 1,
        liveNow: true,
        order: 0,
      });
    }

    return { user } as const;
  });

  if ("error" in created) {
    return NextResponse.json({ error: created.error }, { status: 409 });
  }

  const sessionToken = await createSession(created.user.id, {
    userAgent: request.headers.get("user-agent") ?? undefined,
    ipAddress: getClientIp(request),
  });
  const response = NextResponse.json({ user: serializeUser(created.user) }, { status: 201 });
  setSessionCookie(response, sessionToken);
  return response;
}
