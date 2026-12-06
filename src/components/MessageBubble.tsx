import React, { useState } from 'react';
import {
  Check,
  CheckCheck,
  Copy,
  Disc3,
  Download,
  Edit3,
  FileText,
  Flag,
  Pin,
  RefreshCw,
  Reply,
  SmilePlus,
  Trash2,
} from 'lucide-react';
import type { ChatMessage } from '../types/chat';

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  isLatestOwn: boolean;
  showSenderLabel: boolean;
  currentUid: string;
  onReply: (msg: ChatMessage) => void;
  onReact: (messageId: string, emoji: string) => void;
  onEdit: (msg: ChatMessage) => void;
  onDelete: (messageId: string) => void;
  onPin: (messageId: string) => void;
  onRetryFailed?: (msg: ChatMessage) => void;
  onReportMessage: (msg: ChatMessage) => void;
}

const QUICK_EMOJIS = ['👍', '❤️', '✨', '😂', '🚀'];

function formatMsgTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  isLatestOwn,
  showSenderLabel,
  currentUid,
  onReply,
  onReact,
  onEdit,
  onDelete,
  onPin,
  onRetryFailed,
  onReportMessage,
}) => {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [copied, setCopied] = useState(false);

  if (message.type === 'system') {
    return (
      <div className="flex justify-center my-2">
        <div className="px-3.5 py-1.5 rounded-full bg-white/65 dark:bg-slate-800/70 border border-white/80 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 text-center">
          {message.text}
        </div>
      </div>
    );
  }

  const timeStr = formatMsgTime(message.createdAt);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text || message.attachment?.name || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className={`group flex flex-col ${isOwn ? 'items-end' : 'items-start'} mb-4`}
    >
      {/* Timestamp & Sender Hierarchy matching screenshot */}
      {showSenderLabel && (
        <div
          className={`flex items-center gap-2 text-[12px] mb-1.5 px-1 ${
            isOwn ? 'justify-end text-slate-500 dark:text-slate-400' : 'justify-start'
          }`}
        >
          {isOwn ? (
            <>
              <span className="font-mono-code text-[11px]">{timeStr}</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">{message.senderName}</span>
            </>
          ) : (
            <>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{message.senderName}</span>
              <span className="font-mono-code text-[11px] text-slate-400 dark:text-slate-500">{timeStr}</span>
            </>
          )}
        </div>
      )}

      <div className={`relative max-w-[82%] sm:max-w-[70%] flex items-end gap-1.5 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
        {/* Main Bubble */}
        <div
          className={`px-4 py-3 rounded-[20px] text-[14.5px] leading-[1.45] transition-all ${
            message.deletedAt
              ? 'bg-slate-200/60 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 italic border border-slate-300/50 dark:border-slate-700'
              : isOwn
                ? 'bubble-outgoing text-white'
                : 'bubble-incoming text-slate-800 dark:text-slate-100'
          }`}
        >
          {message.pinned && !message.deletedAt && (
            <div className={`flex items-center gap-1 text-[10px] font-semibold mb-1 ${isOwn ? 'text-blue-100' : 'text-amber-600 dark:text-amber-400'}`}>
              <Pin className="w-3 h-3" />
              <span>Pinned</span>
            </div>
          )}

          {message.replyToSnippet && !message.deletedAt && (
            <div
              className={`mb-2 px-2.5 py-1.5 rounded-xl text-xs border-l-2 ${
                isOwn
                  ? 'bg-white/15 border-white/70 text-blue-50'
                  : 'bg-slate-200/70 dark:bg-slate-700/60 border-blue-500 text-slate-600 dark:text-slate-300'
              }`}
            >
              <div className="font-semibold text-[11px]">{message.replyToSender}</div>
              <div className="truncate">{message.replyToSnippet}</div>
            </div>
          )}

          {message.deletedAt ? (
            <span>This message was deleted.</span>
          ) : (
            <>
              {/* Image Attachment */}
              {message.type === 'image' && message.attachment && (
                <div className="mb-2 overflow-hidden rounded-xl border border-white/25">
                  <img
                    src={message.attachment.dataUrl}
                    alt={message.attachment.name}
                    className="max-h-64 w-auto object-cover rounded-xl"
                  />
                </div>
              )}

              {/* Document / File Attachment */}
              {message.type === 'file' && message.attachment && (
                <a
                  href={message.attachment.dataUrl}
                  download={message.attachment.name}
                  className={`mb-1.5 flex items-center gap-2.5 p-2.5 rounded-xl ${
                    isOwn
                      ? 'bg-white/15 hover:bg-white/25 text-white'
                      : 'bg-white/80 dark:bg-slate-700/70 hover:bg-white text-slate-800 dark:text-white'
                  } transition-colors`}
                >
                  <FileText className="w-5 h-5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{message.attachment.name}</div>
                    <div className="text-[10px] opacity-80">
                      {(message.attachment.sizeBytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <Download className="w-4 h-4 shrink-0" />
                </a>
              )}

              {/* Voice Note */}
              {message.type === 'voice' && message.attachment && (
                <div className="mb-1.5 min-w-[220px]">
                  <div className="text-[11px] font-medium mb-1 opacity-90">Voice Note</div>
                  <audio controls src={message.attachment.dataUrl} className="w-full h-9" />
                </div>
              )}

              {/* Lyria Music Track */}
              {message.type === 'music' && message.attachment && (
                <div
                  className={`mb-2 p-3 rounded-2xl min-w-[240px] sm:min-w-[280px] ${
                    isOwn
                      ? 'bg-white/15 border border-white/25 text-white'
                      : 'bg-white/85 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700 text-slate-900 dark:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${isOwn ? 'bg-white/20' : 'bg-blue-600 text-white'}`}>
                      <Disc3 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate">{message.attachment.name}</div>
                      <div className="text-[10px] opacity-80 font-mono-code">
                        {message.attachment.modelUsed || 'Lyria Audio'}
                      </div>
                    </div>
                  </div>
                  <audio controls src={message.attachment.dataUrl} className="w-full h-9" />
                  {message.attachment.lyrics && (
                    <div className="mt-2 text-[11px] opacity-90 max-h-20 overflow-y-auto whitespace-pre-wrap">
                      {message.attachment.lyrics}
                    </div>
                  )}
                </div>
              )}

              {/* Text Content */}
              {message.text && (
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
              )}

              {message.editedAt && (
                <span className={`block text-[10px] mt-1 ${isOwn ? 'text-blue-100' : 'text-slate-400'}`}>
                  Edited
                </span>
              )}
            </>
          )}
        </div>

        {/* Hover Actions */}
        {!message.deletedAt && (
          <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center gap-0.5 bg-white/90 dark:bg-slate-800/95 border border-slate-200/80 dark:border-slate-700 rounded-full px-1.5 py-1 shadow-sm shrink-0">
            <button
              type="button"
              onClick={() => setShowEmojiPicker((v) => !v)}
              aria-label="React to message"
              className="p-1 text-slate-500 hover:text-blue-600 rounded-full"
            >
              <SmilePlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onReply(message)}
              aria-label="Reply to message"
              className="p-1 text-slate-500 hover:text-blue-600 rounded-full"
            >
              <Reply className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy message"
              className="p-1 text-slate-500 hover:text-blue-600 rounded-full"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onPin(message.id)}
              aria-label="Pin message"
              className="p-1 text-slate-500 hover:text-amber-500 rounded-full"
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
            {isOwn ? (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(message)}
                  aria-label="Edit message"
                  className="p-1 text-slate-500 hover:text-blue-600 rounded-full"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(message.id)}
                  aria-label="Delete message"
                  className="p-1 text-slate-500 hover:text-rose-600 rounded-full"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onReportMessage(message)}
                aria-label="Report message"
                className="p-1 text-slate-500 hover:text-rose-600 rounded-full"
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {showEmojiPicker && (
          <div className="absolute -top-9 right-0 z-20 flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full px-2 py-1 shadow-lg">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onReact(message.id, emoji);
                  setShowEmojiPicker(false);
                }}
                className="hover:scale-125 transition-transform text-sm px-0.5"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Reactions */}
      {message.reactions.length > 0 && !message.deletedAt && (
        <div className="flex flex-wrap gap-1 mt-1 px-1">
          {message.reactions.map((r) => {
            const iReacted = r.userIds.includes(currentUid);
            return (
              <button
                key={r.emoji}
                type="button"
                onClick={() => onReact(message.id, r.emoji)}
                className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                  iReacted
                    ? 'bg-blue-50 dark:bg-blue-950/70 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-200'
                    : 'bg-white/80 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {r.emoji} {r.userIds.length}
              </button>
            );
          })}
        </div>
      )}

      {/* Truthful Delivery / Read Receipt */}
      {isOwn && (isLatestOwn || message.status === 'failed' || message.status === 'pending') && (
        <div className="flex items-center gap-1 mt-1 px-1 text-[11px] text-slate-500 dark:text-slate-400">
          {message.status === 'failed' ? (
            <button
              type="button"
              onClick={() => onRetryFailed?.(message)}
              className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1 hover:underline"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Failed · Tap to retry</span>
            </button>
          ) : message.status === 'pending' ? (
            <span>Sending...</span>
          ) : message.status === 'read' ? (
            <>
              <CheckCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Read</span>
            </>
          ) : message.status === 'delivered' ? (
            <>
              <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
              <span>Delivered</span>
            </>
          ) : (
            <>
              <Check className="w-3.5 h-3.5 text-slate-400" />
              <span>Sent</span>
            </>
          )}
        </div>
      )}
    </div>
  );
};
