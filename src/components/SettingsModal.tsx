import React, { useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Download,
  Lock,
  LogOut,
  Moon,
  QrCode,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { UserProfile } from '../types/chat';
import { AvatarView } from './AvatarView';

interface SettingsModalProps {
  isOpen: boolean;
  user: UserProfile;
  theme: 'light' | 'dark';
  reducedMotion: boolean;
  onToggleTheme: () => void;
  onToggleReducedMotion: () => void;
  onClose: () => void;
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onSignOut: () => void;
  onUnblockUser: (targetUid: string) => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  user,
  theme,
  reducedMotion,
  onToggleTheme,
  onToggleReducedMotion,
  onClose,
  onSaveProfile,
  onSignOut,
  onUnblockUser,
}) => {
  const [section, setSection] = useState<'profile' | 'privacy' | 'notifications' | 'security'>('profile');
  const [displayName, setDisplayName] = useState(user.displayName);
  const [about, setAbout] = useState(user.about);
  const [copiedKnts, setCopiedKnts] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveProfile({ displayName, about });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(user.kntsCode);
      setCopiedKnts(true);
      setTimeout(() => setCopiedKnts(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleExportAll = async () => {
    const res = await fetch('/api/export', {
      headers: { 'x-knts-uid': user.uid },
    });
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `knts-account-export-${user.kntsCode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="KNTS Profile and Settings"
    >
      <div className="w-full max-w-2xl liquid-shell rounded-[28px] overflow-hidden flex flex-col max-h-[86vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-slate-700/60">
          <div className="flex items-center gap-3">
            <AvatarView avatarKey={user.avatarKey} name={user.displayName} size="sm" presence={user.presence} showPresenceDot />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {user.displayName}
              </h2>
              <p className="text-xs font-mono-code text-blue-600 dark:text-blue-400">
                {user.kntsCode} · {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row flex-1 overflow-hidden">
          {/* Left Tabs */}
          <nav className="sm:w-48 p-3 border-b sm:border-b-0 sm:border-r border-slate-200/70 dark:border-slate-700/60 flex sm:flex-col gap-1 overflow-x-auto">
            {[
              { id: 'profile', label: 'Identity & Theme', icon: User },
              { id: 'privacy', label: 'Privacy & Blocks', icon: Shield },
              { id: 'notifications', label: 'Notifications', icon: Bell },
              { id: 'security', label: 'Security & Data', icon: Lock },
            ].map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id as typeof section)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Content */}
          <div className="flex-1 p-6 overflow-y-auto space-y-5">
            {section === 'profile' && (
              <>
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-800/75 border border-white/90 dark:border-slate-700 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <QrCode className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Your KNTS Identity Code</div>
                      <div className="text-lg font-bold font-mono-code text-slate-900 dark:text-white tracking-wider">
                        {user.kntsCode}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-white flex items-center gap-1.5"
                  >
                    {copiedKnts ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKnts ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      About / Status Bio
                    </label>
                    <input
                      type="text"
                      value={about}
                      onChange={(e) => setAbout(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="px-4 py-2 rounded-xl bubble-outgoing text-white text-xs font-semibold"
                  >
                    {saving ? 'Saving...' : 'Save Profile'}
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">Appearance</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Switch between Light and Dark liquid glass
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleTheme}
                      className="px-3.5 py-2 rounded-xl bg-white/85 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-white flex items-center gap-2"
                    >
                      {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-400" />}
                      <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">Reduce Motion</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Minimize spring animations and transitions
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleReducedMotion}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                        reducedMotion
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {reducedMotion ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {section === 'privacy' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Online Presence</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Show your green online dot to contacts
                    </div>
                  </div>
                  <select
                    value={user.privacy.presenceVisibility}
                    onChange={(e) =>
                      onSaveProfile({
                        privacy: {
                          ...user.privacy,
                          presenceVisibility: e.target.value as 'everyone' | 'contacts' | 'nobody',
                        },
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-white"
                  >
                    <option value="everyone">Everyone</option>
                    <option value="contacts">Contacts</option>
                    <option value="nobody">Nobody</option>
                  </select>
                </div>

                {[
                  {
                    key: 'readReceipts' as const,
                    title: 'Read Receipts',
                    desc: 'Let participants see when you read messages',
                  },
                  {
                    key: 'typingIndicators' as const,
                    title: 'Typing Indicators',
                    desc: 'Show when you are composing a reply',
                  },
                  {
                    key: 'allowUnknownRequests' as const,
                    title: 'Allow KNTS Lookup Requests',
                    desc: 'Allow others who find your KNTS code to send requests',
                  },
                ].map((ctrl) => (
                  <div key={ctrl.key} className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{ctrl.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{ctrl.desc}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveProfile({
                          privacy: {
                            ...user.privacy,
                            [ctrl.key]: !user.privacy[ctrl.key],
                          },
                        })
                      }
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                        user.privacy[ctrl.key]
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {user.privacy[ctrl.key] ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                ))}

                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/60">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Blocked Accounts ({user.blockedUids.length})
                  </div>
                  {user.blockedUids.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">No blocked users.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {user.blockedUids.map((bUid) => (
                        <div
                          key={bUid}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/75 dark:bg-slate-800/75 text-xs"
                        >
                          <span className="font-mono-code text-slate-800 dark:text-slate-200">{bUid}</span>
                          <button
                            type="button"
                            onClick={() => onUnblockUser(bUid)}
                            className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                          >
                            Unblock
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {section === 'notifications' && (
              <div className="space-y-4">
                {[
                  {
                    key: 'enabled' as const,
                    title: 'Message Alerts',
                    desc: 'Show badges and alert banners for incoming messages',
                  },
                  {
                    key: 'showPreviews' as const,
                    title: 'Notification Previews',
                    desc: 'Display message snippet inside incoming notifications',
                  },
                  {
                    key: 'quietHoursEnabled' as const,
                    title: 'Quiet Hours',
                    desc: `Silence alerts between ${user.notifications.quietHoursStart} and ${user.notifications.quietHoursEnd}`,
                  },
                ].map((ctrl) => (
                  <div key={ctrl.key} className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{ctrl.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{ctrl.desc}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveProfile({
                          notifications: {
                            ...user.notifications,
                            [ctrl.key]: !user.notifications[ctrl.key],
                          },
                        })
                      }
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                        user.notifications[ctrl.key]
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {user.notifications[ctrl.key] ? 'On' : 'Off'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {section === 'security' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  <strong>Encryption Disclosure:</strong> KNTS Chat enforces transport encryption (TLS) and server-side participant/ownership rules. Full client-side End-to-End Encryption (E2EE) with per-device identity keys is not implemented in this release.
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/75 border border-white/90 dark:border-slate-700">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Export Account Data</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Download profile, conversations, and My Space items as JSON
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportAll}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export</span>
                  </button>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignOut();
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out / Switch Account</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
