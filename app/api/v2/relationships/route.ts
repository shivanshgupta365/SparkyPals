import { randomBytes, randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireChildUser } from "@/lib/session";
import { readDatabase } from "@/lib/app-db";
import { updateV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";

const relationshipRequestSchema = z.object({
  recipientId: z.string().min(1).optional(),
  inviteCode: z.string().trim().max(32).optional(),
}).refine((value) => Boolean(value.recipientId || value.inviteCode), {
  message: "A private invite code is required.",
});

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createProfileInviteCode() {
  const bytes = randomBytes(8);
  const value = Array.from(bytes, (byte) => INVITE_ALPHABET[byte % INVITE_ALPHABET.length]).join("");
  return `SP-${value.slice(0, 4)}-${value.slice(4)}`;
}

function normalizeInviteCode(value: string) {
  const compact = value.toUpperCase().replace(/[^A-Z2-9]/g, "").replace(/^SP/, "");
  return compact.length === 8 ? `SP-${compact.slice(0, 4)}-${compact.slice(4)}` : value.toUpperCase();
}

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const now = new Date();
  const state = await updateV2State((current) => {
    let invite = current.profileInviteCodes.find(
      (entry) => entry.userId === user.id && !entry.revokedAt && new Date(entry.expiresAt).getTime() > now.getTime(),
    );
    if (!invite) {
      let code = createProfileInviteCode();
      while (current.profileInviteCodes.some((entry) => entry.code === code && !entry.revokedAt)) code = createProfileInviteCode();
      invite = {
        userId: user.id,
        code,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        revokedAt: null,
      };
      current.profileInviteCodes.push(invite);
    }
    return { ...current, activeInvite: invite };
  });
  const db = await readDatabase();
  return NextResponse.json({
    relationships: state.relationships.filter(
      (relationship) => relationship.requesterId === user.id || relationship.recipientId === user.id,
    ).map((relationship) => {
      const peerId = relationship.requesterId === user.id ? relationship.recipientId : relationship.requesterId;
      const peer = db.users.find((entry) => entry.id === peerId);
      return {
        ...relationship,
        peer: peer ? {
          id: peer.id,
          name: peer.name,
          handle: peer.handle,
          avatarInitials: peer.avatarInitials,
          avatarColor: peer.avatarColor,
          presence: peer.presence,
        } : undefined,
      };
    }),
    inviteCode: { code: state.activeInvite.code, expiresAt: state.activeInvite.expiresAt },
  });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const limited = await enforceV2RateLimit({
    request,
    userId: user.id,
    scope: "relationship-invite",
    limit: 10,
    windowSeconds: 10 * 60,
  });
  if (limited) return limited;
  try {
    const input = relationshipRequestSchema.parse(await request.json());
    const normalizedCode = input.inviteCode ? normalizeInviteCode(input.inviteCode) : null;
    const users = await readDatabase();
    const eligibleRecipients = new Set(users.users.filter((entry) => entry.role === "child").map((entry) => entry.id));
    const relationship = await updateV2State((state) => {
      const recipientId = input.recipientId ?? state.profileInviteCodes.find(
        (entry) =>
          entry.code === normalizedCode &&
          !entry.revokedAt &&
          new Date(entry.expiresAt).getTime() > Date.now(),
      )?.userId;
      if (!recipientId) return { error: "invite_code_invalid" as const };
      if (!eligibleRecipients.has(recipientId)) return { error: "invite_code_invalid" as const };
      if (recipientId === user.id) return { error: "relationship_self_invite" as const };
      const existing = state.relationships.find(
        (candidate) =>
          candidate.status !== "rejected" &&
          ((candidate.requesterId === user.id && candidate.recipientId === recipientId) ||
            (candidate.requesterId === recipientId && candidate.recipientId === user.id)),
      );
      if (existing) return existing;
      const now = new Date().toISOString();
      const created = {
        id: randomUUID(),
        requesterId: user.id,
        recipientId,
        status: "pending" as const,
        inviteCode: randomBytes(5).toString("hex").toUpperCase(),
        createdAt: now,
        updatedAt: now,
      };
      state.relationships.push(created);
      return created;
    });
    if ("error" in relationship) {
      return relationship.error === "relationship_self_invite"
        ? v2Error("relationship_self_invite", "You cannot invite yourself.", 400)
        : v2Error("invite_code_invalid", "That private invite code is invalid or expired.", 404);
    }
    return NextResponse.json({ relationship }, { status: 201 });
  } catch (error) {
    return parseJsonError(error);
  }
}
