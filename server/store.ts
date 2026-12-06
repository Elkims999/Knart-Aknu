import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  AttachmentPayload,
  BootstrapPayload,
  ChatMessage,
  ContactRequest,
  ConversationSummary,
  ConversationType,
  MessageType,
  SafetyReport,
  SavedSpaceItem,
  UserProfile,
} from '../src/types/chat.ts';

interface StoredConversation {
  id: string;
  type: ConversationType;
  title: string;
  subtitle?: string;
  avatarKey: string;
  groupAvatarKeys?: string[];
  participantIds: string[];
  adminIds: string[];
  hasSubtleDot?: boolean;
  lastMessageAt: string;
  lastMessagePreview: string;
  ownerUid?: string; // set for self-space
}

interface UserConversationMeta {
  unreadCount: number;
  mentionCount: number;
  pinned: boolean;
  archived: boolean;
  muted: boolean;
  draft: string;
  wallpaper?: 'glass' | 'ocean' | 'mist' | 'midnight';
}

interface DatabaseSchema {
  users: Record<string, UserProfile>;
  kntsIndex: Record<string, string>; // UPPERCASE KNTS code -> uid
  conversations: Record<string, StoredConversation>;
  userConversationMeta: Record<string, Record<string, UserConversationMeta>>;
  messages: Record<string, ChatMessage[]>;
  contactRequests: ContactRequest[];
  savedItems: Record<string, SavedSpaceItem[]>;
  reports: SafetyReport[];
  usedKntsCodes: string[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'knts-db.json');

// Rate limiter store for KNTS code lookup (in-memory per IP/uid)
const lookupRateMap = new Map<string, number[]>();

export function checkLookupRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 20;
  const hits = (lookupRateMap.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= maxRequests) {
    const oldest = hits[0] ?? now;
    return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - oldest)) / 1000) };
  }
  hits.push(now);
  lookupRateMap.set(key, hits);
  return { allowed: true, retryAfterSec: 0 };
}

export function validateKntsCode(raw: string): { valid: boolean; normalized: string } {
  const normalized = raw.trim().toUpperCase();
  const valid = /^KNTS\d{6}$/.test(normalized);
  return { valid, normalized };
}

function allocateUniqueKntsCode(db: DatabaseSchema): string {
  const used = new Set(db.usedKntsCodes);
  for (let attempt = 0; attempt < 200; attempt++) {
    const digits = crypto.randomInt(100000, 1000000).toString();
    const candidate = `KNTS${digits}`;
    if (!used.has(candidate) && !db.kntsIndex[candidate]) {
      db.usedKntsCodes.push(candidate);
      return candidate;
    }
  }
  throw new Error('Unable to allocate unique KNTS code after retries.');
}

function makeDefaultUser(
  uid: string,
  kntsCode: string,
  displayName: string,
  email: string,
  avatarKey: string,
  about: string,
  presence: 'online' | 'away' | 'offline' = 'online',
): UserProfile {
  const now = new Date().toISOString();
  return {
    uid,
    kntsCode,
    displayName,
    email,
    about,
    avatarKey,
    presence,
    lastSeenAt: now,
    createdAt: now,
    privacy: {
      presenceVisibility: 'everyone',
      profileVisibility: 'everyone',
      readReceipts: true,
      typingIndicators: true,
      allowUnknownRequests: true,
    },
    notifications: {
      enabled: true,
      showPreviews: true,
      quietHoursEnabled: false,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      mutedConversationIds: [],
    },
    blockedUids: [],
  };
}

function createInitialDatabase(): DatabaseSchema {
  const now = Date.now();
  const ts = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();

  const users: Record<string, UserProfile> = {
    'user-primary': makeDefaultUser(
      'user-primary',
      'KNTS849201',
      'User',
      'nsikanalbert247@gmail.com',
      'avatar-user',
      'Designing calm glass interfaces on KNTS Chat.',
      'online',
    ),
    'user-sarah': makeDefaultUser(
      'user-sarah',
      'KNTS482910',
      'Sarah K.',
      'sarah.k@knts.example',
      'avatar-sarah',
      'Product & UI Design Lead',
      'online',
    ),
    'user-alex': makeDefaultUser(
      'user-alex',
      'KNTS739204',
      'Alex R.',
      'alex.r@knts.example',
      'avatar-alex',
      'Android & Kotlin Systems Architect',
      'online',
    ),
    'user-john': makeDefaultUser(
      'user-john',
      'KNTS315842',
      'John D.',
      'john.d@knts.example',
      'avatar-john',
      'Backend & Realtime Infrastructure',
      'away',
    ),
    'user-emily': makeDefaultUser(
      'user-emily',
      'KNTS629418',
      'Emily W.',
      'emily.w@knts.example',
      'avatar-emily',
      'Creative Audio & Sound Design',
      'online',
    ),
    'user-marketing': makeDefaultUser(
      'user-marketing',
      'KNTS510392',
      'Marcus V.',
      'marcus.v@knts.example',
      'avatar-marketing',
      'Growth & Brand Strategy',
      'online',
    ),
    'user-support': makeDefaultUser(
      'user-support',
      'KNTS100999',
      'Tech Support',
      'support@knts.example',
      'avatar-support',
      'Verified KNTS Help & Account Desk',
      'offline',
    ),
  };

  const kntsIndex: Record<string, string> = {};
  const usedKntsCodes: string[] = [];
  for (const u of Object.values(users)) {
    kntsIndex[u.kntsCode] = u.uid;
    usedKntsCodes.push(u.kntsCode);
  }

  const conversations: Record<string, StoredConversation> = {
    'conv-my-space': {
      id: 'conv-my-space',
      type: 'self',
      title: 'My Space',
      subtitle: 'Private personal notes, links & Lyria tracks',
      avatarKey: 'avatar-myspace',
      participantIds: ['user-primary'],
      adminIds: ['user-primary'],
      ownerUid: 'user-primary',
      lastMessageAt: ts(3),
      lastMessagePreview: 'Saved: Color palette tokens & Lyria ambient cue',
    },
    'conv-alex': {
      id: 'conv-alex',
      type: 'direct',
      title: 'Alex R.',
      avatarKey: 'avatar-alex',
      participantIds: ['user-primary', 'user-alex'],
      adminIds: ['user-primary', 'user-alex'],
      lastMessageAt: ts(90),
      lastMessagePreview: 'Let me know once the release build passes checks.',
    },
    'conv-sarah': {
      id: 'conv-sarah',
      type: 'direct',
      title: 'Sarah K.',
      avatarKey: 'avatar-sarah',
      participantIds: ['user-primary', 'user-sarah'],
      adminIds: ['user-primary', 'user-sarah'],
      lastMessageAt: ts(12),
      lastMessagePreview: "No problem. Let's sync later.",
    },
    'conv-team-project': {
      id: 'conv-team-project',
      type: 'group',
      title: 'Team Project',
      subtitle: '4 members · Product & Engineering',
      avatarKey: 'group-team',
      groupAvatarKeys: ['avatar-alex', 'avatar-sarah', 'avatar-john'],
      participantIds: ['user-primary', 'user-alex', 'user-sarah', 'user-john'],
      adminIds: ['user-primary', 'user-sarah'],
      lastMessageAt: ts(22),
      lastMessagePreview: 'Sarah K.: Updated the glass surface spec for tablet split view.',
    },
    'conv-marketing': {
      id: 'conv-marketing',
      type: 'group',
      title: 'Marketing Updates',
      subtitle: '3 members · Launch & Campaigns',
      avatarKey: 'avatar-marketing',
      participantIds: ['user-primary', 'user-marketing', 'user-emily'],
      adminIds: ['user-marketing'],
      lastMessageAt: ts(35),
      lastMessagePreview: 'Marcus V.: Press kit preview links are ready for review.',
    },
    'conv-family': {
      id: 'conv-family',
      type: 'group',
      title: 'Family Chat',
      subtitle: '4 members · Weekend Plans',
      avatarKey: 'group-family',
      groupAvatarKeys: ['avatar-emily', 'avatar-john', 'avatar-sarah'],
      participantIds: ['user-primary', 'user-emily', 'user-john', 'user-sarah'],
      adminIds: ['user-primary'],
      lastMessageAt: ts(44),
      lastMessagePreview: '@User can you bring the acoustic playlist on Saturday?',
    },
    'conv-john': {
      id: 'conv-john',
      type: 'direct',
      title: 'John D.',
      avatarKey: 'avatar-john',
      participantIds: ['user-primary', 'user-john'],
      adminIds: ['user-primary', 'user-john'],
      lastMessageAt: ts(140),
      lastMessagePreview: 'Firestore indexes and rate limits are verified.',
    },
    'conv-emily': {
      id: 'conv-emily',
      type: 'direct',
      title: 'Emily W.',
      avatarKey: 'avatar-emily',
      participantIds: ['user-primary', 'user-emily'],
      adminIds: ['user-primary', 'user-emily'],
      lastMessageAt: ts(185),
      lastMessagePreview: 'Try generating a warm ambient loop in the music drawer!',
    },
    'conv-support': {
      id: 'conv-support',
      type: 'direct',
      title: 'Tech Support',
      avatarKey: 'avatar-support',
      participantIds: ['user-primary', 'user-support'],
      adminIds: ['user-support'],
      hasSubtleDot: true,
      lastMessageAt: ts(360),
      lastMessagePreview: 'Your KNTS identity KNTS849201 is verified and active.',
    },
    'conv-gaming': {
      id: 'conv-gaming',
      type: 'group',
      title: 'Gaming Grp',
      subtitle: '6 members · Co-op Nights',
      avatarKey: 'avatar-gaming',
      participantIds: ['user-primary', 'user-alex', 'user-john', 'user-marketing'],
      adminIds: ['user-alex'],
      lastMessageAt: ts(55),
      lastMessagePreview: 'Alex R.: Match lobby opens at 9 PM sharp!',
    },
  };

  const userConversationMeta: Record<string, Record<string, UserConversationMeta>> = {
    'user-primary': {
      'conv-my-space': { unreadCount: 0, mentionCount: 0, pinned: false, archived: false, muted: false, draft: '' },
      'conv-alex': { unreadCount: 0, mentionCount: 0, pinned: false, archived: false, muted: false, draft: '' },
      'conv-sarah': { unreadCount: 3, mentionCount: 0, pinned: false, archived: false, muted: false, draft: '' },
      'conv-team-project': { unreadCount: 5, mentionCount: 1, pinned: false, archived: false, muted: false, draft: '' },
      'conv-marketing': { unreadCount: 9, mentionCount: 1, pinned: false, archived: false, muted: false, draft: '' },
      'conv-family': { unreadCount: 2, mentionCount: 2, pinned: false, archived: false, muted: false, draft: '' },
      'conv-john': { unreadCount: 0, mentionCount: 0, pinned: false, archived: false, muted: false, draft: '' },
      'conv-emily': { unreadCount: 0, mentionCount: 0, pinned: false, archived: false, muted: false, draft: '' },
      'conv-support': { unreadCount: 0, mentionCount: 0, pinned: false, archived: false, muted: false, draft: '' },
      'conv-gaming': { unreadCount: 124, mentionCount: 0, pinned: false, archived: false, muted: false, draft: '' },
    },
  };

  const messages: Record<string, ChatMessage[]> = {
    'conv-sarah': [
      {
        id: 'msg-sarah-1',
        clientMessageId: 'seed-sarah-1',
        conversationId: 'conv-sarah',
        senderId: 'user-primary',
        senderName: 'User',
        type: 'text',
        text: 'Hey Sarah, did you see the latest design draft?',
        mentions: [],
        reactions: [],
        status: 'read',
        readBy: ['user-primary', 'user-sarah'],
        createdAt: ts(39),
      },
      {
        id: 'msg-sarah-2',
        clientMessageId: 'seed-sarah-2',
        conversationId: 'conv-sarah',
        senderId: 'user-sarah',
        senderName: 'Sarah K.',
        type: 'text',
        text: 'Yes, I did. It looks great! Just a few comments on the color palette.',
        mentions: [],
        reactions: [{ emoji: '👍', userIds: ['user-primary'] }],
        status: 'read',
        readBy: ['user-primary', 'user-sarah'],
        createdAt: ts(15),
      },
      {
        id: 'msg-sarah-3',
        clientMessageId: 'seed-sarah-3',
        conversationId: 'conv-sarah',
        senderId: 'user-primary',
        senderName: 'User',
        type: 'text',
        text: "Got it. I'll check the feedback now. Thanks!",
        mentions: [],
        reactions: [],
        status: 'read',
        readBy: ['user-primary', 'user-sarah'],
        createdAt: ts(14),
      },
      {
        id: 'msg-sarah-4',
        clientMessageId: 'seed-sarah-4',
        conversationId: 'conv-sarah',
        senderId: 'user-sarah',
        senderName: 'Sarah K.',
        type: 'text',
        text: "No problem. Let's sync later.",
        mentions: [],
        reactions: [],
        status: 'delivered',
        readBy: ['user-sarah'],
        createdAt: ts(12),
      },
    ],
    'conv-alex': [
      {
        id: 'msg-alex-1',
        clientMessageId: 'seed-alex-1',
        conversationId: 'conv-alex',
        senderId: 'user-alex',
        senderName: 'Alex R.',
        type: 'text',
        text: 'Hey! Just finished verifying the KNTS code uniqueness allocator on staging.',
        mentions: [],
        reactions: [],
        status: 'read',
        readBy: ['user-primary', 'user-alex'],
        createdAt: ts(95),
      },
      {
        id: 'msg-alex-2',
        clientMessageId: 'seed-alex-2',
        conversationId: 'conv-alex',
        senderId: 'user-primary',
        senderName: 'User',
        type: 'text',
        text: 'Awesome — let me know once the release build passes checks.',
        mentions: [],
        reactions: [{ emoji: '🚀', userIds: ['user-alex'] }],
        status: 'read',
        readBy: ['user-primary', 'user-alex'],
        createdAt: ts(90),
      },
    ],
    'conv-team-project': [
      {
        id: 'msg-team-1',
        clientMessageId: 'seed-team-1',
        conversationId: 'conv-team-project',
        senderId: 'user-john',
        senderName: 'John D.',
        type: 'text',
        text: 'Real-time SSE channel and message idempotency keys are live.',
        mentions: [],
        reactions: [],
        status: 'read',
        readBy: ['user-john', 'user-sarah'],
        createdAt: ts(30),
      },
      {
        id: 'msg-team-2',
        clientMessageId: 'seed-team-2',
        conversationId: 'conv-team-project',
        senderId: 'user-sarah',
        senderName: 'Sarah K.',
        type: 'text',
        text: '@User Updated the glass surface spec for tablet split view. Ready for your review.',
        mentions: ['user-primary'],
        reactions: [{ emoji: '✨', userIds: ['user-alex'] }],
        status: 'delivered',
        readBy: ['user-sarah'],
        createdAt: ts(22),
      },
    ],
    'conv-marketing': [
      {
        id: 'msg-mkt-1',
        clientMessageId: 'seed-mkt-1',
        conversationId: 'conv-marketing',
        senderId: 'user-marketing',
        senderName: 'Marcus V.',
        type: 'text',
        text: '@User Press kit preview links are ready for review before tomorrow’s showcase.',
        mentions: ['user-primary'],
        reactions: [],
        status: 'delivered',
        readBy: ['user-marketing'],
        createdAt: ts(35),
      },
    ],
    'conv-family': [
      {
        id: 'msg-fam-1',
        clientMessageId: 'seed-fam-1',
        conversationId: 'conv-family',
        senderId: 'user-emily',
        senderName: 'Emily W.',
        type: 'text',
        text: '@User dinner is moved to 7 PM on Saturday!',
        mentions: ['user-primary'],
        reactions: [{ emoji: '❤️', userIds: ['user-john'] }],
        status: 'delivered',
        readBy: ['user-emily'],
        createdAt: ts(50),
      },
      {
        id: 'msg-fam-2',
        clientMessageId: 'seed-fam-2',
        conversationId: 'conv-family',
        senderId: 'user-emily',
        senderName: 'Emily W.',
        type: 'text',
        text: '@User can you bring the acoustic playlist on Saturday?',
        mentions: ['user-primary'],
        reactions: [],
        status: 'delivered',
        readBy: ['user-emily'],
        createdAt: ts(44),
      },
    ],
    'conv-john': [
      {
        id: 'msg-john-1',
        clientMessageId: 'seed-john-1',
        conversationId: 'conv-john',
        senderId: 'user-john',
        senderName: 'John D.',
        type: 'text',
        text: 'Firestore indexes and rate limits are verified.',
        mentions: [],
        reactions: [],
        status: 'read',
        readBy: ['user-primary', 'user-john'],
        createdAt: ts(140),
      },
    ],
    'conv-emily': [
      {
        id: 'msg-emily-1',
        clientMessageId: 'seed-emily-1',
        conversationId: 'conv-emily',
        senderId: 'user-emily',
        senderName: 'Emily W.',
        type: 'text',
        text: 'Try generating a warm ambient loop in the music drawer!',
        mentions: [],
        reactions: [],
        status: 'read',
        readBy: ['user-primary', 'user-emily'],
        createdAt: ts(185),
      },
    ],
    'conv-support': [
      {
        id: 'msg-support-1',
        clientMessageId: 'seed-support-1',
        conversationId: 'conv-support',
        senderId: 'user-support',
        senderName: 'Tech Support',
        type: 'text',
        text: 'Welcome to KNTS Chat. Your KNTS identity KNTS849201 is verified and active. Transport encryption is enabled on all requests (full client-side E2EE is not claimed in this release).',
        mentions: [],
        reactions: [],
        status: 'read',
        readBy: ['user-primary', 'user-support'],
        createdAt: ts(360),
      },
    ],
    'conv-gaming': [
      {
        id: 'msg-game-1',
        clientMessageId: 'seed-game-1',
        conversationId: 'conv-gaming',
        senderId: 'user-alex',
        senderName: 'Alex R.',
        type: 'text',
        text: 'Match lobby opens at 9 PM sharp!',
        mentions: [],
        reactions: [],
        status: 'delivered',
        readBy: ['user-alex'],
        createdAt: ts(55),
      },
    ],
    'conv-my-space': [
      {
        id: 'msg-space-1',
        clientMessageId: 'seed-space-1',
        conversationId: 'conv-my-space',
        senderId: 'user-primary',
        senderName: 'User',
        type: 'text',
        text: 'My Space notes: Share KNTS849201 with collaborators to start direct chats. Pin important links or compose music cues right here.',
        mentions: [],
        reactions: [],
        status: 'read',
        readBy: ['user-primary'],
        createdAt: ts(120),
        pinned: true,
      },
      {
        id: 'msg-space-2',
        clientMessageId: 'seed-space-2',
        conversationId: 'conv-my-space',
        senderId: 'user-primary',
        senderName: 'User',
        type: 'text',
        text: 'Design check: Soft frosted glass containers, azure outgoing bubbles (#0070F3), and crisp readability in both light and dark modes.',
        mentions: [],
        reactions: [],
        status: 'read',
        readBy: ['user-primary'],
        createdAt: ts(3),
      },
    ],
  };

  const savedItems: Record<string, SavedSpaceItem[]> = {
    'user-primary': [
      {
        id: 'saved-1',
        uid: 'user-primary',
        type: 'note',
        title: 'Liquid Glass Palette Tokens',
        text: 'Primary Azure: #0070F3 · Glass Rim: rgba(255,255,255,0.85) · Coral Badge: #EF4444',
        pinned: true,
        tags: ['design', 'tokens'],
        createdAt: ts(200),
        updatedAt: ts(200),
      },
      {
        id: 'saved-2',
        uid: 'user-primary',
        type: 'link',
        title: 'KNTS Identity Specification',
        text: 'https://knts.chat/identity/KNTS849201 — Public 10-character KNTS handle for contact requests.',
        pinned: false,
        tags: ['identity'],
        createdAt: ts(80),
        updatedAt: ts(80),
      },
    ],
  };

  const contactRequests: ContactRequest[] = [
    {
      id: 'req-seed-1',
      senderUid: 'user-emily',
      senderKntsCode: 'KNTS629418',
      senderName: 'Emily W.',
      senderAvatarKey: 'avatar-emily',
      receiverUid: 'user-primary',
      receiverKntsCode: 'KNTS849201',
      receiverName: 'User',
      status: 'pending',
      createdAt: ts(28),
    },
  ];

  return {
    users,
    kntsIndex,
    conversations,
    userConversationMeta,
    messages,
    contactRequests,
    savedItems,
    reports: [],
    usedKntsCodes,
  };
}

function ensureDbLoaded(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw) as DatabaseSchema;
  } catch {
    const fallback = createInitialDatabase();
    fs.writeFileSync(DB_PATH, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

let dbCache: DatabaseSchema = ensureDbLoaded();

function persistDb(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(dbCache, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

// Typing state in-memory (ephemeral)
const typingMap = new Map<string, Set<string>>();

export function setTypingState(conversationId: string, uid: string, isTyping: boolean): void {
  const set = typingMap.get(conversationId) ?? new Set<string>();
  if (isTyping) {
    set.add(uid);
  } else {
    set.delete(uid);
  }
  typingMap.set(conversationId, set);
}

function getOrInitUserMeta(uid: string, convId: string): UserConversationMeta {
  if (!dbCache.userConversationMeta[uid]) {
    dbCache.userConversationMeta[uid] = {};
  }
  if (!dbCache.userConversationMeta[uid][convId]) {
    dbCache.userConversationMeta[uid][convId] = {
      unreadCount: 0,
      mentionCount: 0,
      pinned: false,
      archived: false,
      muted: false,
      draft: '',
    };
  }
  return dbCache.userConversationMeta[uid][convId];
}

function ensureSelfSpace(uid: string): void {
  const selfConvId = `conv-self-${uid}`;
  const existing = Object.values(dbCache.conversations).find(
    (c) => c.type === 'self' && c.ownerUid === uid,
  );
  if (existing) return;

  const user = dbCache.users[uid];
  if (!user) return;
  const now = new Date().toISOString();
  dbCache.conversations[selfConvId] = {
    id: selfConvId,
    type: 'self',
    title: 'My Space',
    subtitle: 'Private personal notes, links & Lyria tracks',
    avatarKey: 'avatar-myspace',
    participantIds: [uid],
    adminIds: [uid],
    ownerUid: uid,
    lastMessageAt: now,
    lastMessagePreview: 'Your private space is ready.',
  };
  dbCache.messages[selfConvId] = [
    {
      id: `msg-self-welcome-${uid}`,
      clientMessageId: `seed-self-${uid}`,
      conversationId: selfConvId,
      senderId: uid,
      senderName: user.displayName,
      type: 'text',
      text: `Welcome to My Space, ${user.displayName}! Your personal KNTS code is ${user.kntsCode}. Save notes, files, or generated Lyria tracks privately here.`,
      mentions: [],
      reactions: [],
      status: 'read',
      readBy: [uid],
      createdAt: now,
      pinned: true,
    },
  ];
  getOrInitUserMeta(uid, selfConvId);
  if (!dbCache.savedItems[uid]) {
    dbCache.savedItems[uid] = [];
  }
}

export function getBootstrapData(uid: string): BootstrapPayload {
  let user = dbCache.users[uid];
  if (!user) {
    user = dbCache.users['user-primary'];
  }
  ensureSelfSpace(user.uid);
  persistDb();

  const userConversations = Object.values(dbCache.conversations)
    .filter((conv) => {
      if (conv.type === 'self') return conv.ownerUid === user.uid;
      return conv.participantIds.includes(user.uid);
    })
    .map((conv): ConversationSummary => {
      const meta = getOrInitUserMeta(user.uid, conv.id);
      const participants = conv.participantIds
        .map((pid) => dbCache.users[pid])
        .filter((p): p is UserProfile => Boolean(p))
        .map((p) => {
          const canSeePresence =
            p.uid === user.uid || p.privacy.presenceVisibility !== 'nobody';
          return {
            uid: p.uid,
            kntsCode: p.kntsCode,
            displayName: p.displayName,
            avatarKey: p.avatarKey,
            presence: canSeePresence ? p.presence : 'offline',
            lastSeenAt: p.lastSeenAt,
            role: conv.adminIds.includes(p.uid) ? ('admin' as const) : ('member' as const),
          };
        });

      const typingUserIds = Array.from(typingMap.get(conv.id) ?? []).filter(
        (tid) => tid !== user.uid && dbCache.users[tid]?.privacy.typingIndicators !== false,
      );

      // Determine dynamic display title for direct chats when viewed by different users
      let displayTitle = conv.title;
      let displayAvatar = conv.avatarKey;
      if (conv.type === 'direct') {
        const other = participants.find((p) => p.uid !== user.uid);
        if (other) {
          displayTitle = other.displayName;
          displayAvatar = other.avatarKey;
        }
      }

      return {
        id: conv.id,
        type: conv.type,
        title: displayTitle,
        subtitle: conv.subtitle,
        avatarKey: displayAvatar,
        groupAvatarKeys: conv.groupAvatarKeys,
        participantIds: conv.participantIds,
        participants,
        adminIds: conv.adminIds,
        unreadCount: meta.unreadCount,
        mentionCount: meta.mentionCount,
        pinned: meta.pinned,
        archived: meta.archived,
        muted: meta.muted || user.notifications.mutedConversationIds.includes(conv.id),
        hasSubtleDot: conv.hasSubtleDot,
        lastMessageAt: conv.lastMessageAt,
        lastMessagePreview: conv.lastMessagePreview,
        draft: meta.draft,
        typingUserIds,
        wallpaper: meta.wallpaper ?? 'glass',
      };
    });

  const messagesByConversation: Record<string, ChatMessage[]> = {};
  for (const conv of userConversations) {
    messagesByConversation[conv.id] = dbCache.messages[conv.id] ?? [];
  }

  const contactRequests = dbCache.contactRequests.filter(
    (r) => r.receiverUid === user.uid || r.senderUid === user.uid,
  );

  const availableAccounts = Object.values(dbCache.users)
    .filter((u) => u.uid !== 'user-support')
    .slice(0, 6)
    .map((u) => ({
      uid: u.uid,
      kntsCode: u.kntsCode,
      displayName: u.displayName,
      email: u.email,
      avatarKey: u.avatarKey,
    }));

  return {
    user,
    availableAccounts,
    conversations: userConversations,
    messagesByConversation,
    contactRequests,
    savedItems: dbCache.savedItems[user.uid] ?? [],
    reportsCount: dbCache.reports.filter((r) => r.reporterUid === user.uid).length,
  };
}

export function bootstrapOrCreateGoogleUser(input: {
  email: string;
  displayName: string;
}): { user: UserProfile; isNew: boolean } {
  const emailNorm = input.email.trim().toLowerCase();
  const existing = Object.values(dbCache.users).find(
    (u) => u.email.toLowerCase() === emailNorm,
  );
  if (existing) {
    existing.presence = 'online';
    existing.lastSeenAt = new Date().toISOString();
    ensureSelfSpace(existing.uid);
    persistDb();
    return { user: existing, isNew: false };
  }

  // Idempotent safe KNTS code allocation
  const uid = `user-${crypto.randomUUID().slice(0, 8)}`;
  const kntsCode = allocateUniqueKntsCode(dbCache);
  const name = input.displayName.trim() || emailNorm.split('@')[0] || 'KNTS Member';
  const newUser = makeDefaultUser(
    uid,
    kntsCode,
    name,
    emailNorm,
    'avatar-user',
    'New to KNTS Chat',
    'online',
  );
  dbCache.users[uid] = newUser;
  dbCache.kntsIndex[kntsCode] = uid;
  ensureSelfSpace(uid);
  persistDb();
  return { user: newUser, isNew: true };
}

export function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'about' | 'presence' | 'privacy' | 'notifications'>>,
): UserProfile | null {
  const user = dbCache.users[uid];
  if (!user) return null;
  if (typeof updates.displayName === 'string' && updates.displayName.trim()) {
    user.displayName = updates.displayName.trim().slice(0, 48);
  }
  if (typeof updates.about === 'string') {
    user.about = updates.about.trim().slice(0, 160);
  }
  if (updates.presence) {
    user.presence = updates.presence;
    user.lastSeenAt = new Date().toISOString();
  }
  if (updates.privacy) {
    user.privacy = { ...user.privacy, ...updates.privacy };
  }
  if (updates.notifications) {
    user.notifications = { ...user.notifications, ...updates.notifications };
  }
  persistDb();
  return user;
}

export function sendMessage(params: {
  uid: string;
  conversationId: string;
  clientMessageId: string;
  type: MessageType;
  text: string;
  attachment?: AttachmentPayload;
  replyToId?: string;
}): { message: ChatMessage; duplicate: boolean } | { error: string; status: number } {
  const user = dbCache.users[params.uid];
  const conv = dbCache.conversations[params.conversationId];
  if (!user || !conv) {
    return { error: 'Conversation not found.', status: 404 };
  }
  if (conv.type === 'self' && conv.ownerUid !== params.uid) {
    return { error: 'Forbidden: personal space belongs to another user.', status: 403 };
  }
  if (!conv.participantIds.includes(params.uid)) {
    return { error: 'Forbidden: you are not a participant in this conversation.', status: 403 };
  }

  // Enforce blocking on direct conversations
  if (conv.type === 'direct') {
    const otherId = conv.participantIds.find((id) => id !== params.uid);
    const otherUser = otherId ? dbCache.users[otherId] : undefined;
    if (otherUser && (otherUser.blockedUids.includes(params.uid) || user.blockedUids.includes(otherUser.uid))) {
      return { error: 'Messaging is unavailable because one of you has blocked the other.', status: 403 };
    }
  }

  const list = dbCache.messages[params.conversationId] ?? [];
  const existing = list.find((m) => m.clientMessageId === params.clientMessageId);
  if (existing) {
    return { message: existing, duplicate: true };
  }

  const mentions: string[] = [];
  for (const pid of conv.participantIds) {
    const participant = dbCache.users[pid];
    if (!participant) continue;
    const handle = `@${participant.displayName.split(' ')[0].toLowerCase()}`;
    if (params.text.toLowerCase().includes(handle) || params.text.toLowerCase().includes('@all')) {
      mentions.push(pid);
    }
  }

  let replyToSnippet: string | undefined;
  let replyToSender: string | undefined;
  if (params.replyToId) {
    const target = list.find((m) => m.id === params.replyToId);
    if (target) {
      replyToSnippet = target.deletedAt ? 'Deleted message' : target.text || target.attachment?.name || 'Attachment';
      replyToSender = target.senderName;
    }
  }

  const now = new Date().toISOString();
  const hasOtherParticipants = conv.participantIds.some((pid) => pid !== params.uid);
  const message: ChatMessage = {
    id: `msg-${crypto.randomUUID().slice(0, 10)}`,
    clientMessageId: params.clientMessageId,
    conversationId: params.conversationId,
    senderId: params.uid,
    senderName: user.displayName,
    type: params.type,
    text: params.text,
    attachment: params.attachment,
    replyToId: params.replyToId,
    replyToSnippet,
    replyToSender,
    mentions,
    reactions: [],
    status: hasOtherParticipants ? 'delivered' : 'read',
    readBy: [params.uid],
    createdAt: now,
  };

  list.push(message);
  dbCache.messages[params.conversationId] = list;

  const previewText =
    params.type === 'music'
      ? `🎵 Lyria Track: ${params.attachment?.name ?? 'Generated Audio'}`
      : params.type === 'image'
        ? `📷 Photo: ${params.attachment?.name ?? 'Image'}`
        : params.type === 'voice'
          ? '🎤 Voice note'
          : params.type === 'file'
            ? `📎 File: ${params.attachment?.name ?? 'Document'}`
            : params.text;

  conv.lastMessageAt = now;
  conv.lastMessagePreview =
    conv.type === 'group' ? `${user.displayName}: ${previewText}` : previewText;

  // Clear sender draft & update unread/mention counts for other participants
  const senderMeta = getOrInitUserMeta(params.uid, params.conversationId);
  senderMeta.draft = '';
  senderMeta.unreadCount = 0;
  senderMeta.mentionCount = 0;

  for (const pid of conv.participantIds) {
    if (pid === params.uid) continue;
    const pMeta = getOrInitUserMeta(pid, params.conversationId);
    pMeta.unreadCount += 1;
    if (mentions.includes(pid)) {
      pMeta.mentionCount += 1;
    }
  }

  // If saved in self-space, mirror into savedItems
  if (conv.type === 'self') {
    const savedList = dbCache.savedItems[params.uid] ?? [];
    savedList.unshift({
      id: `saved-${message.id}`,
      uid: params.uid,
      type: params.type === 'music' ? 'music' : params.type === 'image' ? 'image' : params.type === 'file' ? 'file' : params.type === 'voice' ? 'voice' : params.text.includes('http') ? 'link' : 'note',
      title: params.attachment?.name ?? (params.text.slice(0, 42) || 'Saved Note'),
      text: params.text,
      attachment: params.attachment,
      pinned: false,
      tags: params.type === 'music' ? ['lyria', 'audio'] : ['note'],
      createdAt: now,
      updatedAt: now,
    });
    dbCache.savedItems[params.uid] = savedList;
  }

  setTypingState(params.conversationId, params.uid, false);
  persistDb();
  return { message, duplicate: false };
}

export function markConversationRead(uid: string, conversationId: string): void {
  const conv = dbCache.conversations[conversationId];
  if (!conv || !conv.participantIds.includes(uid)) return;
  const meta = getOrInitUserMeta(uid, conversationId);
  meta.unreadCount = 0;
  meta.mentionCount = 0;

  const user = dbCache.users[uid];
  if (user && user.privacy.readReceipts) {
    const list = dbCache.messages[conversationId] ?? [];
    for (const msg of list) {
      if (msg.senderId !== uid && !msg.readBy.includes(uid)) {
        msg.readBy.push(uid);
        msg.status = 'read';
      }
    }
  }
  persistDb();
}

export function updateConversationMeta(
  uid: string,
  conversationId: string,
  updates: Partial<UserConversationMeta>,
): UserConversationMeta | null {
  const conv = dbCache.conversations[conversationId];
  if (!conv || !conv.participantIds.includes(uid)) return null;
  const meta = getOrInitUserMeta(uid, conversationId);
  Object.assign(meta, updates);
  persistDb();
  return meta;
}

export function editOrDeleteMessage(params: {
  uid: string;
  conversationId: string;
  messageId: string;
  action: 'edit' | 'delete' | 'react' | 'pin';
  text?: string;
  emoji?: string;
}): ChatMessage | null {
  const list = dbCache.messages[params.conversationId] ?? [];
  const msg = list.find((m) => m.id === params.messageId);
  if (!msg) return null;

  if (params.action === 'edit') {
    if (msg.senderId !== params.uid || msg.deletedAt) return null;
    msg.text = (params.text ?? '').trim();
    msg.editedAt = new Date().toISOString();
  } else if (params.action === 'delete') {
    if (msg.senderId !== params.uid) return null;
    msg.deletedAt = new Date().toISOString();
    msg.text = '';
    msg.attachment = undefined;
  } else if (params.action === 'react' && params.emoji) {
    const existing = msg.reactions.find((r) => r.emoji === params.emoji);
    if (existing) {
      if (existing.userIds.includes(params.uid)) {
        existing.userIds = existing.userIds.filter((id) => id !== params.uid);
        if (existing.userIds.length === 0) {
          msg.reactions = msg.reactions.filter((r) => r.emoji !== params.emoji);
        }
      } else {
        existing.userIds.push(params.uid);
      }
    } else {
      msg.reactions.push({ emoji: params.emoji, userIds: [params.uid] });
    }
  } else if (params.action === 'pin') {
    msg.pinned = !msg.pinned;
  }
  persistDb();
  return msg;
}

export function lookupByKntsCode(
  requesterUid: string,
  rawCode: string,
):
  | { found: true; profile: { uid: string; kntsCode: string; displayName: string; about: string; avatarKey: string; alreadyConnected: boolean; requestPending: boolean; isSelf: boolean; isBlocked: boolean } }
  | { found: false; normalizedCode: string } {
  const { normalized } = validateKntsCode(rawCode);
  const targetUid = dbCache.kntsIndex[normalized];
  if (!targetUid) {
    return { found: false, normalizedCode: normalized };
  }
  const target = dbCache.users[targetUid];
  if (!target) {
    return { found: false, normalizedCode: normalized };
  }

  const requester = dbCache.users[requesterUid];
  const isBlocked = Boolean(
    requester?.blockedUids.includes(targetUid) || target.blockedUids.includes(requesterUid),
  );

  const existingDirect = Object.values(dbCache.conversations).find(
    (c) =>
      c.type === 'direct' &&
      c.participantIds.includes(requesterUid) &&
      c.participantIds.includes(targetUid),
  );

  const requestPending = dbCache.contactRequests.some(
    (r) =>
      r.status === 'pending' &&
      ((r.senderUid === requesterUid && r.receiverUid === targetUid) ||
        (r.senderUid === targetUid && r.receiverUid === requesterUid)),
  );

  return {
    found: true,
    profile: {
      uid: target.uid,
      kntsCode: target.kntsCode,
      displayName: target.displayName,
      about: target.privacy.profileVisibility === 'everyone' || existingDirect ? target.about : 'KNTS Chat member',
      avatarKey: target.avatarKey,
      alreadyConnected: Boolean(existingDirect),
      requestPending,
      isSelf: requesterUid === targetUid,
      isBlocked,
    },
  };
}

export function createContactRequest(
  senderUid: string,
  receiverUid: string,
): { request?: ContactRequest; error?: string; status?: number } {
  const sender = dbCache.users[senderUid];
  const receiver = dbCache.users[receiverUid];
  if (!sender || !receiver) return { error: 'User not found.', status: 404 };
  if (senderUid === receiverUid) return { error: 'You cannot add yourself as a contact.', status: 400 };
  if (receiver.blockedUids.includes(senderUid) || sender.blockedUids.includes(receiverUid)) {
    return { error: 'Cannot send contact request due to block settings.', status: 403 };
  }
  if (!receiver.privacy.allowUnknownRequests) {
    return { error: 'This user has restricted unknown contact requests.', status: 403 };
  }

  const existing = dbCache.contactRequests.find(
    (r) =>
      r.status === 'pending' &&
      ((r.senderUid === senderUid && r.receiverUid === receiverUid) ||
        (r.senderUid === receiverUid && r.receiverUid === senderUid)),
  );
  if (existing) {
    return { error: 'A contact request is already pending.', status: 409 };
  }

  const req: ContactRequest = {
    id: `req-${crypto.randomUUID().slice(0, 8)}`,
    senderUid: sender.uid,
    senderKntsCode: sender.kntsCode,
    senderName: sender.displayName,
    senderAvatarKey: sender.avatarKey,
    receiverUid: receiver.uid,
    receiverKntsCode: receiver.kntsCode,
    receiverName: receiver.displayName,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  dbCache.contactRequests.unshift(req);
  persistDb();
  return { request: req };
}

export function respondToContactRequest(
  uid: string,
  requestId: string,
  decision: 'accept' | 'decline' | 'block',
): { conversationId?: string; error?: string } {
  const req = dbCache.contactRequests.find((r) => r.id === requestId);
  if (!req || req.receiverUid !== uid || req.status !== 'pending') {
    return { error: 'Pending contact request not found.' };
  }

  if (decision === 'block') {
    req.status = 'declined';
    const receiver = dbCache.users[uid];
    if (receiver && !receiver.blockedUids.includes(req.senderUid)) {
      receiver.blockedUids.push(req.senderUid);
    }
    persistDb();
    return {};
  }

  if (decision === 'decline') {
    req.status = 'declined';
    persistDb();
    return {};
  }

  req.status = 'accepted';
  const existingDirect = Object.values(dbCache.conversations).find(
    (c) =>
      c.type === 'direct' &&
      c.participantIds.includes(req.senderUid) &&
      c.participantIds.includes(req.receiverUid),
  );
  if (existingDirect) {
    persistDb();
    return { conversationId: existingDirect.id };
  }

  const convId = `conv-dm-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  dbCache.conversations[convId] = {
    id: convId,
    type: 'direct',
    title: req.senderName,
    avatarKey: req.senderAvatarKey,
    participantIds: [req.senderUid, req.receiverUid],
    adminIds: [req.senderUid, req.receiverUid],
    lastMessageAt: now,
    lastMessagePreview: 'Contact request accepted. Say hello!',
  };
  dbCache.messages[convId] = [
    {
      id: `msg-sys-${crypto.randomUUID().slice(0, 8)}`,
      clientMessageId: `sys-${convId}`,
      conversationId: convId,
      senderId: 'system',
      senderName: 'KNTS Chat',
      type: 'system',
      text: `${req.receiverName} accepted ${req.senderName}'s contact request.`,
      mentions: [],
      reactions: [],
      status: 'read',
      readBy: [req.senderUid, req.receiverUid],
      createdAt: now,
    },
  ];
  getOrInitUserMeta(req.senderUid, convId);
  getOrInitUserMeta(req.receiverUid, convId);
  persistDb();
  return { conversationId: convId };
}

export function createGroupConversation(params: {
  creatorUid: string;
  title: string;
  memberUids: string[];
}): { conversationId?: string; error?: string } {
  const creator = dbCache.users[params.creatorUid];
  if (!creator) return { error: 'Creator account not found.' };
  const cleanTitle = params.title.trim();
  if (!cleanTitle) return { error: 'Group name is required.' };

  const participants = Array.from(new Set([params.creatorUid, ...params.memberUids])).filter(
    (id) => Boolean(dbCache.users[id]),
  );
  if (participants.length < 2) {
    return { error: 'Select at least one other member to create a group.' };
  }

  const convId = `conv-grp-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const groupAvatarKeys = participants
    .slice(0, 3)
    .map((pid) => dbCache.users[pid]?.avatarKey ?? 'avatar-user');

  dbCache.conversations[convId] = {
    id: convId,
    type: 'group',
    title: cleanTitle,
    subtitle: `${participants.length} members`,
    avatarKey: 'group-team',
    groupAvatarKeys,
    participantIds: participants,
    adminIds: [params.creatorUid],
    lastMessageAt: now,
    lastMessagePreview: `${creator.displayName} created "${cleanTitle}"`,
  };
  dbCache.messages[convId] = [
    {
      id: `msg-grp-init-${crypto.randomUUID().slice(0, 8)}`,
      clientMessageId: `grp-init-${convId}`,
      conversationId: convId,
      senderId: 'system',
      senderName: 'KNTS Chat',
      type: 'system',
      text: `${creator.displayName} created group "${cleanTitle}" with ${participants.length} members.`,
      mentions: [],
      reactions: [],
      status: 'read',
      readBy: [params.creatorUid],
      createdAt: now,
    },
  ];

  for (const pid of participants) {
    getOrInitUserMeta(pid, convId);
  }
  persistDb();
  return { conversationId: convId };
}

export function toggleBlockUser(uid: string, targetUid: string, block: boolean): UserProfile | null {
  const user = dbCache.users[uid];
  if (!user) return null;
  if (block) {
    if (!user.blockedUids.includes(targetUid)) {
      user.blockedUids.push(targetUid);
    }
  } else {
    user.blockedUids = user.blockedUids.filter((id) => id !== targetUid);
  }
  persistDb();
  return user;
}

export function submitReport(input: {
  reporterUid: string;
  reportedUid?: string;
  conversationId?: string;
  messageId?: string;
  category: string;
  description: string;
}): SafetyReport {
  const report: SafetyReport = {
    id: `rep-${crypto.randomUUID().slice(0, 8)}`,
    reporterUid: input.reporterUid,
    reportedUid: input.reportedUid,
    conversationId: input.conversationId,
    messageId: input.messageId,
    category: input.category,
    description: input.description.slice(0, 500),
    createdAt: new Date().toISOString(),
    status: 'submitted',
  };
  dbCache.reports.push(report);
  persistDb();
  return report;
}

export function deleteSavedItem(uid: string, itemId: string): void {
  dbCache.savedItems[uid] = (dbCache.savedItems[uid] ?? []).filter((item) => item.id !== itemId);
  persistDb();
}

export function saveGeneratedMusicToSpace(uid: string, attachment: AttachmentPayload): SavedSpaceItem {
  const now = new Date().toISOString();
  const item: SavedSpaceItem = {
    id: `saved-${crypto.randomUUID().slice(0, 8)}`,
    uid,
    type: 'music',
    title: attachment.name,
    text: attachment.prompt ?? 'Generated with Lyria AI',
    attachment,
    pinned: false,
    tags: ['lyria', attachment.modelUsed ?? 'music'],
    createdAt: now,
    updatedAt: now,
  };
  const list = dbCache.savedItems[uid] ?? [];
  list.unshift(item);
  dbCache.savedItems[uid] = list;
  persistDb();
  return item;
}

export function exportUserData(uid: string): object {
  const payload = getBootstrapData(uid);
  return {
    exportedAt: new Date().toISOString(),
    product: 'KNTS Chat',
    profile: payload.user,
    conversations: payload.conversations,
    messagesByConversation: payload.messagesByConversation,
    savedSpaceItems: payload.savedItems,
  };
}
