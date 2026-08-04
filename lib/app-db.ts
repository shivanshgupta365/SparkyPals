import { hashPassword } from "@/lib/password";
import {
  readFileStoreRaw,
  readPostgresStoreRaw,
  shouldUsePostgresStateStore,
  writeFileStore,
  writePostgresStore,
} from "@/lib/server/persistence/app-state-store";
import { isProduction, serverConfig } from "@/lib/server/config";
import { hashSessionToken, isStoredSessionId } from "@/lib/server/session-token";
import { initialsFromName, normalizeAgeBand, normalizeEmail, sanitizeHandle } from "@/lib/social";
import type {
  AppDatabase,
  ChannelRecord,
  DirectCallRecord,
  DirectMessageRecord,
  DirectThreadRecord,
  FriendGroupMessageRecord,
  FriendGroupRecord,
  FriendRequestRecord,
  JournalEntryRecord,
  MessageRecord,
  SafetySettingsRecord,
  ServerRecord,
  UserRecord,
  VideoRoomRecord,
  VoiceRoomRecord,
} from "@/types/backend";
import type { JournalMood, ServerKind } from "@/types/dashboard";

const DATABASE_VERSION = 6 as const;

let writeQueue: Promise<void> = Promise.resolve();

type LegacyUser = Partial<UserRecord> & {
  username?: string;
  name?: string;
  passwordHash?: string;
  score?: number;
  streak?: number;
  completedActivities?: number;
  createdAt?: string;
};

type LegacyDatabase = {
  users?: LegacyUser[];
  sessions?: AppDatabase["sessions"];
  emailVerificationTokens?: AppDatabase["emailVerificationTokens"];
  passwordResetTokens?: AppDatabase["passwordResetTokens"];
  journalEntries?: Array<{
    id?: string;
    userId?: string;
    title?: string;
    content?: string;
    body?: string;
    mood?: JournalMood;
    createdAt?: string;
  }>;
};

function formatInitials(name: string): string {
  return initialsFromName(name);
}

function makeId(prefix: string, suffix: string) {
  return `${prefix}-${suffix}`;
}

function createSoundboard() {
  return [
    {
      id: "sb-wow",
      label: "Wow Burst",
      category: "reactions" as const,
      accentColor: "#74f2ce",
      hotkey: "1",
    },
    {
      id: "sb-cheer",
      label: "Cheer Loop",
      category: "victory" as const,
      accentColor: "#bef264",
      hotkey: "2",
    },
    {
      id: "sb-boing",
      label: "Boing Pop",
      category: "cartoon" as const,
      accentColor: "#fb7185",
      hotkey: "3",
    },
    {
      id: "sb-panda",
      label: "Panda Giggle",
      category: "animals" as const,
      accentColor: "#60a5fa",
      hotkey: "4",
    },
  ];
}

function defaultSeedUsers(now: string): UserRecord[] {
  const seeds = [
    {
      id: "user-champ",
      email: "champ@gmail.com",
      password: "champ123",
      handle: "champ",
      name: "Champ",
      ageBand: "11-13" as const,
      avatarColor: "linear-gradient(135deg, #4f46e5 0%, #22d3ee 100%)",
      streakDays: 18,
      kindnessScore: 90,
      funnyScore: 82,
      activityScore: 92,
    },
    {
      id: "user-ava",
      email: "ava@gmail.com",
      password: "ava12345",
      handle: "ava",
      name: "Ava",
      ageBand: "14-16" as const,
      avatarColor: "linear-gradient(135deg, #f472b6 0%, #fb7185 100%)",
      streakDays: 20,
      kindnessScore: 94,
      funnyScore: 78,
      activityScore: 91,
    },
    {
      id: "user-ben",
      email: "ben@yahoo.com",
      password: "ben12345",
      handle: "ben",
      name: "Ben",
      ageBand: "11-13" as const,
      avatarColor: "linear-gradient(135deg, #22c55e 0%, #14b8a6 100%)",
      streakDays: 13,
      kindnessScore: 84,
      funnyScore: 74,
      activityScore: 82,
    },
    {
      id: "user-mia",
      email: "mia@outlook.com",
      password: "mia12345",
      handle: "mia",
      name: "Mia",
      ageBand: "8-10" as const,
      avatarColor: "linear-gradient(135deg, #fb7185 0%, #f59e0b 100%)",
      streakDays: 15,
      kindnessScore: 87,
      funnyScore: 88,
      activityScore: 79,
    },
    {
      id: "user-zoe",
      email: "zoe@hotmail.com",
      password: "zoe12345",
      handle: "zoe",
      name: "Zoe",
      ageBand: "11-13" as const,
      avatarColor: "linear-gradient(135deg, #c084fc 0%, #818cf8 100%)",
      streakDays: 11,
      kindnessScore: 86,
      funnyScore: 85,
      activityScore: 76,
    },
    {
      id: "user-max",
      email: "max@gmail.com",
      password: "max12345",
      handle: "max",
      name: "Max",
      ageBand: "11-13" as const,
      avatarColor: "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)",
      streakDays: 9,
      kindnessScore: 76,
      funnyScore: 92,
      activityScore: 81,
    },
    {
      id: "user-emma",
      email: "emma@live.com",
      password: "emma1234",
      handle: "emma",
      name: "Emma",
      ageBand: "14-16" as const,
      avatarColor: "linear-gradient(135deg, #38bdf8 0%, #22d3ee 100%)",
      streakDays: 16,
      kindnessScore: 92,
      funnyScore: 81,
      activityScore: 86,
    },
    {
      id: "user-rio",
      email: "rio@gmail.com",
      password: "rio12345",
      handle: "rio",
      name: "Rio",
      ageBand: "14-16" as const,
      avatarColor: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)",
      streakDays: 12,
      kindnessScore: 80,
      funnyScore: 89,
      activityScore: 84,
    },
  ];

  return seeds.map((seed) => ({
    id: seed.id,
    email: seed.email,
    passwordHash: hashPassword(seed.password),
      emailVerifiedAt: now,
      handle: seed.handle,
      name: seed.name,
      ageBand: normalizeAgeBand(seed.ageBand),
      role: "child",
      avatarInitials: formatInitials(seed.name),
      avatarColor: seed.avatarColor,
      presence: seed.id === "user-ava"
        ? "in_audio"
        : seed.id === "user-rio"
          ? "in_video"
          : seed.id === "user-zoe"
            ? "in_chat"
            : seed.id === "user-max"
              ? "online"
              : seed.id === "user-emma"
                ? "idle"
                : "online",
      currentStatus:
        seed.id === "user-ava"
          ? "Finishing a voice room sprint"
          : seed.id === "user-rio"
            ? "Live in Creator Club"
            : seed.id === "user-zoe"
              ? "Replying in a direct thread"
              : seed.id === "user-max"
                ? "Up for a quick chat"
                : seed.id === "user-emma"
                  ? "Taking a short break"
                  : "Exploring SparkyPals",
      streakDays: seed.streakDays,
      kindnessScore: seed.kindnessScore,
      funnyScore: seed.funnyScore,
      activityScore: seed.activityScore,
      joinedAt: now,
      isAdmin: seed.id === "user-champ",
  }));
}

function deriveScores(record: LegacyUser) {
  const baseScore = typeof record.score === "number" ? record.score : 4;
  const completedActivities =
    typeof record.completedActivities === "number" ? record.completedActivities : 20;
  const streakDays = typeof record.streak === "number" ? record.streak : 10;

  return {
    streakDays,
    kindnessScore: Math.max(68, Math.min(98, Math.round(baseScore * 20 + 8))),
    funnyScore: Math.max(64, Math.min(97, Math.round(baseScore * 18 + 12))),
    activityScore: Math.max(70, Math.min(99, completedActivities + 60)),
  };
}

function mergeLegacyUsers(defaults: UserRecord[], legacyUsers: LegacyUser[] | undefined): UserRecord[] {
  if (!legacyUsers?.length) {
    return defaults;
  }

  const normalizedLegacy = legacyUsers.map((record) => {
    const fallbackHandle = sanitizeHandle(record.handle ?? record.username ?? record.name ?? "member") || "member";
    const fallbackName = record.name?.trim() || fallbackHandle;
    const scores = deriveScores(record);

    return {
      id: record.id ?? makeId("user", fallbackHandle),
      email: normalizeEmail(record.email ?? `${fallbackHandle}@gmail.com`),
      passwordHash: record.passwordHash ?? hashPassword("champ123"),
      emailVerifiedAt: record.emailVerifiedAt ?? null,
      handle: fallbackHandle,
      name: fallbackName,
      ageBand: normalizeAgeBand(record.ageBand ?? "11-13"),
      role: record.role ?? "child",
      avatarInitials: record.avatarInitials ?? formatInitials(fallbackName),
      avatarColor:
        record.avatarColor ?? "linear-gradient(135deg, #4f46e5 0%, #22d3ee 100%)",
      presence: record.presence ?? "online",
      currentStatus: record.currentStatus ?? "Exploring SparkyPals",
      streakDays: record.streakDays ?? scores.streakDays,
      kindnessScore: record.kindnessScore ?? scores.kindnessScore,
      funnyScore: record.funnyScore ?? scores.funnyScore,
      activityScore: record.activityScore ?? scores.activityScore,
      joinedAt: record.joinedAt ?? record.createdAt ?? new Date().toISOString(),
      isAdmin: record.isAdmin ?? false,
    } satisfies UserRecord;
  });

  const legacyMap = new Map(
    normalizedLegacy.map((record) => [record.id, record] as const),
  );
  const defaultsByHandle = new Map(defaults.map((record) => [record.handle, record] as const));
  const merged: UserRecord[] = defaults.map((record) => {
    const legacy =
      legacyMap.get(record.id) ??
      normalizedLegacy.find((entry) => entry.handle === record.handle);

    return legacy
      ? {
          ...record,
          ...legacy,
          email: normalizeEmail(legacy.email),
          handle: sanitizeHandle(legacy.handle) || record.handle,
        }
      : record;
  });

  for (const legacy of normalizedLegacy) {
    if (merged.some((record) => record.id === legacy.id || record.handle === legacy.handle)) {
      continue;
    }

    if (defaultsByHandle.has(legacy.handle)) {
      continue;
    }

    merged.push(legacy);
  }

  return merged;
}

function createServers(): { servers: ServerRecord[]; channels: ChannelRecord[] } {
  const serverSpecs: Array<{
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
    rules: ServerRecord["rules"];
    channels: Array<Omit<ChannelRecord, "serverId" | "kind">>;
  }> = [
    {
      id: "server-chat-galaxy",
      kind: "chat",
      slug: "galaxy-giggles",
      name: "Galaxy Giggles",
      emoji: "✨",
      description: "Fast moving jokes, wins, and homework tips with gentle moderation.",
      memberCount: 1240,
      onlineCount: 182,
      unreadCount: 12,
      isOfficial: true,
      coverGradient: "linear-gradient(135deg, rgba(79,70,229,0.95), rgba(34,211,238,0.8))",
      accentColor: "#22d3ee",
      defaultChannelId: "channel-chat-galaxy-plaza",
      rules: [
        { id: "rule-1", title: "Keep it kind", detail: "No teasing, pile-ons, or exclusion games." },
        { id: "rule-2", title: "Stay age-safe", detail: "Do not share private contact details." },
      ],
      channels: [
        {
          id: "channel-chat-galaxy-plaza",
          name: "plaza",
          description: "Main room for daily check-ins.",
          topic: "What made you laugh today?",
          unreadCount: 8,
          memberCount: 182,
          liveNow: true,
          order: 0,
        },
        {
          id: "channel-chat-galaxy-homework",
          name: "homework-boost",
          description: "Quick help without pressure.",
          topic: "Share one challenge and one win.",
          unreadCount: 3,
          memberCount: 96,
          liveNow: false,
          order: 1,
        },
        {
          id: "channel-chat-galaxy-memes",
          name: "meme-lab",
          description: "Funny text posts and sticker energy.",
          topic: "Keep it playful, not personal.",
          unreadCount: 1,
          memberCount: 150,
          liveNow: false,
          order: 2,
        },
      ],
    },
    {
      id: "server-chat-study",
      kind: "chat",
      slug: "study-squad",
      name: "Study Squad",
      emoji: "📚",
      description: "Calmer rooms for questions, project updates, and encouragement.",
      memberCount: 910,
      onlineCount: 104,
      unreadCount: 5,
      isOfficial: true,
      coverGradient: "linear-gradient(135deg, rgba(16,185,129,0.9), rgba(59,130,246,0.8))",
      accentColor: "#86efac",
      defaultChannelId: "channel-chat-study-daily",
      rules: [
        { id: "rule-3", title: "Support first", detail: "Offer help without shaming mistakes." },
        { id: "rule-4", title: "Keep homework honest", detail: "Explain steps instead of copying answers." },
      ],
      channels: [
        {
          id: "channel-chat-study-daily",
          name: "daily-chat",
          description: "Short updates and check-ins.",
          topic: "How is your focus level today?",
          unreadCount: 5,
          memberCount: 104,
          liveNow: true,
          order: 0,
        },
        {
          id: "channel-chat-study-questions",
          name: "question-drop",
          description: "Ask for help and get guided answers.",
          topic: "Math, science, writing, or teamwork questions.",
          unreadCount: 2,
          memberCount: 77,
          liveNow: false,
          order: 1,
        },
      ],
    },
    {
      id: "server-voice-campfire",
      kind: "voice",
      slug: "campfire-voice",
      name: "Campfire Voice",
      emoji: "🎧",
      description: "Live talk channels with screen share, quick effects, and clear moderation.",
      memberCount: 670,
      onlineCount: 73,
      unreadCount: 4,
      isOfficial: true,
      coverGradient: "linear-gradient(135deg, rgba(251,113,133,0.92), rgba(249,115,22,0.82))",
      accentColor: "#fb7185",
      defaultChannelId: "channel-voice-campfire-huddle",
      rules: [
        { id: "rule-5", title: "Wait your turn", detail: "Use raise hand when a guide is explaining." },
        { id: "rule-6", title: "Keep effects light", detail: "Soundboard is for fun, not disruption." },
      ],
      channels: [
        {
          id: "channel-voice-campfire-huddle",
          name: "homework-huddle",
          description: "Quiet focus room with helpers.",
          topic: "Study together, then celebrate progress.",
          unreadCount: 2,
          memberCount: 24,
          liveNow: true,
          order: 0,
        },
        {
          id: "channel-voice-campfire-story",
          name: "story-time",
          description: "Short voice hangout for funny stories.",
          topic: "Tell one great moment from your day.",
          unreadCount: 1,
          memberCount: 17,
          liveNow: true,
          order: 1,
        },
      ],
    },
    {
      id: "server-voice-quest",
      kind: "voice",
      slug: "quest-radio",
      name: "Quest Radio",
      emoji: "🎙️",
      description: "Friendly voice rooms for game talk, hobby clubs, and quick breaks.",
      memberCount: 530,
      onlineCount: 46,
      unreadCount: 2,
      isOfficial: false,
      coverGradient: "linear-gradient(135deg, rgba(190,242,100,0.92), rgba(16,185,129,0.78))",
      accentColor: "#bef264",
      defaultChannelId: "channel-voice-quest-effects",
      rules: [
        { id: "rule-7", title: "No pile-on laughing", detail: "Funny should never become mean." },
        { id: "rule-8", title: "Screen shares stay topical", detail: "Share what helps the room." },
      ],
      channels: [
        {
          id: "channel-voice-quest-effects",
          name: "funny-effects",
          description: "Light voice room with a packed soundboard.",
          topic: "Test safe cartoon effects and quick reactions.",
          unreadCount: 2,
          memberCount: 15,
          liveNow: true,
          order: 0,
        },
        {
          id: "channel-voice-quest-break",
          name: "brain-break",
          description: "Short audio hangout between activities.",
          topic: "Reset, breathe, laugh, return focused.",
          unreadCount: 0,
          memberCount: 12,
          liveNow: false,
          order: 1,
        },
      ],
    },
    {
      id: "server-video-creator",
      kind: "video",
      slug: "creator-club",
      name: "Creator Club",
      emoji: "🎥",
      description: "Stage-led video rooms for show-and-tell, projects, and live walkthroughs.",
      memberCount: 820,
      onlineCount: 95,
      unreadCount: 7,
      isOfficial: true,
      coverGradient: "linear-gradient(135deg, rgba(59,130,246,0.92), rgba(139,92,246,0.82))",
      accentColor: "#93c5fd",
      defaultChannelId: "channel-video-creator-stage",
      rules: [
        { id: "rule-9", title: "Camera is optional", detail: "Joining with camera off is always okay." },
        { id: "rule-10", title: "Share with consent", detail: "Do not screen-share private tabs or personal data." },
      ],
      channels: [
        {
          id: "channel-video-creator-stage",
          name: "stage-room",
          description: "Hosted spotlights and creator sessions.",
          topic: "Today: hobby projects in 3 minutes each.",
          unreadCount: 4,
          memberCount: 52,
          liveNow: true,
          order: 0,
        },
        {
          id: "channel-video-creator-show",
          name: "show-and-tell",
          description: "Casual camera-on sharing.",
          topic: "Show something you made or learned.",
          unreadCount: 3,
          memberCount: 27,
          liveNow: true,
          order: 1,
        },
      ],
    },
    {
      id: "server-video-science",
      kind: "video",
      slug: "science-stream",
      name: "Science Stream",
      emoji: "🔬",
      description: "Live experiments, screen-share explainers, and collaborative project reviews.",
      memberCount: 740,
      onlineCount: 61,
      unreadCount: 2,
      isOfficial: false,
      coverGradient: "linear-gradient(135deg, rgba(34,197,94,0.9), rgba(14,165,233,0.8))",
      accentColor: "#4ade80",
      defaultChannelId: "channel-video-science-lab",
      rules: [
        { id: "rule-11", title: "Ask before recording", detail: "Recording exports stay off until everyone can consent clearly." },
        { id: "rule-12", title: "Keep experiments safe", detail: "Only home-safe, age-safe activities belong here." },
      ],
      channels: [
        {
          id: "channel-video-science-lab",
          name: "lab-live",
          description: "Hosted lab walkthroughs.",
          topic: "Simple experiments, clear steps, calm pacing.",
          unreadCount: 2,
          memberCount: 34,
          liveNow: true,
          order: 0,
        },
        {
          id: "channel-video-science-share",
          name: "project-screen",
          description: "Screen-share project reviews.",
          topic: "Slides, ideas, and concept feedback.",
          unreadCount: 0,
          memberCount: 19,
          liveNow: false,
          order: 1,
        },
      ],
    },
  ];

  const servers = serverSpecs.map((server) => ({
    id: server.id,
    kind: server.kind,
    slug: server.slug,
    name: server.name,
    emoji: server.emoji,
    description: server.description,
    memberCount: server.memberCount,
    onlineCount: server.onlineCount,
    unreadCount: server.unreadCount,
    isOfficial: server.isOfficial,
    coverGradient: server.coverGradient,
    accentColor: server.accentColor,
    defaultChannelId: server.defaultChannelId,
    rules: server.rules,
  }));
  const channelRecords = serverSpecs.flatMap((server) =>
    server.channels.map((channel) => ({
      ...channel,
      serverId: server.id,
      kind: server.kind,
    })),
  );

  return { servers, channels: channelRecords };
}

function createMessages(users: UserRecord[]): MessageRecord[] {
  const now = Date.now();
  const userByHandle = new Map(users.map((user) => [user.handle, user.id]));

  const specs: Array<{
    id: string;
    serverId: string;
    channelId: string;
    handle: string;
    role: MessageRecord["role"];
    body: string;
    minutesAgo: number;
    reactions: MessageRecord["reactions"];
  }> = [
    {
      id: "msg-1",
      serverId: "server-chat-galaxy",
      channelId: "channel-chat-galaxy-plaza",
      handle: "zoe",
      role: "Guide",
      body: "Morning check-in: what is one thing you want this server to help with today?",
      minutesAgo: 48,
      reactions: [{ emoji: "💫", userIds: ["user-champ", "user-emma"] }],
    },
    {
      id: "msg-2",
      serverId: "server-chat-galaxy",
      channelId: "channel-chat-galaxy-plaza",
      handle: "champ",
      role: "Member",
      body: "I want faster math focus. Also I finally made a joke that landed in class.",
      minutesAgo: 43,
      reactions: [{ emoji: "😂", userIds: ["user-max", "user-mia", "user-ava"] }],
    },
    {
      id: "msg-3",
      serverId: "server-chat-galaxy",
      channelId: "channel-chat-galaxy-plaza",
      handle: "emma",
      role: "Moderator",
      body: "Thread idea: share one tiny win and one question so people can reply without pressure.",
      minutesAgo: 37,
      reactions: [{ emoji: "👏", userIds: ["user-champ", "user-zoe"] }],
    },
    {
      id: "msg-4",
      serverId: "server-chat-galaxy",
      channelId: "channel-chat-galaxy-homework",
      handle: "ava",
      role: "Guide",
      body: "If fractions feel heavy, post the step where the confusion starts. That makes helping much easier.",
      minutesAgo: 24,
      reactions: [{ emoji: "🧠", userIds: ["user-ben", "user-champ"] }],
    },
    {
      id: "msg-5",
      serverId: "server-chat-study",
      channelId: "channel-chat-study-daily",
      handle: "ben",
      role: "Member",
      body: "My focus trick: 15 minutes on, 5 minutes stretching, then come back before checking any other tab.",
      minutesAgo: 29,
      reactions: [{ emoji: "🔥", userIds: ["user-mia", "user-rio"] }],
    },
    {
      id: "msg-6",
      serverId: "server-chat-study",
      channelId: "channel-chat-study-daily",
      handle: "mia",
      role: "Member",
      body: "I finished science notes early. That never happens. I’m counting it as a huge win.",
      minutesAgo: 21,
      reactions: [{ emoji: "⭐", userIds: ["user-ava", "user-emma", "user-champ"] }],
    },
    {
      id: "msg-7",
      serverId: "server-chat-study",
      channelId: "channel-chat-study-questions",
      handle: "max",
      role: "Member",
      body: "How do you explain area vs perimeter without memorizing random rules?",
      minutesAgo: 16,
      reactions: [{ emoji: "🤝", userIds: ["user-ben"] }],
    },
  ];

  return specs.map((spec) => ({
    id: spec.id,
    serverId: spec.serverId,
    channelId: spec.channelId,
    userId: userByHandle.get(spec.handle) ?? "user-champ",
    body: spec.body,
    createdAt: new Date(now - spec.minutesAgo * 60_000).toISOString(),
    role: spec.role,
    reactions: spec.reactions,
  }));
}

function createVoiceRooms(users: UserRecord[]): VoiceRoomRecord[] {
  const byHandle = new Map(users.map((user) => [user.handle, user.id]));
  const board = createSoundboard();

  return [
    {
      serverId: "server-voice-campfire",
      channelId: "channel-voice-campfire-huddle",
      title: "Homework Huddle",
      topic: "Quiet focus room with guided check-ins every 10 minutes.",
      modeLabel: "Focus lane",
      speakerLimit: 10,
      screenShareTitle: "Fraction strips whiteboard",
      participants: [
        {
          userId: byHandle.get("ava") ?? "user-ava",
          role: "Guide",
          speaking: true,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: true,
          handRaised: false,
        },
        {
          userId: byHandle.get("champ") ?? "user-champ",
          role: "Member",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: false,
          handRaised: true,
        },
        {
          userId: byHandle.get("ben") ?? "user-ben",
          role: "Member",
          speaking: false,
          muted: true,
          deafened: false,
          cameraOn: false,
          screenSharing: false,
          handRaised: false,
        },
        {
          userId: byHandle.get("emma") ?? "user-emma",
          role: "Moderator",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: false,
          handRaised: false,
        },
      ],
      soundboard: board,
    },
    {
      serverId: "server-voice-campfire",
      channelId: "channel-voice-campfire-story",
      title: "Story Time",
      topic: "Short turns, funny moments, calm moderation.",
      modeLabel: "Story lane",
      speakerLimit: 8,
      screenShareTitle: null,
      participants: [
        {
          userId: byHandle.get("max") ?? "user-max",
          role: "Host",
          speaking: true,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: false,
          handRaised: false,
        },
        {
          userId: byHandle.get("mia") ?? "user-mia",
          role: "Member",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: false,
          handRaised: false,
        },
      ],
      soundboard: board,
    },
    {
      serverId: "server-voice-quest",
      channelId: "channel-voice-quest-effects",
      title: "Funny Effects",
      topic: "Play quick sounds between stories, not over people.",
      modeLabel: "Play lane",
      speakerLimit: 12,
      screenShareTitle: "Soundboard preview deck",
      participants: [
        {
          userId: byHandle.get("rio") ?? "user-rio",
          role: "Host",
          speaking: true,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: true,
          handRaised: false,
        },
        {
          userId: byHandle.get("zoe") ?? "user-zoe",
          role: "Guide",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: false,
          handRaised: false,
        },
      ],
      soundboard: board,
    },
    {
      serverId: "server-voice-quest",
      channelId: "channel-voice-quest-break",
      title: "Brain Break",
      topic: "A short reset before the next sprint.",
      modeLabel: "Recovery lane",
      speakerLimit: 6,
      screenShareTitle: null,
      participants: [
        {
          userId: byHandle.get("champ") ?? "user-champ",
          role: "Member",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: false,
          handRaised: false,
        },
      ],
      soundboard: board,
    },
  ];
}

function createVideoRooms(users: UserRecord[]): VideoRoomRecord[] {
  const byHandle = new Map(users.map((user) => [user.handle, user.id]));
  const board = createSoundboard();

  return [
    {
      serverId: "server-video-creator",
      channelId: "channel-video-creator-stage",
      title: "Creator Stage",
      topic: "Two-minute hobby spotlights with kind feedback.",
      stageTitle: "Showcase Sprint",
      screenShareTitle: "Sketchbook walkthrough",
      activeSpeakerId: byHandle.get("mia") ?? "user-mia",
      participants: [
        {
          userId: byHandle.get("mia") ?? "user-mia",
          role: "Host",
          speaking: true,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: true,
          handRaised: false,
        },
        {
          userId: byHandle.get("champ") ?? "user-champ",
          role: "Member",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: false,
          handRaised: true,
        },
        {
          userId: byHandle.get("ava") ?? "user-ava",
          role: "Guide",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: false,
          handRaised: false,
        },
        {
          userId: byHandle.get("rio") ?? "user-rio",
          role: "Moderator",
          speaking: false,
          muted: true,
          deafened: false,
          cameraOn: false,
          screenSharing: false,
          handRaised: false,
        },
      ],
      soundboard: board,
    },
    {
      serverId: "server-video-creator",
      channelId: "channel-video-creator-show",
      title: "Show and Tell",
      topic: "Relaxed camera-on sharing with reactions.",
      stageTitle: "Warm-up circle",
      screenShareTitle: null,
      activeSpeakerId: byHandle.get("champ") ?? "user-champ",
      participants: [
        {
          userId: byHandle.get("champ") ?? "user-champ",
          role: "Member",
          speaking: true,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: false,
          handRaised: false,
        },
        {
          userId: byHandle.get("max") ?? "user-max",
          role: "Member",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: false,
          handRaised: false,
        },
      ],
      soundboard: board,
    },
    {
      serverId: "server-video-science",
      channelId: "channel-video-science-lab",
      title: "Lab Live",
      topic: "Guided experiment club with big, readable steps.",
      stageTitle: "Mini experiment stream",
      screenShareTitle: "Volcano diagram slides",
      activeSpeakerId: byHandle.get("ava") ?? "user-ava",
      participants: [
        {
          userId: byHandle.get("ava") ?? "user-ava",
          role: "Guide",
          speaking: true,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: true,
          handRaised: false,
        },
        {
          userId: byHandle.get("emma") ?? "user-emma",
          role: "Moderator",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: false,
          handRaised: false,
        },
        {
          userId: byHandle.get("ben") ?? "user-ben",
          role: "Member",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: false,
          handRaised: true,
        },
      ],
      soundboard: board,
    },
    {
      serverId: "server-video-science",
      channelId: "channel-video-science-share",
      title: "Project Screen",
      topic: "Screenshare reviews for slides, docs, and concepts.",
      stageTitle: "Project critique",
      screenShareTitle: "Solar system slide deck",
      activeSpeakerId: byHandle.get("ben") ?? "user-ben",
      participants: [
        {
          userId: byHandle.get("ben") ?? "user-ben",
          role: "Member",
          speaking: true,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: true,
          handRaised: false,
        },
        {
          userId: byHandle.get("zoe") ?? "user-zoe",
          role: "Guide",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: false,
          handRaised: false,
        },
      ],
      soundboard: board,
    },
  ];
}

function createJournalEntries(users: UserRecord[], legacy: LegacyDatabase | undefined): JournalEntryRecord[] {
  const champId = users.find((user) => user.handle === "champ")?.id ?? users[0]?.id ?? "user-champ";
  const now = Date.now();
  const defaults: JournalEntryRecord[] = [
    {
      id: "journal-1",
      userId: champId,
      title: "Funny moment I want to remember",
      body: "I helped Ben fix a slide typo and we both laughed because the title accidentally said 'Planet Socks'.",
      mood: "Proud",
      createdAt: new Date(now - 2 * 60 * 60_000).toISOString(),
    },
    {
      id: "journal-2",
      userId: champId,
      title: "One thing I handled well today",
      body: "I muted myself during the voice room when the house got loud, then came back and asked my question clearly.",
      mood: "Calm",
      createdAt: new Date(now - 20 * 60 * 60_000).toISOString(),
    },
  ];

  const legacyEntries =
    legacy?.journalEntries?.map((entry, index) => ({
      id: entry.id ?? `journal-migrated-${index + 1}`,
      userId: entry.userId ?? champId,
      title: entry.title ?? "Migrated journal entry",
      body: entry.body ?? entry.content ?? "",
      mood: entry.mood ?? "Curious",
      createdAt: entry.createdAt ?? new Date(now - (index + 1) * 30 * 60_000).toISOString(),
    })) ?? [];

  return [...legacyEntries, ...defaults];
}

function createFriendRequests(users: UserRecord[]): FriendRequestRecord[] {
  const byHandle = new Map(users.map((user) => [user.handle, user.id]));
  const now = Date.now();

  return [
    {
      id: "friend-ava-champ",
      fromUserId: byHandle.get("ava") ?? "user-ava",
      toUserId: byHandle.get("champ") ?? "user-champ",
      status: "accepted",
      createdAt: new Date(now - 7 * 24 * 60 * 60_000).toISOString(),
      respondedAt: new Date(now - 6 * 24 * 60 * 60_000).toISOString(),
    },
    {
      id: "friend-zoe-champ",
      fromUserId: byHandle.get("zoe") ?? "user-zoe",
      toUserId: byHandle.get("champ") ?? "user-champ",
      status: "accepted",
      createdAt: new Date(now - 6 * 24 * 60 * 60_000).toISOString(),
      respondedAt: new Date(now - 5 * 24 * 60 * 60_000).toISOString(),
    },
    {
      id: "friend-max-champ",
      fromUserId: byHandle.get("max") ?? "user-max",
      toUserId: byHandle.get("champ") ?? "user-champ",
      status: "accepted",
      createdAt: new Date(now - 5 * 24 * 60 * 60_000).toISOString(),
      respondedAt: new Date(now - 4 * 24 * 60 * 60_000).toISOString(),
    },
    {
      id: "friend-rio-champ",
      fromUserId: byHandle.get("rio") ?? "user-rio",
      toUserId: byHandle.get("champ") ?? "user-champ",
      status: "accepted",
      createdAt: new Date(now - 4 * 24 * 60 * 60_000).toISOString(),
      respondedAt: new Date(now - 3 * 24 * 60 * 60_000).toISOString(),
    },
    {
      id: "friend-mia-champ",
      fromUserId: byHandle.get("mia") ?? "user-mia",
      toUserId: byHandle.get("champ") ?? "user-champ",
      status: "pending",
      createdAt: new Date(now - 90 * 60_000).toISOString(),
      respondedAt: null,
    },
    {
      id: "friend-champ-emma",
      fromUserId: byHandle.get("champ") ?? "user-champ",
      toUserId: byHandle.get("emma") ?? "user-emma",
      status: "pending",
      createdAt: new Date(now - 45 * 60_000).toISOString(),
      respondedAt: null,
    },
    {
      id: "friend-ben-champ",
      fromUserId: byHandle.get("ben") ?? "user-ben",
      toUserId: byHandle.get("champ") ?? "user-champ",
      status: "removed",
      createdAt: new Date(now - 12 * 24 * 60 * 60_000).toISOString(),
      respondedAt: new Date(now - 2 * 24 * 60 * 60_000).toISOString(),
    },
  ];
}

function createDirectThreads(users: UserRecord[]): DirectThreadRecord[] {
  const byHandle = new Map(users.map((user) => [user.handle, user.id]));
  const now = Date.now();

  return [
    {
      id: "thread-champ-ava",
      userAId: byHandle.get("champ") ?? "user-champ",
      userBId: byHandle.get("ava") ?? "user-ava",
      createdAt: new Date(now - 3 * 24 * 60 * 60_000).toISOString(),
    },
    {
      id: "thread-champ-zoe",
      userAId: byHandle.get("champ") ?? "user-champ",
      userBId: byHandle.get("zoe") ?? "user-zoe",
      createdAt: new Date(now - 2 * 24 * 60 * 60_000).toISOString(),
    },
    {
      id: "thread-champ-max",
      userAId: byHandle.get("champ") ?? "user-champ",
      userBId: byHandle.get("max") ?? "user-max",
      createdAt: new Date(now - 36 * 60 * 60_000).toISOString(),
    },
    {
      id: "thread-champ-rio",
      userAId: byHandle.get("champ") ?? "user-champ",
      userBId: byHandle.get("rio") ?? "user-rio",
      createdAt: new Date(now - 18 * 60 * 60_000).toISOString(),
    },
  ];
}

function createDirectMessages(threads: DirectThreadRecord[], users: UserRecord[]): DirectMessageRecord[] {
  const now = Date.now();
  const byHandle = new Map(users.map((user) => [user.handle, user.id]));
  const threadIdByUsers = new Map(
    threads.map((thread) => [[thread.userAId, thread.userBId].sort().join(":"), thread.id] as const),
  );
  const threadId = (first: string, second: string) =>
    threadIdByUsers.get([byHandle.get(first) ?? first, byHandle.get(second) ?? second].sort().join(":")) ??
    threads[0]?.id ??
    "thread-fallback";

  return [
    {
      id: "dm-1",
      threadId: threadId("champ", "ava"),
      senderId: byHandle.get("ava") ?? "user-ava",
      body: "Jumping into audio in five if you still want to trade presentation notes.",
      createdAt: new Date(now - 38 * 60_000).toISOString(),
      reactions: [{ emoji: "👍", userIds: [byHandle.get("champ") ?? "user-champ"] }],
    },
    {
      id: "dm-2",
      threadId: threadId("champ", "ava"),
      senderId: byHandle.get("champ") ?? "user-champ",
      body: "Yes. I fixed the intro slide and I want a second opinion.",
      createdAt: new Date(now - 31 * 60_000).toISOString(),
      reactions: [{ emoji: "🔥", userIds: [byHandle.get("ava") ?? "user-ava"] }],
    },
    {
      id: "dm-3",
      threadId: threadId("champ", "zoe"),
      senderId: byHandle.get("zoe") ?? "user-zoe",
      body: "Your meme-lab joke actually made my whole bus ride better.",
      createdAt: new Date(now - 3 * 60 * 60_000).toISOString(),
      reactions: [{ emoji: "🎉", userIds: [byHandle.get("champ") ?? "user-champ"] }],
    },
    {
      id: "dm-4",
      threadId: threadId("champ", "max"),
      senderId: byHandle.get("max") ?? "user-max",
      body: "Want a quick audio check later? I need help picking between two game jam names.",
      createdAt: new Date(now - 95 * 60_000).toISOString(),
      reactions: [{ emoji: "😂", userIds: [byHandle.get("champ") ?? "user-champ"] }],
    },
    {
      id: "dm-5",
      threadId: threadId("champ", "rio"),
      senderId: byHandle.get("rio") ?? "user-rio",
      body: "Going live in video in a minute. Join if you want to see the updated logo animation.",
      createdAt: new Date(now - 14 * 60_000).toISOString(),
      reactions: [{ emoji: "❤️", userIds: [byHandle.get("champ") ?? "user-champ"] }],
    },
  ];
}

function createFriendGroups(users: UserRecord[]): FriendGroupRecord[] {
  const byHandle = new Map(users.map((user) => [user.handle, user.id]));
  const now = Date.now();

  return [
    {
      id: "group-studio-squad",
      ownerUserId: byHandle.get("champ") ?? "user-champ",
      name: "Studio Squad",
      memberUserIds: [
        byHandle.get("champ") ?? "user-champ",
        byHandle.get("ava") ?? "user-ava",
        byHandle.get("zoe") ?? "user-zoe",
        byHandle.get("max") ?? "user-max",
      ],
      createdAt: new Date(now - 6 * 24 * 60 * 60_000).toISOString(),
      updatedAt: new Date(now - 28 * 60_000).toISOString(),
    },
  ];
}

function createFriendGroupMessages(groups: FriendGroupRecord[], users: UserRecord[]): FriendGroupMessageRecord[] {
  const byHandle = new Map(users.map((user) => [user.handle, user.id]));
  const groupId = groups[0]?.id ?? "group-studio-squad";
  const now = Date.now();

  return [
    {
      id: "group-msg-1",
      groupId,
      senderId: byHandle.get("ava") ?? "user-ava",
      body: "Team check-in: who can review my science slide intro?",
      createdAt: new Date(now - 26 * 60_000).toISOString(),
      reactions: [{ emoji: "👍", userIds: [byHandle.get("champ") ?? "user-champ"] }],
    },
    {
      id: "group-msg-2",
      groupId,
      senderId: byHandle.get("champ") ?? "user-champ",
      body: "I can. Send it after lunch and I’ll add comments.",
      createdAt: new Date(now - 22 * 60_000).toISOString(),
      reactions: [{ emoji: "🔥", userIds: [byHandle.get("zoe") ?? "user-zoe"] }],
    },
    {
      id: "group-msg-3",
      groupId,
      senderId: byHandle.get("zoe") ?? "user-zoe",
      body: "I’ll check grammar and keep the jokes clean.",
      createdAt: new Date(now - 18 * 60_000).toISOString(),
      reactions: [{ emoji: "😂", userIds: [byHandle.get("max") ?? "user-max"] }],
    },
  ];
}

function createDirectCalls(users: UserRecord[]): DirectCallRecord[] {
  const byHandle = new Map(users.map((user) => [user.handle, user.id]));
  const now = Date.now();

  return [
    {
      id: "call-audio-ava",
      mode: "audio",
      userAId: byHandle.get("champ") ?? "user-champ",
      userBId: byHandle.get("ava") ?? "user-ava",
      title: "Deck polish",
      topic: "Quick audio pass before the next study room.",
      screenShareTitle: "Slide notes sidebar",
      activeSpeakerId: byHandle.get("ava") ?? "user-ava",
      participants: [
        {
          userId: byHandle.get("champ") ?? "user-champ",
          role: "Member",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: false,
          handRaised: false,
        },
        {
          userId: byHandle.get("ava") ?? "user-ava",
          role: "Member",
          speaking: true,
          muted: false,
          deafened: false,
          cameraOn: false,
          screenSharing: true,
          handRaised: false,
        },
      ],
      updatedAt: new Date(now - 7 * 60_000).toISOString(),
    },
    {
      id: "call-video-rio",
      mode: "video",
      userAId: byHandle.get("champ") ?? "user-champ",
      userBId: byHandle.get("rio") ?? "user-rio",
      title: "Creator preview",
      topic: "Private video room for a fast logo and motion pass.",
      screenShareTitle: "Animated logo preview",
      activeSpeakerId: byHandle.get("rio") ?? "user-rio",
      participants: [
        {
          userId: byHandle.get("champ") ?? "user-champ",
          role: "Member",
          speaking: false,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: false,
          handRaised: false,
        },
        {
          userId: byHandle.get("rio") ?? "user-rio",
          role: "Member",
          speaking: true,
          muted: false,
          deafened: false,
          cameraOn: true,
          screenSharing: true,
          handRaised: false,
        },
      ],
      updatedAt: new Date(now - 5 * 60_000).toISOString(),
    },
  ];
}

function createSafetySettings(users: UserRecord[]): SafetySettingsRecord[] {
  const now = new Date().toISOString();

  return users.map((user) => ({
    userId: user.id,
    dmScope: user.id === "user-champ" ? "friends_only" : "friends_and_mutuals",
    safeContentFilter: true,
    quietHoursEnabled: false,
    dailyTimeLimitHours: 2,
    updatedAt: now,
  }));
}

function createDatabaseFromSeeds(legacy?: LegacyDatabase): AppDatabase {
  const now = new Date().toISOString();
  const users = mergeLegacyUsers(defaultSeedUsers(now), legacy?.users);
  const serverData = createServers();
  const { servers, channels } = serverData;
  const journalEntries = createJournalEntries(users, legacy);
  const directThreads = createDirectThreads(users);
  const friendGroups = createFriendGroups(users);
  const friendGroupMessages = createFriendGroupMessages(friendGroups, users);
  const safetySettings = createSafetySettings(users);

  return {
    version: DATABASE_VERSION,
    users,
    sessions: legacy?.sessions ?? [],
    emailVerificationTokens: legacy?.emailVerificationTokens ?? [],
    passwordResetTokens: legacy?.passwordResetTokens ?? [],
    servers,
    channels,
    messages: createMessages(users),
    voiceRooms: createVoiceRooms(users),
    videoRooms: createVideoRooms(users),
    journalEntries,
    journalReflections: [
      {
        id: "reflection-1",
        entryId: journalEntries[0]?.id ?? "journal-1",
        userId: journalEntries[0]?.userId ?? "user-champ",
        tone: "encouraging",
        summary: "You noticed both humor and teamwork, which is exactly the kind of memory that makes confidence stick.",
        prompt: "What made that moment feel easy instead of awkward?",
        createdAt: new Date().toISOString(),
      },
    ],
    safetyReports: [],
    muteBlocks: [],
    friendRequests: createFriendRequests(users),
    directThreads,
    directMessages: createDirectMessages(directThreads, users),
    friendGroups,
    friendGroupMessages,
    directCalls: createDirectCalls(users),
    safetySettings,
    aiJobs: [],
  };
}

function createEmptyDatabase(): AppDatabase {
  return {
    version: DATABASE_VERSION,
    users: [],
    sessions: [],
    emailVerificationTokens: [],
    passwordResetTokens: [],
    servers: [],
    channels: [],
    messages: [],
    voiceRooms: [],
    videoRooms: [],
    journalEntries: [],
    journalReflections: [],
    safetyReports: [],
    muteBlocks: [],
    friendRequests: [],
    directThreads: [],
    directMessages: [],
    friendGroups: [],
    friendGroupMessages: [],
    directCalls: [],
    safetySettings: [],
    aiJobs: [],
  };
}

function isCurrentDatabase(value: unknown): value is AppDatabase {
  return Boolean(
    value &&
      typeof value === "object" &&
      Array.isArray((value as AppDatabase).users) &&
      Array.isArray((value as AppDatabase).servers) &&
      Array.isArray((value as AppDatabase).channels),
  );
}

function normalizeCurrentDatabase(db: AppDatabase): AppDatabase {
  const users = Array.isArray(db.users) ? db.users : [];
  const serverSeeds = createServers();
  const voiceRoomSeeds = createVoiceRooms(users);
  const videoRoomSeeds = createVideoRooms(users);
  const friendRequestSeeds = createFriendRequests(users);
  const directThreadSeeds = createDirectThreads(users);
  const directMessageSeeds = createDirectMessages(directThreadSeeds, users);
  const friendGroupSeeds = createFriendGroups(users);
  const friendGroupMessageSeeds = createFriendGroupMessages(friendGroupSeeds, users);
  const directCallSeeds = createDirectCalls(users);
  const safetySettingsSeeds = createSafetySettings(users);

  return {
    ...db,
    version: DATABASE_VERSION,
    users: users.map((user) => ({
      ...user,
      emailVerifiedAt: user.emailVerifiedAt ?? null,
      isAdmin: user.isAdmin ?? false,
      role: user.role ?? "child",
      ageBand: normalizeAgeBand(user.ageBand),
      presence: user.presence ?? "online",
      currentStatus: user.currentStatus ?? "Exploring SparkyPals",
    })),
    servers: serverSeeds.servers.map((seed) => {
      const existing = db.servers.find((record) => record.id === seed.id);
      return existing ? { ...existing, ...seed } : seed;
    }),
    channels: serverSeeds.channels.map((seed) => {
      const existing = db.channels.find((record) => record.id === seed.id);
      return existing ? { ...existing, ...seed } : seed;
    }),
    messages: Array.isArray(db.messages)
      ? db.messages.map((message) => ({
          ...message,
          replyToMessageId: message.replyToMessageId ?? null,
        }))
      : createMessages(users),
    voiceRooms: voiceRoomSeeds.map((seed) => {
      const existing = db.voiceRooms.find((record) => record.channelId === seed.channelId);
      return existing
        ? {
            ...seed,
            participants: existing.participants,
            screenShareTitle: existing.screenShareTitle,
            soundboard: existing.soundboard?.length ? existing.soundboard : seed.soundboard,
          }
        : seed;
    }),
    videoRooms: videoRoomSeeds.map((seed) => {
      const existing = db.videoRooms.find((record) => record.channelId === seed.channelId);
      return existing
        ? {
            ...seed,
            participants: existing.participants,
            activeSpeakerId: existing.activeSpeakerId,
            screenShareTitle: existing.screenShareTitle,
            soundboard: existing.soundboard?.length ? existing.soundboard : seed.soundboard,
          }
        : seed;
    }),
    journalReflections: Array.isArray(db.journalReflections) ? db.journalReflections : [],
    safetyReports: Array.isArray(db.safetyReports) ? db.safetyReports : [],
    muteBlocks: Array.isArray(db.muteBlocks) ? db.muteBlocks : [],
    friendRequests:
      Array.isArray(db.friendRequests) && db.friendRequests.length
        ? db.friendRequests
        : friendRequestSeeds,
    directThreads:
      Array.isArray(db.directThreads) && db.directThreads.length
        ? db.directThreads
        : directThreadSeeds,
    directMessages:
      Array.isArray(db.directMessages) && db.directMessages.length
        ? db.directMessages.map((message) => ({
            ...message,
            reactions: message.reactions ?? [],
            replyToMessageId: message.replyToMessageId ?? null,
          }))
        : directMessageSeeds,
    friendGroups:
      Array.isArray(db.friendGroups) && db.friendGroups.length
        ? db.friendGroups
        : friendGroupSeeds,
    friendGroupMessages:
      Array.isArray(db.friendGroupMessages) && db.friendGroupMessages.length
        ? db.friendGroupMessages.map((message) => ({
            ...message,
            reactions: message.reactions ?? [],
            replyToMessageId: message.replyToMessageId ?? null,
          }))
        : friendGroupMessageSeeds,
    directCalls:
      Array.isArray(db.directCalls) && db.directCalls.length
        ? db.directCalls
        : directCallSeeds,
    safetySettings:
      Array.isArray(db.safetySettings) && db.safetySettings.length
        ? db.safetySettings
        : safetySettingsSeeds,
    aiJobs: Array.isArray(db.aiJobs) ? db.aiJobs : [],
    emailVerificationTokens: Array.isArray(db.emailVerificationTokens) ? db.emailVerificationTokens : [],
    passwordResetTokens: Array.isArray(db.passwordResetTokens) ? db.passwordResetTokens : [],
    sessions: Array.isArray(db.sessions)
      ? db.sessions.map((session) => ({
          ...session,
          id: isStoredSessionId(session.id) ? session.id : hashSessionToken(session.id),
        }))
      : [],
  };
}

function migrateDatabase(raw: unknown): { database: AppDatabase; changed: boolean } {
  if (isCurrentDatabase(raw)) {
    const normalized = normalizeCurrentDatabase(raw);
    return {
      database: normalized,
      changed: JSON.stringify(raw) !== JSON.stringify(normalized),
    };
  }

  if (raw == null) {
    const database = serverConfig.sampleDataEnabled ? createDatabaseFromSeeds() : createEmptyDatabase();
    return {
      database,
      changed: true,
    };
  }

  return {
    database: createDatabaseFromSeeds((raw ?? {}) as LegacyDatabase),
    changed: true,
  };
}

export async function readDatabase(): Promise<AppDatabase> {
  if (isProduction() && serverConfig.forcePostgresInProduction && !shouldUsePostgresStateStore()) {
    throw new Error("Production requires DATA_BACKEND=postgres with a valid DATABASE_URL.");
  }

  const usePostgres = shouldUsePostgresStateStore();
  const raw = usePostgres ? await readPostgresStoreRaw() : await readFileStoreRaw();
  const { database, changed } = migrateDatabase(raw);

  if (changed) {
    if (usePostgres) {
      await writePostgresStore(database);
    } else {
      await writeFileStore(database);
    }
  }

  return database;
}

export async function updateDatabase<T>(
  updater: (database: AppDatabase) => T | Promise<T>,
): Promise<T> {
  let result: T | undefined;

  writeQueue = writeQueue.then(async () => {
    const db = await readDatabase();
    result = await updater(db);
    if (shouldUsePostgresStateStore()) {
      await writePostgresStore(db);
    } else {
      await writeFileStore(db);
    }
  });

  await writeQueue;
  return result as T;
}

export { formatInitials };
