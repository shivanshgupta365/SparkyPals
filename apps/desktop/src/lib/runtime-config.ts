export const DEFAULT_PRODUCTION_API_ORIGIN = "https://sparkypals.vercel.app";
export const APPROVED_PRODUCTION_API_ORIGINS = new Set([
  DEFAULT_PRODUCTION_API_ORIGIN,
  "https://api.sparkypals.app",
]);
export const DEFAULT_PRODUCTION_GUARDIAN_URL = "https://sparkypals.com/guardians";
export const DEFAULT_LOCAL_TESTER_API_ORIGIN = "http://localhost:3001";
export const DEFAULT_DEVELOPMENT_GUARDIAN_URL = "http://localhost:3001/guardians";
export const DEFAULT_DEVELOPMENT_REALTIME_ORIGIN = "http://localhost:3010";
export const DEFAULT_PRODUCTION_REALTIME_ORIGIN = "https://realtime.sparkypals.app";
export const APPROVED_PRODUCTION_REALTIME_ORIGINS = new Set([
  DEFAULT_PRODUCTION_REALTIME_ORIGIN,
  "https://api.sparkypals.app",
]);

interface DesktopRuntimeOptions {
  native: boolean;
  development: boolean;
  localTester?: boolean;
  configuredApiOrigin?: string;
}

interface GuardianRuntimeOptions {
  development: boolean;
  localTester?: boolean;
  configuredGuardianUrl?: string;
}

interface RealtimeRuntimeOptions {
  development: boolean;
  localTester?: boolean;
  configuredRealtimeOrigin?: string;
}

function parseHttpUrl(value: string, label: string, allowLocalHttp: boolean) {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} must be an absolute URL.`);
  }
  const localHttp =
    parsed.protocol === "http:"
    && allowLocalHttp
    && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (parsed.protocol !== "https:" && !localHttp) {
    throw new Error(`${label} must use HTTPS${allowLocalHttp ? " (localhost HTTP is allowed in development)" : ""}.`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`${label} must not contain URL credentials.`);
  }
  return parsed;
}

export function resolveDesktopApiUrl(pathname: string, options: DesktopRuntimeOptions) {
  if (!pathname.startsWith("/api/")) {
    throw new Error("Desktop API paths must begin with /api/.");
  }
  if (!options.native || options.development) return pathname;

  const localTester = options.localTester === true;
  const origin = parseHttpUrl(
    options.configuredApiOrigin?.trim()
      || (localTester ? DEFAULT_LOCAL_TESTER_API_ORIGIN : DEFAULT_PRODUCTION_API_ORIGIN),
    "VITE_WEB_API_URL",
    localTester,
  );
  if (localTester && !["localhost", "127.0.0.1"].includes(origin.hostname)) {
    throw new Error("Local tester API configuration must use a loopback host.");
  }
  if (!localTester && !APPROVED_PRODUCTION_API_ORIGINS.has(origin.origin)) {
    throw new Error(
      "VITE_WEB_API_URL must use a CSP-approved origin for SparkyPals.",
    );
  }
  if (origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("VITE_WEB_API_URL must be an origin without a path, query, or fragment.");
  }
  return new URL(pathname, `${origin.origin}/`).toString();
}

export function resolveGuardianPortalUrl(options: GuardianRuntimeOptions) {
  const configured = options.configuredGuardianUrl?.trim();
  const localAccess = options.development || options.localTester === true;
  const fallback = localAccess
    ? DEFAULT_DEVELOPMENT_GUARDIAN_URL
    : DEFAULT_PRODUCTION_GUARDIAN_URL;
  const url = parseHttpUrl(
    configured || fallback,
    "VITE_GUARDIAN_PORTAL_URL",
    localAccess,
  );
  if (options.localTester && !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("Local tester guardian configuration must use a loopback host.");
  }
  return url.toString();
}

export function resolveRealtimeOrigin(options: RealtimeRuntimeOptions) {
  const localAccess = options.development || options.localTester === true;
  const fallback = localAccess
    ? DEFAULT_DEVELOPMENT_REALTIME_ORIGIN
    : DEFAULT_PRODUCTION_REALTIME_ORIGIN;
  const origin = parseHttpUrl(
    options.configuredRealtimeOrigin?.trim() || fallback,
    "VITE_REALTIME_URL",
    localAccess,
  );
  if (options.localTester && !["localhost", "127.0.0.1"].includes(origin.hostname)) {
    throw new Error("Local tester realtime configuration must use a loopback host.");
  }
  if (!localAccess && !APPROVED_PRODUCTION_REALTIME_ORIGINS.has(origin.origin)) {
    throw new Error("VITE_REALTIME_URL must use a CSP-approved origin for SparkyPals.");
  }
  if (origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("VITE_REALTIME_URL must be an origin without a path, query, or fragment.");
  }
  return origin.origin;
}
