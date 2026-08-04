import { SocialShell } from "@/components/social/social-shell";
import { JournalSurface } from "@/components/social/journal-surface";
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

export default async function JournalPage() {
  const user = await requirePageUser();

  return (
    <SocialShell
      user={user}
      activeSurface="journal"
      title="Journal"
      subtitle="A private, encrypted writing space that lives in the desktop app."
      surfaceLinks={surfaceLinks}
      utility={
        <UtilityPanel
          surfaceLabel="Journal"
          rules={[
            { id: "journal-rule-1", title: "Local-only by default", detail: "This website never loads journal titles, bodies, or drafts." },
            { id: "journal-rule-2", title: "Nex prompts stay offline", detail: "Prompts can support reflection without uploading your words." },
          ]}
          notices={buildSafetyNotices("journal")}
        />
      }
    >
      <JournalSurface user={user} />
    </SocialShell>
  );
}
