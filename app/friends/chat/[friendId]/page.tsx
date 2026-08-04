import { redirect } from "next/navigation";

import { FriendChatSurface } from "@/components/social/friend-chat-surface";
import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { readDatabase } from "@/lib/app-db";
import { requirePageUser } from "@/lib/session";
import {
  buildSafetyNotices,
  getDefaultSurfaceLinks,
  getDirectThread,
  getFriendProfileById,
} from "@/lib/social";

export default async function FriendChatPage(props: {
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

  return (
    <SocialShell
      user={user}
      activeSurface="friends"
      title={`Chat with ${friend.name}`}
      subtitle="Direct messaging stays private, readable, and attached to clear safety actions."
      surfaceLinks={surfaceLinks}
      utility={
        <UtilityPanel
          surfaceLabel="Friends"
          rules={[
            {
              id: "friend-chat-rule-1",
              title: "Only accepted friends can message here",
              detail: "Direct threads stay locked until both people agree to connect.",
            },
            {
              id: "friend-chat-rule-2",
              title: "Block and report stay visible",
              detail: "Personal chat headers keep safety actions close to the conversation.",
            },
          ]}
          notices={buildSafetyNotices("friends")}
        />
      }
    >
      <FriendChatSurface thread={getDirectThread(db, user.id, friendId)} />
    </SocialShell>
  );
}
