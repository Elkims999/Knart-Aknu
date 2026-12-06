export type AccountStatus = 'active' | 'disabled';
export type PresenceState = 'online' | 'away' | 'offline';
export type ConversationType = 'direct' | 'group' | 'self';
export type MessageType = 'text' | 'image' | 'file' | 'voice' | 'music' | 'system';
export type DeliveryStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
export type FilterTab = 'all' | 'unread' | 'mentions';

export interface UserPrivacySettings {
  presenceVisibility: 'everyone' | 'contacts' | 'nobody';
  profileVisibility: 'everyone' | 'contacts';
  readReceipts: boolean;
  typingIndicators: boolean;
  allowUnknownRequests: boolean;
}

export interface NotificationPreferences {
  enabled: boolean;
  showPreviews: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  mutedConversationIds: string[];
}

export interface UserProfile {
  uid: string;
  kntsCode: string;
  displayName: string;
  email: string;
  about: string;
  avatarKey: string;
  presence: PresenceState;
  lastSeenAt: string;
  createdAt: string;
  privacy: UserPrivacySettings;
  notifications: NotificationPreferences;
  blockedUids: string[];
}

export interface AttachmentPayload {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  durationSec?: number;
  lyrics?: string;
  modelUsed?: 'lyria-3-clip-preview' | 'lyria-3-pro-preview';
  prompt?: string;
}

export interface MessageReaction {
  emoji: string;
  userIds: string[];
}

export interface ChatMessage {
  id: string;
  clientMessageId: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  type: MessageType;
  text: string;
  attachment?: AttachmentPayload;
  replyToId?: string;
  replyToSnippet?: string;
  replyToSender?: string;
  mentions: string[];
  reactions: MessageReaction[];
  status: DeliveryStatus;
  readBy: string[];
  createdAt: string;
  editedAt?: string;
  deletedAt?: string;
  pinned?: boolean;
}

export interface ConversationParticipant {
  uid: string;
  kntsCode: string;
  displayName: string;
  avatarKey: string;
  presence: PresenceState;
  lastSeenAt: string;
  role: 'admin' | 'member';
}

export interface ConversationSummary {
  id: string;
  type: ConversationType;
  title: string;
  subtitle?: string;
  avatarKey: string;
  groupAvatarKeys?: string[];
  participantIds: string[];
  participants: ConversationParticipant[];
  adminIds: string[];
  unreadCount: number;
  mentionCount: number;
  pinned: boolean;
  archived: boolean;
  muted: boolean;
  hasSubtleDot?: boolean;
  lastMessageAt: string;
  lastMessagePreview: string;
  draft: string;
  typingUserIds: string[];
  wallpaper?: 'glass' | 'ocean' | 'mist' | 'midnight';
}

export interface ContactRequest {
  id: string;
  senderUid: string;
  senderKntsCode: string;
  senderName: string;
  senderAvatarKey: string;
  receiverUid: string;
  receiverKntsCode: string;
  receiverName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface SafetyReport {
  id: string;
  reporterUid: string;
  reportedUid?: string;
  conversationId?: string;
  messageId?: string;
  category: string;
  description: string;
  createdAt: string;
  status: 'submitted';
}

export interface SavedSpaceItem {
  id: string;
  uid: string;
  type: 'note' | 'link' | 'image' | 'file' | 'voice' | 'music';
  title: string;
  text: string;
  attachment?: AttachmentPayload;
  pinned: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BootstrapPayload {
  user: UserProfile;
  availableAccounts: Array<{
    uid: string;
    kntsCode: string;
    displayName: string;
    email: string;
    avatarKey: string;
  }>;
  conversations: ConversationSummary[];
  messagesByConversation: Record<string, ChatMessage[]>;
  contactRequests: ContactRequest[];
  savedItems: SavedSpaceItem[];
  reportsCount: number;
}
