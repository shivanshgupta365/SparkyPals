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

export default async function FriendVideoPage(props: {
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

  const call = getDirectCallState(db, user.id, friendId, "video");
  const callWithRtc = {
    ...call,
    rtc: buildRtcSessionForUser({
      scope: "direct-video",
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
      title={`Video with ${friend.name}`}
      subtitle="Private video with camera, share, and direct safety controls kept one step away."
      surfaceLinks={surfaceLinks}
      utility={
        <UtilityPanel
          surfaceLabel="Friends"
          rules={[
            {
              id: "friend-video-rule-1",
              title: "Camera is always your choice",
              detail: "You can stay camera-off and keep the call comfortable.",
            },
            {
              id: "friend-video-rule-2",
              title: "Share only with consent",
              detail: "Do not show private tabs, messages, or personal details on screen share.",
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
