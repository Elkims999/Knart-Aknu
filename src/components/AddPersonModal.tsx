import React, { useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Search,
  Share2,
  ShieldBan,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import type { ContactRequest } from '../types/chat';
import { AvatarView } from './AvatarView';

interface LookupProfile {
  uid: string;
  kntsCode: string;
  displayName: string;
  about: string;
  avatarKey: string;
  alreadyConnected: boolean;
  requestPending: boolean;
  isSelf: boolean;
  isBlocked: boolean;
}

interface AddPersonModalProps {
  isOpen: boolean;
  currentUserKnts: string;
  currentUid: string;
  contactRequests: ContactRequest[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onOpenConversation: (conversationId: string) => void;
}

export const AddPersonModal: React.FC<AddPersonModalProps> = ({
  isOpen,
  currentUserKnts,
  currentUid,
  contactRequests,
  onClose,
  onRefresh,
  onOpenConversation,
}) => {
  const [tab, setTab] = useState<'lookup' | 'requests'>('lookup');
  const [codeInput, setCodeInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);
  const [foundProfile, setFoundProfile] = useState<LookupProfile | null>(null);
  const [requestStatus, setRequestStatus] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  if (!isOpen) return null;

  const incomingRequests = contactRequests.filter(
    (r) => r.receiverUid === currentUid && r.status === 'pending',
  );
  const outgoingRequests = contactRequests.filter(
    (r) => r.senderUid === currentUid && r.status === 'pending',
  );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotFoundCode(null);
    setFoundProfile(null);
    setRequestStatus(null);

    const normalized = codeInput.trim().toUpperCase();
    if (!/^KNTS\d{6}$/.test(normalized)) {
      setErrorMsg('Enter a valid 10-character KNTS code (KNTS followed by 6 digits, e.g. KNTS482910).');
      return;
    }

    setIsSearching(true);
    try {
      const res = await fetch(`/api/contacts/lookup?code=${encodeURIComponent(normalized)}`, {
        headers: { 'x-knts-uid': currentUid },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Search failed. Please try again.');
        return;
      }
      if (data.found) {
        setFoundProfile(data.profile);
      } else {
        setNotFoundCode(data.normalizedCode || normalized);
      }
    } catch {
      setErrorMsg('Network unavailable while searching KNTS directory.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendRequest = async () => {
    if (!foundProfile) return;
    setErrorMsg(null);
    setActionBusyId(foundProfile.uid);
    try {
      const res = await fetch('/api/contacts/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-knts-uid': currentUid,
        },
        body: JSON.stringify({ targetUid: foundProfile.uid }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not send contact request.');
        return;
      }
      setRequestStatus(`Contact request sent to ${foundProfile.displayName} (${foundProfile.kntsCode}).`);
      setFoundProfile({ ...foundProfile, requestPending: true });
      await onRefresh();
    } catch {
      setErrorMsg('Failed to send contact request.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRespond = async (requestId: string, decision: 'accept' | 'decline' | 'block') => {
    setActionBusyId(requestId);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/contacts/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-knts-uid': currentUid,
        },
        body: JSON.stringify({ requestId, decision }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not process contact request.');
        return;
      }
      await onRefresh();
      if (decision === 'accept' && data.conversationId) {
        onOpenConversation(data.conversationId);
        onClose();
      }
    } catch {
      setErrorMsg('Network error while updating contact request.');
    } finally {
      setActionBusyId(null);
    }
  };

  const inviteText = `Add me on KNTS Chat using my identity code: ${currentUserKnts} (${window.location.origin})`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteText);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      setErrorMsg('Clipboard access denied.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join me on KNTS Chat',
          text: inviteText,
          url: window.location.origin,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      await handleCopyInvite();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add Person by KNTS Code"
    >
      <div className="w-full max-w-md liquid-shell rounded-[26px] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/60">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Add Person</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your code: <span className="font-mono-code font-semibold text-blue-600 dark:text-blue-400">{currentUserKnts}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Add Person dialog"
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="flex p-1 rounded-full bg-slate-200/70 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setTab('lookup')}
              className={`flex-1 py-1.5 px-3 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                tab === 'lookup'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Find by KNTS Code
            </button>
            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`flex-1 py-1.5 px-3 rounded-full text-xs font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                tab === 'requests'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>Requests</span>
              {incomingRequests.length > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {incomingRequests.length}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {errorMsg && (
            <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {requestStatus && (
            <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
              {requestStatus}
            </div>
          )}

          {tab === 'lookup' ? (
            <>
              <form onSubmit={handleSearch} className="space-y-3">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Enter 10-character KNTS code (try <span className="font-mono-code">KNTS482910</span> or <span className="font-mono-code">KNTS629418</span>)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                      maxLength={10}
                      placeholder="KNTS123456"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700 text-sm font-mono-code uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSearching}
                    className="px-4 py-2.5 rounded-xl bubble-outgoing text-white text-sm font-semibold shrink-0 disabled:opacity-60 flex items-center gap-1.5"
                  >
                    {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
                  </button>
                </div>
              </form>

              {foundProfile && (
                <div className="mt-5 p-4 rounded-2xl bg-white/85 dark:bg-slate-800/80 border border-white/90 dark:border-slate-700 shadow-sm">
                  <div className="flex items-center gap-3">
                    <AvatarView avatarKey={foundProfile.avatarKey} name={foundProfile.displayName} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {foundProfile.displayName}
                      </div>
                      <div className="text-xs font-mono-code text-blue-600 dark:text-blue-400">
                        {foundProfile.kntsCode}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                        {foundProfile.about}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4">
                    {foundProfile.isSelf ? (
                      <div className="text-xs text-slate-500 text-center py-2">
                        This is your own KNTS identity.
                      </div>
                    ) : foundProfile.isBlocked ? (
                      <div className="text-xs text-rose-600 text-center py-2">
                        Contact unavailable due to block settings.
                      </div>
                    ) : foundProfile.alreadyConnected ? (
                      <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium text-center py-2">
                        Already connected in your conversations.
                      </div>
                    ) : foundProfile.requestPending ? (
                      <div className="text-xs text-amber-600 dark:text-amber-400 font-medium text-center py-2">
                        Contact request is pending approval.
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={actionBusyId === foundProfile.uid}
                        onClick={handleSendRequest}
                        className="w-full py-2.5 px-4 rounded-xl bubble-outgoing text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Send Contact Request</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {notFoundCode && (
                <div className="mt-5 p-4 rounded-2xl bg-white/80 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700 text-center">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No KNTS account found for <span className="font-mono-code">{notFoundCode}</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Double-check the 6 digits or share your invitation link below.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="flex-1 py-2 px-3 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-xs font-semibold text-slate-800 dark:text-white flex items-center justify-center gap-1.5"
                    >
                      {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedInvite ? 'Copied' : 'Copy Invite'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="flex-1 py-2 px-3 rounded-xl bubble-outgoing text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share Invite</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Invite someone directly
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="px-3 py-1.5 rounded-lg bg-white/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1"
                  >
                    {copiedInvite ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedInvite ? 'Copied' : 'Copy Code'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="px-3 py-1.5 rounded-lg bg-white/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Incoming Requests ({incomingRequests.length})
                </h3>
                {incomingRequests.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center rounded-2xl bg-white/50 dark:bg-slate-800/40">
                    No pending contact requests.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {incomingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-2xl bg-white/85 dark:bg-slate-800/80 border border-white/90 dark:border-slate-700 shadow-sm"
                      >
                        <div className="flex items-center gap-3">
                          <AvatarView avatarKey={req.senderAvatarKey} name={req.senderName} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {req.senderName}
                            </div>
                            <div className="text-xs font-mono-code text-slate-500 dark:text-slate-400">
                              {req.senderKntsCode}
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            disabled={actionBusyId === req.id}
                            onClick={() => handleRespond(req.id, 'accept')}
                            className="flex-1 py-1.5 px-3 rounded-xl bubble-outgoing text-white text-xs font-semibold flex items-center justify-center gap-1"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Accept</span>
                          </button>
                          <button
                            type="button"
                            disabled={actionBusyId === req.id}
                            onClick={() => handleRespond(req.id, 'decline')}
                            className="py-1.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            <span>Decline</span>
                          </button>
                          <button
                            type="button"
                            disabled={actionBusyId === req.id}
                            onClick={() => handleRespond(req.id, 'block')}
                            aria-label={`Block ${req.senderName}`}
                            className="py-1.5 px-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-center justify-center"
                          >
                            <ShieldBan className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {outgoingRequests.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Sent Requests ({outgoingRequests.length})
                  </h3>
                  <div className="space-y-2">
                    {outgoingRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-3 rounded-xl bg-white/65 dark:bg-slate-800/55 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white">{req.receiverName}</span>{' '}
                          <span className="font-mono-code text-slate-500">({req.receiverKntsCode})</span>
                        </div>
                        <span className="text-amber-600 dark:text-amber-400 font-medium">Pending</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
