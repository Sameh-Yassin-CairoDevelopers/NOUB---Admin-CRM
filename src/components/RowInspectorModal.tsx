import React from 'react';
import { X, Edit3, ExternalLink } from 'lucide-react';

export interface InspectorField {
  label: string;
  value: React.ReactNode;
  fullWidth?: boolean;
  dir?: 'rtl' | 'ltr';
}

interface RowInspectorModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  statusLabel?: string;
  statusTone?: 'ok' | 'warn' | 'bad' | 'neutral';
  fields: InspectorField[];
  onEdit?: () => void;
  editLabel?: string;
  externalHref?: string;
  externalLabel?: string;
  footerExtra?: React.ReactNode;
}

const TONE_CLASS: Record<NonNullable<RowInspectorModalProps['statusTone']>, string> = {
  ok: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/30',
  warn: 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/30',
  bad: 'text-red-700 dark:text-red-300 bg-red-500/10 border-red-500/30',
  neutral: 'text-slate-700 dark:text-slate-300 bg-slate-500/10 border-slate-500/30',
};

export const RowInspectorModal: React.FC<RowInspectorModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  statusLabel,
  statusTone = 'neutral',
  fields,
  onEdit,
  editLabel = 'تعديل البيانات',
  externalHref,
  externalLabel = 'فتح الرابط',
  footerExtra,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[var(--app-surface)] text-[var(--app-text)] border border-[var(--app-border)] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold leading-snug">{title}</h3>
              {statusLabel && (
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${TONE_CLASS[statusTone]}`}>
                  {statusLabel}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-[var(--app-muted)] mt-1 leading-relaxed">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="p-2 rounded-lg text-[var(--app-muted)] hover:text-[var(--app-text)] hover:bg-black/5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {fields.map((f, idx) => (
              <div
                key={`${f.label}-${idx}`}
                className={`p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 ${
                  f.fullWidth ? 'sm:col-span-2' : ''
                }`}
              >
                <p className="text-[11px] font-semibold text-[var(--app-muted)]">{f.label}</p>
                <div
                  dir={f.dir}
                  className="text-sm font-medium mt-1 break-words whitespace-pre-wrap leading-relaxed"
                >
                  {f.value || '—'}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[var(--app-border)] bg-[var(--app-surface-2)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">{footerExtra}</div>
          <div className="flex items-center gap-2">
            {externalHref && (
              <a
                href={externalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-black/5 text-xs font-semibold whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{externalLabel}</span>
              </a>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] hover:opacity-90 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{editLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-black/5 text-xs font-semibold cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
