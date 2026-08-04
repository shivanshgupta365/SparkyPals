import { redirect } from "next/navigation";

import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { VoiceSurface } from "@/components/social/voice-surface";
import { readDatabase } from "@/lib/app-db";
import { buildRtcSessionForUser } from "@/lib/server/rtc";
import { requirePageUser } from "@/lib/session";
import {
  buildSafetyNotices,
  buildSurfaceHref,
  getDefaultSurfaceLinks,
  getVoiceRoomState,
  resolveServerContext,
} from "@/lib/social";

export default async function VoicePage(props: {
  params: Promise<{ segments?: string[] }>;
}) {
  const user = await requirePageUser();
  const { segments } = await props.params;
  const [requestedServerId, requestedChannelId] = segments ?? [];
  const db = await readDatabase();
  const surfaceLinks = getDefaultSurfaceLinks(db);
  const context = resolveServerContext(db, "voice", requestedServerId, requestedChannelId);

  if (
    requestedServerId !== context.server.id ||
    requestedChannelId !== context.channel.id
  ) {
    redirect(buildSurfaceHref("voice", context.server.id, context.channel.id));
  }

  const room = getVoiceRoomState(db, user.id, context.channel.id);
  const roomWithRtc = {
    ...room,
    rtc: buildRtcSessionForUser({
      scope: "voice",
      user,
      channelId: context.channel.id,
      joined: room.isJoined,
    }),
  };

  return (
    <SocialShell
      user={user}
      activeSurface="voice"
      title="Voice Servers"
      subtitle="Voice rooms, sharing controls, and safe soundboard tools built for both desktop and phone."
      surfaceLinks={surfaceLinks}
      servers={context.servers}
      selectedServerId={context.server.id}
      channels={context.channels}
      selectedChannelId={context.channel.id}
      utility={
        <UtilityPanel
          surfaceLabel="Voice"
          rules={context.server.rules}
          notices={buildSafetyNotices("voice")}
        />
      }
    >
      <VoiceSurface server={context.server} room={roomWithRtc} />
    </SocialShell>
  );
}
