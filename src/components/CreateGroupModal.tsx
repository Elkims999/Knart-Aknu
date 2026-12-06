import React, { useState } from 'react';
import { Check, Loader2, Users, X } from 'lucide-react';
import { AvatarView } from './AvatarView';

interface ContactOption {
  uid: string;
  kntsCode: string;
  displayName: string;
  avatarKey: string;
}

interface CreateGroupModalProps {
  isOpen: boolean;
  currentUid: string;
  contacts: ContactOption[];
  onClose: () => void;
  onGroupCreated: (conversationId: string) => Promise<void>;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  isOpen,
  currentUid,
  contacts,
  onClose,
  onGroupCreated,
}) => {
  const [title, setTitle] = useState('');
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const toggleUid = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!title.trim()) {
      setErrorMsg('Enter a group name.');
      return;
    }
    if (selectedUids.length === 0) {
      setErrorMsg('Select at least one participant.');
      return;
    }

    setIsCreating(true);
    try {
      const res = await fetch('/api/conversations/group', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-knts-uid': currentUid,
        },
        body: JSON.stringify({ title: title.trim(), memberUids: selectedUids }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not create group.');
        return;
      }
      setTitle('');
      setSelectedUids([]);
      if (data.conversationId) {
        await onGroupCreated(data.conversationId);
      }
      onClose();
    } catch {
      setErrorMsg('Network error creating group.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create Group Chat"
    >
      <div className="w-full max-w-md liquid-shell rounded-[26px] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/60">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">New Group Chat</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close group creation modal"
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Group Name
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Design Review"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Select Members ({selectedUids.length} chosen)
            </label>
            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {contacts.map((c) => {
                const selected = selectedUids.includes(c.uid);
                return (
                  <button
                    key={c.uid}
                    type="button"
                    onClick={() => toggleUid(c.uid)}
                    className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-all text-left ${
                      selected
                        ? 'bg-blue-50/90 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700'
                        : 'bg-white/70 dark:bg-slate-800/60 border-white/80 dark:border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarView avatarKey={c.avatarKey} name={c.displayName} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {c.displayName}
                        </div>
                        <div className="text-[11px] font-mono-code text-slate-500 dark:text-slate-400">
                          {c.kntsCode}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                        selected
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={isCreating}
            className="w-full py-2.5 px-4 rounded-xl bubble-outgoing text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isCreating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Group...</span>
              </>
            ) : (
              <span>Create Group</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
