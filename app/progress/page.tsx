import { ProgressSurface } from "@/components/social/progress-surface";
import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { requirePageUser } from "@/lib/session";
import { buildSafetyNotices } from "@/lib/social";
import type { AppSurface } from "@/types/dashboard";

const surfaceLinks: Record<AppSurface, string> = {
  home: "/home",
  chat: "/chat",
  friends: "/friends",
  voice: "/voice",
  video: "/video",
  journal: "/journal",
  progress: "/progress",
  leaderboards: "/leaderboards",
  safety: "/safety",
  profile: "/profile",
};

export default async function ProgressPage() {
  const user = await requirePageUser();

  return (
    <SocialShell
      user={user}
      activeSurface="progress"
      title="My Progress"
      subtitle="Private goals, gentle streaks, and milestones that move at your pace."
      surfaceLinks={surfaceLinks}
      utility={
        <UtilityPanel
          surfaceLabel="Progress"
          rules={[
            { id: "progress-rule-1", title: "Goals stay private", detail: "Goal titles, notes, and completion history live only in the desktop vault." },
            { id: "progress-rule-2", title: "No rank pressure", detail: "Completing a personal goal never changes your shared leaderboard score." },
          ]}
          notices={buildSafetyNotices("progress")}
        />
      }
    >
      <ProgressSurface user={user} />
    </SocialShell>
  );
}
