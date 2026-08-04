import assert from "node:assert/strict";
import test from "node:test";

import { isAuthorizedRealtimeRoom } from "./authorization";

const state = {
  directThreads: [{ id: "thread-a", userAId: "user-a", userBId: "user-b" }],
  friendGroups: [{ id: "group-a", ownerUserId: "user-a", memberUserIds: ["user-b"] }],
  clubs: [{
    id: "club-a",
    channelNames: ["plaza"],
    memberIds: ["user-a", "user-b"],
    approvalState: "approved" as const,
  }],
};

test("guessed legacy channel IDs are denied", () => {
  assert.equal(isAuthorizedRealtimeRoom(state, "user-a", "channel:legacy-public-channel"), false);
});

test("approved private club channels require membership and a declared channel", () => {
  assert.equal(isAuthorizedRealtimeRoom(state, "user-a", "channel:club-a/plaza"), true);
  assert.equal(isAuthorizedRealtimeRoom(state, "outsider", "channel:club-a/plaza"), false);
  assert.equal(isAuthorizedRealtimeRoom(state, "user-a", "channel:club-a/secret"), false);
});

test("direct and group rooms remain participant scoped", () => {
  assert.equal(isAuthorizedRealtimeRoom(state, "user-b", "thread:thread-a"), true);
  assert.equal(isAuthorizedRealtimeRoom(state, "outsider", "thread:thread-a"), false);
  assert.equal(isAuthorizedRealtimeRoom(state, "user-b", "group:group-a"), true);
  assert.equal(isAuthorizedRealtimeRoom(state, "outsider", "group:group-a"), false);
});
