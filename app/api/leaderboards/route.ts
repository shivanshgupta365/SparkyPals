import { NextRequest, NextResponse } from "next/server";

import { requireUser } from "@/lib/session";
import { buildLeaderboard, readLeaderboardState } from "@/lib/server/v2/leaderboard-service";
import type { LeaderboardMetric } from "@/types/dashboard";

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireUser(request);
  if (unauthorized || !user) {
    return unauthorized;
  }

  const metric = (request.nextUrl.searchParams.get("metric") ?? "overall") as LeaderboardMetric;
  const state = await readLeaderboardState();
  const leaderboard = buildLeaderboard(state, {
    viewerId: user.id,
    scope: "all",
    season: "current",
  });
  const entries = leaderboard.entries.map((entry) => ({
    userId: `${leaderboard.season.id}:${entry.rank}`,
    name: entry.alias,
    handle: entry.alias.toLowerCase().replace(/[^a-z0-9_]/g, "_"),
    avatarInitials: entry.avatarInitials,
    avatarColor: entry.avatarColor,
    overall: entry.score,
    kindness: entry.score,
    funny: entry.score,
    activity: entry.score,
    badge: entry.badges[0] ?? `${entry.level} Player`,
    rank: entry.rank,
    score: entry.score,
    level: entry.level,
    badges: entry.badges,
  }));
  return NextResponse.json({
    metric,
    entries,
    season: leaderboard.season,
    currentUserEntry: leaderboard.currentUserEntry,
    clubs: leaderboard.clubs,
  });
}
