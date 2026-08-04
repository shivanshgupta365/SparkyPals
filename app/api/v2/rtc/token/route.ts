import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { canUserAccessClubChannel, isApprovedDeviceForUser } from "@sparkypals/sync";

import { createLiveKitToken, isLiveKitConfigured } from "@/lib/server/livekit";
import { serverConfig } from "@/lib/server/config";
import { buildRtcRoomName } from "@/lib/server/rtc";
import { readV2State } from "@/lib/server/v2/local-state";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";
import { enforceV2RateLimit } from "@/lib/server/v2/rate-limit";
import { requireChildUser } from "@/lib/session";

const rtcRequestSchema = z.discriminatedUnion("scope", [
  z.object({
    scope: z.enum(["voice", "video"]),
    deviceId: z.string().min(1).max(128),
    clubId: z.string().min(1).max(128),
    channelName: z.string().min(1).max(40),
    joined: z.boolean().default(true),
  }),
  z.object({
    scope: z.enum(["direct-audio", "direct-video"]),
    deviceId: z.string().min(1).max(128),
    friendId: z.string().min(1).max(128),
    joined: z.boolean().default(true),
  }),
]);

export async function POST(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  const limited = await enforceV2RateLimit({
    request,
    userId: user.id,
    scope: "rtc-token",
    limit: 30,
    windowSeconds: 60,
  });
  if (limited) return limited;
  try {
    const input = rtcRequestSchema.parse(await request.json());
    const state = await readV2State();
    if (!isApprovedDeviceForUser(state, user.id, input.deviceId)) {
      return v2Error("approved_device_required", "RTC requires an approved device.", 403);
    }

    let roomName: string;
    if ("clubId" in input) {
      if (!canUserAccessClubChannel(state, user.id, input.clubId, input.channelName)) {
        return v2Error(
          "rtc_room_forbidden",
          "RTC rooms require membership in an approved private club channel.",
          403,
        );
      }
      roomName = buildRtcRoomName({
        scope: input.scope,
        channelId: `${input.clubId}/${input.channelName}`,
      });
    } else {
      const relationship = state.relationships.find(
        (candidate) =>
          candidate.status === "approved" &&
          ((candidate.requesterId === user.id && candidate.recipientId === input.friendId) ||
            (candidate.requesterId === input.friendId && candidate.recipientId === user.id)),
      );
      if (!relationship) {
        return v2Error("rtc_room_forbidden", "Direct RTC requires an approved relationship.", 403);
      }
      roomName = buildRtcRoomName({
        scope: input.scope,
        userAId: user.id,
        userBId: input.friendId,
      });
    }

    const configured = isLiveKitConfigured();
    const token = input.joined && configured
      ? await createLiveKitToken({
          identity: user.id,
          name: user.name,
          roomName,
        })
      : undefined;
    return NextResponse.json({
      rtc: {
        provider: "livekit",
        enabled: configured,
        roomName,
        url: configured ? serverConfig.livekitUrl : undefined,
        token,
        e2eeKeyDistribution: "application_required",
      },
    });
  } catch (error) {
    return parseJsonError(error);
  }
}
