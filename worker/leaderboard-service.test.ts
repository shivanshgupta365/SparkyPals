import assert from "node:assert/strict";
import test from "node:test";

import {
  leaderboardAliasSchema,
  leaderboardEventSchema,
  type LeaderboardEvent,
  type LeaderboardProfile,
} from "@sparkypals/contracts";

import {
  buildLeaderboard,
  getLeaderboardLevel,
  getUtcLeaderboardSeason,
  issueLeaderboardPoints,
  leaderboardAliasConflicts,
  resolveLeaderboardSeason,
} from "../lib/server/v2/leaderboard-service";
import type { PrivateClub, TrustedRelationship } from "../lib/server/v2/local-state";

const NOW = new Date("2026-07-29T16:30:00.000Z");
const CURRENT_SEASON = "2026-07-27";

function profile(
  userId: string,
  alias: string,
  options: Partial<LeaderboardProfile> = {},
): LeaderboardProfile {
  return {
    userId,
    alias,
    avatarInitials: alias.slice(0, 2).toUpperCase(),
    avatarColor: "#6255d9",
    optedIn: true,
    guardianApproval: "approved",
    updatedAt: NOW.toISOString(),
    ...options,
  };
}

function scoreEvent(
  userId: string,
  points: number,
  source: LeaderboardEvent["source"] = "activity.completed",
): LeaderboardEvent {
  return {
    id: `event-${userId}-${source}`,
    userId,
    seasonId: CURRENT_SEASON,
    source,
    points,
    clubId: source === "club.quest.completed" ? "club-one" : null,
    idempotencyKey: `points-${userId}-${source}`,
    issuedAt: "2026-07-29T12:00:00.000Z",
  };
}

test("seasons begin Monday and end Sunday in UTC", () => {
  const sunday = getUtcLeaderboardSeason(new Date("2026-08-02T23:59:59.999Z"));
  assert.equal(sunday.id, "2026-07-27");
  assert.equal(sunday.startsAt, "2026-07-27T00:00:00.000Z");
  assert.equal(sunday.endsAt, "2026-08-02T23:59:59.999Z");

  const monday = getUtcLeaderboardSeason(new Date("2026-08-03T00:00:00.000Z"));
  assert.equal(monday.id, "2026-08-03");
  assert.equal(resolveLeaderboardSeason("previous", monday.startsAt ? new Date(monday.startsAt) : NOW).id, "2026-07-27");
  assert.throws(() => resolveLeaderboardSeason("2026-07-28", NOW), /Monday/);
});

test("server-issued points are idempotent and capped at 100 Sparks per UTC day", () => {
  const events: LeaderboardEvent[] = [];
  const first = issueLeaderboardPoints(events, {
    id: "event-first",
    userId: "user-one",
    source: "activity.completed",
    requestedPoints: 80,
    idempotencyKey: "activity-once-0001",
    issuedAt: NOW,
  });
  assert.equal(first.status, "issued");
  assert.equal(first.event.points, 80);

  const capped = issueLeaderboardPoints(events, {
    id: "event-second",
    userId: "user-one",
    source: "kindness.acknowledged",
    requestedPoints: 40,
    idempotencyKey: "kindness-once-0001",
    issuedAt: NOW,
  });
  assert.equal(capped.status, "issued");
  assert.equal(capped.event.points, 20);

  const duplicate = issueLeaderboardPoints(events, {
    id: "event-retry",
    userId: "user-one",
    source: "kindness.acknowledged",
    requestedPoints: 40,
    idempotencyKey: "kindness-once-0001",
    issuedAt: NOW,
  });
  assert.equal(duplicate.status, "duplicate");
  assert.equal(events.length, 2);

  assert.equal(
    issueLeaderboardPoints(events, {
      userId: "user-one",
      source: "club.quest.completed",
      requestedPoints: 10,
      idempotencyKey: "club-quest-once-1",
      issuedAt: NOW,
    }).status,
    "daily_cap_reached",
  );
});

test("runtime contracts reject journal and private-goal point sources", () => {
  const common = {
    id: "event-private-source",
    userId: "user-one",
    seasonId: CURRENT_SEASON,
    points: 10,
    clubId: null,
    idempotencyKey: "private-source-once",
    issuedAt: NOW.toISOString(),
  };
  assert.equal(leaderboardEventSchema.safeParse({ ...common, source: "journal.saved" }).success, false);
  assert.equal(leaderboardEventSchema.safeParse({ ...common, source: "goal.completed" }).success, false);
  assert.equal(leaderboardEventSchema.safeParse({ ...common, source: "activity.completed" }).success, true);
  assert.throws(
    () => issueLeaderboardPoints([], {
      userId: "user-one",
      source: "journal.saved" as LeaderboardEvent["source"],
      requestedPoints: 10,
      idempotencyKey: "private-source-once",
      issuedAt: NOW,
    }),
  );
  assert.throws(
    () => issueLeaderboardPoints([], {
      userId: "user-one",
      source: "activity.completed",
      requestedPoints: Number.NaN,
      idempotencyKey: "invalid-points-once",
      issuedAt: NOW,
    }),
    /finite/,
  );
});

test("all, friends, and club scopes honor opt-out, blocks, and membership", () => {
  const profiles = [
    profile("viewer", "Nova Pal"),
    profile("friend", "Aqua Bot"),
    profile("stranger", "Bright Bot"),
    profile("blocked", "Hidden Bot"),
    profile("opted-out", "Quiet Bot", { optedIn: false }),
    profile("pending", "Pending Bot", { guardianApproval: "pending" }),
  ];
  const relationships: TrustedRelationship[] = [
    {
      id: "relationship-friend",
      requesterId: "viewer",
      recipientId: "friend",
      status: "approved",
      inviteCode: "FRIEND",
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    },
    {
      id: "relationship-block",
      requesterId: "viewer",
      recipientId: "blocked",
      status: "blocked",
      inviteCode: "BLOCKED",
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    },
  ];
  const clubs: PrivateClub[] = [
    {
      id: "club-one",
      ownerId: "viewer",
      name: "Build Club",
      description: "Private club",
      channelNames: ["clubhouse"],
      memberIds: ["viewer", "stranger", "blocked"],
      approvalState: "approved",
      createdAt: NOW.toISOString(),
    },
  ];
  const state = {
    leaderboardProfiles: profiles,
    leaderboardEvents: [
      scoreEvent("viewer", 105),
      scoreEvent("friend", 280, "kindness.acknowledged"),
      scoreEvent("stranger", 520, "club.quest.completed"),
      scoreEvent("blocked", 600),
      scoreEvent("opted-out", 700),
      scoreEvent("pending", 800),
    ],
    relationships,
    clubs,
  };

  const all = buildLeaderboard(state, { viewerId: "viewer", scope: "all", season: "current", now: NOW });
  assert.deepEqual(all.entries.map((entry) => entry.alias), ["Bright Bot", "Aqua Bot", "Nova Pal"]);
  assert.equal(all.entries[0]?.level, "Nova");
  assert.equal(all.currentUserEntry?.rank, 3);
  assert.equal("userId" in (all.entries[0] ?? {}), false);

  const friends = buildLeaderboard(state, {
    viewerId: "viewer",
    scope: "friends",
    season: "current",
    now: NOW,
  });
  assert.deepEqual(friends.entries.map((entry) => entry.alias), ["Aqua Bot", "Nova Pal"]);

  const club = buildLeaderboard(state, {
    viewerId: "viewer",
    scope: "clubs",
    clubId: "club-one",
    season: "current",
    now: NOW,
  });
  assert.deepEqual(club.entries.map((entry) => entry.alias), ["Bright Bot", "Nova Pal"]);
  assert.deepEqual(club.clubs, [{ id: "club-one", name: "Build Club" }]);
});

test("an opted-out viewer receives no pinned current-user row", () => {
  const state = {
    leaderboardProfiles: [profile("viewer", "Nova Pal", { optedIn: false })],
    leaderboardEvents: [scoreEvent("viewer", 250)],
    relationships: [],
    clubs: [],
  };
  const board = buildLeaderboard(state, {
    viewerId: "viewer",
    scope: "all",
    season: "current",
    now: NOW,
  });
  assert.deepEqual(board.entries, []);
  assert.equal(board.currentUserEntry, null);
});

test("level thresholds are transparent and stable", () => {
  assert.equal(getLeaderboardLevel(0), "Seed");
  assert.equal(getLeaderboardLevel(100), "Spark");
  assert.equal(getLeaderboardLevel(250), "Comet");
  assert.equal(getLeaderboardLevel(500), "Nova");
});

test("public aliases reject service impersonation and case-insensitive duplicates", () => {
  assert.equal(leaderboardAliasSchema.safeParse("Sparky_Pals").success, false);
  assert.equal(leaderboardAliasSchema.safeParse("Moderator").success, false);
  assert.equal(leaderboardAliasSchema.safeParse("Bright Comet").success, true);
  assert.equal(
    leaderboardAliasConflicts(
      [profile("other", "Bright Comet")],
      "bright comet",
      "viewer",
    ),
    true,
  );
  assert.equal(
    leaderboardAliasConflicts(
      [profile("viewer", "Bright Comet")],
      "bright comet",
      "viewer",
    ),
    false,
  );
});
