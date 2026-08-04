import { redirect } from "next/navigation";

import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { VideoSurface } from "@/components/social/video-surface";
import { readDatabase } from "@/lib/app-db";
import { buildRtcSessionForUser } from "@/lib/server/rtc";
import { requirePageUser } from "@/lib/session";
import {
  buildSafetyNotices,
  buildSurfaceHref,
  getDefaultSurfaceLinks,
  getVideoRoomState,
  resolveServerContext,
} from "@/lib/social";

export default async function VideoPage(props: {
  params: Promise<{ segments?: string[] }>;
}) {
  const user = await requirePageUser();
  const { segments } = await props.params;
  const [requestedServerId, requestedChannelId] = segments ?? [];
  const db = await readDatabase();
  const surfaceLinks = getDefaultSurfaceLinks(db);
  const context = resolveServerContext(db, "video", requestedServerId, requestedChannelId);

  if (
    requestedServerId !== context.server.id ||
    requestedChannelId !== context.channel.id
  ) {
    redirect(buildSurfaceHref("video", context.server.id, context.channel.id));
  }

  const room = getVideoRoomState(db, user.id, context.channel.id);
  const roomWithRtc = {
    ...room,
    rtc: buildRtcSessionForUser({
      scope: "video",
      user,
      channelId: context.channel.id,
      joined: room.isJoined,
    }),
  };

  return (
    <SocialShell
      user={user}
      activeSurface="video"
      title="Video Servers"
      subtitle="Stage-led rooms, grid views, and sharing controls with a premium child-safe visual tone."
      surfaceLinks={surfaceLinks}
      servers={context.servers}
      selectedServerId={context.server.id}
      channels={context.channels}
      selectedChannelId={context.channel.id}
      utility={
        <UtilityPanel
          surfaceLabel="Video"
          rules={context.server.rules}
          notices={buildSafetyNotices("video")}
        />
      }
    >
      <VideoSurface server={context.server} room={roomWithRtc} />
    </SocialShell>
  );
}
