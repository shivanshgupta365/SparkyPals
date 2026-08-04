import {
  leaderboardProfileSchema,
  leaderboardResponseSchema,
  type LeaderboardProfile,
  type LeaderboardResponse,
  type LeaderboardScope,
} from "@sparkypals/contracts";

import { loadNetworkClubs, loadNetworkRelationships } from "./network-social";
import { getOnlineClient, requireOnlineUser } from "./supabase-client";

interface LeaderboardRow {
  user_id: string;
  opted_in: boolean;
  guardian_approval: "not_required" | "pending" | "approved" | "denied";
  approved_alias: string;
  seasonal_sparks: number;
  avatar_initials: string;
  avatar_color: string;
  updated_at: string;
}

function levelForScore(score: number): "Seed" | "Spark" | "Comet" | "Nova" {
  if (score >= 500) return "Nova";
  if (score >= 250) return "Comet";
  if (score >= 100) return "Spark";
  return "Seed";
}

function mondayUtc(date: Date) {
  const copy = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = copy.getUTCDay();
  copy.setUTCDate(copy.getUTCDate() - (day === 0 ? 6 : day - 1));
  return copy;
}

function seasonWindow(kind: "current" | "previous") {
  const starts = mondayUtc(new Date());
  if (kind === "previous") starts.setUTCDate(starts.getUTCDate() - 7);
  const ends = new Date(starts);
  ends.setUTCDate(ends.getUTCDate() + 7);
  ends.setUTCMilliseconds(-1);
  return {
    id: starts.toISOString().slice(0, 10),
    startsAt: starts.toISOString(),
    endsAt: ends.toISOString(),
    status: kind,
  } as const;
}

function publicProfile(row: LeaderboardRow): LeaderboardProfile {
  return leaderboardProfileSchema.parse({
    userId: row.user_id,
    alias: row.approved_alias,
    avatarInitials: row.avatar_initials,
    avatarColor: row.avatar_color,
    optedIn: row.opted_in,
    guardianApproval: row.guardian_approval,
    updatedAt: new Date(row.updated_at).toISOString(),
  });
}

export async function loadOnlineLeaderboardProfile() {
  const user = await requireOnlineUser();
  const { data, error } = await getOnlineClient()
    .from("leaderboard_profiles")
    .select("user_id,opted_in,guardian_approval,approved_alias,seasonal_sparks,avatar_initials,avatar_color,updated_at")
    .eq("user_id", user.id)
    .single<LeaderboardRow>();
  if (error || !data) throw new Error(error?.message ?? "Your leaderboard profile could not be loaded.");
  return publicProfile(data);
}

export async function updateOnlineLeaderboardProfile(alias: string, optedIn: boolean) {
  const user = await requireOnlineUser();
  const { data, error } = await getOnlineClient()
    .from("leaderboard_profiles")
    .update({ approved_alias: alias.trim(), opted_in: optedIn, updated_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .select("user_id,opted_in,guardian_approval,approved_alias,seasonal_sparks,avatar_initials,avatar_color,updated_at")
    .single<LeaderboardRow>();
  if (error || !data) throw new Error(error?.message ?? "Your leaderboard choice could not be saved.");
  return publicProfile(data);
}

export async function loadOnlineLeaderboard(
  scope: LeaderboardScope,
  season: "current" | "previous",
  clubId?: string,
): Promise<LeaderboardResponse> {
  const user = await requireOnlineUser();
  const [clubs, relationships] = await Promise.all([loadNetworkClubs(), loadNetworkRelationships()]);
  let allowedIds: Set<string> | null = null;
  if (scope === "friends") {
    allowedIds = new Set([
      user.id,
      ...relationships.relationships
        .filter((relationship) => relationship.status === "approved" && relationship.peer)
        .map((relationship) => relationship.peer!.id),
    ]);
  } else if (scope === "clubs") {
    const selected = clubs.find((club) => club.id === clubId) ?? clubs[0];
    allowedIds = new Set(selected?.memberIds ?? [user.id]);
  }
  const { data, error } = await getOnlineClient()
    .from("leaderboard_profiles")
    .select("user_id,opted_in,guardian_approval,approved_alias,seasonal_sparks,avatar_initials,avatar_color,updated_at")
    .order("seasonal_sparks", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  const eligible = (data as LeaderboardRow[])
    .filter((row) => row.opted_in && ["not_required", "approved"].includes(row.guardian_approval))
    .filter((row) => !allowedIds || allowedIds.has(row.user_id));
  const entries = eligible.slice(0, 25).map((row, index) => ({
    rank: index + 1,
    alias: row.approved_alias,
    avatarInitials: row.avatar_initials,
    avatarColor: row.avatar_color,
    score: season === "current" ? row.seasonal_sparks : 0,
    level: levelForScore(season === "current" ? row.seasonal_sparks : 0),
    badges: row.seasonal_sparks >= 500 ? ["Nova week"] : row.seasonal_sparks >= 100 ? ["Spark starter"] : [],
  }));
  const currentIndex = eligible.findIndex((row) => row.user_id === user.id);
  const current = currentIndex >= 0 ? eligible[currentIndex] : null;
  return leaderboardResponseSchema.parse({
    entries,
    season: seasonWindow(season),
    currentUserEntry: current ? {
      rank: currentIndex + 1,
      alias: current.approved_alias,
      avatarInitials: current.avatar_initials,
      avatarColor: current.avatar_color,
      score: season === "current" ? current.seasonal_sparks : 0,
      level: levelForScore(season === "current" ? current.seasonal_sparks : 0),
      badges: current.seasonal_sparks >= 500 ? ["Nova week"] : current.seasonal_sparks >= 100 ? ["Spark starter"] : [],
    } : null,
    clubs: clubs.map((club) => ({ id: club.id, name: club.name })),
  });
}
