import type { NetworkConversationDescriptor } from "@sparkypals/contracts";

export interface NetworkConversationTarget {
  descriptor: NetworkConversationDescriptor;
  conversationId: string;
  title: string;
  channelName: string | null;
  avatarInitials: string;
  avatarColor: string;
  memberCount: number;
  relationshipId?: string;
}
