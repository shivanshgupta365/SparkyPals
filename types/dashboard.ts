export type AppSurface =
  | "home"
  | "chat"
  | "friends"
  | "voice"
  | "video"
  | "journal"
  | "progress"
  | "leaderboards"
  | "safety"
  | "profile";

export type AppNavigationGroup =
  | "home"
  | "friends"
  | "clubs"
  | "journal"
  | "progress"
  | "leaderboard"
  | "more";

export type ServerKind = "chat" | "voice" | "video";

export type AgeBand = "8-10" | "11-13" | "14-16";
export type AccountRole = "child" | "guardian" | "moderator" | "support" | "admin";

export type LeaderboardMetric = "overall" | "kindness" | "funny" | "activity";

export type RoomParticipantRole = "Host" | "Guide" | "Moderator" | "Member";

export type SoundboardCategory = "reactions" | "cartoon" | "animals" | "victory";

export type FriendPresence = "online" | "idle" | "in_chat" | "in_audio" | "in_video";

export type FriendRequestStatus = "pending" | "accepted" | "declined" | "removed";

export type DirectCallMode = "audio" | "video";
export type SafetyDmScope = "friends_only" | "friends_and_mutuals" | "everyone";

export interface AuthUser {
  id: string;
  email: string;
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

export interface ServerRule {
  id: string;
  title: string;
  detail: string;
}

export interface ServerSummary {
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
  rules: ServerRule[];
}

export interface ChannelSummary {
  id: string;
  serverId: string;
  kind: ServerKind;
  name: string;
  description: string;
  topic: string;
  unreadCount: number;
  memberCount: number;
  liveNow: boolean;
  href: string;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  reacted: boolean;
}

export interface Message {
  id: string;
  channelId: string;
  userId: string;
  authorName: string;
  authorHandle: string;
  authorRole: RoomParticipantRole;
  avatarInitials: string;
  avatarColor: string;
  body: string;
  createdAt: string;
  reactions: MessageReaction[];
  replyToMessageId?: string | null;
  replyPreview?: {
    authorName: string;
    bodySnippet: string;
  } | null;
  pending?: boolean;
}

export interface RoomParticipant {
  userId: string;
  name: string;
  handle: string;
  role: RoomParticipantRole;
  avatarInitials: string;
  avatarColor: string;
  speaking: boolean;
  muted: boolean;
  deafened: boolean;
  cameraOn: boolean;
  screenSharing: boolean;
  handRaised: boolean;
}

export interface SoundboardItem {
  id: string;
  label: string;
  category: SoundboardCategory;
  accentColor: string;
  hotkey: string;
}

export interface VoiceRoomState {
  serverId: string;
  channelId: string;
  title: string;
  topic: string;
  modeLabel: string;
  listenerCount: number;
  speakerLimit: number;
  isJoined: boolean;
  selfMuted: boolean;
  selfDeafened: boolean;
  screenShareTitle: string | null;
  rtc?: RtcSessionInfo | null;
  participants: RoomParticipant[];
  soundboard: SoundboardItem[];
}

export interface VideoRoomState {
  serverId: string;
  channelId: string;
  title: string;
  topic: string;
  stageTitle: string;
  viewerCount: number;
  isJoined: boolean;
  selfMuted: boolean;
  selfCameraOn: boolean;
  screenShareTitle: string | null;
  rtc?: RtcSessionInfo | null;
  activeSpeakerId: string | null;
  participants: RoomParticipant[];
  soundboard: SoundboardItem[];
}

export type JournalMood = "Proud" | "Calm" | "Curious" | "Energetic";

export interface JournalEntry {
  id: string;
  userId: string;
  title: string;
  body: string;
  mood: JournalMood;
  createdAt: string;
}

export interface JournalReflection {
  id: string;
  entryId: string;
  tone: "encouraging" | "reflective";
  summary: string;
  prompt: string;
  createdAt: string;
}

export type JournalReflectionJobStatus = "queued" | "processing" | "completed" | "failed";

export interface JournalReflectionJob {
  jobId: string;
  status: JournalReflectionJobStatus;
  reflection?: JournalReflection;
  error?: string;
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  handle: string;
  avatarInitials: string;
  avatarColor: string;
  overall: number;
  kindness: number;
  funny: number;
  activity: number;
  badge: string;
}

export interface SafetyReport {
  id: string;
  targetType: "message" | "user" | "server";
  targetId: string;
  reason: string;
  details: string;
  createdAt: string;
  status: "received" | "reviewing";
}

export interface MuteBlockState {
  mutedUserIds: string[];
  blockedUserIds: string[];
}

export interface FriendProfile {
  userId: string;
  name: string;
  handle: string;
  ageBand: AgeBand;
  avatarInitials: string;
  avatarColor: string;
  presence: FriendPresence;
  currentStatus: string;
  friendshipStatus: "accepted" | "pending_incoming" | "pending_outgoing" | "removed" | "blocked";
  mutualSpaces: string[];
  mutualCount: number;
  hrefs: {
    chat: string;
    audio: string;
    video: string;
  };
}

export interface FriendRequest {
  id: string;
  direction: "incoming" | "outgoing";
  status: FriendRequestStatus;
  createdAt: string;
  friend: FriendProfile;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderHandle: string;
  avatarInitials: string;
  avatarColor: string;
  body: string;
  createdAt: string;
  reactions: MessageReaction[];
  replyToMessageId?: string | null;
  replyPreview?: {
    authorName: string;
    bodySnippet: string;
  } | null;
  pending?: boolean;
}

export interface DirectThread {
  id: string;
  friend: FriendProfile;
  messages: DirectMessage[];
  unreadCount: number;
  lastMessageAt: string;
}

export interface FriendGroupMember {
  userId: string;
  name: string;
  handle: string;
  avatarInitials: string;
  avatarColor: string;
}

export interface FriendGroup {
  id: string;
  name: string;
  memberCount: number;
  lastMessageAt: string;
  members: FriendGroupMember[];
}

export interface FriendGroupThread {
  group: FriendGroup;
  messages: DirectMessage[];
}

export interface DirectCallState {
  id: string;
  mode: DirectCallMode;
  friend: FriendProfile;
  title: string;
  topic: string;
  isJoined: boolean;
  selfMuted: boolean;
  selfCameraOn: boolean;
  screenShareTitle: string | null;
  rtc?: RtcSessionInfo | null;
  activeSpeakerId: string | null;
  participants: RoomParticipant[];
}

export interface HomeDashboardViewModel {
  greeting: {
    name: string;
    eyebrow: string;
    message: string;
  };
  progress: {
    label: string;
    current: number;
    target: number;
    streakDays: number;
  };
  launches: Array<{
    id: string;
    label: string;
    detail: string;
    href: string;
    icon: "chat" | "friends" | "voice" | "video" | "journal" | "leaderboards";
    tone: "cyan" | "coral" | "yellow" | "mint" | "violet";
  }>;
  continuationItems: Array<{
    id: string;
    label: string;
    title: string;
    detail: string;
    href: string;
  }>;
  friends: FriendProfile[];
  requests: number;
  activeCalls: DirectCallState[];
}

export interface RtcSessionInfo {
  provider: "livekit";
  enabled: boolean;
  roomName: string;
  url?: string;
  token?: string;
}

export interface SafetyNotice {
  id: string;
  tone: "positive" | "warning";
  title: string;
  detail: string;
}

export interface SafetySettings {
  userId: string;
  dmScope: SafetyDmScope;
  safeContentFilter: boolean;
  quietHoursEnabled: boolean;
  dailyTimeLimitHours: number;
  updatedAt: string;
}

export interface BlockedAccountView {
  userId: string;
  name: string;
  handle: string;
  avatarInitials: string;
  avatarColor: string;
  blockedAt: string;
}

export interface ProfileViewModel {
  user: AuthUser;
  sparkyScore: number;
  joinedLabel: string;
  stats: {
    friends: number;
    servers: number;
    journalEntries: number;
  };
  badges: Array<{
    id: string;
    title: string;
    detail: string;
    tone: "blue" | "green" | "purple";
  }>;
}
