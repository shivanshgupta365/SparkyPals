import { NextRequest, NextResponse } from "next/server";

import { readDatabase } from "@/lib/app-db";
import { createLiveKitToken, isLiveKitConfigured } from "@/lib/server/livekit";
import { serverConfig } from "@/lib/server/config";
import { buildRtcRoomName } from "@/lib/server/rtc";
import { readV2State } from "@/lib/server/v2/local-state";
import { getFriendProfileById } from "@/lib/social";
import { requireUser } from "@/lib/session";
import type { AuthUser } from "@/types/dashboard";
import { canUserAccessClubChannel } from "@sparkypals/sync";

type RtcScope = "voice" | "video" | "direct-audio" | "direct-video";

function isRtcScope(value: string): value is RtcScope {
  return value === "voice" || value === "video" || value === "direct-audio" || value === "direct-video";
}

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const body = (await request.json().catch(() => null)) as
    | { scope?: string; channelId?: string; friendId?: string; joined?: boolean }
    | null;

  const scope = body?.scope?.trim() ?? "";
  const channelId = body?.channelId?.trim() ?? "";
  const friendId = body?.friendId?.trim() ?? "";
  const joined = body?.joined ?? true;

  if (!isRtcScope(scope)) {
    return NextResponse.json({ error: "Invalid RTC scope." }, { status: 400 });
  }

  const db = await readDatabase();
  const v2State = await readV2State();
  const authUser = user as AuthUser;
  const liveKitReady = isLiveKitConfigured();

  if (scope === "voice" || scope === "video") {
    if (!channelId) {
      return NextResponse.json({ error: "channelId is required for this scope." }, { status: 400 });
    }

    const separator = channelId.indexOf("/");
    const clubId = separator > 0 ? channelId.slice(0, separator) : "";
    const channelName = separator > 0 ? channelId.slice(separator + 1) : "";
    if (!canUserAccessClubChannel(v2State, authUser.id, clubId, channelName)) {
      return NextResponse.json(
        { error: "RTC rooms require membership in an approved private club channel." },
        { status: 403 },
      );
    }

    const roomName = buildRtcRoomName({ scope, channelId });
    const token =
      joined && liveKitReady
        ? await createLiveKitToken({
            identity: authUser.id,
            name: authUser.name,
            roomName,
          })
        : undefined;

    return NextResponse.json({
      rtc: {
        provider: "livekit",
        enabled: liveKitReady,
        roomName,
        url: liveKitReady ? serverConfig.livekitUrl : undefined,
        token,
      },
    });
  }

  if (!friendId) {
    return NextResponse.json({ error: "friendId is required for direct scopes." }, { status: 400 });
  }

  const friend = getFriendProfileById(db, authUser.id, friendId);
  if (friend.friendshipStatus !== "accepted") {
    return NextResponse.json({ error: "Direct RTC only works with accepted friends." }, { status: 403 });
  }

  const roomName = buildRtcRoomName({
    scope,
    userAId: authUser.id,
    userBId: friendId,
  });
  const token =
    joined && liveKitReady
      ? await createLiveKitToken({
          identity: authUser.id,
          name: authUser.name,
          roomName,
        })
      : undefined;

  return NextResponse.json({
    rtc: {
      provider: "livekit",
      enabled: liveKitReady,
      roomName,
      url: liveKitReady ? serverConfig.livekitUrl : undefined,
      token,
    },
  });
}
