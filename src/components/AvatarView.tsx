import React from 'react';
import { Gamepad2, ShieldCheck, Sparkles } from 'lucide-react';
import type { PresenceState } from '../types/chat';

interface AvatarViewProps {
  avatarKey: string;
  groupAvatarKeys?: string[];
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  presence?: PresenceState;
  showPresenceDot?: boolean;
  subtleDot?: boolean;
}

const AVATAR_PALETTES: Record<
  string,
  { bg: string; hair: string; skin: string; shirt: string; glasses?: boolean; beard?: boolean; longHair?: boolean }
> = {
  'avatar-user': {
    bg: 'from-sky-100 to-blue-200 dark:from-sky-900/70 dark:to-blue-800/70',
    hair: '#2B303A',
    skin: '#E8B89A',
    shirt: '#0070F3',
    beard: true,
  },
  'avatar-alex': {
    bg: 'from-sky-100 to-cyan-200 dark:from-sky-900/60 dark:to-cyan-900/60',
    hair: '#4A3428',
    skin: '#EDC3A6',
    shirt: '#334155',
    beard: true,
  },
  'avatar-sarah': {
    bg: 'from-amber-200 to-orange-200 dark:from-amber-700/70 dark:to-orange-800/70',
    hair: '#3E2723',
    skin: '#F1C5AA',
    shirt: '#F59E0B',
    longHair: true,
  },
  'avatar-marketing': {
    bg: 'from-sky-100 to-indigo-200 dark:from-sky-900/60 dark:to-indigo-900/60',
    hair: '#372822',
    skin: '#E4B292',
    shirt: '#475569',
  },
  'avatar-john': {
    bg: 'from-emerald-200 to-teal-200 dark:from-emerald-900/60 dark:to-teal-900/60',
    hair: '#3B2F2F',
    skin: '#E6B99B',
    shirt: '#1E3A5F',
  },
  'avatar-emily': {
    bg: 'from-amber-100 to-rose-200 dark:from-amber-900/60 dark:to-rose-900/60',
    hair: '#5D3A29',
    skin: '#F2C9B0',
    shirt: '#DC2626',
    longHair: true,
  },
  'avatar-support': {
    bg: 'from-slate-200 to-sky-100 dark:from-slate-700 dark:to-slate-800',
    hair: '#3B2C24',
    skin: '#ECC1A3',
    shirt: '#2563EB',
    glasses: true,
    beard: true,
  },
};

function PortraitSvg({ avatarKey }: { avatarKey: string }) {
  const palette = AVATAR_PALETTES[avatarKey] ?? AVATAR_PALETTES['avatar-user'];
  return (
    <div className={`w-full h-full bg-gradient-to-br ${palette.bg} flex items-end justify-center overflow-hidden`}>
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        {palette.longHair && (
          <path d="M16 28 C16 14, 48 14, 48 28 L50 52 L14 52 Z" fill={palette.hair} />
        )}
        {/* Shoulders */}
        <path d="M11 64 C12 49, 22 45, 32 45 C42 45, 52 49, 53 64 Z" fill={palette.shirt} />
        {/* Neck */}
        <rect x="27" y="38" width="10" height="10" rx="4" fill={palette.skin} />
        {/* Head */}
        <ellipse cx="32" cy="28" rx="11.5" ry="13.5" fill={palette.skin} />
        {/* Hair cap */}
        <path
          d="M20 26 C20 15, 44 15, 44 26 C42 20, 36 18, 32 18 C27 18, 22 20, 20 26 Z"
          fill={palette.hair}
        />
        {/* Eyes */}
        <circle cx="27.5" cy="28" r="1.4" fill="#1E293B" />
        <circle cx="36.5" cy="28" r="1.4" fill="#1E293B" />
        {/* Smile */}
        <path
          d="M28.5 34 Q32 36.8 35.5 34"
          fill="none"
          stroke="#8C5346"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {palette.beard && (
          <path
            d="M22 31 C22 38, 27 42, 32 42 C37 42, 42 38, 42 31 C40 35, 36 37, 32 37 C28 37, 24 35, 22 31 Z"
            fill={palette.hair}
            opacity="0.72"
          />
        )}
        {palette.glasses && (
          <g stroke="#1E293B" strokeWidth="1.5" fill="none">
            <rect x="23" y="25" width="7.5" height="5.5" rx="1.8" />
            <rect x="33.5" y="25" width="7.5" height="5.5" rx="1.8" />
            <line x1="30.5" y1="27.5" x2="33.5" y2="27.5" />
          </g>
        )}
      </svg>
    </div>
  );
}

export const AvatarView: React.FC<AvatarViewProps> = ({
  avatarKey,
  groupAvatarKeys,
  name,
  size = 'md',
  presence,
  showPresenceDot = false,
  subtleDot = false,
}) => {
  const dims =
    size === 'sm'
      ? 'w-9 h-9'
      : size === 'lg'
        ? 'w-12 h-12'
        : size === 'xl'
          ? 'w-16 h-16'
          : 'w-11 h-11';

  const renderInner = () => {
    if (avatarKey === 'avatar-myspace') {
      return (
        <div className="w-full h-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white">
          <Sparkles className="w-5 h-5" />
        </div>
      );
    }

    if (avatarKey === 'avatar-gaming') {
      return (
        <div className="w-full h-full bg-gradient-to-br from-slate-200 to-indigo-200 dark:from-slate-700 dark:to-indigo-900 flex items-center justify-center text-slate-700 dark:text-slate-100">
          <Gamepad2 className="w-5 h-5" />
        </div>
      );
    }

    if (groupAvatarKeys && groupAvatarKeys.length >= 2) {
      return (
        <div className="w-full h-full bg-gradient-to-br from-slate-100 to-sky-100 dark:from-slate-800 dark:to-slate-700 relative overflow-hidden">
          <div className="w-6 h-6 rounded-full overflow-hidden absolute left-0.5 top-1 border border-white/90">
            <PortraitSvg avatarKey={groupAvatarKeys[0]} />
          </div>
          <div className="w-6 h-6 rounded-full overflow-hidden absolute right-0.5 top-1 border border-white/90">
            <PortraitSvg avatarKey={groupAvatarKeys[1]} />
          </div>
          {groupAvatarKeys[2] && (
            <div className="w-6 h-6 rounded-full overflow-hidden absolute left-1/2 -translate-x-1/2 bottom-0.5 border border-white/90">
              <PortraitSvg avatarKey={groupAvatarKeys[2]} />
            </div>
          )}
        </div>
      );
    }

    if (avatarKey === 'avatar-support') {
      return (
        <div className="w-full h-full relative">
          <PortraitSvg avatarKey={avatarKey} />
          <span className="sr-only">Verified Support</span>
        </div>
      );
    }

    return <PortraitSvg avatarKey={avatarKey} />;
  };

  return (
    <div className={`relative shrink-0 ${dims}`}>
      <div className="w-full h-full rounded-full overflow-hidden avatar-ring bg-white dark:bg-slate-800">
        {renderInner()}
      </div>
      {showPresenceDot && presence === 'online' && (
        <span
          title="Online"
          className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 shadow-sm"
        />
      )}
      {showPresenceDot && presence === 'away' && (
        <span
          title="Away"
          className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white dark:border-slate-900 shadow-sm"
        />
      )}
      {subtleDot && !showPresenceDot && (
        <span
          title="Support"
          className="hidden"
          aria-hidden="true"
        />
      )}
      {avatarKey === 'avatar-support' && size === 'lg' && (
        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center border border-white">
          <ShieldCheck className="w-2.5 h-2.5" />
        </span>
      )}
      <span className="sr-only">{name}</span>
    </div>
  );
};
