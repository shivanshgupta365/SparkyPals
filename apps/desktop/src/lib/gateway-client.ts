import { io, type Socket } from "socket.io-client";

import { getOnlineClient, requireOnlineSession } from "./supabase-client";
import { resolveRealtimeOrigin } from "./runtime-config";

type GatewayAcknowledge = Record<string, unknown> & { ok?: boolean; error?: string };

let gateway: Socket | null = null;
let gatewayUserId = "";
let authSubscription: { unsubscribe: () => void } | null = null;

function gatewayOrigin() {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env;
  return resolveRealtimeOrigin({
    development: env?.DEV === true,
    localTester: env?.VITE_DESKTOP_CHANNEL === "local-tester",
    configuredRealtimeOrigin: typeof env?.VITE_REALTIME_URL === "string" ? env.VITE_REALTIME_URL : undefined,
  });
}

function connectSocket(socket: Socket) {
  if (socket.connected) return Promise.resolve(socket);
  return new Promise<Socket>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("The SparkyPals realtime gateway timed out."));
    }, 12_000);
    const cleanup = () => {
      window.clearTimeout(timer);
      socket.off("connect", connected);
      socket.off("connect_error", failed);
    };
    const connected = () => {
      cleanup();
      resolve(socket);
    };
    const failed = (error: Error) => {
      cleanup();
      reject(error);
    };
    socket.once("connect", connected);
    socket.once("connect_error", failed);
    socket.connect();
  });
}

function watchSession() {
  if (authSubscription) return;
  const { data } = getOnlineClient().auth.onAuthStateChange((_event, session) => {
    if (!gateway) return;
    if (!session || session.user.id !== gatewayUserId) {
      gateway.disconnect();
      gateway = null;
      gatewayUserId = "";
      return;
    }
    gateway.auth = { accessToken: session.access_token };
    if (gateway.connected) {
      gateway.timeout(8_000).emit("auth:refresh", session.access_token, (error: Error | null, result: GatewayAcknowledge) => {
        if (error || result?.ok !== true) gateway?.disconnect();
      });
    }
  });
  authSubscription = data.subscription;
}

export async function getRealtimeGateway() {
  const session = await requireOnlineSession();
  if (gateway && gatewayUserId !== session.user.id) {
    gateway.disconnect();
    gateway = null;
  }
  if (!gateway) {
    gatewayUserId = session.user.id;
    gateway = io(gatewayOrigin(), {
      path: "/socket.io",
      transports: ["websocket"],
      upgrade: false,
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 10_000,
      randomizationFactor: 0.4,
      timeout: 10_000,
      auth: { accessToken: session.access_token },
    });
    watchSession();
  } else {
    gateway.auth = { accessToken: session.access_token };
  }
  return connectSocket(gateway);
}

export async function emitGateway<T extends GatewayAcknowledge>(event: string, payload: unknown, timeoutMs = 10_000) {
  const socket = await getRealtimeGateway();
  return new Promise<T>((resolve, reject) => {
    socket.timeout(timeoutMs).emit(event, payload, (error: Error | null, response: T) => {
      if (error) reject(new Error("The realtime gateway did not respond."));
      else resolve(response);
    });
  });
}

export function disconnectRealtimeGateway() {
  gateway?.disconnect();
  gateway = null;
  gatewayUserId = "";
  authSubscription?.unsubscribe();
  authSubscription = null;
}
