import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, Lock, MessageCircle, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { AvatarView } from './AvatarView';

interface AvailableAccount {
  uid: string;
  kntsCode: string;
  displayName: string;
  email: string;
  avatarKey: string;
}

interface WelcomeAuthScreenProps {
  availableAccounts: AvailableAccount[];
  isAuthenticating: boolean;
  authError: string | null;
  onSelectExistingAccount: (uid: string) => void;
  onGoogleSignIn: (email: string, displayName: string) => Promise<void>;
  onDismissError: () => void;
}

export const WelcomeAuthScreen: React.FC<WelcomeAuthScreenProps> = ({
  availableAccounts,
  isAuthenticating,
  authError,
  onSelectExistingAccount,
  onGoogleSignIn,
  onDismissError,
}) => {
  const [showNewAccountForm, setShowNewAccountForm] = useState(false);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (!email.trim() || !email.includes('@')) {
      setValidationError('Enter a valid Google email address to continue.');
      return;
    }
    await onGoogleSignIn(email.trim(), displayName.trim());
  };

  return (
    <div className="min-h-screen w-full liquid-canvas flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl liquid-shell rounded-[28px] p-6 sm:p-10">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200/70 dark:border-slate-700/60">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bubble-outgoing flex items-center justify-center text-white shadow-lg">
              <MessageCircle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                KNTS Chat
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Private liquid-glass messaging with KNTS identity codes
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Idempotent Auth Gate</span>
          </div>
        </div>

        {(authError || validationError) && (
          <div
            role="alert"
            className="mt-5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-200 flex items-center justify-between gap-3"
          >
            <span>{authError || validationError}</span>
            <button
              type="button"
              onClick={() => {
                setValidationError(null);
                onDismissError();
              }}
              className="text-xs font-semibold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {/* Left: Google Account Chooser */}
          <div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-1">
              Choose an account to continue
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Select a verified session or bootstrap a new KNTS identity.
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {availableAccounts.map((acc) => (
                <button
                  key={acc.uid}
                  type="button"
                  disabled={isAuthenticating}
                  onClick={() => onSelectExistingAccount(acc.uid)}
                  className="w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-white/75 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 border border-white/80 dark:border-slate-700/70 shadow-sm transition-all text-left group disabled:opacity-60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarView avatarKey={acc.avatarKey} name={acc.displayName} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {acc.displayName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono-code">
                        {acc.kntsCode} · {acc.email}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={isAuthenticating}
              onClick={() => setShowNewAccountForm((v) => !v)}
              className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/90 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-700 transition-colors"
            >
              <UserPlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{showNewAccountForm ? 'Cancel new sign-in' : 'Continue with another Google account'}</span>
            </button>

            {showNewAccountForm && (
              <form onSubmit={handleSubmit} className="mt-3 space-y-2.5 p-3.5 rounded-2xl bg-white/60 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Google Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="How contacts see you"
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="w-full py-2.5 px-4 rounded-xl bubble-outgoing text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isAuthenticating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Allocating KNTS Identity...</span>
                    </>
                  ) : (
                    <span>Verify & Enter KNTS Chat</span>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Right: First-Run Guarantees */}
          <div className="rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-white/80 dark:border-slate-700/60 p-5 flex flex-col justify-between">
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>What you get immediately</span>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>Unique collision-safe 10-character KNTS identity code (e.g. KNTS849201).</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>Private <strong>My Space</strong> ready before adding any contact.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>Real-time chats, contact requests, group conversations, and Lyria AI music creation.</span>
                </li>
              </ul>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-700/60 flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Transport encryption & server access rules protect your chats. Client-side E2EE is not claimed in this release.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
