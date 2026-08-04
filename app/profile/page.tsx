import { ProfileSurface } from "@/components/social/profile-surface";
import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { readDatabase } from "@/lib/app-db";
import { requirePageUser } from "@/lib/session";
import { buildProfileViewModel, buildSafetyNotices, getDefaultSurfaceLinks } from "@/lib/social";

export default async function ProfilePage() {
  const user = await requirePageUser();
  const db = await readDatabase();
  const surfaceLinks = getDefaultSurfaceLinks(db);

  return (
    <SocialShell
      user={user}
      activeSurface="profile"
      title="My Profile"
      subtitle="View your Sparky Score, badges, and account settings."
      surfaceLinks={surfaceLinks}
      utility={
        <UtilityPanel
          surfaceLabel="Profile"
          rules={[
            {
              id: "profile-rule-1",
              title: "Handles are stable",
              detail: "Handles stay fixed to reduce impersonation risk across surfaces.",
            },
            {
              id: "profile-rule-2",
              title: "Account changes are transparent",
              detail: "Profile updates apply immediately to chat, voice, and video identities.",
            },
          ]}
          notices={buildSafetyNotices("profile")}
        />
      }
    >
      <ProfileSurface initialProfile={buildProfileViewModel(db, user.id)} />
    </SocialShell>
  );
}
