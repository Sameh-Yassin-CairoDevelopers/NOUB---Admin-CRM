import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Edit3,
  FolderOutput,
  Plus,
  Send,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { SEMANTIC_TONE_MAP, type SemanticTone } from '../lib/semanticColors';
import { IconActionButton } from './IconActionButton';

export interface TimelineInfographicNode {
  id: string;
  orderNumber: string | number;
  title: string;
  subtitle?: string;
  description?: string;
  phaseLabel?: string;
  ownerLabel?: string;
  dateLabel?: string;
  statusLabel?: string;
  tone: SemanticTone;
  progressPct?: number;
  badges?: Array<{ text: string; tone?: SemanticTone }>;
  canEdit?: boolean;
  canDelete?: boolean;
  canMove?: boolean;
  canConvertToTask?: boolean;
  canReorder?: boolean;
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onMove?: () => void;
  onConvertToTask?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  extraFooter?: React.ReactNode;
}

interface UniversalTimelineInfographicProps {
  title: string;
  subtitle?: string;
  items: TimelineInfographicNode[];
  emptyMessage?: string;
  onAddNew?: () => void;
  addNewLabel?: string;
  headerRight?: React.ReactNode;
}

export const UniversalTimelineInfographic: React.FC<UniversalTimelineInfographicProps> = ({
  title,
  subtitle,
  items,
  emptyMessage = 'لا توجد عناصر لعرضها في التايم لاين حالياً.',
  onAddNew,
  addNewLabel = 'إضافة مرحلة / بند جديد',
  headerRight,
}) => {
  const completedCount = items.filter((i) => i.tone === 'emerald').length;
  const criticalCount = items.filter((i) => i.tone === 'crimson').length;
  const activeCount = items.filter((i) => i.tone === 'amber' || i.tone === 'fuchsia').length;

  return (
    <div className="card-2027 p-5 sm:p-6 space-y-5">
      {/* Infographic Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--app-border)]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-extrabold text-[var(--app-heading,var(--app-text))]">
              {title}
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[var(--app-surface-2)] text-[var(--app-accent)] border border-[var(--app-border)] tabular-nums">
              {items.length} بند
            </span>
          </div>
          {subtitle && <p className="text-xs text-[var(--app-muted)]">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 text-[11px] font-semibold px-3 py-1.5 rounded-xl bg-[var(--app-surface-2)]/70 border border-[var(--app-border)]">
            <span className="text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
              مكتمل: {completedCount}
            </span>
            <span className="text-[var(--app-muted)]">·</span>
            <span className="text-amber-700 dark:text-amber-300 font-mono tabular-nums">
              نشط: {activeCount}
            </span>
            {criticalCount > 0 && (
              <>
                <span className="text-[var(--app-muted)]">·</span>
                <span className="text-rose-700 dark:text-rose-300 font-mono tabular-nums">
                  حرج: {criticalCount}
                </span>
              </>
            )}
          </div>
          {headerRight}
          {onAddNew && (
            <button
              type="button"
              onClick={onAddNew}
              className="royal-btn-green inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{addNewLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Alternating Vertical Spine Timeline */}
      {items.length === 0 ? (
        <div className="py-10 text-center text-xs text-[var(--app-muted)]">{emptyMessage}</div>
      ) : (
        <div className="relative py-2">
          {/* Desktop Center Spine Line */}
          <div
            className="hidden md:block absolute top-4 bottom-4 left-1/2 -translate-x-1/2 w-[3px] border-r-2 border-dashed border-[var(--app-border-strong)] pointer-events-none"
            aria-hidden="true"
          />

          {/* Mobile Vertical Rail */}
          <div
            className="md:hidden absolute top-4 bottom-4 right-[22px] w-[2px] border-r-2 border-dashed border-[var(--app-border-strong)] pointer-events-none"
            aria-hidden="true"
          />

          <div className="space-y-6">
            {items.map((item, idx) => {
              const toneMeta = SEMANTIC_TONE_MAP[item.tone] || SEMANTIC_TONE_MAP.blue;
              const isRightCol = idx % 2 === 0;
              const displayNum = String(item.orderNumber).padStart(2, '0');

              const CardBlock = (
                <div
                  className={`royal-timeline-card rounded-2xl border bg-[var(--app-surface)] overflow-hidden transition-all ${toneMeta.borderClass}`}
                >
                  {/* Semantic Color Strip Header */}
                  <div
                    className={`px-4 py-2.5 flex items-center justify-between gap-2 ${toneMeta.headerClass}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-full font-mono text-[11px] font-extrabold tabular-nums royal-dept-num-badge shrink-0">
                        {displayNum}
                      </span>
                      {item.phaseLabel && (
                        <span className="text-[11px] font-bold text-amber-100 truncate">
                          {item.phaseLabel}
                        </span>
                      )}
                    </div>
                    {item.statusLabel && (
                      <span className="text-[11px] font-bold text-amber-100 shrink-0">
                        {item.statusLabel}
                      </span>
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-4 space-y-2.5 text-right">
                    <div className="flex items-start justify-between gap-2">
                      <h4
                        onClick={item.onClick}
                        className={`text-sm font-extrabold text-[var(--app-heading,var(--app-text))] leading-snug ${
                          item.onClick ? 'cursor-pointer hover:text-[var(--app-accent)]' : ''
                        }`}
                      >
                        {item.title}
                      </h4>
                    </div>

                    {item.subtitle && (
                      <p className="text-[11px] font-semibold text-[var(--app-accent)]">
                        {item.subtitle}
                      </p>
                    )}

                    {item.description && (
                      <p className="text-xs text-[var(--app-muted)] leading-relaxed whitespace-pre-line line-clamp-4">
                        {item.description}
                      </p>
                    )}

                    {(item.ownerLabel || item.dateLabel) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--app-muted)] pt-1">
                        {item.ownerLabel && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--app-text)]">
                            <UserCheck className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                            <span>{item.ownerLabel}</span>
                          </span>
                        )}
                        {item.dateLabel && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums" dir="ltr">
                            <Calendar className="w-3.5 h-3.5 text-[var(--app-gold)]" />
                            <span>{item.dateLabel}</span>
                          </span>
                        )}
                      </div>
                    )}

                    {typeof item.progressPct === 'number' && (
                      <div className="flex items-center gap-2 pt-1">
                        <div className="flex-1 h-1.5 rounded-full bg-[var(--app-surface-2)] overflow-hidden">
                          <div
                            className="h-full transition-all rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(0, item.progressPct))}%`,
                              backgroundColor: toneMeta.strokeHex,
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-bold tabular-nums text-[var(--app-text)]">
                          {item.progressPct}%
                        </span>
                      </div>
                    )}

                    {/* Action Row inside Timeline */}
                    {(item.canEdit ||
                      item.canDelete ||
                      item.canMove ||
                      item.canConvertToTask ||
                      item.canReorder ||
                      item.extraFooter) && (
                      <div className="pt-2.5 mt-1 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1 flex-wrap">
                          {item.canReorder && item.onMoveUp && (
                            <IconActionButton
                              icon={ArrowUp}
                              label="تحريك لأعلى"
                              tone="neutral"
                              onClick={item.onMoveUp}
                            />
                          )}
                          {item.canReorder && item.onMoveDown && (
                            <IconActionButton
                              icon={ArrowDown}
                              label="تحريك لأسفل"
                              tone="neutral"
                              onClick={item.onMoveDown}
                            />
                          )}
                          {item.canEdit && item.onEdit && (
                            <IconActionButton
                              icon={Edit3}
                              label="تعديل البند"
                              tone="amber"
                              onClick={item.onEdit}
                            />
                          )}
                          {item.canConvertToTask && item.onConvertToTask && (
                            <IconActionButton
                              icon={Send}
                              label="تحويل وتوجيه كمهمة لموظف"
                              tone="blue"
                              onClick={item.onConvertToTask}
                            />
                          )}
                          {item.canMove && item.onMove && (
                            <IconActionButton
                              icon={FolderOutput}
                              label="نقل لجهة / قسم / مشاريع مستقبلية"
                              tone="purple"
                              onClick={item.onMove}
                            />
                          )}
                          {item.canDelete && item.onDelete && (
                            <IconActionButton
                              icon={Trash2}
                              label="حذف البند"
                              tone="red"
                              onClick={item.onDelete}
                            />
                          )}
                        </div>
                        {item.extraFooter}
                      </div>
                    )}
                  </div>
                </div>
              );

              return (
                <div
                  key={item.id}
                  className="relative grid grid-cols-[44px_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_88px_minmax(0,1fr)] items-center gap-3 md:gap-0"
                >
                  {/* Desktop Right Column (even indices) */}
                  <div className="hidden md:block pl-4">
                    {isRightCol ? CardBlock : <div className="h-2" />}
                  </div>

                  {/* Center Spine Circle */}
                  <div className="relative z-10 flex items-center justify-center">
                    {isRightCol && (
                      <div
                        className="hidden md:block absolute right-1/2 left-full h-[2px] border-t-2 border-dashed border-[var(--app-border-strong)]"
                        aria-hidden="true"
                      />
                    )}
                    {!isRightCol && (
                      <div
                        className="hidden md:block absolute left-1/2 right-full h-[2px] border-t-2 border-dashed border-[var(--app-border-strong)]"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      onClick={item.onClick || item.onEdit}
                      title={item.title}
                      className="w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center font-mono font-extrabold text-sm text-white shadow-lg border-[3px] border-[var(--app-surface)] cursor-pointer transition-transform hover:scale-105 tabular-nums"
                      style={{
                        backgroundColor: toneMeta.strokeHex,
                        boxShadow: `0 6px 16px -4px ${toneMeta.strokeHex}77`,
                      }}
                    >
                      {displayNum}
                    </button>
                  </div>

                  {/* Mobile Card Column OR Desktop Left Column (odd indices) */}
                  <div className="md:pr-4">
                    <div className="md:hidden">{CardBlock}</div>
                    <div className="hidden md:block">
                      {!isRightCol ? CardBlock : <div className="h-2" />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
