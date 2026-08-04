import { SafetySurface } from "@/components/social/safety-surface";
import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { readDatabase } from "@/lib/app-db";
import { requirePageUser } from "@/lib/session";
import {
  buildSafetyNotices,
  getBlockedAccounts,
  getDefaultSurfaceLinks,
  getSafetySettings,
} from "@/lib/social";

export default async function SafetyRoutePage() {
  const user = await requirePageUser();
  const db = await readDatabase();
  const surfaceLinks = getDefaultSurfaceLinks(db);

  return (
    <SocialShell
      user={user}
      activeSurface="safety"
      title="Safety Center"
      subtitle="Manage who can contact you and what content filters are active."
      surfaceLinks={surfaceLinks}
      utility={
        <UtilityPanel
          surfaceLabel="Safety"
          rules={[
            {
              id: "safety-rule-1",
              title: "Boundary changes are immediate",
              detail: "DM scope and content filtering update across chat and direct threads.",
            },
            {
              id: "safety-rule-2",
              title: "Block controls are reversible",
              detail: "You can unblock a user anytime from the blocked account panel.",
            },
          ]}
          notices={buildSafetyNotices("safety")}
        />
      }
    >
      <SafetySurface
        initialSettings={getSafetySettings(db, user.id)}
        initialBlockedAccounts={getBlockedAccounts(db, user.id)}
      />
    </SocialShell>
  );
}
