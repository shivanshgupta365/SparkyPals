import assert from "node:assert/strict";
import test from "node:test";

import { networkPeerEventSchema, networkPeerLeftEventSchema } from "@sparkypals/contracts";

import { resolveNetworkConversation } from "./networking";

const state = {
  relationships: [{ id: "relationship-a", requesterId: "user-a", recipientId: "user-b", status: "approved" as const }],
  clubs: [{ id: "club-a", name: "Makers", channelNames: ["plaza"], memberIds: ["user-a", "user-b"], approvalState: "approved" as const }],
};

test("network conversations require approved relationships and exact participants", () => {
  assert.equal(resolveNetworkConversation(state, "user-a", { kind: "direct", peerId: "user-b" })?.conversationId, "direct:relationship-a");
  assert.equal(resolveNetworkConversation(state, "user-c", { kind: "direct", peerId: "user-b" }), null);
});

test("club network rooms require approved membership and a declared channel", () => {
  assert.equal(resolveNetworkConversation(state, "user-b", { kind: "club", clubId: "club-a", channelName: "plaza" })?.title, "Makers");
  assert.equal(resolveNetworkConversation(state, "user-b", { kind: "club", clubId: "club-a", channelName: "secret" }), null);
  assert.equal(resolveNetworkConversation(state, "user-c", { kind: "club", clubId: "club-a", channelName: "plaza" }), null);
});

test("room membership events carry a session identity so stale leaves cannot remove a rejoin", () => {
  const roomSessionId = "c1fbda09-9e14-4f69-91fa-d86d34ed3190";
  const peer = {
    socketId: "socket-a",
    roomSessionId,
    userId: "user-a",
    name: "Nova",
    handle: "nova",
    avatarInitials: "NO",
    avatarColor: "#5865f2",
  };
  assert.equal(networkPeerEventSchema.safeParse({
    conversationId: "direct:relationship-a",
    purpose: "call",
    peer,
  }).success, true);
  assert.equal(networkPeerLeftEventSchema.safeParse({
    conversationId: "direct:relationship-a",
    purpose: "call",
    socketId: peer.socketId,
    userId: peer.userId,
  }).success, false);
  assert.equal(networkPeerLeftEventSchema.safeParse({
    conversationId: "direct:relationship-a",
    purpose: "call",
    socketId: peer.socketId,
    roomSessionId,
    userId: peer.userId,
  }).success, true);
});
