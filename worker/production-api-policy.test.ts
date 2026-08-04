import assert from "node:assert/strict";
import test from "node:test";

import { productionApiBlock } from "../lib/server/production-api-policy";

test("all registration aliases fail closed until guardian assurance exists", () => {
  for (const path of [
    "/api/auth/bootstrap",
    "/api/auth/register",
    "/api/v1/auth/register",
    "/api/v2/auth/register",
  ]) {
    assert.equal(productionApiBlock(path)?.code, "consent_flow_required");
  }
});

test("legacy message, direct/group thread, journal, and report plaintext routes are blocked", () => {
  const paths = [
    "/api/messages",
    "/api/messages/reactions",
    "/api/v1/messages",
    "/api/v1/messages/reactions",
    "/api/friends/threads/user-b",
    "/api/friends/threads/user-b/messages",
    "/api/friends/threads/user-b/messages/reactions",
    "/api/friends/groups/group-a/thread",
    "/api/friends/groups/group-a/messages",
    "/api/friends/groups/group-a/messages/reactions",
    "/api/journal/entries",
    "/api/journal/reflect",
    "/api/journal/reflect/job-a",
    "/api/v1/journal/reflect",
    "/api/v1/journal/reflect/job-a",
    "/api/safety/reports",
    "/api/friends",
    "/api/friends/requests",
    "/api/v1/friends/groups",
    "/api/servers",
    "/api/servers/server-a/channels",
    "/api/leaderboards",
    "/api/voice/rooms",
    "/api/video/rooms",
    "/api/rtc/token",
    "/api/v1/rtc/token",
  ];
  for (const path of paths) {
    assert.equal(productionApiBlock(path)?.code, "encrypted_social_required", path);
  }
});

test("encrypted sync writes fail closed until device signatures are verified", () => {
  assert.equal(
    productionApiBlock("/api/v2/sync/push")?.code,
    "sync_signature_verifier_required",
  );
});

test("metadata, encrypted sync reads, and hardened RTC routes remain available", () => {
  for (const path of ["/api/health", "/api/v2/sync/pull", "/api/v2/rtc/token"]) {
    assert.equal(productionApiBlock(path), null, path);
  }
});
