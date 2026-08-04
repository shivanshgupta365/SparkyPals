import {
  networkChatMessageSchema,
  networkJoinResultSchema,
  networkPeerEventSchema,
  networkPeerLeftEventSchema,
  type NetworkChatMessage,
  type NetworkConversationDescriptor,
  type NetworkPeer,
} from "@sparkypals/contracts";
import type { Socket } from "socket.io-client";

import type { ConnectedAccount } from "./device-auth";
import { emitGateway, getRealtimeGateway } from "./gateway-client";

export type NetworkRoomState = "connecting" | "waiting" | "connected" | "error" | "closed";

interface PeerState {
  peer: NetworkPeer;
  connection: RTCPeerConnection;
  channel: RTCDataChannel | null;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
}

interface NetworkRoomOptions {
  conversation: NetworkConversationDescriptor;
  conversationId: string;
  purpose: "chat" | "call";
  account: ConnectedAccount;
  onMessage?: (message: NetworkChatMessage) => void;
  onState?: (state: NetworkRoomState, connectedPeerCount: number) => void;
  onRemoteStream?: (connectionId: string, peer: NetworkPeer, stream: MediaStream | null) => void;
}

function configuredIceServers(): RTCIceServer[] {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env;
  const raw = typeof env?.VITE_RTC_ICE_SERVERS === "string" ? env.VITE_RTC_ICE_SERVERS.trim() : "";
  if (!raw) return [{ urls: "stun:stun.l.google.com:19302" }];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry): RTCIceServer[] => {
      if (!entry || typeof entry !== "object") return [];
      const candidate = entry as { urls?: unknown; username?: unknown; credential?: unknown };
      if (typeof candidate.urls !== "string" && !Array.isArray(candidate.urls)) return [];
      return [{
        urls: candidate.urls as string | string[],
        username: typeof candidate.username === "string" ? candidate.username : undefined,
        credential: typeof candidate.credential === "string" ? candidate.credential : undefined,
      }];
    });
  } catch {
    return [];
  }
}

export class NetworkRoomClient {
  private socket: Socket | null = null;
  private peers = new Map<string, PeerState>();
  private localStream: MediaStream | null = null;
  private conversationId = "";
  private joined = false;
  private closed = false;
  private readonly roomSessionId = crypto.randomUUID();

  constructor(private options: NetworkRoomOptions) {}

  private connectedPeerCount() {
    return [...this.peers.values()].filter((peer) => peer.connection.connectionState === "connected" || peer.channel?.readyState === "open").length;
  }

  private publishState(state?: NetworkRoomState) {
    const count = this.connectedPeerCount();
    this.options.onState?.(state ?? (count ? "connected" : "waiting"), count);
  }

  async connect() {
    this.closed = false;
    this.options.onState?.("connecting", 0);
    this.conversationId = this.options.conversationId;
    const socket = await getRealtimeGateway();
    this.socket = socket;
    socket.on("network:peer-joined", this.receivePeerJoined);
    socket.on("network:peer-left", this.receivePeerLeft);
    socket.on("network:signal", this.receiveSignal);
    socket.on("disconnect", this.disconnected);
    socket.on("connect", this.reconnected);
    await this.joinRoom();
    this.publishState("waiting");
    return { conversationId: this.conversationId };
  }

  private joinRoom = async () => {
    const response = await emitGateway("network:join", {
      conversation: this.options.conversation,
      purpose: "call",
      sessionId: this.roomSessionId,
    });
    const parsed = networkJoinResultSchema.safeParse(response);
    if (!parsed.success || !parsed.data.ok || parsed.data.conversationId !== this.conversationId) {
      throw new Error("The private call room could not be joined.");
    }
    const ownSocketId = this.socket?.id ?? "";
    for (const peer of parsed.data.peers) {
      if (peer.userId !== this.options.account.id) this.ensurePeer(peer, ownSocketId.localeCompare(peer.socketId) < 0);
    }
    this.joined = true;
    this.publishState();
  };

  private receivePeerJoined = (payload: unknown) => {
    const parsed = networkPeerEventSchema.safeParse(payload);
    if (!parsed.success || parsed.data.purpose !== "call" || parsed.data.conversationId !== this.conversationId) return;
    if (parsed.data.peer.userId === this.options.account.id) return;
    const ownSocketId = this.socket?.id ?? "";
    this.ensurePeer(parsed.data.peer, ownSocketId.localeCompare(parsed.data.peer.socketId) < 0);
    this.publishState();
  };

  private receivePeerLeft = (payload: unknown) => {
    const parsed = networkPeerLeftEventSchema.safeParse(payload);
    if (!parsed.success || parsed.data.purpose !== "call" || parsed.data.conversationId !== this.conversationId) return;
    const current = this.peers.get(parsed.data.socketId);
    if (!current || current.peer.roomSessionId !== parsed.data.roomSessionId) return;
    this.removePeer(parsed.data.socketId);
  };

  private disconnected = () => {
    this.joined = false;
    for (const connectionId of [...this.peers.keys()]) this.removePeer(connectionId);
    if (!this.closed) this.options.onState?.("connecting", 0);
  };

  private reconnected = () => {
    if (!this.closed && !this.joined) void this.joinRoom().catch(() => this.options.onState?.("error", 0));
  };

  private ensurePeer(peer: NetworkPeer, initiator: boolean) {
    const existing = this.peers.get(peer.socketId);
    if (existing?.peer.roomSessionId === peer.roomSessionId) return existing;
    if (existing) this.removePeer(peer.socketId);
    const connection = new RTCPeerConnection({ iceServers: configuredIceServers() });
    const state: PeerState = {
      peer,
      connection,
      channel: null,
      polite: (this.socket?.id ?? "").localeCompare(peer.socketId) > 0,
      makingOffer: false,
      ignoreOffer: false,
    };
    this.peers.set(peer.socketId, state);
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) connection.addTrack(track, this.localStream);
    }
    connection.onicecandidate = (event) => {
      if (event.candidate) this.sendSignal(peer.socketId, { candidate: event.candidate.toJSON() });
    };
    connection.ontrack = (event) => {
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      this.options.onRemoteStream?.(peer.socketId, peer, stream);
      event.track.addEventListener("ended", () => {
        if (stream.getTracks().every((track) => track.readyState === "ended")) {
          this.options.onRemoteStream?.(peer.socketId, peer, null);
        }
      });
    };
    connection.onconnectionstatechange = () => {
      if (["failed", "closed"].includes(connection.connectionState)) this.removePeer(peer.socketId);
      else this.publishState();
    };
    connection.ondatachannel = (event) => this.bindChannel(state, event.channel);
    connection.onnegotiationneeded = async () => {
      try {
        state.makingOffer = true;
        await connection.setLocalDescription();
        if (connection.localDescription) this.sendSignal(peer.socketId, { description: connection.localDescription });
      } catch {
        this.options.onState?.("error", this.connectedPeerCount());
      } finally {
        state.makingOffer = false;
      }
    };
    if (initiator) this.bindChannel(state, connection.createDataChannel("sparkypals-chat-v1", { ordered: true }));
    return state;
  }

  private bindChannel(state: PeerState, channel: RTCDataChannel) {
    state.channel = channel;
    channel.onopen = () => this.publishState("connected");
    channel.onclose = () => this.publishState();
    channel.onmessage = (event) => {
      if (typeof event.data !== "string" || event.data.length > 16_000) return;
      try {
        const parsed = networkChatMessageSchema.parse(JSON.parse(event.data));
        if (parsed.conversationId !== this.conversationId || parsed.senderId !== state.peer.userId) return;
        this.options.onMessage?.(parsed);
      } catch {
        // Invalid peer payloads are ignored rather than rendered.
      }
    };
  }

  private sendSignal(targetConnectionId: string, signal: { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }) {
    void emitGateway("network:signal", {
      conversation: this.options.conversation,
      targetSocketId: targetConnectionId,
      ...signal,
    }).catch(() => this.options.onState?.("error", this.connectedPeerCount()));
  }

  private receiveSignal = async (payload: unknown) => {
    if (!payload || typeof payload !== "object") return;
    const raw = payload as {
      conversationId?: unknown;
      sourceSocketId?: unknown;
      description?: RTCSessionDescriptionInit;
      candidate?: RTCIceCandidateInit;
    };
    if (raw.conversationId !== this.conversationId || typeof raw.sourceSocketId !== "string") return;
    const state = this.peers.get(raw.sourceSocketId);
    if (!state) return;
    try {
      if (raw.description) {
        const offerCollision = raw.description.type === "offer" && (state.makingOffer || state.connection.signalingState !== "stable");
        state.ignoreOffer = !state.polite && offerCollision;
        if (state.ignoreOffer) return;
        await state.connection.setRemoteDescription(raw.description);
        if (raw.description.type === "offer") {
          await state.connection.setLocalDescription();
          if (state.connection.localDescription) this.sendSignal(raw.sourceSocketId, { description: state.connection.localDescription });
        }
      } else if (raw.candidate) {
        try {
          await state.connection.addIceCandidate(raw.candidate);
        } catch {
          if (!state.ignoreOffer) throw new Error("ICE candidate failed.");
        }
      }
    } catch {
      this.options.onState?.("error", this.connectedPeerCount());
    }
  };

  sendMessage(body: string): { message: NetworkChatMessage; delivered: boolean } {
    if (!this.conversationId) throw new Error("The conversation is still connecting.");
    const message = networkChatMessageSchema.parse({
      version: 1,
      id: crypto.randomUUID(),
      conversationId: this.conversationId,
      senderId: this.options.account.id,
      senderName: this.options.account.name,
      senderInitials: this.options.account.avatarInitials,
      senderColor: this.options.account.avatarColor,
      body,
      sentAt: new Date().toISOString(),
    });
    const payload = JSON.stringify(message);
    const channels = [...this.peers.values()].flatMap((peer) => peer.channel?.readyState === "open" ? [peer.channel] : []);
    for (const channel of channels) channel.send(payload);
    return { message, delivered: channels.length > 0 };
  }

  async startMedia(mode: "audio" | "video") {
    this.stopMedia();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: mode === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false,
    });
    this.localStream = stream;
    for (const peer of this.peers.values()) {
      for (const track of stream.getTracks()) peer.connection.addTrack(track, stream);
    }
    return stream;
  }

  setMuted(muted: boolean) {
    for (const track of this.localStream?.getAudioTracks() ?? []) track.enabled = !muted;
  }

  setCameraEnabled(enabled: boolean) {
    for (const track of this.localStream?.getVideoTracks() ?? []) track.enabled = enabled;
  }

  stopMedia() {
    if (!this.localStream) return;
    for (const peer of this.peers.values()) {
      for (const sender of peer.connection.getSenders()) {
        if (sender.track && this.localStream.getTracks().includes(sender.track)) peer.connection.removeTrack(sender);
      }
    }
    for (const track of this.localStream.getTracks()) track.stop();
    this.localStream = null;
  }

  private removePeer(connectionId: string) {
    const peer = this.peers.get(connectionId);
    if (!peer) return;
    peer.channel?.close();
    peer.connection.close();
    this.peers.delete(connectionId);
    this.options.onRemoteStream?.(connectionId, peer.peer, null);
    this.publishState();
  }

  close() {
    this.closed = true;
    this.joined = false;
    this.stopMedia();
    for (const connectionId of [...this.peers.keys()]) this.removePeer(connectionId);
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.off("network:peer-joined", this.receivePeerJoined);
      socket.off("network:peer-left", this.receivePeerLeft);
      socket.off("network:signal", this.receiveSignal);
      socket.off("disconnect", this.disconnected);
      socket.off("connect", this.reconnected);
      socket.emit("network:leave", {
        conversation: this.options.conversation,
        purpose: "call",
        sessionId: this.roomSessionId,
      });
    }
    this.options.onState?.("closed", 0);
  }
}
