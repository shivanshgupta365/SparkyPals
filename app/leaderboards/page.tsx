import { LeaderboardsSurface } from "@/components/social/leaderboards-surface";
import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { readDatabase } from "@/lib/app-db";
import { requirePageUser } from "@/lib/session";
import { buildSafetyNotices, getDefaultSurfaceLinks, getLeaderboard } from "@/lib/social";

export default async function LeaderboardsPage() {
  const user = await requirePageUser();
  const db = await readDatabase();
  const surfaceLinks = getDefaultSurfaceLinks(db);

  return (
    <SocialShell
      user={user}
      activeSurface="leaderboards"
      title="Leaderboard"
      subtitle="A playful weekly board for approved activities, teamwork, and kindness."
      surfaceLinks={surfaceLinks}
      utility={
        <UtilityPanel
          surfaceLabel="Leaderboards"
          rules={[
            { id: "leader-rule-1", title: "Opt-in and alias-only", detail: "Boards never expose age, location, contact graphs, or profile links." },
            { id: "leader-rule-2", title: "Daily-capped Sparks", detail: "Messages, time online, journals, and personal goals earn no points." },
          ]}
          notices={buildSafetyNotices("leaderboards")}
        />
      }
    >
      <LeaderboardsSurface initialEntries={getLeaderboard(db)} currentAlias={user.handle} />
    </SocialShell>
  );
}
