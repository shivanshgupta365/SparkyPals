import { AccessToken, RoomServiceClient } from "livekit-server-sdk";

import { serverConfig } from "@/lib/server/config";

export function isLiveKitConfigured() {
  return Boolean(serverConfig.livekitUrl && serverConfig.livekitApiKey && serverConfig.livekitApiSecret);
}

export async function createLiveKitToken(input: {
  identity: string;
  name: string;
  roomName: string;
  metadata?: string;
  canPublish?: boolean;
  canSubscribe?: boolean;
  canPublishData?: boolean;
}) {
  if (!isLiveKitConfigured()) {
    throw new Error("LiveKit is not configured.");
  }

  const token = new AccessToken(serverConfig.livekitApiKey, serverConfig.livekitApiSecret, {
    identity: input.identity,
    name: input.name,
    metadata: input.metadata,
    ttl: "10m",
  });

  token.addGrant({
    room: input.roomName,
    roomJoin: true,
    canPublish: input.canPublish ?? true,
    canSubscribe: input.canSubscribe ?? true,
    canPublishData: input.canPublishData ?? true,
  });

  return token.toJwt();
}

export async function ensureLiveKitRoom(input: {
  roomName: string;
  maxParticipants: number;
  metadata: string;
}) {
  if (!isLiveKitConfigured()) throw new Error("LiveKit is not configured.");
  const service = new RoomServiceClient(
    serverConfig.livekitUrl,
    serverConfig.livekitApiKey,
    serverConfig.livekitApiSecret,
  );
  const existing = (await service.listRooms([input.roomName]))[0];
  if (existing) {
    if (existing.maxParticipants > input.maxParticipants) {
      throw new Error("The active room exceeds the configured safety capacity.");
    }
    return existing;
  }
  return service.createRoom({
    name: input.roomName,
    emptyTimeout: 5 * 60,
    maxParticipants: input.maxParticipants,
    metadata: input.metadata,
  });
}
