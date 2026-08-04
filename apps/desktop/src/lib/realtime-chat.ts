import {
  NETWORK_CAPACITY,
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
import { SlidingWindowGate } from "./network-capacity";

export type RealtimeChatState = "connecting" | "waiting" | "connected" | "error" | "closed";

interface RealtimeChatOptions {
  conversation: NetworkConversationDescriptor;
  conversationId: string;
  account: ConnectedAccount;
  onMessage?: (message: NetworkChatMessage) => void;
  onState?: (state: RealtimeChatState, connectedPeerCount: number) => void;
}

export class RealtimeChatClient {
  private socket: Socket | null = null;
  private peers = new Map<string, NetworkPeer>();
  private sendGate = new SlidingWindowGate(NETWORK_CAPACITY.chatMessagesPerTenSeconds, 10_000);
  private joined = false;
  private closed = false;
  private joining: Promise<void> | null = null;
  private readonly roomSessionId = crypto.randomUUID();

  constructor(private options: RealtimeChatOptions) {}

  private peerCount() {
    return new Set([...this.peers.values()].filter((peer) => peer.userId !== this.options.account.id).map((peer) => peer.userId)).size;
  }

  private publishState(state?: RealtimeChatState) {
    const count = this.peerCount();
    this.options.onState?.(state ?? (count > 0 ? "connected" : "waiting"), count);
  }

  private receiveMessage = (payload: unknown) => {
    const parsed = networkChatMessageSchema.safeParse(payload);
    if (!parsed.success || parsed.data.conversationId !== this.options.conversationId || parsed.data.senderId === this.options.account.id) return;
    this.options.onMessage?.(parsed.data);
  };

  private receivePeer = (payload: unknown) => {
    const parsed = networkPeerEventSchema.safeParse(payload);
    if (!parsed.success || parsed.data.purpose !== "chat" || parsed.data.conversationId !== this.options.conversationId) return;
    if (parsed.data.peer.userId !== this.options.account.id) this.peers.set(parsed.data.peer.socketId, parsed.data.peer);
    this.publishState();
  };

  private receivePeerLeft = (payload: unknown) => {
    const parsed = networkPeerLeftEventSchema.safeParse(payload);
    if (!parsed.success || parsed.data.purpose !== "chat" || parsed.data.conversationId !== this.options.conversationId) return;
    const current = this.peers.get(parsed.data.socketId);
    if (!current || current.roomSessionId !== parsed.data.roomSessionId) return;
    this.peers.delete(parsed.data.socketId);
    this.publishState();
  };

  private disconnected = () => {
    this.joined = false;
    this.peers.clear();
    if (!this.closed) this.publishState("connecting");
  };

  private connected = () => {
    if (!this.closed) void this.joinRoom().catch(() => this.publishState("error"));
  };

  private joinRoom() {
    if (this.joined) return Promise.resolve();
    if (this.joining) return this.joining;
    this.joining = (async () => {
      const response = await emitGateway("network:join", {
        conversation: this.options.conversation,
        purpose: "chat",
        sessionId: this.roomSessionId,
      });
      const parsed = networkJoinResultSchema.safeParse(response);
      if (!parsed.success || !parsed.data.ok || parsed.data.conversationId !== this.options.conversationId) {
        throw new Error(parsed.success && !parsed.data.ok && parsed.data.error === "forbidden"
          ? "You no longer have access to this private conversation."
          : "The private chat room could not be joined.");
      }
      this.peers = new Map(parsed.data.peers
        .filter((peer) => peer.userId !== this.options.account.id)
        .map((peer) => [peer.socketId, peer]));
      this.joined = true;
      this.publishState();
    })().finally(() => {
      this.joining = null;
    });
    return this.joining;
  }

  async connect() {
    this.closed = false;
    this.options.onState?.("connecting", 0);
    const socket = await getRealtimeGateway();
    this.socket = socket;
    socket.on("network:message", this.receiveMessage);
    socket.on("network:peer-joined", this.receivePeer);
    socket.on("network:peer-left", this.receivePeerLeft);
    socket.on("disconnect", this.disconnected);
    socket.on("connect", this.connected);
    await this.joinRoom();
  }

  async sendMessage(body: string): Promise<{ message: NetworkChatMessage; delivered: boolean }> {
    if (!this.joined) throw new Error("The private chat relay is not connected yet.");
    const now = Date.now();
    if (!this.sendGate.accept(now)) throw new Error("You are sending too quickly. Pause for a few seconds and try again.");
    const message = networkChatMessageSchema.parse({
      version: 1,
      id: crypto.randomUUID(),
      conversationId: this.options.conversationId,
      senderId: this.options.account.id,
      senderName: this.options.account.name,
      senderInitials: this.options.account.avatarInitials,
      senderColor: this.options.account.avatarColor,
      body,
      sentAt: new Date(now).toISOString(),
    });
    const response = await emitGateway<{ ok?: boolean; error?: string; message?: unknown }>("network:message", message);
    if (response.ok !== true) {
      throw new Error(response.error === "rate_limited"
        ? "You are sending too quickly. Pause for a few seconds and try again."
        : "The live message relay did not acknowledge this message.");
    }
    const canonical = networkChatMessageSchema.parse(response.message);
    return { message: canonical, delivered: this.peerCount() > 0 };
  }

  close() {
    this.closed = true;
    this.joined = false;
    this.peers.clear();
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      socket.off("network:message", this.receiveMessage);
      socket.off("network:peer-joined", this.receivePeer);
      socket.off("network:peer-left", this.receivePeerLeft);
      socket.off("disconnect", this.disconnected);
      socket.off("connect", this.connected);
      socket.emit("network:leave", {
        conversation: this.options.conversation,
        purpose: "chat",
        sessionId: this.roomSessionId,
      });
    }
    this.options.onState?.("closed", 0);
  }
}
