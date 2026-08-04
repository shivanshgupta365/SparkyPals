import { randomUUID } from "node:crypto";

import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { redirect } from "next/navigation";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { authenticateDeviceAccessToken } from "@/lib/server/device-auth";
import {
  canChildSelfRegister,
  hasRequiredChildAccountConsent,
} from "@/lib/server/child-access-policy";
import { serverConfig } from "@/lib/server/config";
import {
  hashSessionToken,
  isStoredSessionId,
  sessionRecordMatchesToken,
} from "@/lib/server/session-token";
import { readV2State } from "@/lib/server/v2/local-state";
import { serializeUser } from "@/lib/social";
import type { AuthUser } from "@/types/dashboard";

export const SESSION_COOKIE = "kct_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
export { hashSessionToken, sessionRecordMatchesToken };

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 0,
  });
}

export async function createSession(
  userId: string,
  metadata?: {
    userAgent?: string;
    ipAddress?: string;
  },
): Promise<string> {
  const token = randomUUID();
  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  const expiresAt = new Date(now + SESSION_MAX_AGE_SECONDS * 1000).toISOString();

  await updateDatabase((db) => {
    db.sessions = db.sessions.filter((entry) => new Date(entry.expiresAt).getTime() > now);
    db.sessions.push({
      id: tokenHash,
      userId,
      createdAt: new Date(now).toISOString(),
      expiresAt,
      userAgent: metadata?.userAgent,
      ipAddress: metadata?.ipAddress,
    });
  });

  return token;
}

export async function deleteSessionByToken(token: string) {
  const tokenHash = isStoredSessionId(token) ? token : hashSessionToken(token);
  await updateDatabase((db) => {
    db.sessions = db.sessions.filter((entry) => entry.id !== tokenHash && entry.id !== token);
  });
}

export async function deleteAllSessionsForUser(userId: string, exceptToken?: string) {
  const exceptTokenHash = exceptToken ? hashSessionToken(exceptToken) : undefined;
  await updateDatabase((db) => {
    db.sessions = db.sessions.filter(
      (entry) =>
        entry.userId !== userId ||
        Boolean(
          exceptToken &&
          (entry.id === exceptToken || entry.id === exceptTokenHash),
        ),
    );
  });
}

export async function listSessionsForUser(userId: string) {
  const db = await readDatabase();
  return db.sessions
    .filter((entry) => entry.userId === userId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function getUserFromSessionToken(token: string | undefined): Promise<AuthUser | null> {
  if (!token) {
    return null;
  }

  const db = await readDatabase();
  const now = Date.now();
  const tokenHash = hashSessionToken(token);
  const session = db.sessions.find(
    (entry) => entry.id === tokenHash || (!isStoredSessionId(token) && entry.id === token),
  );

  if (!session) {
    return null;
  }

  if (new Date(session.expiresAt).getTime() <= now) {
    await deleteSessionByToken(token);
    return null;
  }

  if (session.id === token) {
    await updateDatabase((state) => {
      const legacySession = state.sessions.find((entry) => entry.id === token);
      if (legacySession && !state.sessions.some((entry) => entry.id === tokenHash)) {
        legacySession.id = tokenHash;
      }
    });
  }

  const user = db.users.find((entry) => entry.id === session.userId);
  return user ? serializeUser(user) : null;
}

export async function getAuthenticatedUser(request: NextRequest): Promise<AuthUser | null> {
  return (await getAuthenticationContext(request))?.user ?? null;
}

export async function getAuthenticationContext(request: NextRequest): Promise<{
  user: AuthUser;
  deviceId: string | null;
  credentialType: "browser_session" | "device_token";
} | null> {
  const authorization = request.headers.get("authorization")?.trim() ?? "";
  if (authorization) {
    const match = /^Bearer\s+([^\s]+)$/i.exec(authorization);
    if (!match?.[1]) return null;
    const context = await authenticateDeviceAccessToken(match[1]);
    return context
      ? { user: context.user, deviceId: context.deviceId, credentialType: "device_token" }
      : null;
  }
  const user = await getUserFromSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  return user ? { user, deviceId: null, credentialType: "browser_session" } : null;
}

export async function requireUser(request: NextRequest) {
  const context = await getAuthenticationContext(request);
  if (!context) {
    return {
      user: null,
      deviceId: null,
      credentialType: null,
      unauthorized: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { ...context, unauthorized: null };
}

export async function requireChildUser(request: NextRequest) {
  const authenticated = await requireUser(request);
  if (!authenticated.user || authenticated.unauthorized) return authenticated;
  if (authenticated.user.role !== "child") {
    return {
      user: null,
      deviceId: authenticated.deviceId,
      credentialType: authenticated.credentialType,
      unauthorized: NextResponse.json(
        {
          error: {
            code: "child_account_required",
            message: "This feature is available only to a child profile.",
          },
        },
        { status: 403 },
      ),
    };
  }
  if (
    serverConfig.nodeEnv === "production" &&
    !canChildSelfRegister(authenticated.user.ageBand)
  ) {
    const state = await readV2State();
    if (!hasRequiredChildAccountConsent(state.consents, authenticated.user.id)) {
      return {
        user: null,
        deviceId: authenticated.deviceId,
        credentialType: authenticated.credentialType,
        unauthorized: NextResponse.json(
          {
            error: {
              code: "guardian_consent_required",
              message: "Guardian consent is required before this child profile can use social features.",
            },
          },
          { status: 403 },
        ),
      };
    }
  }
  return authenticated;
}

export async function getCurrentUserFromCookies(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  return getUserFromSessionToken(cookieStore.get(SESSION_COOKIE)?.value);
}

export async function requirePageUser(): Promise<AuthUser> {
  const user = await getCurrentUserFromCookies();
  if (!user) {
    redirect("/login");
  }

  return user;
}
