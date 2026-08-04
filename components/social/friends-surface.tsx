"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  Check,
  MessageCircleMore,
  Mic,
  MonitorPlay,
  Search,
  SendHorizonal,
  UserMinus,
  UsersRound,
  X,
  Plus,
} from "lucide-react";

import { AvatarBadge, Panel } from "@/components/social/primitives";
import { formatRelativeTime } from "@/lib/time";
import { getPresenceLabel } from "@/lib/social";
import { cn } from "@/lib/utils";
import type {
  DirectCallState,
  DirectThread,
  FriendGroup,
  FriendGroupThread,
  FriendProfile,
  FriendRequest,
} from "@/types/dashboard";

type FriendFilter = "online" | "all" | "pending";

export function FriendsSurface({
  initialProfiles,
  initialRequests,
  initialThreads,
  initialCalls,
}: {
  initialProfiles: FriendProfile[];
  initialRequests: FriendRequest[];
  initialThreads: DirectThread[];
  initialCalls: DirectCallState[];
}) {
  const [profiles, setProfiles] = useState(initialProfiles);
  const [requests, setRequests] = useState(initialRequests);
  const [threads, setThreads] = useState(initialThreads);
  const [groups, setGroups] = useState<FriendGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeGroupThread, setActiveGroupThread] = useState<FriendGroupThread | null>(null);
  const [groupComposer, setGroupComposer] = useState("");
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupSelection, setGroupSelection] = useState<string[]>([]);
  const [activeFilter, setActiveFilter] = useState<FriendFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedFriendId, setSelectedFriendId] = useState(
    initialProfiles.find((friend) => friend.friendshipStatus === "accepted")?.userId ??
      initialRequests[0]?.friend.userId ??
      initialProfiles[0]?.userId ??
      "",
  );
  const [composer, setComposer] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const activeCallCount = initialCalls.length;

  useEffect(() => {
    void fetchGroups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const acceptedFriends = useMemo(
    () => profiles.filter((friend) => friend.friendshipStatus === "accepted"),
    [profiles],
  );

  const incomingRequests = useMemo(
    () => requests.filter((request) => request.direction === "incoming"),
    [requests],
  );

  const listRows = useMemo(() => {
    if (activeFilter === "pending") {
      return incomingRequests.map((request) => request.friend);
    }

    const source =
      activeFilter === "online"
        ? acceptedFriends.filter((friend) => friend.presence !== "idle")
        : acceptedFriends;

    const trimmedQuery = query.trim().toLowerCase();
    if (!trimmedQuery) {
      return source;
    }

    return source.filter((friend) => {
      const label = `${friend.name} ${friend.handle}`.toLowerCase();
      return label.includes(trimmedQuery);
    });
  }, [activeFilter, acceptedFriends, incomingRequests, query]);

  const selectedFriend =
    profiles.find((friend) => friend.userId === selectedFriendId) ??
    requests.find((request) => request.friend.userId === selectedFriendId)?.friend ??
    listRows[0] ??
    acceptedFriends[0] ??
    null;

  const selectedThread =
    threads.find((thread) => thread.friend.userId === selectedFriend?.userId) ??
    (selectedFriend
      ? {
          id: `thread-${selectedFriend.userId}`,
          friend: selectedFriend,
          messages: [],
          unreadCount: 0,
          lastMessageAt: new Date().toISOString(),
        }
      : null);

  async function fetchGroups() {
    const response = await fetch("/api/friends/groups");
    if (!response.ok) {
      return;
    }
    const payload = (await response.json().catch(() => ({}))) as { groups?: FriendGroup[] };
    const nextGroups = payload.groups ?? [];
    setGroups(nextGroups);
    if (!activeGroupId && nextGroups.length) {
      void openGroup(nextGroups[0].id);
    }
  }

  async function openGroup(groupId: string) {
    setActiveGroupId(groupId);
    setSelectedFriendId("");
    const response = await fetch(`/api/friends/groups/${groupId}/thread`);
    const payload = (await response.json().catch(() => ({}))) as {
      thread?: FriendGroupThread;
      error?: string;
    };

    if (!response.ok || !payload.thread) {
      setFeedback(payload.error ?? "Could not open group.");
      return;
    }

    setActiveGroupThread(payload.thread);
  }

  async function createGroup() {
    const response = await fetch("/api/friends/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: groupName, memberUserIds: groupSelection }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      groups?: FriendGroup[];
      error?: string;
    };

    if (!response.ok) {
      setFeedback(payload.error ?? "Could not create group.");
      return;
    }

    setGroups(payload.groups ?? []);
    setShowCreateGroup(false);
    setGroupName("");
    setGroupSelection([]);
    if ((payload.groups ?? []).length) {
      void openGroup(payload.groups![0].id);
    }
  }

  async function sendGroupMessage() {
    if (!activeGroupId) {
      return;
    }
    const body = groupComposer.trim();
    if (!body) {
      return;
    }

    const response = await fetch(`/api/friends/groups/${activeGroupId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      thread?: FriendGroupThread;
      error?: string;
    };

    if (!response.ok || !payload.thread) {
      setFeedback(payload.error ?? "Could not send group message.");
      return;
    }

    setGroupComposer("");
    setActiveGroupThread(payload.thread);
    await fetchGroups();
  }

  async function refreshFriends() {
    const [profilesResponse, requestsResponse] = await Promise.all([
      fetch("/api/friends"),
      fetch("/api/friends/requests"),
    ]);

    if (profilesResponse.ok) {
      const payload = (await profilesResponse.json()) as { friends?: FriendProfile[] };
      setProfiles(payload.friends ?? []);
    }

    if (requestsResponse.ok) {
      const payload = (await requestsResponse.json()) as { requests?: FriendRequest[] };
      setRequests(payload.requests ?? []);
    }
  }

  async function updateRequest(requestId: string, action: "accept" | "decline") {
    setBusyId(requestId);
    setFeedback(null);

    try {
      const response = await fetch(`/api/friends/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Could not update request.");
      }

      await refreshFriends();
      setFeedback(action === "accept" ? "Friend request accepted." : "Friend request declined.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Could not update request.");
    } finally {
      setBusyId(null);
    }
  }

  async function sendMessage() {
    if (!selectedFriend || selectedFriend.friendshipStatus !== "accepted") {
      return;
    }

    const body = composer.trim();
    if (!body) {
      return;
    }

    setComposer("");
    setFeedback(null);

    try {
      const response = await fetch(`/api/friends/threads/${selectedFriend.userId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        thread?: DirectThread;
        error?: string;
      };

      if (!response.ok || !payload.thread) {
        throw new Error(payload.error ?? "Could not send message.");
      }

      setThreads((current) => {
        const others = current.filter((thread) => thread.id !== payload.thread!.id);
        return [...others, payload.thread!];
      });
    } catch (error) {
      setComposer(body);
      setFeedback(error instanceof Error ? error.message : "Could not send message.");
    }
  }

  async function removeFriend(target: FriendProfile) {
    setBusyId(target.userId);
    setFeedback(null);

    try {
      const response = await fetch("/api/safety/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: target.userId }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Could not remove friend.");
      }

      await refreshFriends();
      setFeedback(`${target.name} was removed from your direct list.`);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Could not remove friend.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3 pb-24 lg:pb-0">
      {feedback ? (
        <div className="rounded-[16px] border border-cyan-300/20 bg-cyan-300/10 px-3 py-2 text-sm text-cyan-100">
          {feedback}
        </div>
      ) : null}

      <div className="rounded-[16px] border border-white/10 bg-white/[0.04] px-3 py-2 text-xs uppercase tracking-[0.2em] text-slate-400">
        {acceptedFriends.length} friends • {incomingRequests.length} pending • {activeCallCount} active calls
      </div>

      <div className="grid gap-3 xl:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)_280px]">
        <Panel className="p-0">
          <div className="border-b border-white/10 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-slate-400">Find friends</p>
            <div className="mt-3 flex items-center gap-2 rounded-[14px] border border-white/12 bg-white/[0.05] px-3 py-2">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search your friends..."
                className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {[
                { id: "online", label: "Online" },
                { id: "all", label: "All Friends" },
                { id: "pending", label: `Pending (${incomingRequests.length})` },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveFilter(item.id as FriendFilter)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold",
                    activeFilter === item.id
                      ? "border-emerald-300/30 bg-emerald-300/14 text-emerald-100"
                      : "border-white/12 bg-white/[0.05] text-slate-300",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[calc(100vh-330px)] space-y-2 overflow-y-auto px-3 py-3">
            {listRows.map((friend) => (
              <button
                key={friend.userId}
                type="button"
                onClick={() => {
                  setSelectedFriendId(friend.userId);
                  setActiveGroupId(null);
                }}
                className={cn(
                  "flex w-full items-center gap-3 rounded-[14px] border px-3 py-2 text-left transition",
                  selectedFriendId === friend.userId
                    ? "border-cyan-300/30 bg-cyan-300/12"
                    : "border-transparent bg-transparent hover:border-white/10 hover:bg-white/[0.05]",
                )}
              >
                <AvatarBadge initials={friend.avatarInitials} color={friend.avatarColor} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{friend.name}</p>
                  <p className="truncate text-xs text-slate-400">@{friend.handle}</p>
                </div>
              </button>
            ))}
            {!listRows.length ? (
              <div className="rounded-[14px] border border-white/10 bg-white/[0.04] px-3 py-3 text-sm text-slate-300">
                No friends matched your filter.
              </div>
            ) : null}

            <div className="mt-4 border-t border-white/10 pt-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Groups</p>
                <button
                  type="button"
                  onClick={() => setShowCreateGroup((current) => !current)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                >
                  <Plus className="h-3 w-3" />
                  Create
                </button>
              </div>

              {showCreateGroup ? (
                <div className="mb-3 rounded-[14px] border border-white/10 bg-white/[0.04] p-3">
                  <input
                    value={groupName}
                    onChange={(event) => setGroupName(event.target.value)}
                    placeholder="Group name"
                    className="w-full rounded-[10px] border border-white/12 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-500"
                  />
                  <p className="mt-2 text-[11px] text-slate-400">Select up to 9 friends (10 members total with you).</p>
                  <div className="mt-2 max-h-24 space-y-1 overflow-y-auto">
                    {acceptedFriends.map((friend) => (
                      <label key={`group-select-${friend.userId}`} className="flex items-center gap-2 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={groupSelection.includes(friend.userId)}
                          onChange={(event) => {
                            setGroupSelection((current) => {
                              if (event.target.checked) {
                                if (current.length >= 9) {
                                  return current;
                                }
                                return [...current, friend.userId];
                              }
                              return current.filter((id) => id !== friend.userId);
                            });
                          }}
                        />
                        {friend.name}
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void createGroup()}
                    className="mt-3 w-full rounded-full bg-[linear-gradient(135deg,#2dc8d7,#4e84ff)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Create group
                  </button>
                </div>
              ) : null}

              <div className="space-y-2">
                {groups.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => void openGroup(group.id)}
                    className={cn(
                      "w-full rounded-[14px] border px-3 py-2 text-left",
                      activeGroupId === group.id
                        ? "border-cyan-300/30 bg-cyan-300/10"
                        : "border-white/10 bg-white/[0.03]",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <UsersRound className="h-4 w-4 text-cyan-200" />
                      <p className="truncate text-sm font-semibold text-white">{group.name}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {group.memberCount} members • {formatRelativeTime(group.lastMessageAt)}
                    </p>
                  </button>
                ))}
                {!groups.length ? (
                  <p className="text-xs text-slate-500">No groups yet. Create one with your friends.</p>
                ) : null}
              </div>
            </div>
          </div>
        </Panel>

        <Panel className="p-0">
          {activeGroupId ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-full border border-cyan-300/25 bg-cyan-300/10">
                    <UsersRound className="h-5 w-5 text-cyan-100" />
                  </div>
                  <div>
                    <p className="text-[1.35rem] font-semibold tracking-[-0.03em] text-white">
                      {activeGroupThread?.group.name ?? groups.find((entry) => entry.id === activeGroupId)?.name ?? "Group"}
                    </p>
                    <p className="text-sm text-slate-400">
                      {activeGroupThread?.group.memberCount ?? groups.find((entry) => entry.id === activeGroupId)?.memberCount ?? 0} members
                    </p>
                  </div>
                </div>
              </div>
              <div className="max-h-[calc(100vh-420px)] min-h-[390px] space-y-3 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(35,173,225,0.08),transparent_36%)] px-4 py-4">
                {activeGroupThread?.messages.length ? (
                  activeGroupThread.messages.map((message) => {
                    return (
                      <div key={message.id} className="flex justify-start">
                        <div
                          className="max-w-[82%] rounded-[16px] border border-white/10 bg-white/[0.08] px-4 py-3 text-slate-100"
                        >
                          {message.replyPreview ? (
                            <div className="mb-2 rounded-lg border border-white/20 bg-black/15 px-2 py-1 text-xs">
                              <p className="font-semibold">{message.replyPreview.authorName}</p>
                              <p className="line-clamp-1">{message.replyPreview.bodySnippet}</p>
                            </div>
                          ) : null}
                          <p className="text-sm leading-7">{message.body}</p>
                          <p className="mt-2 text-xs text-slate-400">
                            {formatRelativeTime(message.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-[16px] border border-white/10 bg-white/[0.04] p-4 text-sm text-slate-300">
                    Start the group conversation.
                  </div>
                )}
              </div>
              <div className="border-t border-white/10 px-4 py-4">
                <div className="flex items-center gap-3 rounded-[16px] border border-white/10 bg-white/[0.05] p-3">
                  <input
                    value={groupComposer}
                    onChange={(event) => setGroupComposer(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void sendGroupMessage();
                      }
                    }}
                    placeholder="Message your group..."
                    className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => void sendGroupMessage()}
                    className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(135deg,#2dc8d7,#4e84ff)] px-4 py-2 text-sm font-semibold text-white"
                  >
                    Send
                    <SendHorizonal className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          ) : selectedFriend ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4">
                <div className="flex items-center gap-3">
                  <AvatarBadge initials={selectedFriend.avatarInitials} color={selectedFriend.avatarColor} />
                  <div>
                    <p className="text-[1.7rem] font-semibold tracking-[-0.03em] text-white">
                      {selectedFriend.name}
                    </p>
                    <p className="text-sm text-slate-400">@{selectedFriend.handle}</p>
                  </div>
                </div>
                {selectedFriend.friendshipStatus === "accepted" ? (
                  <div className="flex gap-2">
                    <Link href={selectedFriend.hrefs.audio} className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 text-sm font-semibold text-slate-100">
                      <Mic className="h-4 w-4 text-emerald-300" />
                      Call
                    </Link>
                    <Link href={selectedFriend.hrefs.video} className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 text-sm font-semibold text-slate-100">
                      <MonitorPlay className="h-4 w-4 text-fuchsia-300" />
                      Video
                    </Link>
                  </div>
                ) : null}
              </div>

              <div className="max-h-[calc(100vh-420px)] min-h-[390px] space-y-3 overflow-y-auto bg-[radial-gradient(circle_at_top,rgba(35,173,225,0.08),transparent_36%)] px-4 py-4">
                {activeFilter === "pending" ? (
                  incomingRequests.length ? (
                    incomingRequests.map((request) => (
                      <div key={request.id} className="rounded-[16px] border border-white/10 bg-white/[0.05] p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-white">{request.friend.name}</p>
                            <p className="mt-1 text-xs text-slate-400">
                              {formatRelativeTime(request.createdAt)}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === request.id}
                              onClick={() => void updateRequest(request.id, "accept")}
                              className="inline-flex items-center gap-1 rounded-full bg-[linear-gradient(135deg,#3ad2ff,#5a63ff)] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={busyId === request.id}
                              onClick={() => void updateRequest(request.id, "decline")}
                              className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-slate-200"
                            >
                              <X className="h-3.5 w-3.5" />
                              Decline
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-[16px] border border-white/10 bg-white/[0.04] p-4 text-sm text-slate-300">
                      No incoming requests right now.
                    </div>
                  )
                ) : selectedThread ? (
                  <>
                    <div className="grid place-items-center py-5 text-center">
                      <AvatarBadge initials={selectedFriend.avatarInitials} color={selectedFriend.avatarColor} size="lg" />
                      <p className="mt-3 text-[1.8rem] font-semibold tracking-[-0.03em] text-white">{selectedFriend.name}</p>
                      <p className="text-sm text-slate-400">
                        {selectedThread.messages.length ? "You are now friends!" : "Start your private chat."}
                      </p>
                    </div>
                    {selectedThread.messages.map((message) => {
                      const isSelf = message.senderId !== selectedFriend.userId;
                      return (
                        <div key={message.id} className={cn("flex", isSelf ? "justify-end" : "justify-start")}>
                          <div
                            className={cn(
                              "max-w-[82%] rounded-[16px] border px-4 py-3",
                              isSelf
                                ? "border-cyan-300/30 bg-[linear-gradient(135deg,#4f63ff,#56beff)] text-white"
                                : "border-white/10 bg-white/[0.08] text-slate-100",
                            )}
                          >
                            {message.replyPreview ? (
                              <div className="mb-2 rounded-lg border border-white/20 bg-black/15 px-2 py-1 text-xs">
                                <p className="font-semibold">{message.replyPreview.authorName}</p>
                                <p className="line-clamp-1">{message.replyPreview.bodySnippet}</p>
                              </div>
                            ) : null}
                            <p className="text-sm leading-7">{message.body}</p>
                            <p className={cn("mt-2 text-xs", isSelf ? "text-white/80" : "text-slate-400")}>
                              {formatRelativeTime(message.createdAt)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </>
                ) : null}
              </div>

              {selectedFriend.friendshipStatus === "accepted" ? (
                <div className="border-t border-white/10 px-4 py-4">
                  <div className="flex items-center gap-3 rounded-[16px] border border-white/10 bg-white/[0.05] p-3">
                    <input
                      value={composer}
                      onChange={(event) => setComposer(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void sendMessage();
                        }
                      }}
                      placeholder={`Message @${selectedFriend.handle}...`}
                      className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      onClick={() => void sendMessage()}
                      className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(135deg,#2dc8d7,#4e84ff)] px-4 py-2 text-sm font-semibold text-white"
                    >
                      Send
                      <SendHorizonal className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className="p-5 text-sm text-slate-300">Select a friend or group to open chat.</div>
          )}
        </Panel>

        <Panel className="hidden p-0 2xl:block">
          {activeGroupId && activeGroupThread ? (
            <div className="px-4 py-4">
              <p className="text-[1.7rem] font-semibold tracking-[-0.03em] text-white">{activeGroupThread.group.name}</p>
              <p className="text-sm text-slate-400">{activeGroupThread.group.memberCount} members</p>
              <div className="mt-4 rounded-[16px] border border-white/10 bg-white/[0.05] p-3">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Members</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeGroupThread.group.members.map((member) => (
                    <span key={member.userId} className="rounded-[10px] border border-white/12 bg-white/[0.06] px-2 py-1 text-xs text-slate-200">
                      {member.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : selectedFriend ? (
            <>
              <div className="h-28 bg-[linear-gradient(135deg,#ff4ec2,#8356ff)]" />
              <div className="px-4 pb-4">
                <div className="-mt-8">
                  <AvatarBadge initials={selectedFriend.avatarInitials} color={selectedFriend.avatarColor} size="lg" />
                </div>
                <p className="mt-3 text-[1.7rem] font-semibold tracking-[-0.03em] text-white">{selectedFriend.name}</p>
                <p className="text-sm text-slate-400">@{selectedFriend.handle}</p>
                <span className="mt-3 inline-flex rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-200">
                  Kindness captain
                </span>

                <div className="mt-4 rounded-[16px] border border-white/10 bg-white/[0.05] p-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Mutual servers ({selectedFriend.mutualSpaces.length})</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedFriend.mutualSpaces.map((space) => (
                      <span key={space} className="rounded-[10px] border border-white/12 bg-white/[0.06] px-2 py-1 text-xs text-slate-200">
                        {space}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-300">{getPresenceLabel(selectedFriend.presence)}</p>

                {selectedFriend.friendshipStatus === "accepted" ? (
                  <button
                    type="button"
                    disabled={busyId === selectedFriend.userId}
                    onClick={() => void removeFriend(selectedFriend)}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[14px] border border-rose-300/30 bg-rose-400/14 px-4 py-2.5 text-sm font-semibold text-rose-100"
                  >
                    <UserMinus className="h-4 w-4" />
                    Remove Friend
                  </button>
                ) : null}

                {selectedFriend.friendshipStatus === "accepted" ? (
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <Link href={selectedFriend.hrefs.chat} className="inline-flex items-center justify-center rounded-[12px] border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-slate-100">
                      <MessageCircleMore className="h-3.5 w-3.5" />
                    </Link>
                    <Link href={selectedFriend.hrefs.audio} className="inline-flex items-center justify-center rounded-[12px] border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-slate-100">
                      <Mic className="h-3.5 w-3.5" />
                    </Link>
                    <Link href={selectedFriend.hrefs.video} className="inline-flex items-center justify-center rounded-[12px] border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-slate-100">
                      <MonitorPlay className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <div className="p-5 text-sm text-slate-300">No selected friend.</div>
          )}
        </Panel>
      </div>
    </div>
  );
}
