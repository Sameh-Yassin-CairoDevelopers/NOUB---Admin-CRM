import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  FolderOutput,
  LayoutGrid,
  ListTree,
  PlusCircle,
  Save,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type {
  FutureProjectGroup,
  InfraHandoverCategory,
  InfraHandoverStatus,
  InfraHandoverStep,
} from '../types/crm';

export const INFRA_CATEGORY_META: Record<
  InfraHandoverCategory,
  {
    label: string;
    stroke: string;
    badgeBg: string;
    accentText: string;
  }
> = {
  تأسيس_وغرفة: {
    label: 'تأسيس المقر والراك',
    stroke: '#F59E0B',
    badgeBg: '#D97706',
    accentText: '#B45309',
  },
  شبكات_واتصالات: {
    label: 'الشبكات وخطوط الاتصال',
    stroke: '#0EA5E9',
    badgeBg: '#0284C7',
    accentText: '#0369A1',
  },
  خوادم_وأجهزة: {
    label: 'الخوادم وأجهزة الموظفين',
    stroke: '#A855F7',
    badgeBg: '#9333EA',
    accentText: '#7E22CE',
  },
  سنترال_وأمان: {
    label: 'السنترال والكاميرات والبصمة',
    stroke: '#14B8A6',
    badgeBg: '#0D9488',
    accentText: '#0F766E',
  },
  سحابة_ونطاقات: {
    label: 'السحابة والنطاقات والإيميلات',
    stroke: '#3B82F6',
    badgeBg: '#2563EB',
    accentText: '#1D4ED8',
  },
  تسليم_وتشغيل: {
    label: 'محضر التسليم النهائي',
    stroke: '#22C55E',
    badgeBg: '#16A34A',
    accentText: '#15803D',
  },
};

export const INFRA_STATUS_STYLE: Record<
  InfraHandoverStatus,
  { label: string; colorClass: string; defaultPct: number }
> = {
  مكتمل: {
    label: 'مكتمل',
    colorClass: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/40',
    defaultPct: 100,
  },
  جاري: {
    label: 'جاري التنفيذ',
    colorClass: 'text-sky-700 dark:text-sky-300 bg-sky-500/10 border-sky-500/40',
    defaultPct: 50,
  },
  'يحتاج متابعة': {
    label: 'يحتاج متابعة',
    colorClass: 'text-amber-800 dark:text-amber-300 bg-amber-500/10 border-amber-500/40',
    defaultPct: 40,
  },
  'لم يبدأ': {
    label: 'متبقي / لم يبدأ',
    colorClass: 'text-slate-600 dark:text-slate-300 bg-slate-500/10 border-slate-400/40',
    defaultPct: 0,
  },
};

export const INFRA_FUTURE_GROUPS: Array<{ id: FutureProjectGroup; label: string }> = [
  { id: 'future_ideas', label: 'أفكار ومشاريع مستقبلية' },
  { id: 'kuwait_subsidiary', label: 'الشركة المصرية الكويتية والتابعة' },
  { id: 'wikala', label: 'منصة وكالة (WIKALA)' },
  { id: 'daro', label: 'منصة دارو (DARO) والسياحة' },
];

export type InfraMoveDestination =
  | { type: 'future'; projectGroup: FutureProjectGroup }
  | { type: 'deliverable_4b'; stage: string }
  | { type: 'approved_record' };

export interface InfraHandoverTimelineProps {
  steps: InfraHandoverStep[];
  canEdit: boolean;
  canDelete: boolean;
  onAddStep: (draft: Omit<InfraHandoverStep, 'id' | 'orderNum'>) => Promise<void>;
  onUpdateStep: (step: InfraHandoverStep) => Promise<void>;
  onDeleteStep: (stepId: string) => Promise<void>;
  onReorderDirection: (stepId: string, direction: 'up' | 'down') => Promise<void>;
  onJumpNumber: (stepId: string, targetNum: number) => Promise<void>;
  onConvertToTask: (step: InfraHandoverStep) => Promise<void>;
  onMoveStep: (step: InfraHandoverStep, destination: InfraMoveDestination) => Promise<void>;
}

export const InfraHandoverTimeline: React.FC<InfraHandoverTimelineProps> = ({
  steps,
  canEdit,
  canDelete,
  onAddStep,
  onUpdateStep,
  onDeleteStep,
  onReorderDirection,
  onJumpNumber,
  onConvertToTask,
  onMoveStep,
}) => {
  const [displayMode, setDisplayMode] = useState<'timeline' | 'cards'>('timeline');
  const [categoryFilter, setCategoryFilter] = useState<'all' | InfraHandoverCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | InfraHandoverStatus>('all');
  const [search, setSearch] = useState('');

  const [showAddForm, setShowAddForm] = useState(false);
  const [addTitle, setAddTitle] = useState('');
  const [addPhaseTag, setAddPhaseTag] = useState('المرحلة الحالية · تجهيز المقر');
  const [addCategory, setAddCategory] = useState<InfraHandoverCategory>('شبكات_واتصالات');
  const [addOwner, setAddOwner] = useState('عماد');
  const [addStatus, setAddStatus] = useState<InfraHandoverStatus>('جاري');
  const [addPct, setAddPct] = useState('50');
  const [addTargetDate, setAddTargetDate] = useState('');
  const [addRelatedAsset, setAddRelatedAsset] = useState('');
  const [addDetails, setAddDetails] = useState('');
  const [submittingAdd, setSubmittingAdd] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<InfraHandoverStep | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [jumpId, setJumpId] = useState<string | null>(null);
  const [jumpVal, setJumpVal] = useState('');

  const [movePickerId, setMovePickerId] = useState<string | null>(null);
  const [moveKind, setMoveKind] = useState<'future' | 'deliverable_4b' | 'approved_record'>('future');
  const [moveFutureGroup, setMoveFutureGroup] = useState<FutureProjectGroup>('future_ideas');
  const [moveDeliverableStage, setMoveDeliverableStage] = useState('الإطلاق والتشغيل');
  const [movingId, setMovingId] = useState<string | null>(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedSteps = useMemo(
    () => [...steps].sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0)),
    [steps]
  );

  const stats = useMemo(() => {
    const total = sortedSteps.length;
    const completed = sortedSteps.filter((s) => s.status === 'مكتمل').length;
    const inProgress = sortedSteps.filter(
      (s) => s.status === 'جاري' || s.status === 'يحتاج متابعة'
    ).length;
    const pending = sortedSteps.filter((s) => s.status === 'لم يبدأ').length;
    const avgPct =
      total === 0
        ? 0
        : Math.round(
            sortedSteps.reduce((acc, s) => acc + (Number(s.progressPct) || 0), 0) / total
          );
    const currentStep =
      sortedSteps.find((s) => s.status === 'جاري' || s.status === 'يحتاج متابعة') ||
      sortedSteps.find((s) => s.status === 'لم يبدأ') ||
      sortedSteps[sortedSteps.length - 1];
    return { total, completed, inProgress, pending, avgPct, currentStep };
  }, [sortedSteps]);

  const filteredSteps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedSteps.filter((s) => {
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (
        q &&
        !`${s.title} ${s.details} ${s.phaseTag} ${s.owner} ${s.relatedAsset || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sortedSteps, categoryFilter, statusFilter, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addTitle.trim() || !canEdit) return;
    setSubmittingAdd(true);
    try {
      const pctNum =
        addStatus === 'مكتمل'
          ? 100
          : addStatus === 'لم يبدأ'
            ? 0
            : Math.max(0, Math.min(100, Number(addPct) || 50));
      await onAddStep({
        phaseTag: addPhaseTag.trim() || 'مقر المعادي',
        title: addTitle.trim(),
        details: addDetails.trim(),
        category: addCategory,
        owner: addOwner.trim() || 'عماد',
        status: addStatus,
        progressPct: pctNum,
        targetDate: addTargetDate.trim() || undefined,
        completedDate: addStatus === 'مكتمل' ? new Date().toISOString().slice(0, 10) : undefined,
        relatedAsset: addRelatedAsset.trim() || undefined,
      });
      setAddTitle('');
      setAddDetails('');
      setAddRelatedAsset('');
      setShowAddForm(false);
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleCommitEdit = async () => {
    if (!editDraft || !editDraft.title.trim()) return;
    setSavingEdit(true);
    try {
      await onUpdateStep(editDraft);
      setEditingId(null);
      setEditDraft(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleQuickStatus = async (step: InfraHandoverStep, nextStatus: InfraHandoverStatus) => {
    if (!canEdit) return;
    const nextPct =
      nextStatus === 'مكتمل'
        ? 100
        : nextStatus === 'لم يبدأ'
          ? 0
          : step.progressPct > 0 && step.progressPct < 100
            ? step.progressPct
            : 50;
    await onUpdateStep({
      ...step,
      status: nextStatus,
      progressPct: nextPct,
      completedDate:
        nextStatus === 'مكتمل' ? step.completedDate || new Date().toISOString().slice(0, 10) : step.completedDate,
    });
  };

  const handleConfirmMove = async (step: InfraHandoverStep) => {
    setMovingId(step.id);
    try {
      if (moveKind === 'future') {
        await onMoveStep(step, { type: 'future', projectGroup: moveFutureGroup });
      } else if (moveKind === 'deliverable_4b') {
        await onMoveStep(step, { type: 'deliverable_4b', stage: moveDeliverableStage });
      } else {
        await onMoveStep(step, { type: 'approved_record' });
      }
      setMovePickerId(null);
    } finally {
      setMovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive "Where Are We Now in Maadi HQ?" Infographic Strip */}
      <div className="card-2027 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2 text-xs text-[var(--app-muted)]">
              <span className="font-bold text-[var(--app-heading)]">مسار تجهيز مقر المعادي والبنية التحتية</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-bold text-[var(--app-accent)]">
                نسبة الجاهزية الكلية: {stats.avgPct}%
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-[var(--app-heading)]">
              تايم لاين البنية التحتية: ماذا تم تركيبه وماذا تبقى؟
            </h3>
            {stats.currentStep && (
              <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                <strong className="text-[var(--app-text)]">المحطة النشطة الآن (#{stats.currentStep.orderNum}):</strong>{' '}
                {stats.currentStep.title}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]">
              <button
                type="button"
                onClick={() => setDisplayMode('timeline')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  displayMode === 'timeline'
                    ? 'bg-[var(--app-surface)] text-[var(--app-heading)] shadow-xs'
                    : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                }`}
              >
                <ListTree className="w-3.5 h-3.5" />
                <span>تايم لاين بياني</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('cards')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  displayMode === 'cards'
                    ? 'bg-[var(--app-surface)] text-[var(--app-heading)] shadow-xs'
                    : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>بطاقات</span>
              </button>
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>إضافة مرحلة / بند جديد</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Progress Bar + 4 Metrics */}
        <div className="space-y-3">
          <div className="h-2.5 w-full rounded-full bg-[var(--app-surface-2)] overflow-hidden border border-[var(--app-border)]">
            <div
              className="h-full bg-[var(--app-accent)] transition-all duration-300"
              style={{ width: `${stats.avgPct}%` }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40">
              <span className="text-[var(--app-muted)] block text-[11px]">إجمالي المراحل</span>
              <span className="font-mono tabular-nums font-black text-lg text-[var(--app-heading)]">
                {stats.total}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
              <span className="text-emerald-700 dark:text-emerald-300 block text-[11px] font-semibold">
                مكتمل فعلياً
              </span>
              <span className="font-mono tabular-nums font-black text-lg text-emerald-700 dark:text-emerald-300">
                {stats.completed}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-sky-500/30 bg-sky-500/5">
              <span className="text-sky-700 dark:text-sky-300 block text-[11px] font-semibold">
                جاري استكماله الآن
              </span>
              <span className="font-mono tabular-nums font-black text-lg text-sky-700 dark:text-sky-300">
                {stats.inProgress}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40">
              <span className="text-[var(--app-muted)] block text-[11px]">متبقي / بانتظار التنفيذ</span>
              <span className="font-mono tabular-nums font-black text-lg text-[var(--app-heading)]">
                {stats.pending}
              </span>
            </div>
          </div>
        </div>

        {/* Add Form Modal */}
        {showAddForm && canEdit && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowAddForm(false);
            }}
          >
            <form
              onSubmit={handleCreate}
              className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 rounded-2xl border border-[var(--app-accent)]/40 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
                <span className="text-sm font-bold text-[var(--app-heading)]">
                  إضافة خطوة جديدة لمسار تجهيز المقر والبنية التحتية
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">عنوان المرحلة / البند *</label>
                  <input
                    type="text"
                    required
                    value={addTitle}
                    onChange={(e) => setAddTitle(e.target.value)}
                    placeholder="مثال: توريد سماعات هيدفون إضافية للكول سنتر"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">التوقيت / الوصف الزمني</label>
                  <input
                    type="text"
                    value={addPhaseTag}
                    onChange={(e) => setAddPhaseTag(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">التصنيف</label>
                  <select
                    value={addCategory}
                    onChange={(e) => setAddCategory(e.target.value as InfraHandoverCategory)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    {Object.entries(INFRA_CATEGORY_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">المسؤول</label>
                  <input
                    type="text"
                    value={addOwner}
                    onChange={(e) => setAddOwner(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">الحالة</label>
                  <select
                    value={addStatus}
                    onChange={(e) => setAddStatus(e.target.value as InfraHandoverStatus)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    <option value="مكتمل">مكتمل</option>
                    <option value="جاري">جاري</option>
                    <option value="يحتاج متابعة">يحتاج متابعة</option>
                    <option value="لم يبدأ">لم يبدأ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">نسبة الإنجاز (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={addPct}
                    onChange={(e) => setAddPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">التاريخ المستهدف</label>
                  <input
                    type="date"
                    value={addTargetDate}
                    onChange={(e) => setAddTargetDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">الأصل / المرجع المرتبط</label>
                  <input
                    type="text"
                    value={addRelatedAsset}
                    onChange={(e) => setAddRelatedAsset(e.target.value)}
                    placeholder="مثال: فاتورة أو جهاز في الراك أو خطوط فودافون"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">التفاصيل</label>
                  <input
                    type="text"
                    value={addDetails}
                    onChange={(e) => setAddDetails(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submittingAdd}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{submittingAdd ? 'جاري الإضافة...' : 'إضافة للتايم لاين'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                  : 'bg-[var(--app-surface)] border-[var(--app-border)] text-[var(--app-text)]'
              }`}
            >
              كل المجالات ({sortedSteps.length})
            </button>
            {(Object.keys(INFRA_CATEGORY_META) as InfraHandoverCategory[]).map((catKey) => {
              const meta = INFRA_CATEGORY_META[catKey];
              const active = categoryFilter === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setCategoryFilter(active ? 'all' : catKey)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'bg-[var(--app-surface)] border-[var(--app-border)] text-[var(--app-text)]'
                  }`}
                  style={active ? { backgroundColor: meta.badgeBg, borderColor: meta.stroke } : undefined}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | InfraHandoverStatus)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
            >
              <option value="all">كل الحالات</option>
              <option value="مكتمل">مكتمل</option>
              <option value="جاري">جاري التنفيذ</option>
              <option value="يحتاج متابعة">يحتاج متابعة</option>
              <option value="لم يبدأ">متبقي / لم يبدأ</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث داخل التايم لاين..."
                className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-48"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredSteps.length === 0 ? (
        <div className="card-2027 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-[var(--app-heading)]">لا توجد مراحل مطابقة للبحث أو الفلتر الحالي</p>
          <p className="text-xs text-[var(--app-muted)]">
            جرّب مسح الفلتر أو أضف مرحلة جديدة إلى تايم لاين المقر والبنية التحتية.
          </p>
        </div>
      ) : (
        <div
          className={
            displayMode === 'timeline'
              ? 'relative py-2 max-w-5xl mx-auto'
              : 'grid grid-cols-1 md:grid-cols-2 gap-4'
          }
        >
          {displayMode === 'timeline' && (
            <>
              <div
                aria-hidden="true"
                className="hidden md:block absolute top-6 bottom-6 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-slate-400/55 dark:border-slate-500/60"
              />
              <div
                aria-hidden="true"
                className="md:hidden absolute top-6 bottom-6 right-[24px] border-r-2 border-dashed border-slate-400/55 dark:border-slate-500/60"
              />
            </>
          )}

          <div className={displayMode === 'timeline' ? 'space-y-6' : 'contents'}>
            {filteredSteps.map((step, idx) => {
              const isFirstSide = idx % 2 === 0;
              const seqNum = step.orderNum || idx + 1;
              const meta = INFRA_CATEGORY_META[step.category] || INFRA_CATEGORY_META['تأسيس_وغرفة'];
              const stMeta = INFRA_STATUS_STYLE[step.status] || INFRA_STATUS_STYLE['جاري'];
              const isEditing = editingId === step.id && editDraft !== null;
              const isMoveOpen = movePickerId === step.id;

              const StepCard = (
                <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 sm:p-5 shadow-xs space-y-3">
                  {isEditing && editDraft ? (
                    <div className="space-y-2.5 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">العنوان *</label>
                          <input
                            type="text"
                            value={editDraft.title}
                            onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">المرحلة / التاريخ النصي</label>
                          <input
                            type="text"
                            value={editDraft.phaseTag}
                            onChange={(e) => setEditDraft({ ...editDraft, phaseTag: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">التصنيف</label>
                          <select
                            value={editDraft.category}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                category: e.target.value as InfraHandoverCategory,
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          >
                            {Object.entries(INFRA_CATEGORY_META).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">المسؤول</label>
                          <input
                            type="text"
                            value={editDraft.owner}
                            onChange={(e) => setEditDraft({ ...editDraft, owner: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">الحالة</label>
                          <select
                            value={editDraft.status}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                status: e.target.value as InfraHandoverStatus,
                                progressPct:
                                  e.target.value === 'مكتمل'
                                    ? 100
                                    : e.target.value === 'لم يبدأ'
                                      ? 0
                                      : editDraft.progressPct,
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          >
                            <option value="مكتمل">مكتمل</option>
                            <option value="جاري">جاري</option>
                            <option value="يحتاج متابعة">يحتاج متابعة</option>
                            <option value="لم يبدأ">لم يبدأ</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">نسبة الإنجاز (%)</label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={editDraft.progressPct}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                progressPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">الأصل / المرجع</label>
                        <input
                          type="text"
                          value={editDraft.relatedAsset || ''}
                          onChange={(e) => setEditDraft({ ...editDraft, relatedAsset: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">التفاصيل</label>
                        <textarea
                          rows={2}
                          value={editDraft.details}
                          onChange={(e) => setEditDraft({ ...editDraft, details: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setEditDraft(null);
                          }}
                          className="px-3 py-1 rounded-lg border border-[var(--app-border)] cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={handleCommitEdit}
                          className="inline-flex items-center gap-1 px-3.5 py-1 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Top Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[11px] text-[var(--app-muted)] min-w-0">
                          <span
                            className="font-extrabold whitespace-nowrap"
                            style={{ color: meta.accentText }}
                          >
                            {meta.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{step.phaseTag}</span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {canEdit && jumpId === step.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={1}
                                max={steps.length}
                                value={jumpVal}
                                onChange={(e) => setJumpVal(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    onJumpNumber(step.id, Math.max(1, Number(jumpVal) || 1));
                                    setJumpId(null);
                                  } else if (e.key === 'Escape') {
                                    setJumpId(null);
                                  }
                                }}
                                className="w-12 px-1 py-0.5 rounded border border-[var(--app-accent)] bg-[var(--app-surface)] font-mono text-xs text-center"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  onJumpNumber(step.id, Math.max(1, Number(jumpVal) || 1));
                                  setJumpId(null);
                                }}
                                className="px-2 py-0.5 rounded bg-[var(--app-accent)] text-white text-[11px] font-bold cursor-pointer"
                              >
                                تثبيت
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => {
                                if (!canEdit) return;
                                setJumpId(step.id);
                                setJumpVal(String(seqNum));
                              }}
                              className="text-xs font-black font-mono tabular-nums cursor-pointer disabled:cursor-default hover:underline"
                              style={{ color: meta.accentText }}
                              title="اضغط لتغيير رقم الترتيب"
                            >
                              الخطوة #{seqNum}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Title & Details */}
                      <div className="space-y-1.5">
                        <h4 className="text-sm sm:text-base font-extrabold leading-snug text-[var(--app-heading)]">
                          {step.title}
                        </h4>
                        {step.details && (
                          <p className="text-xs text-[var(--app-muted)] leading-relaxed">{step.details}</p>
                        )}
                      </div>

                      {/* Meta & Progress */}
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-2 text-[var(--app-muted)]">
                            <span>المسؤول: <strong className="text-[var(--app-text)]">{step.owner}</strong></span>
                            {step.relatedAsset && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{step.relatedAsset}</span>
                              </>
                            )}
                          </div>
                          <span className="font-mono tabular-nums font-bold text-[var(--app-heading)]">
                            {step.progressPct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--app-surface-2)] overflow-hidden">
                          <div
                            className="h-full transition-all duration-300"
                            style={{
                              width: `${Math.max(0, Math.min(100, step.progressPct || 0))}%`,
                              backgroundColor: meta.stroke,
                            }}
                          />
                        </div>
                      </div>

                      {/* Move Picker Strip */}
                      {isMoveOpen && canEdit && (
                        <div className="p-3 rounded-xl border border-amber-400/60 bg-amber-50/70 dark:bg-amber-950/25 space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-amber-800 dark:text-amber-300">
                              نقل هذا البند إلى قسم آخر:
                            </span>
                            <button type="button" onClick={() => setMovePickerId(null)} className="cursor-pointer">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={moveKind}
                              onChange={(e) =>
                                setMoveKind(e.target.value as 'future' | 'deliverable_4b' | 'approved_record')
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                            >
                              <option value="future">نقل إلى المشاريع المستقبلية</option>
                              <option value="deliverable_4b">نقل إلى مسار استلام 4B</option>
                              <option value="approved_record">اعتماد في سجلات الشركة (البنية التحتية)</option>
                            </select>

                            {moveKind === 'future' && (
                              <select
                                value={moveFutureGroup}
                                onChange={(e) => setMoveFutureGroup(e.target.value as FutureProjectGroup)}
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                              >
                                {INFRA_FUTURE_GROUPS.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.label}
                                  </option>
                                ))}
                              </select>
                            )}

                            {moveKind === 'deliverable_4b' && (
                              <select
                                value={moveDeliverableStage}
                                onChange={(e) => setMoveDeliverableStage(e.target.value)}
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                              >
                                <option value="التخطيط والمتطلبات">التخطيط والمتطلبات</option>
                                <option value="التصميم">التصميم</option>
                                <option value="التطوير">التطوير</option>
                                <option value="الاختبار والجودة">الاختبار والجودة</option>
                                <option value="الإطلاق والتشغيل">الإطلاق والتشغيل</option>
                              </select>
                            )}

                            <button
                              type="button"
                              disabled={movingId === step.id}
                              onClick={() => handleConfirmMove(step)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                            >
                              <FolderOutput className="w-3.5 h-3.5" />
                              <span>{movingId === step.id ? 'جاري النقل...' : 'تأكيد النقل'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Footer Controls */}
                      <div className="pt-2.5 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canEdit ? (
                            <select
                              value={step.status}
                              onChange={(e) => handleQuickStatus(step, e.target.value as InfraHandoverStatus)}
                              className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${stMeta.colorClass}`}
                            >
                              <option value="مكتمل">مكتمل</option>
                              <option value="جاري">جاري</option>
                              <option value="يحتاج متابعة">يحتاج متابعة</option>
                              <option value="لم يبدأ">لم يبدأ</option>
                            </select>
                          ) : (
                            <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${stMeta.colorClass}`}>
                              {stMeta.label}
                            </span>
                          )}

                          {canEdit && (
                            <>
                              <button
                                type="button"
                                disabled={seqNum <= 1}
                                onClick={() => onReorderDirection(step.id, 'up')}
                                className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] disabled:opacity-35 cursor-pointer"
                                title="تقديم لأعلى"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={seqNum >= steps.length}
                                onClick={() => onReorderDirection(step.id, 'down')}
                                className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] disabled:opacity-35 cursor-pointer"
                                title="تأخير لأسفل"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>

                        {canEdit && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(step.id);
                                setEditDraft({ ...step });
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>تعديل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onConvertToTask(step)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
                              title="تحويل لمهمة تنفيذية"
                            >
                              <Send className="w-3 h-3" />
                              <span>مهمة</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setMovePickerId(isMoveOpen ? null : step.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-400/60 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[11px] font-bold cursor-pointer"
                            >
                              <FolderOutput className="w-3 h-3" />
                              <span>نقل</span>
                            </button>
                            {canDelete &&
                              (confirmDeleteId === step.id ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteStep(step.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  تأكيد
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(step.id)}
                                  className="p-1.5 rounded-lg text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                                  aria-label="حذف"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );

              if (displayMode === 'cards') {
                return <React.Fragment key={step.id}>{StepCard}</React.Fragment>;
              }

              return (
                <div key={step.id} className="relative">
                  {/* Desktop Alternating 3-Column Row */}
                  <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_88px_minmax(0,1fr)] items-center">
                    <div className="flex items-center">
                      {isFirstSide ? (
                        <>
                          <div className="flex-1 min-w-0">{StepCard}</div>
                          <div
                            aria-hidden="true"
                            className="w-8 border-t-2 border-dashed shrink-0"
                            style={{ borderColor: meta.stroke }}
                          />
                        </>
                      ) : (
                        <div className="w-full flex justify-end pl-4">
                          <div className="text-left space-y-0.5 opacity-85">
                            <span
                              className="block text-xs font-extrabold font-mono tabular-nums"
                              style={{ color: meta.accentText }}
                            >
                              #{seqNum} · {step.progressPct}%
                            </span>
                            <span className="block text-[11px] text-[var(--app-muted)]">
                              {step.phaseTag}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Center Circle */}
                    <div className="flex justify-center items-center relative z-10">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => {
                          if (!canEdit) return;
                          setJumpId(step.id);
                          setJumpVal(String(seqNum));
                        }}
                        title={`الخطوة ${seqNum} — ${step.title}`}
                        className="w-13 h-13 rounded-full bg-[var(--app-surface)] flex items-center justify-center font-mono tabular-nums text-base font-black transition-transform hover:scale-105 cursor-pointer disabled:cursor-default shadow-sm"
                        style={{
                          border: `3.5px solid ${meta.stroke}`,
                          color: meta.accentText,
                        }}
                      >
                        {step.status === 'مكتمل' ? <CheckCircle2 className="w-6 h-6" /> : seqNum}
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
                          <div className="flex-1 min-w-0">{StepCard}</div>
                        </>
                      ) : (
                        <div className="w-full flex justify-start pr-4">
                          <div className="text-right space-y-0.5 opacity-85">
                            <span
                              className="block text-xs font-extrabold font-mono tabular-nums"
                              style={{ color: meta.accentText }}
                            >
                              #{seqNum} · {step.progressPct}%
                            </span>
                            <span className="block text-[11px] text-[var(--app-muted)]">
                              {step.phaseTag}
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
                        {step.status === 'مكتمل' ? <CheckCircle2 className="w-4 h-4" /> : seqNum}
                      </div>
                    </div>
                    <div>{StepCard}</div>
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
