import type { NetworkConversationDescriptor } from "@sparkypals/contracts";

interface RelationshipRecord {
  id: string;
  requesterId: string;
  recipientId: string;
  status: "pending" | "approved" | "rejected" | "blocked";
}

interface ClubRecord {
  id: string;
  name: string;
  channelNames: string[];
  memberIds: string[];
  approvalState: "pending" | "approved" | "archived";
}

export interface AuthorizedNetworkConversation {
  roomId: string;
  conversationId: string;
  title: string;
  channelName: string | null;
  memberIds: string[];
}

export function resolveNetworkConversation(
  state: { relationships: RelationshipRecord[]; clubs: ClubRecord[] },
  userId: string,
  descriptor: NetworkConversationDescriptor,
): AuthorizedNetworkConversation | null {
  if (descriptor.kind === "direct") {
    const relationship = state.relationships.find(
      (candidate) =>
        candidate.status === "approved"
        && ((candidate.requesterId === userId && candidate.recipientId === descriptor.peerId)
          || (candidate.recipientId === userId && candidate.requesterId === descriptor.peerId)),
    );
    if (!relationship) return null;
    return {
      roomId: `network:direct:${relationship.id}`,
      conversationId: `direct:${relationship.id}`,
      title: "Direct conversation",
      channelName: null,
      memberIds: [relationship.requesterId, relationship.recipientId],
    };
  }

  const club = state.clubs.find(
    (candidate) =>
      candidate.id === descriptor.clubId
      && candidate.approvalState === "approved"
      && candidate.memberIds.includes(userId)
      && candidate.channelNames.includes(descriptor.channelName),
  );
  if (!club) return null;
  return {
    roomId: `network:club:${club.id}:${descriptor.channelName}`,
    conversationId: `club:${club.id}:${descriptor.channelName}`,
    title: club.name,
    channelName: descriptor.channelName,
    memberIds: club.memberIds,
  };
}
