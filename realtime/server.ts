import { createServer } from "node:http";

import { createAdapter } from "@socket.io/redis-adapter";
import IORedis from "ioredis";
import { Server } from "socket.io";

import {
  NETWORK_CAPACITY,
  networkCallInviteRequestSchema,
  networkChatMessageSchema,
  networkJoinRequestSchema,
  networkSignalSchema,
  type NetworkChatMessage,
  type NetworkPeer,
  type NetworkRoomPurpose,
} from "@sparkypals/contracts";

import { serverConfig } from "@/lib/server/config";
import { appLog } from "@/lib/server/log";

import { authenticateOnlineAccessToken, type OnlineRealtimeIdentity } from "./online-auth";
import { resolveOnlineConversation } from "./online-networking";

type Acknowledge = (result: Record<string, unknown>) => void;

interface JoinedRoom {
  roomId: string;
  conversationId: string;
  purpose: NetworkRoomPurpose;
  descriptorKey: string;
  sessionId: string;
}

interface GatewayMetrics {
  connectionsTotal: number;
  authenticationFailures: number;
  authorizationFailures: number;
  messagesRelayed: number;
  callInvitesRelayed: number;
  signalsRelayed: number;
  rateLimited: number;
}

const metrics: GatewayMetrics = {
  connectionsTotal: 0,
  authenticationFailures: 0,
  authorizationFailures: 0,
  messagesRelayed: 0,
  callInvitesRelayed: 0,
  signalsRelayed: 0,
  rateLimited: 0,
};

const CONNECTION_ADMISSION_TTL_MS = 90_000;
const CONNECTION_ADMISSION_SCRIPT = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
redis.call('ZADD', KEYS[1], ARGV[2], ARGV[3])
local count = redis.call('ZCARD', KEYS[1])
if count > tonumber(ARGV[4]) then
  redis.call('ZREM', KEYS[1], ARGV[3])
  return 0
end
redis.call('PEXPIRE', KEYS[1], ARGV[5])
return 1
`;

function connectionAdmissionKey(userId: string) {
  return `sparkypals:realtime:user-connections:${userId}`;
}

function descriptorKey(conversation: { kind: "direct"; peerId: string } | { kind: "club"; clubId: string; channelName: string }) {
  return conversation.kind === "direct"
    ? `direct:${conversation.peerId}`
    : `club:${conversation.clubId}:${conversation.channelName}`;
}

function consumeWindow(timestamps: number[], maximum: number, intervalMs: number) {
  const now = Date.now();
  while (timestamps.length && timestamps[0] <= now - intervalMs) timestamps.shift();
  if (timestamps.length >= maximum) return false;
  timestamps.push(now);
  return true;
}

function prometheusSnapshot(currentConnections: number) {
  return [
    "# HELP sparkypals_realtime_connections Current authenticated WebSocket connections.",
    "# TYPE sparkypals_realtime_connections gauge",
    `sparkypals_realtime_connections ${currentConnections}`,
    "# TYPE sparkypals_realtime_connections_total counter",
    `sparkypals_realtime_connections_total ${metrics.connectionsTotal}`,
    "# TYPE sparkypals_realtime_authentication_failures_total counter",
    `sparkypals_realtime_authentication_failures_total ${metrics.authenticationFailures}`,
    "# TYPE sparkypals_realtime_authorization_failures_total counter",
    `sparkypals_realtime_authorization_failures_total ${metrics.authorizationFailures}`,
    "# TYPE sparkypals_realtime_messages_relayed_total counter",
    `sparkypals_realtime_messages_relayed_total ${metrics.messagesRelayed}`,
    "# TYPE sparkypals_realtime_call_invites_relayed_total counter",
    `sparkypals_realtime_call_invites_relayed_total ${metrics.callInvitesRelayed}`,
    "# TYPE sparkypals_realtime_signals_relayed_total counter",
    `sparkypals_realtime_signals_relayed_total ${metrics.signalsRelayed}`,
    "# TYPE sparkypals_realtime_rate_limited_total counter",
    `sparkypals_realtime_rate_limited_total ${metrics.rateLimited}`,
    "",
  ].join("\n");
}

export async function startRealtimeGateway() {
  if (serverConfig.nodeEnv === "production" && !serverConfig.realtimeAllowedOrigins.length) {
    throw new Error("Production realtime requires REALTIME_ALLOWED_ORIGINS.");
  }
  if (serverConfig.realtimeMaxConnections < NETWORK_CAPACITY.betaAccounts) {
    throw new Error(`REALTIME_MAX_CONNECTIONS must be at least ${NETWORK_CAPACITY.betaAccounts}.`);
  }
  const allowedOrigins = new Set(serverConfig.realtimeAllowedOrigins);
  let io: Server | null = null;
  let redisReady = !serverConfig.redisUrl;
  const httpServer = createServer((request, response) => {
    const pathname = new URL(request.url ?? "/", "http://realtime.internal").pathname;
    if (pathname === "/healthz" || pathname === "/readyz") {
      const ready = pathname === "/healthz" || redisReady;
      response.writeHead(ready ? 200 : 503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify({ ok: ready, redis: redisReady, connections: io?.engine.clientsCount ?? 0 }));
      return;
    }
    if (pathname === "/metrics") {
      response.writeHead(200, { "Content-Type": "text/plain; version=0.0.4", "Cache-Control": "no-store" });
      response.end(prometheusSnapshot(io?.engine.clientsCount ?? 0));
      return;
    }
    response.writeHead(404, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: "not_found" }));
  });

  io = new Server(httpServer, {
    serveClient: false,
    path: serverConfig.realtimePath,
    transports: ["websocket"],
    maxHttpBufferSize: 32 * 1024,
    perMessageDeflate: false,
    pingInterval: 25_000,
    pingTimeout: 20_000,
    cors: {
      origin: serverConfig.nodeEnv === "production"
        ? (origin, callback) => callback(null, Boolean(origin && allowedOrigins.has(origin)))
        : true,
      credentials: false,
      methods: ["GET", "POST"],
    },
    allowRequest: (_request, callback) => {
      callback(null, (io?.engine.clientsCount ?? 0) < serverConfig.realtimeMaxConnections);
    },
  });

  let closeRedis: (() => Promise<void>) | null = null;
  let admissionRedis: IORedis | null = null;
  if (serverConfig.redisUrl) {
    const redisOptions = { lazyConnect: true, maxRetriesPerRequest: null as null };
    const pub = new IORedis(serverConfig.redisUrl, redisOptions);
    const sub = new IORedis(serverConfig.redisUrl, redisOptions);
    const admission = new IORedis(serverConfig.redisUrl, redisOptions);
    await Promise.all([pub.connect(), sub.connect(), admission.connect()]);
    admissionRedis = admission;
    io.adapter(createAdapter(pub, sub));
    redisReady = true;
    const markUnavailable = () => { redisReady = false; };
    const markReady = () => { redisReady = true; };
    pub.on("error", markUnavailable);
    sub.on("error", markUnavailable);
    admission.on("error", markUnavailable);
    pub.on("ready", markReady);
    sub.on("ready", markReady);
    admission.on("ready", markReady);
    closeRedis = async () => {
      await Promise.all([pub.quit(), sub.quit(), admission.quit()]);
    };
  } else {
    appLog.warn("Realtime gateway is running as one node because VALKEY_URL is not configured.");
  }

  const identities = new Map<string, OnlineRealtimeIdentity>();
  const userConnectionCounts = new Map<string, number>();

  io.use(async (socket, next) => {
    const accessToken = typeof socket.handshake.auth.accessToken === "string"
      ? socket.handshake.auth.accessToken
      : typeof socket.handshake.auth.token === "string"
        ? socket.handshake.auth.token
        : "";
    const identity = await authenticateOnlineAccessToken(accessToken);
    if (!identity) {
      metrics.authenticationFailures += 1;
      next(new Error("unauthorized"));
      return;
    }
    if (admissionRedis) {
      const now = Date.now();
      try {
        const admitted = await admissionRedis.eval(
          CONNECTION_ADMISSION_SCRIPT,
          1,
          connectionAdmissionKey(identity.userId),
          now - CONNECTION_ADMISSION_TTL_MS,
          now,
          socket.id,
          serverConfig.realtimeMaxConnectionsPerUser,
          CONNECTION_ADMISSION_TTL_MS,
        );
        if (Number(admitted) !== 1) {
          metrics.rateLimited += 1;
          next(new Error("too_many_user_connections"));
          return;
        }
        socket.data.distributedAdmission = true;
      } catch {
        redisReady = false;
        next(new Error("temporarily_unavailable"));
        return;
      }
    } else {
      const activeForUser = userConnectionCounts.get(identity.userId) ?? 0;
      if (activeForUser >= serverConfig.realtimeMaxConnectionsPerUser) {
        metrics.rateLimited += 1;
        next(new Error("too_many_user_connections"));
        return;
      }
    }
    identities.set(socket.id, identity);
    socket.data.userId = identity.userId;
    socket.data.peer = identity.peer;
    next();
  });

  io.on("connection", (socket) => {
    const initialIdentity = identities.get(socket.id);
    if (!initialIdentity) {
      socket.disconnect(true);
      return;
    }
    let identity: OnlineRealtimeIdentity = initialIdentity;
    const userId = identity.userId;
    userConnectionCounts.set(userId, (userConnectionCounts.get(userId) ?? 0) + 1);
    metrics.connectionsTotal += 1;
    void socket.join(`user:${userId}`);
    const joinedRooms = new Map<string, JoinedRoom>();
    const networkMemberships: Record<string, string> = {};
    socket.data.networkMemberships = networkMemberships;
    const chatWindow: number[] = [];
    const signalWindow: number[] = [];
    const inviteWindow: number[] = [];

    async function authorize(rawRequest: unknown) {
      const parsed = networkJoinRequestSchema.safeParse(rawRequest);
      if (!parsed.success) return { error: "invalid_request" as const };
      const conversation = await resolveOnlineConversation(identity, parsed.data.conversation);
      if (!conversation) return { error: "forbidden" as const };
      return { request: parsed.data, conversation };
    }

    socket.on("network:join", async (rawRequest: unknown, acknowledge?: Acknowledge) => {
      const result = await authorize(rawRequest);
      if ("error" in result) {
        if (result.error === "forbidden") metrics.authorizationFailures += 1;
        acknowledge?.({ ok: false, error: result.error });
        return;
      }
      const { request, conversation } = result;
      const roomId = `${conversation.roomBase}:${request.purpose}`;
      const membershipKey = `${conversation.conversationId}:${request.purpose}`;
      const remoteSockets = await io!.in(roomId).fetchSockets();
      const peers = remoteSockets.flatMap((remote): NetworkPeer[] => {
        const peer = remote.data.peer as Omit<NetworkPeer, "socketId" | "roomSessionId"> | undefined;
        const remoteMemberships = remote.data.networkMemberships as Record<string, string> | undefined;
        const roomSessionId = remoteMemberships?.[membershipKey];
        return peer && roomSessionId ? [{ ...peer, socketId: remote.id, roomSessionId }] : [];
      });
      await socket.join(roomId);
      joinedRooms.set(membershipKey, {
        roomId,
        conversationId: conversation.conversationId,
        purpose: request.purpose,
        descriptorKey: descriptorKey(request.conversation),
        sessionId: request.sessionId,
      });
      networkMemberships[membershipKey] = request.sessionId;
      socket.to(roomId).emit("network:peer-joined", {
        conversationId: conversation.conversationId,
        purpose: request.purpose,
        peer: { ...identity.peer, socketId: socket.id, roomSessionId: request.sessionId },
      });
      acknowledge?.({
        ok: true,
        conversationId: conversation.conversationId,
        title: conversation.title,
        channelName: conversation.channelName,
        peers,
      });
    });

    socket.on("network:leave", async (rawRequest: unknown) => {
      const parsed = networkJoinRequestSchema.safeParse(rawRequest);
      if (!parsed.success) return;
      const key = [...joinedRooms.entries()].find(([, room]) =>
        room.purpose === parsed.data.purpose
        && room.descriptorKey === descriptorKey(parsed.data.conversation)
        && room.sessionId === parsed.data.sessionId);
      if (!key) return;
      const [joinedKey, joined] = key;
      joinedRooms.delete(joinedKey);
      if (networkMemberships[joinedKey] === joined.sessionId) delete networkMemberships[joinedKey];
      socket.to(joined.roomId).emit("network:peer-left", {
        conversationId: joined.conversationId,
        purpose: joined.purpose,
        socketId: socket.id,
        roomSessionId: joined.sessionId,
        userId,
      });
      await socket.leave(joined.roomId);
    });

    socket.on("network:message", (rawMessage: unknown, acknowledge?: Acknowledge) => {
      const parsed = networkChatMessageSchema.safeParse(rawMessage);
      if (!parsed.success || parsed.data.senderId !== userId) {
        acknowledge?.({ ok: false, error: "invalid_message" });
        return;
      }
      if (!consumeWindow(chatWindow, NETWORK_CAPACITY.chatMessagesPerTenSeconds, 10_000)) {
        metrics.rateLimited += 1;
        acknowledge?.({ ok: false, error: "rate_limited" });
        return;
      }
      const joined = joinedRooms.get(`${parsed.data.conversationId}:chat`);
      if (!joined || !socket.rooms.has(joined.roomId)) {
        metrics.authorizationFailures += 1;
        acknowledge?.({ ok: false, error: "forbidden" });
        return;
      }
      const message: NetworkChatMessage = {
        ...parsed.data,
        senderName: identity.peer.name,
        senderInitials: identity.peer.avatarInitials,
        senderColor: identity.peer.avatarColor,
        body: parsed.data.body.trim(),
        sentAt: new Date().toISOString(),
      };
      socket.to(joined.roomId).emit("network:message", message);
      metrics.messagesRelayed += 1;
      acknowledge?.({ ok: true, message });
    });

    socket.on("network:signal", async (rawSignal: unknown, acknowledge?: Acknowledge) => {
      if (!consumeWindow(signalWindow, 120, 10_000)) {
        metrics.rateLimited += 1;
        acknowledge?.({ ok: false, error: "rate_limited" });
        return;
      }
      const parsed = networkSignalSchema.safeParse(rawSignal);
      if (!parsed.success) {
        acknowledge?.({ ok: false, error: "invalid_signal" });
        return;
      }
      const joined = [...joinedRooms.values()].find((room) =>
        room.purpose === "call" && room.descriptorKey === descriptorKey(parsed.data.conversation));
      if (!joined || !socket.rooms.has(joined.roomId)) {
        metrics.authorizationFailures += 1;
        acknowledge?.({ ok: false, error: "forbidden" });
        return;
      }
      const targetSockets = await io!.in(joined.roomId).fetchSockets();
      if (!targetSockets.some((target) => target.id === parsed.data.targetSocketId)) {
        acknowledge?.({ ok: false, error: "forbidden" });
        return;
      }
      io!.to(parsed.data.targetSocketId).emit("network:signal", {
        conversationId: joined.conversationId,
        sourceSocketId: socket.id,
        sourceUserId: userId,
        description: parsed.data.description,
        candidate: parsed.data.candidate,
      });
      metrics.signalsRelayed += 1;
      acknowledge?.({ ok: true });
    });

    socket.on("network:call-invite", async (rawInvite: unknown, acknowledge?: Acknowledge) => {
      if (!consumeWindow(inviteWindow, 3, 10_000)) {
        metrics.rateLimited += 1;
        acknowledge?.({ ok: false, error: "rate_limited" });
        return;
      }
      const parsed = networkCallInviteRequestSchema.safeParse(rawInvite);
      if (!parsed.success) {
        acknowledge?.({ ok: false, error: "invalid_request" });
        return;
      }
      const conversation = await resolveOnlineConversation(identity, parsed.data.conversation);
      if (!conversation) {
        metrics.authorizationFailures += 1;
        acknowledge?.({ ok: false, error: "forbidden" });
        return;
      }
      const targetIds = conversation.memberIds.filter((memberId) => memberId !== userId);
      for (const targetUserId of targetIds) {
        io!.to(`user:${targetUserId}`).emit("network:call-invite", {
          callId: parsed.data.callId,
          mode: parsed.data.mode,
          conversation: parsed.data.conversation.kind === "direct"
            ? { kind: "direct", peerId: userId }
            : parsed.data.conversation,
          title: conversation.title,
          channelName: conversation.channelName,
          caller: identity.peer,
          createdAt: new Date().toISOString(),
        });
      }
      metrics.callInvitesRelayed += targetIds.length;
      acknowledge?.({ ok: true });
    });

    socket.on("auth:refresh", async (rawToken: unknown, acknowledge?: Acknowledge) => {
      if (typeof rawToken !== "string") {
        acknowledge?.({ ok: false, error: "invalid_token" });
        return;
      }
      const refreshed = await authenticateOnlineAccessToken(rawToken);
      if (!refreshed || refreshed.userId !== userId) {
        acknowledge?.({ ok: false, error: "unauthorized" });
        socket.disconnect(true);
        return;
      }
      identity = refreshed;
      identities.set(socket.id, refreshed);
      acknowledge?.({ ok: true });
    });

    socket.on("disconnecting", () => {
      for (const joined of joinedRooms.values()) {
        socket.to(joined.roomId).emit("network:peer-left", {
          conversationId: joined.conversationId,
          purpose: joined.purpose,
          socketId: socket.id,
          roomSessionId: joined.sessionId,
          userId,
        });
      }
    });

    socket.on("disconnect", () => {
      identities.delete(socket.id);
      if (socket.data.distributedAdmission && admissionRedis) {
        void admissionRedis.zrem(connectionAdmissionKey(userId), socket.id).catch(() => {
          redisReady = false;
        });
      }
      const nextCount = Math.max(0, (userConnectionCounts.get(userId) ?? 1) - 1);
      if (nextCount) userConnectionCounts.set(userId, nextCount);
      else userConnectionCounts.delete(userId);
    });
  });

  const admissionHeartbeat = setInterval(() => {
    if (!admissionRedis || !identities.size) return;
    const now = Date.now();
    const pipeline = admissionRedis.pipeline();
    for (const [socketId, identity] of identities) {
      const key = connectionAdmissionKey(identity.userId);
      pipeline.zadd(key, now, socketId);
      pipeline.pexpire(key, CONNECTION_ADMISSION_TTL_MS);
    }
    void pipeline.exec().catch(() => {
      redisReady = false;
    });
  }, CONNECTION_ADMISSION_TTL_MS / 3);
  admissionHeartbeat.unref();

  const close = async () => {
    clearInterval(admissionHeartbeat);
    await io?.close();
    if (closeRedis) await closeRedis();
  };
  process.once("SIGTERM", () => void close().finally(() => process.exit(0)));
  process.once("SIGINT", () => void close().finally(() => process.exit(0)));

  await new Promise<void>((resolve) => {
    httpServer.listen(serverConfig.realtimePort, "0.0.0.0", () => resolve());
  });
  appLog.info("Realtime gateway started", {
    port: serverConfig.realtimePort,
    path: serverConfig.realtimePath,
    maxConnections: serverConfig.realtimeMaxConnections,
    redis: Boolean(serverConfig.redisUrl),
  });
  return { close, httpServer, io };
}

if (process.env.NODE_ENV !== "test") {
  void startRealtimeGateway().catch((error) => {
    appLog.error("Realtime gateway failed to start", {
      error: error instanceof Error ? error.message : "unknown",
    });
    process.exitCode = 1;
  });
}
