import {
  onlineRtcSessionSchema,
  type NetworkCallMode,
  type NetworkPeer,
  type OnlineRtcSession,
} from "@sparkypals/contracts";
import {
  Room,
  RoomEvent,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client";

import type { ConnectedAccount } from "./device-auth";
import type { NetworkConversationTarget } from "./network-types";
import { resolveDesktopApiUrl } from "./runtime-config";
import { requireOnlineSession } from "./supabase-client";

export type LiveKitCallState = "connecting" | "connected" | "reconnecting" | "error" | "closed";

interface LiveKitCallOptions {
  account: ConnectedAccount;
  mode: NetworkCallMode;
  target: NetworkConversationTarget;
  onState?: (state: LiveKitCallState, remoteParticipantCount: number) => void;
  onRemoteStream?: (participantId: string, peer: NetworkPeer, stream: MediaStream | null) => void;
}

function desktopApiPath(pathname: string) {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env;
  return resolveDesktopApiUrl(pathname, {
    native: "__TAURI_INTERNALS__" in window,
    development: Boolean(env?.DEV),
    localTester: env?.VITE_DESKTOP_CHANNEL === "local-tester",
    configuredApiOrigin: typeof env?.VITE_WEB_API_URL === "string" ? env.VITE_WEB_API_URL : undefined,
  });
}

export async function requestLiveKitSession(
  target: NetworkConversationTarget,
  mode: NetworkCallMode,
): Promise<OnlineRtcSession> {
  const session = await requireOnlineSession();
  const response = await fetch(desktopApiPath("/api/v2/online/rtc/token"), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ mode, conversationId: target.conversationId, conversation: target.descriptor }),
  });
  const payload = await response.json().catch(() => null) as {
    rtc?: unknown;
    error?: { message?: string };
  } | null;
  if (!response.ok) throw new Error(payload?.error?.message ?? "The secure call service could not authorize this room.");
  return onlineRtcSessionSchema.parse(payload?.rtc);
}

function peerForParticipant(participant: RemoteParticipant): NetworkPeer {
  let metadata: { handle?: unknown; avatarInitials?: unknown; avatarColor?: unknown } = {};
  try {
    metadata = JSON.parse(participant.metadata || "{}") as typeof metadata;
  } catch {
    // Invalid optional display metadata falls back to safe neutral values.
  }
  const name = participant.name?.trim() || "SparkyPal";
  return {
    socketId: participant.identity,
    roomSessionId: participant.sid,
    userId: participant.identity,
    name,
    handle: typeof metadata.handle === "string" ? metadata.handle : "pal",
    avatarInitials: typeof metadata.avatarInitials === "string"
      ? metadata.avatarInitials.slice(0, 4)
      : name.slice(0, 2).toUpperCase(),
    avatarColor: typeof metadata.avatarColor === "string" ? metadata.avatarColor : "#d9def4",
  };
}

export class LiveKitCallClient {
  private room: Room | null = null;
  private streams = new Map<string, MediaStream>();
  private session: OnlineRtcSession | null = null;

  constructor(private options: LiveKitCallOptions) {}

  private publishState(state: LiveKitCallState) {
    this.options.onState?.(state, this.room?.remoteParticipants.size ?? 0);
  }

  private addTrack(track: RemoteTrack, participant: RemoteParticipant) {
    const stream = this.streams.get(participant.identity) ?? new MediaStream();
    const mediaTrack = track.mediaStreamTrack;
    if (!stream.getTracks().some((candidate) => candidate.id === mediaTrack.id)) stream.addTrack(mediaTrack);
    this.streams.set(participant.identity, stream);
    this.options.onRemoteStream?.(participant.identity, peerForParticipant(participant), stream);
  }

  private removeTrack(track: RemoteTrack, participant: RemoteParticipant) {
    const stream = this.streams.get(participant.identity);
    if (!stream) return;
    const mediaTrack = track.mediaStreamTrack;
    if (stream.getTracks().some((candidate) => candidate.id === mediaTrack.id)) stream.removeTrack(mediaTrack);
    if (stream.getTracks().length) {
      this.options.onRemoteStream?.(participant.identity, peerForParticipant(participant), stream);
    } else {
      this.streams.delete(participant.identity);
      this.options.onRemoteStream?.(participant.identity, peerForParticipant(participant), null);
    }
  }

  async connect() {
    this.publishState("connecting");
    const session = await requestLiveKitSession(this.options.target, this.options.mode);
    this.session = session;
    if (!session.enabled || !session.url || !session.token) return { enabled: false as const, session };
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
      disconnectOnPageLeave: true,
    });
    this.room = room;
    room
      .on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _publication: RemoteTrackPublication, participant: RemoteParticipant) => {
        this.addTrack(track, participant);
      })
      .on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, _publication: RemoteTrackPublication, participant: RemoteParticipant) => {
        this.removeTrack(track, participant);
      })
      .on(RoomEvent.ParticipantConnected, () => this.publishState("connected"))
      .on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
        const stream = this.streams.get(participant.identity);
        for (const track of stream?.getTracks() ?? []) stream?.removeTrack(track);
        this.streams.delete(participant.identity);
        this.options.onRemoteStream?.(participant.identity, peerForParticipant(participant), null);
        this.publishState("connected");
      })
      .on(RoomEvent.Reconnecting, () => this.publishState("reconnecting"))
      .on(RoomEvent.Reconnected, () => this.publishState("connected"))
      .on(RoomEvent.Disconnected, () => this.publishState("closed"));
    await room.connect(session.url, session.token, { autoSubscribe: true });
    await room.localParticipant.setMicrophoneEnabled(true);
    if (this.options.mode === "video") await room.localParticipant.setCameraEnabled(true);
    const localStream = new MediaStream(
      [...room.localParticipant.trackPublications.values()]
        .map((publication) => publication.track?.mediaStreamTrack)
        .filter((track): track is MediaStreamTrack => Boolean(track)),
    );
    this.publishState("connected");
    return { enabled: true as const, session, localStream };
  }

  async setMuted(muted: boolean) {
    await this.room?.localParticipant.setMicrophoneEnabled(!muted);
  }

  async setCameraEnabled(enabled: boolean) {
    await this.room?.localParticipant.setCameraEnabled(enabled);
  }

  getSession() {
    return this.session;
  }

  close() {
    const room = this.room;
    this.room = null;
    for (const [participantId, stream] of this.streams) {
      for (const track of stream.getTracks()) stream.removeTrack(track);
      this.options.onRemoteStream?.(participantId, {
        socketId: participantId,
        roomSessionId: participantId,
        userId: participantId,
        name: "SparkyPal",
        handle: "pal",
        avatarInitials: "SP",
        avatarColor: "#d9def4",
      }, null);
    }
    this.streams.clear();
    if (room) void room.disconnect();
    this.publishState("closed");
  }
}
