import { redirect } from "next/navigation";

import { ChatSurface } from "@/components/social/chat-surface";
import { SocialShell } from "@/components/social/social-shell";
import { UtilityPanel } from "@/components/social/utility-panel";
import { readDatabase } from "@/lib/app-db";
import { requirePageUser } from "@/lib/session";
import {
  buildSafetyNotices,
  buildSurfaceHref,
  getChannelMessages,
  getDefaultSurfaceLinks,
  getMuteBlockState,
  resolveServerContext,
} from "@/lib/social";

export default async function ChatPage(props: {
  params: Promise<{ segments?: string[] }>;
}) {
  const user = await requirePageUser();
  const { segments } = await props.params;
  const [requestedServerId, requestedChannelId] = segments ?? [];
  const db = await readDatabase();
  const surfaceLinks = getDefaultSurfaceLinks(db);
  const context = resolveServerContext(db, "chat", requestedServerId, requestedChannelId);

  if (
    requestedServerId !== context.server.id ||
    requestedChannelId !== context.channel.id
  ) {
    redirect(buildSurfaceHref("chat", context.server.id, context.channel.id));
  }

  return (
    <SocialShell
      user={user}
      activeSurface="chat"
      title="Chat Servers"
      subtitle="Layered channel communities with visible safety actions and a calmer reading rhythm."
      surfaceLinks={surfaceLinks}
      servers={context.servers}
      selectedServerId={context.server.id}
      channels={context.channels}
      selectedChannelId={context.channel.id}
      utility={
        <UtilityPanel
          surfaceLabel="Chat"
          rules={context.server.rules}
          notices={buildSafetyNotices("chat")}
        />
      }
    >
      <ChatSurface
        currentUser={user}
        server={context.server}
        channel={context.channel}
        initialMessages={getChannelMessages(db, user.id, context.channel.id)}
        initialSafetyState={getMuteBlockState(db, user.id)}
      />
    </SocialShell>
  );
}
