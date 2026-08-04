import { io } from "socket.io-client";
import { readFile } from "node:fs/promises";

const targetUrl = process.env.REALTIME_LOAD_URL ?? "http://127.0.0.1:3010";
const targetConnections = Number(process.env.REALTIME_LOAD_CONNECTIONS ?? 500);
const roomConnections = Number(process.env.REALTIME_LOAD_ROOM_CONNECTIONS ?? 50);
const messageCount = Number(process.env.REALTIME_LOAD_MESSAGES ?? 10);
const peerId = process.env.REALTIME_LOAD_PEER_ID ?? "";
const conversationId = process.env.REALTIME_LOAD_CONVERSATION_ID ?? "";

function positiveInteger(value, label, maximum) {
  if (!Number.isInteger(value) || value < 1 || value > maximum) {
    throw new Error(`${label} must be between 1 and ${maximum}.`);
  }
}

function percentile(values, fraction) {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[Math.min(ordered.length - 1, Math.floor(ordered.length * fraction))] ?? 0;
}

async function accessTokens() {
  if (process.env.REALTIME_LOAD_TOKEN_FILE) {
    const tokens = (await readFile(process.env.REALTIME_LOAD_TOKEN_FILE, "utf8"))
      .split(/\r?\n/)
      .map((token) => token.trim())
      .filter(Boolean);
    if (!tokens.length) throw new Error("REALTIME_LOAD_TOKEN_FILE contains no tokens.");
    return tokens;
  }
  if (process.env.REALTIME_LOAD_ACCESS_TOKEN) return [process.env.REALTIME_LOAD_ACCESS_TOKEN];
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const email = process.env.REALTIME_LOAD_EMAIL;
  const password = process.env.REALTIME_LOAD_PASSWORD;
  if (!url || !key || !email || !password) {
    throw new Error("Provide REALTIME_LOAD_ACCESS_TOKEN or Supabase URL/key plus REALTIME_LOAD_EMAIL and REALTIME_LOAD_PASSWORD.");
  }
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) throw new Error(`Load-test sign-in failed with HTTP ${response.status}.`);
  return [(await response.json()).access_token];
}

function connectOne(token) {
  const startedAt = performance.now();
  const socket = io(targetUrl, {
    path: "/socket.io",
    transports: ["websocket"],
    upgrade: false,
    forceNew: true,
    reconnection: false,
    timeout: 15_000,
    auth: { accessToken: token },
  });
  return new Promise((resolve, reject) => {
    socket.once("connect", () => resolve({ socket, durationMs: performance.now() - startedAt }));
    socket.once("connect_error", (error) => {
      socket.disconnect();
      reject(error);
    });
  });
}

function emitWithAck(socket, event, payload, timeoutMs = 10_000) {
  return new Promise((resolve, reject) => {
    socket.timeout(timeoutMs).emit(event, payload, (error, result) => {
      if (error) reject(error);
      else resolve(result);
    });
  });
}

async function main() {
  positiveInteger(targetConnections, "REALTIME_LOAD_CONNECTIONS", 2_000);
  positiveInteger(roomConnections, "REALTIME_LOAD_ROOM_CONNECTIONS", 150);
  positiveInteger(messageCount, "REALTIME_LOAD_MESSAGES", 20);
  if (roomConnections > targetConnections) throw new Error("Room connections cannot exceed total connections.");
  if (!/^[0-9a-f-]{36}$/.test(peerId) || !/^direct:[0-9a-f-]{36}$/.test(conversationId)) {
    throw new Error("Provide a valid approved tester peer and direct conversation ID.");
  }

  const tokens = await accessTokens();
  const sockets = [];
  const connectDurations = [];
  const startedAt = performance.now();
  try {
    for (let offset = 0; offset < targetConnections; offset += 50) {
      const batchSize = Math.min(50, targetConnections - offset);
      const batch = await Promise.all(Array.from({ length: batchSize }, (_, batchIndex) =>
        connectOne(tokens[(offset + batchIndex) % tokens.length])));
      for (const item of batch) {
        sockets.push(item.socket);
        connectDurations.push(item.durationMs);
      }
    }

    const descriptor = { kind: "direct", peerId };
    const joins = await Promise.all(sockets.slice(0, roomConnections).map((socket) =>
      emitWithAck(socket, "network:join", {
        conversation: descriptor,
        purpose: "chat",
        sessionId: crypto.randomUUID(),
      })));
    if (joins.some((join) => join?.ok !== true || join.conversationId !== conversationId)) {
      throw new Error("At least one authorized room join failed.");
    }

    let receivedMessages = 0;
    for (const socket of sockets.slice(1, roomConnections)) {
      socket.on("network:message", () => { receivedMessages += 1; });
    }
    const expectedSenderId = JSON.parse(Buffer.from(tokens[0].split(".")[1], "base64url").toString("utf8")).sub;
    let senderCanonicalized = true;
    for (let index = 0; index < messageCount; index += 1) {
      const result = await emitWithAck(sockets[0], "network:message", {
        version: 1,
        id: crypto.randomUUID(),
        conversationId,
        senderId: expectedSenderId,
        senderName: "Synthetic load tester",
        senderInitials: "LT",
        senderColor: "#000000",
        body: `Synthetic capacity message ${index + 1}`,
        sentAt: new Date().toISOString(),
      });
      if (result?.ok !== true) throw new Error(`Message ${index + 1} was not acknowledged.`);
      senderCanonicalized &&= result.message?.senderName !== "Synthetic load tester";
    }
    const expectedDeliveries = (roomConnections - 1) * messageCount;
    const deliveryDeadline = Date.now() + 10_000;
    while (receivedMessages < expectedDeliveries && Date.now() < deliveryDeadline) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    if (receivedMessages !== expectedDeliveries) {
      throw new Error(`Expected ${expectedDeliveries} message deliveries, received ${receivedMessages}.`);
    }

    const health = await fetch(`${targetUrl}/healthz`).then((response) => response.json());
    const report = {
      passed: true,
      targetConnections,
      connected: sockets.length,
      roomConnections,
      messagesSent: messageCount,
      messagesDelivered: receivedMessages,
      connectWallMs: Math.round(performance.now() - startedAt),
      connectP50Ms: Math.round(percentile(connectDurations, 0.5)),
      connectP95Ms: Math.round(percentile(connectDurations, 0.95)),
      connectMaxMs: Math.round(Math.max(...connectDurations)),
      serverConnectionsAtSample: health.connections,
      authenticated: true,
      syntheticIdentities: tokens.length,
      roomAuthorized: true,
      senderCanonicalizationExercised: senderCanonicalized,
    };
    if (report.connectP95Ms > 5_000) throw new Error(`Connection p95 ${report.connectP95Ms} ms exceeded 5000 ms.`);
    console.log(JSON.stringify(report, null, 2));
  } finally {
    for (const socket of sockets) socket.disconnect();
  }
}

main().catch((error) => {
  console.error(JSON.stringify({ passed: false, error: error instanceof Error ? error.message : String(error) }, null, 2));
  process.exitCode = 1;
});
