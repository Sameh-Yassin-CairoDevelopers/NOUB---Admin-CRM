import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  AlertTriangle,
  MapPin,
  Layers,
  ListChecks,
  ArrowLeft,
  Pencil,
} from 'lucide-react';
import { DELIVERABLE_STATUSES, STAGES } from '../data/tables';
import type { DeliverableRecord } from '../types/crm';

export interface TimelineNodePalette {
  stroke: string;
  badgeBg: string;
  accentText: string;
  softTint: string;
  ringHalo: string;
}

const TIMELINE_PALETTE: TimelineNodePalette[] = [
  {
    stroke: '#F59E0B',
    badgeBg: '#F59E0B',
    accentText: '#D97706',
    softTint: 'rgba(245, 158, 11, 0.11)',
    ringHalo: 'rgba(245, 158, 11, 0.24)',
  },
  {
    stroke: '#EAB308',
    badgeBg: '#CA8A04',
    accentText: '#B45309',
    softTint: 'rgba(234, 179, 8, 0.11)',
    ringHalo: 'rgba(234, 179, 8, 0.24)',
  },
  {
    stroke: '#F43F5E',
    badgeBg: '#F43F5E',
    accentText: '#E11D48',
    softTint: 'rgba(244, 63, 94, 0.10)',
    ringHalo: 'rgba(244, 63, 94, 0.22)',
  },
  {
    stroke: '#EC4899',
    badgeBg: '#DB2777',
    accentText: '#BE185D',
    softTint: 'rgba(236, 72, 153, 0.10)',
    ringHalo: 'rgba(236, 72, 153, 0.22)',
  },
  {
    stroke: '#A855F7',
    badgeBg: '#9333EA',
    accentText: '#7E22CE',
    softTint: 'rgba(168, 85, 247, 0.10)',
    ringHalo: 'rgba(168, 85, 247, 0.22)',
  },
  {
    stroke: '#3B82F6',
    badgeBg: '#2563EB',
    accentText: '#1D4ED8',
    softTint: 'rgba(59, 130, 246, 0.10)',
    ringHalo: 'rgba(59, 130, 246, 0.22)',
  },
  {
    stroke: '#14B8A6',
    badgeBg: '#0D9488',
    accentText: '#0F766E',
    softTint: 'rgba(20, 184, 166, 0.10)',
    ringHalo: 'rgba(20, 184, 166, 0.22)',
  },
  {
    stroke: '#22C55E',
    badgeBg: '#16A34A',
    accentText: '#15803D',
    softTint: 'rgba(34, 197, 94, 0.10)',
    ringHalo: 'rgba(34, 197, 94, 0.22)',
  },
  {
    stroke: '#84CC16',
    badgeBg: '#65A30D',
    accentText: '#4D7C0F',
    softTint: 'rgba(132, 204, 22, 0.11)',
    ringHalo: 'rgba(132, 204, 22, 0.24)',
  },
  {
    stroke: '#0EA5E9',
    badgeBg: '#0284C7',
    accentText: '#0369A1',
    softTint: 'rgba(14, 165, 233, 0.10)',
    ringHalo: 'rgba(14, 165, 233, 0.22)',
  },
];

function getItemPct(d: DeliverableRecord): number {
  if (typeof d.progress_pct === 'number' && Number.isFinite(d.progress_pct)) {
    return Math.max(0, Math.min(100, Math.round(d.progress_pct)));
  }
  if (d.status === 'تم الاستلام') return 100;
  if (d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ') return 50;
  return 0;
}

function isRunningStatus(status?: string | null): boolean {
  return status === 'جاري' || status === 'قيد التنفيذ' || status === 'جاري التنفيذ';
}

export interface FourBTimelineInfographicProps {
  appName?: string;
  deliverables: DeliverableRecord[];
  filteredDeliverables?: DeliverableRecord[];
  stageFilter?: string;
  onStageFilterChange?: (stage: string) => void;
  onInspectDeliverable?: (d: DeliverableRecord) => void;
  onEditDeliverable?: (d: DeliverableRecord) => void;
  onQuickStatusChange?: (id: string, status: string) => void;
  canEdit?: boolean;
  defaultGranularity?: 'stages' | 'items';
  title?: string;
  subtitle?: string;
}

type StageComputed = {
  index: number;
  stage: string;
  items: DeliverableRecord[];
  total: number;
  done: number;
  running: number;
  revision: number;
  notStarted: number;
  pct: number;
  earliestDate: string | null;
  latestDate: string | null;
  stateKind: 'completed' | 'current_focus' | 'active' | 'revision' | 'upcoming';
  palette: TimelineNodePalette;
};

export const FourBTimelineInfographic: React.FC<FourBTimelineInfographicProps> = ({
  appName = 'تطبيق 4B الموحد',
  deliverables,
  filteredDeliverables,
  stageFilter = 'all',
  onStageFilterChange,
  onInspectDeliverable,
  onEditDeliverable,
  onQuickStatusChange,
  canEdit = false,
  defaultGranularity = 'stages',
  title = 'الخط الزمني لمراحل استلام 4B',
  subtitle,
}) => {
  const [granularity, setGranularity] = useState<'stages' | 'items'>(
    stageFilter !== 'all' ? 'items' : defaultGranularity
  );
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({});
  const [internalStageFilter, setInternalStageFilter] = useState<string>(stageFilter);

  const effectiveStageFilter = onStageFilterChange ? stageFilter : internalStageFilter;
  const setEffectiveStageFilter = (next: string) => {
    if (onStageFilterChange) onStageFilterChange(next);
    else setInternalStageFilter(next);
  };

  const stageNodes = useMemo<StageComputed[]>(() => {
    const orderedStages = [...STAGES];
    for (const d of deliverables) {
      const st = (d.stage || '').trim() || 'مرحلة غير محددة';
      if (!orderedStages.includes(st)) orderedStages.push(st);
    }

    const base = orderedStages
      .map((stage, idx) => {
        const items = deliverables.filter((d) => ((d.stage || '').trim() || 'مرحلة غير محددة') === stage);
        const total = items.length;
        const done = items.filter((d) => d.status === 'تم الاستلام' || getItemPct(d) >= 100).length;
        const revision = items.filter((d) => d.status === 'يحتاج تعديل').length;
        const running = items.filter((d) => isRunningStatus(d.status) && getItemPct(d) < 100).length;
        const notStarted = Math.max(0, total - done - running - revision);
        const pct =
          total > 0
            ? Math.round(items.reduce((sum, item) => sum + getItemPct(item), 0) / total)
            : 0;

        const dates = items
          .map((d) => d.end_date || d.start_date)
          .filter((x): x is string => Boolean(x && x.trim()))
          .sort();

        return {
          index: idx,
          stage,
          items,
          total,
          done,
          running,
          revision,
          notStarted,
          pct,
          earliestDate: dates[0] || null,
          latestDate: dates[dates.length - 1] || null,
          palette: TIMELINE_PALETTE[idx % TIMELINE_PALETTE.length],
        };
      })
      .filter((s) => s.total > 0 || STAGES.includes(s.stage));

    // Determine "where we are right now": earliest stage with remaining items (< 100%)
    const currentFocusIdx = base.findIndex((s) => s.total > 0 && s.done < s.total);

    return base.map((s, idx) => {
      let stateKind: StageComputed['stateKind'] = 'upcoming';
      if (s.total > 0 && s.done === s.total) {
        stateKind = 'completed';
      } else if (s.revision > 0) {
        stateKind = 'revision';
      } else if (idx === currentFocusIdx) {
        stateKind = 'current_focus';
      } else if (s.running > 0 || s.pct > 0) {
        stateKind = 'active';
      }
      return { ...s, stateKind };
    });
  }, [deliverables]);

  const activeStageNode =
    stageNodes.find((s) => s.stateKind === 'current_focus') ||
    stageNodes.find((s) => s.stateKind === 'active') ||
    stageNodes[0];

  const overallStats = useMemo(() => {
    const total = deliverables.length;
    const done = deliverables.filter((d) => d.status === 'تم الاستلام' || getItemPct(d) >= 100).length;
    const running = deliverables.filter((d) => isRunningStatus(d.status) && getItemPct(d) < 100).length;
    const revision = deliverables.filter((d) => d.status === 'يحتاج تعديل').length;
    const notStarted = Math.max(0, total - done - running - revision);
    const pct =
      total > 0
        ? Math.round(deliverables.reduce((sum, d) => sum + getItemPct(d), 0) / total)
        : 0;
    return { total, done, running, revision, notStarted, pct };
  }, [deliverables]);

  const stepItems = useMemo(() => {
    const source = filteredDeliverables ?? deliverables;
    if (effectiveStageFilter !== 'all') {
      return source.filter(
        (d) => ((d.stage || '').trim() || 'مرحلة غير محددة') === effectiveStageFilter
      );
    }
    // Order by STAGES sequence when showing all items so timeline flows chronologically by stage
    const stageOrder = new Map<string, number>();
    STAGES.forEach((st, i) => stageOrder.set(st, i));
    return [...source].sort((a, b) => {
      const ia = stageOrder.get((a.stage || '').trim()) ?? 99;
      const ib = stageOrder.get((b.stage || '').trim()) ?? 99;
      if (ia !== ib) return ia - ib;
      return (a.end_date || '9999-99-99').localeCompare(b.end_date || '9999-99-99');
    });
  }, [filteredDeliverables, deliverables, effectiveStageFilter]);

  const displayedStageNodes = useMemo(() => {
    if (effectiveStageFilter === 'all') return stageNodes;
    return stageNodes.filter((s) => s.stage === effectiveStageFilter);
  }, [stageNodes, effectiveStageFilter]);

  const toggleStageExpand = (stage: string) => {
    setExpandedStages((prev) => ({ ...prev, [stage]: !prev[stage] }));
  };

  const handleDrillIntoStage = (stage: string) => {
    setEffectiveStageFilter(stage);
    setGranularity('items');
  };

  const renderStateLabel = (stateKind: StageComputed['stateKind']) => {
    switch (stateKind) {
      case 'completed':
        return { text: 'مكتمل بالكامل', colorClass: 'text-emerald-600 dark:text-emerald-400', Icon: Check };
      case 'current_focus':
        return { text: 'نحن هنا الآن · المرحلة الجارية', colorClass: 'text-amber-600 dark:text-amber-400', Icon: MapPin };
      case 'active':
        return { text: 'جاري بالتوازي', colorClass: 'text-blue-600 dark:text-blue-400', Icon: Clock };
      case 'revision':
        return { text: 'يحتاج مراجعة وتعديل', colorClass: 'text-red-600 dark:text-red-400', Icon: AlertTriangle };
      default:
        return { text: 'قادم · لم يبدأ', colorClass: 'text-[var(--app-muted)]', Icon: Clock };
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Infographic Hero Header & At-a-Glance Position Map */}
      <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--app-muted)]">
              <span className="font-semibold text-[var(--app-text)]">{appName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-bold text-[var(--app-accent)]">
                {overallStats.pct}% جاهزية إجمالية
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {overallStats.done} مستلم / {overallStats.running} جاري / {overallStats.notStarted} متبقي
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--app-heading)]">
              {title}
            </h2>
            <p className="text-xs text-[var(--app-muted)]">
              {subtitle ||
                (activeStageNode
                  ? `الموقع الحالي على المسار: ${activeStageNode.stage} (${activeStageNode.pct}%) — اضغط على أي مرحلة أو بند لاستعراض خطواته بالتفصيل`
                  : 'استعراض بصري متسلسل لمراحل التسليم وبنود الإنجاز')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="ui-tab-bar">
              <button
                type="button"
                onClick={() => setGranularity('stages')}
                className={`ui-tab-btn ${granularity === 'stages' ? 'ui-tab-btn-active' : ''}`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>المراحل ({stageNodes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setGranularity('items')}
                className={`ui-tab-btn ${granularity === 'items' ? 'ui-tab-btn-active' : ''}`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>البنود خطوة بخطوة ({stepItems.length})</span>
              </button>
            </div>

            {effectiveStageFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setEffectiveStageFilter('all')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>كل المراحل</span>
              </button>
            )}
          </div>
        </div>

        {/* 5-Stage At-a-Glance Horizontal Locator */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
          {stageNodes.map((node) => {
            const isSelected = effectiveStageFilter === node.stage;
            const isCurrent = node.stateKind === 'current_focus';
            const isDone = node.stateKind === 'completed';
            return (
              <button
                key={node.stage}
                type="button"
                onClick={() => {
                  if (isSelected) {
                    setEffectiveStageFilter('all');
                  } else {
                    setEffectiveStageFilter(node.stage);
                  }
                }}
                className={`text-right p-3 rounded-xl border transition-all cursor-pointer relative ${
                  isSelected
                    ? 'bg-[var(--app-surface)] shadow-sm ring-2 ring-[var(--app-accent)] border-[var(--app-accent)]'
                    : isCurrent
                      ? 'bg-[var(--app-surface)] border-amber-400 dark:border-amber-500/70 shadow-xs'
                      : 'bg-[var(--app-surface)]/80 border-[var(--app-border)] hover:bg-[var(--app-surface)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-extrabold text-white shrink-0"
                    style={{ backgroundColor: node.palette.badgeBg }}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" /> : node.index + 1}
                  </span>
                  <span
                    className="font-mono tabular-nums text-xs font-extrabold"
                    style={{ color: node.palette.accentText }}
                  >
                    {node.pct}%
                  </span>
                </div>
                <p className="text-xs font-bold text-[var(--app-text)] truncate" title={node.stage}>
                  {node.stage}
                </p>
                <div className="flex items-center justify-between gap-1 mt-1 text-[10px] text-[var(--app-muted)] font-mono tabular-nums">
                  <span>
                    {node.done}/{node.total} مستلم
                  </span>
                  {isCurrent && (
                    <span className="font-sans font-bold text-amber-600 dark:text-amber-400">
                      نحن هنا
                    </span>
                  )}
                  {isDone && (
                    <span className="font-sans font-bold text-emerald-600 dark:text-emerald-400">
                      منتهي
                    </span>
                  )}
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--app-surface-2)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${node.pct}%`, backgroundColor: node.palette.stroke }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Alternating Vertical Dashed Timeline Canvas (Matches Reference Infographic) */}
      {granularity === 'stages' ? (
        displayedStageNodes.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--app-muted)]">
            لا توجد مراحل مسجلة لعرضها على الخط الزمني.
          </div>
        ) : (
          <div className="relative py-4 max-w-5xl mx-auto">
            {/* Desktop Central Vertical Dashed Spine */}
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-8 bottom-8 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-slate-400/55 dark:border-slate-500/60"
            />
            {/* Mobile Right Vertical Dashed Spine (RTL) */}
            <div
              aria-hidden="true"
              className="md:hidden absolute top-8 bottom-8 right-[26px] border-r-2 border-dashed border-slate-400/55 dark:border-slate-500/60"
            />

            <div className="space-y-8 md:space-y-6">
              {displayedStageNodes.map((node, visibleIdx) => {
                // Alternate sides: 0 -> right arm in RTL (col 1), 1 -> left arm in RTL (col 3)
                const isFirstSide = visibleIdx % 2 === 0;
                const stateMeta = renderStateLabel(node.stateKind);
                const StateIcon = stateMeta.Icon;
                const isExpanded = Boolean(expandedStages[node.stage]) || displayedStageNodes.length === 1;
                const previewItems = isExpanded ? node.items : node.items.slice(0, 4);
                const isCurrent = node.stateKind === 'current_focus';

                const ContentCard = (
                  <div
                    className={`rounded-2xl border bg-[var(--app-surface)] p-4 sm:p-5 transition-all ${
                      isCurrent
                        ? 'border-amber-400 dark:border-amber-500/80 shadow-md'
                        : 'border-[var(--app-border)] hover:border-[var(--app-border-strong)] shadow-xs'
                    }`}
                    style={isCurrent ? { boxShadow: `0 10px 26px -10px ${node.palette.ringHalo}` } : undefined}
                  >
                    {/* Top Colored Pill Title + Unboxed Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold text-white shadow-xs"
                        style={{ backgroundColor: node.palette.badgeBg }}
                      >
                        <span className="font-mono tabular-nums">
                          {String(node.index + 1).padStart(2, '0')}
                        </span>
                        <span>{node.stage}</span>
                      </span>

                      <span className={`inline-flex items-center gap-1 text-xs font-bold ${stateMeta.colorClass}`}>
                        <StateIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{stateMeta.text}</span>
                      </span>
                    </div>

                    {/* Prominent Colored Date & Completion % */}
                    <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                      <span
                        className="text-xl sm:text-2xl font-black font-mono tabular-nums tracking-tight"
                        style={{ color: node.palette.accentText }}
                        dir="ltr"
                      >
                        {node.pct}%
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[var(--app-muted)]" dir="ltr">
                        {node.latestDate ? `الهدف: ${node.latestDate}` : 'بدون تاريخ محدد'}
                      </span>
                    </div>

                    {/* Clear Concise Breakdown */}
                    <p className="mt-1.5 text-xs text-[var(--app-muted)] leading-relaxed">
                      إجمالي{' '}
                      <strong className="font-mono tabular-nums text-[var(--app-text)]">
                        {node.total}
                      </strong>{' '}
                      بند · تم استلام{' '}
                      <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {node.done}
                      </strong>{' '}
                      · جاري الآن{' '}
                      <strong className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        {node.running}
                      </strong>
                      {node.notStarted > 0 && (
                        <>
                          {' '}
                          · متبقي{' '}
                          <strong className="font-mono tabular-nums text-[var(--app-text)]">
                            {node.notStarted}
                          </strong>
                        </>
                      )}
                      {node.revision > 0 && (
                        <>
                          {' '}
                          · تعديل{' '}
                          <strong className="font-mono tabular-nums text-red-600 dark:text-red-400">
                            {node.revision}
                          </strong>
                        </>
                      )}
                    </p>

                    {/* Stage Progress Track */}
                    <div className="mt-3 h-2 w-full rounded-full bg-[var(--app-surface-2)] overflow-hidden flex">
                      {node.total > 0 && node.done > 0 && (
                        <div
                          className="h-full bg-emerald-600 transition-all"
                          style={{ width: `${(node.done / node.total) * 100}%` }}
                        />
                      )}
                      {node.total > 0 && node.running > 0 && (
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${(node.running / node.total) * 100}%` }}
                        />
                      )}
                      {node.total > 0 && node.revision > 0 && (
                        <div
                          className="h-full bg-red-500 transition-all"
                          style={{ width: `${(node.revision / node.total) * 100}%` }}
                        />
                      )}
                    </div>

                    {/* Deliverables Step List inside this Stage */}
                    {node.items.length > 0 && (
                      <div className="mt-3.5 pt-3 border-t border-[var(--app-border)] space-y-1.5">
                        {previewItems.map((item, itemIdx) => {
                          const itemPct = getItemPct(item);
                          const isItemDone = item.status === 'تم الاستلام' || itemPct >= 100;
                          const isItemRunning = isRunningStatus(item.status) && !isItemDone;
                          const isItemRev = item.status === 'يحتاج تعديل';
                          return (
                            <div
                              key={item.id}
                              onClick={() => onInspectDeliverable?.(item)}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                                onInspectDeliverable
                                  ? 'hover:bg-[var(--app-surface-2)]/70 cursor-pointer'
                                  : ''
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-[10px] font-mono font-bold ${
                                    isItemDone
                                      ? 'bg-emerald-600 text-white'
                                      : isItemRev
                                        ? 'bg-red-600 text-white'
                                        : isItemRunning
                                          ? 'bg-amber-500 text-white'
                                          : 'border border-slate-400 text-[var(--app-muted)]'
                                  }`}
                                >
                                  {isItemDone ? <Check className="w-2.5 h-2.5" /> : itemIdx + 1}
                                </span>
                                <span
                                  className={`truncate ${
                                    isItemDone
                                      ? 'text-[var(--app-muted)] line-through decoration-emerald-500/50'
                                      : 'font-medium text-[var(--app-text)]'
                                  }`}
                                  title={item.item}
                                >
                                  {item.item}
                                </span>
                              </div>
                              <div
                                className="flex items-center gap-2 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className="font-mono tabular-nums text-[11px] font-bold text-[var(--app-muted)]">
                                  {itemPct}%
                                </span>
                                {canEdit && onQuickStatusChange && (
                                  <select
                                    aria-label={`حالة ${item.item}`}
                                    value={item.status || 'لم يبدأ'}
                                    onChange={(e) => onQuickStatusChange(item.id, e.target.value)}
                                    className="px-1.5 py-0.5 text-[11px] font-semibold rounded border border-[var(--app-border)] bg-[var(--app-surface)] cursor-pointer"
                                  >
                                    {DELIVERABLE_STATUSES.map((st) => (
                                      <option key={st} value={st}>
                                        {st}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        <div className="pt-1.5 flex flex-wrap items-center justify-between gap-2">
                          {node.items.length > 4 && displayedStageNodes.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => toggleStageExpand(node.stage)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--app-accent)] hover:underline cursor-pointer"
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="w-3.5 h-3.5" />
                                  <span>إخفاء بقية البنود</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                  <span>عرض كل البنود ({node.items.length})</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <span />
                          )}

                          <button
                            type="button"
                            onClick={() => handleDrillIntoStage(node.stage)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--app-muted)] hover:text-[var(--app-accent)] cursor-pointer"
                          >
                            <span>فتح بنود المرحلة كخطوات ({node.items.length})</span>
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );

                return (
                  <div key={node.stage} className="relative">
                    {/* Desktop Alternating 3-Column Row */}
                    <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_88px_minmax(0,1fr)] items-center">
                      {/* Right Column in RTL (First visual column) */}
                      <div className="flex items-center">
                        {isFirstSide ? (
                          <>
                            <div className="flex-1 min-w-0">{ContentCard}</div>
                            <div
                              aria-hidden="true"
                              className="w-8 border-t-2 border-dashed shrink-0"
                              style={{ borderColor: node.palette.stroke }}
                            />
                          </>
                        ) : (
                          <div className="w-full flex justify-end pl-4">
                            <div className="text-left space-y-0.5 opacity-80">
                              <span
                                className="block text-xs font-bold"
                                style={{ color: node.palette.accentText }}
                              >
                                المرحلة {node.index + 1}
                              </span>
                              <span className="block text-[11px] font-mono tabular-nums text-[var(--app-muted)]">
                                {node.done}/{node.total} مكتمل
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Center Numbered Node */}
                      <div className="flex justify-center items-center relative z-10">
                        <button
                          type="button"
                          onClick={() => handleDrillIntoStage(node.stage)}
                          title={`${node.stage} (${node.pct}%) — اضغط لعرض خطوات المرحلة`}
                          className={`w-14 h-14 rounded-full bg-[var(--app-surface)] flex items-center justify-center font-mono tabular-nums text-xl font-black transition-transform hover:scale-105 cursor-pointer ${
                            isCurrent ? 'scale-105' : ''
                          }`}
                          style={{
                            border: `4px solid ${node.palette.stroke}`,
                            color: node.palette.accentText,
                            boxShadow: isCurrent
                              ? `0 0 0 6px ${node.palette.ringHalo}`
                              : '0 4px 12px rgba(15,23,42,0.08)',
                          }}
                        >
                          {node.stateKind === 'completed' ? (
                            <Check className="w-6 h-6" strokeWidth={3} />
                          ) : (
                            node.index + 1
                          )}
                        </button>
                      </div>

                      {/* Left Column in RTL (Third visual column) */}
                      <div className="flex items-center">
                        {!isFirstSide ? (
                          <>
                            <div
                              aria-hidden="true"
                              className="w-8 border-t-2 border-dashed shrink-0"
                              style={{ borderColor: node.palette.stroke }}
                            />
                            <div className="flex-1 min-w-0">{ContentCard}</div>
                          </>
                        ) : (
                          <div className="w-full flex justify-start pr-4">
                            <div className="text-right space-y-0.5 opacity-80">
                              <span
                                className="block text-xs font-bold"
                                style={{ color: node.palette.accentText }}
                              >
                                المرحلة {node.index + 1}
                              </span>
                              <span className="block text-[11px] font-mono tabular-nums text-[var(--app-muted)]">
                                {node.done}/{node.total} مكتمل
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Mobile RTL Single-Side Spine Row */}
                    <div className="md:hidden grid grid-cols-[54px_minmax(0,1fr)] items-start gap-2">
                      <div className="flex justify-center pt-3 relative z-10">
                        <div
                          className="w-11 h-11 rounded-full bg-[var(--app-surface)] flex items-center justify-center font-mono tabular-nums text-base font-black"
                          style={{
                            border: `3.5px solid ${node.palette.stroke}`,
                            color: node.palette.accentText,
                            boxShadow: isCurrent ? `0 0 0 4px ${node.palette.ringHalo}` : undefined,
                          }}
                        >
                          {node.stateKind === 'completed' ? (
                            <Check className="w-5 h-5" strokeWidth={3} />
                          ) : (
                            node.index + 1
                          )}
                        </div>
                      </div>
                      <div>{ContentCard}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )
      ) : /* Granularity: Step-by-Step Individual Deliverables Infographic */
      stepItems.length === 0 ? (
        <div className="py-10 text-center text-sm text-[var(--app-muted)]">
          لا توجد بنود مطابقة لعرضها على الخط الزمني.
        </div>
      ) : (
        <div className="relative py-4 max-w-5xl mx-auto">
          <div
            aria-hidden="true"
            className="hidden md:block absolute top-6 bottom-6 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-slate-400/55 dark:border-slate-500/60"
          />
          <div
            aria-hidden="true"
            className="md:hidden absolute top-6 bottom-6 right-[22px] border-r-2 border-dashed border-slate-400/55 dark:border-slate-500/60"
          />

          <div className="space-y-5">
            {stepItems.map((item, idx) => {
              const isFirstSide = idx % 2 === 0;
              const pct = getItemPct(item);
              const isDone = item.status === 'تم الاستلام' || pct >= 100;
              const isRunning = isRunningStatus(item.status) && !isDone;
              const isRev = item.status === 'يحتاج تعديل';
              const stageIdx = Math.max(0, STAGES.indexOf((item.stage || '').trim()));
              const palette = TIMELINE_PALETTE[(stageIdx >= 0 ? stageIdx : idx) % TIMELINE_PALETTE.length];

              const StepCard = (
                <div
                  onClick={() => onInspectDeliverable?.(item)}
                  className={`rounded-2xl border bg-[var(--app-surface)] p-4 transition-all ${
                    isRunning
                      ? 'border-amber-400/80 dark:border-amber-500/70 shadow-sm'
                      : 'border-[var(--app-border)] hover:border-[var(--app-border-strong)]'
                  } ${onInspectDeliverable ? 'cursor-pointer' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: palette.badgeBg }}
                    >
                      {item.stage || 'بند تسليم'}
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        isDone
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : isRev
                            ? 'text-red-600 dark:text-red-400'
                            : isRunning
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[var(--app-muted)]'
                      }`}
                    >
                      {isDone ? '✓ تم الاستلام' : isRev ? 'يحتاج تعديل' : isRunning ? 'جاري الآن' : 'لم يبدأ'}
                    </span>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span
                      className="text-base font-black font-mono tabular-nums"
                      style={{ color: palette.accentText }}
                    >
                      {pct}%
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[var(--app-muted)]" dir="ltr">
                      {item.end_date || '—'}
                    </span>
                  </div>

                  <h4 className="mt-1 text-sm font-bold leading-snug text-[var(--app-text)]">
                    {item.item}
                  </h4>

                  <p className="mt-1 text-xs text-[var(--app-muted)]">
                    المسؤول: {item.owner || 'غير محدد'} · القبول: {item.acceptance || 'لم يُختبر'}
                  </p>

                  <div className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--app-surface-2)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isDone ? '#16A34A' : isRev ? '#DC2626' : palette.stroke,
                      }}
                    />
                  </div>

                  {(canEdit || onEditDeliverable) && (
                    <div
                      className="mt-3 pt-2.5 border-t border-[var(--app-border)] flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {canEdit && onQuickStatusChange ? (
                        <select
                          aria-label={`حالة ${item.item}`}
                          value={item.status || 'لم يبدأ'}
                          onChange={(e) => onQuickStatusChange(item.id, e.target.value)}
                          className="px-2 py-1 text-xs font-bold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] cursor-pointer"
                        >
                          {DELIVERABLE_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span />
                      )}

                      {canEdit && onEditDeliverable && (
                        <button
                          type="button"
                          onClick={() => onEditDeliverable(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>تعديل</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );

              return (
                <div key={item.id} className="relative">
                  <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_80px_minmax(0,1fr)] items-center">
                    <div className="flex items-center">
                      {isFirstSide ? (
                        <>
                          <div className="flex-1 min-w-0">{StepCard}</div>
                          <div
                            aria-hidden="true"
                            className="w-7 border-t-2 border-dashed shrink-0"
                            style={{ borderColor: palette.stroke }}
                          />
                        </>
                      ) : (
                        <div className="w-full" />
                      )}
                    </div>

                    <div className="flex justify-center items-center relative z-10">
                      <div
                        className="w-11 h-11 rounded-full bg-[var(--app-surface)] flex items-center justify-center font-mono tabular-nums text-sm font-black"
                        style={{
                          border: `3.5px solid ${isDone ? '#16A34A' : isRev ? '#DC2626' : palette.stroke}`,
                          color: isDone ? '#16A34A' : isRev ? '#DC2626' : palette.accentText,
                          boxShadow: isRunning ? `0 0 0 4px ${palette.ringHalo}` : undefined,
                        }}
                      >
                        {isDone ? <Check className="w-5 h-5" strokeWidth={3} /> : idx + 1}
                      </div>
                    </div>

                    <div className="flex items-center">
                      {!isFirstSide ? (
                        <>
                          <div
                            aria-hidden="true"
                            className="w-7 border-t-2 border-dashed shrink-0"
                            style={{ borderColor: palette.stroke }}
                          />
                          <div className="flex-1 min-w-0">{StepCard}</div>
                        </>
                      ) : (
                        <div className="w-full" />
                      )}
                    </div>
                  </div>

                  <div className="md:hidden grid grid-cols-[44px_minmax(0,1fr)] items-start gap-2">
                    <div className="flex justify-center pt-3 relative z-10">
                      <div
                        className="w-9 h-9 rounded-full bg-[var(--app-surface)] flex items-center justify-center font-mono tabular-nums text-xs font-black"
                        style={{
                          border: `3px solid ${isDone ? '#16A34A' : isRev ? '#DC2626' : palette.stroke}`,
                          color: isDone ? '#16A34A' : isRev ? '#DC2626' : palette.accentText,
                        }}
                      >
                        {isDone ? <Check className="w-4 h-4" strokeWidth={3} /> : idx + 1}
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
