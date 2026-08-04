import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

function onlineServerConfiguration() {
  const url = (
    process.env.SUPABASE_URL
    ?? process.env.NEXT_PUBLIC_SUPABASE_URL
    ?? process.env.VITE_SUPABASE_URL
    ?? ""
  ).trim();
  const publishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY
    ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    ?? ""
  ).trim();
  if (!url || !publishableKey) return null;
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".supabase.co")) return null;
  if (!publishableKey.startsWith("sb_publishable_")) return null;
  return { url: parsed.origin, publishableKey };
}

export interface SupabaseOnlineIdentity {
  accessToken: string;
  user: User;
  client: SupabaseClient;
}

export async function authenticateSupabaseOnlineRequest(request: Request): Promise<SupabaseOnlineIdentity | null> {
  const match = /^Bearer\s+([^\s]+)$/i.exec(request.headers.get("authorization")?.trim() ?? "");
  const accessToken = match?.[1];
  const config = onlineServerConfiguration();
  if (!accessToken || !config) return null;
  const client = createClient(config.url, config.publishableKey, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data, error } = await client.auth.getUser(accessToken);
  if (error || !data.user) return null;
  return { accessToken, user: data.user, client };
}
