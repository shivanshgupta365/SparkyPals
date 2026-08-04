import { NextRequest, NextResponse } from "next/server";

import {
  NETWORK_CAPACITY,
  onlineRtcSessionSchema,
  onlineRtcTokenRequestSchema,
} from "@sparkypals/contracts";

import { ensureLiveKitRoom, createLiveKitToken, isLiveKitConfigured } from "@/lib/server/livekit";
import { serverConfig } from "@/lib/server/config";
import { buildRtcRoomName } from "@/lib/server/rtc";
import { authenticateSupabaseOnlineRequest } from "@/lib/server/supabase-online";

const ALLOWED_DESKTOP_ORIGINS = new Set([
  "tauri://localhost",
  "http://tauri.localhost",
  "http://localhost:1420",
  "http://127.0.0.1:1420",
  "https://sparkypals.vercel.app",
]);

function corsHeaders(request: Request) {
  const origin = request.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Origin": ALLOWED_DESKTOP_ORIGINS.has(origin) ? origin : "https://sparkypals.vercel.app",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
}

export function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: NextRequest) {
  const headers = corsHeaders(request);
  const identity = await authenticateSupabaseOnlineRequest(request);
  if (!identity) {
    return NextResponse.json({ error: { code: "online_auth_required", message: "Sign in again before joining a call." } }, { status: 401, headers });
  }

  const parsed = onlineRtcTokenRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "invalid_rtc_request", message: "This call request is invalid." } }, { status: 400, headers });
  }

  const { conversation, conversationId, mode } = parsed.data;
  let roomName = "";
  let maxParticipants: number = mode === "video"
    ? NETWORK_CAPACITY.videoParticipants
    : NETWORK_CAPACITY.audioParticipants;

  if (conversation.kind === "direct") {
    const relationshipId = conversationId.match(/^direct:([0-9a-f-]{36})$/)?.[1];
    if (!relationshipId) {
      return NextResponse.json({ error: { code: "invalid_direct_room", message: "This direct call room is invalid." } }, { status: 400, headers });
    }
    const { data: relationship, error } = await identity.client
      .from("relationships")
      .select("requester_id,recipient_id,status")
      .eq("id", relationshipId)
      .single();
    const participants = relationship ? [String(relationship.requester_id), String(relationship.recipient_id)] : [];
    if (error || relationship?.status !== "approved" || !participants.includes(identity.user.id) || !participants.includes(conversation.peerId)) {
      return NextResponse.json({ error: { code: "rtc_room_forbidden", message: "Direct calls require an approved friendship." } }, { status: 403, headers });
    }
    maxParticipants = 2;
    roomName = buildRtcRoomName({
      scope: mode === "video" ? "direct-video" : "direct-audio",
      userAId: identity.user.id,
      userBId: conversation.peerId,
    });
  } else {
    const expectedId = `club:${conversation.clubId}:${conversation.channelName}`;
    if (conversationId !== expectedId) {
      return NextResponse.json({ error: { code: "invalid_club_room", message: "This club call room is invalid." } }, { status: 400, headers });
    }
    const [{ data: club }, { data: member }, { data: channel }] = await Promise.all([
      identity.client.from("clubs").select("id,approval_state").eq("id", conversation.clubId).single(),
      identity.client.from("club_members").select("user_id").eq("club_id", conversation.clubId).eq("user_id", identity.user.id).single(),
      identity.client.from("club_channels").select("name").eq("club_id", conversation.clubId).eq("name", conversation.channelName).single(),
    ]);
    if (!club || club.approval_state !== "approved" || !member || !channel) {
      return NextResponse.json({ error: { code: "rtc_room_forbidden", message: "Club calls require membership in an approved private channel." } }, { status: 403, headers });
    }
    roomName = buildRtcRoomName({
      scope: mode === "video" ? "video" : "voice",
      channelId: `${conversation.clubId}/${conversation.channelName}`,
    });
  }

  const configured = isLiveKitConfigured();
  if (!configured) {
    return NextResponse.json({ rtc: onlineRtcSessionSchema.parse({
      provider: "livekit",
      enabled: false,
      roomName,
      maxParticipants,
      transportEncryption: "dtls-srtp",
      recordingAllowed: false,
    }) }, { headers });
  }

  const { data: rateAllowed, error: rateError } = await identity.client.rpc("reserve_rtc_token");
  if (rateError || rateAllowed !== true) {
    return NextResponse.json({ error: { code: "rtc_rate_limited", message: "Too many call joins. Wait a minute and try again." } }, { status: 429, headers });
  }

  const { data: profile } = await identity.client
    .from("profiles")
    .select("display_name,handle,avatar_initials,avatar_color")
    .eq("id", identity.user.id)
    .single();
  const participantName = typeof profile?.display_name === "string" ? profile.display_name : "SparkyPal";
  const participantMetadata = JSON.stringify({
    handle: typeof profile?.handle === "string" ? profile.handle : "pal",
    avatarInitials: typeof profile?.avatar_initials === "string" ? profile.avatar_initials : "SP",
    avatarColor: typeof profile?.avatar_color === "string" ? profile.avatar_color : "#6c63ff",
  });
  await ensureLiveKitRoom({
    roomName,
    maxParticipants,
    metadata: JSON.stringify({ recordingAllowed: false, product: "SparkyPals", mode }),
  });
  const token = await createLiveKitToken({
    identity: identity.user.id,
    name: participantName,
    metadata: participantMetadata,
    roomName,
    canPublishData: false,
  });
  return NextResponse.json({ rtc: onlineRtcSessionSchema.parse({
    provider: "livekit",
    enabled: true,
    roomName,
    url: serverConfig.livekitUrl,
    token,
    maxParticipants,
    transportEncryption: "dtls-srtp",
    recordingAllowed: false,
  }) }, { headers });
}
