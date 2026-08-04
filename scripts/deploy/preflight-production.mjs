import { existsSync } from "node:fs";
import { resolve } from "node:path";

const envFile = resolve(process.argv[2] ?? ".env.production");
if (existsSync(envFile) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envFile);
}

const errors = [];
const value = (name) => (process.env[name] ?? "").trim();
const oneOf = (...names) => names.map(value).find(Boolean) ?? "";

function required(name, fallbackNames = []) {
  const resolved = oneOf(name, ...fallbackNames);
  if (!resolved) errors.push(`${name} is required.`);
  return resolved;
}

function secret(name, minimum = 32) {
  const resolved = required(name);
  const weak = /replace|example|changeme|password|secret|devkey|minioadmin|sparkypals/i.test(resolved);
  if (resolved && (resolved.length < minimum || weak)) {
    errors.push(`${name} must be a random production value of at least ${minimum} characters.`);
  }
  return resolved;
}

function secureUrl(name, fallbackNames = [], protocols = ["https:"]) {
  const resolved = required(name, fallbackNames);
  if (!resolved) return "";
  try {
    const url = new URL(resolved);
    if (!protocols.includes(url.protocol)) {
      errors.push(`${name} must use ${protocols.join(" or ")}.`);
    }
    if (["localhost", "127.0.0.1"].includes(url.hostname)) {
      errors.push(`${name} cannot use a loopback host in production.`);
    }
  } catch {
    errors.push(`${name} must be an absolute URL.`);
  }
  return resolved;
}

secureUrl("APP_ORIGIN");
secureUrl("VITE_WEB_API_URL");
secureUrl("VITE_REALTIME_URL", [], ["https:", "wss:"]);
secureUrl("LIVEKIT_URL", [], ["wss:", "https:"]);
secureUrl("SUPABASE_URL", ["VITE_SUPABASE_URL"]);
required("SUPABASE_PUBLISHABLE_KEY", ["VITE_SUPABASE_PUBLISHABLE_KEY"]);
required("DATABASE_URL");
required("VALKEY_URL");
required("APP_DOMAIN");
required("REALTIME_DOMAIN");
required("RTC_DOMAIN");
required("TURN_DOMAIN");
required("SPARKYPALS_IMAGE");
required("SPARKYPALS_REALTIME_IMAGE");
required("LIVEKIT_API_KEY");
secret("LIVEKIT_API_SECRET");
secret("SESSION_SECRET");
secret("POSTGRES_PASSWORD", 20);
secret("MINIO_ROOT_PASSWORD", 20);

if (value("DATA_BACKEND") !== "postgres") {
  errors.push("DATA_BACKEND must be postgres in production.");
}
if (value("ENABLE_REALTIME") !== "true") {
  errors.push("ENABLE_REALTIME must be true in production.");
}

const maxConnections = Number(required("REALTIME_MAX_CONNECTIONS"));
if (!Number.isInteger(maxConnections) || maxConnections < 750) {
  errors.push("REALTIME_MAX_CONNECTIONS must be an integer of at least 750.");
}
const perUser = Number(required("REALTIME_MAX_CONNECTIONS_PER_USER"));
if (!Number.isInteger(perUser) || perUser < 1 || perUser > 5) {
  errors.push("REALTIME_MAX_CONNECTIONS_PER_USER must be between 1 and 5.");
}

const origins = required("REALTIME_ALLOWED_ORIGINS").split(",").map((origin) => origin.trim()).filter(Boolean);
for (const origin of origins) {
  if (!origin.startsWith("https://") && origin !== "tauri://localhost" && origin !== "http://tauri.localhost") {
    errors.push(`REALTIME_ALLOWED_ORIGINS contains an insecure or unsupported origin: ${origin}`);
  }
}

const result = {
  passed: errors.length === 0,
  envFile,
  capacity: {
    targetConcurrentPeople: 500,
    gatewayConnectionsPerNode: Number.isFinite(maxConnections) ? maxConnections : null,
    connectionsPerUser: Number.isFinite(perUser) ? perUser : null,
  },
  errors,
};
console.log(JSON.stringify(result, null, 2));
if (errors.length) process.exitCode = 1;
