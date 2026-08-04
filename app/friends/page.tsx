import { FriendsSurface } from "@/components/social/friends-surface";
import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { readDatabase } from "@/lib/app-db";
import { requirePageUser } from "@/lib/session";
import {
  buildSafetyNotices,
  getActiveDirectCalls,
  getDefaultSurfaceLinks,
  getDirectThreads,
  getFriendProfiles,
  getFriendRequestsForUser,
} from "@/lib/social";

export default async function FriendsPage() {
  const user = await requirePageUser();
  const db = await readDatabase();
  const surfaceLinks = getDefaultSurfaceLinks(db);

  return (
    <SocialShell
      user={user}
      activeSurface="friends"
      title="Friends"
      subtitle="Requests, direct chats, and one-to-one calls stay in a single trusted surface."
      surfaceLinks={surfaceLinks}
      utility={
        <UtilityPanel
          surfaceLabel="Friends"
          rules={[
            {
              id: "friends-rule-1",
              title: "Direct spaces require both sides",
              detail: "Private chat, audio, and video open only after a request is accepted.",
            },
            {
              id: "friends-rule-2",
              title: "You can reverse connections",
              detail: "Report, block, or remove a connection without leaving the surface.",
            },
          ]}
          notices={buildSafetyNotices("friends")}
        />
      }
    >
      <FriendsSurface
        initialProfiles={getFriendProfiles(db, user.id)}
        initialRequests={getFriendRequestsForUser(db, user.id)}
        initialThreads={getDirectThreads(db, user.id)}
        initialCalls={getActiveDirectCalls(db, user.id)}
      />
    </SocialShell>
  );
}
