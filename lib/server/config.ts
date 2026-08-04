export type AiProviderName = "gemini" | "local";

function toBoolean(value: string | undefined, fallback = false) {
  if (!value) {
    return fallback;
  }
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function toNumber(value: string | undefined, fallback: number) {
  if (!value) {
    return fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const serverConfig = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  appOrigin: process.env.APP_ORIGIN ?? "",
  appBaseUrl: process.env.APP_BASE_URL ?? "http://127.0.0.1:3000",
  appName: process.env.APP_NAME ?? "SparkyPals",
  trustProxyHeaders: toBoolean(process.env.TRUST_PROXY_HEADERS, false),
  databaseUrl: process.env.DATABASE_URL ?? "",
  redisUrl: process.env.VALKEY_URL ?? process.env.REDIS_URL ?? "",
  sessionSecret: process.env.SESSION_SECRET ?? "dev-session-secret-change-me",
  dataBackend: process.env.DATA_BACKEND ?? (process.env.DATABASE_URL ? "postgres" : "file"),
  sampleDataEnabled: toBoolean(process.env.SAMPLE_DATA_ENABLED, process.env.NODE_ENV !== "production"),
  forcePostgresInProduction: toBoolean(process.env.FORCE_POSTGRES_IN_PRODUCTION, true),
  aiProvider: (process.env.AI_PROVIDER as AiProviderName | undefined) ?? "local",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.0-flash",
  geminiApiBase: process.env.GEMINI_API_BASE ?? "https://generativelanguage.googleapis.com/v1beta",
  geminiTimeoutMs: toNumber(process.env.GEMINI_TIMEOUT_MS, 8000),
  reflectionMaxChars: toNumber(process.env.REFLECTION_MAX_CHARS, 280),
  enableRealtime: toBoolean(process.env.ENABLE_REALTIME, true),
  realtimePort: toNumber(process.env.REALTIME_PORT, 3010),
  realtimePath: process.env.REALTIME_PATH ?? "/socket.io",
  realtimeAllowedOrigins: (process.env.REALTIME_ALLOWED_ORIGINS ?? process.env.APP_ORIGIN ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean),
  realtimeMaxConnections: toNumber(process.env.REALTIME_MAX_CONNECTIONS, 750),
  realtimeMaxConnectionsPerUser: toNumber(process.env.REALTIME_MAX_CONNECTIONS_PER_USER, 3),
  supabaseUrl: process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "",
  supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "",
  livekitUrl: process.env.LIVEKIT_URL ?? "",
  livekitApiKey: process.env.LIVEKIT_API_KEY ?? "",
  livekitApiSecret: process.env.LIVEKIT_API_SECRET ?? "",
  posthogEnabled: toBoolean(process.env.NEXT_PUBLIC_POSTHOG_ENABLED, false),
  posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "",
  posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "",
  sentryDsn: process.env.SENTRY_DSN ?? "",
  sentryEnvironment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? "development",
};

export function isProduction() {
  return serverConfig.nodeEnv === "production";
}
