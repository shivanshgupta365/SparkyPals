import type { NetworkConversationDescriptor } from "@sparkypals/contracts";

import type { OnlineRealtimeIdentity } from "./online-auth";

export interface AuthorizedOnlineConversation {
  roomBase: string;
  conversationId: string;
  title: string;
  channelName: string | null;
  memberIds: string[];
}

interface RelationshipRow {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: string;
}

interface ClubRow {
  id: string;
  name: string;
  approval_state: string;
}

const authorizationCache = new Map<string, {
  expiresAt: number;
  value: Promise<AuthorizedOnlineConversation | null>;
}>();

async function resolveUncached(
  identity: OnlineRealtimeIdentity,
  descriptor: NetworkConversationDescriptor,
): Promise<AuthorizedOnlineConversation | null> {
  if (descriptor.kind === "direct") {
    const { data, error } = await identity.client
      .from("relationships")
      .select("id,requester_id,recipient_id,status")
      .eq("status", "approved")
      .or(`requester_id.eq.${identity.userId},recipient_id.eq.${identity.userId}`);
    if (error) return null;
    const relationship = (data as RelationshipRow[] | null)?.find((candidate) =>
      (candidate.requester_id === identity.userId && candidate.recipient_id === descriptor.peerId)
      || (candidate.recipient_id === identity.userId && candidate.requester_id === descriptor.peerId));
    if (!relationship) return null;
    return {
      roomBase: `network:direct:${relationship.id}`,
      conversationId: `direct:${relationship.id}`,
      title: "Direct conversation",
      channelName: null,
      memberIds: [relationship.requester_id, relationship.recipient_id],
    };
  }

  const [{ data: club, error: clubError }, { data: member, error: memberError }, { data: channel, error: channelError }, { data: members, error: membersError }] = await Promise.all([
    identity.client.from("clubs").select("id,name,approval_state").eq("id", descriptor.clubId).single<ClubRow>(),
    identity.client.from("club_members").select("user_id").eq("club_id", descriptor.clubId).eq("user_id", identity.userId).single(),
    identity.client.from("club_channels").select("name").eq("club_id", descriptor.clubId).eq("name", descriptor.channelName).single(),
    identity.client.from("club_members").select("user_id").eq("club_id", descriptor.clubId),
  ]);
  if (clubError || memberError || channelError || membersError || !club || !member || !channel || club.approval_state !== "approved") {
    return null;
  }
  const memberIds = (members ?? []).map((item) => String(item.user_id));
  if (!memberIds.includes(identity.userId) || memberIds.length > 50) return null;
  return {
    roomBase: `network:club:${club.id}:${descriptor.channelName}`,
    conversationId: `club:${club.id}:${descriptor.channelName}`,
    title: club.name,
    channelName: descriptor.channelName,
    memberIds,
  };
}

export async function resolveOnlineConversation(
  identity: OnlineRealtimeIdentity,
  descriptor: NetworkConversationDescriptor,
) {
  const descriptorKey = descriptor.kind === "direct"
    ? `direct:${descriptor.peerId}`
    : `club:${descriptor.clubId}:${descriptor.channelName}`;
  const key = `${identity.userId}:${descriptorKey}`;
  const now = Date.now();
  const cached = authorizationCache.get(key);
  if (cached && cached.expiresAt > now) return cached.value;
  const value = resolveUncached(identity, descriptor).catch(() => null);
  authorizationCache.set(key, { expiresAt: now + 10_000, value });
  if (authorizationCache.size > 10_000) {
    for (const [cacheKey, item] of authorizationCache) {
      if (item.expiresAt <= now) authorizationCache.delete(cacheKey);
    }
  }
  return value;
}
