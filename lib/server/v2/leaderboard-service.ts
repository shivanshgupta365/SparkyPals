import { randomUUID } from "node:crypto";

import type {
  LeaderboardEvent,
  LeaderboardEventSource,
  LeaderboardLevel,
  LeaderboardProfile,
  LeaderboardResponse,
  LeaderboardScope,
  LeaderboardSeason,
  SeasonLeaderboardEntry,
} from "@sparkypals/contracts";
import { leaderboardEventSourceSchema } from "@sparkypals/contracts";

import { readDatabase } from "@/lib/app-db";
import { serverConfig } from "@/lib/server/config";
import { getPool } from "@/lib/server/db/client";
import type { PrivateClub, TrustedRelationship, V2State } from "@/lib/server/v2/local-state";
import { readV2State, updateV2State } from "@/lib/server/v2/local-state";

export const LEADERBOARD_PAGE_SIZE = 25;
export const LEADERBOARD_DAILY_SPARK_CAP = 100;

interface RankedLeaderboardRow {
  userId: string;
  entry: SeasonLeaderboardEntry;
}

export type LeaderboardState = Pick<
  V2State,
  "leaderboardProfiles" | "leaderboardEvents" | "relationships" | "clubs"
>;

export interface LeaderboardQuery {
  viewerId: string;
  scope: LeaderboardScope;
  season: "current" | "previous" | string;
  clubId?: string | null;
  now?: Date;
}

export interface LeaderboardPointIssue {
  id?: string;
  userId: string;
  source: LeaderboardEventSource;
  requestedPoints: number;
  clubId?: string | null;
  idempotencyKey: string;
  issuedAt?: Date;
}

export type LeaderboardPointIssueResult =
  | { status: "issued"; event: LeaderboardEvent }
  | { status: "duplicate"; event: LeaderboardEvent }
  | { status: "daily_cap_reached"; event: null };

function validateLeaderboardPointIssue(input: LeaderboardPointIssue) {
  leaderboardEventSourceSchema.parse(input.source);
  if (!input.userId.trim() || input.userId.length > 128) {
    throw new Error("Leaderboard point events require a valid user ID.");
  }
  if (
    !input.idempotencyKey.trim()
    || input.idempotencyKey.length < 8
    || input.idempotencyKey.length > 160
  ) {
    throw new Error("Leaderboard point events require a valid idempotency key.");
  }
  if (input.id && (input.id.length < 8 || input.id.length > 128)) {
    throw new Error("Leaderboard point event IDs must contain 8 to 128 characters.");
  }
  if (!Number.isFinite(input.requestedPoints)) {
    throw new Error("Leaderboard points must be a finite number.");
  }
  if (input.issuedAt && Number.isNaN(input.issuedAt.getTime())) {
    throw new Error("Leaderboard point timestamps must be valid.");
  }
}

function startOfUtcDay(value: Date) {
  return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
}

export function getUtcLeaderboardSeason(value = new Date()): LeaderboardSeason {
  const dayStart = startOfUtcDay(value);
  const weekday = value.getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  const startsAtMs = dayStart - daysSinceMonday * 24 * 60 * 60 * 1000;
  const endsAtMs = startsAtMs + 7 * 24 * 60 * 60 * 1000 - 1;
  const startsAt = new Date(startsAtMs);
  return {
    id: startsAt.toISOString().slice(0, 10),
    startsAt: startsAt.toISOString(),
    endsAt: new Date(endsAtMs).toISOString(),
    status: "current",
  };
}

export function resolveLeaderboardSeason(
  reference: "current" | "previous" | string,
  now = new Date(),
): LeaderboardSeason {
  const current = getUtcLeaderboardSeason(now);
  if (reference === "current") return current;
  if (reference === "previous") {
    const previousStart = new Date(Date.parse(current.startsAt) - 7 * 24 * 60 * 60 * 1000);
    return { ...getUtcLeaderboardSeason(previousStart), status: "previous" };
  }

  const parsed = new Date(`${reference}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid leaderboard season.");
  }
  const season = getUtcLeaderboardSeason(parsed);
  if (season.id !== reference) {
    throw new Error("Leaderboard season IDs must be Monday dates.");
  }
  return {
    ...season,
    status:
      season.startsAt > current.startsAt
        ? "upcoming"
        : season.startsAt < current.startsAt
          ? "previous"
          : "current",
  };
}

export function getLeaderboardLevel(score: number): LeaderboardLevel {
  if (score >= 500) return "Nova";
  if (score >= 250) return "Comet";
  if (score >= 100) return "Spark";
  return "Seed";
}

function eligible(profile: LeaderboardProfile) {
  return profile.optedIn && (
    profile.guardianApproval === "approved" ||
    profile.guardianApproval === "not_required"
  );
}

function eventDayId(issuedAt: string) {
  return issuedAt.slice(0, 10);
}

export function issueLeaderboardPoints(
  events: LeaderboardEvent[],
  input: LeaderboardPointIssue,
): LeaderboardPointIssueResult {
  validateLeaderboardPointIssue(input);
  const duplicate = events.find(
    (event) => event.idempotencyKey === input.idempotencyKey || (input.id && event.id === input.id),
  );
  if (duplicate) return { status: "duplicate", event: duplicate };

  const issuedAt = input.issuedAt ?? new Date();
  const season = getUtcLeaderboardSeason(issuedAt);
  const dayId = issuedAt.toISOString().slice(0, 10);
  const pointsToday = events
    .filter(
      (event) =>
        event.userId === input.userId &&
        event.seasonId === season.id &&
        eventDayId(event.issuedAt) === dayId,
    )
    .reduce((sum, event) => sum + event.points, 0);
  const points = Math.min(
    Math.max(0, Math.trunc(input.requestedPoints)),
    LEADERBOARD_DAILY_SPARK_CAP - pointsToday,
  );
  if (points <= 0) return { status: "daily_cap_reached", event: null };

  const event: LeaderboardEvent = {
    id: input.id ?? randomUUID(),
    userId: input.userId,
    seasonId: season.id,
    source: input.source,
    points,
    clubId: input.clubId ?? null,
    idempotencyKey: input.idempotencyKey,
    issuedAt: issuedAt.toISOString(),
  };
  events.push(event);
  return { status: "issued", event };
}

function shouldUsePostgresLeaderboards() {
  return serverConfig.dataBackend === "postgres" && Boolean(serverConfig.databaseUrl);
}

function mapPostgresEvent(row: {
  id: string;
  user_id: string;
  season_id: string;
  source: LeaderboardEventSource;
  points: number;
  club_id: string | null;
  idempotency_key: string;
  issued_at: Date | string;
}): LeaderboardEvent {
  return {
    id: row.id,
    userId: row.user_id,
    seasonId: row.season_id,
    source: row.source,
    points: row.points,
    clubId: row.club_id,
    idempotencyKey: row.idempotency_key,
    issuedAt: new Date(row.issued_at).toISOString(),
  };
}

export async function issueLeaderboardPointsPersisted(
  input: LeaderboardPointIssue,
): Promise<LeaderboardPointIssueResult> {
  validateLeaderboardPointIssue(input);
  if (!shouldUsePostgresLeaderboards()) {
    return updateV2State((state) => {
      const result = issueLeaderboardPoints(state.leaderboardEvents, input);
      if (result.status === "issued") {
        const season = resolveLeaderboardSeason(result.event.seasonId, input.issuedAt ?? new Date());
        if (!state.leaderboardSeasons.some((candidate) => candidate.id === season.id)) {
          state.leaderboardSeasons.push(season);
        }
      }
      return result;
    });
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const identityLocks = [
      `leaderboard:idempotency:${input.idempotencyKey}`,
      ...(input.id ? [`leaderboard:event:${input.id}`] : []),
    ].sort();
    for (const lock of identityLocks) {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [lock]);
    }
    const issuedAt = input.issuedAt ?? new Date();
    const season = getUtcLeaderboardSeason(issuedAt);
    await client.query(
      `INSERT INTO leaderboard_seasons (id, starts_at, ends_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO NOTHING`,
      [season.id, season.startsAt, season.endsAt],
    );
    const duplicate = await client.query<{
      id: string;
      user_id: string;
      season_id: string;
      source: LeaderboardEventSource;
      points: number;
      club_id: string | null;
      idempotency_key: string;
      issued_at: Date;
    }>(
      `SELECT id, user_id, season_id, source, points, club_id, idempotency_key, issued_at
       FROM leaderboard_events
       WHERE idempotency_key = $1 OR id = $2
       LIMIT 1`,
      [input.idempotencyKey, input.id ?? ""],
    );
    if (duplicate.rows[0]) {
      await client.query("COMMIT");
      return { status: "duplicate", event: mapPostgresEvent(duplicate.rows[0]) };
    }

    const dayId = issuedAt.toISOString().slice(0, 10);
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext($1))",
      [`leaderboard:daily-cap:${input.userId}:${dayId}`],
    );
    const daily = await client.query<{ points: string }>(
      `SELECT COALESCE(SUM(points), 0)::text AS points
       FROM leaderboard_events
       WHERE user_id = $1
         AND season_id = $2
         AND issued_at >= $3::date
         AND issued_at < ($3::date + interval '1 day')`,
      [input.userId, season.id, dayId],
    );
    const remaining = LEADERBOARD_DAILY_SPARK_CAP - Number(daily.rows[0]?.points ?? 0);
    const points = Math.min(Math.max(0, Math.trunc(input.requestedPoints)), remaining);
    if (points <= 0) {
      await client.query("COMMIT");
      return { status: "daily_cap_reached", event: null };
    }
    const event: LeaderboardEvent = {
      id: input.id ?? randomUUID(),
      userId: input.userId,
      seasonId: season.id,
      source: input.source,
      points,
      clubId: input.clubId ?? null,
      idempotencyKey: input.idempotencyKey,
      issuedAt: issuedAt.toISOString(),
    };
    await client.query(
      `INSERT INTO leaderboard_events
        (id, user_id, season_id, source, points, club_id, idempotency_key, issued_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        event.id,
        event.userId,
        event.seasonId,
        event.source,
        event.points,
        event.clubId,
        event.idempotencyKey,
        event.issuedAt,
      ],
    );
    await client.query("COMMIT");
    return { status: "issued", event };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function profileBadges(userId: string, score: number, events: LeaderboardEvent[]) {
  const userEvents = events.filter((event) => event.userId === userId);
  const badges: string[] = [];
  if (userEvents.length > 0) badges.push("Quest Starter");
  if (userEvents.some((event) => event.source === "club.quest.completed")) badges.push("Club Collaborator");
  if (userEvents.some((event) => event.source === "kindness.acknowledged")) badges.push("Kindness Spark");
  if (score >= 500) badges.push("Nova Week");
  return badges;
}

function blockedWithViewer(relationship: TrustedRelationship, viewerId: string) {
  return relationship.status === "blocked" && (
    relationship.requesterId === viewerId ||
    relationship.recipientId === viewerId
  );
}

function friendIds(relationships: TrustedRelationship[], viewerId: string) {
  return new Set(
    relationships
      .filter(
        (relationship) =>
          relationship.status === "approved" &&
          (relationship.requesterId === viewerId || relationship.recipientId === viewerId),
      )
      .map((relationship) =>
        relationship.requesterId === viewerId ? relationship.recipientId : relationship.requesterId,
      ),
  );
}

function selectableClubs(clubs: PrivateClub[], viewerId: string) {
  return clubs
    .filter(
      (club) =>
        club.approvalState === "approved" &&
        club.memberIds.includes(viewerId),
    )
    .map((club) => ({ id: club.id, name: club.name }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function buildLeaderboard(
  state: Pick<V2State, "leaderboardProfiles" | "leaderboardEvents" | "relationships" | "clubs">,
  query: LeaderboardQuery,
): LeaderboardResponse {
  const season = resolveLeaderboardSeason(query.season, query.now);
  const friends = friendIds(state.relationships, query.viewerId);
  const blockedIds = new Set(
    state.relationships
      .filter((relationship) => blockedWithViewer(relationship, query.viewerId))
      .map((relationship) =>
        relationship.requesterId === query.viewerId ? relationship.recipientId : relationship.requesterId,
      ),
  );
  const selectedClub =
    query.scope === "clubs" && query.clubId
      ? state.clubs.find(
          (club) =>
            club.id === query.clubId &&
            club.approvalState === "approved" &&
            club.memberIds.includes(query.viewerId),
        )
      : null;

  const filteredProfiles = state.leaderboardProfiles.filter((profile) => {
    if (!eligible(profile) || blockedIds.has(profile.userId)) return false;
    if (query.scope === "friends") {
      return profile.userId === query.viewerId || friends.has(profile.userId);
    }
    if (query.scope === "clubs") {
      return Boolean(selectedClub?.memberIds.includes(profile.userId));
    }
    return true;
  });

  const seasonEvents = state.leaderboardEvents.filter((event) => event.seasonId === season.id);
  const ranked: RankedLeaderboardRow[] = filteredProfiles
    .map((profile) => {
      const score = seasonEvents
        .filter((event) => event.userId === profile.userId)
        .reduce((sum, event) => sum + event.points, 0);
      return {
        userId: profile.userId,
        entry: {
          rank: 0,
          alias: profile.alias,
          avatarInitials: profile.avatarInitials,
          avatarColor: profile.avatarColor,
          score,
          level: getLeaderboardLevel(score),
          badges: profileBadges(profile.userId, score, seasonEvents),
        },
      };
    })
    .sort(
      (left, right) =>
        right.entry.score - left.entry.score ||
        left.entry.alias.localeCompare(right.entry.alias),
    )
    .map((row, index) => ({
      ...row,
      entry: { ...row.entry, rank: index + 1 },
    }));

  const currentUserEntry = ranked.find((row) => row.userId === query.viewerId)?.entry ?? null;
  return {
    entries: ranked.slice(0, LEADERBOARD_PAGE_SIZE).map((row) => row.entry),
    season,
    currentUserEntry,
    clubs: selectableClubs(state.clubs, query.viewerId),
  };
}

export function defaultLeaderboardProfile(input: {
  userId: string;
  alias: string;
  avatarInitials: string;
  avatarColor: string;
  guardianApprovalRequired: boolean;
  now?: Date;
}): LeaderboardProfile {
  return {
    userId: input.userId,
    alias: input.alias,
    avatarInitials: input.avatarInitials,
    avatarColor: input.avatarColor,
    optedIn: false,
    guardianApproval: input.guardianApprovalRequired ? "pending" : "not_required",
    updatedAt: (input.now ?? new Date()).toISOString(),
  };
}

export function leaderboardAliasConflicts(
  profiles: LeaderboardProfile[],
  alias: string,
  userId: string,
) {
  const normalized = alias.trim().toLocaleLowerCase("en-US");
  return profiles.some(
    (profile) =>
      profile.userId !== userId &&
      profile.alias.trim().toLocaleLowerCase("en-US") === normalized,
  );
}

interface SampleLeaderboardUser {
  id: string;
  handle: string;
  name: string;
  avatarInitials: string;
  avatarColor: string;
  kindnessScore: number;
  activityScore: number;
}

function safeSampleAlias(user: SampleLeaderboardUser) {
  const candidate = (user.handle || user.name)
    .replace(/[^A-Za-z0-9 _-]/g, "")
    .trim()
    .slice(0, 24);
  return candidate.length >= 3 ? candidate : `Pal ${user.id.slice(-4)}`;
}

export function buildDevelopmentLeaderboardFixtures(
  users: SampleLeaderboardUser[],
  relationships: TrustedRelationship[],
  clubs: PrivateClub[],
  now = new Date(),
) {
  const current = getUtcLeaderboardSeason(now);
  const previous = resolveLeaderboardSeason("previous", now);
  const currentElapsedDays = Math.min(
    5,
    Math.max(1, Math.floor((startOfUtcDay(now) - Date.parse(current.startsAt)) / 86_400_000) + 1),
  );
  const profiles: LeaderboardProfile[] = users.map((user) => ({
    userId: user.id,
    alias: safeSampleAlias(user),
    avatarInitials: user.avatarInitials,
    avatarColor: user.avatarColor,
    optedIn: true,
    guardianApproval: "approved",
    updatedAt: current.startsAt,
  }));
  const events: LeaderboardEvent[] = [];
  const seasons = [previous, current];

  for (const [seasonIndex, season] of seasons.entries()) {
    const dayCount = seasonIndex === 0 ? 5 : currentElapsedDays;
    for (const [userIndex, user] of users.entries()) {
      for (let dayIndex = 0; dayIndex < dayCount; dayIndex += 1) {
        const source: LeaderboardEventSource =
          dayIndex % 3 === 0
            ? "activity.completed"
            : dayIndex % 3 === 1
              ? "club.quest.completed"
              : "kindness.acknowledged";
        const memberClub = clubs.find((club) => club.memberIds.includes(user.id));
        events.push({
          id: `sample:${season.id}:${user.id}:${dayIndex}`,
          userId: user.id,
          seasonId: season.id,
          source,
          points: 35 + ((user.activityScore + user.kindnessScore + userIndex * 17 + dayIndex * 11) % 60),
          clubId: source === "club.quest.completed" ? memberClub?.id ?? null : null,
          idempotencyKey: `sample:${season.id}:${user.id}:${dayIndex}:points`,
          issuedAt: new Date(Date.parse(season.startsAt) + dayIndex * 86_400_000 + 12 * 3_600_000).toISOString(),
        });
      }
    }
  }
  return { profiles, events, relationships, clubs };
}

async function readPostgresLeaderboardState(): Promise<LeaderboardState> {
  const pool = getPool();
  const [profiles, events, relationships, clubs] = await Promise.all([
    pool.query<{
      user_id: string;
      approved_alias: string;
      avatar_initials: string;
      avatar_color: string;
      opted_in: boolean;
      guardian_approval: LeaderboardProfile["guardianApproval"];
      updated_at: Date;
    }>(
      `SELECT user_id, approved_alias, avatar_initials, avatar_color,
              opted_in, guardian_approval, updated_at
       FROM leaderboard_profiles`,
    ),
    pool.query<{
      id: string;
      user_id: string;
      season_id: string;
      source: LeaderboardEventSource;
      points: number;
      club_id: string | null;
      idempotency_key: string;
      issued_at: Date;
    }>(
      `SELECT id, user_id, season_id, source, points, club_id, idempotency_key, issued_at
       FROM leaderboard_events`,
    ),
    pool.query<{
      id: string;
      user_a_id: string;
      user_b_id: string;
      status: TrustedRelationship["status"];
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT id, user_a_id, user_b_id, status, created_at, updated_at
       FROM trusted_relationships`,
    ),
    pool.query<{
      id: string;
      owner_user_id: string;
      name: string;
      description: string;
      created_at: Date;
      member_ids: string[];
    }>(
      `SELECT c.id, c.owner_user_id, c.name, c.description, c.created_at,
              COALESCE(array_agg(cm.user_id) FILTER (
                WHERE cm.user_id IS NOT NULL AND cm.removed_at IS NULL
                  AND cm.approval_state = 'approved'
              ), ARRAY[]::text[]) AS member_ids
       FROM clubs c
       LEFT JOIN club_memberships cm ON cm.club_id = c.id
       WHERE c.archived_at IS NULL
       GROUP BY c.id, c.owner_user_id, c.name, c.description, c.created_at`,
    ),
  ]);
  return {
    leaderboardProfiles: profiles.rows.map((row) => ({
      userId: row.user_id,
      alias: row.approved_alias,
      avatarInitials: row.avatar_initials,
      avatarColor: row.avatar_color,
      optedIn: row.opted_in,
      guardianApproval: row.guardian_approval,
      updatedAt: row.updated_at.toISOString(),
    })),
    leaderboardEvents: events.rows.map(mapPostgresEvent),
    relationships: relationships.rows.map((row) => ({
      id: row.id,
      requesterId: row.user_a_id,
      recipientId: row.user_b_id,
      status: row.status,
      inviteCode: "",
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    })),
    clubs: clubs.rows.map((row) => ({
      id: row.id,
      ownerId: row.owner_user_id,
      name: row.name,
      description: row.description,
      channelNames: [],
      memberIds: row.member_ids,
      approvalState: "approved",
      createdAt: row.created_at.toISOString(),
    })),
  };
}

export async function upsertLeaderboardProfile(profile: LeaderboardProfile) {
  if (!shouldUsePostgresLeaderboards()) {
    return updateV2State((state) => {
      state.leaderboardProfiles = state.leaderboardProfiles.filter(
        (candidate) => candidate.userId !== profile.userId,
      );
      state.leaderboardProfiles.push(profile);
      return profile;
    });
  }
  await getPool().query(
    `INSERT INTO leaderboard_profiles
      (user_id, approved_alias, avatar_initials, avatar_color, opted_in, guardian_approval, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id) DO UPDATE SET
       approved_alias = EXCLUDED.approved_alias,
       avatar_initials = EXCLUDED.avatar_initials,
       avatar_color = EXCLUDED.avatar_color,
       opted_in = EXCLUDED.opted_in,
       guardian_approval = EXCLUDED.guardian_approval,
       updated_at = EXCLUDED.updated_at`,
    [
      profile.userId,
      profile.alias,
      profile.avatarInitials,
      profile.avatarColor,
      profile.optedIn,
      profile.guardianApproval,
      profile.updatedAt,
    ],
  );
  return profile;
}

export async function readLeaderboardState(now = new Date()): Promise<LeaderboardState> {
  if (shouldUsePostgresLeaderboards()) {
    return readPostgresLeaderboardState();
  }
  const state = await readV2State();
  if (!serverConfig.sampleDataEnabled) return state;

  const legacy = await readDatabase();
  const sampleRelationships: TrustedRelationship[] = legacy.friendRequests
    .filter((request) => request.status === "accepted")
    .map((request) => ({
      id: `sample:${request.id}`,
      requesterId: request.fromUserId,
      recipientId: request.toUserId,
      status: "approved",
      inviteCode: "SAMPLE",
      createdAt: request.createdAt,
      updatedAt: request.respondedAt ?? request.createdAt,
    }));
  const sampleClubs: PrivateClub[] = legacy.friendGroups.map((group) => ({
    id: group.id,
    ownerId: group.ownerUserId,
    name: group.name,
    description: "Private trusted-circle club",
    channelNames: ["clubhouse"],
    memberIds: group.memberUserIds,
    approvalState: "approved",
    createdAt: group.createdAt,
  }));
  const fixtures = buildDevelopmentLeaderboardFixtures(
    legacy.users,
    sampleRelationships,
    sampleClubs,
    now,
  );
  const persistedProfileIds = new Set(state.leaderboardProfiles.map((profile) => profile.userId));
  const persistedEventKeys = new Set(state.leaderboardEvents.map((event) => event.idempotencyKey));
  const persistedRelationshipIds = new Set(state.relationships.map((relationship) => relationship.id));
  const persistedClubIds = new Set(state.clubs.map((club) => club.id));

  return {
    ...state,
    leaderboardProfiles: [
      ...fixtures.profiles.filter((profile) => !persistedProfileIds.has(profile.userId)),
      ...state.leaderboardProfiles,
    ],
    leaderboardEvents: [
      ...fixtures.events.filter((event) => !persistedEventKeys.has(event.idempotencyKey)),
      ...state.leaderboardEvents,
    ],
    relationships: [
      ...fixtures.relationships.filter((relationship) => !persistedRelationshipIds.has(relationship.id)),
      ...state.relationships,
    ],
    clubs: [
      ...fixtures.clubs.filter((club) => !persistedClubIds.has(club.id)),
      ...state.clubs,
    ],
  };
}
