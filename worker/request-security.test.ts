import assert from "node:assert/strict";
import test from "node:test";

import { getClientIp } from "../lib/server/request";

test("client-supplied forwarding headers are ignored unless a trusted proxy is configured", () => {
  const request = new Request("https://sparkypals.test/api/auth/login", {
    headers: {
      "x-forwarded-for": "203.0.113.7, 10.0.0.2",
      "x-real-ip": "203.0.113.8",
    },
  });
  assert.equal(getClientIp(request, false), "untrusted-proxy");
  assert.equal(getClientIp(request, true), "203.0.113.7");
});

test("trusted proxy mode still fails closed when the proxy supplies no address", () => {
  assert.equal(
    getClientIp(new Request("https://sparkypals.test/api/auth/login"), true),
    "unknown",
  );
});
