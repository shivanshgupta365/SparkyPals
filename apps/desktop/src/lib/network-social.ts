import {
  clubListResponseSchema,
  relationshipListResponseSchema,
  type PrivateClub,
  type TrustedRelationship,
} from "@sparkypals/contracts";

import { getOnlineClient, requireOnlineUser } from "./supabase-client";

interface ProfileRow {
  id: string;
  display_name: string;
  handle: string;
  avatar_initials: string;
  avatar_color: string;
}

interface RelationshipRow {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: "pending" | "approved" | "rejected" | "blocked";
  invite_code: string;
  created_at: string;
  updated_at: string;
}

interface ClubRow {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  approval_state: "pending" | "approved" | "archived";
  created_at: string;
}

function readableError(error: { message?: string; code?: string } | null, fallback: string) {
  const message = error?.message ?? "";
  if (message.includes("invite_not_found")) return "That private invite code is invalid or expired.";
  if (message.includes("cannot_invite_self")) return "Use a different person’s invite code.";
  if (message.includes("member_not_approved_friend")) return "Only approved friends can be added to a club.";
  if (message.includes("trusted_circle_capacity_reached")) return "This trusted circle has reached its 100-contact beta limit.";
  if (message.includes("club_member_capacity_reached")) return "This private club has reached its 50-member beta limit.";
  if (message.includes("club_owner_capacity_reached")) return "Archive an older club before creating another one.";
  if (error?.code === "42501") return "Your account is not allowed to do that.";
  return message || fallback;
}

function iso(value: string) {
  return new Date(value).toISOString();
}

export async function loadNetworkRelationships() {
  const supabase = getOnlineClient();
  const user = await requireOnlineUser();
  const [codeResult, relationshipResult] = await Promise.all([
    supabase.rpc("get_my_invite_code"),
    supabase
      .from("relationships")
      .select("id,requester_id,recipient_id,status,invite_code,created_at,updated_at")
      .order("updated_at", { ascending: false }),
  ]);
  if (codeResult.error) throw new Error(readableError(codeResult.error, "Your invite code could not be loaded."));
  if (relationshipResult.error) throw new Error(readableError(relationshipResult.error, "Your trusted circle could not be loaded."));
  const rows = (relationshipResult.data ?? []) as RelationshipRow[];
  const peerIds = [...new Set(rows.map((row) => row.requester_id === user.id ? row.recipient_id : row.requester_id))];
  const profiles = peerIds.length
    ? await supabase.from("profiles").select("id,display_name,handle,avatar_initials,avatar_color").in("id", peerIds)
    : { data: [] as ProfileRow[], error: null };
  if (profiles.error) throw new Error(readableError(profiles.error, "Friend profiles could not be loaded."));
  const profileById = new Map((profiles.data as ProfileRow[]).map((profile) => [profile.id, profile]));
  const relationships: TrustedRelationship[] = rows.map((row) => {
    const peerId = row.requester_id === user.id ? row.recipient_id : row.requester_id;
    const peer = profileById.get(peerId);
    return {
      id: row.id,
      requesterId: row.requester_id,
      recipientId: row.recipient_id,
      status: row.status,
      inviteCode: row.invite_code,
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
      peer: peer ? {
        id: peer.id,
        name: peer.display_name,
        handle: peer.handle,
        avatarInitials: peer.avatar_initials,
        avatarColor: peer.avatar_color,
        presence: "idle",
      } : undefined,
    };
  });
  const code = Array.isArray(codeResult.data) ? codeResult.data[0] : codeResult.data;
  return relationshipListResponseSchema.parse({
    relationships,
    inviteCode: {
      code: code?.code,
      expiresAt: typeof code?.expires_at === "string" ? iso(code.expires_at) : code?.expires_at,
    },
  });
}

export async function sendNetworkInvite(inviteCode: string) {
  const supabase = getOnlineClient();
  const { error } = await supabase.rpc("send_friend_invite", { p_code: inviteCode.trim().toUpperCase() });
  if (error) throw new Error(readableError(error, "The private invitation could not be sent."));
  const snapshot = await loadNetworkRelationships();
  const normalized = inviteCode.trim().toUpperCase();
  const relationship = snapshot.relationships.find((candidate) => candidate.inviteCode === normalized);
  if (!relationship) throw new Error("The invitation was sent, but the relationship could not be refreshed.");
  return relationship;
}

export async function updateNetworkRelationship(id: string, action: "approve" | "reject" | "block" | "unlink") {
  const supabase = getOnlineClient();
  const { error } = await supabase.rpc("update_relationship", { p_relationship_id: id, p_action: action });
  if (error) throw new Error(readableError(error, "That relationship could not be updated."));
  const snapshot = await loadNetworkRelationships();
  const relationship = snapshot.relationships.find((candidate) => candidate.id === id);
  if (!relationship) throw new Error("The relationship was updated but could not be refreshed.");
  return relationship;
}

export async function loadNetworkClubs() {
  const supabase = getOnlineClient();
  await requireOnlineUser();
  const [clubsResult, channelsResult, membersResult] = await Promise.all([
    supabase.from("clubs").select("id,owner_id,name,description,approval_state,created_at").order("created_at", { ascending: false }),
    supabase.from("club_channels").select("club_id,name").order("created_at", { ascending: true }),
    supabase.from("club_members").select("club_id,user_id"),
  ]);
  if (clubsResult.error) throw new Error(readableError(clubsResult.error, "Your clubs could not be loaded."));
  if (channelsResult.error || membersResult.error) throw new Error("Club membership details could not be loaded.");
  const channels = channelsResult.data as Array<{ club_id: string; name: string }>;
  const members = membersResult.data as Array<{ club_id: string; user_id: string }>;
  const clubs: PrivateClub[] = (clubsResult.data as ClubRow[]).map((club) => ({
    id: club.id,
    ownerId: club.owner_id,
    name: club.name,
    description: club.description,
    channelNames: channels.filter((channel) => channel.club_id === club.id).map((channel) => channel.name),
    memberIds: members.filter((member) => member.club_id === club.id).map((member) => member.user_id),
    approvalState: club.approval_state,
    createdAt: iso(club.created_at),
  }));
  return clubListResponseSchema.parse({ clubs }).clubs;
}

export async function createNetworkClub(input: { name: string; description: string; channels: string[]; memberIds?: string[] }): Promise<PrivateClub> {
  const supabase = getOnlineClient();
  const { data, error } = await supabase.rpc("create_private_club", {
    p_name: input.name,
    p_description: input.description,
    p_channel_names: input.channels,
    p_member_ids: input.memberIds ?? [],
  });
  if (error) throw new Error(readableError(error, "The club could not be created."));
  const clubs = await loadNetworkClubs();
  const club = clubs.find((candidate) => candidate.id === data);
  if (!club) throw new Error("The club was created but could not be refreshed.");
  return club;
}

export type { PrivateClub, TrustedRelationship };
