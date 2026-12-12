import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  FolderOutput,
  Save,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { CompanyApprovedRecord, FutureProjectGroup } from '../types/crm';

export const COMPANY_SECTION_META: Record<
  CompanyApprovedRecord['section'],
  {
    label: string;
    stroke: string;
    badgeBg: string;
    accentText: string;
    ringHalo: string;
  }
> = {
  identity: {
    label: 'هوية الشركة والتأسيس',
    stroke: '#F59E0B',
    badgeBg: '#D97706',
    accentText: '#B45309',
    ringHalo: 'rgba(245, 158, 11, 0.24)',
  },
  departments: {
    label: 'الأقسام والهيكل التنظيمي',
    stroke: '#EAB308',
    badgeBg: '#CA8A04',
    accentText: '#A16207',
    ringHalo: 'rgba(234, 179, 8, 0.24)',
  },
  employees: {
    label: 'القيادة وفريق العمل',
    stroke: '#3B82F6',
    badgeBg: '#2563EB',
    accentText: '#1D4ED8',
    ringHalo: 'rgba(59, 130, 246, 0.22)',
  },
  apps: {
    label: 'التطبيقات والمنصات',
    stroke: '#A855F7',
    badgeBg: '#9333EA',
    accentText: '#7E22CE',
    ringHalo: 'rgba(168, 85, 247, 0.22)',
  },
  partners: {
    label: 'الشركاء والجهات المتعاقدة',
    stroke: '#EC4899',
    badgeBg: '#DB2777',
    accentText: '#BE185D',
    ringHalo: 'rgba(236, 72, 153, 0.22)',
  },
  finance: {
    label: 'المالية والموردون والبنوك',
    stroke: '#14B8A6',
    badgeBg: '#0D9488',
    accentText: '#0F766E',
    ringHalo: 'rgba(20, 184, 166, 0.22)',
  },
  legal: {
    label: 'الشؤون القانونية والتراخيص',
    stroke: '#F43F5E',
    badgeBg: '#E11D48',
    accentText: '#BE123C',
    ringHalo: 'rgba(244, 63, 94, 0.22)',
  },
  infrastructure: {
    label: 'البنية التحتية والخوادم والشبكة',
    stroke: '#22C55E',
    badgeBg: '#16A34A',
    accentText: '#15803D',
    ringHalo: 'rgba(34, 197, 94, 0.22)',
  },
  governance: {
    label: 'الحوكمة وسجل القرارات',
    stroke: '#0EA5E9',
    badgeBg: '#0284C7',
    accentText: '#0369A1',
    ringHalo: 'rgba(14, 165, 233, 0.22)',
  },
};

export const FUTURE_GROUP_OPTIONS: Array<{ id: FutureProjectGroup; label: string }> = [
  { id: 'kuwait_subsidiary', label: 'الشركة المصرية الكويتية والتابعة' },
  { id: 'wikala', label: 'منصة وكالة (WIKALA)' },
  { id: 'daro', label: 'منصة دارو (DARO) والسياحة' },
  { id: 'future_ideas', label: 'أفكار ومشاريع مستقبلية' },
];

export interface CompanyDecisionsTimelineProps {
  records: CompanyApprovedRecord[];
  totalRecordsCount: number;
  sectionFilter: string;
  onSectionFilterChange: (section: string) => void;
  canManageRecords: boolean;
  canDelete?: boolean;
  canConvertToTask?: boolean;
  reorderingId?: string | null;
  movingBusy?: boolean;
  onReorderDirection?: (recordId: string, direction: 'up' | 'down') => void;
  onJumpNumber?: (recordId: string, targetNumber: number) => void;
  onSaveEdit?: (
    recordId: string,
    draft: {
      recordNumber: number;
      section: CompanyApprovedRecord['section'];
      title: string;
      valueSummary: string;
    }
  ) => Promise<void>;
  onMoveToFuture: (recordIds: string[], projectGroup: FutureProjectGroup) => Promise<void>;
  onDelete?: (rec: CompanyApprovedRecord) => void;
  onConvertToTask?: (rec: CompanyApprovedRecord) => void;
  selectedIds: string[];
  onToggleSelect: (recordId: string) => void;
}

export const CompanyDecisionsTimeline: React.FC<CompanyDecisionsTimelineProps> = ({
  records,
  totalRecordsCount,
  sectionFilter,
  onSectionFilterChange,
  canManageRecords,
  canDelete = false,
  canConvertToTask = false,
  reorderingId = null,
  movingBusy = false,
  onReorderDirection,
  onJumpNumber,
  onSaveEdit,
  onMoveToFuture,
  onDelete,
  onConvertToTask,
  selectedIds,
  onToggleSelect,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    recordNumber: number;
    section: CompanyApprovedRecord['section'];
    title: string;
    valueSummary: string;
  }>({ recordNumber: 1, section: 'identity', title: '', valueSummary: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const [jumpId, setJumpId] = useState<string | null>(null);
  const [jumpVal, setJumpVal] = useState<string>('');

  const [movePickerId, setMovePickerId] = useState<string | null>(null);
  const [moveTargetGroup, setMoveTargetGroup] = useState<FutureProjectGroup>('kuwait_subsidiary');

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const sectionCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of records) {
      map[r.section] = (map[r.section] || 0) + 1;
    }
    return map;
  }, [records]);

  const startEdit = (rec: CompanyApprovedRecord, fallbackIdx: number) => {
    setEditingId(rec.id);
    setEditDraft({
      recordNumber: rec.recordNumber || fallbackIdx + 1,
      section: rec.section,
      title: rec.title,
      valueSummary: rec.valueSummary,
    });
  };

  const commitEdit = async (recId: string) => {
    if (!onSaveEdit || !editDraft.title.trim()) return;
    setSavingEdit(true);
    try {
      await onSaveEdit(recId, editDraft);
      setEditingId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const commitJump = (recId: string) => {
    if (!onJumpNumber) return;
    const num = Math.max(1, Number(jumpVal) || 1);
    onJumpNumber(recId, num);
    setJumpId(null);
  };

  return (
    <div className="space-y-6 py-2">
      {/* Infographic Header & Section Distribution Strip */}
      <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-[var(--app-muted)]">
              <span className="font-bold text-[var(--app-text)]">السجل الزمني لقرارات وتأسيس الشركة</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-bold text-[var(--app-accent)]">
                {records.length} معروض من أصل {totalRecordsCount} قرار وبيان
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-[var(--app-heading)] mt-0.5">
              تايم لاين قرارات الشركة بالترتيب الزمني
            </h3>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              رتّب القرارات بالتسلسل الصحيح من الأول للثاني للثالث، أو حدد أي بند وانقله مباشرة إلى المشاريع المستقبلية أو الشركات التابعة.
            </p>
          </div>
        </div>

        {/* Interactive Section Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSectionFilterChange('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              sectionFilter === 'all'
                ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                : 'bg-[var(--app-surface)] text-[var(--app-text)] border-[var(--app-border)] hover:bg-[var(--app-surface-2)]'
            }`}
          >
            الكل ({totalRecordsCount})
          </button>
          {(Object.keys(COMPANY_SECTION_META) as Array<CompanyApprovedRecord['section']>).map((secKey) => {
            const meta = COMPANY_SECTION_META[secKey];
            const active = sectionFilter === secKey;
            const count = sectionCounts[secKey] || 0;
            return (
              <button
                key={secKey}
                type="button"
                onClick={() => onSectionFilterChange(active ? 'all' : secKey)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'text-white shadow-xs'
                    : 'bg-[var(--app-surface)] text-[var(--app-text)] border-[var(--app-border)] hover:bg-[var(--app-surface-2)]'
                }`}
                style={active ? { backgroundColor: meta.badgeBg, borderColor: meta.stroke } : undefined}
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: active ? '#ffffff' : meta.stroke }}
                />
                <span>{meta.label}</span>
                {sectionFilter === 'all' && (
                  <span className="font-mono tabular-nums opacity-75">({count})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Alternating Vertical Dashed Spine */}
      {records.length === 0 ? (
        <div className="py-12 text-center text-sm text-[var(--app-muted)]">
          لا توجد قرارات أو بيانات شركة مطابقة للبحث أو التصنيف المحدد.
        </div>
      ) : (
        <div className="relative py-4 max-w-5xl mx-auto">
          {/* Desktop Center Spine */}
          <div
            aria-hidden="true"
            className="hidden md:block absolute top-6 bottom-6 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-slate-400/55 dark:border-slate-500/60"
          />
          {/* Mobile RTL Spine */}
          <div
            aria-hidden="true"
            className="md:hidden absolute top-6 bottom-6 right-[24px] border-r-2 border-dashed border-slate-400/55 dark:border-slate-500/60"
          />

          <div className="space-y-6">
            {records.map((rec, idx) => {
              const isFirstSide = idx % 2 === 0;
              const seqNum = rec.recordNumber || idx + 1;
              const meta = COMPANY_SECTION_META[rec.section] || COMPANY_SECTION_META.governance;
              const isEditing = editingId === rec.id;
              const isSelected = selectedSet.has(rec.id);
              const isPickerOpen = movePickerId === rec.id;

              const DecisionCard = (
                <div
                  className={`rounded-2xl border bg-[var(--app-surface)] p-4 sm:p-5 transition-all ${
                    isSelected
                      ? 'border-[var(--app-accent)] ring-2 ring-[var(--app-accent)]/30 shadow-md'
                      : 'border-[var(--app-border)] hover:border-[var(--app-border-strong)] shadow-xs'
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">ترتيب القرار</label>
                          <input
                            type="number"
                            min={1}
                            value={editDraft.recordNumber}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                recordNumber: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-[11px] font-semibold mb-1">التصنيف</label>
                          <select
                            value={editDraft.section}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                section: e.target.value as CompanyApprovedRecord['section'],
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          >
                            {Object.entries(COMPANY_SECTION_META).map(([k, m]) => (
                              <option key={k} value={k}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">عنوان القرار / البيان</label>
                        <input
                          type="text"
                          value={editDraft.title}
                          onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">التفاصيل المعتمدة</label>
                        <textarea
                          rows={3}
                          value={editDraft.valueSummary}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, valueSummary: e.target.value })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => commitEdit(rec.id)}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Top Tag + Checkbox + Sequence Jump */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {canManageRecords && (
                            <button
                              type="button"
                              onClick={() => onToggleSelect(rec.id)}
                              aria-label={`تحديد القرار #${seqNum}`}
                              className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[var(--app-accent)] border-[var(--app-accent)] text-white'
                                  : 'border-[var(--app-border-strong)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)]'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                            </button>
                          )}
                          <span
                            className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-extrabold text-white truncate"
                            style={{ backgroundColor: meta.badgeBg }}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {canManageRecords && jumpId === rec.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={1}
                                max={totalRecordsCount}
                                value={jumpVal}
                                onChange={(e) => setJumpVal(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitJump(rec.id);
                                  } else if (e.key === 'Escape') {
                                    setJumpId(null);
                                  }
                                }}
                                className="w-14 px-1.5 py-0.5 rounded border border-[var(--app-accent)] bg-[var(--app-surface)] font-mono text-xs text-center"
                                autoFocus
                              />
                              <button
                                type="button"
                                disabled={reorderingId === rec.id}
                                onClick={() => commitJump(rec.id)}
                                className="px-2 py-0.5 rounded bg-[var(--app-accent)] text-white text-[11px] font-bold cursor-pointer"
                              >
                                تثبيت
                              </button>
                              <button
                                type="button"
                                onClick={() => setJumpId(null)}
                                className="p-0.5 text-[var(--app-muted)] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!canManageRecords || !onJumpNumber}
                              onClick={() => {
                                if (!canManageRecords || !onJumpNumber) return;
                                setJumpId(rec.id);
                                setJumpVal(String(seqNum));
                              }}
                              title={canManageRecords ? 'اضغط لتغيير رقم ترتيب القرار مباشرة' : undefined}
                              className="text-sm font-black font-mono tabular-nums cursor-pointer disabled:cursor-default hover:underline"
                              style={{ color: meta.accentText }}
                            >
                              القرار #{seqNum}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Decision Date & Approver */}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                        <span className="font-mono tabular-nums" dir="ltr">
                          {rec.approvedAt.slice(0, 10)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>اعتماد: {rec.approvedBy}</span>
                      </div>

                      {/* Title & Details */}
                      <h4 className="mt-2 text-sm sm:text-base font-extrabold leading-snug text-[var(--app-text)]">
                        {rec.title}
                      </h4>
                      {rec.valueSummary && (
                        <p className="mt-1.5 text-xs text-[var(--app-muted)] leading-relaxed whitespace-pre-line">
                          {rec.valueSummary}
                        </p>
                      )}

                      {/* Move to Future Projects Inline Picker */}
                      {isPickerOpen && canManageRecords && (
                        <div className="mt-3 p-3 rounded-xl border border-amber-400/60 bg-amber-50/70 dark:bg-amber-950/25 space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-amber-800 dark:text-amber-300">
                              نقل هذا البند نهائياً من بيانات الشركة إلى المشاريع المستقبلية:
                            </span>
                            <button
                              type="button"
                              onClick={() => setMovePickerId(null)}
                              className="text-[var(--app-muted)] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={moveTargetGroup}
                              onChange={(e) =>
                                setMoveTargetGroup(e.target.value as FutureProjectGroup)
                              }
                              className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                            >
                              {FUTURE_GROUP_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={movingBusy}
                              onClick={async () => {
                                await onMoveToFuture([rec.id], moveTargetGroup);
                                setMovePickerId(null);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                            >
                              <FolderOutput className="w-3.5 h-3.5" />
                              <span>{movingBusy ? 'جاري النقل...' : 'تأكيد النقل الآن'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Action Footer */}
                      {(canManageRecords || canConvertToTask || canDelete) && (
                        <div className="mt-3 pt-2.5 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2">
                          {canManageRecords && (
                            <div className="flex items-center gap-1">
                              {onReorderDirection && (
                                <>
                                  <button
                                    type="button"
                                    disabled={reorderingId === rec.id || seqNum <= 1}
                                    onClick={() => onReorderDirection(rec.id, 'up')}
                                    className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] disabled:opacity-35 cursor-pointer"
                                    title="تقديم القرار خطوة للأعلى"
                                    aria-label="تقديم لأعلى"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={reorderingId === rec.id || seqNum >= totalRecordsCount}
                                    onClick={() => onReorderDirection(rec.id, 'down')}
                                    className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] disabled:opacity-35 cursor-pointer"
                                    title="تأخير القرار خطوة للأسفل"
                                    aria-label="تأخير لأسفل"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              {onSaveEdit && (
                                <button
                                  type="button"
                                  onClick={() => startEdit(rec, idx)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>تعديل</span>
                                </button>
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-1.5">
                            {canManageRecords && (
                              <button
                                type="button"
                                onClick={() => setMovePickerId(isPickerOpen ? null : rec.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-400/70 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-bold cursor-pointer"
                                title="إزالة من ملف الشركة ونقله للمشاريع المستقبلية"
                              >
                                <FolderOutput className="w-3.5 h-3.5" />
                                <span>نقل للمستقبلية</span>
                              </button>
                            )}
                            {canConvertToTask && onConvertToTask && (
                              <button
                                type="button"
                                onClick={() => onConvertToTask(rec)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
                                title="إنشاء مهمة تنفيذية من هذا القرار"
                              >
                                <Send className="w-3 h-3" />
                                <span>مهمة</span>
                              </button>
                            )}
                            {canDelete && onDelete && (
                              <button
                                type="button"
                                onClick={() => onDelete(rec)}
                                className="p-1.5 rounded-lg text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                                title="حذف من السجل"
                                aria-label="حذف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );

              return (
                <div key={rec.id} className="relative">
                  {/* Desktop Alternating 3-Column Row */}
                  <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_88px_minmax(0,1fr)] items-center">
                    <div className="flex items-center">
                      {isFirstSide ? (
                        <>
                          <div className="flex-1 min-w-0">{DecisionCard}</div>
                          <div
                            aria-hidden="true"
                            className="w-8 border-t-2 border-dashed shrink-0"
                            style={{ borderColor: meta.stroke }}
                          />
                        </>
                      ) : (
                        <div className="w-full flex justify-end pl-4">
                          <div className="text-left space-y-0.5 opacity-80">
                            <span
                              className="block text-xs font-extrabold font-mono tabular-nums"
                              style={{ color: meta.accentText }}
                            >
                              #{seqNum}
                            </span>
                            <span className="block text-[11px] text-[var(--app-muted)]">
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Center Numbered Circle */}
                    <div className="flex justify-center items-center relative z-10">
                      <button
                        type="button"
                        disabled={!canManageRecords || !onJumpNumber}
                        onClick={() => {
                          if (!canManageRecords || !onJumpNumber) return;
                          setJumpId(rec.id);
                          setJumpVal(String(seqNum));
                        }}
                        title={`القرار رقم ${seqNum} — ${meta.label}`}
                        className="w-13 h-13 rounded-full bg-[var(--app-surface)] flex items-center justify-center font-mono tabular-nums text-base font-black transition-transform hover:scale-105 cursor-pointer disabled:cursor-default shadow-sm"
                        style={{
                          border: `3.5px solid ${meta.stroke}`,
                          color: meta.accentText,
                        }}
                      >
                        {seqNum}
                      </button>
                    </div>

                    <div className="flex items-center">
                      {!isFirstSide ? (
                        <>
                          <div
                            aria-hidden="true"
                            className="w-8 border-t-2 border-dashed shrink-0"
                            style={{ borderColor: meta.stroke }}
                          />
                          <div className="flex-1 min-w-0">{DecisionCard}</div>
                        </>
                      ) : (
                        <div className="w-full flex justify-start pr-4">
                          <div className="text-right space-y-0.5 opacity-80">
                            <span
                              className="block text-xs font-extrabold font-mono tabular-nums"
                              style={{ color: meta.accentText }}
                            >
                              #{seqNum}
                            </span>
                            <span className="block text-[11px] text-[var(--app-muted)]">
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Mobile RTL Timeline Row */}
                  <div className="md:hidden grid grid-cols-[50px_minmax(0,1fr)] items-start gap-2">
                    <div className="flex justify-center pt-3 relative z-10">
                      <div
                        className="w-10 h-10 rounded-full bg-[var(--app-surface)] flex items-center justify-center font-mono tabular-nums text-xs font-black shadow-xs"
                        style={{
                          border: `3px solid ${meta.stroke}`,
                          color: meta.accentText,
                        }}
                      >
                        {seqNum}
                      </div>
                    </div>
                    <div>{DecisionCard}</div>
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
