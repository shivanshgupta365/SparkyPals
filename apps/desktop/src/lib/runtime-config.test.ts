import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_PRODUCTION_API_ORIGIN,
  DEFAULT_PRODUCTION_GUARDIAN_URL,
  DEFAULT_PRODUCTION_REALTIME_ORIGIN,
  resolveDesktopApiUrl,
  resolveGuardianPortalUrl,
  resolveRealtimeOrigin,
} from "./runtime-config";

test("packaged native builds use the CSP-approved production API by default", () => {
  assert.equal(
    resolveDesktopApiUrl("/api/v2/leaderboards", {
      native: true,
      development: false,
    }),
    `${DEFAULT_PRODUCTION_API_ORIGIN}/api/v2/leaderboards`,
  );
});

test("realtime origins are local in development and CSP-bound in production", () => {
  assert.equal(resolveRealtimeOrigin({ development: true }), "http://localhost:3010");
  assert.equal(resolveRealtimeOrigin({ development: false }), DEFAULT_PRODUCTION_REALTIME_ORIGIN);
  assert.throws(
    () => resolveRealtimeOrigin({ development: false, configuredRealtimeOrigin: "https://realtime.example.com" }),
    /CSP-approved origin/,
  );
});

test("browser previews and native development keep relative API paths for the Vite proxy", () => {
  assert.equal(
    resolveDesktopApiUrl("/api/v2/leaderboards", {
      native: false,
      development: false,
    }),
    "/api/v2/leaderboards",
  );
  assert.equal(
    resolveDesktopApiUrl("/api/v2/leaderboards", {
      native: true,
      development: true,
      configuredApiOrigin: "http://localhost:3001",
    }),
    "/api/v2/leaderboards",
  );
});

test("packaged local tester builds use loopback services without weakening production", () => {
  assert.equal(
    resolveDesktopApiUrl("/api/v2/leaderboards", {
      native: true,
      development: false,
      localTester: true,
      configuredApiOrigin: "http://localhost:3001",
    }),
    "http://localhost:3001/api/v2/leaderboards",
  );
  assert.equal(
    resolveRealtimeOrigin({ development: false, localTester: true }),
    "http://localhost:3010",
  );
  assert.equal(
    resolveGuardianPortalUrl({ development: false, localTester: true }),
    "http://localhost:3001/guardians",
  );
  assert.throws(
    () => resolveDesktopApiUrl("/api/health", {
      native: true,
      development: false,
      localTester: true,
      configuredApiOrigin: "https://example.com",
    }),
    /loopback host/,
  );
});

test("packaged API configuration rejects insecure or relative origins", () => {
  assert.throws(
    () => resolveDesktopApiUrl("/api/v2/leaderboards", {
      native: true,
      development: false,
      configuredApiOrigin: "http://api.sparkypals.app",
    }),
    /must use HTTPS/,
  );
  assert.throws(
    () => resolveDesktopApiUrl("/api/v2/leaderboards", {
      native: true,
      development: false,
      configuredApiOrigin: "/api",
    }),
    /absolute URL/,
  );
  assert.throws(
    () => resolveDesktopApiUrl("/api/v2/leaderboards", {
      native: true,
      development: false,
      configuredApiOrigin: "https://staging.sparkypals.app",
    }),
    /CSP-approved origin/,
  );
  assert.throws(
    () => resolveDesktopApiUrl("/api/v2/leaderboards", {
      native: true,
      development: false,
      configuredApiOrigin: "https://api.sparkypals.app/base",
    }),
    /without a path/,
  );
  assert.throws(
    () => resolveDesktopApiUrl("/leaderboards", {
      native: true,
      development: false,
    }),
    /must begin with \/api\//,
  );
});

test("guardian portal defaults match development and packaged release behavior", () => {
  assert.equal(
    resolveGuardianPortalUrl({ development: true }),
    "http://localhost:3001/guardians",
  );
  assert.equal(
    resolveGuardianPortalUrl({ development: false }),
    DEFAULT_PRODUCTION_GUARDIAN_URL,
  );
  assert.throws(
    () => resolveGuardianPortalUrl({
      development: false,
      configuredGuardianUrl: "http://sparkypals.com/guardians",
    }),
    /must use HTTPS/,
  );
});
