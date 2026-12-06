import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  Info,
  Loader2,
  Mic,
  Music,
  Paperclip,
  Pin,
  Search,
  Send,
  Settings,
  Smile,
  Sparkles,
  Square,
  UserPlus,
  Users,
  Vault,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  AttachmentPayload,
  BootstrapPayload,
  ChatMessage,
  ConversationSummary,
  FilterTab,
  MessageType,
  UserProfile,
} from './types/chat';
import { AvatarView } from './components/AvatarView';
import { WelcomeAuthScreen } from './components/WelcomeAuthScreen';
import { AddPersonModal } from './components/AddPersonModal';
import { CreateGroupModal } from './components/CreateGroupModal';
import { LyriaMusicModal } from './components/LyriaMusicModal';
import { MySpacePanel } from './components/MySpacePanel';
import { MessageBubble } from './components/MessageBubble';
import { SettingsModal } from './components/SettingsModal';
import { ConversationInfoDrawer } from './components/ConversationInfoDrawer';

const COMPOSER_EMOJIS = ['😊', '👍', '🎉', '❤️', '🔥', '✨', '🎵', '🙏'];

export default function App() {
  const [activeUid, setActiveUid] = useState<string | null>(() => {
    return localStorage.getItem('knts_active_uid') || 'user-primary';
  });
  const [signedOut, setSignedOut] = useState<boolean>(() => {
    return localStorage.getItem('knts_signed_out') === 'true';
  });
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  // Layout & theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('knts_theme') as 'light' | 'dark') || 'light';
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    return localStorage.getItem('knts_reduced_motion') === 'true';
  });
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  // Navigation & filter state
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [sidebarSearchOpen, setSidebarSearchOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [selectedConversationId, setSelectedConversationId] = useState<string>('conv-sarah');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // Chat pane state
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [composerText, setComposerText] = useState('');
  const [replyTarget, setReplyTarget] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [showComposerEmoji, setShowComposerEmoji] = useState(false);
  const [optimisticMessages, setOptimisticMessages] = useState<Record<string, ChatMessage[]>>({});
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // Voice recorder state
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Modals
  const [showAddPerson, setShowAddPerson] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showLyriaStudio, setShowLyriaStudio] = useState(false);
  const [showMySpaceVault, setShowMySpaceVault] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showInfoDrawer, setShowInfoDrawer] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Apply light/dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('knts_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('knts_reduced_motion', String(reducedMotion));
  }, [reducedMotion]);

  // Network listeners
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadBootstrap = useCallback(async (uid: string) => {
    try {
      const res = await fetch(`/api/bootstrap?uid=${encodeURIComponent(uid)}`, {
        headers: { 'x-knts-uid': uid },
      });
      if (!res.ok) throw new Error('Failed to load workspace.');
      const data = (await res.json()) as BootstrapPayload;
      setBootstrap(data);
      setGlobalError(null);

      // Ensure selected conversation exists for this user
      setSelectedConversationId((prev) => {
        if (data.conversations.some((c) => c.id === prev)) return prev;
        return data.conversations[0]?.id || '';
      });
    } catch {
      setGlobalError('Unable to reach KNTS server. Showing cached state if available.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const targetUid = activeUid || 'user-primary';
    loadBootstrap(targetUid);
  }, [activeUid, loadBootstrap]);

  // SSE real-time stream
  useEffect(() => {
    if (signedOut || !activeUid) return;
    const evtSource = new EventSource(`/api/events?uid=${encodeURIComponent(activeUid)}`);
    const handleRefresh = () => {
      loadBootstrap(activeUid);
    };
    evtSource.addEventListener('message', handleRefresh);
    evtSource.addEventListener('refresh', handleRefresh);
    evtSource.addEventListener('typing', handleRefresh);
    return () => {
      evtSource.close();
    };
  }, [activeUid, signedOut, loadBootstrap]);

  const activeUser = bootstrap?.user ?? null;
  const conversations = bootstrap?.conversations ?? [];

  const activeConversation = useMemo<ConversationSummary | null>(() => {
    return conversations.find((c) => c.id === selectedConversationId) || conversations[0] || null;
  }, [conversations, selectedConversationId]);

  // Sync draft when switching active conversation
  useEffect(() => {
    if (activeConversation && !editingMessage) {
      setComposerText(activeConversation.draft || '');
    }
  }, [activeConversation?.id]);

  // Combined messages (server + optimistic pending/failed)
  const activeMessages = useMemo<ChatMessage[]>(() => {
    if (!activeConversation || !bootstrap) return [];
    const serverList = bootstrap.messagesByConversation[activeConversation.id] ?? [];
    const localList = (optimisticMessages[activeConversation.id] ?? []).filter(
      (opt) => !serverList.some((s) => s.clientMessageId === opt.clientMessageId),
    );
    const merged = [...serverList, ...localList];
    const q = chatSearchQuery.trim().toLowerCase();
    if (!q) return merged;
    return merged.filter(
      (m) =>
        m.text.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q) ||
        (m.attachment?.name.toLowerCase().includes(q) ?? false),
    );
  }, [activeConversation, bootstrap, optimisticMessages, chatSearchQuery]);

  // Scroll to bottom when active conversation changes or new messages arrive (if near bottom)
  useEffect(() => {
    if (!showScrollBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }, [activeConversation?.id, activeMessages.length, reducedMotion, showScrollBottom]);

  const handleScrollContainer = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  };

  // Counts for top filter bar
  const totalMentionsCount = useMemo(() => {
    return conversations
      .filter((c) => !c.archived)
      .reduce((acc, c) => acc + c.mentionCount, 0);
  }, [conversations]);

  const totalUnreadChatsCount = useMemo(() => {
    return conversations.filter((c) => !c.archived && c.unreadCount > 0).length;
  }, [conversations]);

  const pendingIncomingRequestsCount = useMemo(() => {
    if (!bootstrap || !activeUser) return 0;
    return bootstrap.contactRequests.filter(
      (r) => r.receiverUid === activeUser.uid && r.status === 'pending',
    ).length;
  }, [bootstrap, activeUser]);

  const filteredConversations = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    const list = conversations.filter((c) => {
      if (!showArchived && c.archived) return false;
      if (showArchived && !c.archived) return false;
      if (filterTab === 'unread' && c.unreadCount === 0) return false;
      if (filterTab === 'mentions' && c.mentionCount === 0) return false;
      if (q) {
        return (
          c.title.toLowerCase().includes(q) ||
          c.lastMessagePreview.toLowerCase().includes(q) ||
          c.participants.some((p) => p.kntsCode.toLowerCase().includes(q))
        );
      }
      return true;
    });

    // Keep My Space easily reachable & pinned chats at top, otherwise preserve natural order
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return 0;
    });
  }, [conversations, showArchived, filterTab, sidebarSearch]);

  const markRead = async (convId: string) => {
    if (!activeUser) return;
    await fetch(`/api/conversations/${encodeURIComponent(convId)}/read`, {
      method: 'POST',
      headers: { 'x-knts-uid': activeUser.uid },
    });
    await loadBootstrap(activeUser.uid);
  };

  const handleSelectConversation = async (conv: ConversationSummary) => {
    setSelectedConversationId(conv.id);
    setMobileChatOpen(true);
    setReplyTarget(null);
    setEditingMessage(null);
    setChatSearchOpen(false);
    setChatSearchQuery('');
    if (conv.unreadCount > 0 || conv.mentionCount > 0) {
      await markRead(conv.id);
    }
  };

  const sendPayload = async (params: {
    conversationId: string;
    type: MessageType;
    text: string;
    attachment?: AttachmentPayload;
    replyToId?: string;
    existingClientId?: string;
  }) => {
    if (!activeUser) return;
    const clientMessageId = params.existingClientId || `cmsg-${crypto.randomUUID()}`;
    const optimistic: ChatMessage = {
      id: `opt-${clientMessageId}`,
      clientMessageId,
      conversationId: params.conversationId,
      senderId: activeUser.uid,
      senderName: activeUser.displayName,
      type: params.type,
      text: params.text,
      attachment: params.attachment,
      replyToId: params.replyToId,
      replyToSnippet: replyTarget?.text,
      replyToSender: replyTarget?.senderName,
      mentions: [],
      reactions: [],
      status: 'pending',
      readBy: [activeUser.uid],
      createdAt: new Date().toISOString(),
    };

    setOptimisticMessages((prev) => ({
      ...prev,
      [params.conversationId]: [
        ...(prev[params.conversationId] ?? []).filter((m) => m.clientMessageId !== clientMessageId),
        optimistic,
      ],
    }));

    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-knts-uid': activeUser.uid,
        },
        body: JSON.stringify({
          conversationId: params.conversationId,
          clientMessageId,
          type: params.type,
          text: params.text,
          attachment: params.attachment,
          replyToId: params.replyToId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Message failed to send.');
      }
      setOptimisticMessages((prev) => ({
        ...prev,
        [params.conversationId]: (prev[params.conversationId] ?? []).filter(
          (m) => m.clientMessageId !== clientMessageId,
        ),
      }));
      await loadBootstrap(activeUser.uid);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send message.';
      setGlobalError(msg);
      setOptimisticMessages((prev) => ({
        ...prev,
        [params.conversationId]: (prev[params.conversationId] ?? []).map((m) =>
          m.clientMessageId === clientMessageId ? { ...m, status: 'failed' } : m,
        ),
      }));
    }
  };

  const handleSendText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeConversation || !activeUser) return;
    const trimmed = composerText.trim();
    if (!trimmed) return;

    if (editingMessage) {
      await fetch(
        `/api/messages/${encodeURIComponent(activeConversation.id)}/${encodeURIComponent(editingMessage.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-knts-uid': activeUser.uid,
          },
          body: JSON.stringify({ action: 'edit', text: trimmed }),
        },
      );
      setEditingMessage(null);
      setComposerText('');
      await loadBootstrap(activeUser.uid);
      return;
    }

    const replyId = replyTarget?.id;
    setComposerText('');
    setReplyTarget(null);
    setShowComposerEmoji(false);

    await sendPayload({
      conversationId: activeConversation.id,
      type: 'text',
      text: trimmed,
      replyToId: replyId,
    });
  };

  const handleComposerChange = (val: string) => {
    setComposerText(val);
    if (!activeConversation || !activeUser) return;

    // Persist draft quietly
    fetch(`/api/conversations/${encodeURIComponent(activeConversation.id)}/meta`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-knts-uid': activeUser.uid,
      },
      body: JSON.stringify({ draft: val }),
    }).catch(() => {});

    // Typing indicator
    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    fetch(`/api/conversations/${encodeURIComponent(activeConversation.id)}/typing`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-knts-uid': activeUser.uid,
      },
      body: JSON.stringify({ isTyping: val.trim().length > 0 }),
    }).catch(() => {});

    typingTimeoutRef.current = window.setTimeout(() => {
      fetch(`/api/conversations/${encodeURIComponent(activeConversation.id)}/typing`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-knts-uid': activeUser.uid,
        },
        body: JSON.stringify({ isTyping: false }),
      }).catch(() => {});
    }, 2000);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConversation) return;
    if (file.size > 6 * 1024 * 1024) {
      setGlobalError('Attachments must be 6 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const isImage = file.type.startsWith('image/');
      const attachment: AttachmentPayload = {
        id: `att-${crypto.randomUUID().slice(0, 8)}`,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        dataUrl,
      };
      await sendPayload({
        conversationId: activeConversation.id,
        type: isImage ? 'image' : 'file',
        text: isImage ? '' : `Shared ${file.name}`,
        attachment,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleVoiceRecording = async () => {
    if (!activeConversation) return;
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setGlobalError('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) return;
          await sendPayload({
            conversationId: activeConversation.id,
            type: 'voice',
            text: '',
            attachment: {
              id: `voice-${crypto.randomUUID().slice(0, 8)}`,
              name: 'Voice Note',
              mimeType: 'audio/webm',
              sizeBytes: blob.size,
              dataUrl,
            },
          });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setGlobalError('Microphone permission denied. Enable microphone access to record voice notes.');
    }
  };

  const handleMessageAction = async (
    messageId: string,
    action: 'delete' | 'react' | 'pin',
    emoji?: string,
  ) => {
    if (!activeConversation || !activeUser) return;
    await fetch(
      `/api/messages/${encodeURIComponent(activeConversation.id)}/${encodeURIComponent(messageId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-knts-uid': activeUser.uid,
        },
        body: JSON.stringify({ action, emoji }),
      },
    );
    await loadBootstrap(activeUser.uid);
  };

  const handleSelectExistingAccount = async (uid: string) => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      localStorage.setItem('knts_active_uid', uid);
      localStorage.setItem('knts_signed_out', 'false');
      setActiveUid(uid);
      setSignedOut(false);
      await loadBootstrap(uid);
    } catch {
      setAuthError('Unable to restore selected account session.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleGoogleSignIn = async (email: string, displayName: string) => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, displayName }),
      });
      const data = await res.json();
      if (!res.ok || !data.user?.uid) {
        setAuthError(data.error || 'Google authentication failed.');
        return;
      }
      localStorage.setItem('knts_active_uid', data.user.uid);
      localStorage.setItem('knts_signed_out', 'false');
      setActiveUid(data.user.uid);
      setSignedOut(false);
      await loadBootstrap(data.user.uid);
    } catch {
      setAuthError('Network error during authentication.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSignOut = () => {
    localStorage.setItem('knts_signed_out', 'true');
    setSignedOut(true);
  };

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    if (!activeUser) return;
    await fetch('/api/profile', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-knts-uid': activeUser.uid,
      },
      body: JSON.stringify(updates),
    });
    await loadBootstrap(activeUser.uid);
  };

  const handleToggleBlock = async (targetUid: string, block: boolean) => {
    if (!activeUser) return;
    await fetch('/api/users/block', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-knts-uid': activeUser.uid,
      },
      body: JSON.stringify({ targetUid, block }),
    });
    await loadBootstrap(activeUser.uid);
  };

  const handleReport = async (
    category: string,
    description: string,
    reportedUid?: string,
    messageId?: string,
  ) => {
    if (!activeUser || !activeConversation) return;
    await fetch('/api/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-knts-uid': activeUser.uid,
      },
      body: JSON.stringify({
        reportedUid,
        conversationId: activeConversation.id,
        messageId,
        category,
        description,
      }),
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen w-full liquid-canvas flex items-center justify-center p-6">
        <div className="liquid-shell rounded-3xl px-8 py-6 flex items-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Restoring KNTS session...
          </span>
        </div>
      </div>
    );
  }

  if (signedOut || !activeUser) {
    return (
      <WelcomeAuthScreen
        availableAccounts={bootstrap?.availableAccounts ?? []}
        isAuthenticating={isAuthenticating}
        authError={authError}
        onSelectExistingAccount={handleSelectExistingAccount}
        onGoogleSignIn={handleGoogleSignIn}
        onDismissError={() => setAuthError(null)}
      />
    );
  }

  const otherDirectParticipant =
    activeConversation?.type === 'direct'
      ? activeConversation.participants.find((p) => p.uid !== activeUser.uid)
      : undefined;

  const isBlockedDirect = Boolean(
    otherDirectParticipant && activeUser.blockedUids.includes(otherDirectParticipant.uid),
  );

  const directContactsForGroup = (bootstrap?.availableAccounts ?? []).filter(
    (a) => a.uid !== activeUser.uid,
  );

  const latestOwnMsgId = [...activeMessages]
    .reverse()
    .find((m) => m.senderId === activeUser.uid && !m.deletedAt)?.id;

  return (
    <div className="h-screen w-full liquid-canvas flex items-center justify-center p-0 sm:p-4 lg:p-6 overflow-hidden">
      <div className="w-full h-full max-w-[1260px] liquid-shell sm:rounded-[28px] flex overflow-hidden relative">
        {/* LEFT PANE — CONVERSATION SIDEBAR */}
        <aside
          className={`${
            mobileChatOpen ? 'hidden md:flex' : 'flex'
          } w-full md:w-[340px] lg:w-[368px] shrink-0 flex-col border-r border-slate-200/70 dark:border-slate-700/50 bg-[var(--glass-sidebar)]`}
        >
          {/* Compact Identity & Action Toolbar */}
          <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="flex items-center gap-2.5 px-2 py-1.5 rounded-2xl hover:bg-white/70 dark:hover:bg-slate-800/70 transition-colors min-w-0"
              title="Profile & Settings"
            >
              <AvatarView
                avatarKey={activeUser.avatarKey}
                name={activeUser.displayName}
                size="sm"
                presence={activeUser.presence}
                showPresenceDot
              />
              <div className="text-left min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {activeUser.displayName}
                </div>
                <div className="text-[11px] font-mono-code text-blue-600 dark:text-blue-400">
                  {activeUser.kntsCode}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowAddPerson(true)}
                className="relative h-9 px-3 rounded-full bubble-outgoing text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shadow-sm"
                title="Add Person by KNTS Code"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add</span>
                {pendingIncomingRequestsCount > 0 && (
                  <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {pendingIncomingRequestsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateGroup(true)}
                aria-label="New Group Chat"
                title="New Group Chat"
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
              >
                <Users className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarSearchOpen((v) => !v)}
                aria-label="Search Conversations"
                title="Search Conversations"
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                aria-label="Settings"
                title="Settings"
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Optional Search Input */}
          {sidebarSearchOpen && (
            <div className="px-4 pb-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  placeholder="Search chats, KNTS codes..."
                  className="w-full pl-8 pr-8 py-2 rounded-xl bg-white/85 dark:bg-slate-800/85 border border-white dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {sidebarSearch && (
                  <button
                    type="button"
                    onClick={() => setSidebarSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Segmented Filter Control matching reference screenshot: All | Unread | Mentions 4 */}
          <div className="px-4 py-2">
            <div className="flex items-center p-1 rounded-full bg-slate-200/65 dark:bg-slate-800/75 border border-white/60 dark:border-slate-700/60 shadow-inner">
              <button
                type="button"
                onClick={() => setFilterTab('all')}
                className={`flex-1 py-1.5 px-3 rounded-full text-[13px] font-semibold transition-all whitespace-nowrap ${
                  filterTab === 'all'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('unread')}
                className={`flex-1 py-1.5 px-3 rounded-full text-[13px] font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  filterTab === 'unread'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Unread</span>
                {filterTab === 'unread' && totalUnreadChatsCount > 0 && (
                  <span className="text-[11px] opacity-75 tabular-nums">({totalUnreadChatsCount})</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('mentions')}
                className={`flex-1 py-1.5 px-3 rounded-full text-[13px] font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  filterTab === 'mentions'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Mentions</span>
                {totalMentionsCount > 0 && (
                  <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                    {totalMentionsCount > 99 ? '99+' : totalMentionsCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
            {filteredConversations.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-white/80 dark:bg-slate-800 mx-auto flex items-center justify-center text-blue-600">
                  <Sparkles className="w-5 h-5" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {showArchived
                    ? 'No archived conversations.'
                    : filterTab !== 'all'
                      ? `No ${filterTab} conversations right now.`
                      : 'Start by saving notes in My Space or tapping Add to connect via KNTS code.'}
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = activeConversation?.id === conv.id;
                const showMentionBadge = conv.mentionCount > 0 && conv.id === 'conv-family';
                const unreadDisplay = conv.unreadCount > 99 ? '99+' : String(conv.unreadCount);

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl transition-all text-left min-h-[60px] ${
                      isSelected
                        ? 'liquid-selected-row'
                        : 'hover:bg-white/55 dark:hover:bg-slate-800/45 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <AvatarView
                        avatarKey={conv.avatarKey}
                        groupAvatarKeys={conv.groupAvatarKeys}
                        name={conv.title}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[14.5px] font-semibold text-slate-900 dark:text-white truncate">
                            {conv.title}
                          </span>
                          {conv.type === 'self' && (
                            <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                              Saved
                            </span>
                          )}
                          {conv.pinned && <Pin className="w-3 h-3 text-slate-400 shrink-0" />}
                          {conv.muted && <VolumeX className="w-3 h-3 text-slate-400 shrink-0" />}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {conv.typingUserIds.length > 0 ? (
                            <span className="text-blue-600 dark:text-blue-400 font-medium">
                              Typing...
                            </span>
                          ) : conv.draft ? (
                            <span className="text-rose-600 dark:text-rose-400">
                              Draft: {conv.draft}
                            </span>
                          ) : (
                            conv.lastMessagePreview
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right-aligned badges matching screenshot */}
                    <div className="shrink-0 flex items-center gap-1.5">
                      {showMentionBadge ? (
                        <span className="h-[22px] px-2 rounded-full bg-[#007AFF] text-white text-[11px] font-bold flex items-center gap-0.5 tabular-nums shadow-xs">
                          <span>@</span>
                          <span>{conv.mentionCount}</span>
                        </span>
                      ) : conv.unreadCount > 0 ? (
                        <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                          {unreadDisplay}
                        </span>
                      ) : conv.hasSubtleDot ? (
                        <span
                          className="w-3 h-3 rounded-full bg-slate-300/80 dark:bg-slate-600"
                          title="Support Desk"
                        />
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Archive toggle footer */}
          <div className="px-4 py-2.5 border-t border-slate-200/60 dark:border-slate-700/50 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{showArchived ? 'Back to Active Chats' : 'Archived Chats'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMySpaceVault(true)}
              className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold hover:underline"
            >
              <Vault className="w-3.5 h-3.5" />
              <span>My Space Vault</span>
            </button>
          </div>
        </aside>

        {/* RIGHT PANE — ACTIVE CHAT */}
        <main
          className={`${
            mobileChatOpen ? 'flex' : 'hidden md:flex'
          } flex-1 flex-col min-w-0 bg-white/35 dark:bg-slate-900/30`}
        >
          {!isOnline && (
            <div className="bg-amber-500/90 text-white px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2">
              <WifiOff className="w-3.5 h-3.5" />
              <span>You are offline. Messages sent now can be retried once reconnected.</span>
            </div>
          )}

          {globalError && (
            <div className="bg-rose-500/95 text-white px-4 py-2 text-xs font-medium flex items-center justify-between gap-2">
              <span>{globalError}</span>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                className="underline font-semibold shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeConversation ? (
            <>
              {/* Active Chat Header matching reference screenshot */}
              <header className="px-4 sm:px-6 py-3.5 border-b border-slate-200/60 dark:border-slate-700/50 flex items-center justify-between gap-3 bg-white/40 dark:bg-slate-900/40 backdrop-blur-md">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileChatOpen(false)}
                    aria-label="Back to conversations"
                    className="md:hidden w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <AvatarView
                    avatarKey={activeConversation.avatarKey}
                    groupAvatarKeys={activeConversation.groupAvatarKeys}
                    name={activeConversation.title}
                    size="md"
                    presence={otherDirectParticipant?.presence ?? 'online'}
                    showPresenceDot={activeConversation.type === 'direct'}
                  />
                  <div className="min-w-0">
                    <h1 className="text-[16px] font-bold text-slate-900 dark:text-white truncate">
                      {activeConversation.title}
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {activeConversation.typingUserIds.length > 0
                        ? 'Typing...'
                        : activeConversation.type === 'self'
                          ? 'Private Personal Space · Only you'
                          : activeConversation.type === 'group'
                            ? `${activeConversation.participants.length} members`
                            : otherDirectParticipant?.presence === 'online'
                              ? 'Online'
                              : otherDirectParticipant?.presence === 'away'
                                ? 'Away'
                                : 'Offline'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setChatSearchOpen((v) => !v)}
                    aria-label="Search in conversation"
                    title="Search messages"
                    className="w-10 h-10 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLyriaStudio(true)}
                    className="h-9 px-3 rounded-full bg-white/85 dark:bg-slate-800/85 border border-white dark:border-slate-700 text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1.5 shadow-xs hover:bg-white transition-colors whitespace-nowrap"
                    title="Open Lyria Music Studio"
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Compose Music</span>
                  </button>
                  {activeConversation.type === 'self' && (
                    <button
                      type="button"
                      onClick={() => setShowMySpaceVault(true)}
                      className="h-9 px-3 rounded-full bg-white/85 dark:bg-slate-800/85 border border-white dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 shadow-xs whitespace-nowrap"
                    >
                      <Vault className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Vault</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowInfoDrawer(true)}
                    aria-label="Conversation info"
                    title="Conversation details"
                    className="w-10 h-10 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </div>
              </header>

              {/* Collapsible In-Chat Search */}
              {chatSearchOpen && (
                <div className="px-6 py-2.5 border-b border-slate-200/60 dark:border-slate-700/50 bg-white/50 dark:bg-slate-900/40 flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={chatSearchQuery}
                    onChange={(e) => setChatSearchQuery(e.target.value)}
                    placeholder="Filter messages in this conversation..."
                    className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                  {chatSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setChatSearchQuery('')}
                      className="text-xs text-slate-500 hover:text-slate-800"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}

              {/* Message Feed */}
              <div
                ref={scrollContainerRef}
                onScroll={handleScrollContainer}
                className="flex-1 overflow-y-auto px-4 sm:px-7 py-5 relative"
              >
                {activeMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto">
                    <div className="w-14 h-14 rounded-3xl bg-white/85 dark:bg-slate-800 shadow-sm flex items-center justify-center text-blue-600 mb-3">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {chatSearchQuery ? 'No matching messages' : `Start chatting in ${activeConversation.title}`}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {chatSearchQuery
                        ? 'Try a different keyword or clear the search filter.'
                        : 'Send a text, attachment, voice note, or compose a custom Lyria track.'}
                    </p>
                  </div>
                ) : (
                  activeMessages.map((msg, idx) => {
                    const isOwn = msg.senderId === activeUser.uid;
                    const prev = idx > 0 ? activeMessages[idx - 1] : null;
                    const showSenderLabel = !prev || prev.senderId !== msg.senderId || prev.type === 'system';

                    return (
                      <MessageBubble
                        key={msg.id}
                        message={msg}
                        isOwn={isOwn}
                        isLatestOwn={msg.id === latestOwnMsgId}
                        showSenderLabel={showSenderLabel}
                        currentUid={activeUser.uid}
                        onReply={(m) => {
                          setEditingMessage(null);
                          setReplyTarget(m);
                        }}
                        onReact={(id, emoji) => handleMessageAction(id, 'react', emoji)}
                        onEdit={(m) => {
                          setReplyTarget(null);
                          setEditingMessage(m);
                          setComposerText(m.text);
                        }}
                        onDelete={(id) => handleMessageAction(id, 'delete')}
                        onPin={(id) => handleMessageAction(id, 'pin')}
                        onRetryFailed={(failed) =>
                          sendPayload({
                            conversationId: failed.conversationId,
                            type: failed.type,
                            text: failed.text,
                            attachment: failed.attachment,
                            replyToId: failed.replyToId,
                            existingClientId: failed.clientMessageId,
                          })
                        }
                        onReportMessage={(m) =>
                          handleReport('inappropriate_message', `Reported message: ${m.text}`, m.senderId, m.id)
                        }
                      />
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {showScrollBottom && (
                <button
                  type="button"
                  onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
                  aria-label="Scroll to latest messages"
                  className="absolute bottom-24 right-8 w-10 h-10 rounded-full bg-white/95 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg flex items-center justify-center text-slate-700 dark:text-slate-200"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              )}

              {/* Composer Area */}
              <footer className="p-3 sm:p-4 border-t border-slate-200/60 dark:border-slate-700/50 bg-white/45 dark:bg-slate-900/45 backdrop-blur-md">
                {isBlockedDirect ? (
                  <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-rose-50/90 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                    <span>You blocked {otherDirectParticipant?.displayName}. Unblock to send messages.</span>
                    <button
                      type="button"
                      onClick={() => otherDirectParticipant && handleToggleBlock(otherDirectParticipant.uid, false)}
                      className="font-bold underline shrink-0"
                    >
                      Unblock
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 relative">
                    {(replyTarget || editingMessage) && (
                      <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-white/85 dark:bg-slate-800/85 border border-slate-200/70 dark:border-slate-700 text-xs">
                        <div className="min-w-0">
                          <span className="font-bold text-blue-600 dark:text-blue-400">
                            {editingMessage
                              ? 'Editing message'
                              : `Replying to ${replyTarget?.senderName}`}
                          </span>
                          <p className="text-slate-600 dark:text-slate-300 truncate">
                            {editingMessage ? editingMessage.text : replyTarget?.text}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTarget(null);
                            setEditingMessage(null);
                            setComposerText('');
                          }}
                          className="p-1 text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {showComposerEmoji && (
                      <div className="absolute bottom-16 left-2 z-20 flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-3 py-2 shadow-lg">
                        {COMPOSER_EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => setComposerText((t) => `${t}${em}`)}
                            className="text-lg hover:scale-125 transition-transform"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={handleSendText}
                      className="flex items-end gap-2 bg-white/85 dark:bg-slate-800/85 border border-white dark:border-slate-700/80 rounded-[22px] p-1.5 shadow-sm"
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        onChange={handleFileSelected}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="Attach image or file"
                        title="Attach image or file"
                        className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 transition-colors"
                      >
                        <Paperclip className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowLyriaStudio(true)}
                        aria-label="Generate Lyria Music"
                        title="Generate Music with Lyria"
                        className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 transition-colors"
                      >
                        <Music className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowComposerEmoji((v) => !v)}
                        aria-label="Insert emoji"
                        title="Emoji"
                        className="w-10 h-10 rounded-full hidden sm:flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 transition-colors"
                      >
                        <Smile className="w-4 h-4" />
                      </button>

                      <textarea
                        rows={1}
                        value={composerText}
                        onChange={(e) => handleComposerChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendText();
                          }
                        }}
                        placeholder={
                          activeConversation.type === 'self'
                            ? 'Save a note, link, or reminder to My Space...'
                            : `Message ${activeConversation.title}...`
                        }
                        className="flex-1 bg-transparent py-2.5 px-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none resize-none max-h-28"
                      />

                      {composerText.trim() ? (
                        <button
                          type="submit"
                          aria-label="Send message"
                          className="w-10 h-10 rounded-full bubble-outgoing text-white flex items-center justify-center shrink-0 transition-transform active:scale-95"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={toggleVoiceRecording}
                          aria-label={isRecording ? 'Stop voice recording' : 'Record voice note'}
                          title={isRecording ? 'Stop recording and send' : 'Record voice note'}
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            isRecording
                              ? 'bg-rose-500 text-white animate-pulse'
                              : 'text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        </button>
                      )}
                    </form>
                  </div>
                )}
              </footer>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-slate-500">
              Select a conversation to start messaging.
            </div>
          )}
        </main>
      </div>

      {/* MODALS & DRAWERS */}
      <AddPersonModal
        isOpen={showAddPerson}
        currentUserKnts={activeUser.kntsCode}
        currentUid={activeUser.uid}
        contactRequests={bootstrap?.contactRequests ?? []}
        onClose={() => setShowAddPerson(false)}
        onRefresh={() => loadBootstrap(activeUser.uid)}
        onOpenConversation={(convId) => {
          setSelectedConversationId(convId);
          setMobileChatOpen(true);
        }}
      />

      <CreateGroupModal
        isOpen={showCreateGroup}
        currentUid={activeUser.uid}
        contacts={directContactsForGroup}
        onClose={() => setShowCreateGroup(false)}
        onGroupCreated={async (convId) => {
          await loadBootstrap(activeUser.uid);
          setSelectedConversationId(convId);
          setMobileChatOpen(true);
        }}
      />

      <LyriaMusicModal
        isOpen={showLyriaStudio}
        currentUid={activeUser.uid}
        activeConversationTitle={activeConversation?.title || 'My Space'}
        onClose={() => setShowLyriaStudio(false)}
        onSendMusicToChat={async (attachment, caption) => {
          if (!activeConversation) return;
          await sendPayload({
            conversationId: activeConversation.id,
            type: 'music',
            text: caption,
            attachment,
          });
        }}
        onSavedToSpace={() => loadBootstrap(activeUser.uid)}
      />

      <MySpacePanel
        isOpen={showMySpaceVault}
        items={bootstrap?.savedItems ?? []}
        currentUid={activeUser.uid}
        onClose={() => setShowMySpaceVault(false)}
        onRefresh={() => loadBootstrap(activeUser.uid)}
      />

      <SettingsModal
        isOpen={showSettings}
        user={activeUser}
        theme={theme}
        reducedMotion={reducedMotion}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onToggleReducedMotion={() => setReducedMotion((v) => !v)}
        onClose={() => setShowSettings(false)}
        onSaveProfile={handleSaveProfile}
        onSignOut={handleSignOut}
        onUnblockUser={(uid) => handleToggleBlock(uid, false)}
      />

      <ConversationInfoDrawer
        isOpen={showInfoDrawer}
        conversation={activeConversation}
        messages={activeMessages}
        currentUid={activeUser.uid}
        isBlocked={isBlockedDirect}
        onClose={() => setShowInfoDrawer(false)}
        onToggleMeta={async (field) => {
          if (!activeConversation) return;
          await fetch(`/api/conversations/${encodeURIComponent(activeConversation.id)}/meta`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'x-knts-uid': activeUser.uid,
            },
            body: JSON.stringify({ [field]: !activeConversation[field] }),
          });
          await loadBootstrap(activeUser.uid);
        }}
        onToggleBlock={handleToggleBlock}
        onSubmitReport={(cat, desc, targetUid) => handleReport(cat, desc, targetUid)}
      />
    </div>
  );
}
