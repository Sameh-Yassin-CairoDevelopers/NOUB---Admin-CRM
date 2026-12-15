import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Edit3,
  FilePlus2,
  FolderOutput,
  GitBranch,
  Headphones,
  LayoutGrid,
  List,
  Search,
  Send,
  Trash2,
  Truck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  getAppUsers,
  loadAppUsersFromSupabase,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import {
  deleteOperationsCase,
  getOperationsCasesLocal,
  loadOperationsCases,
  moveGenericItemToFuture,
  saveOperationsCase,
  saveTaskAssignmentsBatch,
} from '../lib/dataService';
import {
  SEMANTIC_COLOR_LEGEND,
  getSemanticToneForStatus,
} from '../lib/semanticColors';
import type {
  AppUserAccount,
  FutureProjectGroup,
  OperationsCaseItem,
  TaskAssignmentRecord,
} from '../types/crm';
import { IconActionButton } from './IconActionButton';
import {
  UniversalTimelineInfographic,
  type TimelineInfographicNode,
} from './UniversalTimelineInfographic';

interface OperationsWorkspaceViewProps {
  mode: 'operations' | 'customer_service';
  currentUser: AppUserAccount;
  canAdd: boolean;
  canEdit: boolean;
}

type CaseStatusExtended = OperationsCaseItem['status'] | 'ملغي';

const STATUSES: CaseStatusExtended[] = [
  'جديد',
  'قيد المتابعة',
  'مصعّد',
  'تم الحل',
  'مغلق',
  'ملغي',
];

const PRIORITIES: OperationsCaseItem['priority'][] = ['حرجة', 'عالية', 'متوسطة', 'منخفضة'];

const FUTURE_GROUPS: Array<{ value: FutureProjectGroup; label: string }> = [
  { value: 'daro', label: 'منصة دارو (DARO)' },
  { value: 'wikala', label: 'منصة وكالة (WIKALA)' },
  { value: 'kuwait_subsidiary', label: 'الشركة المصرية الكويتية' },
  { value: 'future_ideas', label: 'أفكار ومشاريع مستقبلية عامة' },
];

function normalizeOperationsCase(raw: any, idx = 0): OperationsCaseItem {
  const createdAt = String(raw?.createdAt || raw?.created_at || new Date().toISOString());
  const rawStatus = String(raw?.status || 'جديد');
  const status = (STATUSES as string[]).includes(rawStatus)
    ? (rawStatus as OperationsCaseItem['status'])
    : 'جديد';
  return {
    id: String(raw?.id || `ops-${idx + 1}`),
    caseCode: String(raw?.caseCode || raw?.case_code || `OPS-${101 + idx}`),
    domain: raw?.domain === 'customer_service' ? 'customer_service' : 'operations',
    category: String(raw?.category || 'متابعة تشغيلية'),
    title: String(raw?.title || ''),
    description: String(raw?.description || ''),
    priority: PRIORITIES.includes(raw?.priority) ? raw.priority : 'عالية',
    status,
    assigneeName: String(raw?.assigneeName || raw?.assignee_name || 'إدارة العمليات'),
    reporterOrClient: String(raw?.reporterOrClient || raw?.reporter_or_client || 'غرفة العمليات'),
    slaTargetHours: Number(raw?.slaTargetHours ?? raw?.sla_target_hours ?? 24),
    createdAt,
    updatedAt: String(raw?.updatedAt || createdAt),
  };
}

export const OperationsWorkspaceView: React.FC<OperationsWorkspaceViewProps> = ({
  mode,
  currentUser,
  canAdd,
  canEdit,
}) => {
  const [cases, setCases] = useState<OperationsCaseItem[]>(() =>
    getOperationsCasesLocal().map((c, idx) => normalizeOperationsCase(c, idx))
  );
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [statusFilter, setStatusFilter] = useState<'الكل' | CaseStatusExtended>('الكل');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table' | 'timeline'>('cards');
  const [showForm, setShowForm] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // Create form
  const [category, setCategory] = useState(
    mode === 'operations' ? 'تشغيل الأسطول والكباتن' : 'شكاوى الركاب والكباتن'
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<OperationsCaseItem['priority']>('عالية');
  const [slaHours, setSlaHours] = useState('24');
  const [reporter, setReporter] = useState('');
  const [assigneeName, setAssigneeName] = useState(() =>
    stripJobTitleSuffix(currentUser.displayLabel)
  );

  // Edit modal
  const [editingCase, setEditingCase] = useState<OperationsCaseItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete / Move to Future / Convert-to-task modals
  const [deleteTarget, setDeleteTarget] = useState<OperationsCaseItem | null>(null);
  const [moveFutureTargets, setMoveFutureTargets] = useState<OperationsCaseItem[] | null>(null);
  const [moveFutureGroup, setMoveFutureGroup] =
    useState<FutureProjectGroup>('future_ideas');
  const [movingBusy, setMovingBusy] = useState(false);

  // Convert single case -> task modal
  const [taskModalItem, setTaskModalItem] = useState<OperationsCaseItem | null>(null);
  const [taskAssigneeId, setTaskAssigneeId] = useState(currentUser.id);
  const [taskDueDate, setTaskDueDate] = useState('');

  // Bulk select & actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<'' | CaseStatusExtended>('');
  const [bulkOwner, setBulkOwner] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadOperationsCases(), loadAppUsersFromSupabase()]).then(([loaded, loadedUsers]) => {
      if (!mounted) return;
      setCases(loaded.map((c, idx) => normalizeOperationsCase(c, idx)));
      setUsers(loadedUsers);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setSelectedIds([]);
  }, [mode]);

  const notify = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner((curr) => (curr === msg ? null : curr)), 3500);
  };

  const domainCases = useMemo(() => cases.filter((c) => c.domain === mode), [cases, mode]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return domainCases.filter((c) => {
      if (statusFilter !== 'الكل' && (c.status as string) !== statusFilter) return false;
      if (q) {
        const hay = `${c.caseCode} ${c.title} ${c.category} ${c.assigneeName} ${c.reporterOrClient} ${c.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [domainCases, statusFilter, search]);

  const activeUsers = useMemo(
    () => users.filter((u) => u.active && u.accountType !== 'external_partner'),
    [users]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const seq = domainCases.length + 101;
    const prefix = mode === 'operations' ? 'OPS' : 'CS';
    const newCase: OperationsCaseItem = {
      id: `${mode}-${Date.now()}`,
      caseCode: `${prefix}-${seq}`,
      domain: mode,
      category,
      title: title.trim(),
      description: description.trim(),
      priority,
      status: 'جديد',
      assigneeName: assigneeName.trim() || stripJobTitleSuffix(currentUser.displayLabel),
      reporterOrClient:
        reporter.trim() || (mode === 'operations' ? 'غرفة العمليات' : 'مركز خدمة العملاء'),
      slaTargetHours: Math.max(1, Number(slaHours) || 24),
      createdAt: now,
      updatedAt: now,
    };
    const next = await saveOperationsCase(newCase);
    setCases(next.map((c, idx) => normalizeOperationsCase(c, idx)));
    setTitle('');
    setDescription('');
    setReporter('');
    setShowForm(false);
    notify(`تم تسجيل البند ${newCase.caseCode} وحفظه.`);
  };

  const handleStatusUpdate = async (item: OperationsCaseItem, status: CaseStatusExtended) => {
    if (!canEdit) return;
    const next = await saveOperationsCase({
      ...item,
      status: status as OperationsCaseItem['status'],
      updatedAt: new Date().toISOString(),
    });
    setCases(next.map((c, idx) => normalizeOperationsCase(c, idx)));
    notify(`تم تحديث حالة ${item.caseCode} إلى «${status}».`);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCase || !editingCase.title.trim()) return;
    setSavingEdit(true);
    const next = await saveOperationsCase({
      ...editingCase,
      title: editingCase.title.trim(),
      slaTargetHours: Math.max(1, Number(editingCase.slaTargetHours) || 24),
      updatedAt: new Date().toISOString(),
    });
    setCases(next.map((c, idx) => normalizeOperationsCase(c, idx)));
    setSavingEdit(false);
    setEditingCase(null);
    notify('تم حفظ تعديلات البند التشغيلي بنجاح.');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const next = await deleteOperationsCase(deleteTarget.id);
    setCases(next.map((c, idx) => normalizeOperationsCase(c, idx)));
    setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
    notify(`تم حذف البند ${deleteTarget.caseCode} نهائياً.`);
    setDeleteTarget(null);
  };

  const handleMoveToFutureConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveFutureTargets || moveFutureTargets.length === 0) return;
    setMovingBusy(true);
    for (const item of moveFutureTargets) {
      await moveGenericItemToFuture({
        sourceTable: 'operations_cases',
        sourceSection: 'operations_case',
        sourceId: item.id,
        title: `${item.caseCode} — ${item.title}`,
        details: `${item.category} · ${item.description || ''}`,
        owner: stripJobTitleSuffix(item.assigneeName),
        status: item.status,
        projectGroup: moveFutureGroup,
        originalPayload: item,
      });
    }
    const refreshed = await loadOperationsCases();
    setCases(refreshed.map((c, idx) => normalizeOperationsCase(c, idx)));
    const movedIdSet = new Set(moveFutureTargets.map((i) => i.id));
    setSelectedIds((prev) => prev.filter((id) => !movedIdSet.has(id)));
    setMovingBusy(false);
    setMoveFutureTargets(null);
    notify(`تم عزل ونقل ${movedIdSet.size} بند إلى «${moveFutureGroup}».`);
  };

  const handleConvertToTaskConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModalItem) return;
    const assignee = activeUsers.find((u) => u.id === taskAssigneeId) || currentUser;
    const taskRecord: TaskAssignmentRecord = {
      id: `task-ops-${Date.now()}`,
      taskTitle: `${taskModalItem.caseCode}: ${taskModalItem.title}`,
      category: mode === 'operations' ? 'التشغيل والأسطول' : 'خدمة العملاء',
      priority: taskModalItem.priority === 'منخفضة' ? 'متوسطة' : taskModalItem.priority,
      assigneeUserId: assignee.id,
      assigneeName: stripJobTitleSuffix(assignee.displayLabel),
      assignedBy: stripJobTitleSuffix(currentUser.displayLabel),
      status: 'لم يبدأ',
      notificationNote: `${taskModalItem.description || taskModalItem.category} (الجهة: ${taskModalItem.reporterOrClient} · SLA ${taskModalItem.slaTargetHours}h)`,
      dueDate: taskDueDate || undefined,
      createdAt: new Date().toISOString(),
    };
    await saveTaskAssignmentsBatch([taskRecord]);
    setTaskModalItem(null);
    setTaskDueDate('');
    notify(`تم تحويل البند إلى مهمة تنفيذية مسندة إلى ${stripJobTitleSuffix(assignee.displayLabel)}.`);
  };

  const handleTransferDomain = async (item: OperationsCaseItem) => {
    const targetDomain: OperationsCaseItem['domain'] =
      item.domain === 'operations' ? 'customer_service' : 'operations';
    const next = await saveOperationsCase({
      ...item,
      domain: targetDomain,
      updatedAt: new Date().toISOString(),
    });
    setCases(next.map((c, idx) => normalizeOperationsCase(c, idx)));
    notify(
      `تم تحويل ${item.caseCode} إلى ${
        targetDomain === 'operations' ? 'غرفة العمليات' : 'خدمة العملاء'
      }.`
    );
  };

  // Batch handlers
  const selectedCases = useMemo(
    () => domainCases.filter((c) => selectedIds.includes(c.id)),
    [domainCases, selectedIds]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkApply = async () => {
    if (selectedCases.length === 0) return;
    setBulkBusy(true);
    let latest = cases;
    for (const c of selectedCases) {
      latest = await saveOperationsCase({
        ...c,
        status: (bulkStatus || c.status) as OperationsCaseItem['status'],
        assigneeName: bulkOwner || c.assigneeName,
        updatedAt: new Date().toISOString(),
      });
    }
    setCases(latest.map((c, idx) => normalizeOperationsCase(c, idx)));
    setBulkStatus('');
    setBulkOwner('');
    setSelectedIds([]);
    setBulkBusy(false);
    notify(`تم تحديث ${selectedCases.length} بند دفعة واحدة.`);
  };

  const handleBulkTransferDomain = async () => {
    if (selectedCases.length === 0) return;
    setBulkBusy(true);
    const targetDomain: OperationsCaseItem['domain'] =
      mode === 'operations' ? 'customer_service' : 'operations';
    let latest = cases;
    for (const c of selectedCases) {
      latest = await saveOperationsCase({
        ...c,
        domain: targetDomain,
        updatedAt: new Date().toISOString(),
      });
    }
    setCases(latest.map((c, idx) => normalizeOperationsCase(c, idx)));
    setSelectedIds([]);
    setBulkBusy(false);
    notify(
      `تم نقل ${selectedCases.length} بند إلى ${
        targetDomain === 'operations' ? 'التشغيل' : 'خدمة العملاء'
      }.`
    );
  };

  const handleBulkDelete = async () => {
    if (selectedCases.length === 0) return;
    setBulkBusy(true);
    let latest = cases;
    for (const c of selectedCases) {
      latest = await deleteOperationsCase(c.id);
    }
    setCases(latest.map((c, idx) => normalizeOperationsCase(c, idx)));
    const count = selectedCases.length;
    setSelectedIds([]);
    setBulkBusy(false);
    notify(`تم حذف ${count} بند نهائياً.`);
  };

  const isOps = mode === 'operations';

  const timelineItems: TimelineInfographicNode[] = useMemo(
    () =>
      filtered.map((item, idx) => {
        const toneMeta = getSemanticToneForStatus({
          status: item.status,
          priority: item.priority,
        });
        return {
          id: item.id,
          orderNumber: idx + 1,
          title: `${item.caseCode} — ${item.title}`,
          subtitle: `${item.category} · أولوية: ${item.priority} · SLA ${item.slaTargetHours}h`,
          description: item.description,
          phaseLabel: item.reporterOrClient,
          ownerLabel: stripJobTitleSuffix(item.assigneeName),
          dateLabel: item.createdAt.slice(0, 10),
          statusLabel: item.status,
          tone: toneMeta.tone,
          canEdit,
          canDelete: canEdit,
          canMove: canEdit,
          canConvertToTask: canEdit || canAdd,
          onEdit: () => setEditingCase(item),
          onDelete: () => setDeleteTarget(item),
          onMove: () => setMoveFutureTargets([item]),
          onConvertToTask: () => setTaskModalItem(item),
          extraFooter: canEdit ? (
            <div className="flex items-center gap-1 flex-wrap">
              <select
                value={item.status}
                onChange={(e) =>
                  handleStatusUpdate(item, e.target.value as CaseStatusExtended)
                }
                className="px-2 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px] font-semibold cursor-pointer"
              >
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <IconActionButton
                icon={ArrowLeftRight}
                label={isOps ? 'نقل إلى خدمة العملاء' : 'نقل إلى التشغيل'}
                tone="emerald"
                onClick={() => handleTransferDomain(item)}
              />
            </div>
          ) : undefined,
        };
      }),
    [filtered, canEdit, canAdd, isOps]
  );

  return (
    <div className="space-y-5">
      {banner && (
        <div className="p-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                {isOps ? 'بلاغات ومهام التشغيل' : 'تذاكر خدمة العملاء'}
              </p>
              {isOps ? (
                <Truck className="w-5 h-5 royal-kpi-icon shrink-0" />
              ) : (
                <Headphones className="w-5 h-5 royal-kpi-icon shrink-0" />
              )}
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {domainCases.length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                حالات مصعّدة / حرجة
              </p>
              <AlertTriangle className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {domainCases.filter((c) => c.status === 'مصعّد' || c.priority === 'حرجة').length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                قيد المتابعة النشطة
              </p>
              <Clock className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {domainCases.filter((c) => c.status === 'جديد' || c.status === 'قيد المتابعة').length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                تم الحل والإغلاق
              </p>
              <CheckCircle2 className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {domainCases.filter((c) => c.status === 'تم الحل' || c.status === 'مغلق').length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {/* Filter, View Switcher & Actions */}
      <div className="card-2027 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="ui-tab-bar flex-wrap">
            <button
              type="button"
              onClick={() => setStatusFilter('الكل')}
              className={`ui-tab-btn ${statusFilter === 'الكل' ? 'ui-tab-btn-active' : ''}`}
            >
              الكل ({domainCases.length})
            </button>
            {STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`ui-tab-btn ${statusFilter === st ? 'ui-tab-btn-active' : ''}`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="ui-tab-bar">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`ui-tab-btn ${viewMode === 'cards' ? 'ui-tab-btn-active' : ''}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>بطاقات</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`ui-tab-btn ${viewMode === 'table' ? 'ui-tab-btn-active' : ''}`}
              >
                <List className="w-3.5 h-3.5" />
                <span>جدول</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`ui-tab-btn ui-tab-btn-timeline ${viewMode === 'timeline' ? 'ui-tab-btn-active' : ''}`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>تايم لاين</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالكود أو الموضوع..."
                className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-44"
              />
            </div>
            {canAdd && (
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>{isOps ? 'تسجيل حالة تشغيلية' : 'فتح تذكرة عميل / كابتن'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Semantic Legend Strip */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-[var(--app-border)] text-[11px]">
          <span className="font-bold text-[var(--app-muted)]">دلالة الألوان:</span>
          {SEMANTIC_COLOR_LEGEND.map((item) => (
            <span key={item.tone} className="inline-flex items-center gap-1.5 text-[var(--app-text)]">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.strokeHex }}
              />
              <span>{item.shortLabel}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Bulk Action Toolbar */}
      {canEdit && filtered.length > 0 && (
        <div className="card-2027 p-3.5 flex flex-wrap items-center justify-between gap-2.5 bg-[var(--app-surface-2)]/40">
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <button
              type="button"
              onClick={() => {
                const visibleIds = filtered.map((c) => c.id);
                const allSelected = visibleIds.every((id) => selectedIds.includes(id));
                setSelectedIds(allSelected ? [] : visibleIds);
              }}
              className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold cursor-pointer"
            >
              {filtered.every((c) => selectedIds.includes(c.id))
                ? 'إلغاء تحديد الكل'
                : `تحديد الظاهر (${filtered.length})`}
            </button>
            {selectedIds.length > 0 && (
              <span className="font-bold text-[var(--app-accent)]">
                محدد: {selectedIds.length} بند
              </span>
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as '' | CaseStatusExtended)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              >
                <option value="">تغيير الحالة...</option>
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={bulkOwner}
                onChange={(e) => setBulkOwner(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              >
                <option value="">إعادة تعيين المسؤول...</option>
                {activeUsers.map((u) => (
                  <option key={u.id} value={stripJobTitleSuffix(u.displayLabel)}>
                    {stripJobTitleSuffix(u.displayLabel)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={bulkBusy || (!bulkStatus && !bulkOwner)}
                onClick={handleBulkApply}
                className="px-3 py-1.5 rounded-lg bg-[var(--app-accent)] disabled:opacity-45 text-white font-bold cursor-pointer"
              >
                تطبيق التحديث
              </button>

              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkTransferDomain}
                className="px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold cursor-pointer"
              >
                {isOps ? 'نقل المحدد لخدمة العملاء' : 'نقل المحدد للتشغيل'}
              </button>

              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setMoveFutureTargets(selectedCases)}
                className="px-3 py-1.5 rounded-lg border border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300 font-semibold cursor-pointer"
              >
                نقل للمشاريع المستقبلية
              </button>

              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkDelete}
                className="px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold cursor-pointer"
              >
                حذف المحدد ({selectedIds.length})
              </button>
            </div>
          )}
        </div>
      )}

      {/* Create Popup Modal */}
      {showForm && canAdd && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowForm(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                {isOps ? (
                  <Truck className="w-4 h-4 text-[var(--app-accent)]" />
                ) : (
                  <Headphones className="w-4 h-4 text-[var(--app-accent)]" />
                )}
                <span>{isOps ? 'تسجيل متابعة تشغيلية جديدة' : 'فتح تذكرة شكوى أو دعم عملاء'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">الفئة</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">الأولوية</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as OperationsCaseItem['priority'])}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  المسؤول المكلف
                </label>
                <select
                  value={assigneeName}
                  onChange={(e) => setAssigneeName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                >
                  {activeUsers.map((u) => {
                    const nm = stripJobTitleSuffix(u.displayLabel);
                    return (
                      <option key={u.id} value={nm}>
                        {nm}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  الهدف الزمني SLA (ساعة)
                </label>
                <input
                  type="number"
                  min={1}
                  dir="ltr"
                  value={slaHours}
                  onChange={(e) => setSlaHours(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  المُبلّغ / القطاع
                </label>
                <input
                  type="text"
                  value={reporter}
                  onChange={(e) => setReporter(e.target.value)}
                  placeholder="مثال: قطاع التشغيل / راكب..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">العنوان *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                التفاصيل والإجراء المطلوب
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                تسجيل البند
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Timeline Mode */}
      {viewMode === 'timeline' ? (
        <UniversalTimelineInfographic
          title={isOps ? 'تايم لاين غرفة العمليات ومتابعة الأسطول' : 'تايم لاين تذاكر وخدمة العملاء'}
          subtitle="مسار تصاعدي للحالات التشغيلية والتذاكر مع التعديل والتوجيه والنقل والحذف الفوري من العقدة"
          items={timelineItems}
          onAddNew={canAdd ? () => setShowForm(true) : undefined}
          addNewLabel={isOps ? 'تسجيل حالة جديدة' : 'فتح تذكرة جديدة'}
        />
      ) : viewMode === 'table' ? (
        <div className="card-2027 overflow-hidden">
          <div className="table-responsive-container">
            <table className="w-full ui-table-compact border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                  {canEdit && <th className="w-10 text-center">#</th>}
                  <th className="text-right">الكود</th>
                  <th className="text-right">الموضوع</th>
                  <th className="text-right">الفئة</th>
                  <th className="text-right">الأولوية</th>
                  <th className="text-right">المسؤول</th>
                  <th className="text-right">SLA</th>
                  <th className="text-right">الحالة</th>
                  <th className="text-right">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 9 : 8} className="p-8 text-center text-[var(--app-muted)]">
                      لا توجد بنود مطابقة للتصفية الحالية.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => {
                    const tone = getSemanticToneForStatus({
                      status: item.status,
                      priority: item.priority,
                    });
                    const checked = selectedIds.includes(item.id);
                    return (
                      <tr key={item.id} className="hover:bg-[var(--app-surface-2)]/50">
                        {canEdit && (
                          <td className="text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelect(item.id)}
                              className="rounded accent-[var(--app-accent)] cursor-pointer"
                            />
                          </td>
                        )}
                        <td className="font-mono font-bold text-[var(--app-accent)]">{item.caseCode}</td>
                        <td className="font-bold text-[var(--app-text)] max-w-[240px]">
                          <p className="line-clamp-1">{item.title}</p>
                          <span className="text-[10px] font-normal text-[var(--app-muted)]">
                            {item.reporterOrClient}
                          </span>
                        </td>
                        <td>{item.category}</td>
                        <td>{item.priority}</td>
                        <td>{stripJobTitleSuffix(item.assigneeName)}</td>
                        <td className="font-mono tabular-nums">{item.slaTargetHours}h</td>
                        <td>
                          {canEdit ? (
                            <select
                              value={item.status}
                              onChange={(e) =>
                                handleStatusUpdate(item, e.target.value as CaseStatusExtended)
                              }
                              className={`px-2 py-1 rounded-lg border text-[11px] font-bold ${tone.badgeBgClass}`}
                            >
                              {STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${tone.badgeBgClass}`}>
                              {item.status}
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="flex items-center gap-1">
                            {canEdit && (
                              <IconActionButton
                                icon={Edit3}
                                label="تعديل كامل"
                                tone="amber"
                                onClick={() => setEditingCase(item)}
                              />
                            )}
                            {(canEdit || canAdd) && (
                              <IconActionButton
                                icon={Send}
                                label="تحويل كمهمة لموظف"
                                tone="blue"
                                onClick={() => setTaskModalItem(item)}
                              />
                            )}
                            {canEdit && (
                              <>
                                <IconActionButton
                                  icon={ArrowLeftRight}
                                  label={isOps ? 'نقل لخدمة العملاء' : 'نقل للتشغيل'}
                                  tone="emerald"
                                  onClick={() => handleTransferDomain(item)}
                                />
                                <IconActionButton
                                  icon={FolderOutput}
                                  label="نقل للمشاريع المستقبلية"
                                  tone="purple"
                                  onClick={() => setMoveFutureTargets([item])}
                                />
                                <IconActionButton
                                  icon={Trash2}
                                  label="حذف"
                                  tone="red"
                                  onClick={() => setDeleteTarget(item)}
                                />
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
        </div>
      ) : (
        /* Cards View */
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          {filtered.length === 0 ? (
            <div className="col-span-full card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
              لا توجد بنود مطابقة للتصفية الحالية.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const tone = getSemanticToneForStatus({
                status: item.status,
                priority: item.priority,
              });
              const serial = String(idx + 1).padStart(2, '0');
              const isSelected = selectedIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  className={`royal-task-card flex flex-col justify-between ${
                    isSelected ? 'ring-2 ring-[var(--app-accent)]' : ''
                  }`}
                >
                  <div
                    className={`rounded-t-[15px] px-4 py-3 flex items-center justify-between gap-3 ${tone.headerClass}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {canEdit && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(item.id)}
                          aria-label={`تحديد ${item.title}`}
                          className="rounded accent-amber-400 cursor-pointer shrink-0"
                        />
                      )}
                      <span className="px-2 py-0.5 rounded-full font-mono text-xs font-extrabold tabular-nums royal-dept-num-badge shrink-0">
                        {serial}
                      </span>
                      <div className="min-w-0">
                        <span className="block font-mono text-[10px] text-amber-200 font-bold">
                          {item.caseCode}
                        </span>
                        <h4 className="text-sm font-bold leading-snug line-clamp-1">{item.title}</h4>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-bold shrink-0">
                      {item.status === 'مصعّد' && <AlertTriangle className="w-4 h-4 text-rose-200" />}
                      <span className="text-[11px] font-bold text-amber-100">{item.status}</span>
                    </div>
                  </div>

                  <div className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--app-muted)]">
                      <span className="font-semibold text-[var(--app-text)]">{item.category}</span>
                      <span>·</span>
                      <span
                        className={
                          item.priority === 'حرجة' ? 'text-red-600 dark:text-red-400 font-bold' : ''
                        }
                      >
                        أولوية: {item.priority}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="w-3 h-3" />
                        SLA {item.slaTargetHours}h
                      </span>
                    </div>

                    {item.description && (
                      <p className="text-xs text-[var(--app-muted)] leading-relaxed">{item.description}</p>
                    )}

                    <p className="text-[11px] text-[var(--app-muted)] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[var(--app-accent)] shrink-0" />
                      <span>
                        المسؤول:{' '}
                        <strong className="text-[var(--app-text)]">
                          {stripJobTitleSuffix(item.assigneeName)}
                        </strong>{' '}
                        · الجهة: {item.reporterOrClient}
                      </span>
                    </p>

                    {(canEdit || canAdd) && (
                      <div className="pt-3 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2">
                        {canEdit && (
                          <div className="flex flex-wrap items-center gap-1">
                            {STATUSES.map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => handleStatusUpdate(item, st)}
                                className={`px-2 py-1 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                                  (item.status as string) === st
                                    ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white'
                                    : 'border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)]'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-1">
                          {canEdit && (
                            <IconActionButton
                              icon={Edit3}
                              label="تعديل وتعيين المسؤول"
                              tone="amber"
                              onClick={() => setEditingCase(item)}
                            />
                          )}
                          {(canEdit || canAdd) && (
                            <IconActionButton
                              icon={Send}
                              label="تحويل وتوجيه كمهمة لموظف"
                              tone="blue"
                              onClick={() => setTaskModalItem(item)}
                            />
                          )}
                          {canEdit && (
                            <>
                              <IconActionButton
                                icon={ArrowLeftRight}
                                label={isOps ? 'نقل لخدمة العملاء' : 'نقل للتشغيل'}
                                tone="emerald"
                                onClick={() => handleTransferDomain(item)}
                              />
                              <IconActionButton
                                icon={FolderOutput}
                                label="نقل للمشاريع المستقبلية"
                                tone="purple"
                                onClick={() => setMoveFutureTargets([item])}
                              />
                              {(item.status as string) !== 'ملغي' && (
                                <IconActionButton
                                  icon={XCircle}
                                  label="إلغاء البند"
                                  tone="neutral"
                                  onClick={() => handleStatusUpdate(item, 'ملغي')}
                                />
                              )}
                              <IconActionButton
                                icon={Trash2}
                                label="حذف البند"
                                tone="red"
                                onClick={() => setDeleteTarget(item)}
                              />
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Edit Case Modal */}
      {editingCase && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !savingEdit && setEditingCase(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-xl p-5 space-y-4 bg-[var(--app-surface)] text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold">تعديل وتوجيه البند ({editingCase.caseCode})</h3>
              <button
                type="button"
                onClick={() => setEditingCase(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">العنوان *</label>
                <input
                  type="text"
                  required
                  value={editingCase.title}
                  onChange={(e) => setEditingCase({ ...editingCase, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">الفئة</label>
                <input
                  type="text"
                  value={editingCase.category}
                  onChange={(e) => setEditingCase({ ...editingCase, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">النطاق</label>
                <select
                  value={editingCase.domain}
                  onChange={(e) =>
                    setEditingCase({
                      ...editingCase,
                      domain: e.target.value as OperationsCaseItem['domain'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  <option value="operations">التشغيل والأسطول</option>
                  <option value="customer_service">خدمة العملاء</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">الأولوية</label>
                <select
                  value={editingCase.priority}
                  onChange={(e) =>
                    setEditingCase({
                      ...editingCase,
                      priority: e.target.value as OperationsCaseItem['priority'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">الحالة</label>
                <select
                  value={editingCase.status}
                  onChange={(e) =>
                    setEditingCase({
                      ...editingCase,
                      status: e.target.value as OperationsCaseItem['status'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">المسؤول المكلف</label>
                <select
                  value={stripJobTitleSuffix(editingCase.assigneeName)}
                  onChange={(e) => setEditingCase({ ...editingCase, assigneeName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  <option value={stripJobTitleSuffix(editingCase.assigneeName)}>
                    {stripJobTitleSuffix(editingCase.assigneeName)}
                  </option>
                  {activeUsers.map((u) => {
                    const nm = stripJobTitleSuffix(u.displayLabel);
                    return (
                      <option key={u.id} value={nm}>
                        {nm}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  الجهة / المبلغ & SLA (ساعة)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editingCase.reporterOrClient}
                    onChange={(e) =>
                      setEditingCase({ ...editingCase, reporterOrClient: e.target.value })
                    }
                    className="flex-1 px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={editingCase.slaTargetHours}
                    onChange={(e) =>
                      setEditingCase({
                        ...editingCase,
                        slaTargetHours: Math.max(1, Number(e.target.value) || 24),
                      })
                    }
                    className="w-20 px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">التفاصيل</label>
                <textarea
                  rows={3}
                  value={editingCase.description}
                  onChange={(e) => setEditingCase({ ...editingCase, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setEditingCase(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">
              تأكيد حذف البند ({deleteTarget.caseCode})
            </h3>
            <p className="text-[var(--app-muted)] leading-relaxed">
              هل تريد حذف البند «<strong>{deleteTarget.title}</strong>» نهائياً؟ لا يمكن التراجع بعد الحذف.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move to Future Projects Modal */}
      {moveFutureTargets && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !movingBusy && setMoveFutureTargets(null)}
        >
          <form
            onSubmit={handleMoveToFutureConfirm}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">
              نقل إلى المشاريع المستقبلية ({moveFutureTargets.length} بند)
            </h3>
            <p className="text-[var(--app-muted)]">
              سيتم عزل البنود المختارة من شاشة {isOps ? 'التشغيل' : 'خدمة العملاء'} ونقلها إلى المشروع المستقبلي المحدد.
            </p>
            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">المشروع المستقبلي الهدف</label>
              <select
                value={moveFutureGroup}
                onChange={(e) => setMoveFutureGroup(e.target.value as FutureProjectGroup)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
              >
                {FUTURE_GROUPS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={movingBusy}
                onClick={() => setMoveFutureTargets(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={movingBusy}
                className="px-4 py-2 rounded-lg bg-purple-600 text-white font-bold cursor-pointer"
              >
                {movingBusy ? 'جاري النقل...' : 'تأكيد العزل والنقل'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Convert to Task Modal */}
      {taskModalItem && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTaskModalItem(null)}
        >
          <form
            onSubmit={handleConvertToTaskConfirm}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">تحويل البند إلى مهمة تنفيذية</h3>
            <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
              {taskModalItem.caseCode} — {taskModalItem.title}
            </div>
            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">إسناد المهمة إلى</label>
              <select
                value={taskAssigneeId}
                onChange={(e) => setTaskAssigneeId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
              >
                {activeUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {stripJobTitleSuffix(u.displayLabel)} ({u.department || 'عضو فريق'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">
                موعد الاستحقاق (اختياري)
              </label>
              <input
                type="date"
                dir="ltr"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTaskModalItem(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                إنشاء المهمة وتوجيهها
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
