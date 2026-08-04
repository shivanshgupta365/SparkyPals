import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";

import { io } from "socket.io-client";

const apiOrigin = process.env.SPARKYPALS_SMOKE_API ?? "http://127.0.0.1:3001";
const realtimeOrigin = process.env.SPARKYPALS_SMOKE_REALTIME ?? "http://127.0.0.1:3010";

async function json(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${response.status} ${JSON.stringify(payload)}`);
  return payload;
}

async function login(email, password) {
  const response = await fetch(`${apiOrigin}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  await json(response);
  const cookie = response.headers.getSetCookie?.()[0] ?? response.headers.get("set-cookie");
  assert.ok(cookie, "login should set a browser session cookie");
  return cookie.split(";", 1)[0];
}

function base64Url(bytes) {
  return Buffer.from(bytes).toString("base64url");
}

async function activateDevice(cookie, label) {
  const pair = await webcrypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const publicJwk = await webcrypto.subtle.exportKey("jwk", pair.publicKey);
  const pollSecret = base64Url(webcrypto.getRandomValues(new Uint8Array(32)));
  const start = await json(await fetch(`${apiOrigin}/api/v2/device-activation/start`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      platform: "macos",
      label,
      publicKeyPackage: JSON.stringify(publicJwk),
      pollSecretHash: createHash("sha256").update(pollSecret).digest("hex"),
    }),
  }));
  const inspection = await json(await fetch(`${apiOrigin}/api/v2/device-activation/confirm?code=${encodeURIComponent(start.userCode)}`, {
    headers: { cookie },
  }));
  assert.equal(inspection.activation.label, label);
  assert.equal(inspection.children.length, 1);
  await json(await fetch(`${apiOrigin}/api/v2/device-activation/confirm`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ code: start.userCode, childId: inspection.children[0].id }),
  }));
  const exchanged = await json(await fetch(`${apiOrigin}/api/v2/device-activation/exchange`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ activationId: start.activationId, pollSecret }),
  }));
  assert.equal(exchanged.tokenType, "Bearer");
  const timestamp = new Date().toISOString();
  const nonce = base64Url(webcrypto.getRandomValues(new Uint8Array(18)));
  const message = `sparkypals-device-refresh-v1\n${exchanged.device.id}\n${timestamp}\n${nonce}`;
  const signature = await webcrypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    pair.privateKey,
    Buffer.from(message),
  );
  const refreshed = await json(await fetch(`${apiOrigin}/api/v2/device-auth/refresh`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      deviceId: exchanged.device.id,
      refreshToken: exchanged.refreshToken,
      timestamp,
      nonce,
      signature: base64Url(signature),
    }),
  }));
  return { token: refreshed.accessToken, deviceId: refreshed.device.id };
}

function authorized(token, init = {}) {
  return {
    ...init,
    headers: { ...(init.headers ?? {}), authorization: `Bearer ${token}` },
  };
}

async function connectRealtime(credentials) {
  const socket = io(realtimeOrigin, {
    path: "/socket.io",
    transports: ["websocket"],
    auth: credentials,
    reconnection: false,
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("realtime connection timed out")), 5_000);
    socket.once("connect", () => { clearTimeout(timer); resolve(); });
    socket.once("connect_error", (error) => { clearTimeout(timer); reject(error); });
  });
  return socket;
}

async function emitAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    socket.timeout(5_000).emit(event, payload, (error, response) => {
      if (error) reject(error);
      else resolve(response);
    });
  });
}

const champCookie = await login("champ@gmail.com", "champ123");
const avaCookie = await login("ava@gmail.com", "ava123");
const champ = await activateDevice(champCookie, "Smoke Test Champ Mac");
const ava = await activateDevice(avaCookie, "Smoke Test Ava Mac");

const champSession = await json(await fetch(`${apiOrigin}/api/v2/auth/session`, authorized(champ.token)));
const avaSession = await json(await fetch(`${apiOrigin}/api/v2/auth/session`, authorized(ava.token)));
assert.equal(champSession.user.handle, "champ");
assert.equal(avaSession.user.handle, "ava");

const [champCircle, avaCircle] = await Promise.all([
  json(await fetch(`${apiOrigin}/api/v2/relationships`, authorized(champ.token))),
  json(await fetch(`${apiOrigin}/api/v2/relationships`, authorized(ava.token))),
]);
assert.match(champCircle.inviteCode.code, /^SP-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
assert.match(avaCircle.inviteCode.code, /^SP-[A-Z2-9]{4}-[A-Z2-9]{4}$/);

const invited = await json(await fetch(`${apiOrigin}/api/v2/relationships`, authorized(champ.token, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ inviteCode: avaCircle.inviteCode.code }),
})));
let relationship = invited.relationship;
if (relationship.status === "pending") {
  const recipientToken = relationship.recipientId === avaSession.user.id ? ava.token : champ.token;
  relationship = (await json(await fetch(`${apiOrigin}/api/v2/relationships/${relationship.id}`, authorized(recipientToken, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "approve" }),
  })))).relationship;
}
assert.equal(relationship.status, "approved");
const avaMemberId = avaSession.user.id;

const createdClub = await json(await fetch(`${apiOrigin}/api/v2/clubs`, authorized(champ.token, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    name: `Network Lab ${Date.now().toString().slice(-6)}`,
    description: "End-to-end networking smoke test",
    channels: ["plaza"],
    memberIds: [avaMemberId],
  }),
})));
assert.equal(createdClub.club.approvalState, "approved");

const avaSocket = await connectRealtime(ava);
const champSocket = await connectRealtime(champ);
const presence = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("presence event timed out")), 5_000);
  avaSocket.on("presence:update", (payload) => {
    clearTimeout(timer);
    resolve(payload);
  });
});
champSocket.emit("presence:set", "in_chat");
const presencePayload = await presence;
assert.equal(presencePayload.presence, "in_chat");

const directConversationForChamp = { kind: "direct", peerId: avaSession.user.id };
const directConversationForAva = { kind: "direct", peerId: champSession.user.id };
const champDirect = await emitAck(champSocket, "network:join", {
  conversation: directConversationForChamp,
  purpose: "call",
  sessionId: webcrypto.randomUUID(),
});
assert.equal(champDirect.ok, true);
assert.equal(champDirect.peers.length, 0);
const avaDirect = await emitAck(avaSocket, "network:join", {
  conversation: directConversationForAva,
  purpose: "call",
  sessionId: webcrypto.randomUUID(),
});
assert.equal(avaDirect.ok, true);
assert.equal(avaDirect.conversationId, champDirect.conversationId);
assert.equal(avaDirect.peers[0].userId, champSession.user.id);

const relayedSignal = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("signaling relay timed out")), 5_000);
  champSocket.once("network:signal", (payload) => { clearTimeout(timer); resolve(payload); });
});
const signalAck = await emitAck(avaSocket, "network:signal", {
  conversation: directConversationForAva,
  targetSocketId: champSocket.id,
  description: { type: "offer", sdp: "v=0\r\ns=SparkypalsSmoke\r\n" },
});
assert.equal(signalAck.ok, true);
const signalPayload = await relayedSignal;
assert.equal(signalPayload.sourceUserId, avaSession.user.id);
assert.equal(signalPayload.description.type, "offer");

const incomingCall = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("call invite timed out")), 5_000);
  avaSocket.once("network:call-invite", (payload) => { clearTimeout(timer); resolve(payload); });
});
const callAck = await emitAck(champSocket, "network:call-invite", {
  callId: webcrypto.randomUUID(),
  mode: "video",
  conversation: directConversationForChamp,
});
assert.equal(callAck.ok, true);
const callPayload = await incomingCall;
assert.equal(callPayload.caller.userId, champSession.user.id);
assert.equal(callPayload.mode, "video");

const clubConversation = { kind: "club", clubId: createdClub.club.id, channelName: "plaza" };
const [champClub, avaClub] = await Promise.all([
  emitAck(champSocket, "network:join", {
    conversation: clubConversation,
    purpose: "chat",
    sessionId: webcrypto.randomUUID(),
  }),
  emitAck(avaSocket, "network:join", {
    conversation: clubConversation,
    purpose: "chat",
    sessionId: webcrypto.randomUUID(),
  }),
]);
assert.equal(champClub.ok, true);
assert.equal(avaClub.ok, true);
assert.equal(champClub.conversationId, avaClub.conversationId);
champSocket.disconnect();
avaSocket.disconnect();

console.log(JSON.stringify({
  ok: true,
  deviceActivation: "passed",
  keyBoundRefresh: "passed",
  inviteCodeRelationship: relationship.status,
  privateClub: createdClub.club.name,
  realtimePresence: presencePayload.presence,
  directPeerRoom: champDirect.conversationId,
  signalingRelay: signalPayload.description.type,
  callInvitation: callPayload.mode,
  groupRoom: champClub.conversationId,
}, null, 2));
