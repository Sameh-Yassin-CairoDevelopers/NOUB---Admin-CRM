import React from 'react';

interface NoubBrandLogoProps {
  compact?: boolean;
  companyName?: string;
  subtitle?: string;
  logoUrl?: string;
  inverted?: boolean;
}

const OFFICIAL_4B_LOGO_URL = '/assets/aistudio/4B_2b153a4a.png';
const OFFICIAL_4B_COMPANY_NAME = 'مشاوير للمنصات الرقمية';

export const NoubBrandLogo: React.FC<NoubBrandLogoProps> = ({
  compact = false,
  companyName,
  subtitle = 'نظام إدارة العمليات والشركاء',
  logoUrl,
  inverted = true,
}) => {
  const rawName = companyName?.trim();
  const displayTitle =
    rawName && rawName !== 'NOUB-CRM' ? rawName : OFFICIAL_4B_COMPANY_NAME;
  const resolvedLogoUrl =
    logoUrl && logoUrl.trim() ? logoUrl.trim() : OFFICIAL_4B_LOGO_URL;

  return (
    <div className="flex items-center gap-3 min-w-0 select-none">
      <div className="relative shrink-0 w-12 h-12 rounded-xl bg-white border-2 border-[var(--app-gold,#D9A441)] shadow-sm flex items-center justify-center overflow-hidden">
        <img
          src={resolvedLogoUrl}
          alt={displayTitle}
          className="w-[200%] h-[200%] max-w-none shrink-0 object-contain"
        />
      </div>

      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className="font-black text-sm sm:text-base truncate"
            style={{
              color: inverted ? 'var(--app-sidebar-text, #F9E7C5)' : 'var(--app-heading, #062F4A)',
            }}
          >
            {displayTitle}
          </div>
          <p
            className="text-[11px] truncate mt-0.5"
            style={{
              color: inverted ? 'var(--app-gold, #D9A441)' : 'var(--app-muted, #53677A)',
            }}
          >
            {subtitle}
          </p>
        </div>
      )}
    </div>
  );
};
