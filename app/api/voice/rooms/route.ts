import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { buildRtcSessionForUser } from "@/lib/server/rtc";
import { getVoiceRoomState } from "@/lib/social";
import { requireUser } from "@/lib/session";

function ensureParticipant(room: NonNullable<Awaited<ReturnType<typeof updateRoom>>>, userId: string) {
  if (!room.participants.some((participant) => participant.userId === userId)) {
    room.participants.push({
      userId,
      role: "Member",
      speaking: false,
      muted: false,
      deafened: false,
      cameraOn: false,
      screenSharing: false,
      handRaised: false,
    });
  }
}

type VoiceAction = "join" | "leave" | "toggleMute" | "toggleDeafen" | "toggleScreenShare" | "raiseHand";

async function updateRoom(channelId: string, action: VoiceAction, userId: string) {
  return updateDatabase((db) => {
    const room = db.voiceRooms.find((entry) => entry.channelId === channelId);
    if (!room) {
      return null;
    }

    if (action === "join") {
      ensureParticipant(room, userId);
    }

    const participant = room.participants.find((entry) => entry.userId === userId);
    if (!participant && action !== "join") {
      return null;
    }

    if (action === "leave") {
      room.participants = room.participants.filter((entry) => entry.userId !== userId);
    } else if (participant) {
      if (action === "toggleMute") {
        participant.muted = !participant.muted;
      }

      if (action === "toggleDeafen") {
        participant.deafened = !participant.deafened;
      }

      if (action === "toggleScreenShare") {
        participant.screenSharing = !participant.screenSharing;
        room.screenShareTitle = participant.screenSharing ? "New shared workspace" : null;
      }

      if (action === "raiseHand") {
        participant.handRaised = !participant.handRaised;
      }
    }

    return room;
  });
}

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const channelId = request.nextUrl.searchParams.get("channelId");
  if (!channelId) {
    return NextResponse.json({ error: "channelId is required." }, { status: 400 });
  }

  const db = await readDatabase();
  const room = getVoiceRoomState(db, user.id, channelId);
  return NextResponse.json({
    room: {
      ...room,
      rtc: buildRtcSessionForUser({
        scope: "voice",
        user,
        channelId,
        joined: room.isJoined,
      }),
    },
  });
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const body = (await request.json().catch(() => null)) as
    | { channelId?: string; action?: VoiceAction }
    | null;
  const channelId = body?.channelId ?? "";
  const action = body?.action;

  if (!channelId || !action) {
    return NextResponse.json({ error: "channelId and action are required." }, { status: 400 });
  }

  const updated = await updateRoom(channelId, action, user.id);
  if (!updated) {
    return NextResponse.json({ error: "Voice room not found." }, { status: 404 });
  }

  const db = await readDatabase();
  const room = getVoiceRoomState(db, user.id, channelId);
  return NextResponse.json({
    room: {
      ...room,
      rtc: buildRtcSessionForUser({
        scope: "voice",
        user,
        channelId,
        joined: room.isJoined,
      }),
    },
  });
}
