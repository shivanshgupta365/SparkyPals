import { createHash } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { NetworkPeer } from "@sparkypals/contracts";

import { serverConfig } from "@/lib/server/config";

interface ProfileRow {
  id: string;
  display_name: string;
  handle: string;
  avatar_initials: string;
  avatar_color: string;
  account_state: "active" | "restricted" | "suspended" | "deleted";
}

export interface OnlineRealtimeIdentity {
  userId: string;
  peer: Omit<NetworkPeer, "socketId" | "roomSessionId">;
  client: SupabaseClient;
}

const CACHE_TTL_MS = 30_000;
const identityCache = new Map<string, { expiresAt: number; value: Promise<OnlineRealtimeIdentity | null> }>();
let verifier: SupabaseClient | null = null;

function onlineConfig() {
  if (!serverConfig.supabaseUrl || !serverConfig.supabasePublishableKey) {
    throw new Error("Realtime requires SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.");
  }
  return {
    url: serverConfig.supabaseUrl,
    key: serverConfig.supabasePublishableKey,
  };
}

function clientForToken(accessToken: string) {
  const { url, key } = onlineConfig();
  return createClient(url, key, {
    accessToken: async () => accessToken,
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
    realtime: { params: { eventsPerSecond: 1 } },
  });
}

function authVerifier() {
  if (verifier) return verifier;
  const { url, key } = onlineConfig();
  verifier = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
    realtime: { params: { eventsPerSecond: 1 } },
  });
  return verifier;
}

async function verifyIdentity(accessToken: string): Promise<OnlineRealtimeIdentity | null> {
  const { data: claimData, error: claimError } = await authVerifier().auth.getClaims(accessToken);
  const userId = typeof claimData?.claims?.sub === "string" ? claimData.claims.sub : "";
  const role = claimData?.claims?.role;
  if (claimError || !userId || role !== "authenticated") return null;

  const client = clientForToken(accessToken);
  const { data, error } = await client
    .from("profiles")
    .select("id,display_name,handle,avatar_initials,avatar_color,account_state")
    .eq("id", userId)
    .single<ProfileRow>();
  if (error || !data || data.account_state !== "active") return null;
  return {
    userId,
    client,
    peer: {
      userId,
      name: data.display_name,
      handle: data.handle,
      avatarInitials: data.avatar_initials,
      avatarColor: data.avatar_color,
    },
  };
}

export async function authenticateOnlineAccessToken(accessToken: string) {
  if (!accessToken || accessToken.length > 16_384) return null;
  const cacheKey = createHash("sha256").update(accessToken).digest("hex");
  const now = Date.now();
  const cached = identityCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.value;
  const value = verifyIdentity(accessToken).catch(() => null);
  identityCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, value });
  if (identityCache.size > 2_000) {
    for (const [key, item] of identityCache) {
      if (item.expiresAt <= now) identityCache.delete(key);
    }
  }
  return value;
}
