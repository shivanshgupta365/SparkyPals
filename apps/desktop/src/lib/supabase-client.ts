import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getLocalSecret, setLocalSecret } from "./local-crypto";

const AUTH_STORAGE_PREFIX = "supabase-auth.";

let client: SupabaseClient | null = null;

function onlineConfiguration() {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | boolean | undefined> }).env;
  const url = typeof env?.VITE_SUPABASE_URL === "string" ? env.VITE_SUPABASE_URL.trim() : "";
  const publishableKey = typeof env?.VITE_SUPABASE_PUBLISHABLE_KEY === "string"
    ? env.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
    : "";
  if (!url || !publishableKey) {
    throw new Error("SparkyPals online services are not configured in this build.");
  }
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".supabase.co")) {
    throw new Error("The SparkyPals online service URL is invalid.");
  }
  if (!publishableKey.startsWith("sb_publishable_")) {
    throw new Error("This build must use a Supabase publishable key.");
  }
  return { publishableKey, url: parsed.origin };
}

export function getOnlineClient() {
  if (client) return client;
  const { url, publishableKey } = onlineConfiguration();
  client = createClient(url, publishableKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: false,
      persistSession: true,
      storage: {
        async getItem(key) {
          return getLocalSecret(`${AUTH_STORAGE_PREFIX}${key}`);
        },
        async setItem(key, value) {
          await setLocalSecret(`${AUTH_STORAGE_PREFIX}${key}`, value);
        },
        async removeItem(key) {
          await setLocalSecret(`${AUTH_STORAGE_PREFIX}${key}`, "");
        },
      },
    },
    realtime: {
      params: { eventsPerSecond: 20 },
    },
  });
  return client;
}

export async function requireOnlineUser() {
  const supabase = getOnlineClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("ONLINE_SIGN_IN_REQUIRED");
  return data.user;
}

export async function requireOnlineSession() {
  const supabase = getOnlineClient();
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error("ONLINE_SIGN_IN_REQUIRED");
  return data.session;
}
