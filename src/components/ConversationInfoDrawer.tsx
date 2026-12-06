import React, { useState } from 'react';
import {
  Archive,
  BellOff,
  Download,
  Flag,
  Pin,
  ShieldBan,
  X,
} from 'lucide-react';
import type { ChatMessage, ConversationSummary } from '../types/chat';
import { AvatarView } from './AvatarView';

interface ConversationInfoDrawerProps {
  isOpen: boolean;
  conversation: ConversationSummary | null;
  messages: ChatMessage[];
  currentUid: string;
  isBlocked: boolean;
  onClose: () => void;
  onToggleMeta: (field: 'pinned' | 'muted' | 'archived') => Promise<void>;
  onToggleBlock: (targetUid: string, block: boolean) => Promise<void>;
  onSubmitReport: (category: string, description: string, targetUid?: string) => Promise<void>;
}

export const ConversationInfoDrawer: React.FC<ConversationInfoDrawerProps> = ({
  isOpen,
  conversation,
  messages,
  currentUid,
  isBlocked,
  onClose,
  onToggleMeta,
  onToggleBlock,
  onSubmitReport,
}) => {
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportCategory, setReportCategory] = useState('spam');
  const [reportDescription, setReportDescription] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);

  if (!isOpen || !conversation) return null;

  const otherDirect =
    conversation.type === 'direct'
      ? conversation.participants.find((p) => p.uid !== currentUid)
      : undefined;

  const pinnedMessages = messages.filter((m) => m.pinned && !m.deletedAt);

  const handleExportChat = () => {
    const blob = new Blob([JSON.stringify({ conversation, messages }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `knts-chat-${conversation.title.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmitReport(reportCategory, reportDescription, otherDirect?.uid);
    setReportSubmitted(true);
    setReportDescription('');
    setTimeout(() => {
      setShowReportForm(false);
      setReportSubmitted(false);
    }, 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/30 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Conversation Details"
    >
      <div className="w-full max-w-sm h-full liquid-shell rounded-l-[28px] p-6 overflow-y-auto flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Details</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close conversation details"
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center pb-4 border-b border-slate-200/70 dark:border-slate-700/60">
          <AvatarView
            avatarKey={conversation.avatarKey}
            groupAvatarKeys={conversation.groupAvatarKeys}
            name={conversation.title}
            size="xl"
            presence={otherDirect?.presence}
            showPresenceDot={Boolean(otherDirect)}
          />
          <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
            {conversation.title}
          </h3>
          {otherDirect ? (
            <p className="text-xs font-mono-code text-blue-600 dark:text-blue-400">
              {otherDirect.kntsCode}
            </p>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {conversation.subtitle || `${conversation.participants.length} participants`}
            </p>
          )}
        </div>

        {/* Quick Toggles */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onToggleMeta('pinned')}
            className={`p-3 rounded-2xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-colors ${
              conversation.pinned
                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-200'
                : 'bg-white/75 dark:bg-slate-800/75 border-white/80 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Pin className="w-4 h-4" />
            <span>{conversation.pinned ? 'Pinned' : 'Pin'}</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleMeta('muted')}
            className={`p-3 rounded-2xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-colors ${
              conversation.muted
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-200'
                : 'bg-white/75 dark:bg-slate-800/75 border-white/80 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <BellOff className="w-4 h-4" />
            <span>{conversation.muted ? 'Muted' : 'Mute'}</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleMeta('archived')}
            className={`p-3 rounded-2xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-colors ${
              conversation.archived
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                : 'bg-white/75 dark:bg-slate-800/75 border-white/80 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Archive className="w-4 h-4" />
            <span>{conversation.archived ? 'Archived' : 'Archive'}</span>
          </button>
        </div>

        {/* Participants for groups */}
        {conversation.type === 'group' && (
          <div>
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Members ({conversation.participants.length})
            </h4>
            <div className="space-y-2">
              {conversation.participants.map((p) => (
                <div
                  key={p.uid}
                  className="flex items-center justify-between p-2 rounded-xl bg-white/70 dark:bg-slate-800/60"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarView avatarKey={p.avatarKey} name={p.displayName} size="sm" presence={p.presence} showPresenceDot />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {p.displayName}
                      </div>
                      <div className="text-[11px] font-mono-code text-slate-500">{p.kntsCode}</div>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 capitalize">{p.role}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pinned Messages */}
        <div>
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Pinned Messages ({pinnedMessages.length})
          </h4>
          {pinnedMessages.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No pinned messages yet.</p>
          ) : (
            <div className="space-y-1.5">
              {pinnedMessages.map((pm) => (
                <div
                  key={pm.id}
                  className="p-2.5 rounded-xl bg-white/75 dark:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200"
                >
                  <div className="font-semibold text-[11px] text-blue-600 dark:text-blue-400">
                    {pm.senderName}
                  </div>
                  <div className="line-clamp-2">{pm.text || pm.attachment?.name}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Export & Moderation */}
        <div className="mt-auto space-y-2 pt-3 border-t border-slate-200/70 dark:border-slate-700/60">
          <button
            type="button"
            onClick={handleExportChat}
            className="w-full py-2.5 px-4 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-white flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Export Conversation</span>
          </button>

          {otherDirect && (
            <button
              type="button"
              onClick={() => onToggleBlock(otherDirect.uid, !isBlocked)}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <ShieldBan className="w-4 h-4" />
              <span>{isBlocked ? `Unblock ${otherDirect.displayName}` : `Block ${otherDirect.displayName}`}</span>
            </button>
          )}

          {conversation.type !== 'self' && (
            <button
              type="button"
              onClick={() => setShowReportForm((v) => !v)}
              className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800 flex items-center justify-center gap-2"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Report Conversation</span>
            </button>
          )}

          {showReportForm && (
            <form onSubmit={handleReportSubmit} className="p-3 rounded-2xl bg-white/80 dark:bg-slate-800/80 space-y-2">
              {reportSubmitted ? (
                <div className="text-xs font-semibold text-emerald-600 text-center py-2">
                  Report submitted securely.
                </div>
              ) : (
                <>
                  <select
                    value={reportCategory}
                    onChange={(e) => setReportCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <option value="spam">Spam or unsolicited contact</option>
                    <option value="harassment">Harassment or abuse</option>
                    <option value="impersonation">Impersonation</option>
                    <option value="other">Other safety concern</option>
                  </select>
                  <textarea
                    rows={2}
                    value={reportDescription}
                    onChange={(e) => setReportDescription(e.target.value)}
                    placeholder="Optional context..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs resize-none"
                  />
                  <button
                    type="submit"
                    className="w-full py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                  >
                    Submit Report
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
