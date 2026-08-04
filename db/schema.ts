import { pgTable, text, timestamp, boolean, integer, jsonb, primaryKey, uniqueIndex, index } from "drizzle-orm/pg-core";

export const appState = pgTable("app_state", {
  key: text("key").primaryKey(),
  payload: jsonb("payload").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  handle: text("handle").notNull(),
  name: text("name").notNull(),
  ageBand: text("age_band").notNull(),
  role: text("role").notNull().default("child"),
  avatarInitials: text("avatar_initials").notNull(),
  avatarColor: text("avatar_color").notNull(),
  presence: text("presence").notNull(),
  currentStatus: text("current_status").notNull(),
  streakDays: integer("streak_days").notNull(),
  kindnessScore: integer("kindness_score").notNull(),
  funnyScore: integer("funny_score").notNull(),
  activityScore: integer("activity_score").notNull(),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
});

export const friends = pgTable(
  "friends",
  {
    userId: text("user_id").notNull(),
    friendUserId: text("friend_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.userId, table.friendUserId] }),
  }),
);

export const friendRequests = pgTable("friend_requests", {
  id: text("id").primaryKey(),
  fromUserId: text("from_user_id").notNull(),
  toUserId: text("to_user_id").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
});

export const groups = pgTable("groups", {
  id: text("id").primaryKey(),
  ownerUserId: text("owner_user_id").notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

export const groupMembers = pgTable(
  "group_members",
  {
    groupId: text("group_id").notNull(),
    userId: text("user_id").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.groupId, table.userId] }),
  }),
);

export const threads = pgTable("threads", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(), // direct | group | server
  key: text("key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const messages = pgTable("messages", {
  id: text("id").primaryKey(),
  threadId: text("thread_id").notNull(),
  senderUserId: text("sender_user_id").notNull(),
  body: text("body").notNull(),
  replyToMessageId: text("reply_to_message_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const messageReactions = pgTable(
  "message_reactions",
  {
    messageId: text("message_id").notNull(),
    emoji: text("emoji").notNull(),
    userId: text("user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.messageId, table.emoji, table.userId] }),
  }),
);

export const safetyBlocks = pgTable("safety_blocks", {
  id: text("id").primaryKey(),
  sourceUserId: text("source_user_id").notNull(),
  targetUserId: text("target_user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const safetyMutes = pgTable("safety_mutes", {
  id: text("id").primaryKey(),
  sourceUserId: text("source_user_id").notNull(),
  targetUserId: text("target_user_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const safetyReports = pgTable("safety_reports", {
  id: text("id").primaryKey(),
  reporterId: text("reporter_id").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  reason: text("reason").notNull(),
  details: text("details").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const journalEntries = pgTable("journal_entries", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  mood: text("mood").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

export const journalReflections = pgTable("journal_reflections", {
  id: text("id").primaryKey(),
  entryId: text("entry_id").notNull(),
  userId: text("user_id").notNull(),
  tone: text("tone").notNull(),
  summary: text("summary").notNull(),
  prompt: text("prompt").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  model: text("model"),
  provider: text("provider"),
  latencyMs: integer("latency_ms"),
  tokenUsage: integer("token_usage"),
  isFallback: boolean("is_fallback").notNull().default(false),
});

export const jobs = pgTable("jobs", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  type: text("type").notNull(),
  status: text("status").notNull(),
  payload: jsonb("payload").notNull(),
  result: jsonb("result"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

export const emailVerificationTokens = pgTable("email_verification_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
});

export const guardianships = pgTable(
  "guardianships",
  {
    id: text("id").primaryKey(),
    guardianUserId: text("guardian_user_id").notNull(),
    childUserId: text("child_user_id").notNull(),
    status: text("status").notNull(),
    relationshipLabel: text("relationship_label").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => ({
    guardianChildUnique: uniqueIndex("guardianships_guardian_child_uidx").on(table.guardianUserId, table.childUserId),
  }),
);

export const consentGrants = pgTable("consent_grants", {
  id: text("id").primaryKey(),
  guardianUserId: text("guardian_user_id").notNull(),
  childUserId: text("child_user_id").notNull(),
  purpose: text("purpose").notNull(),
  policyVersion: text("policy_version").notNull(),
  assuranceReference: text("assurance_reference").notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull(),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
});

export const deviceIdentities = pgTable(
  "device_identities",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    label: text("label").notNull(),
    platform: text("platform").notNull(),
    publicKeyPackage: text("public_key_package").notNull(),
    approvalState: text("approval_state").notNull(),
    lastSyncCursor: text("last_sync_cursor"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => ({
    userApprovalIdx: index("device_identities_user_approval_idx").on(table.userId, table.approvalState),
  }),
);

export const deviceActivations = pgTable(
  "device_activations",
  {
    id: text("id").primaryKey(),
    userCode: text("user_code").notNull(),
    pollSecretHash: text("poll_secret_hash").notNull(),
    platform: text("platform").notNull(),
    label: text("label").notNull(),
    publicKeyPackage: text("public_key_package").notNull(),
    status: text("status").notNull(),
    childUserId: text("child_user_id"),
    approvedByUserId: text("approved_by_user_id"),
    deviceId: text("device_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
  },
  (table) => ({
    userCodeUnique: uniqueIndex("device_activations_user_code_uidx").on(table.userCode),
    expiryIdx: index("device_activations_expiry_idx").on(table.expiresAt),
  }),
);

export const deviceAccessGrants = pgTable(
  "device_access_grants",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    deviceId: text("device_id").notNull(),
    accessTokenHash: text("access_token_hash").notNull(),
    refreshTokenHash: text("refresh_token_hash").notNull(),
    accessExpiresAt: timestamp("access_expires_at", { withTimezone: true }).notNull(),
    refreshExpiresAt: timestamp("refresh_expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => ({
    accessTokenUnique: uniqueIndex("device_access_grants_access_token_uidx").on(table.accessTokenHash),
    refreshTokenUnique: uniqueIndex("device_access_grants_refresh_token_uidx").on(table.refreshTokenHash),
    deviceActiveIdx: index("device_access_grants_device_active_idx").on(table.deviceId, table.revokedAt),
  }),
);

export const profileInviteCodes = pgTable(
  "profile_invite_codes",
  {
    code: text("code").primaryKey(),
    userId: text("user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => ({
    userExpiryIdx: index("profile_invite_codes_user_expiry_idx").on(table.userId, table.expiresAt),
  }),
);

export const trustedRelationships = pgTable(
  "trusted_relationships",
  {
    id: text("id").primaryKey(),
    userAId: text("user_a_id").notNull(),
    userBId: text("user_b_id").notNull(),
    status: text("status").notNull(),
    guardianApprovedAt: timestamp("guardian_approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => ({
    usersUnique: uniqueIndex("trusted_relationships_users_uidx").on(table.userAId, table.userBId),
  }),
);

export const clubs = pgTable("clubs", {
  id: text("id").primaryKey(),
  ownerUserId: text("owner_user_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  privacy: text("privacy").notNull().default("private"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
});

export const clubChannels = pgTable("club_channels", {
  id: text("id").primaryKey(),
  clubId: text("club_id").notNull(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  topic: text("topic").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
});

export const clubMemberships = pgTable(
  "club_memberships",
  {
    clubId: text("club_id").notNull(),
    userId: text("user_id").notNull(),
    role: text("role").notNull(),
    approvalState: text("approval_state").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull(),
    removedAt: timestamp("removed_at", { withTimezone: true }),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.clubId, table.userId] }),
  }),
);

export const encryptedEnvelopes = pgTable(
  "encrypted_envelopes",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id").notNull(),
    epoch: integer("epoch").notNull(),
    senderDeviceId: text("sender_device_id").notNull(),
    ciphertext: text("ciphertext").notNull(),
    attachmentIds: jsonb("attachment_ids").notNull().default([]),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => ({
    conversationCreatedIdx: index("encrypted_envelopes_conversation_created_idx").on(table.conversationId, table.createdAt),
  }),
);

export const deliveryReceipts = pgTable(
  "delivery_receipts",
  {
    envelopeId: text("envelope_id").notNull(),
    deviceId: text("device_id").notNull(),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }).notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.envelopeId, table.deviceId] }),
  }),
);

export const relayObjects = pgTable("relay_objects", {
  id: text("id").primaryKey(),
  contentHash: text("content_hash").notNull(),
  encryptedSize: integer("encrypted_size").notNull(),
  mimeClass: text("mime_class").notNull(),
  intendedDeviceIds: jsonb("intended_device_ids").notNull(),
  acknowledgedDeviceIds: jsonb("acknowledged_device_ids").notNull().default([]),
  deletionDeadline: timestamp("deletion_deadline", { withTimezone: true }).notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const moderationCases = pgTable("moderation_cases", {
  id: text("id").primaryKey(),
  reporterUserId: text("reporter_user_id").notNull(),
  targetUserId: text("target_user_id"),
  category: text("category").notNull(),
  moderationCiphertext: text("moderation_ciphertext").notNull(),
  status: text("status").notNull(),
  assignedModeratorId: text("assigned_moderator_id"),
  childConfirmedAt: timestamp("child_confirmed_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  retentionDeadline: timestamp("retention_deadline", { withTimezone: true }).notNull(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorUserId: text("actor_user_id").notNull(),
    actorRole: text("actor_role").notNull(),
    action: text("action").notNull(),
    scopeType: text("scope_type").notNull(),
    scopeId: text("scope_id").notNull(),
    reason: text("reason").notNull(),
    reversible: boolean("reversible").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => ({
    scopeCreatedIdx: index("audit_logs_scope_created_idx").on(table.scopeType, table.scopeId, table.createdAt),
  }),
);

export const entitlements = pgTable("entitlements", {
  familyId: text("family_id").primaryKey(),
  plan: text("plan").notNull(),
  capabilities: jsonb("capabilities").notNull(),
  childDeviceLimit: integer("child_device_limit").notNull(),
  roomParticipantLimit: integer("room_participant_limit").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  purchaseOwnerId: text("purchase_owner_id"),
});

export const leaderboardSeasons = pgTable("leaderboard_seasons", {
  id: text("id").primaryKey(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  finalizedAt: timestamp("finalized_at", { withTimezone: true }),
});

export const leaderboardProfiles = pgTable("leaderboard_profiles", {
  userId: text("user_id").primaryKey(),
  approvedAlias: text("approved_alias").notNull(),
  avatarInitials: text("avatar_initials").notNull(),
  avatarColor: text("avatar_color").notNull(),
  optedIn: boolean("opted_in").notNull().default(false),
  guardianApproval: text("guardian_approval").notNull().default("pending"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

export const leaderboardEvents = pgTable(
  "leaderboard_events",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    seasonId: text("season_id")
      .notNull()
      .references(() => leaderboardSeasons.id),
    source: text("source").notNull(),
    points: integer("points").notNull(),
    clubId: text("club_id"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull(),
  },
  (table) => ({
    seasonUserIdx: index("leaderboard_events_season_user_idx").on(
      table.seasonId,
      table.userId,
      table.issuedAt,
    ),
  }),
);

export const leaderboardSeasonResults = pgTable(
  "leaderboard_season_results",
  {
    seasonId: text("season_id")
      .notNull()
      .references(() => leaderboardSeasons.id),
    userId: text("user_id").notNull(),
    rank: integer("rank").notNull(),
    score: integer("score").notNull(),
    level: text("level").notNull(),
    badges: jsonb("badges").notNull().default([]),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }).notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.seasonId, table.userId] }),
    seasonRankIdx: index("leaderboard_results_season_rank_idx").on(
      table.seasonId,
      table.rank,
    ),
  }),
);
