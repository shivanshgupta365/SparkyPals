import type {
  AppSurface,
  AuthUser,
  BlockedAccountView,
  ChannelSummary,
  DirectCallMode,
  DirectCallState,
  DirectMessage,
  DirectThread,
  FriendGroup,
  FriendGroupMember,
  FriendGroupThread,
  FriendPresence,
  FriendProfile,
  FriendRequest,
  LeaderboardEntry,
  Message,
  MuteBlockState,
  ProfileViewModel,
  RoomParticipant,
  SafetySettings,
  ServerKind,
  ServerSummary,
  VideoRoomState,
  VoiceRoomState,
} from "@/types/dashboard";
import type {
  AppDatabase,
  ChannelRecord,
  DirectCallRecord,
  DirectMessageRecord,
  DirectThreadRecord,
  FriendGroupMessageRecord,
  FriendRequestRecord,
  MessageRecord,
  RoomParticipantRecord,
  ServerRecord,
  UserRecord,
  VideoRoomRecord,
  VoiceRoomRecord,
} from "@/types/backend";

export const FIXED_REACTION_SET = ["👍", "😂", "❤️", "🔥", "🎉"] as const;

export const ALLOWED_EMAIL_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
];

export const SURFACE_ORDER: AppSurface[] = [
  "home",
  "chat",
  "friends",
  "voice",
  "video",
  "journal",
  "progress",
  "leaderboards",
  "safety",
  "profile",
];

const MUTUAL_SPACES_BY_HANDLE: Record<string, string[]> = {
  ava: ["Creator Club", "Campfire Voice", "Study Squad"],
  ben: ["Study Squad", "Science Stream"],
  mia: ["Galaxy Giggles", "Creator Club"],
  zoe: ["Galaxy Giggles", "Quest Radio"],
  max: ["Galaxy Giggles", "Campfire Voice"],
  emma: ["Study Squad", "Science Stream", "Campfire Voice"],
  rio: ["Creator Club", "Quest Radio"],
};

export function initialsFromName(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeAgeBand(ageBand: string): AuthUser["ageBand"] {
  if (ageBand === "8-10") {
    return "8-10";
  }

  if (ageBand === "14-16" || ageBand === "13-14") {
    return "14-16";
  }

  return "11-13";
}

export function isAllowedEmailDomain(email: string): boolean {
  const normalized = normalizeEmail(email);
  const domain = normalized.split("@")[1];
  return Boolean(domain && ALLOWED_EMAIL_DOMAINS.includes(domain));
}

export function sanitizeHandle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 16);
}

export function buildSurfaceHref(
  surface: AppSurface,
  serverId?: string | null,
  channelId?: string | null,
): string {
  if ((surface === "chat" || surface === "voice" || surface === "video") && serverId && channelId) {
    return `/${surface}/${serverId}/${channelId}`;
  }

  return `/${surface}`;
}

export function buildFriendHref(mode: DirectCallMode | "chat", friendId: string): string {
  return `/friends/${mode}/${friendId}`;
}

export function serializeUser(record: UserRecord): AuthUser {
  return {
    id: record.id,
    email: record.email,
    emailVerifiedAt: record.emailVerifiedAt ?? null,
    handle: record.handle,
    name: record.name,
    ageBand: normalizeAgeBand(record.ageBand),
    role: record.role ?? "child",
    avatarInitials: record.avatarInitials || initialsFromName(record.name),
    avatarColor: record.avatarColor,
    presence: record.presence,
    currentStatus: record.currentStatus,
    streakDays: record.streakDays,
    kindnessScore: record.kindnessScore,
    funnyScore: record.funnyScore,
    activityScore: record.activityScore,
    joinedAt: record.joinedAt,
    isAdmin: record.isAdmin ?? false,
  };
}

export function computeOverallScore(input: {
  kindnessScore: number;
  funnyScore: number;
  activityScore: number;
}): number {
  return Number(
    (
      input.kindnessScore * 0.4 +
      input.funnyScore * 0.3 +
      input.activityScore * 0.3
    ).toFixed(1),
  );
}

export function serializeServer(record: ServerRecord): ServerSummary {
  return {
    id: record.id,
    kind: record.kind,
    slug: record.slug,
    name: record.name,
    emoji: record.emoji,
    description: record.description,
    memberCount: record.memberCount,
    onlineCount: record.onlineCount,
    unreadCount: record.unreadCount,
    isOfficial: record.isOfficial,
    coverGradient: record.coverGradient,
    accentColor: record.accentColor,
    defaultChannelId: record.defaultChannelId,
    rules: record.rules,
  };
}

export function serializeChannel(record: ChannelRecord, kind: ServerKind): ChannelSummary {
  return {
    id: record.id,
    serverId: record.serverId,
    kind: record.kind,
    name: record.name,
    description: record.description,
    topic: record.topic,
    unreadCount: record.unreadCount,
    memberCount: record.memberCount,
    liveNow: record.liveNow,
    href: buildSurfaceHref(kind, record.serverId, record.id),
  };
}

function serializeParticipant(
  participant: RoomParticipantRecord,
  userLookup: Map<string, UserRecord>,
): RoomParticipant {
  const user = userLookup.get(participant.userId);

  return {
    userId: participant.userId,
    name: user?.name ?? "Member",
    handle: user?.handle ?? "member",
    role: participant.role,
    avatarInitials: user?.avatarInitials ?? "M",
    avatarColor: user?.avatarColor ?? "linear-gradient(135deg, #34d399, #22d3ee)",
    speaking: participant.speaking,
    muted: participant.muted,
    deafened: participant.deafened,
    cameraOn: participant.cameraOn,
    screenSharing: participant.screenSharing,
    handRaised: participant.handRaised,
  };
}

export function serializeMessage(
  record: MessageRecord,
  viewerId: string,
  userLookup: Map<string, UserRecord>,
  channelMessages?: MessageRecord[],
): Message {
  const author = userLookup.get(record.userId);
  const parent =
    record.replyToMessageId && channelMessages
      ? channelMessages.find((entry) => entry.id === record.replyToMessageId)
      : null;
  const parentAuthor = parent ? userLookup.get(parent.userId) : null;

  return {
    id: record.id,
    channelId: record.channelId,
    userId: record.userId,
    authorName: author?.name ?? "Member",
    authorHandle: author?.handle ?? "member",
    authorRole: record.role,
    avatarInitials: author?.avatarInitials ?? "M",
    avatarColor: author?.avatarColor ?? "linear-gradient(135deg, #818cf8, #38bdf8)",
    body: record.body,
    createdAt: record.createdAt,
    reactions: record.reactions.map((reaction) => ({
      emoji: reaction.emoji,
      count: reaction.userIds.length,
      reacted: reaction.userIds.includes(viewerId),
    })),
    replyToMessageId: record.replyToMessageId ?? null,
    replyPreview:
      parent && parentAuthor
        ? {
            authorName: parentAuthor.name,
            bodySnippet: parent.body.slice(0, 96),
          }
        : null,
  };
}

function serializeDirectMessage(
  record: DirectMessageRecord | FriendGroupMessageRecord,
  threadId: string,
  userLookup: Map<string, UserRecord>,
  threadMessages?: Array<DirectMessageRecord | FriendGroupMessageRecord>,
  viewerId?: string,
): DirectMessage {
  const sender = userLookup.get(record.senderId);
  const parent =
    record.replyToMessageId && threadMessages
      ? threadMessages.find((entry) => entry.id === record.replyToMessageId)
      : null;
  const parentSender = parent ? userLookup.get(parent.senderId) : null;

  return {
    id: record.id,
    threadId,
    senderId: record.senderId,
    senderName: sender?.name ?? "Member",
    senderHandle: sender?.handle ?? "member",
    avatarInitials: sender?.avatarInitials ?? "M",
    avatarColor: sender?.avatarColor ?? "linear-gradient(135deg, #818cf8, #38bdf8)",
    body: record.body,
    createdAt: record.createdAt,
    reactions: (record.reactions ?? []).map((reaction) => ({
      emoji: reaction.emoji,
      count: reaction.userIds.length,
      reacted: viewerId ? reaction.userIds.includes(viewerId) : false,
    })),
    replyToMessageId: record.replyToMessageId ?? null,
    replyPreview:
      parent && parentSender
        ? {
            authorName: parentSender.name,
            bodySnippet: parent.body.slice(0, 96),
          }
        : null,
  };
}

export function serializeVoiceRoom(
  record: VoiceRoomRecord,
  viewerId: string,
  userLookup: Map<string, UserRecord>,
): VoiceRoomState {
  const self = record.participants.find((participant) => participant.userId === viewerId);

  return {
    serverId: record.serverId,
    channelId: record.channelId,
    title: record.title,
    topic: record.topic,
    modeLabel: record.modeLabel,
    listenerCount: record.participants.length,
    speakerLimit: record.speakerLimit,
    isJoined: Boolean(self),
    selfMuted: self?.muted ?? false,
    selfDeafened: self?.deafened ?? false,
    screenShareTitle: record.screenShareTitle,
    participants: record.participants.map((participant) => serializeParticipant(participant, userLookup)),
    soundboard: record.soundboard,
  };
}

export function serializeVideoRoom(
  record: VideoRoomRecord,
  viewerId: string,
  userLookup: Map<string, UserRecord>,
): VideoRoomState {
  const self = record.participants.find((participant) => participant.userId === viewerId);

  return {
    serverId: record.serverId,
    channelId: record.channelId,
    title: record.title,
    topic: record.topic,
    stageTitle: record.stageTitle,
    viewerCount: record.participants.length,
    isJoined: Boolean(self),
    selfMuted: self?.muted ?? false,
    selfCameraOn: self?.cameraOn ?? false,
    screenShareTitle: record.screenShareTitle,
    activeSpeakerId: record.activeSpeakerId,
    participants: record.participants.map((participant) => serializeParticipant(participant, userLookup)),
    soundboard: record.soundboard,
  };
}

export function createUserLookup(db: AppDatabase) {
  return new Map(db.users.map((user) => [user.id, user]));
}

function getMutualSpacesForUser(user: UserRecord): string[] {
  return MUTUAL_SPACES_BY_HANDLE[user.handle] ?? ["Galaxy Giggles", "Creator Club"];
}

function getFriendshipRecord(
  db: AppDatabase,
  viewerId: string,
  targetUserId: string,
): FriendRequestRecord | null {
  return (
    [...db.friendRequests]
      .filter(
        (entry) =>
          (entry.fromUserId === viewerId && entry.toUserId === targetUserId) ||
          (entry.fromUserId === targetUserId && entry.toUserId === viewerId),
      )
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0] ?? null
  );
}

function getFriendshipStatus(
  db: AppDatabase,
  viewerId: string,
  targetUserId: string,
): FriendProfile["friendshipStatus"] {
  const blocked = db.muteBlocks.some(
    (entry) =>
      entry.type === "block" &&
      entry.sourceUserId === viewerId &&
      entry.targetUserId === targetUserId,
  );

  if (blocked) {
    return "blocked";
  }

  const record = getFriendshipRecord(db, viewerId, targetUserId);
  if (!record) {
    return "removed";
  }

  if (record.status === "accepted") {
    return "accepted";
  }

  if (record.status === "pending") {
    return record.toUserId === viewerId ? "pending_incoming" : "pending_outgoing";
  }

  return "removed";
}

export function getFriendProfileById(
  db: AppDatabase,
  viewerId: string,
  targetUserId: string,
): FriendProfile {
  const userLookup = createUserLookup(db);
  const target = userLookup.get(targetUserId);

  if (!target) {
    throw new Error(`Friend ${targetUserId} not found.`);
  }

  const mutualSpaces = getMutualSpacesForUser(target);

  return {
    userId: target.id,
    name: target.name,
    handle: target.handle,
    ageBand: normalizeAgeBand(target.ageBand),
    avatarInitials: target.avatarInitials,
    avatarColor: target.avatarColor,
    presence: target.presence,
    currentStatus: target.currentStatus,
    friendshipStatus: getFriendshipStatus(db, viewerId, target.id),
    mutualSpaces,
    mutualCount: mutualSpaces.length,
    hrefs: {
      chat: buildFriendHref("chat", target.id),
      audio: buildFriendHref("audio", target.id),
      video: buildFriendHref("video", target.id),
    },
  };
}

export function getFriendProfiles(db: AppDatabase, viewerId: string): FriendProfile[] {
  return db.users
    .filter((user) => user.id !== viewerId)
    .map((user) => getFriendProfileById(db, viewerId, user.id))
    .sort((left, right) => {
      const weight = (status: FriendProfile["friendshipStatus"]) =>
        ({
          accepted: 0,
          pending_incoming: 1,
          pending_outgoing: 2,
          removed: 3,
          blocked: 4,
        })[status];

      return weight(left.friendshipStatus) - weight(right.friendshipStatus);
    });
}

export function getAcceptedFriends(db: AppDatabase, viewerId: string): FriendProfile[] {
  return getFriendProfiles(db, viewerId).filter((entry) => entry.friendshipStatus === "accepted");
}

export function getFriendRequestsForUser(db: AppDatabase, viewerId: string): FriendRequest[] {
  return db.friendRequests
    .filter(
      (entry) =>
        entry.status === "pending" && (entry.fromUserId === viewerId || entry.toUserId === viewerId),
    )
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .map((entry) => {
      const friendId = entry.fromUserId === viewerId ? entry.toUserId : entry.fromUserId;

      return {
        id: entry.id,
        direction: entry.toUserId === viewerId ? "incoming" : "outgoing",
        status: entry.status,
        createdAt: entry.createdAt,
        friend: getFriendProfileById(db, viewerId, friendId),
      };
    });
}

function findDirectThreadRecord(
  db: AppDatabase,
  viewerId: string,
  friendId: string,
): DirectThreadRecord | null {
  return (
    db.directThreads.find(
      (entry) =>
        (entry.userAId === viewerId && entry.userBId === friendId) ||
        (entry.userAId === friendId && entry.userBId === viewerId),
    ) ?? null
  );
}

export function getDirectThread(db: AppDatabase, viewerId: string, friendId: string): DirectThread {
  const userLookup = createUserLookup(db);
  const threadRecord = findDirectThreadRecord(db, viewerId, friendId);
  const friend = getFriendProfileById(db, viewerId, friendId);
  const threadMessages = threadRecord
    ? db.directMessages
        .filter((message) => message.threadId === threadRecord.id)
        .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    : [];
  const messages = threadRecord
    ? threadMessages.map((message) =>
        serializeDirectMessage(message, threadRecord.id, userLookup, threadMessages, viewerId),
      )
    : [];

  return {
    id: threadRecord?.id ?? `thread-${[viewerId, friendId].sort().join("-")}`,
    friend,
    messages,
    unreadCount: messages.filter((message) => message.senderId === friendId).slice(-2).length,
    lastMessageAt:
      messages[messages.length - 1]?.createdAt ??
      threadRecord?.createdAt ??
      new Date().toISOString(),
  };
}

export function getDirectThreads(db: AppDatabase, viewerId: string): DirectThread[] {
  return getAcceptedFriends(db, viewerId)
    .map((friend) => getDirectThread(db, viewerId, friend.userId))
    .sort((left, right) => right.lastMessageAt.localeCompare(left.lastMessageAt));
}

function serializeFriendGroupMember(
  userLookup: Map<string, UserRecord>,
  userId: string,
): FriendGroupMember {
  const user = userLookup.get(userId);
  return {
    userId,
    name: user?.name ?? "Unknown",
    handle: user?.handle ?? "unknown",
    avatarInitials: user?.avatarInitials ?? "U",
    avatarColor: user?.avatarColor ?? "linear-gradient(135deg, #818cf8, #38bdf8)",
  };
}

export function getFriendGroups(db: AppDatabase, viewerId: string): FriendGroup[] {
  const userLookup = createUserLookup(db);

  return db.friendGroups
    .filter((group) => group.memberUserIds.includes(viewerId))
    .map((group) => {
      const lastMessage =
        db.friendGroupMessages
          .filter((message) => message.groupId === group.id)
          .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0] ?? null;

      return {
        id: group.id,
        name: group.name,
        memberCount: group.memberUserIds.length,
        lastMessageAt: lastMessage?.createdAt ?? group.updatedAt,
        members: group.memberUserIds.map((memberId) => serializeFriendGroupMember(userLookup, memberId)),
      };
    })
    .sort((left, right) => right.lastMessageAt.localeCompare(left.lastMessageAt));
}

export function getFriendGroupThread(
  db: AppDatabase,
  viewerId: string,
  groupId: string,
): FriendGroupThread {
  const groupRecord = db.friendGroups.find((group) => group.id === groupId);
  if (!groupRecord || !groupRecord.memberUserIds.includes(viewerId)) {
    throw new Error("Group not found.");
  }

  const userLookup = createUserLookup(db);
  const group: FriendGroup = {
    id: groupRecord.id,
    name: groupRecord.name,
    memberCount: groupRecord.memberUserIds.length,
    lastMessageAt: groupRecord.updatedAt,
    members: groupRecord.memberUserIds.map((memberId) => serializeFriendGroupMember(userLookup, memberId)),
  };
  const rawMessages = db.friendGroupMessages
    .filter((message) => message.groupId === groupId)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));

  return {
    group,
    messages: rawMessages.map((message) =>
      serializeDirectMessage(message, group.id, userLookup, rawMessages, viewerId),
    ),
  };
}

function findDirectCallRecord(
  db: AppDatabase,
  viewerId: string,
  friendId: string,
  mode: DirectCallMode,
): DirectCallRecord | null {
  return (
    db.directCalls.find(
      (entry) =>
        entry.mode === mode &&
        ((entry.userAId === viewerId && entry.userBId === friendId) ||
          (entry.userAId === friendId && entry.userBId === viewerId)),
    ) ?? null
  );
}

function buildDefaultParticipants(viewerId: string, friendId: string): RoomParticipantRecord[] {
  return [
    {
      userId: viewerId,
      role: "Member",
      speaking: false,
      muted: false,
      deafened: false,
      cameraOn: true,
      screenSharing: false,
      handRaised: false,
    },
    {
      userId: friendId,
      role: "Member",
      speaking: false,
      muted: false,
      deafened: false,
      cameraOn: true,
      screenSharing: false,
      handRaised: false,
    },
  ];
}

export function getDirectCallState(
  db: AppDatabase,
  viewerId: string,
  friendId: string,
  mode: DirectCallMode,
): DirectCallState {
  const userLookup = createUserLookup(db);
  const friend = getFriendProfileById(db, viewerId, friendId);
  const record = findDirectCallRecord(db, viewerId, friendId, mode);
  const participants = (record?.participants ?? buildDefaultParticipants(viewerId, friendId)).map((participant) =>
    serializeParticipant(participant, userLookup),
  );
  const self = participants.find((participant) => participant.userId === viewerId);

  return {
    id: record?.id ?? `${mode}-${[viewerId, friendId].sort().join("-")}`,
    mode,
    friend,
    title: record?.title ?? (mode === "audio" ? `${friend.name} audio room` : `${friend.name} video room`),
    topic:
      record?.topic ??
      (mode === "audio"
        ? "Private catch-up with quick mute and share controls."
        : "Private video hangout with camera and screen share."),
    isJoined: Boolean(record?.participants.some((participant) => participant.userId === viewerId)),
    selfMuted: self?.muted ?? false,
    selfCameraOn: self?.cameraOn ?? mode === "video",
    screenShareTitle: record?.screenShareTitle ?? null,
    activeSpeakerId: record?.activeSpeakerId ?? null,
    participants,
  };
}

export function getActiveDirectCalls(db: AppDatabase, viewerId: string): DirectCallState[] {
  return db.directCalls
    .filter((entry) => entry.participants.some((participant) => participant.userId === viewerId))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .map((entry) =>
      getDirectCallState(
        db,
        viewerId,
        entry.userAId === viewerId ? entry.userBId : entry.userAId,
        entry.mode,
      ),
    );
}

export function getServersByKind(db: AppDatabase, kind: ServerKind): ServerSummary[] {
  return db.servers.filter((server) => server.kind === kind).map(serializeServer);
}

export function getChannelsForServer(
  db: AppDatabase,
  kind: ServerKind,
  serverId: string,
): ChannelSummary[] {
  return db.channels
    .filter((channel) => channel.serverId === serverId)
    .sort((left, right) => left.order - right.order)
    .map((channel) => serializeChannel(channel, kind));
}

export function resolveServerContext(
  db: AppDatabase,
  kind: ServerKind,
  requestedServerId?: string | null,
  requestedChannelId?: string | null,
): {
  server: ServerSummary;
  channel: ChannelSummary;
  servers: ServerSummary[];
  channels: ChannelSummary[];
} {
  const servers = getServersByKind(db, kind);
  const server = servers.find((entry) => entry.id === requestedServerId) ?? servers[0];

  if (!server) {
    throw new Error(`No ${kind} servers configured`);
  }

  const channels = getChannelsForServer(db, kind, server.id);
  const channel =
    channels.find((entry) => entry.id === requestedChannelId) ??
    channels.find((entry) => entry.id === server.defaultChannelId) ??
    channels[0];

  if (!channel) {
    throw new Error(`No channels configured for server ${server.id}`);
  }

  return { server, channel, servers, channels };
}

export function getDefaultSurfaceLinks(db: AppDatabase): Record<AppSurface, string> {
  const chat = resolveServerContext(db, "chat");
  const voice = resolveServerContext(db, "voice");
  const video = resolveServerContext(db, "video");

  return {
    home: "/home",
    chat: buildSurfaceHref("chat", chat.server.id, chat.channel.id),
    friends: "/friends",
    voice: buildSurfaceHref("voice", voice.server.id, voice.channel.id),
    video: buildSurfaceHref("video", video.server.id, video.channel.id),
    journal: "/journal",
    progress: "/progress",
    leaderboards: "/leaderboards",
    safety: "/safety",
    profile: "/profile",
  };
}

export function getChannelMessages(
  db: AppDatabase,
  viewerId: string,
  channelId: string,
): Message[] {
  const userLookup = createUserLookup(db);
  const channelMessages = db.messages
    .filter((message) => message.channelId === channelId)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));

  return channelMessages.map((message) => serializeMessage(message, viewerId, userLookup, channelMessages));
}

export function getVoiceRoomState(
  db: AppDatabase,
  viewerId: string,
  channelId: string,
): VoiceRoomState {
  const room = db.voiceRooms.find((entry) => entry.channelId === channelId);
  if (!room) {
    throw new Error(`No voice room configured for channel ${channelId}`);
  }

  return serializeVoiceRoom(room, viewerId, createUserLookup(db));
}

export function getVideoRoomState(
  db: AppDatabase,
  viewerId: string,
  channelId: string,
): VideoRoomState {
  const room = db.videoRooms.find((entry) => entry.channelId === channelId);
  if (!room) {
    throw new Error(`No video room configured for channel ${channelId}`);
  }

  return serializeVideoRoom(room, viewerId, createUserLookup(db));
}

export function getLeaderboard(db: AppDatabase): LeaderboardEntry[] {
  return db.users
    .map((user) => ({
      userId: user.id,
      name: user.name,
      handle: user.handle,
      avatarInitials: user.avatarInitials,
      avatarColor: user.avatarColor,
      overall: computeOverallScore(user),
      kindness: user.kindnessScore,
      funny: user.funnyScore,
      activity: user.activityScore,
      badge:
        user.kindnessScore > 90
          ? "Kindness Captain"
          : user.funnyScore > 88
            ? "Joy Builder"
            : "Consistency Star",
    }))
    .sort((left, right) => right.overall - left.overall);
}

export function getMuteBlockState(db: AppDatabase, userId: string): MuteBlockState {
  return {
    mutedUserIds: db.muteBlocks
      .filter((entry) => entry.sourceUserId === userId && entry.type === "mute")
      .map((entry) => entry.targetUserId),
    blockedUserIds: db.muteBlocks
      .filter((entry) => entry.sourceUserId === userId && entry.type === "block")
      .map((entry) => entry.targetUserId),
  };
}

export function getSafetySettings(db: AppDatabase, userId: string): SafetySettings {
  const existing = db.safetySettings.find((entry) => entry.userId === userId);
  const now = new Date().toISOString();

  if (existing) {
    return { ...existing };
  }

  return {
    userId,
    dmScope: "friends_only",
    safeContentFilter: true,
    quietHoursEnabled: false,
    dailyTimeLimitHours: 2,
    updatedAt: now,
  };
}

export function getBlockedAccounts(db: AppDatabase, userId: string): BlockedAccountView[] {
  const userLookup = createUserLookup(db);

  return db.muteBlocks
    .filter((entry) => entry.sourceUserId === userId && entry.type === "block")
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .map((entry) => {
      const target = userLookup.get(entry.targetUserId);

      return {
        userId: entry.targetUserId,
        name: target?.name ?? "Unknown User",
        handle: target?.handle ?? "unknown",
        avatarInitials: target?.avatarInitials ?? "U",
        avatarColor:
          target?.avatarColor ??
          "linear-gradient(140deg, rgba(148,163,184,0.95) 0%, rgba(100,116,139,0.9) 100%)",
        blockedAt: entry.createdAt,
      };
    });
}

export function buildProfileViewModel(db: AppDatabase, userId: string): ProfileViewModel {
  const userRecord = db.users.find((entry) => entry.id === userId);
  if (!userRecord) {
    throw new Error("User not found.");
  }

  const user = serializeUser(userRecord);
  const leaderboard = getLeaderboard(db).find((entry) => entry.userId === user.id);
  const acceptedFriends = getAcceptedFriends(db, user.id);
  const joinedDate = new Date(user.joinedAt);
  const joinedLabel = joinedDate.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  return {
    user,
    sparkyScore: leaderboard?.overall ?? computeOverallScore(userRecord),
    joinedLabel,
    stats: {
      friends: acceptedFriends.length,
      servers: db.servers.length,
      journalEntries: db.journalEntries.filter((entry) => entry.userId === user.id).length,
    },
    badges: [
      {
        id: "badge-consistency",
        title: "Consistency Star",
        detail: `Active for ${Math.max(7, user.streakDays)} days straight.`,
        tone: "blue",
      },
      {
        id: "badge-helper",
        title: "Helper",
        detail: "Helped 10 users in Study Squad.",
        tone: "green",
      },
    ],
  };
}

export function buildSafetyNotices(surface: AppSurface) {
  const notices = {
    home: [
      {
        id: "home-1",
        tone: "positive" as const,
        title: "Profile controls stay close",
        detail: "Identity, privacy, and sign-out actions stay attached to the home rail instead of disappearing into settings.",
      },
      {
        id: "home-2",
        tone: "warning" as const,
        title: "Invites stay visible",
        detail: "Friend requests and direct-call invites surface on the dashboard before anyone jumps into a private room.",
      },
    ],
    chat: [
      {
        id: "chat-1",
        tone: "positive" as const,
        title: "Channels stay kind by default",
        detail: "Fast report, mute, and block controls are available on every conversation.",
      },
      {
        id: "chat-2",
        tone: "warning" as const,
        title: "No private adult discovery",
        detail: "Server discovery stays youth-focused and moderation notices are visible in-context.",
      },
    ],
    friends: [
      {
        id: "friends-1",
        tone: "positive" as const,
        title: "Private chats require accepted friends",
        detail: "Direct chat, audio, and video controls only unlock after a friend request is accepted.",
      },
      {
        id: "friends-2",
        tone: "warning" as const,
        title: "Report and block stay visible",
        detail: "Every direct header keeps reporting, blocking, and remove-friend actions close to the conversation.",
      },
    ],
    voice: [
      {
        id: "voice-1",
        tone: "positive" as const,
        title: "Voice etiquette always visible",
        detail: "Join, mute, deafen, and screen-share controls stay predictable on both laptop and phone.",
      },
      {
        id: "voice-2",
        tone: "warning" as const,
        title: "Soundboard stays kid-safe",
        detail: "Only reaction, cartoon, animal, and victory sounds appear in the room soundboard.",
      },
    ],
    video: [
      {
        id: "video-1",
        tone: "positive" as const,
        title: "Stage and grid both supported",
        detail: "The UI keeps active-speaker focus while still making quick leave and safety controls obvious.",
      },
      {
        id: "video-2",
        tone: "warning" as const,
        title: "Screen sharing stays guided",
        detail: "Share buttons live beside camera, mute, and leave controls so room status stays easy to follow.",
      },
    ],
    journal: [
      {
        id: "journal-1",
        tone: "positive" as const,
        title: "Private by default",
        detail: "Journal entries and AI reflections never feed into public leaderboards or chats.",
      },
      {
        id: "journal-2",
        tone: "warning" as const,
        title: "Reflection stays private",
        detail: "AI prompts stay inside the journal space and never spill into chats or rankings.",
      },
    ],
    progress: [
      {
        id: "progress-1",
        tone: "positive" as const,
        title: "Your goals stay yours",
        detail: "Private goals are stored in the desktop vault and never affect shared rankings.",
      },
      {
        id: "progress-2",
        tone: "warning" as const,
        title: "Breaks do not erase growth",
        detail: "A missed day pauses a streak without removing completed goals or earned badges.",
      },
    ],
    leaderboards: [
      {
        id: "leaderboard-1",
        tone: "positive" as const,
        title: "Behavior matters more than noise",
        detail: "Overall score blends kindness, humor, and activity instead of raw posting volume.",
      },
      {
        id: "leaderboard-2",
        tone: "warning" as const,
        title: "Privacy can stay flexible",
        detail: "Ranking views can support opt-in visibility later without changing the scoring model.",
      },
    ],
    safety: [
      {
        id: "safety-1",
        tone: "positive" as const,
        title: "Digital boundaries stay visible",
        detail: "DM controls, filters, quiet hours, and block management live in one place.",
      },
      {
        id: "safety-2",
        tone: "warning" as const,
        title: "Settings apply across surfaces",
        detail: "Updates here affect direct messages, notifications, and moderation behavior globally.",
      },
    ],
    profile: [
      {
        id: "profile-1",
        tone: "positive" as const,
        title: "Profile identity stays clear",
        detail: "Display name and handle are shown consistently across chat, voice, and video.",
      },
      {
        id: "profile-2",
        tone: "warning" as const,
        title: "Account actions are explicit",
        detail: "High-impact settings like account deletion are separated in a clear danger zone.",
      },
    ],
  };

  return notices[surface];
}

export function getPresenceLabel(presence: FriendPresence): string {
  return {
    online: "Online",
    idle: "Idle",
    in_chat: "In chat",
    in_audio: "In audio",
    in_video: "In video",
  }[presence];
}
