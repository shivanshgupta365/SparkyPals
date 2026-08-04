"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { CornerUpLeft, Flag, Mic, MonitorPlay, SendHorizonal, ShieldBan, X } from "lucide-react";

import { AvatarBadge, Eyebrow, Panel } from "@/components/social/primitives";
import { formatRelativeTime } from "@/lib/time";
import { getPresenceLabel } from "@/lib/social";
import { cn } from "@/lib/utils";
import type { DirectThread, FriendProfile } from "@/types/dashboard";

const QUICK_REACTIONS = ["👍", "😂", "❤️", "🔥", "🎉"] as const;

export function FriendChatSurface({
  thread: initialThread,
}: {
  thread: DirectThread;
}) {
  const [thread, setThread] = useState(initialThread);
  const [composer, setComposer] = useState("");
  const [replyToMessageId, setReplyToMessageId] = useState<string | null>(null);
  const [messageActionsId, setMessageActionsId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setThread(initialThread);
  }, [initialThread]);

  const scrollLatest = useEffectEvent(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  });

  useEffect(() => {
    scrollLatest();
  }, [thread.messages]);

  async function sendMessage() {
    const body = composer.trim();
    if (!body) {
      return;
    }

    const optimistic = {
      id: `optimistic-${Date.now()}`,
      threadId: thread.id,
      senderId: "self",
      senderName: "You",
      senderHandle: "you",
      avatarInitials: "Y",
      avatarColor: "linear-gradient(135deg,#4f46e5,#22d3ee)",
      body,
      createdAt: new Date().toISOString(),
      reactions: [],
      replyToMessageId,
      replyPreview: replyToMessageId
        ? (() => {
            const parent = thread.messages.find((message) => message.id === replyToMessageId);
            return parent
              ? { authorName: parent.senderName, bodySnippet: parent.body.slice(0, 96) }
              : null;
          })()
        : null,
      pending: true,
    };

    setComposer("");
    setFeedback(null);
    setThread((current) => ({ ...current, messages: [...current.messages, optimistic] }));

    try {
      const response = await fetch(`/api/friends/threads/${thread.friend.userId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, replyToMessageId }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        thread?: DirectThread;
        error?: string;
      };

      if (!response.ok || !payload.thread) {
        throw new Error(payload.error ?? "Could not send message.");
      }

      setThread(payload.thread);
      setReplyToMessageId(null);
    } catch (error) {
      setThread((current) => ({
        ...current,
        messages: current.messages.filter((message) => message.id !== optimistic.id),
      }));
      setComposer(body);
      setFeedback(error instanceof Error ? error.message : "Could not send message.");
    }
  }

  async function toggleReaction(messageId: string, emoji: string) {
    const response = await fetch(`/api/friends/threads/${thread.friend.userId}/messages/reactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, emoji }),
    });

    if (!response.ok) {
      setFeedback("Could not update reaction.");
      return;
    }

    setThread((current) => ({
      ...current,
      messages: current.messages.map((message) => {
        if (message.id !== messageId) {
          return message;
        }
        const existing = message.reactions?.find((reaction) => reaction.emoji === emoji);
        const next = existing
          ? (message.reactions ?? [])
              .map((reaction) =>
                reaction.emoji === emoji
                  ? {
                      ...reaction,
                      reacted: !reaction.reacted,
                      count: reaction.reacted ? reaction.count - 1 : reaction.count + 1,
                    }
                  : reaction,
              )
              .filter((reaction) => reaction.count > 0)
          : [...(message.reactions ?? []), { emoji, count: 1, reacted: true }];
        return { ...message, reactions: next };
      }),
    }));
  }

  function startLongPress(messageId: string) {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      return;
    }
    longPressTimer.current = setTimeout(() => setMessageActionsId(messageId), 420);
  }

  function clearLongPress() {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  async function reportFriend(friend: FriendProfile) {
    const response = await fetch("/api/safety/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "user",
        targetId: friend.userId,
        reason: "Direct friend report",
        details: `Reported from direct thread with ${friend.handle}`,
      }),
    });

    setFeedback(response.ok ? "Report sent to the moderation queue." : "Could not send report.");
  }

  async function blockFriend(friend: FriendProfile) {
    const response = await fetch("/api/safety/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId: friend.userId }),
    });

    setFeedback(response.ok ? `${friend.name} has been blocked in your private spaces.` : "Could not block friend.");
  }

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <AvatarBadge initials={thread.friend.avatarInitials} color={thread.friend.avatarColor} size="lg" />
            <div>
              <Eyebrow>Direct chat</Eyebrow>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-white">
                {thread.friend.name}
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                {getPresenceLabel(thread.friend.presence)} • {thread.friend.currentStatus}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={thread.friend.hrefs.audio} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white">
              <Mic className="h-4 w-4" />
              Audio
            </Link>
            <Link href={thread.friend.hrefs.video} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white">
              <MonitorPlay className="h-4 w-4" />
              Video
            </Link>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel className="overflow-hidden p-0">
          <div ref={listRef} className="max-h-[640px] space-y-4 overflow-y-auto px-5 py-5">
            {thread.messages.length ? (
              thread.messages.map((message) => {
                const isSelf = message.senderId !== thread.friend.userId;

                return (
                  <article
                    key={message.id}
                    className={`group rounded-[26px] border p-4 ${isSelf ? "border-cyan-300/25 bg-cyan-300/10" : "border-white/8 bg-white/[0.04]"}`}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      setMessageActionsId(message.id);
                    }}
                    onTouchStart={() => startLongPress(message.id)}
                    onTouchEnd={clearLongPress}
                    onTouchCancel={clearLongPress}
                  >
                    <div className="flex items-start gap-3">
                      <AvatarBadge initials={message.avatarInitials} color={message.avatarColor} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-white">{message.senderName}</p>
                          <span className="text-xs text-slate-400">@{message.senderHandle}</span>
                          <span className="text-xs text-slate-500">{formatRelativeTime(message.createdAt)}</span>
                        </div>
                        {message.replyPreview ? (
                          <div className="mt-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-300">
                            <p className="font-semibold text-slate-200">{message.replyPreview.authorName}</p>
                            <p className="line-clamp-1">{message.replyPreview.bodySnippet}</p>
                          </div>
                        ) : null}
                        <p className="mt-3 text-sm leading-7 text-slate-200">{message.body}</p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {(message.reactions ?? []).map((reaction) => (
                            <span
                              key={`${message.id}-${reaction.emoji}`}
                              className={cn(
                                "rounded-full border px-2.5 py-1 text-xs font-semibold",
                                reaction.reacted
                                  ? "border-cyan-300/30 bg-cyan-300/10 text-cyan-100"
                                  : "border-white/12 bg-white/[0.05] text-slate-300",
                              )}
                            >
                              {reaction.emoji} {reaction.count}
                            </span>
                          ))}
                        </div>
                        <div
                          className={cn(
                            "mt-3 hidden flex-wrap items-center gap-2 md:group-hover:flex",
                            messageActionsId === message.id && "flex",
                          )}
                        >
                          {QUICK_REACTIONS.map((emoji) => (
                            <button
                              key={`${message.id}-quick-${emoji}`}
                              type="button"
                              onClick={() => void toggleReaction(message.id, emoji)}
                              className="rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              {emoji}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setReplyToMessageId(message.id);
                              setMessageActionsId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-cyan-300/25 bg-cyan-300/12 px-2.5 py-1 text-xs font-semibold text-cyan-100"
                          >
                            <CornerUpLeft className="h-3.5 w-3.5" />
                            Reply
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="rounded-[24px] border border-white/8 bg-white/[0.04] p-4 text-sm text-slate-300">
                No messages yet. Say hi and start the thread.
              </div>
            )}
          </div>

          <div className="border-t border-white/10 px-5 py-5">
            {feedback ? (
              <div className="mb-4 rounded-[20px] border border-cyan-300/15 bg-cyan-300/10 px-4 py-3 text-sm text-cyan-100">
                {feedback}
              </div>
            ) : null}

            <div className="rounded-[26px] border border-white/10 bg-white/[0.04] p-3">
              {replyToMessageId ? (
                <div className="mb-3 flex items-start justify-between gap-3 rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-xs text-cyan-100">
                  <div>
                    <p className="font-semibold">
                      Replying to{" "}
                      {thread.messages.find((message) => message.id === replyToMessageId)?.senderName ?? "message"}
                    </p>
                    <p className="line-clamp-1 text-cyan-50/90">
                      {thread.messages.find((message) => message.id === replyToMessageId)?.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyToMessageId(null)}
                    className="rounded-lg border border-cyan-200/20 p-1 text-cyan-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}
              <textarea
                value={composer}
                onChange={(event) => setComposer(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                className="min-h-28 w-full resize-none bg-transparent text-sm leading-7 text-white outline-none placeholder:text-slate-500"
                placeholder={`Message ${thread.friend.name}...`}
              />
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(135deg,#4f46e5,#22d3ee)] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(79,70,229,0.28)]"
                >
                  <SendHorizonal className="h-4 w-4" />
                  Send
                </button>
              </div>
            </div>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <Eyebrow>Friend profile</Eyebrow>
            <div className="mt-4 rounded-[24px] border border-white/8 bg-white/[0.04] p-4">
              <p className="text-sm font-semibold text-white">{thread.friend.name}</p>
              <p className="mt-2 text-sm leading-6 text-slate-300">{thread.friend.currentStatus}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {thread.friend.mutualSpaces.map((space) => (
                  <span key={space} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200">
                    {space}
                  </span>
                ))}
              </div>
            </div>
          </Panel>

          <Panel>
            <Eyebrow>Safety</Eyebrow>
            <div className="mt-4 space-y-3">
              <button
                type="button"
                onClick={() => void reportFriend(thread.friend)}
                className="flex w-full items-center gap-3 rounded-[22px] border border-white/8 bg-white/[0.04] px-4 py-3 text-left text-sm font-semibold text-white"
              >
                <Flag className="h-4 w-4 text-cyan-300" />
                Report
              </button>
              <button
                type="button"
                onClick={() => void blockFriend(thread.friend)}
                className="flex w-full items-center gap-3 rounded-[22px] border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-left text-sm font-semibold text-rose-100"
              >
                <ShieldBan className="h-4 w-4" />
                Block friend
              </button>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
