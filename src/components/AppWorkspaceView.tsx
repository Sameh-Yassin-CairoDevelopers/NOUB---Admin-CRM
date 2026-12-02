import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Users,
  CheckSquare,
  RefreshCw,
  AlertTriangle,
  LayoutGrid,
  List,
} from 'lucide-react';
import { DELIVERABLE_STATUSES, STAGES, TABLES, TEAM_LEVELS } from '../data/tables';
import { deleteTableRow, insertTableRow, listTableRows, updateTableRow } from '../lib/dataService';
import type { AnyRecord, AppRecord, DeliverableRecord, TableId, TeamRecord } from '../types/crm';
import { RecordModal } from './RecordModal';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';

interface AppWorkspaceViewProps {
  initialAppId: string | null;
  canAdd?: boolean;
  canEdit?: boolean;
  canViewAdminDetails?: boolean;
}

export const AppWorkspaceView: React.FC<AppWorkspaceViewProps> = ({
  initialAppId,
  canAdd = true,
  canEdit = true,
  canViewAdminDetails = false,
}) => {
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [team, setTeam] = useState<TeamRecord[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string>(initialAppId || '');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [viewLayout, setViewLayout] = useState<'cards' | 'table'>('cards');
  const [activeTab, setActiveTab] = useState<'deliverables' | 'metrics' | 'team'>('deliverables');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalState, setModalState] = useState<{
    open: boolean;
    tableId: TableId;
    record: AnyRecord | null;
    prefill?: Partial<AnyRecord>;
  }>({ open: false, tableId: 'deliverables', record: null });

  const [inspected, setInspected] = useState<{
    title: string;
    subtitle?: string;
    statusLabel?: string;
    statusTone?: 'ok' | 'warn' | 'bad' | 'neutral';
    fields: InspectorField[];
    onEdit?: () => void;
  } | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appList, dlList, teamList] = await Promise.all([
        listTableRows('apps') as Promise<AppRecord[]>,
        listTableRows('deliverables') as Promise<DeliverableRecord[]>,
        listTableRows('team') as Promise<TeamRecord[]>,
      ]);
      setApps(appList);
      setDeliverables(dlList);
      setTeam(teamList);

      if (appList.length > 0) {
        setSelectedAppId((prev) => {
          if (initialAppId && appList.some((a) => a.id === initialAppId)) return initialAppId;
          if (prev && appList.some((a) => a.id === prev)) return prev;
          return appList[0].id;
        });
      }
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل بيانات التطبيقات.');
    } finally {
      setLoading(false);
    }
  }, [initialAppId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (initialAppId && apps.some((a) => a.id === initialAppId)) {
      setSelectedAppId(initialAppId);
    }
  }, [initialAppId, apps]);

  const currentApp = useMemo(
    () => apps.find((a) => a.id === selectedAppId) || apps[0] || null,
    [apps, selectedAppId]
  );

  const appDeliverables = useMemo(
    () => (currentApp ? deliverables.filter((d) => d.app_id === currentApp.id) : []),
    [deliverables, currentApp]
  );

  const appTeam = useMemo(
    () => (currentApp ? team.filter((t) => t.app_id === currentApp.id) : []),
    [team, currentApp]
  );

  const filteredDeliverables = useMemo(() => {
    return appDeliverables.filter((d) => {
      if (stageFilter !== 'all' && d.stage !== stageFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      return true;
    });
  }, [appDeliverables, stageFilter, statusFilter]);

  const stageProgress = useMemo(() => {
    return STAGES.map((stage) => {
      const items = appDeliverables.filter((d) => d.stage === stage);
      const done = items.filter((d) => d.status === 'تم الاستلام').length;
      const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;
      return { stage, total: items.length, done, pct };
    });
  }, [appDeliverables]);

  const statusBreakdown = useMemo(() => {
    const counts = [
      {
        label: 'تم الاستلام',
        count: appDeliverables.filter((d) => d.status === 'تم الاستلام').length,
        color: '#16A34A',
      },
      {
        label: 'قيد التنفيذ',
        count: appDeliverables.filter((d) => d.status === 'قيد التنفيذ').length,
        color: '#D97706',
      },
      {
        label: 'يحتاج تعديل',
        count: appDeliverables.filter((d) => d.status === 'يحتاج تعديل').length,
        color: '#DC2626',
      },
      {
        label: 'لم يبدأ',
        count: appDeliverables.filter((d) => !d.status || d.status === 'لم يبدأ').length,
        color: '#94A3B8',
      },
    ];
    const total = appDeliverables.length;
    return { counts, total };
  }, [appDeliverables]);

  const teamGrouped = useMemo(() => {
    const groups: Array<{ level: string; members: TeamRecord[] }> = [];
    TEAM_LEVELS.forEach((lvl) => {
      const members = appTeam.filter((m) => m.level === lvl);
      if (members.length > 0) groups.push({ level: lvl, members });
    });
    const uncategorized = appTeam.filter((m) => !m.level || !TEAM_LEVELS.includes(m.level));
    if (uncategorized.length > 0) {
      groups.push({ level: 'أدوار أخرى', members: uncategorized });
    }
    return groups;
  }, [appTeam]);

  const handleQuickStatusChange = async (deliverableId: string, newStatus: string) => {
    if (!canEdit) return;
    try {
      const receivedOn = newStatus === 'تم الاستلام' ? new Date().toISOString().slice(0, 10) : null;
      await updateTableRow('deliverables', deliverableId, {
        status: newStatus,
        ...(receivedOn ? { received_on: receivedOn } : {}),
      });
      setDeliverables((prev) =>
        prev.map((item) =>
          item.id === deliverableId
            ? { ...item, status: newStatus, received_on: receivedOn ?? item.received_on }
            : item
        )
      );
    } catch (err: any) {
      setError(err?.message || 'تعذر تحديث الحالة.');
    }
  };

  const handleSaveRecord = async (payload: Record<string, any>, existingId?: string) => {
    const { tableId } = modalState;
    if (existingId) {
      await updateTableRow(tableId, existingId, payload);
    } else {
      await insertTableRow(tableId, payload);
    }
    await fetchAll();
  };

  const handleDeleteRecord = async (tableId: TableId, id: string) => {
    if (!canEdit) return;
    try {
      await deleteTableRow(tableId, id);
      await fetchAll();
    } catch (err: any) {
      setError(err?.message || 'تعذر حذف السجل.');
    }
  };

  const openDeliverableInspector = (d: DeliverableRecord) => {
    const tone: 'ok' | 'warn' | 'bad' | 'neutral' =
      d.status === 'تم الاستلام'
        ? 'ok'
        : d.status === 'يحتاج تعديل'
          ? 'bad'
          : d.status === 'قيد التنفيذ'
            ? 'warn'
            : 'neutral';
    setInspected({
      title: d.item,
      subtitle: `${currentApp?.name || ''} · ${d.stage || 'مرحلة غير محددة'}`,
      statusLabel: d.status || 'لم يبدأ',
      statusTone: tone,
      fields: [
        { label: 'التطبيق', value: currentApp?.name || '—' },
        { label: 'المرحلة', value: d.stage || '—' },
        { label: 'المسؤول', value: d.owner || '—' },
        { label: 'القبول', value: d.acceptance || 'لم يُختبر' },
        { label: 'بداية متوقعة', value: d.start_date || '—', dir: 'ltr' },
        { label: 'الموعد المستهدف', value: d.end_date || '—', dir: 'ltr' },
        { label: 'تاريخ الاستلام الفعلي', value: d.received_on || '—', dir: 'ltr' },
        { label: 'ملاحظات', value: d.notes || 'لا توجد ملاحظات', fullWidth: true },
      ],
      onEdit: canEdit
        ? () => setModalState({ open: true, tableId: 'deliverables', record: d })
        : undefined,
    });
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-14 card-2027" />
        <div className="h-56 card-2027" />
        <div className="h-64 card-2027" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-800 space-y-3">
        <div className="flex items-center gap-2 font-bold">
          <AlertTriangle className="w-5 h-5" />
          <span>حدث خطأ في متابعة التطبيقات</span>
        </div>
        <p className="text-sm">{error}</p>
        <button
          type="button"
          onClick={fetchAll}
          className="inline-flex items-center gap-2 px-4 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>تحديث</span>
        </button>
      </div>
    );
  }

  if (!currentApp) {
    return (
      <div className="card-2027 p-10 text-center space-y-3">
        <p className="text-[var(--app-muted)] font-medium">لا توجد تطبيقات مسجلة بعد.</p>
        {canAdd && (
          <button
            type="button"
            onClick={() => setModalState({ open: true, tableId: 'apps', record: null })}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--app-accent)] text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة أول تطبيق</span>
          </button>
        )}
      </div>
    );
  }

  const modalTableDef = TABLES.find((t) => t.id === modalState.tableId)!;
  const overallPct =
    statusBreakdown.total > 0
      ? Math.round((statusBreakdown.counts[0].count / statusBreakdown.total) * 100)
      : 0;

  let ringOffset = 0;
  const ringR = 52;
  const ringC = 2 * Math.PI * ringR;

  return (
    <div className="space-y-6">
      {/* Strictly 3 Apps Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-xl border border-[var(--app-border)] overflow-x-auto">
          {apps.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => setSelectedAppId(app.id)}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                app.id === currentApp.id
                  ? 'bg-[var(--app-accent)] text-white'
                  : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
              }`}
            >
              {app.name}
            </button>
          ))}
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => setModalState({ open: true, tableId: 'apps', record: null })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--app-surface)] border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>تطبيق جديد</span>
          </button>
        )}
      </div>

      {/* Internal Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-xl border border-[var(--app-border)] overflow-x-auto">
          {[
            { id: 'deliverables' as const, label: `التسليمات (${appDeliverables.length})` },
            { id: 'metrics' as const, label: `المؤشرات والتقدم (${overallPct}%)` },
            { id: 'team' as const, label: `فريق التطبيق (${appTeam.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[var(--app-accent)] text-white shadow-xs'
                  : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-[var(--app-muted)] font-medium">
          {currentApp.name} · <strong className="font-mono text-[var(--app-accent)]">{overallPct}%</strong> جاهزية
        </span>
      </div>

      {/* App Overview Header + Charts */}
      {activeTab === 'metrics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 card-2027 p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--app-border)]">
            <div>
              <div className="flex items-center gap-2 text-xs text-[var(--app-muted)] mb-1">
                <span>{currentApp.status || 'لم يبدأ'}</span>
                <span aria-hidden="true">·</span>
                <span>{currentApp.platforms || 'المنصات غير محددة'}</span>
              </div>
              <h2 className="text-xl font-bold">{currentApp.name}</h2>
              <p className="text-sm text-[var(--app-muted)] mt-1">
                {currentApp.description || 'لا يوجد وصف مسجل لهذا التطبيق بعد.'}
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setModalState({ open: true, tableId: 'apps', record: currentApp })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>تعديل البيانات</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>تقدم مراحل الاستلام الخمس</span>
              <span className="font-mono tabular-nums text-[var(--app-accent)]">{overallPct}% مكتمل</span>
            </div>
            {stageProgress.map((sp) => (
              <div key={sp.stage} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{sp.stage}</span>
                  <span className="font-mono tabular-nums text-[var(--app-muted)]">
                    {sp.done}/{sp.total} ({sp.pct}%)
                  </span>
                </div>
                <div className="h-2 bg-[var(--app-surface-2)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--app-accent)] rounded-full transition-all"
                    style={{ width: `${sp.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 card-2027 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold">توزيع حالات الاستلام</h3>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              متابعة فورية لوضع بنود {currentApp.name}
            </p>
          </div>

          <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-32 h-32 shrink-0">
              <svg viewBox="0 0 130 130" className="w-full h-full -rotate-90">
                <circle cx="65" cy="65" r={ringR} fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="14" />
                {statusBreakdown.total > 0 &&
                  statusBreakdown.counts.map((c) => {
                    const pct = (c.count / statusBreakdown.total) * 100;
                    const dash = (pct / 100) * ringC;
                    const offset = -(ringOffset / 100) * ringC;
                    ringOffset += pct;
                    return (
                      <circle
                        key={c.label}
                        cx="65"
                        cy="65"
                        r={ringR}
                        fill="none"
                        stroke={c.color}
                        strokeWidth="14"
                        strokeDasharray={`${dash} ${ringC}`}
                        strokeDashoffset={offset}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold font-mono tabular-nums">{overallPct}%</span>
                <span className="text-[11px] text-[var(--app-muted)]">جاهزية</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {statusBreakdown.counts.map((item) => (
                <div key={item.label} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-xs inline-block"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.label}
                  </span>
                  <span className="font-mono tabular-nums font-bold">{item.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--app-border)] grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[var(--app-muted)] block">بداية المشروع</span>
              <span className="font-mono tabular-nums font-semibold">
                {currentApp.start_date || '—'}
              </span>
            </div>
            <div>
              <span className="text-[var(--app-muted)] block">الإطلاق المستهدف</span>
              <span className="font-mono tabular-nums font-semibold">
                {currentApp.launch_date || '—'}
              </span>
            </div>
          </div>
        </section>
        </div>
      )}

      {/* Deliverables Timeline Section */}
      {activeTab === 'deliverables' && (
        <section className="card-2027 overflow-hidden">
        <div className="p-5 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckSquare className="w-4 h-4 text-[var(--app-accent)]" />
            <div>
              <h3 className="text-base font-bold">
                مسار الاستلام — {currentApp.name} ({appDeliverables.length})
              </h3>
              <p className="text-xs text-[var(--app-muted)]">
                اضغط على أي كارت أو صف لاستعراض كامل تفاصيل التسليم
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] p-0.5">
              <button
                type="button"
                onClick={() => setViewLayout('cards')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  viewLayout === 'cards' ? 'bg-[var(--app-accent)] text-white' : 'text-[var(--app-muted)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>عرض بطاقات</span>
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  viewLayout === 'table' ? 'bg-[var(--app-accent)] text-white' : 'text-[var(--app-muted)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>جدول منسق</span>
              </button>
            </div>

            <select
              aria-label="تصفية حسب المرحلة"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
            >
              <option value="all">كل المراحل</option>
              {STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              aria-label="تصفية حسب الحالة"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
            >
              <option value="all">كل الحالات</option>
              {DELIVERABLE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {canAdd && (
              <button
                type="button"
                onClick={() =>
                  setModalState({
                    open: true,
                    tableId: 'deliverables',
                    record: null,
                    prefill: { app_id: currentApp.id, status: 'لم يبدأ', acceptance: 'لم يُختبر' },
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة بند تسليم</span>
              </button>
            )}
          </div>
        </div>

        {viewLayout === 'cards' ? (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredDeliverables.length === 0 ? (
              <p className="col-span-full py-8 text-center text-sm text-[var(--app-muted)]">
                لا توجد بنود مطابقة في مسار الاستلام.
              </p>
            ) : (
              filteredDeliverables.map((d) => (
                <div
                  key={d.id}
                  onClick={() => openDeliverableInspector(d)}
                  className="card-2027 card-2027-interactive p-4 flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--app-muted)]">
                      <span>{d.stage || '—'}</span>
                      <span className="font-mono tabular-nums" dir="ltr">
                        {d.end_date || '—'}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold leading-snug">{d.item}</h4>
                    <p className="text-xs text-[var(--app-muted)]">
                      المسؤول: {d.owner || '—'} · القبول: {d.acceptance || 'لم يُختبر'}
                    </p>
                  </div>

                  <div
                    className="pt-2.5 border-t border-[var(--app-border)] flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      aria-label={`حالة ${d.item}`}
                      disabled={!canEdit}
                      value={d.status || 'لم يبدأ'}
                      onChange={(e) => handleQuickStatusChange(d.id, e.target.value)}
                      className={`px-2 py-1 text-xs font-bold border border-[var(--app-border)] rounded-md bg-[var(--app-surface)] cursor-pointer disabled:cursor-default ${
                        d.status === 'تم الاستلام'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : d.status === 'يحتاج تعديل'
                            ? 'text-red-600 dark:text-red-400'
                            : d.status === 'قيد التنفيذ'
                              ? 'text-amber-600 dark:text-amber-400'
                              : ''
                      }`}
                    >
                      {DELIVERABLE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    {canEdit && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setModalState({ open: true, tableId: 'deliverables', record: d })}
                          className="p-1.5 text-[var(--app-muted)] hover:text-blue-600 rounded cursor-pointer"
                          title="تعديل"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord('deliverables', d.id)}
                          className="p-1.5 text-[var(--app-muted)] hover:text-red-600 rounded cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                  <th className="py-3 px-4 text-right font-bold">المرحلة</th>
                  <th className="py-3 px-4 text-right font-bold">بند التسليم</th>
                  <th className="py-3 px-4 text-right font-bold">المسؤول</th>
                  <th className="py-3 px-4 text-right font-bold">الموعد المستهدف</th>
                  <th className="py-3 px-4 text-right font-bold">الحالة</th>
                  <th className="py-3 px-4 text-right font-bold">القبول</th>
                  <th className="py-3 px-4 text-right font-bold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {filteredDeliverables.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-sm text-[var(--app-muted)]">
                      لا توجد بنود مطابقة في مسار الاستلام.
                    </td>
                  </tr>
                ) : (
                  filteredDeliverables.map((d) => (
                    <tr
                      key={d.id}
                      onClick={() => openDeliverableInspector(d)}
                      className="hover:bg-[var(--app-surface-2)]/60 cursor-pointer"
                    >
                      <td className="py-2.5 px-4 text-xs text-[var(--app-muted)] whitespace-nowrap">
                        {d.stage || '—'}
                      </td>
                      <td className="py-2.5 px-4 font-bold">{d.item}</td>
                      <td className="py-2.5 px-4">{d.owner || '—'}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[var(--app-muted)]" dir="ltr">
                        {d.end_date || '—'}
                      </td>
                      <td className="py-2.5 px-4" onClick={(e) => e.stopPropagation()}>
                        <select
                          aria-label={`حالة ${d.item}`}
                          disabled={!canEdit}
                          value={d.status || 'لم يبدأ'}
                          onChange={(e) => handleQuickStatusChange(d.id, e.target.value)}
                          className={`px-2 py-1 text-xs font-bold border border-[var(--app-border)] rounded-md bg-[var(--app-surface)] cursor-pointer disabled:cursor-default ${
                            d.status === 'تم الاستلام'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : d.status === 'يحتاج تعديل'
                                ? 'text-red-600 dark:text-red-400'
                                : d.status === 'قيد التنفيذ'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : ''
                          }`}
                        >
                          {DELIVERABLE_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[var(--app-muted)] whitespace-nowrap">
                        {d.acceptance || 'لم يُختبر'}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {canEdit ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setModalState({ open: true, tableId: 'deliverables', record: d })
                              }
                              className="p-1.5 text-[var(--app-muted)] hover:text-blue-600 rounded cursor-pointer"
                              title="تعديل"
                              aria-label="تعديل"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRecord('deliverables', d.id)}
                              className="p-1.5 text-[var(--app-muted)] hover:text-red-600 rounded cursor-pointer"
                              title="حذف"
                              aria-label="حذف"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--app-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        </section>
      )}

      {/* Team & Org Structure Section */}
      {activeTab === 'team' && (
        <section className="card-2027 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--app-border)]">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-[var(--app-accent)]" />
            <div>
              <h3 className="text-base font-bold">
                الهيكل الوظيفي وفريق العمل — {currentApp.name} ({appTeam.length})
              </h3>
              <p className="text-xs text-[var(--app-muted)]">
                توضيح الإدارة العليا، مدراء التطبيق، وفرق التصميم والبرمجة والجودة والدعاية
              </p>
            </div>
          </div>

          {canAdd && (
            <button
              type="button"
              onClick={() =>
                setModalState({
                  open: true,
                  tableId: 'team',
                  record: null,
                  prefill: { app_id: currentApp.id, job_status: 'معيّن', party: 'شركتنا' },
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة دور وظيفي</span>
            </button>
          )}
        </div>

        {teamGrouped.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-sm text-[var(--app-muted)]">لم يُضف الهيكل الوظيفي لهذا التطبيق بعد.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {teamGrouped.map((grp) => (
              <div key={grp.level} className="space-y-3">
                <h4 className="text-xs font-bold text-[var(--app-muted)] border-b border-[var(--app-border)] pb-1.5">
                  {grp.level}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {grp.members.map((m) => (
                    <div
                      key={m.id}
                      onClick={() =>
                        setInspected({
                          title: m.title,
                          subtitle: m.person || 'وظيفة شاغرة',
                          statusLabel: m.job_status || 'شاغر',
                          statusTone: m.job_status === 'معيّن' ? 'ok' : m.job_status === 'شاغر' ? 'bad' : 'warn',
                          fields: [
                            { label: 'المسمى الوظيفي', value: m.title },
                            { label: 'الشخص المسؤول', value: m.person || 'وظيفة شاغرة' },
                            { label: 'الجهة / التبعية', value: `${m.party || 'شركتنا'}${m.reports_to ? ` · يتبع: ${m.reports_to}` : ''}` },
                            { label: 'التواصل', value: m.contact || '—', dir: 'ltr' },
                            ...(canViewAdminDetails
                              ? [{ label: 'المهام والمسؤوليات', value: m.duties || '—', fullWidth: true }]
                              : []),
                          ],
                          onEdit: canEdit
                            ? () => setModalState({ open: true, tableId: 'team', record: m })
                            : undefined,
                        })
                      }
                      className="card-2027 card-2027-interactive p-4 flex flex-col justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold">{m.title}</p>
                            <p className="text-sm font-semibold text-[var(--app-accent)] mt-0.5">
                              {m.person || 'وظيفة شاغرة'}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-bold whitespace-nowrap ${
                              m.job_status === 'معيّن'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : m.job_status === 'شاغر'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {m.job_status || 'شاغر'}
                          </span>
                        </div>

                        <div className="mt-2.5 text-xs text-[var(--app-muted)] space-y-1">
                          <p>
                            {m.party || 'شركتنا'}
                            {m.reports_to ? ` · يتبع: ${m.reports_to}` : ''}
                          </p>
                          {canViewAdminDetails && m.duties && (
                            <p className="line-clamp-2">{m.duties}</p>
                          )}
                          {m.contact && (
                            <p className="font-mono text-[11px]" dir="ltr">
                              {m.contact}
                            </p>
                          )}
                        </div>
                      </div>

                      {canEdit && (
                        <div
                          className="pt-2 border-t border-[var(--app-border)] flex items-center justify-end gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => setModalState({ open: true, tableId: 'team', record: m })}
                            className="text-xs font-medium text-[var(--app-muted)] hover:text-blue-600 cursor-pointer"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord('team', m.id)}
                            className="text-xs font-medium text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                          >
                            حذف
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        </section>
      )}

      <RecordModal
        open={modalState.open}
        table={modalTableDef}
        record={modalState.record}
        prefill={modalState.prefill}
        appsRef={apps.map((a) => ({ id: a.id, name: a.name }))}
        onClose={() => setModalState((s) => ({ ...s, open: false }))}
        onSave={handleSaveRecord}
      />

      <RowInspectorModal
        open={Boolean(inspected)}
        onClose={() => setInspected(null)}
        title={inspected?.title || ''}
        subtitle={inspected?.subtitle}
        statusLabel={inspected?.statusLabel}
        statusTone={inspected?.statusTone}
        fields={inspected?.fields || []}
        onEdit={inspected?.onEdit}
      />
    </div>
  );
};
