import { redirect } from "next/navigation";

import { FriendCallSurface } from "@/components/social/friend-call-surface";
import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { readDatabase } from "@/lib/app-db";
import { buildRtcSessionForUser } from "@/lib/server/rtc";
import { requirePageUser } from "@/lib/session";
import {
  buildSafetyNotices,
  getDefaultSurfaceLinks,
  getDirectCallState,
  getFriendProfileById,
} from "@/lib/social";

export default async function FriendAudioPage(props: {
  params: Promise<{ friendId: string }>;
}) {
  const user = await requirePageUser();
  const { friendId } = await props.params;
  const db = await readDatabase();
  const surfaceLinks = getDefaultSurfaceLinks(db);
  const friend = getFriendProfileById(db, user.id, friendId);

  if (friend.friendshipStatus !== "accepted") {
    redirect(surfaceLinks.friends);
  }

  const call = getDirectCallState(db, user.id, friendId, "audio");
  const callWithRtc = {
    ...call,
    rtc: buildRtcSessionForUser({
      scope: "direct-audio",
      user,
      userAId: user.id,
      userBId: friendId,
      joined: call.isJoined,
    }),
  };

  return (
    <SocialShell
      user={user}
      activeSurface="friends"
      title={`Audio with ${friend.name}`}
      subtitle="One-to-one audio with clear mute, share, and safety controls."
      surfaceLinks={surfaceLinks}
      utility={
        <UtilityPanel
          surfaceLabel="Friends"
          rules={[
            {
              id: "friend-audio-rule-1",
              title: "Direct audio stays friend-only",
              detail: "Audio rooms open only between accepted friends.",
            },
            {
              id: "friend-audio-rule-2",
              title: "Screen sharing stays intentional",
              detail: "Only share what you mean to show in a private room.",
            },
          ]}
          notices={buildSafetyNotices("friends")}
        />
      }
    >
      <FriendCallSurface initialCall={callWithRtc} />
    </SocialShell>
  );
}
