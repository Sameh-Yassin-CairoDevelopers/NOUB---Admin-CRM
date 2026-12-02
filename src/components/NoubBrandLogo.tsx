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
      {/* Clean Geometric Royal Frame with "N" */}
      <div className="relative shrink-0 w-10 h-10 flex items-center justify-center">
        <svg
          viewBox="0 0 44 44"
          className="w-10 h-10"
          aria-hidden="true"
        >
          <rect
            x="2.5"
            y="2.5"
            width="39"
            height="39"
            rx="10"
            fill={inverted ? 'var(--app-sidebar-surface, #062F4A)' : 'var(--royal-navy, #062F4A)'}
            stroke="var(--app-gold, #D9A441)"
            strokeWidth="2.2"
          />
          <path
            d="M13 31V13L31 31V13"
            stroke="var(--app-gold, #D9A441)"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </div>

      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-baseline gap-0.5" dir="ltr">
            <span
              className="font-black tracking-wider text-base"
              style={{
                color: inverted
                  ? 'var(--app-sidebar-text, #F9E7C5)'
                  : 'var(--app-heading, #062F4A)',
              }}
            >
              NOUB
            </span>
            <span
              className="font-black tracking-wider text-base"
              style={{
                color: inverted
                  ? 'var(--app-gold, #D9A441)'
                  : 'var(--app-accent, #07558B)',
              }}
            >
              -CRM
            </span>
          </div>
          <p
            className="text-[11px] truncate mt-0.5"
            style={{
              color: inverted
                ? 'var(--app-gold, #D9A441)'
                : 'var(--app-muted, #53677A)',
            }}
          >
            {subtitle}
          </p>
        </div>
      )}
    </div>
  );
};
