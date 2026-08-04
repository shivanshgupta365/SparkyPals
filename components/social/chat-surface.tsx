"use client";

import { useEffect, useEffectEvent, useRef, useState, useTransition } from "react";

import { CornerUpLeft, Flag, MicOff, SendHorizonal, ShieldBan, Sparkles, X } from "lucide-react";

import { AvatarBadge, Meter, Panel } from "@/components/social/primitives";
import { formatRelativeTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { AuthUser, ChannelSummary, Message, MuteBlockState, ServerSummary } from "@/types/dashboard";

const QUICK_REACTIONS = ["👍", "😂", "❤️", "🔥", "🎉"] as const;

export function ChatSurface({
  currentUser,
  server,
  channel,
  initialMessages,
  initialSafetyState,
}: {
  currentUser: AuthUser;
  server: ServerSummary;
  channel: ChannelSummary;
  initialMessages: Message[];
  initialSafetyState: MuteBlockState;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [safetyState, setSafetyState] = useState(initialSafetyState);
  const [composer, setComposer] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [messageActionsId, setMessageActionsId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const listRef = useRef<HTMLDivElement | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    setSafetyState(initialSafetyState);
  }, [initialSafetyState]);

  const scrollLatest = useEffectEvent(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  });

  const refreshMessages = useEffectEvent(async () => {
    try {
      const response = await fetch(`/api/messages?channelId=${encodeURIComponent(channel.id)}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as { messages?: Message[] };
      if (payload.messages) {
        setMessages((current) => {
          const pending = current.filter((entry) => entry.pending);
          const nextIds = new Set(payload.messages!.map((entry) => entry.id));
          const stillPending = pending.filter((entry) => !nextIds.has(entry.id));
          return [...payload.messages!, ...stillPending];
        });
      }
    } catch {
      // ignore polling failures, next interval will retry
    }
  });

  useEffect(() => {
    scrollLatest();
  }, [messages]);

  useEffect(() => {
    void refreshMessages();
    const timer = setInterval(() => {
      void refreshMessages();
    }, 2000);

    return () => clearInterval(timer);
  }, [channel.id]);

  const visibleMessages = messages.filter(
    (message) => !safetyState.blockedUserIds.includes(message.userId),
  );
  const threadHighlights = [...visibleMessages]
    .sort(
      (left, right) =>
        right.reactions.reduce((sum, reaction) => sum + reaction.count, 0) -
        left.reactions.reduce((sum, reaction) => sum + reaction.count, 0),
    )
    .slice(0, 3);

  async function sendMessage() {
    const body = composer.trim();
    if (!body) {
      return;
    }

    const optimisticMessage: Message = {
      id: `optimistic-${Date.now()}`,
      channelId: channel.id,
      userId: currentUser.id,
      authorName: currentUser.name,
      authorHandle: currentUser.handle,
      authorRole: "Member",
      avatarInitials: currentUser.avatarInitials,
      avatarColor: currentUser.avatarColor,
      body,
      createdAt: new Date().toISOString(),
      reactions: [],
      replyToMessageId: replyTo?.id ?? null,
      replyPreview: replyTo
        ? { authorName: replyTo.authorName, bodySnippet: replyTo.body.slice(0, 96) }
        : null,
      pending: true,
    };

    setComposer("");
    setFeedback(null);
    setMessages((current) => [...current, optimisticMessage]);

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId: channel.id, body, replyToMessageId: replyTo?.id ?? null }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        message?: Message;
        error?: string;
      };

      if (!response.ok || !payload.message) {
        throw new Error(payload.error ?? "Unable to send message.");
      }

      setMessages((current) =>
        current.map((message) => (message.id === optimisticMessage.id ? payload.message! : message)),
      );
      setReplyTo(null);
    } catch (error) {
      setMessages((current) => current.filter((message) => message.id !== optimisticMessage.id));
      setComposer(body);
      setFeedback(error instanceof Error ? error.message : "Unable to send message.");
    }
  }

  async function toggleReaction(messageId: string, emoji: string) {
    const response = await fetch("/api/messages/reactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, emoji }),
    });

    if (!response.ok) {
      setFeedback("Could not update reaction.");
      return;
    }

    setMessages((current) =>
      current.map((message) => {
        if (message.id !== messageId) {
          return message;
        }

        const existing = message.reactions.find((reaction) => reaction.emoji === emoji);
        const nextReactions = existing
          ? message.reactions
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
          : [...message.reactions, { emoji, count: 1, reacted: true }];

        return { ...message, reactions: nextReactions };
      }),
    );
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

  async function postSafetyAction(
    endpoint: "/api/safety/mutes" | "/api/safety/blocks",
    targetUserId: string,
    successLabel: string,
  ) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUserId }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      state?: MuteBlockState;
      error?: string;
    };

    if (!response.ok || !payload.state) {
      setFeedback(payload.error ?? "Safety action failed.");
      return;
    }

    setSafetyState(payload.state);
    setFeedback(successLabel);
  }

  async function reportMessage(messageId: string) {
    const response = await fetch("/api/safety/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "message",
        targetId: messageId,
        reason: "Needs moderator review",
        details: `Reported from #${channel.name}`,
      }),
    });

    if (!response.ok) {
      setFeedback("Report failed. Try again.");
      return;
    }

    setFeedback("Report sent to the moderation queue.");
  }

  return (
    <div className="space-y-3 pb-24 lg:pb-0">
      <div className="grid gap-3 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel className="overflow-hidden p-0">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">{server.name}</p>
              <h2 className="mt-1 text-[2rem] font-semibold tracking-[-0.04em] text-white"># {channel.name}</h2>
            </div>
            <div className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs font-semibold text-cyan-100">
              Responsive composer + moderation hooks
            </div>
          </div>

          <div ref={listRef} className="max-h-[calc(100vh-360px)] space-y-3 overflow-y-auto px-4 py-4">
            {visibleMessages.map((message, index) => {
              const isCurrentUser = message.userId === currentUser.id;
              const isMuted = safetyState.mutedUserIds.includes(message.userId);
              const accentBorder =
                index % 3 === 0
                  ? "border-cyan-300/28"
                  : index % 3 === 1
                    ? "border-fuchsia-300/24"
                    : "border-amber-300/22";

              return (
                <article
                  key={message.id}
                  className={cn(
                    "group rounded-[22px] border p-4 transition",
                    isCurrentUser
                      ? "border-cyan-300/35 bg-cyan-300/11"
                      : `bg-white/[0.03] ${accentBorder}`,
                    isMuted && "opacity-65",
                  )}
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
                        <p className="text-lg font-semibold tracking-[-0.02em] text-white">{message.authorName}</p>
                        <span className="text-sm text-slate-400">@{message.authorHandle}</span>
                        <span className="text-xs text-slate-500">{formatRelativeTime(message.createdAt)}</span>
                      </div>
                      {message.replyPreview ? (
                        <div className="mt-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-300">
                          <p className="font-semibold text-slate-200">{message.replyPreview.authorName}</p>
                          <p className="line-clamp-1">{message.replyPreview.bodySnippet}</p>
                        </div>
                      ) : null}
                      <p className="mt-3 text-base leading-7 text-slate-100">{message.body}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {message.reactions.map((reaction) => (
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
                            key={`${message.id}-${emoji}`}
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
                            setReplyTo(message);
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

                  {!isCurrentUser ? (
                    <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-white/10 pt-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                      <button
                        type="button"
                        onClick={() => reportMessage(message.id)}
                        className="inline-flex items-center gap-1.5 hover:text-white"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        Report
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          startTransition(() =>
                            postSafetyAction("/api/safety/mutes", message.userId, "Mute list updated."),
                          )
                        }
                        className="inline-flex items-center gap-1.5 hover:text-white"
                      >
                        <MicOff className="h-3.5 w-3.5" />
                        {isMuted ? "Unmute" : "Mute"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          startTransition(() =>
                            postSafetyAction(
                              "/api/safety/blocks",
                              message.userId,
                              "That account is now blocked and moved to Safety > Blocked Accounts.",
                            ),
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-rose-200 hover:text-rose-100"
                      >
                        <ShieldBan className="h-3.5 w-3.5" />
                        {safetyState.blockedUserIds.includes(message.userId) ? "Unblock" : "Block"}
                      </button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>

          <div className="border-t border-white/10 px-4 py-4">
            {feedback ? (
              <div className="mb-3 rounded-[16px] border border-cyan-300/15 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100">
                {feedback}
              </div>
            ) : null}

            <div className="rounded-[20px] border border-white/10 bg-white/[0.03] p-3">
              {replyTo ? (
                <div className="mb-3 flex items-start justify-between gap-3 rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-xs text-cyan-100">
                  <div>
                    <p className="font-semibold">Replying to {replyTo.authorName}</p>
                    <p className="line-clamp-1 text-cyan-50/90">{replyTo.body}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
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
                className="min-h-20 w-full resize-none bg-transparent text-sm leading-7 text-white outline-none placeholder:text-slate-500"
                placeholder="Write something funny, helpful, or encouraging..."
              />
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/12 px-3 py-1 text-xs font-semibold text-emerald-100">
                  <Sparkles className="h-3.5 w-3.5" />
                  Friendly-first tone
                </div>
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(135deg,#6d78ff,#3ad2ff)] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_14px_32px_rgba(84,115,255,0.34)]"
                >
                  Send message
                  <SendHorizonal className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </Panel>

        <div className="space-y-3">
          <Panel>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-slate-400">Thread highlights</p>
            <div className="mt-4 space-y-3">
              {threadHighlights.map((message) => (
                <div key={`thread-${message.id}`} className="rounded-[20px] border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center gap-2">
                    <AvatarBadge initials={message.avatarInitials} color={message.avatarColor} size="sm" />
                    <p className="text-base font-semibold tracking-[-0.02em] text-white">{message.authorName}</p>
                  </div>
                  <p className="mt-3 text-sm leading-7 text-slate-100">{message.body}</p>
                  <p className="mt-3 text-xs uppercase tracking-[0.2em] text-slate-500">
                    {message.reactions.reduce((sum, reaction) => sum + reaction.count, 0)} reactions
                  </p>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="border-cyan-300/24 bg-[linear-gradient(180deg,rgba(10,19,48,0.96),rgba(7,14,35,0.95))]">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-cyan-300">Live moderation</p>
            <p className="mt-4 text-sm leading-7 text-slate-200">
              Quick report, mute, and block actions live directly inside each message card. Blocked users disappear
              from the feed instantly, muted users stay visible but softened.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.18em] text-slate-500">
                  <span>Kindness energy</span>
                  <span>{currentUser.kindnessScore}</span>
                </div>
                <Meter value={currentUser.kindnessScore} ariaLabel="Kindness energy" />
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.18em] text-slate-500">
                  <span>Humor</span>
                  <span>{currentUser.funnyScore}</span>
                </div>
                <Meter
                  value={currentUser.funnyScore}
                  ariaLabel="Humor"
                  fillClassName="bg-[linear-gradient(90deg,#bef264,#22c55e)]"
                />
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
