import { NextRequest, NextResponse } from "next/server";

import { leaderboardProfileUpdateSchema } from "@sparkypals/contracts";

import { requireChildUser } from "@/lib/session";
import {
  defaultLeaderboardProfile,
  leaderboardAliasConflicts,
  readLeaderboardState,
  upsertLeaderboardProfile,
} from "@/lib/server/v2/leaderboard-service";
import { parseJsonError, v2Error } from "@/lib/server/v2/response";

function leaderboardGuardianApprovalRequired(ageBand: string) {
  if (ageBand !== "14-16") return true;
  const teenSelfRegistrationRegions = new Set(
    (process.env.TEEN_SELF_REGISTRATION_REGIONS ?? "")
      .split(",")
      .map((entry) => entry.trim().toUpperCase())
      .filter(Boolean),
  );
  // Accounts do not yet persist a declared region, so the fail-closed global
  // policy applies until the region-policy flow supplies one.
  return !teenSelfRegistrationRegions.has("WW");
}

function initialProfile(user: {
  id: string;
  handle: string;
  name: string;
  avatarInitials: string;
  avatarColor: string;
  ageBand: string;
}) {
  return defaultLeaderboardProfile({
    userId: user.id,
    alias: user.handle.length >= 3 ? user.handle : user.name,
    avatarInitials: user.avatarInitials,
    avatarColor: user.avatarColor,
    guardianApprovalRequired: leaderboardGuardianApprovalRequired(user.ageBand),
  });
}

export async function GET(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;
  try {
    const state = await readLeaderboardState();
    return NextResponse.json({
      profile:
        state.leaderboardProfiles.find((profile) => profile.userId === user.id) ??
        initialProfile(user),
    });
  } catch {
    return v2Error(
      "leaderboard_profile_unavailable",
      "Your shared-board preference is temporarily unavailable.",
      503,
    );
  }
}

export async function PUT(request: NextRequest) {
  const { user, unauthorized } = await requireChildUser(request);
  if (!user) return unauthorized;

  let input;
  try {
    input = leaderboardProfileUpdateSchema.parse(await request.json());
  } catch (error) {
    return parseJsonError(error);
  }

  try {
    const state = await readLeaderboardState();
    const existing =
      state.leaderboardProfiles.find((candidate) => candidate.userId === user.id) ??
      initialProfile(user);
    if (leaderboardAliasConflicts(state.leaderboardProfiles, input.alias, user.id)) {
      return NextResponse.json(
        {
          error: {
            code: "leaderboard_alias_unavailable",
            message: "Choose another public alias.",
          },
        },
        { status: 409 },
      );
    }
    const guardianApproval =
      existing.guardianApproval === "approved" || existing.guardianApproval === "denied"
        ? existing.guardianApproval
          : leaderboardGuardianApprovalRequired(user.ageBand)
            ? "pending" as const
            : "not_required" as const;
    const profile = await upsertLeaderboardProfile({
      ...existing,
      alias: input.alias,
      optedIn: input.optedIn,
      guardianApproval,
      updatedAt: new Date().toISOString(),
    });
    return NextResponse.json({ profile });
  } catch {
    return v2Error(
      "leaderboard_profile_unavailable",
      "Your shared-board preference could not be saved. Please retry later.",
      503,
    );
  }
}
