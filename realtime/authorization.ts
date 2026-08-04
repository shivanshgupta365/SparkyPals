export interface RealtimeAuthorizationState {
  directThreads: Array<{ id: string; userAId: string; userBId: string }>;
  friendGroups: Array<{ id: string; ownerUserId: string; memberUserIds: string[] }>;
  clubs: Array<{
    id: string;
    channelNames: string[];
    memberIds: string[];
    approvalState: "pending" | "approved" | "archived";
  }>;
}

export function isAuthorizedRealtimeRoom(
  state: RealtimeAuthorizationState,
  userId: string,
  room: string,
) {
  const separator = room.indexOf(":");
  if (separator < 1 || separator === room.length - 1) return false;
  const kind = room.slice(0, separator);
  const id = room.slice(separator + 1);

  if (kind === "group") {
    return state.friendGroups.some(
      (group) =>
        group.id === id &&
        (group.ownerUserId === userId || group.memberUserIds.includes(userId)),
    );
  }
  if (kind === "thread") {
    return state.directThreads.some(
      (thread) =>
        thread.id === id &&
        (thread.userAId === userId || thread.userBId === userId),
    );
  }
  if (kind === "channel") {
    const channelSeparator = id.indexOf("/");
    if (channelSeparator < 1 || channelSeparator === id.length - 1) return false;
    const clubId = id.slice(0, channelSeparator);
    const channelName = id.slice(channelSeparator + 1);
    return state.clubs.some(
      (club) =>
        club.id === clubId &&
        club.approvalState === "approved" &&
        club.memberIds.includes(userId) &&
        club.channelNames.includes(channelName),
    );
  }

  return false;
}
