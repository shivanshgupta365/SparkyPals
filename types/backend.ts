import type {
  AccountRole,
  AgeBand,
  DirectCallMode,
  FriendPresence,
  FriendRequestStatus,
  JournalMood,
  RoomParticipantRole,
  SafetyDmScope,
  ServerKind,
  SoundboardCategory,
} from "@/types/dashboard";

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  emailVerifiedAt: string | null;
  handle: string;
  name: string;
  ageBand: AgeBand;
  role: AccountRole;
  avatarInitials: string;
  avatarColor: string;
  presence: FriendPresence;
  currentStatus: string;
  streakDays: number;
  kindnessScore: number;
  funnyScore: number;
  activityScore: number;
  joinedAt: string;
  isAdmin: boolean;
}

export interface SessionRecord {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface EmailVerificationTokenRecord {
  id: string;
  userId: string;
  email: string;
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
  consumedAt: string | null;
}

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  email: string;
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
  consumedAt: string | null;
}

export interface ServerRuleRecord {
  id: string;
  title: string;
  detail: string;
}

export interface ServerRecord {
  id: string;
  kind: ServerKind;
  slug: string;
  name: string;
  emoji: string;
  description: string;
  memberCount: number;
  onlineCount: number;
  unreadCount: number;
  isOfficial: boolean;
  coverGradient: string;
  accentColor: string;
  defaultChannelId: string;
  rules: ServerRuleRecord[];
}

export interface ChannelRecord {
  id: string;
  serverId: string;
  kind: ServerKind;
  name: string;
  description: string;
  topic: string;
  unreadCount: number;
  memberCount: number;
  liveNow: boolean;
  order: number;
}

export interface MessageReactionRecord {
  emoji: string;
  userIds: string[];
}

export interface MessageRecord {
  id: string;
  serverId: string;
  channelId: string;
  userId: string;
  body: string;
  createdAt: string;
  role: RoomParticipantRole;
  reactions: MessageReactionRecord[];
  replyToMessageId?: string | null;
}

export interface RoomParticipantRecord {
  userId: string;
  role: RoomParticipantRole;
  speaking: boolean;
  muted: boolean;
  deafened: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  handRaised: boolean;
}

export interface SoundboardRecord {
  id: string;
  label: string;
  category: SoundboardCategory;
  accentColor: string;
  hotkey: string;
}

export interface VoiceRoomRecord {
  serverId: string;
  channelId: string;
  title: string;
  topic: string;
  modeLabel: string;
  speakerLimit: number;
  screenShareTitle: string | null;
  participants: RoomParticipantRecord[];
  soundboard: SoundboardRecord[];
}

export interface VideoRoomRecord {
  serverId: string;
  channelId: string;
  title: string;
  topic: string;
  stageTitle: string;
  screenShareTitle: string | null;
  activeSpeakerId: string | null;
  participants: RoomParticipantRecord[];
  soundboard: SoundboardRecord[];
}

export interface JournalEntryRecord {
  id: string;
  userId: string;
  title: string;
  body: string;
  mood: JournalMood;
  createdAt: string;
}

export interface JournalReflectionRecord {
  id: string;
  entryId: string;
  userId: string;
  tone: "encouraging" | "reflective";
  summary: string;
  prompt: string;
  createdAt: string;
}

export interface SafetyReportRecord {
  id: string;
  reporterId: string;
  targetType: "message" | "user" | "server";
  targetId: string;
  reason: string;
  details: string;
  createdAt: string;
  status: "received" | "reviewing";
}

export interface MuteBlockRecord {
  id: string;
  sourceUserId: string;
  targetUserId: string;
  type: "mute" | "block";
  createdAt: string;
}

export interface FriendRequestRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: FriendRequestStatus;
  createdAt: string;
  respondedAt: string | null;
}

export interface DirectThreadRecord {
  id: string;
  userAId: string;
  userBId: string;
  createdAt: string;
}

export interface DirectMessageRecord {
  id: string;
  threadId: string;
  senderId: string;
  body: string;
  createdAt: string;
  reactions?: MessageReactionRecord[];
  replyToMessageId?: string | null;
}

export interface FriendGroupRecord {
  id: string;
  ownerUserId: string;
  name: string;
  memberUserIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FriendGroupMessageRecord {
  id: string;
  groupId: string;
  senderId: string;
  body: string;
  createdAt: string;
  reactions: MessageReactionRecord[];
  replyToMessageId?: string | null;
}

export interface DirectCallRecord {
  id: string;
  mode: DirectCallMode;
  userAId: string;
  userBId: string;
  title: string;
  topic: string;
  screenShareTitle: string | null;
  activeSpeakerId: string | null;
  participants: RoomParticipantRecord[];
  updatedAt: string;
}

export interface SafetySettingsRecord {
  userId: string;
  dmScope: SafetyDmScope;
  safeContentFilter: boolean;
  quietHoursEnabled: boolean;
  dailyTimeLimitHours: number;
  updatedAt: string;
}

export type AiJobType = "journal_reflection";
export type AiJobStatus = "queued" | "processing" | "completed" | "failed";

export interface AiJobRecord {
  id: string;
  userId: string;
  type: AiJobType;
  status: AiJobStatus;
  payload: Record<string, unknown>;
  result?: Record<string, unknown> | null;
  error?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppDatabase {
  version: 6;
  users: UserRecord[];
  sessions: SessionRecord[];
  emailVerificationTokens: EmailVerificationTokenRecord[];
  passwordResetTokens: PasswordResetTokenRecord[];
  servers: ServerRecord[];
  channels: ChannelRecord[];
  messages: MessageRecord[];
  voiceRooms: VoiceRoomRecord[];
  videoRooms: VideoRoomRecord[];
  journalEntries: JournalEntryRecord[];
  journalReflections: JournalReflectionRecord[];
  safetyReports: SafetyReportRecord[];
  muteBlocks: MuteBlockRecord[];
  friendRequests: FriendRequestRecord[];
  directThreads: DirectThreadRecord[];
  directMessages: DirectMessageRecord[];
  friendGroups: FriendGroupRecord[];
  friendGroupMessages: FriendGroupMessageRecord[];
  directCalls: DirectCallRecord[];
  safetySettings: SafetySettingsRecord[];
  aiJobs: AiJobRecord[];
}
