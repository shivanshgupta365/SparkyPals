import {
  networkCallInviteSchema,
  type NetworkCallInvite,
  type NetworkCallMode,
  type NetworkConversationDescriptor,
} from "@sparkypals/contracts";

import { emitGateway, getRealtimeGateway } from "./gateway-client";

export type RealtimeConnectionState = "disconnected" | "connecting" | "connected" | "error";

let lastCallInviteAt = 0;

export async function connectDesktopRealtime(options: {
  onState: (state: RealtimeConnectionState) => void;
  onPresence?: (payload: { userId?: string; presence?: string; expiresAt?: string }) => void;
  onCallInvite?: (invite: NetworkCallInvite) => void;
}) {
  options.onState("connecting");
  const socket = await getRealtimeGateway();
  const callInvite = (payload: unknown) => {
    const parsed = networkCallInviteSchema.safeParse(payload);
    if (parsed.success) options.onCallInvite?.(parsed.data);
  };
  const connected = () => options.onState("connected");
  const disconnected = () => options.onState("connecting");
  const failed = () => options.onState("error");
  socket.on("network:call-invite", callInvite);
  socket.on("connect", connected);
  socket.on("disconnect", disconnected);
  socket.on("connect_error", failed);
  options.onState("connected");

  const updateLocalPresence = () => {
    options.onPresence?.({
      presence: document.hidden ? "idle" : "online",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
  };
  document.addEventListener("visibilitychange", updateLocalPresence);
  updateLocalPresence();
  return () => {
    document.removeEventListener("visibilitychange", updateLocalPresence);
    socket.off("network:call-invite", callInvite);
    socket.off("connect", connected);
    socket.off("disconnect", disconnected);
    socket.off("connect_error", failed);
    options.onState("disconnected");
  };
}

export async function sendNetworkCallInvite(input: {
  callId: string;
  mode: NetworkCallMode;
  conversation: NetworkConversationDescriptor;
}) {
  const now = Date.now();
  if (now - lastCallInviteAt < 2_000) throw new Error("Wait a moment before starting another call.");
  lastCallInviteAt = now;
  const result = await emitGateway("network:call-invite", input);
  if (result.ok !== true) {
    throw new Error(result.error === "rate_limited"
      ? "Wait a few seconds before starting another call."
      : "The private call invitation could not be delivered.");
  }
}
