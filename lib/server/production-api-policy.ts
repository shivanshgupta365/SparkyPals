export interface ProductionApiBlock {
  code:
    | "consent_flow_required"
    | "encrypted_social_required"
    | "sync_signature_verifier_required";
  message: string;
  status: 410 | 503;
}

const REGISTRATION_PATHS = new Set([
  "/api/auth/bootstrap",
  "/api/auth/register",
  "/api/v1/auth/register",
  "/api/v2/auth/register",
]);

const PLAINTEXT_SOCIAL_PATHS = [
  /^\/api\/(?:v1\/)?messages(?:\/|$)/,
  /^\/api\/(?:v1\/)?friends(?:\/|$)/,
  /^\/api\/servers(?:\/|$)/,
  /^\/api\/leaderboards(?:\/|$)/,
  /^\/api\/(?:voice|video)\/rooms(?:\/|$)/,
  /^\/api\/(?:v1\/)?rtc\/token(?:\/|$)/,
  /^\/api\/(?:v1\/)?journal\/(?:entries|reflect)(?:\/|$)/,
  /^\/api\/safety\/reports(?:\/|$)/,
];

export function productionApiBlock(pathname: string): ProductionApiBlock | null {
  if (REGISTRATION_PATHS.has(pathname)) {
    return {
      code: "consent_flow_required",
      message: "Public registration is unavailable until guardian consent and regional age policy are configured.",
      status: 503,
    };
  }
  if (PLAINTEXT_SOCIAL_PATHS.some((pattern) => pattern.test(pathname))) {
    return {
      code: "encrypted_social_required",
      message: "Legacy plaintext social APIs are disabled in production. Use encrypted /api/v2 sync and relay contracts.",
      status: 410,
    };
  }
  if (pathname === "/api/v2/sync/push") {
    return {
      code: "sync_signature_verifier_required",
      message: "Encrypted sync writes are unavailable until device signatures are verified by the audited native key provider.",
      status: 503,
    };
  }
  return null;
}
