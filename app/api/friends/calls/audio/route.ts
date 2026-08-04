import { randomUUID } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { buildRtcSessionForUser } from "@/lib/server/rtc";
import { getDirectCallState, getFriendProfileById } from "@/lib/social";
import { requireUser } from "@/lib/session";

type AudioAction = "join" | "leave" | "toggleMute" | "toggleScreenShare";

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const body = (await request.json().catch(() => null)) as
    | { friendId?: string; action?: AudioAction }
    | null;
  const friendId = body?.friendId?.trim() ?? "";
  const action = body?.action;

  if (!friendId || !action) {
    return NextResponse.json({ error: "friendId and action are required." }, { status: 400 });
  }

  const updated = await updateDatabase((db) => {
    const friend = getFriendProfileById(db, user.id, friendId);
    if (friend.friendshipStatus !== "accepted") {
      return { error: "Audio calls require accepted friends." } as const;
    }

    let call = db.directCalls.find(
      (entry) =>
        entry.mode === "audio" &&
        ((entry.userAId === user.id && entry.userBId === friendId) ||
          (entry.userAId === friendId && entry.userBId === user.id)),
    );

    if (action === "join" && !call) {
      call = {
        id: randomUUID(),
        mode: "audio",
        userAId: user.id,
        userBId: friendId,
        title: `Audio with ${friend.name}`,
        topic: "Private audio space with mute and quick screen share controls.",
        screenShareTitle: null,
        activeSpeakerId: user.id,
        participants: [],
        updatedAt: new Date().toISOString(),
      };
      db.directCalls.unshift(call);
    }

    if (!call) {
      return { error: "Audio call not found." } as const;
    }

    if (action === "join" && !call.participants.some((entry) => entry.userId === user.id)) {
      call.participants.push({
        userId: user.id,
        role: "Member",
        speaking: true,
        muted: false,
        deafened: false,
        cameraOn: false,
        screenSharing: false,
        handRaised: false,
      });
    }

    const self = call.participants.find((entry) => entry.userId === user.id);

    if (!self && action !== "join") {
      return { error: "Join the call before changing controls." } as const;
    }

    if (action === "leave") {
      call.participants = call.participants.filter((entry) => entry.userId !== user.id);
      if (!call.participants.length) {
        db.directCalls = db.directCalls.filter((entry) => entry.id !== call.id);
      } else {
        call.activeSpeakerId = call.participants[0]?.userId ?? null;
        call.updatedAt = new Date().toISOString();
      }

      return { ok: true } as const;
    }

    if (self) {
      if (action === "toggleMute") {
        self.muted = !self.muted;
      }

      if (action === "toggleScreenShare") {
        self.screenSharing = !self.screenSharing;
        call.screenShareTitle = self.screenSharing ? `${user.name}'s screen` : null;
      }

      call.activeSpeakerId = self.userId;
      call.updatedAt = new Date().toISOString();
    }

    return { ok: true } as const;
  });

  if ("error" in updated) {
    return NextResponse.json({ error: updated.error }, { status: 400 });
  }

  const db = await readDatabase();
  const call = getDirectCallState(db, user.id, friendId, "audio");
  return NextResponse.json({
    call: {
      ...call,
      rtc: buildRtcSessionForUser({
        scope: "direct-audio",
        user,
        userAId: user.id,
        userBId: friendId,
        joined: call.isJoined,
      }),
    },
  });
}
