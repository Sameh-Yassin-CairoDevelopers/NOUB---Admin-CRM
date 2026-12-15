import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  CheckSquare,
  RefreshCw,
  AlertTriangle,
  LayoutGrid,
  List,
  GitCommitHorizontal,
  ArrowLeftRight,
  Lock,
  Unlock,
  Copy,
  ArrowUpRight,
  X,
} from 'lucide-react';
import { DELIVERABLE_STATUSES, STAGES, TABLES } from '../data/tables';
import {
  convertDeliverableToTaskApi,
  deleteTableRow,
  insertTableRow,
  listTableRows,
  loadHandoverMeta,
  saveHandoverMeta,
  subscribeLocalDataChanged,
  updateTableRow,
} from '../lib/dataService';
import {
  canUserAccess4BSection,
  loadAppUsersFromSupabase,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import type {
  AnyRecord,
  AppRecord,
  AppUserAccount,
  DeliverableRecord,
  HandoverPhaseMeta,
  TableId,
} from '../types/crm';
import { RecordModal } from './RecordModal';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';
import { IconActionButton } from './IconActionButton';
import { FourBTimelineInfographic } from './FourBTimelineInfographic';

const WORKSPACE_HEADER_ROTATION = [
  'royal-card-header-navy',
  'royal-card-header-blue',
  'royal-card-header-teal',
  'royal-card-header-emerald',
  'royal-card-header-indigo',
  'royal-card-header-amber',
  'royal-card-header-plum',
] as const;

function getDeliverableHeaderClass(stage?: string | null, status?: string | null, index = 0): string {
  if (status === 'تم الاستلام') return 'royal-card-header-emerald';
  if (status === 'يحتاج تعديل') return 'royal-card-header-crimson';
  const s = stage || '';
  if (s.includes('التخطيط')) return 'royal-card-header-navy';
  if (s.includes('التصميم')) return 'royal-card-header-plum';
  if (s.includes('التطوير')) return 'royal-card-header-blue';
  if (s.includes('الاختبار')) return 'royal-card-header-amber';
  if (s.includes('الإطلاق')) return 'royal-card-header-teal';
  return WORKSPACE_HEADER_ROTATION[index % WORKSPACE_HEADER_ROTATION.length];
}

function getDeliverablePct(d: DeliverableRecord): number {
  if (typeof d.progress_pct === 'number' && !Number.isNaN(d.progress_pct)) {
    return Math.max(0, Math.min(100, d.progress_pct));
  }
  if (d.status === 'تم الاستلام') return 100;
  if (d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ') return 50;
  return 0;
}

interface AppWorkspaceViewProps {
  initialAppId: string | null;
  currentUser?: AppUserAccount;
  canAdd?: boolean;
  canEdit?: boolean;
  canConvertToTask?: boolean;
  canViewAdminDetails?: boolean;
  refreshTick?: number;
  onNavigateTo4BManagement?: () => void;
}

export const AppWorkspaceView: React.FC<AppWorkspaceViewProps> = ({
  initialAppId,
  currentUser,
  canAdd = true,
  canEdit = true,
  canConvertToTask = false,
  refreshTick = 0,
  onNavigateTo4BManagement,
}) => {
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [assignableUsers, setAssignableUsers] = useState<AppUserAccount[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string>(initialAppId || '');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [viewLayout, setViewLayout] = useState<'cards' | 'table' | 'timeline'>('cards');
  const [activeTab, setActiveTab] = useState<'deliverables' | 'metrics'>('deliverables');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [handoverMeta, setHandoverMeta] = useState<HandoverPhaseMeta | null>(null);
  const [sealModal, setSealModal] = useState<{
    mode: 'close' | 'reopen';
    note: string;
    busy: boolean;
  } | null>(null);

  const [convertModal, setConvertModal] = useState<{
    deliverable: DeliverableRecord;
    taskTitle: string;
    category: string;
    priority: 'حرجة' | 'عالية' | 'متوسطة';
    assigneeUserIds: string[];
    dueDate: string;
    notificationNote: string;
    removeDeliverable: boolean;
    busy: boolean;
    error: string | null;
  } | null>(null);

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

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [appList, dlList] = await Promise.all([
        listTableRows('apps') as Promise<AppRecord[]>,
        listTableRows('deliverables') as Promise<DeliverableRecord[]>,
      ]);
      setApps(appList);
      setDeliverables(dlList);

      if (appList.length > 0) {
        setSelectedAppId((prev) => {
          if (initialAppId && appList.some((a) => a.id === initialAppId)) return initialAppId;
          if (prev && appList.some((a) => a.id === prev)) return prev;
          return appList[0].id;
        });
      }
    } catch (err: any) {
      if (!silent) {
        setError(err?.message || 'تعذر تحميل بيانات مسار الاستلام.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [initialAppId]);

  useEffect(() => {
    fetchAll(false);
    if (canConvertToTask) {
      loadAppUsersFromSupabase()
        .then((users) => {
          setAssignableUsers(
            users.filter((u) => u.active && u.rolePreset !== 'field_partner')
          );
        })
        .catch(() => {});
    }
  }, [fetchAll, canConvertToTask]);

  useEffect(() => {
    if (refreshTick > 0) {
      fetchAll(true);
    }
  }, [refreshTick, fetchAll]);

  useEffect(() => {
    return subscribeLocalDataChanged((tbl) => {
      if (tbl === '*' || tbl === 'apps' || tbl === 'deliverables' || tbl === 'fourb_handover_meta') {
        fetchAll(true);
      }
    });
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

  useEffect(() => {
    if (!currentApp?.id) return;
    loadHandoverMeta(currentApp.id)
      .then((meta) => setHandoverMeta(meta))
      .catch(() => {});
  }, [currentApp?.id, refreshTick]);

  const isHandoverClosed = Boolean(handoverMeta?.isClosed);
  const canLockHandover = canUserAccess4BSection(currentUser || null, '4b_handover_lock', 'approve');
  const effectiveCanAdd = canAdd && !isHandoverClosed;
  const effectiveCanEdit = canEdit && !isHandoverClosed;
  const effectiveCanConvert = canConvertToTask && !isHandoverClosed;

  const appDeliverables = useMemo(
    () => (currentApp ? deliverables.filter((d) => d.app_id === currentApp.id) : []),
    [deliverables, currentApp]
  );

  const filteredDeliverables = useMemo(() => {
    return appDeliverables.filter((d) => {
      if (stageFilter !== 'all' && d.stage !== stageFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      return true;
    });
  }, [appDeliverables, stageFilter, statusFilter]);

  const stageProgress = useMemo(() => {
    const isRunning = (st?: string | null) =>
      st === 'جاري' || st === 'قيد التنفيذ' || st === 'جاري التنفيذ';
    return STAGES.map((stage) => {
      const items = appDeliverables.filter((d) => d.stage === stage);
      const done = items.filter((d) => d.status === 'تم الاستلام' || getDeliverablePct(d) >= 100).length;
      const inProg = items.filter((d) => isRunning(d.status) && getDeliverablePct(d) < 100).length;
      const revision = items.filter((d) => d.status === 'يحتاج تعديل').length;
      const pct =
        items.length > 0
          ? Math.round(items.reduce((sum, item) => sum + getDeliverablePct(item), 0) / items.length)
          : 0;
      return { stage, total: items.length, done, inProg, revision, pct };
    });
  }, [appDeliverables]);

  const statusBreakdown = useMemo(() => {
    const isRunning = (st?: string | null) =>
      st === 'جاري' || st === 'قيد التنفيذ' || st === 'جاري التنفيذ';
    const counts = [
      {
        label: 'تم الاستلام',
        count: appDeliverables.filter((d) => d.status === 'تم الاستلام').length,
        color: '#16A34A',
      },
      {
        label: 'جاري / قيد التنفيذ',
        count: appDeliverables.filter((d) => isRunning(d.status)).length,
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

  const handleQuickStatusChange = async (deliverableId: string, newStatus: string) => {
    if (!effectiveCanEdit) return;
    try {
      const current = deliverables.find((d) => d.id === deliverableId);
      const currentPct = current ? getDeliverablePct(current) : 0;
      const nextPct =
        newStatus === 'تم الاستلام'
          ? 100
          : newStatus === 'لم يبدأ'
            ? 0
            : currentPct > 0 && currentPct < 100
              ? currentPct
              : 50;
      const receivedOn = newStatus === 'تم الاستلام' ? new Date().toISOString().slice(0, 10) : null;
      const nextAcceptance = newStatus === 'تم الاستلام' ? 'اجتاز' : newStatus === 'لم يبدأ' ? 'لم يُختبر' : current?.acceptance;
      setDeliverables((prev) =>
        prev.map((item) =>
          item.id === deliverableId
            ? {
                ...item,
                status: newStatus,
                progress_pct: nextPct,
                acceptance: nextAcceptance ?? item.acceptance,
                received_on: receivedOn ?? item.received_on,
              }
            : item
        )
      );
      await updateTableRow('deliverables', deliverableId, {
        status: newStatus,
        progress_pct: nextPct,
        ...(nextAcceptance ? { acceptance: nextAcceptance } : {}),
        ...(receivedOn ? { received_on: receivedOn } : {}),
      });
      await fetchAll(true);
    } catch (err: any) {
      setError(err?.message || 'تعذر تحديث الحالة.');
    }
  };

  const handleQuickProgressChange = async (deliverableId: string, rawPct: number) => {
    if (!effectiveCanEdit) return;
    const pct = Math.max(0, Math.min(100, Math.round(Number(rawPct) || 0)));
    const current = deliverables.find((d) => d.id === deliverableId);
    const derivedStatus =
      pct >= 100
        ? 'تم الاستلام'
        : pct > 0
          ? current?.status === 'يحتاج تعديل'
            ? 'يحتاج تعديل'
            : 'جاري'
          : 'لم يبدأ';
    const receivedOn = pct >= 100 ? new Date().toISOString().slice(0, 10) : null;
    try {
      setDeliverables((prev) =>
        prev.map((item) =>
          item.id === deliverableId
            ? {
                ...item,
                progress_pct: pct,
                status: derivedStatus,
                received_on: receivedOn ?? item.received_on,
              }
            : item
        )
      );
      await updateTableRow('deliverables', deliverableId, {
        progress_pct: pct,
        status: derivedStatus,
        ...(receivedOn ? { received_on: receivedOn } : {}),
      });
      await fetchAll(true);
    } catch (err: any) {
      setError(err?.message || 'تعذر تحديث نسبة الإنجاز.');
    }
  };

  const openConvertToTaskModal = (d: DeliverableRecord) => {
    const matchedAssignee = assignableUsers.find((u) => {
      const cleanName = stripJobTitleSuffix(u.displayLabel);
      return Boolean(d.owner && (d.owner.includes(cleanName) || d.owner.includes(u.username)));
    });
    setConvertModal({
      deliverable: d,
      taskTitle: d.item,
      category: `${currentApp?.name || 'تطبيق'} — ${d.stage || 'مسار الاستلام'}`,
      priority: 'عالية',
      assigneeUserIds: matchedAssignee ? [matchedAssignee.id] : [],
      dueDate: d.end_date || '',
      notificationNote: d.notes || '',
      removeDeliverable: true,
      busy: false,
      error: null,
    });
  };

  const handleConfirmConvertToTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertModal) return;
    setConvertModal((prev) => (prev ? { ...prev, busy: true, error: null } : null));
    try {
      const res = await convertDeliverableToTaskApi(convertModal.deliverable.id, {
        taskTitle: convertModal.taskTitle,
        category: convertModal.category,
        priority: convertModal.priority,
        assigneeUserIds: convertModal.assigneeUserIds,
        dueDate: convertModal.dueDate || null,
        notificationNote: convertModal.notificationNote,
        removeDeliverable: convertModal.removeDeliverable,
      });
      setConvertModal(null);
      setActionBanner(`تم تحويل البند إلى مهمة بنجاح (${res.task.taskTitle}).`);
      setTimeout(() => setActionBanner(null), 5000);
      await fetchAll(true);
    } catch (err: any) {
      setConvertModal((prev) =>
        prev ? { ...prev, busy: false, error: err?.message || 'تعذر التحويل لمهمة.' } : null
      );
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
    if (!effectiveCanEdit) return;
    try {
      await deleteTableRow(tableId, id);
      await fetchAll();
    } catch (err: any) {
      setError(err?.message || 'تعذر حذف السجل.');
    }
  };

  const copyBriefText = async (text: string, label: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setActionBanner(`تم نسخ ${label} إلى الحافظة للمشاركة أو الاستشهاد.`);
      setTimeout(() => setActionBanner(null), 4500);
    } catch {
      setActionBanner(`تعذر النسخ التلقائي — يمكنك نسخ البيانات يدوياً.`);
      setTimeout(() => setActionBanner(null), 4500);
    }
  };

  const handleToggleHandoverSeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sealModal || !currentApp || !canLockHandover) return;
    setSealModal((prev) => (prev ? { ...prev, busy: true } : prev));
    try {
      const actorName = stripJobTitleSuffix(currentUser?.displayLabel || 'الإدارة');
      const now = new Date().toISOString();
      const nextMeta: HandoverPhaseMeta =
        sealModal.mode === 'close'
          ? {
              id: `handover-meta-${currentApp.id}`,
              appId: currentApp.id,
              isClosed: true,
              closedBy: actorName,
              closedAt: now,
              closureNote:
                sealModal.note.trim() || 'تم اعتماد استلام التطبيق وإغلاق ملف التسليم كمرجع ثابت.',
              updated_at: now,
            }
          : {
              id: `handover-meta-${currentApp.id}`,
              appId: currentApp.id,
              isClosed: false,
              closedBy: handoverMeta?.closedBy,
              closedAt: handoverMeta?.closedAt,
              closureNote: sealModal.note.trim() || handoverMeta?.closureNote,
              reopenedBy: actorName,
              reopenedAt: now,
              updated_at: now,
            };
      const saved = await saveHandoverMeta(nextMeta);
      setHandoverMeta(saved);
      setSealModal(null);
      setActionBanner(
        saved.isClosed
          ? 'تم اعتماد وإغلاق ملف الاستلام كسجل مرجعي للقراءة فقط.'
          : 'تمت إعادة فتح ملف الاستلام لإتاحة التعديلات الاستثنائية.'
      );
      setTimeout(() => setActionBanner(null), 5000);
    } finally {
      setSealModal((prev) => (prev ? { ...prev, busy: false } : prev));
    }
  };

  const openDeliverableInspector = (d: DeliverableRecord) => {
    const tone: 'ok' | 'warn' | 'bad' | 'neutral' =
      d.status === 'تم الاستلام'
        ? 'ok'
        : d.status === 'يحتاج تعديل'
          ? 'bad'
          : d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ'
            ? 'warn'
            : 'neutral';
    setInspected({
      title: d.item,
      subtitle: `${currentApp?.name || ''} · ${d.stage || 'مرحلة غير محددة'}`,
      statusLabel: `${d.status || 'لم يبدأ'} (${getDeliverablePct(d)}%)`,
      statusTone: tone,
      fields: [
        { label: 'التطبيق', value: currentApp?.name || '—' },
        { label: 'المرحلة', value: d.stage || '—' },
        { label: 'نسبة الإنجاز', value: `${getDeliverablePct(d)}%`, dir: 'ltr' },
        { label: 'المسؤول', value: d.owner || '—' },
        { label: 'القبول', value: d.acceptance || 'لم يُختبر' },
        { label: 'بداية متوقعة', value: d.start_date || '—', dir: 'ltr' },
        { label: 'الموعد المستهدف', value: d.end_date || '—', dir: 'ltr' },
        { label: 'تاريخ الاستلام الفعلي', value: d.received_on || '—', dir: 'ltr' },
        { label: 'ملاحظات', value: d.notes || 'لا توجد ملاحظات', fullWidth: true },
      ],
      onEdit: effectiveCanEdit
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
          onClick={() => fetchAll(false)}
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
    appDeliverables.length > 0
      ? Math.round(
          appDeliverables.reduce((sum, item) => sum + getDeliverablePct(item), 0) /
            appDeliverables.length
        )
      : 0;

  let ringOffset = 0;
  const ringR = 52;
  const ringC = 2 * Math.PI * ringR;

  const receivedCount = appDeliverables.filter((d) => d.status === 'تم الاستلام').length;
  const handoverReportText = [
    `محضر مسار الاستلام — ${currentApp.name}`,
    `الحالة العامة: ${isHandoverClosed ? 'ملف استلام مغلق ومُعتمد كمرجع' : 'مرحلة الاستلام قيد التنفيذ'}`,
    `الإنجاز الإجمالي: ${overallPct}% (${receivedCount} من ${appDeliverables.length} بند مستلم)`,
    ...stageProgress.map((sp) => `• ${sp.stage}: ${sp.done}/${sp.total} مستلم (${sp.pct}%)`),
    handoverMeta?.closureNote ? `ملاحظة الاعتماد: ${handoverMeta.closureNote}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div className="space-y-5">
      {actionBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          {actionBanner}
        </div>
      )}

      {/* Handover Phase Lifecycle Banner (Active Handover vs Sealed Archive Reference) */}
      <section
        className={`card-2027 p-4 flex flex-wrap items-center justify-between gap-3 ${
          isHandoverClosed
            ? 'border-amber-500/40 bg-amber-500/5'
            : 'border-[var(--app-border)]'
        }`}
      >
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-bold">
            {isHandoverClosed ? (
              <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <CheckSquare className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
            )}
            <span className={isHandoverClosed ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--app-text)]'}>
              {isHandoverClosed
                ? `ملف استلام مُغلق ومُعتمد كمرجع (${currentApp.name})`
                : `مرحلة استلام التطبيق والتشليم (${currentApp.name}) — ${overallPct}% مستلم`}
            </span>
          </div>
          <p className="text-xs text-[var(--app-muted)]">
            {isHandoverClosed
              ? `تم إغلاق هذا الملف بواسطة ${handoverMeta?.closedBy || 'الإدارة'}${
                  handoverMeta?.closedAt ? ` بتاريخ ${handoverMeta.closedAt.slice(0, 10)}` : ''
                } للرجوع والاستشهاد المرجعي فقط.${
                  handoverMeta?.closureNote ? ` — ${handoverMeta.closureNote}` : ''
                }`
              : 'مخصص لمتابعة بنود الاستلام الخمس من الجهة المنفذة فقط؛ وتُدار المكونات والمتطلبات الدائمة وفريق التطبيق من شاشة «إدارة تطبيق 4B والتشغيل».'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onNavigateTo4BManagement && (
            <button
              type="button"
              onClick={onNavigateTo4BManagement}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] rounded-lg whitespace-nowrap cursor-pointer"
            >
              <span>إدارة 4B والفريق</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--app-accent)]" />
            </button>
          )}
          <button
            type="button"
            onClick={() => copyBriefText(handoverReportText, 'محضر مسار الاستلام')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-[var(--app-accent)]" />
            <span>نسخ المحضر المرجعي</span>
          </button>
          {canLockHandover && (
            <button
              type="button"
              onClick={() =>
                setSealModal({
                  mode: isHandoverClosed ? 'reopen' : 'close',
                  note: handoverMeta?.closureNote || '',
                  busy: false,
                })
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
                isHandoverClosed
                  ? 'border border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                  : 'bg-[var(--app-accent)] text-white'
              }`}
            >
              {isHandoverClosed ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{isHandoverClosed ? 'إعادة فتح للاستثناء' : 'اعتماد وإغلاق ملف الاستلام'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Apps Selector (only shown if multiple apps exist or user can add) */}
      {(apps.length > 1 || effectiveCanAdd) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="ui-tab-bar overflow-x-auto">
            {apps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => setSelectedAppId(app.id)}
                className={`ui-tab-btn ${app.id === currentApp.id ? 'ui-tab-btn-active' : ''}`}
              >
                {app.name}
              </button>
            ))}
          </div>

          {effectiveCanAdd && (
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
      )}

      {/* 2 Non-Overlapping Handover Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar overflow-x-auto">
          {[
            { id: 'deliverables' as const, label: `بنود مسار الاستلام (${appDeliverables.length})` },
            { id: 'metrics' as const, label: `تقرير المراحل الخمس والنسب (${overallPct}%)` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`ui-tab-btn ${activeTab === tab.id ? 'ui-tab-btn-active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-[var(--app-muted)] font-medium">
          {receivedCount}/{appDeliverables.length} بند مستلم ·{' '}
          <strong className="font-mono tabular-nums text-[var(--app-accent)]">{overallPct}%</strong>
        </span>
      </div>

      {/* App Overview Header + 5-Stage Breakdown */}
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
            {effectiveCanEdit && (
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
              <span className="font-mono tabular-nums text-[var(--app-accent)]">
                {overallPct}% مستلم
                {statusBreakdown.counts[1].count > 0
                  ? ` · ${statusBreakdown.counts[1].count} جاري التنفيذ`
                  : ''}
              </span>
            </div>
            {stageProgress.map((sp) => {
              const doneW = sp.total > 0 ? (sp.done / sp.total) * 100 : 0;
              const progW = sp.total > 0 ? (sp.inProg / sp.total) * 100 : 0;
              const revW = sp.total > 0 ? (sp.revision / sp.total) * 100 : 0;
              return (
                <div key={sp.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{sp.stage}</span>
                    <span className="font-mono tabular-nums text-[var(--app-muted)]">
                      {sp.done}/{sp.total} مستلم ({sp.pct}%)
                      {sp.inProg > 0 ? ` · ${sp.inProg} جاري` : ''}
                    </span>
                  </div>
                  <div className="h-2.5 bg-[var(--app-surface-2)] rounded-full overflow-hidden flex">
                    {doneW > 0 && (
                      <div
                        className="h-full bg-emerald-600 transition-all"
                        style={{ width: `${doneW}%` }}
                      />
                    )}
                    {progW > 0 && (
                      <div
                        className="h-full bg-amber-500 transition-all"
                        style={{ width: `${progW}%` }}
                      />
                    )}
                    {revW > 0 && (
                      <div
                        className="h-full bg-red-500 transition-all"
                        style={{ width: `${revW}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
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
        <section className="card-2027 overflow-visible">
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
            <div className="ui-tab-bar">
              <button
                type="button"
                onClick={() => setViewLayout('cards')}
                className={`ui-tab-btn ${viewLayout === 'cards' ? 'ui-tab-btn-active' : ''}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>عرض بطاقات</span>
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('table')}
                className={`ui-tab-btn ${viewLayout === 'table' ? 'ui-tab-btn-active' : ''}`}
              >
                <List className="w-3.5 h-3.5" />
                <span>جدول منسق</span>
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('timeline')}
                className={`ui-tab-btn ui-tab-btn-timeline ${viewLayout === 'timeline' ? 'ui-tab-btn-active' : ''}`}
              >
                <GitCommitHorizontal className="w-3.5 h-3.5" />
                <span>تايم لاين بياني</span>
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

            {effectiveCanAdd && (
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

        {viewLayout === 'timeline' ? (
          <FourBTimelineInfographic
            appName={currentApp.name}
            deliverables={appDeliverables}
            filteredDeliverables={filteredDeliverables}
            stageFilter={stageFilter}
            onStageFilterChange={setStageFilter}
            onInspectDeliverable={openDeliverableInspector}
            onEditDeliverable={
              effectiveCanEdit
                ? (d) => setModalState({ open: true, tableId: 'deliverables', record: d })
                : undefined
            }
            onQuickStatusChange={handleQuickStatusChange}
            canEdit={effectiveCanEdit}
          />
        ) : viewLayout === 'cards' ? (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDeliverables.length === 0 ? (
              <p className="col-span-full py-8 text-center text-sm text-[var(--app-muted)]">
                لا توجد بنود مطابقة في مسار الاستلام.
              </p>
            ) : (
              filteredDeliverables.map((d, idx) => {
                const itemPct = getDeliverablePct(d);
                const headerClass = getDeliverableHeaderClass(d.stage, d.status, idx);
                const serial = String(idx + 1).padStart(2, '0');
                return (
                <div
                  key={d.id}
                  onClick={() => openDeliverableInspector(d)}
                  className="royal-task-card flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div
                      className={`rounded-t-[15px] px-4 py-2.5 flex items-center justify-between gap-2 ${headerClass}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded-full font-mono text-[11px] font-extrabold tabular-nums royal-dept-num-badge shrink-0">
                          {serial}
                        </span>
                        <span className="text-xs font-bold truncate">
                          {d.stage || 'بند تسليم'}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-amber-200 tabular-nums shrink-0" dir="ltr">
                        {d.end_date || '—'}
                      </span>
                    </div>

                    <div className="p-4 pb-2 space-y-1.5">
                      <h4 className="text-sm font-bold leading-snug text-[var(--app-text)]">
                        {d.item}
                      </h4>
                      <p className="text-xs text-[var(--app-muted)]">
                        المسؤول: {d.owner || '—'} · القبول: {d.acceptance || 'لم يُختبر'}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 space-y-3">
                    <div
                      className="space-y-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--app-muted)]">نسبة الإنجاز</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--app-accent)]">
                          {itemPct}%
                        </span>
                      </div>
                      {effectiveCanEdit ? (
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          aria-label={`نسبة إنجاز ${d.item}`}
                          value={itemPct}
                          onChange={(e) => handleQuickProgressChange(d.id, Number(e.target.value))}
                          className="w-full h-1.5 accent-[var(--app-accent)] cursor-pointer"
                        />
                      ) : (
                        <div className="h-1.5 bg-[var(--app-surface-2)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[var(--app-accent)] transition-all"
                            style={{ width: `${itemPct}%` }}
                          />
                        </div>
                      )}
                    </div>

                    <div
                      className="pt-2.5 border-t border-[var(--app-border)] flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label={`حالة ${d.item}`}
                        disabled={!effectiveCanEdit}
                        value={d.status || 'لم يبدأ'}
                        onChange={(e) => handleQuickStatusChange(d.id, e.target.value)}
                        className={`px-2.5 py-1.5 text-xs font-bold border border-[var(--app-border)] rounded-xl bg-[var(--app-surface)] cursor-pointer disabled:cursor-default ${
                          d.status === 'تم الاستلام'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : d.status === 'يحتاج تعديل'
                              ? 'text-red-600 dark:text-red-400'
                              : d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ'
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
                      <div className="inline-flex items-center gap-1.5">
                        <IconActionButton
                          icon={Copy}
                          label="نسخ بيانات البند"
                          tone="neutral"
                          size="sm"
                          onClick={() =>
                            copyBriefText(
                              `بند استلام (${d.stage || 'عام'}): ${d.item}\nالمسؤول: ${d.owner || '—'} · الحالة: ${d.status || 'لم يبدأ'} (${itemPct}%)`,
                              `بند "${d.item}"`
                            )
                          }
                        />
                        {effectiveCanConvert && (
                          <IconActionButton
                            icon={ArrowLeftRight}
                            label="تحويل إلى مهمة"
                            tone="blue"
                            size="sm"
                            onClick={() => openConvertToTaskModal(d)}
                          />
                        )}
                        {effectiveCanEdit && (
                          <>
                            <IconActionButton
                              icon={Pencil}
                              label="تعديل البند"
                              tone="amber"
                              size="sm"
                              onClick={() => setModalState({ open: true, tableId: 'deliverables', record: d })}
                            />
                            <IconActionButton
                              icon={Trash2}
                              label="حذف البند"
                              tone="red"
                              size="sm"
                              onClick={() => handleDeleteRecord('deliverables', d.id)}
                            />
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="table-responsive-container">
            <table className="w-full ui-table-compact border-collapse">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                  <th className="text-right font-bold">المرحلة</th>
                  <th className="text-right font-bold">بند التسليم</th>
                  <th className="text-right font-bold">المسؤول</th>
                  <th className="text-right font-bold">الإنجاز</th>
                  <th className="text-right font-bold">الموعد المستهدف</th>
                  <th className="text-right font-bold">الحالة</th>
                  <th className="text-right font-bold">القبول</th>
                  <th className="text-right font-bold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {filteredDeliverables.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-sm text-[var(--app-muted)]">
                      لا توجد بنود مطابقة في مسار الاستلام.
                    </td>
                  </tr>
                ) : (
                  filteredDeliverables.map((d) => {
                    const rowPct = getDeliverablePct(d);
                    return (
                    <tr
                      key={d.id}
                      onClick={() => openDeliverableInspector(d)}
                      className="hover:bg-[var(--app-surface-2)]/60 cursor-pointer"
                    >
                      <td className="text-[var(--app-muted)] max-w-[140px] truncate" title={d.stage || '—'}>
                        {d.stage || '—'}
                      </td>
                      <td className="font-bold max-w-[260px] truncate" title={d.item}>{d.item}</td>
                      <td className="max-w-[150px] truncate" title={d.owner || '—'}>{d.owner || '—'}</td>
                      <td className="font-mono tabular-nums font-bold text-xs text-[var(--app-accent)]" dir="ltr">
                        {rowPct}%
                      </td>
                      <td className="font-mono tabular-nums text-[var(--app-muted)]" dir="ltr">
                        {d.end_date || '—'}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <select
                          aria-label={`حالة ${d.item}`}
                          disabled={!effectiveCanEdit}
                          value={d.status || 'لم يبدأ'}
                          onChange={(e) => handleQuickStatusChange(d.id, e.target.value)}
                          className={`px-2 py-1 text-xs font-bold border border-[var(--app-border)] rounded-md bg-[var(--app-surface)] cursor-pointer disabled:cursor-default ${
                            d.status === 'تم الاستلام'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : d.status === 'يحتاج تعديل'
                                ? 'text-red-600 dark:text-red-400'
                                : d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ'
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
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              copyBriefText(
                                `بند استلام (${d.stage || 'عام'}): ${d.item} — المسؤول: ${d.owner || '—'} · الحالة: ${d.status || 'لم يبدأ'} (${rowPct}%)`,
                                `بند "${d.item}"`
                              )
                            }
                            className="p-1.5 text-[var(--app-muted)] hover:text-[var(--app-accent)] rounded cursor-pointer"
                            title="نسخ بيانات البند"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {effectiveCanConvert && (
                            <button
                              type="button"
                              onClick={() => openConvertToTaskModal(d)}
                              className="p-1.5 text-blue-600 hover:bg-blue-500/10 rounded cursor-pointer"
                              title="تحويل إلى مهمة"
                              aria-label="تحويل إلى مهمة"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {effectiveCanEdit && (
                            <>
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
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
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

      {convertModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !convertModal.busy && setConvertModal(null)}
        >
          <form
            onSubmit={handleConfirmConvertToTask}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-lg p-5 space-y-4 text-xs bg-[var(--app-surface)]"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--app-border)]">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ArrowLeftRight className="w-4 h-4 text-[var(--app-accent)]" />
                <span>تحويل بند مسار الاستلام إلى مهمة</span>
              </div>
              <button
                type="button"
                disabled={convertModal.busy}
                onClick={() => setConvertModal(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {convertModal.error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 font-semibold">
                {convertModal.error}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">عنوان المهمة</label>
                <input
                  type="text"
                  required
                  value={convertModal.taskTitle}
                  onChange={(e) =>
                    setConvertModal((prev) => (prev ? { ...prev, taskTitle: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">التصنيف</label>
                  <input
                    type="text"
                    value={convertModal.category}
                    onChange={(e) =>
                      setConvertModal((prev) => (prev ? { ...prev, category: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">الأولوية</label>
                  <select
                    value={convertModal.priority}
                    onChange={(e) =>
                      setConvertModal((prev) =>
                        prev ? { ...prev, priority: e.target.value as 'حرجة' | 'عالية' | 'متوسطة' } : null
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                  >
                    <option value="حرجة">حرجة</option>
                    <option value="عالية">عالية</option>
                    <option value="متوسطة">متوسطة</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  المسؤولون عن المهمة ({convertModal.assigneeUserIds.length})
                </label>
                <div className="max-h-36 overflow-y-auto border border-[var(--app-border)] rounded-lg p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {assignableUsers.map((u) => {
                    const checked = convertModal.assigneeUserIds.includes(u.id);
                    return (
                      <label key={u.id} className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setConvertModal((prev) => {
                              if (!prev) return null;
                              const nextIds = checked
                                ? prev.assigneeUserIds.filter((id) => id !== u.id)
                                : [...prev.assigneeUserIds, u.id];
                              return { ...prev, assigneeUserIds: nextIds };
                            })
                          }
                        />
                        <span className="truncate">{stripJobTitleSuffix(u.displayLabel)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">تاريخ الاستحقاق</label>
                <input
                  type="date"
                  dir="ltr"
                  value={convertModal.dueDate}
                  onChange={(e) =>
                    setConvertModal((prev) => (prev ? { ...prev, dueDate: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={convertModal.removeDeliverable}
                  onChange={(e) =>
                    setConvertModal((prev) =>
                      prev ? { ...prev, removeDeliverable: e.target.checked } : null
                    )
                  }
                />
                <span>إزالة البند من مسار الاستلام بعد تحويله إلى مهمة</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--app-border)]">
              <button
                type="button"
                disabled={convertModal.busy}
                onClick={() => setConvertModal(null)}
                className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={convertModal.busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{convertModal.busy ? 'جاري التحويل...' : 'تأكيد التحويل لمهمة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {sealModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !sealModal.busy && setSealModal(null)}
        >
          <form
            onSubmit={handleToggleHandoverSeal}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 text-xs bg-[var(--app-surface)]"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--app-border)]">
              <div className="flex items-center gap-2 font-bold text-sm">
                {sealModal.mode === 'close' ? (
                  <Lock className="w-4 h-4 text-[var(--app-accent)]" />
                ) : (
                  <Unlock className="w-4 h-4 text-amber-600" />
                )}
                <span>
                  {sealModal.mode === 'close'
                    ? 'اعتماد وإغلاق ملف الاستلام كمرجع'
                    : 'إعادة فتح ملف الاستلام'}
                </span>
              </div>
              <button
                type="button"
                disabled={sealModal.busy}
                onClick={() => setSealModal(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[var(--app-muted)] leading-relaxed">
              {sealModal.mode === 'close'
                ? 'عند الإغلاق سيتحول مسار الاستلام إلى سجل مرجعي مغلق للقراءة والاستشهاد فقط، وتستمر إدارة التطبيق والتشغيل اليومي عبر شاشة «إدارة تطبيق 4B والتشغيل».'
                : 'سيتم فتح التعديل على بنود مسار الاستلام مؤقتاً لإضافة أو تعديل أي بند استثنائي.'}
            </p>

            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">
                مذكرة الاعتماد / المرجع
              </label>
              <textarea
                rows={3}
                value={sealModal.note}
                onChange={(e) =>
                  setSealModal((prev) => (prev ? { ...prev, note: e.target.value } : prev))
                }
                placeholder="مثال: تم استلام كافة مراحل التطبيق من الجهة المنفذة واعتماد النسخة التشغيلية."
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--app-border)]">
              <button
                type="button"
                disabled={sealModal.busy}
                onClick={() => setSealModal(null)}
                className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={sealModal.busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {sealModal.mode === 'close' ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
                <span>
                  {sealModal.busy
                    ? 'جاري الحفظ...'
                    : sealModal.mode === 'close'
                      ? 'تأكيد إغلاق الملف'
                      : 'تأكيد إعادة الفتح'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

