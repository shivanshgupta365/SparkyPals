import { isLiveKitConfigured } from "@/lib/server/livekit";
import { serverConfig } from "@/lib/server/config";
import type { AuthUser, RtcSessionInfo } from "@/types/dashboard";

type RtcScope = "voice" | "video" | "direct-audio" | "direct-video";

function normalizeDirectPair(userAId: string, userBId: string) {
  return [userAId, userBId].sort().join("-");
}

export function buildRtcRoomName(input: {
  scope: RtcScope;
  channelId?: string;
  userAId?: string;
  userBId?: string;
}) {
  if (input.scope === "voice" || input.scope === "video") {
    if (!input.channelId) {
      throw new Error("channelId is required for server RTC rooms.");
    }
    return `${input.scope}:${input.channelId}`;
  }

  if (!input.userAId || !input.userBId) {
    throw new Error("userAId and userBId are required for direct RTC rooms.");
  }

  const pair = normalizeDirectPair(input.userAId, input.userBId);
  return `${input.scope}:${pair}`;
}

export function buildRtcSessionForUser(input: {
  scope: RtcScope;
  user: Pick<AuthUser, "id" | "name">;
  channelId?: string;
  userAId?: string;
  userBId?: string;
  joined?: boolean;
}): RtcSessionInfo {
  const roomName = buildRtcRoomName(input);
  const configured = isLiveKitConfigured();

  return {
    provider: "livekit",
    enabled: configured,
    roomName,
    url: configured ? serverConfig.livekitUrl : undefined,
  };
}
