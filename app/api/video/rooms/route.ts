import { NextRequest, NextResponse } from "next/server";

import { readDatabase, updateDatabase } from "@/lib/app-db";
import { buildRtcSessionForUser } from "@/lib/server/rtc";
import { getVideoRoomState } from "@/lib/social";
import { requireUser } from "@/lib/session";

type VideoAction =
  | "join"
  | "leave"
  | "toggleMute"
  | "toggleCamera"
  | "toggleScreenShare"
  | "raiseHand";

async function updateVideoRoom(channelId: string, action: VideoAction, userId: string) {
  return updateDatabase((db) => {
    const room = db.videoRooms.find((entry) => entry.channelId === channelId);
    if (!room) {
      return null;
    }

    if (action === "join" && !room.participants.some((entry) => entry.userId === userId)) {
      room.participants.push({
        userId,
        role: "Member",
        speaking: false,
        muted: false,
        deafened: false,
        cameraOn: true,
        screenSharing: false,
        handRaised: false,
      });
    }

    const participant = room.participants.find((entry) => entry.userId === userId);
    if (!participant && action !== "join") {
      return null;
    }

    if (action === "leave") {
      room.participants = room.participants.filter((entry) => entry.userId !== userId);
      if (room.activeSpeakerId === userId) {
        room.activeSpeakerId = room.participants[0]?.userId ?? null;
      }
    } else if (participant) {
      if (action === "toggleMute") {
        participant.muted = !participant.muted;
      }

      if (action === "toggleCamera") {
        participant.cameraOn = !participant.cameraOn;
      }

      if (action === "toggleScreenShare") {
        participant.screenSharing = !participant.screenSharing;
        room.screenShareTitle = participant.screenSharing ? "Live screen share" : null;
      }

      if (action === "raiseHand") {
        participant.handRaised = !participant.handRaised;
      }

      room.activeSpeakerId = participant.userId;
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
  const room = getVideoRoomState(db, user.id, channelId);
  return NextResponse.json({
    room: {
      ...room,
      rtc: buildRtcSessionForUser({
        scope: "video",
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
    | { channelId?: string; action?: VideoAction }
    | null;
  const channelId = body?.channelId ?? "";
  const action = body?.action;

  if (!channelId || !action) {
    return NextResponse.json({ error: "channelId and action are required." }, { status: 400 });
  }

  const updated = await updateVideoRoom(channelId, action, user.id);
  if (!updated) {
    return NextResponse.json({ error: "Video room not found." }, { status: 404 });
  }

  const db = await readDatabase();
  const room = getVideoRoomState(db, user.id, channelId);
  return NextResponse.json({
    room: {
      ...room,
      rtc: buildRtcSessionForUser({
        scope: "video",
        user,
        channelId,
        joined: room.isJoined,
      }),
    },
  });
}
