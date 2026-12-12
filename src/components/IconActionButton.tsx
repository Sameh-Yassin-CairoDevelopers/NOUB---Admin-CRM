import React from 'react';
import type { LucideIcon } from 'lucide-react';

export type IconButtonTone =
  | 'neutral'
  | 'accent'
  | 'emerald'
  | 'purple'
  | 'blue'
  | 'amber'
  | 'red';

interface IconActionButtonProps {
  icon: LucideIcon;
  label: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  tone?: IconButtonTone;
  active?: boolean;
  disabled?: boolean;
  badgeText?: string;
  size?: 'sm' | 'md';
}

const TONE_CLASSES: Record<IconButtonTone, { idle: string; active: string }> = {
  neutral: {
    idle: 'border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-heading,var(--app-text))] hover:bg-[var(--app-surface-2)] hover:border-[var(--app-border-strong)]',
    active: 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white shadow-sm',
  },
  accent: {
    idle: 'border-[var(--app-accent)]/35 bg-[var(--app-accent)]/10 text-[var(--app-accent)] hover:bg-[var(--app-accent)]/20',
    active: 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white shadow-sm',
  },
  emerald: {
    idle: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20',
    active: 'border-emerald-600 bg-emerald-600 text-white shadow-sm',
  },
  purple: {
    idle: 'border-purple-500/35 bg-purple-500/10 text-purple-700 dark:text-purple-300 hover:bg-purple-500/20',
    active: 'border-purple-600 bg-purple-600 text-white shadow-sm',
  },
  blue: {
    idle: 'border-blue-500/35 bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-500/20',
    active: 'border-blue-600 bg-blue-600 text-white shadow-sm',
  },
  amber: {
    idle: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20',
    active: 'border-amber-600 bg-amber-600 text-white shadow-sm',
  },
  red: {
    idle: 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300 hover:bg-red-500/20',
    active: 'border-red-600 bg-red-600 text-white shadow-sm',
  },
};

export const IconActionButton: React.FC<IconActionButtonProps> = ({
  icon: Icon,
  label,
  onClick,
  tone = 'neutral',
  active = false,
  disabled = false,
  badgeText,
  size = 'md',
}) => {
  const dims = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-xl';
  const iconDims = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const palette = TONE_CLASSES[tone];

  return (
    <div className="relative inline-flex group/tip shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={label}
        className={`${dims} inline-flex items-center justify-center border transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-accent)] ${
          active ? palette.active : palette.idle
        }`}
      >
        <Icon className={iconDims} />
      </button>

      {badgeText && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 -right-1.5 min-w-[18px] h-[16px] px-1 rounded-full bg-[var(--app-heading,#062F4A)] text-white text-[9px] font-mono font-bold tabular-nums inline-flex items-center justify-center shadow-xs border border-[var(--app-surface)]"
        >
          {badgeText}
        </span>
      )}

      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap shadow-md opacity-0 translate-y-1 group-hover/tip:opacity-100 group-hover/tip:translate-y-0 group-focus-within/tip:opacity-100 group-focus-within/tip:translate-y-0 transition-all duration-150 z-40"
      >
        {label}
        <span
          aria-hidden="true"
          className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900"
        />
      </span>
    </div>
  );
};
