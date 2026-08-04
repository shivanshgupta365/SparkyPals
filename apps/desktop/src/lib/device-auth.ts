import { getOnlineClient, requireOnlineSession } from "./supabase-client";
import { disconnectRealtimeGateway } from "./gateway-client";

export interface ConnectedAccount {
  id: string;
  name: string;
  handle: string;
  avatarInitials: string;
  avatarColor: string;
  role: string;
}

interface OnlineAccountInput {
  email: string;
  password: string;
}

interface RegisterOnlineAccountInput extends OnlineAccountInput {
  displayName: string;
  handle: string;
}

interface ProfileRow {
  id: string;
  display_name: string;
  handle: string;
  avatar_initials: string;
  avatar_color: string;
  account_role: string;
}

function mapProfile(profile: ProfileRow): ConnectedAccount {
  return {
    id: profile.id,
    name: profile.display_name,
    handle: profile.handle,
    avatarInitials: profile.avatar_initials,
    avatarColor: profile.avatar_color,
    role: profile.account_role,
  };
}

export async function registerOnlineAccount(input: RegisterOnlineAccountInput) {
  const supabase = getOnlineClient();
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      data: {
        display_name: input.displayName.trim(),
        handle: input.handle.trim().toLowerCase(),
      },
    },
  });
  if (error) throw new Error(error.message);
  return { confirmationRequired: !data.session, account: data.session ? await loadConnectedAccount() : null };
}

export async function signInOnlineAccount(input: OnlineAccountInput) {
  const supabase = getOnlineClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: input.email.trim().toLowerCase(),
    password: input.password,
  });
  if (error) throw new Error(error.message);
  const account = await loadConnectedAccount();
  if (!account) throw new Error("Your account signed in, but its profile could not be loaded.");
  return account;
}

export async function loadConnectedAccount(): Promise<ConnectedAccount | null> {
  const supabase = getOnlineClient();
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("id,display_name,handle,avatar_initials,avatar_color,account_role")
    .eq("id", sessionData.session.user.id)
    .single<ProfileRow>();
  if (error || !data) return null;
  return mapProfile(data);
}

export async function getRealtimeDeviceCredentials() {
  const session = await requireOnlineSession();
  return { token: session.access_token, deviceId: session.user.id };
}

export async function disconnectDevice() {
  disconnectRealtimeGateway();
  const { error } = await getOnlineClient().auth.signOut({ scope: "local" });
  if (error) throw new Error(error.message);
}
