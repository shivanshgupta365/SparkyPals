import { HomeSurface } from "@/components/social/home-surface";
import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { readDatabase } from "@/lib/app-db";
import { requirePageUser } from "@/lib/session";
import {
  buildSafetyNotices,
  getAcceptedFriends,
  getActiveDirectCalls,
  getDefaultSurfaceLinks,
  getDirectThreads,
  getFriendRequestsForUser,
} from "@/lib/social";
import type { HomeDashboardViewModel } from "@/types/dashboard";

export default async function HomePage() {
  const user = await requirePageUser();
  const db = await readDatabase();
  const surfaceLinks = getDefaultSurfaceLinks(db);
  const acceptedFriends = getAcceptedFriends(db, user.id);
  const friendRequests = getFriendRequestsForUser(db, user.id);
  const directThreads = getDirectThreads(db, user.id);
  const activeCalls = getActiveDirectCalls(db, user.id);

  const model: HomeDashboardViewModel = {
    greeting: {
      name: user.name,
      eyebrow: "Your clubhouse is ready",
      message: "Pick up a mission, say hi to a friend, or take a quiet journal break. You choose the pace.",
    },
    progress: {
      label: "Level 7 · Bright Builder",
      current: Math.max(10, Math.round(user.activityScore)),
      target: 100,
      streakDays: user.streakDays,
    },
    continuationItems: [
      {
        id: "continue-chat",
        label: "Chat",
        title: directThreads[0]?.friend.name ? `Share one win with ${directThreads[0].friend.name}` : "Team up and share one win",
        detail: directThreads[0]?.messages.at(-1)?.body ?? "Catch up with your most active room and leave one kind reply.",
        href: directThreads[0]?.friend.hrefs.chat ?? surfaceLinks.chat,
      },
      {
        id: "continue-club",
        label: "Clubs",
        title: "Galaxy Giggles",
        detail: `${acceptedFriends.filter((friend) => friend.presence !== "idle").length} friends are active across your clubs.`,
        href: surfaceLinks.chat,
      },
      {
        id: "continue-journal",
        label: "Journal",
        title: `${user.streakDays}-day streak`,
        detail: "Save a win, a thought, or something worth remembering tomorrow.",
        href: surfaceLinks.journal,
      },
    ],
    friends: acceptedFriends.filter((friend) => friend.presence !== "idle"),
    requests: friendRequests.filter((request) => request.direction === "incoming").length,
    activeCalls,
    launches: [
      { id: "launch-chat", label: "Chat", detail: "Catch up in a club", href: surfaceLinks.chat, icon: "chat", tone: "cyan" },
      { id: "launch-friends", label: "Friends", detail: "See who is around", href: surfaceLinks.friends, icon: "friends", tone: "coral" },
      { id: "launch-voice", label: "Voice", detail: "Join an audio room", href: surfaceLinks.voice, icon: "voice", tone: "yellow" },
      { id: "launch-video", label: "Video", detail: "Step onto a stage", href: surfaceLinks.video, icon: "video", tone: "mint" },
      { id: "launch-journal", label: "Journal", detail: "Write in private", href: surfaceLinks.journal, icon: "journal", tone: "violet" },
      { id: "launch-progress", label: "Progress", detail: "Badges and streaks", href: surfaceLinks.leaderboards, icon: "leaderboards", tone: "cyan" },
    ],
  };

  return (
    <SocialShell
      user={user}
      activeSurface="home"
      title="Nex Neighborhood"
      subtitle="Your trusted circle, club activity, and private conversations in one calm place."
      surfaceLinks={surfaceLinks}
      utility={<UtilityPanel surfaceLabel="Home" rules={[{ id: "home-rule-1", title: "Your pace matters", detail: "Choose the people and activities that feel right for you." }]} notices={buildSafetyNotices("home")} />}
    >
      <HomeSurface model={model} />
    </SocialShell>
  );
}
