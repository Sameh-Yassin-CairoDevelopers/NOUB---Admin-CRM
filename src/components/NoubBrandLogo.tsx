import React from 'react';

interface NoubBrandLogoProps {
  compact?: boolean;
  subtitle?: string;
  inverted?: boolean;
}

export const NoubBrandLogo: React.FC<NoubBrandLogoProps> = ({
  compact = false,
  subtitle = 'مركز القيادة والحوكمة · مشاوير',
  inverted = true,
}) => {
  return (
    <div className="flex items-center gap-3 min-w-0 select-none">
      {/* Layered Geometric Shadowed Emblem */}
      <div className="relative shrink-0 w-10 h-10 flex items-center justify-center">
        {/* Back Offset Shadow Layer */}
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-1 translate-y-1 rounded-xl bg-gradient-to-br from-blue-600/50 to-cyan-500/40 blur-[1px]"
        />
        {/* Primary Geometric SVG Emblem */}
        <svg
          viewBox="0 0 44 44"
          className="relative w-10 h-10 drop-shadow-[0_6px_12px_rgba(37,99,235,0.35)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="noubGradPrimary" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="55%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#0891B2" />
            </linearGradient>
            <linearGradient id="noubGradFacet" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#0F172A" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.22" />
            </linearGradient>
          </defs>
          <rect
            x="2"
            y="2"
            width="40"
            height="40"
            rx="11"
            fill="url(#noubGradPrimary)"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.2"
          />
          <path d="M11 32V12L21 24.5L33 12V32" stroke="rgba(15,23,42,0.4)" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(1.2, 1.4)" />
          <path d="M11 32V12L21 24.5L33 12V32" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="33" cy="12" r="2.6" fill="#38BDF8" />
          <polygon points="4,32 40,12 40,34 4,34" fill="url(#noubGradFacet)" opacity="0.28" />
        </svg>
      </div>

      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-black tracking-wider text-base ${
                inverted
                  ? 'text-white drop-shadow-[0_2px_6px_rgba(37,99,235,0.45)]'
                  : 'text-slate-900 dark:text-white drop-shadow-[0_2px_4px_rgba(15,23,42,0.12)]'
              }`}
              dir="ltr"
            >
              NOUB
            </span>
            <span
              className={`font-extrabold text-xs tracking-widest ${
                inverted ? 'text-cyan-300' : 'text-blue-600 dark:text-cyan-400'
              }`}
              dir="ltr"
            >
              CRM
            </span>
          </div>
          <p
            className={`text-[11px] truncate mt-0.5 ${
              inverted ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {subtitle}
          </p>
        </div>
      )}
    </div>
  );
};
