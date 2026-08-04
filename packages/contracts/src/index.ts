import { z } from "zod";

export const accountRoleSchema = z.enum(["child", "guardian", "moderator", "support", "admin"]);
export type AccountRole = z.infer<typeof accountRoleSchema>;

export const ageBandSchema = z.enum(["child_8_12", "teen_13_16", "adult"]);
export type AgeBand = z.infer<typeof ageBandSchema>;

export const devicePlatformSchema = z.enum(["macos", "windows", "web"]);
export const approvalStateSchema = z.enum(["pending", "approved", "revoked"]);

export const regionPolicySchema = z.object({
  region: z.string().min(2).max(8),
  ageBand: ageBandSchema,
  registration: z.enum(["guardian_required", "self_registration", "unavailable"]),
  guardianConsentRequired: z.boolean(),
  newFriendApprovalRequired: z.boolean(),
  newClubApprovalRequired: z.boolean(),
  ageAssurance: z.enum(["guardian_confirmation", "tokenized_vendor", "self_declaration"]),
  messageRelayDays: z.number().int().min(1).max(30).default(30),
  mediaRelayDays: z.number().int().min(1).max(7).default(7),
  features: z.array(z.string()),
});
export type RegionPolicy = z.infer<typeof regionPolicySchema>;

export const consentGrantSchema = z.object({
  id: z.string().uuid(),
  guardianId: z.string().min(1),
  childId: z.string().min(1),
  purpose: z.enum(["account", "social", "rtc", "cloud_ai", "encrypted_backup"]),
  policyVersion: z.string().min(1),
  assuranceReference: z.string().min(1),
  issuedAt: z.string().datetime(),
  withdrawnAt: z.string().datetime().nullable(),
});
export type ConsentGrant = z.infer<typeof consentGrantSchema>;

export const deviceIdentitySchema = z.object({
  id: z.string().uuid(),
  userId: z.string().min(1),
  label: z.string().min(1).max(80),
  platform: devicePlatformSchema,
  publicKeyPackage: z.string().min(32).max(64 * 1024),
  approvalState: approvalStateSchema,
  lastSyncCursor: z.string().nullable(),
  createdAt: z.string().datetime(),
  revokedAt: z.string().datetime().nullable(),
});
export type DeviceIdentity = z.infer<typeof deviceIdentitySchema>;

export const deviceActivationStartSchema = z.object({
  platform: devicePlatformSchema,
  label: z.string().trim().min(1).max(80),
  publicKeyPackage: z.string().min(32).max(64 * 1024),
  pollSecretHash: z.string().regex(/^[a-f0-9]{64}$/i),
});
export type DeviceActivationStart = z.infer<typeof deviceActivationStartSchema>;

export const deviceActivationStartResponseSchema = z.object({
  activationId: z.string().uuid(),
  userCode: z.string().regex(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/),
  verificationUri: z.string().url(),
  verificationUriComplete: z.string().url(),
  expiresAt: z.string().datetime(),
  pollingIntervalSeconds: z.number().int().min(2).max(30),
});
export type DeviceActivationStartResponse = z.infer<typeof deviceActivationStartResponseSchema>;

export const deviceActivationExchangeSchema = z.object({
  activationId: z.string().uuid(),
  pollSecret: z.string().min(32).max(256),
});

export const deviceTokenPairSchema = z.object({
  tokenType: z.literal("Bearer"),
  accessToken: z.string().min(32),
  accessTokenExpiresAt: z.string().datetime(),
  refreshToken: z.string().min(32),
  refreshTokenExpiresAt: z.string().datetime(),
  device: deviceIdentitySchema,
});
export type DeviceTokenPair = z.infer<typeof deviceTokenPairSchema>;

export const deviceRefreshRequestSchema = z.object({
  deviceId: z.string().uuid(),
  refreshToken: z.string().min(32).max(512),
  timestamp: z.string().datetime(),
  nonce: z.string().min(16).max(160),
  signature: z.string().min(32).max(1024),
});
export type DeviceRefreshRequest = z.infer<typeof deviceRefreshRequestSchema>;

export const trustedRelationshipSchema = z.object({
  id: z.string().uuid(),
  requesterId: z.string().min(1),
  recipientId: z.string().min(1),
  status: z.enum(["pending", "approved", "rejected", "blocked"]),
  inviteCode: z.string().min(4).max(32),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  peer: z.object({
    id: z.string().min(1),
    name: z.string().min(1).max(80),
    handle: z.string().min(1).max(32),
    avatarInitials: z.string().min(1).max(4),
    avatarColor: z.string().min(1).max(256),
    presence: z.enum(["online", "idle", "in_chat", "in_audio", "in_video"]),
  }).optional(),
});
export type TrustedRelationship = z.infer<typeof trustedRelationshipSchema>;

export const privateClubSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string().min(1),
  name: z.string().min(2).max(60),
  description: z.string().max(280),
  channelNames: z.array(z.string().min(1).max(40)).min(1).max(12),
  memberIds: z.array(z.string().min(1)).min(1).max(50),
  approvalState: z.enum(["pending", "approved", "archived"]),
  createdAt: z.string().datetime(),
});
export type PrivateClub = z.infer<typeof privateClubSchema>;

export const relationshipListResponseSchema = z.object({
  relationships: z.array(trustedRelationshipSchema),
  inviteCode: z.object({
    code: z.string().regex(/^SP-[A-Z2-9]{4}-[A-Z2-9]{4}$/),
    expiresAt: z.string().datetime(),
  }),
});

export const clubListResponseSchema = z.object({ clubs: z.array(privateClubSchema) });

export const NETWORK_CAPACITY = {
  betaAccounts: 500,
  gatewayConnections: 750,
  connectionsPerProfile: 3,
  trustedContactsPerProfile: 100,
  clubMembers: 50,
  clubChannels: 12,
  audioParticipants: 25,
  videoParticipants: 12,
  peerFallbackParticipants: 4,
  chatMessagesPerTenSeconds: 20,
} as const;

export const networkConversationDescriptorSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("direct"),
    peerId: z.string().min(1).max(128),
  }),
  z.object({
    kind: z.literal("club"),
    clubId: z.string().min(1).max(128),
    channelName: z.string().trim().min(1).max(40),
  }),
]);
export type NetworkConversationDescriptor = z.infer<typeof networkConversationDescriptorSchema>;

export const networkRoomPurposeSchema = z.enum(["chat", "call"]);
export type NetworkRoomPurpose = z.infer<typeof networkRoomPurposeSchema>;

export const networkJoinRequestSchema = z.object({
  conversation: networkConversationDescriptorSchema,
  purpose: networkRoomPurposeSchema,
  sessionId: z.string().uuid(),
});
export type NetworkJoinRequest = z.infer<typeof networkJoinRequestSchema>;

export const networkPeerSchema = z.object({
  socketId: z.string().min(1).max(128),
  roomSessionId: z.string().uuid(),
  userId: z.string().min(1).max(128),
  name: z.string().min(1).max(80),
  handle: z.string().min(1).max(32),
  avatarInitials: z.string().min(1).max(4),
  avatarColor: z.string().min(1).max(256),
});
export type NetworkPeer = z.infer<typeof networkPeerSchema>;

export const networkJoinResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    conversationId: z.string().min(1).max(256),
    title: z.string().min(1).max(80),
    channelName: z.string().max(40).nullable(),
    peers: z.array(networkPeerSchema).max(
      NETWORK_CAPACITY.clubMembers * NETWORK_CAPACITY.connectionsPerProfile,
    ),
  }),
  z.object({
    ok: z.literal(false),
    error: z.enum(["invalid_request", "forbidden", "not_found"]),
  }),
]);
export type NetworkJoinResult = z.infer<typeof networkJoinResultSchema>;

export const networkPeerEventSchema = z.object({
  conversationId: z.string().min(1).max(256),
  purpose: networkRoomPurposeSchema,
  peer: networkPeerSchema,
});
export type NetworkPeerEvent = z.infer<typeof networkPeerEventSchema>;

export const networkPeerLeftEventSchema = z.object({
  conversationId: z.string().min(1).max(256),
  purpose: networkRoomPurposeSchema,
  socketId: z.string().min(1).max(128),
  roomSessionId: z.string().uuid(),
  userId: z.string().min(1).max(128),
});
export type NetworkPeerLeftEvent = z.infer<typeof networkPeerLeftEventSchema>;

export const networkSessionDescriptionSchema = z.object({
  type: z.enum(["offer", "answer"]),
  sdp: z.string().min(1).max(256 * 1024),
});

export const networkIceCandidateSchema = z.object({
  candidate: z.string().max(16 * 1024),
  sdpMid: z.string().max(256).nullable(),
  sdpMLineIndex: z.number().int().min(0).max(65_535).nullable(),
  usernameFragment: z.string().max(256).nullable().optional(),
});

export const networkSignalSchema = z.object({
  conversation: networkConversationDescriptorSchema,
  targetSocketId: z.string().min(1).max(128),
  description: networkSessionDescriptionSchema.optional(),
  candidate: networkIceCandidateSchema.optional(),
}).refine((value) => Number(Boolean(value.description)) + Number(Boolean(value.candidate)) === 1, {
  message: "A signal must contain exactly one description or ICE candidate.",
});

export const networkChatMessageSchema = z.object({
  version: z.literal(1),
  id: z.string().uuid(),
  conversationId: z.string().min(1).max(256),
  senderId: z.string().min(1).max(128),
  senderName: z.string().min(1).max(80),
  senderInitials: z.string().min(1).max(4),
  senderColor: z.string().min(1).max(256),
  body: z.string().trim().min(1).max(4_000),
  sentAt: z.string().datetime(),
});
export type NetworkChatMessage = z.infer<typeof networkChatMessageSchema>;

export const networkCallModeSchema = z.enum(["audio", "video"]);
export type NetworkCallMode = z.infer<typeof networkCallModeSchema>;

export const onlineRtcTokenRequestSchema = z.object({
  mode: networkCallModeSchema,
  conversationId: z.string().min(1).max(256),
  conversation: networkConversationDescriptorSchema,
});
export type OnlineRtcTokenRequest = z.infer<typeof onlineRtcTokenRequestSchema>;

export const onlineRtcSessionSchema = z.object({
  provider: z.literal("livekit"),
  enabled: z.boolean(),
  roomName: z.string().min(1).max(256),
  url: z.string().url().optional(),
  token: z.string().min(1).optional(),
  maxParticipants: z.number().int().min(2).max(NETWORK_CAPACITY.audioParticipants),
  transportEncryption: z.literal("dtls-srtp"),
  recordingAllowed: z.literal(false),
});
export type OnlineRtcSession = z.infer<typeof onlineRtcSessionSchema>;

export const networkCallInviteRequestSchema = z.object({
  callId: z.string().uuid(),
  mode: networkCallModeSchema,
  conversation: networkConversationDescriptorSchema,
});

export const networkCallInviteSchema = z.object({
  callId: z.string().uuid(),
  mode: networkCallModeSchema,
  conversation: networkConversationDescriptorSchema,
  title: z.string().min(1).max(80),
  channelName: z.string().max(40).nullable(),
  caller: networkPeerSchema.omit({ socketId: true, roomSessionId: true }),
  createdAt: z.string().datetime(),
});
export type NetworkCallInvite = z.infer<typeof networkCallInviteSchema>;

export const syncEventTypeSchema = z.enum([
  "message.created",
  "message.edited",
  "message.deleted",
  "reaction.changed",
  "journal.saved",
  "relationship.changed",
  "club.changed",
  "membership.changed",
  "settings.changed",
  "device.revoked",
  "report.submitted",
]);
export type SyncEventType = z.infer<typeof syncEventTypeSchema>;

export const syncEventSchema = z.object({
  id: z.string().min(20).max(128),
  streamId: z.string().min(3).max(160),
  deviceId: z.string().min(1).max(128),
  sequence: z.number().int().nonnegative(),
  schemaVersion: z.literal(1),
  eventType: syncEventTypeSchema,
  ciphertext: z.string().min(1).max(4 * 1024 * 1024).nullable(),
  publicPayload: z.record(z.string(), z.unknown()).nullable(),
  signature: z.string().min(32).max(16 * 1024),
  idempotencyKey: z.string().min(8).max(160),
  createdAt: z.string().datetime(),
});
export type SyncEvent = z.infer<typeof syncEventSchema>;

export const encryptedEnvelopeSchema = z.object({
  id: z.string().min(20),
  conversationId: z.string().min(1),
  epoch: z.number().int().nonnegative(),
  senderDeviceId: z.string().min(1),
  ciphertext: z.string().min(1),
  attachmentIds: z.array(z.string()),
  expiresAt: z.string().datetime(),
  createdAt: z.string().datetime(),
});
export type EncryptedEnvelope = z.infer<typeof encryptedEnvelopeSchema>;

export const relayObjectSchema = z.object({
  id: z.string().min(20).max(128),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/i),
  encryptedSize: z.number().int().positive().max(512 * 1024 * 1024),
  mimeClass: z.enum(["image", "audio", "video", "document"]),
  intendedDeviceIds: z.array(z.string().min(1).max(128)).min(1).max(100),
  acknowledgedDeviceIds: z.array(z.string().min(1).max(128)).max(100),
  deletionDeadline: z.string().datetime(),
}).superRefine((relayObject, context) => {
  const intended = new Set(relayObject.intendedDeviceIds);
  if (intended.size !== relayObject.intendedDeviceIds.length) {
    context.addIssue({ code: "custom", path: ["intendedDeviceIds"], message: "Device IDs must be unique." });
  }
  for (const deviceId of relayObject.acknowledgedDeviceIds) {
    if (!intended.has(deviceId)) {
      context.addIssue({
        code: "custom",
        path: ["acknowledgedDeviceIds"],
        message: "Acknowledgements must belong to intended devices.",
      });
      break;
    }
  }
});
export type RelayObject = z.infer<typeof relayObjectSchema>;

export const conversationPolicySchema = z.object({
  conversationId: z.string().min(1),
  memberIds: z.array(z.string().min(1)).min(2),
  guardianApprovalRequired: z.boolean(),
  attachmentsAllowed: z.boolean(),
  voiceAllowed: z.boolean(),
  videoAllowed: z.boolean(),
  quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
  currentKeyEpoch: z.number().int().nonnegative(),
});
export type ConversationPolicy = z.infer<typeof conversationPolicySchema>;

export const safetyEvidenceSchema = z.object({
  kind: z.enum(["message", "profile", "club", "attachment"]),
  targetId: z.string().min(1).max(160),
  encryptedExcerpt: z.string().min(1).max(512 * 1024),
});

export const safetyReportBundleSchema = z.object({
  id: z.string().min(20).max(128),
  reporterId: z.string().min(1).max(128),
  targetUserId: z.string().min(1).max(128).nullable(),
  category: z.enum(["bullying", "personal_info", "sexual_content", "threat", "spam", "other"]),
  explanation: z.string().max(2000),
  evidence: z.array(safetyEvidenceSchema).max(20),
  moderationCiphertext: z.string().min(32).max(4 * 1024 * 1024),
  childConfirmedAt: z.string().datetime(),
});
export type SafetyReportBundle = z.infer<typeof safetyReportBundleSchema>;

export const entitlementSchema = z.object({
  familyId: z.string().min(1),
  plan: z.enum(["beta_family", "free", "family"]),
  capabilities: z.array(z.string()),
  childDeviceLimit: z.number().int().positive(),
  roomParticipantLimit: z.number().int().positive(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().nullable(),
  purchaseOwnerId: z.string().min(1).nullable(),
});
export type Entitlement = z.infer<typeof entitlementSchema>;

export const localVaultStatusSchema = z.object({
  quotaBytes: z.number().int().positive(),
  usedBytes: z.number().int().nonnegative(),
  backupEnabled: z.boolean(),
  pendingEventCount: z.number().int().nonnegative(),
  lastSuccessfulSyncAt: z.string().datetime().nullable(),
  online: z.boolean(),
});
export type LocalVaultStatus = z.infer<typeof localVaultStatusSchema>;

export const goalTypeSchema = z.enum(["habit", "target_count", "milestone"]);
export type GoalType = z.infer<typeof goalTypeSchema>;

export const goalCadenceSchema = z.enum(["daily", "selected_weekdays", "one_time"]);
export type GoalCadence = z.infer<typeof goalCadenceSchema>;

export const selfGoalSchema = z.object({
  id: z.string().min(8).max(128),
  title: z.string().trim().min(1).max(80),
  notes: z.string().max(1000),
  type: goalTypeSchema,
  cadence: goalCadenceSchema,
  scheduledWeekdays: z.array(z.number().int().min(0).max(6)).max(7),
  targetCount: z.number().int().positive(),
  currentCount: z.number().int().nonnegative(),
  dueAt: z.string().datetime().nullable(),
  status: z.enum(["active", "paused", "completed", "archived"]),
  currentStreak: z.number().int().nonnegative(),
  bestStreak: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  completedAt: z.string().datetime().nullable(),
}).superRefine((goal, context) => {
  if (goal.cadence === "selected_weekdays" && goal.scheduledWeekdays.length === 0) {
    context.addIssue({
      code: "custom",
      path: ["scheduledWeekdays"],
      message: "Selected-weekday goals need at least one weekday.",
    });
  }
  if (new Set(goal.scheduledWeekdays).size !== goal.scheduledWeekdays.length) {
    context.addIssue({
      code: "custom",
      path: ["scheduledWeekdays"],
      message: "Scheduled weekdays must be unique.",
    });
  }
});
export type SelfGoal = z.infer<typeof selfGoalSchema>;

export const goalCompletionSchema = z.object({
  id: z.string().min(8).max(128),
  goalId: z.string().min(8).max(128),
  amount: z.number().int().positive(),
  completedAt: z.string().datetime(),
});
export type GoalCompletion = z.infer<typeof goalCompletionSchema>;

export const personalProgressSummarySchema = z.object({
  activeGoalCount: z.number().int().min(0).max(5),
  completedGoalCount: z.number().int().nonnegative(),
  completedThisWeek: z.number().int().nonnegative(),
  bestStreak: z.number().int().nonnegative(),
  weekStartsAt: z.string().datetime(),
  badges: z.array(z.object({
    id: z.string().min(1).max(80),
    title: z.string().min(1).max(80),
    unlockedAt: z.string().datetime(),
  })).max(100),
});
export type PersonalProgressSummary = z.infer<typeof personalProgressSummarySchema>;

export const leaderboardScopeSchema = z.enum(["all", "friends", "clubs"]);
export type LeaderboardScope = z.infer<typeof leaderboardScopeSchema>;

export const leaderboardLevelSchema = z.enum(["Seed", "Spark", "Comet", "Nova"]);
export type LeaderboardLevel = z.infer<typeof leaderboardLevelSchema>;

export const leaderboardSeasonSchema = z.object({
  id: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  status: z.enum(["current", "previous", "upcoming"]),
});
export type LeaderboardSeason = z.infer<typeof leaderboardSeasonSchema>;

export const leaderboardGuardianApprovalSchema = z.enum(["not_required", "pending", "approved", "denied"]);
export type LeaderboardGuardianApproval = z.infer<typeof leaderboardGuardianApprovalSchema>;

export const leaderboardAliasSchema = z.string()
  .trim()
  .min(3)
  .max(24)
  .regex(
    /^[A-Za-z0-9](?:[A-Za-z0-9 _-]*[A-Za-z0-9])?$/,
    "Aliases may contain only letters, numbers, spaces, underscores, and hyphens.",
  )
  .refine(
    (alias) =>
      !new Set([
        "admin",
        "guardian",
        "moderator",
        "nex",
        "official",
        "safetyteam",
        "sparkypals",
        "staff",
        "support",
      ]).has(alias.toLowerCase().replace(/[\s_-]+/g, "")),
    "That alias is reserved for SparkyPals safety or service identities.",
  );

export const leaderboardProfileSchema = z.object({
  userId: z.string().min(1).max(128),
  alias: leaderboardAliasSchema,
  avatarInitials: z.string().trim().min(1).max(2),
  avatarColor: z.string().min(1).max(180),
  optedIn: z.boolean(),
  guardianApproval: leaderboardGuardianApprovalSchema,
  updatedAt: z.string().datetime(),
});
export type LeaderboardProfile = z.infer<typeof leaderboardProfileSchema>;

export const leaderboardEventSourceSchema = z.enum([
  "activity.completed",
  "club.quest.completed",
  "kindness.acknowledged",
]);
export type LeaderboardEventSource = z.infer<typeof leaderboardEventSourceSchema>;

export const leaderboardEventSchema = z.object({
  id: z.string().min(8).max(128),
  userId: z.string().min(1).max(128),
  seasonId: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source: leaderboardEventSourceSchema,
  points: z.number().int().min(1).max(100),
  clubId: z.string().min(1).max(128).nullable(),
  idempotencyKey: z.string().min(8).max(160),
  issuedAt: z.string().datetime(),
});
export type LeaderboardEvent = z.infer<typeof leaderboardEventSchema>;

export const seasonLeaderboardEntrySchema = z.object({
  rank: z.number().int().positive(),
  alias: leaderboardAliasSchema,
  avatarInitials: z.string().trim().min(1).max(2),
  avatarColor: z.string().min(1).max(180),
  score: z.number().int().nonnegative(),
  level: leaderboardLevelSchema,
  badges: z.array(z.string().min(1).max(80)).max(12),
});
export type SeasonLeaderboardEntry = z.infer<typeof seasonLeaderboardEntrySchema>;

export const leaderboardResponseSchema = z.object({
  entries: z.array(seasonLeaderboardEntrySchema).max(25),
  season: leaderboardSeasonSchema,
  currentUserEntry: seasonLeaderboardEntrySchema.nullable(),
  clubs: z.array(z.object({
    id: z.string().min(1).max(128),
    name: z.string().min(1).max(80),
  })).max(100),
});
export type LeaderboardResponse = z.infer<typeof leaderboardResponseSchema>;

export const leaderboardProfileUpdateSchema = z.object({
  alias: leaderboardAliasSchema,
  optedIn: z.boolean(),
});
export type LeaderboardProfileUpdate = z.infer<typeof leaderboardProfileUpdateSchema>;

export const syncPushRequestSchema = z.object({
  deviceId: z.string().min(1),
  cursor: z.string().nullable(),
  events: z.array(syncEventSchema).max(250),
});

export const syncPushResponseSchema = z.object({
  acceptedEventIds: z.array(z.string()),
  duplicateEventIds: z.array(z.string()),
  rejected: z.array(z.object({ id: z.string(), code: z.string(), message: z.string() })),
  cursor: z.string(),
});

export const syncPullResponseSchema = z.object({
  events: z.array(syncEventSchema),
  cursor: z.string(),
  hasMore: z.boolean(),
});

export type SyncPushRequest = z.infer<typeof syncPushRequestSchema>;
export type SyncPushResponse = z.infer<typeof syncPushResponseSchema>;
export type SyncPullResponse = z.infer<typeof syncPullResponseSchema>;

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});

export type ApiError = z.infer<typeof apiErrorSchema>;
