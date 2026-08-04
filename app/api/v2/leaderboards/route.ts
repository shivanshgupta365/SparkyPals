import { NextRequest, NextResponse } from "next/server";

import { leaderboardScopeSchema } from "@sparkypals/contracts";

import { requireChildUser } from "@/lib/session";
import {
  buildLeaderboard,
  readLeaderboardState,
  resolveLeaderboardSeason,
} from "@/lib/server/v2/leaderboard-service";
import { v2Error } from "@/lib/server/v2/response";

const SEASON_REFERENCE = /^(current|previous|\d{4}-\d{2}-\d{2})$/;

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;

  const parsedScope = leaderboardScopeSchema.safeParse(
    request.nextUrl.searchParams.get("scope") ?? "all",
  );
  if (!parsedScope.success) {
    return v2Error("invalid_leaderboard_scope", "Choose all, friends, or clubs.", 400);
  }
  const season = request.nextUrl.searchParams.get("season") ?? "current";
  if (!SEASON_REFERENCE.test(season)) {
    return v2Error("invalid_leaderboard_season", "Choose current, previous, or a Monday date.", 400);
  }
  const clubId = request.nextUrl.searchParams.get("clubId");
  if (parsedScope.data === "clubs" && clubId && clubId.length > 128) {
    return v2Error("invalid_club", "The selected club is invalid.", 400);
  }

  try {
    resolveLeaderboardSeason(season);
  } catch {
    return v2Error(
      "invalid_leaderboard_season",
      "Choose current, previous, or a Monday date.",
      400,
    );
  }

  try {
    const state = await readLeaderboardState();
    return NextResponse.json(
      buildLeaderboard(state, {
        viewerId: user.id,
        scope: parsedScope.data,
        season,
        clubId,
      }),
    );
  } catch {
    return v2Error(
      "leaderboard_unavailable",
      "The shared board is temporarily unavailable. Your private progress is unaffected.",
      503,
    );
  }
}
