import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Clock,
  Download,
  Edit3,
  FilePlus2,
  FolderOutput,
  GitBranch,
  LayoutGrid,
  List,
  Printer,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  getAppUsers,
  hasUserGranularAction,
  isSuperAdminAccount,
  loadAppUsersFromSupabase,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import {
  deleteApprovalRequest,
  getApprovalRequestsLocal,
  loadApprovalRequests,
  moveGenericItemToFuture,
  saveApprovalRequest,
  saveTaskAssignmentsBatch,
  updateApprovalDecision,
} from '../lib/dataService';
import {
  SEMANTIC_COLOR_LEGEND,
  getSemanticToneForStatus,
} from '../lib/semanticColors';
import type {
  AppUserAccount,
  ApprovalBusinessUnit,
  ApprovalRequestRecord,
  ApprovalRequestType,
  ApprovalStatus,
  FutureProjectGroup,
  TaskAssignmentRecord,
} from '../types/crm';
import { IconActionButton } from './IconActionButton';
import {
  UniversalTimelineInfographic,
  type TimelineInfographicNode,
} from './UniversalTimelineInfographic';

interface ApprovalsWorkspaceViewProps {
  currentUser: AppUserAccount;
  canAdd: boolean;
  canEdit: boolean;
  canExport: boolean;
  onApprovalsChanged?: (rows: ApprovalRequestRecord[]) => void;
}

const BUSINESS_UNITS: ApprovalBusinessUnit[] = [
  'الإدارة العامة',
  'إدارة المبيعات',
  'إدارة العمليات',
  'التسويق والحملات',
  'البنية التحتية والتقنية',
  'الشؤون القانونية',
];

const REQUEST_TYPES: ApprovalRequestType[] = [
  'ميزانية / مصروف',
  'أمر شراء / اشتراك',
  'تعيين / عهدة',
  'إطلاق / تغيير نطاق',
  'موافقة تعاقدية',
];

const TARGET_ROLES: Array<{ value: ApprovalRequestRecord['targetApproverRole']; label: string }> = [
  { value: 'cfo', label: 'المدير المالي' },
  { value: 'accounting', label: 'قسم المحاسبة' },
  { value: 'gm', label: 'الإدارة التنفيذية' },
  { value: 'admin', label: 'المشرف العام — الإدارة العليا' },
];

const FUTURE_GROUPS: Array<{ value: FutureProjectGroup; label: string }> = [
  { value: 'daro', label: 'منصة دارو (DARO)' },
  { value: 'wikala', label: 'منصة وكالة (WIKALA)' },
  { value: 'kuwait_subsidiary', label: 'الشركة المصرية الكويتية' },
  { value: 'future_ideas', label: 'أفكار ومشاريع مستقبلية عامة' },
];

const STATUS_STYLE: Record<ApprovalStatus, string> = {
  'في انتظار الموافقة': 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'معتمد مالياً': 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30',
  'معتمد نهائياً': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'مُعاد للمراجعة': 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  مرفوض: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
};

function defaultUnitForUser(user: AppUserAccount): ApprovalBusinessUnit {
  if (user.rolePreset === 'marketing_head' || user.rolePreset === 'marketing_sub') {
    return 'التسويق والحملات';
  }
  if (user.rolePreset === 'it') return 'البنية التحتية والتقنية';
  if (user.rolePreset === 'legal') return 'الشؤون القانونية';
  if (user.rolePreset === 'ops') return 'إدارة العمليات';
  return 'الإدارة العامة';
}

function normalizeApprovalRequest(raw: any, idx = 0): ApprovalRequestRecord {
  const createdAt = String(raw?.createdAt || raw?.created_at || new Date().toISOString());
  const rawStatus = String(raw?.status || '');
  const status: ApprovalStatus =
    rawStatus in STATUS_STYLE
      ? (rawStatus as ApprovalStatus)
      : rawStatus === 'معتمد'
        ? 'معتمد نهائياً'
        : 'في انتظار الموافقة';
  const dept = String(raw?.requesterDepartment || raw?.department || 'الإدارة العامة');
  const businessUnit: ApprovalBusinessUnit = BUSINESS_UNITS.includes(raw?.businessUnit)
    ? raw.businessUnit
    : dept.includes('تسويق') || dept.includes('دعاية')
      ? 'التسويق والحملات'
      : dept.includes('تكنولوجيا') || dept.includes('تقنية')
        ? 'البنية التحتية والتقنية'
        : dept.includes('عمليات')
          ? 'إدارة العمليات'
          : dept.includes('قانون')
            ? 'الشؤون القانونية'
            : dept.includes('مبيع')
              ? 'إدارة المبيعات'
              : 'الإدارة العامة';
  const requestType: ApprovalRequestType = REQUEST_TYPES.includes(raw?.requestType)
    ? raw.requestType
    : String(raw?.category || '').includes('تعاقد') || String(raw?.category || '').includes('تسويق')
      ? 'موافقة تعاقدية'
      : String(raw?.category || '').includes('بنية') || String(raw?.category || '').includes('اشتراكات')
        ? 'أمر شراء / اشتراك'
        : 'ميزانية / مصروف';

  return {
    id: String(raw?.id || `apr-${idx + 1}`),
    requestCode: String(raw?.requestCode || raw?.request_code || `REQ-2026-${String(idx + 1).padStart(3, '0')}`),
    businessUnit,
    requestType,
    title: String(raw?.title || ''),
    description: String(raw?.description || raw?.approval_notes || ''),
    amountEgp: Number(raw?.amountEgp ?? raw?.amount_egp ?? 0),
    requesterUserId: String(raw?.requesterUserId || 'usr_gm'),
    requesterName: String(raw?.requesterName || raw?.requested_by || 'موظف بالشركة'),
    requesterDepartment: dept,
    targetApproverRole: raw?.targetApproverRole || 'cfo',
    status,
    decisionNote: String(raw?.decisionNote ?? raw?.approval_notes ?? ''),
    decidedBy: String(raw?.decidedBy || (status === 'معتمد نهائياً' ? 'الإدارة التنفيذية' : '')),
    decidedAt: raw?.decidedAt ? String(raw.decidedAt) : undefined,
    createdAt,
    updatedAt: raw?.updatedAt ? String(raw.updatedAt) : createdAt,
  };
}

export const ApprovalsWorkspaceView: React.FC<ApprovalsWorkspaceViewProps> = ({
  currentUser,
  canAdd,
  canEdit,
  canExport,
  onApprovalsChanged,
}) => {
  const [rows, setRows] = useState<ApprovalRequestRecord[]>(() =>
    getApprovalRequestsLocal().map((r, idx) => normalizeApprovalRequest(r, idx))
  );
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'approved' | 'returned' | 'mine'>('all');
  const [unitFilter, setUnitFilter] = useState<string>('الكل');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table' | 'timeline'>('cards');
  const [showNewForm, setShowNewForm] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // New request form state
  const [businessUnit, setBusinessUnit] = useState<ApprovalBusinessUnit>(() =>
    defaultUnitForUser(currentUser)
  );
  const [requestType, setRequestType] = useState<ApprovalRequestType>('ميزانية / مصروف');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amountEgp, setAmountEgp] = useState<string>('0');
  const [targetRole, setTargetRole] = useState<ApprovalRequestRecord['targetApproverRole']>('cfo');
  const [savingNew, setSavingNew] = useState(false);

  // Edit / Delete / Move / Convert-to-task modals
  const [editingReq, setEditingReq] = useState<ApprovalRequestRecord | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ApprovalRequestRecord | null>(null);
  const [moveFutureTarget, setMoveFutureTarget] = useState<ApprovalRequestRecord | null>(null);
  const [moveFutureGroup, setMoveFutureGroup] =
    useState<FutureProjectGroup>('future_ideas');
  const [taskModalReq, setTaskModalReq] = useState<ApprovalRequestRecord | null>(null);
  const [taskAssigneeId, setTaskAssigneeId] = useState(currentUser.id);

  // Decision note per request ID
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [decidingId, setDecidingId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadApprovalRequests(), loadAppUsersFromSupabase()]).then(([loaded, loadedUsers]) => {
      if (!mounted) return;
      const normalized = loaded.map((r, idx) => normalizeApprovalRequest(r, idx));
      setRows(normalized);
      setUsers(loadedUsers);
      onApprovalsChanged?.(normalized);
    });
    return () => {
      mounted = false;
    };
  }, [onApprovalsChanged]);

  const notify = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner((curr) => (curr === msg ? null : curr)), 3500);
  };

  const canViewCosts = Boolean(currentUser.canViewCosts);
  const isSuperAdmin = isSuperAdminAccount(currentUser);
  const canFinancialApprove = hasUserGranularAction(
    currentUser,
    'approvals_financial',
    'approve'
  );

  const isApprover = useMemo(() => {
    if (canFinancialApprove) return true;
    if (isSuperAdmin) return true;
    return (
      ['cfo', 'accounting', 'owner_exec', 'gm', 'finance'].includes(currentUser.rolePreset) ||
      Boolean(canViewCosts && canEdit)
    );
  }, [currentUser, canEdit, canViewCosts, canFinancialApprove, isSuperAdmin]);

  const activeUsers = useMemo(
    () => users.filter((u) => u.active && u.accountType !== 'external_partner'),
    [users]
  );

  const kpis = useMemo(() => {
    const pending = rows.filter((r) => r.status === 'في انتظار الموافقة');
    const approved = rows.filter(
      (r) => r.status === 'معتمد مالياً' || r.status === 'معتمد نهائياً'
    );
    const mine = rows.filter((r) => r.requesterUserId === currentUser.id);
    const pendingSum = pending.reduce((sum, r) => sum + (Number(r.amountEgp) || 0), 0);
    const approvedSum = approved.reduce((sum, r) => sum + (Number(r.amountEgp) || 0), 0);
    return {
      pendingCount: pending.length,
      pendingSum,
      approvedCount: approved.length,
      approvedSum,
      mineCount: mine.length,
    };
  }, [rows, currentUser.id]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterTab === 'pending' && r.status !== 'في انتظار الموافقة') return false;
      if (
        filterTab === 'approved' &&
        r.status !== 'معتمد مالياً' &&
        r.status !== 'معتمد نهائياً'
      ) {
        return false;
      }
      if (filterTab === 'returned' && r.status !== 'مرفوض' && r.status !== 'مُعاد للمراجعة') {
        return false;
      }
      if (filterTab === 'mine' && r.requesterUserId !== currentUser.id) return false;
      if (unitFilter !== 'الكل' && r.businessUnit !== unitFilter) return false;
      if (q) {
        const hay = `${r.requestCode} ${r.title} ${r.description} ${r.requesterName} ${r.businessUnit}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, filterTab, unitFilter, search, currentUser.id]);

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSavingNew(true);
    const seq = String(rows.length + 1).padStart(3, '0');
    const newReq: ApprovalRequestRecord = {
      id: `apr-${Date.now()}`,
      requestCode: `REQ-2026-${seq}`,
      businessUnit,
      requestType,
      title: title.trim(),
      description: description.trim(),
      amountEgp: Math.max(0, Number(amountEgp) || 0),
      requesterUserId: currentUser.id,
      requesterName: stripJobTitleSuffix(currentUser.displayLabel),
      requesterDepartment: currentUser.department || businessUnit,
      targetApproverRole: targetRole,
      status: 'في انتظار الموافقة',
      decisionNote: '',
      decidedBy: '',
      createdAt: new Date().toISOString(),
    };
    const next = await saveApprovalRequest(newReq);
    const normalized = next.map((r, idx) => normalizeApprovalRequest(r, idx));
    setRows(normalized);
    onApprovalsChanged?.(normalized);
    setTitle('');
    setDescription('');
    setAmountEgp('0');
    setShowNewForm(false);
    setSavingNew(false);
    notify(`تم رفع طلب الاعتماد ${newReq.requestCode} بنجاح.`);
  };

  const handleDecision = async (req: ApprovalRequestRecord, nextStatus: ApprovalStatus) => {
    const isSelfRequest = req.requesterUserId === currentUser.id;
    const isFinancial = (Number(req.amountEgp) || 0) > 0 || req.requestType === 'ميزانية / مصروف';
    if (isSelfRequest && (nextStatus === 'معتمد مالياً' || nextStatus === 'معتمد نهائياً')) {
      return;
    }
    if (isFinancial && (nextStatus === 'معتمد مالياً' || nextStatus === 'معتمد نهائياً') && !canFinancialApprove) {
      return;
    }
    setDecidingId(req.id);
    const note = (decisionNotes[req.id] || '').trim();
    const next = await updateApprovalDecision(
      req.id,
      nextStatus,
      note,
      stripJobTitleSuffix(currentUser.displayLabel)
    );
    const normalized = next.map((r, idx) => normalizeApprovalRequest(r, idx));
    setRows(normalized);
    onApprovalsChanged?.(normalized);
    setDecidingId(null);
    notify(`تم تحديث قرار الطلب ${req.requestCode} إلى «${nextStatus}».`);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReq || !editingReq.title.trim()) return;
    setSavingEdit(true);
    const next = await saveApprovalRequest({
      ...editingReq,
      title: editingReq.title.trim(),
      amountEgp: Math.max(0, Number(editingReq.amountEgp) || 0),
      updatedAt: new Date().toISOString(),
    });
    const normalized = next.map((r, idx) => normalizeApprovalRequest(r, idx));
    setRows(normalized);
    onApprovalsChanged?.(normalized);
    setSavingEdit(false);
    setEditingReq(null);
    notify('تم حفظ تعديلات طلب الاعتماد.');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const next = await deleteApprovalRequest(deleteTarget.id);
    const normalized = next.map((r, idx) => normalizeApprovalRequest(r, idx));
    setRows(normalized);
    onApprovalsChanged?.(normalized);
    notify(`تم حذف طلب الاعتماد ${deleteTarget.requestCode}.`);
    setDeleteTarget(null);
  };

  const handleMoveToFutureConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveFutureTarget) return;
    await moveGenericItemToFuture({
      sourceTable: 'approval_requests',
      sourceSection: 'approval_request',
      sourceId: moveFutureTarget.id,
      title: `${moveFutureTarget.requestCode} — ${moveFutureTarget.title}`,
      details: `${moveFutureTarget.businessUnit} · ${moveFutureTarget.requestType} · ${moveFutureTarget.description}`,
      owner: stripJobTitleSuffix(moveFutureTarget.requesterName),
      status: moveFutureTarget.status,
      projectGroup: moveFutureGroup,
      originalPayload: moveFutureTarget,
    });
    const refreshed = await loadApprovalRequests();
    const normalized = refreshed.map((r, idx) => normalizeApprovalRequest(r, idx));
    setRows(normalized);
    onApprovalsChanged?.(normalized);
    notify(`تم نقل ${moveFutureTarget.requestCode} إلى «${moveFutureGroup}».`);
    setMoveFutureTarget(null);
  };

  const handleConvertToTaskConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModalReq) return;
    const assignee = activeUsers.find((u) => u.id === taskAssigneeId) || currentUser;
    const task: TaskAssignmentRecord = {
      id: `task-apr-${Date.now()}`,
      taskTitle: `تنفيذ طلب اعتماد (${taskModalReq.requestCode}): ${taskModalReq.title}`,
      category: taskModalReq.businessUnit,
      priority: 'عالية',
      assigneeUserId: assignee.id,
      assigneeName: stripJobTitleSuffix(assignee.displayLabel),
      assignedBy: stripJobTitleSuffix(currentUser.displayLabel),
      status: 'لم يبدأ',
      notificationNote: `${taskModalReq.description || ''}${
        canViewCosts && taskModalReq.amountEgp > 0
          ? `\nالقيمة المعتمدة: ${taskModalReq.amountEgp.toLocaleString('en-US')} ج.م`
          : ''
      }`,
      createdAt: new Date().toISOString(),
    };
    await saveTaskAssignmentsBatch([task]);
    notify(`تم تحويل الطلب إلى مهمة تنفيذية مسندة إلى ${stripJobTitleSuffix(assignee.displayLabel)}.`);
    setTaskModalReq(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'الكود',
      'الإدارة / القطاع',
      'نوع الطلب',
      'العنوان',
      'القيمة ج.م',
      'مقدم الطلب',
      'جهة الاعتماد',
      'الحالة',
      'القائم بالقرار',
      'ملاحظات القرار',
    ];
    const lines = [
      headers.join(','),
      ...filteredRows.map((r) =>
        [
          r.requestCode,
          r.businessUnit,
          r.requestType,
          r.title,
          canViewCosts ? r.amountEgp : 'مخفي حسب الصلاحية',
          r.requesterName,
          r.targetApproverRole,
          r.status,
          r.decidedBy,
          r.decisionNote,
        ]
          .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `approvals_log_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canModifyRecord = (req: ApprovalRequestRecord) =>
    isSuperAdmin ||
    (canEdit &&
      (req.requesterUserId === currentUser.id ||
        req.status === 'في انتظار الموافقة' ||
        req.status === 'مُعاد للمراجعة'));

  const timelineNodes: TimelineInfographicNode[] = useMemo(
    () =>
      filteredRows.map((req, idx) => {
        const tone = getSemanticToneForStatus({ status: req.status });
        const isSelfRequest = req.requesterUserId === currentUser.id;
        const isFinancialRequest =
          (Number(req.amountEgp) || 0) > 0 || req.requestType === 'ميزانية / مصروف';
        const approveBlockedBySoD = isSelfRequest || (isFinancialRequest && !canFinancialApprove);
        const busy = decidingId === req.id;

        return {
          id: req.id,
          orderNumber: idx + 1,
          title: `${req.requestCode} — ${req.title}`,
          subtitle: `${req.businessUnit} · ${req.requestType}${
            canViewCosts && req.amountEgp > 0
              ? ` · ${req.amountEgp.toLocaleString('en-US')} ج.م`
              : ''
          }`,
          description: req.description,
          phaseLabel: req.requestType,
          ownerLabel: stripJobTitleSuffix(req.requesterName),
          dateLabel: req.decidedAt ? req.decidedAt.slice(0, 10) : req.createdAt.slice(0, 10),
          statusLabel: req.status,
          tone: tone.tone,
          canEdit: canModifyRecord(req),
          canDelete: isSuperAdmin || req.requesterUserId === currentUser.id,
          canMove: isSuperAdmin || canEdit,
          canConvertToTask: isSuperAdmin || canEdit,
          onEdit: () => setEditingReq(req),
          onDelete: () => setDeleteTarget(req),
          onMove: () => setMoveFutureTarget(req),
          onConvertToTask: () => setTaskModalReq(req),
          extraFooter: isApprover ? (
            <div className="flex items-center gap-1 flex-wrap">
              <IconActionButton
                icon={Check}
                label="اعتماد مالي"
                tone="blue"
                disabled={busy || approveBlockedBySoD}
                onClick={() => handleDecision(req, 'معتمد مالياً')}
              />
              <IconActionButton
                icon={BadgeCheck}
                label="اعتماد نهائي"
                tone="emerald"
                disabled={busy || approveBlockedBySoD}
                onClick={() => handleDecision(req, 'معتمد نهائياً')}
              />
              <IconActionButton
                icon={RotateCcw}
                label="إعادة للمراجعة"
                tone="amber"
                disabled={busy || isSelfRequest}
                onClick={() => handleDecision(req, 'مُعاد للمراجعة')}
              />
              <IconActionButton
                icon={XCircle}
                label="رفض"
                tone="red"
                disabled={busy || isSelfRequest}
                onClick={() => handleDecision(req, 'مرفوض')}
              />
            </div>
          ) : undefined,
        };
      }),
    [filteredRows, currentUser.id, canFinancialApprove, decidingId, canViewCosts, isSuperAdmin, canEdit, isApprover]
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

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                طلبات في انتظار الموافقة
              </p>
              <Clock className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums royal-kpi-value">
                {kpis.pendingCount}
              </span>
              <span className="text-xs font-mono tabular-nums text-[var(--app-muted)]">
                {canViewCosts ? `${kpis.pendingSum.toLocaleString('en-US')} ج.م` : 'مقيد بصلاحية التكاليف'}
              </span>
            </div>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الطلبات المعتمدة مالياً ونهائياً
              </p>
              <BadgeCheck className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums royal-kpi-value">
                {kpis.approvedCount}
              </span>
              <span className="text-xs font-mono tabular-nums text-[var(--app-muted)]">
                {canViewCosts ? `${kpis.approvedSum.toLocaleString('en-US')} ج.م` : 'مقيد بصلاحية التكاليف'}
              </span>
            </div>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                طلبات حسابك الحالية
              </p>
              <Users className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums royal-kpi-value">
                {kpis.mineCount}
              </span>
              <span className="text-xs text-[var(--app-muted)]">
                {canFinancialApprove
                  ? 'صلاحية الاعتماد المالي مفعّلة'
                  : isApprover
                    ? 'صلاحية مراجعة تقنية فقط (بدون اعتماد مالي)'
                    : 'صلاحية رفع ومتابعة'}
              </span>
            </div>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {/* Segregation of Duties Banner */}
      <div className="card-2027 p-3.5 text-xs flex flex-wrap items-center justify-between gap-2 border-[var(--app-accent)]/35">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
          <span>
            <strong>ضوابط فصل المهام (Segregation of Duties): </strong>
            يُمنع اعتماد أي طلب ذاتياً بواسطة مقدّمه، كما يُحصر الاعتماد المالي لطلبات الصرف والميزانيات للإدارة المالية أو الإدارة التنفيذية.
          </span>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="card-2027 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="ui-tab-bar flex-wrap">
            {(
              [
                ['all', `الكل (${rows.length})`],
                ['pending', `قيد الانتظار (${kpis.pendingCount})`],
                ['approved', `معتمد (${kpis.approvedCount})`],
                ['returned', 'مُعاد / مرفوض'],
                ['mine', `طلباتي (${kpis.mineCount})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilterTab(id)}
                className={`ui-tab-btn ${filterTab === id ? 'ui-tab-btn-active' : ''}`}
              >
                {label}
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
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالكود أو العنوان..."
                className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-44 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
              />
            </div>

            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
            >
              <option value="الكل">كل القطاعات</option>
              {BUSINESS_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>

            {canExport && (
              <>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة</span>
                </button>
              </>
            )}

            {canAdd && (
              <button
                type="button"
                onClick={() => setShowNewForm(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>رفع طلب اعتماد جديد</span>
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

      {/* New Request Form Modal */}
      {showNewForm && canAdd && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewForm(false);
          }}
        >
          <form
            onSubmit={handleSubmitNew}
            className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
              <div>
                <h4 className="text-sm font-bold text-[var(--app-heading)]">
                  نموذج رفع طلب اعتماد رسمي بين الإدارات
                </h4>
                <span className="text-[11px] text-[var(--app-muted)]">
                  مقدم الطلب: {stripJobTitleSuffix(currentUser.displayLabel)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  الإدارة / التطبيق
                </label>
                <select
                  value={businessUnit}
                  onChange={(e) => setBusinessUnit(e.target.value as ApprovalBusinessUnit)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                >
                  {BUSINESS_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  نوع الطلب
                </label>
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value as ApprovalRequestType)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                >
                  {REQUEST_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  القيمة المالية (ج.م — 0 لغير المالي)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  dir="ltr"
                  value={amountEgp}
                  onChange={(e) => setAmountEgp(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono tabular-nums text-left"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  جهة الاعتماد المستهدفة
                </label>
                <select
                  value={targetRole}
                  onChange={(e) =>
                    setTargetRole(e.target.value as ApprovalRequestRecord['targetApproverRole'])
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                >
                  {TARGET_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  عنوان الطلب *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: اعتماد شراء أجهزة أو دفعة حملة تسويقية..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  التفاصيل والمبررات
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="نطاق التنفيذ، المورد أو المرجع المالي..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingNew}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>{savingNew ? 'جاري الإرسال...' : 'إرسال للاعتماد'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Timeline / Table / Cards */}
      {viewMode === 'timeline' ? (
        <UniversalTimelineInfographic
          title="تايم لاين طلبات الاعتماد والموافقات"
          subtitle="مسار الطلبات المالية والإدارية مع الاعتماد والتعديل والتحويل لمهام والنقل"
          items={timelineNodes}
          onAddNew={canAdd ? () => setShowNewForm(true) : undefined}
          addNewLabel="رفع طلب اعتماد جديد"
        />
      ) : viewMode === 'table' ? (
        <div className="card-2027 overflow-hidden">
          <div className="table-responsive-container">
            <table className="w-full ui-table-compact border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                  <th className="text-right">الكود</th>
                  <th className="text-right">العنوان</th>
                  <th className="text-right">القطاع</th>
                  <th className="text-right">النوع</th>
                  <th className="text-right">القيمة</th>
                  <th className="text-right">مقدم الطلب</th>
                  <th className="text-right">الحالة</th>
                  <th className="text-right">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {filteredRows.map((req) => {
                  const tone = getSemanticToneForStatus({ status: req.status });
                  const isSelfRequest = req.requesterUserId === currentUser.id;
                  const isFinancialRequest =
                    (Number(req.amountEgp) || 0) > 0 || req.requestType === 'ميزانية / مصروف';
                  const approveBlockedBySoD =
                    isSelfRequest || (isFinancialRequest && !canFinancialApprove);
                  const busy = decidingId === req.id;

                  return (
                    <tr key={req.id} className="hover:bg-[var(--app-surface-2)]/50">
                      <td className="font-mono font-bold text-[var(--app-accent)]">{req.requestCode}</td>
                      <td className="font-bold max-w-[240px]">{req.title}</td>
                      <td>{req.businessUnit}</td>
                      <td>{req.requestType}</td>
                      <td className="font-mono tabular-nums font-bold">
                        {canViewCosts
                          ? req.amountEgp > 0
                            ? `${req.amountEgp.toLocaleString('en-US')} ج.م`
                            : 'غير مالي'
                          : 'مقيد'}
                      </td>
                      <td>{stripJobTitleSuffix(req.requesterName)}</td>
                      <td>
                        <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${tone.badgeBgClass}`}>
                          {req.status}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1 flex-wrap">
                          {isApprover && (
                            <>
                              <IconActionButton
                                icon={Check}
                                label="اعتماد مالي"
                                tone="blue"
                                disabled={busy || approveBlockedBySoD}
                                onClick={() => handleDecision(req, 'معتمد مالياً')}
                              />
                              <IconActionButton
                                icon={BadgeCheck}
                                label="اعتماد نهائي"
                                tone="emerald"
                                disabled={busy || approveBlockedBySoD}
                                onClick={() => handleDecision(req, 'معتمد نهائياً')}
                              />
                            </>
                          )}
                          {canModifyRecord(req) && (
                            <IconActionButton
                              icon={Edit3}
                              label="تعديل الطلب"
                              tone="amber"
                              onClick={() => setEditingReq(req)}
                            />
                          )}
                          {(isSuperAdmin || canEdit) && (
                            <>
                              <IconActionButton
                                icon={Send}
                                label="تحويل كمهمة"
                                tone="blue"
                                onClick={() => setTaskModalReq(req)}
                              />
                              <IconActionButton
                                icon={FolderOutput}
                                label="نقل للمشاريع المستقبلية"
                                tone="purple"
                                onClick={() => setMoveFutureTarget(req)}
                              />
                            </>
                          )}
                          {(isSuperAdmin || req.requesterUserId === currentUser.id) && (
                            <IconActionButton
                              icon={Trash2}
                              label="حذف"
                              tone="red"
                              onClick={() => setDeleteTarget(req)}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Requests Cards */
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          {filteredRows.length === 0 ? (
            <div className="col-span-full card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
              لا توجد طلبات اعتماد مطابقة للتصفية الحالية.
            </div>
          ) : (
            filteredRows.map((req, idx) => {
              const noteVal = decisionNotes[req.id] ?? req.decisionNote ?? '';
              const busy = decidingId === req.id;
              const isSelfRequest = req.requesterUserId === currentUser.id;
              const isFinancialRequest =
                (Number(req.amountEgp) || 0) > 0 || req.requestType === 'ميزانية / مصروف';
              const approveBlockedBySoD =
                isSelfRequest || (isFinancialRequest && !canFinancialApprove);
              const tone = getSemanticToneForStatus({ status: req.status });
              const serial = String(idx + 1).padStart(2, '0');

              return (
                <div key={req.id} className="royal-task-card flex flex-col justify-between">
                  <div
                    className={`rounded-t-[15px] px-4 py-3 flex items-center justify-between gap-3 ${tone.headerClass}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-full font-mono text-xs font-extrabold tabular-nums royal-dept-num-badge shrink-0">
                        {serial}
                      </span>
                      <div className="min-w-0">
                        <span className="block font-mono text-[10px] text-amber-200 font-bold">
                          {req.requestCode}
                        </span>
                        <h4 className="text-sm font-bold leading-snug line-clamp-1">{req.title}</h4>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      <span className="text-[11px] font-bold text-amber-100">{req.status}</span>
                      {canViewCosts && req.amountEgp > 0 && (
                        <span className="text-xs font-bold font-mono tabular-nums text-[var(--app-gold)]">
                          {req.amountEgp.toLocaleString('en-US')} ج.م
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--app-muted)]">
                        <span className="font-semibold text-[var(--app-accent)]">{req.businessUnit}</span>
                        <span>·</span>
                        <span>{req.requestType}</span>
                        <span>·</span>
                        <span>
                          بواسطة:{' '}
                          <strong className="text-[var(--app-text)]">
                            {stripJobTitleSuffix(req.requesterName)}
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {canModifyRecord(req) && (
                          <IconActionButton
                            icon={Edit3}
                            label="تعديل الطلب"
                            tone="amber"
                            onClick={() => setEditingReq(req)}
                          />
                        )}
                        {(isSuperAdmin || canEdit) && (
                          <>
                            <IconActionButton
                              icon={Send}
                              label="تحويل كمهمة تنفيذية"
                              tone="blue"
                              onClick={() => setTaskModalReq(req)}
                            />
                            <IconActionButton
                              icon={FolderOutput}
                              label="نقل للمشاريع المستقبلية"
                              tone="purple"
                              onClick={() => setMoveFutureTarget(req)}
                            />
                          </>
                        )}
                        {(isSuperAdmin || req.requesterUserId === currentUser.id) && (
                          <IconActionButton
                            icon={Trash2}
                            label="حذف الطلب"
                            tone="red"
                            onClick={() => setDeleteTarget(req)}
                          />
                        )}
                      </div>
                    </div>

                    {req.description && (
                      <p className="text-xs text-[var(--app-muted)] leading-relaxed">{req.description}</p>
                    )}

                    {(req.decidedBy || req.decisionNote) && (
                      <div className="p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 text-xs flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-[var(--app-muted)]">قرار الاعتماد: </span>
                          <strong className="text-[var(--app-text)]">
                            {req.decidedBy ? stripJobTitleSuffix(req.decidedBy) : 'الإدارة'}
                          </strong>
                          {req.decisionNote && (
                            <span className="text-[var(--app-muted)]"> — {req.decisionNote}</span>
                          )}
                        </div>
                        {req.decidedAt && (
                          <span className="text-[11px] font-mono tabular-nums text-[var(--app-muted)]">
                            {req.decidedAt.slice(0, 10)}
                          </span>
                        )}
                      </div>
                    )}

                    {isApprover && (
                      <div className="pt-3 border-t border-[var(--app-border)] space-y-2">
                        {isSelfRequest && (
                          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            ممنوع الاعتماد الذاتي (فصل المهام): لا يمكن لمقدم الطلب اعتماده.
                          </p>
                        )}
                        {!isSelfRequest && isFinancialRequest && !canFinancialApprove && (
                          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                            الاعتماد المالي محصور للإدارة المالية أو الإدارة التنفيذية.
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={noteVal}
                            onChange={(e) =>
                              setDecisionNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            placeholder="ملاحظة مالية أو سبب الإعادة / الرفض..."
                            className="flex-1 min-w-[170px] px-3 py-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            <IconActionButton
                              icon={Check}
                              label="اعتماد مالي"
                              tone="blue"
                              disabled={busy || approveBlockedBySoD}
                              onClick={() => handleDecision(req, 'معتمد مالياً')}
                            />
                            <IconActionButton
                              icon={BadgeCheck}
                              label="اعتماد نهائي"
                              tone="emerald"
                              disabled={busy || approveBlockedBySoD}
                              onClick={() => handleDecision(req, 'معتمد نهائياً')}
                            />
                            <IconActionButton
                              icon={RotateCcw}
                              label="إعادة للمراجعة"
                              tone="amber"
                              disabled={busy || isSelfRequest}
                              onClick={() => handleDecision(req, 'مُعاد للمراجعة')}
                            />
                            <IconActionButton
                              icon={XCircle}
                              label="رفض الطلب"
                              tone="red"
                              disabled={busy || isSelfRequest}
                              onClick={() => handleDecision(req, 'مرفوض')}
                            />
                          </div>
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

      {/* Edit Modal */}
      {editingReq && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !savingEdit && setEditingReq(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-lg p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold">تعديل طلب الاعتماد ({editingReq.requestCode})</h3>
              <button
                type="button"
                onClick={() => setEditingReq(null)}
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
                  value={editingReq.title}
                  onChange={(e) => setEditingReq({ ...editingReq, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">القطاع</label>
                <select
                  value={editingReq.businessUnit}
                  onChange={(e) =>
                    setEditingReq({
                      ...editingReq,
                      businessUnit: e.target.value as ApprovalBusinessUnit,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {BUSINESS_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">نوع الطلب</label>
                <select
                  value={editingReq.requestType}
                  onChange={(e) =>
                    setEditingReq({
                      ...editingReq,
                      requestType: e.target.value as ApprovalRequestType,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {REQUEST_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  القيمة المالية (ج.م)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  dir="ltr"
                  value={editingReq.amountEgp}
                  onChange={(e) =>
                    setEditingReq({ ...editingReq, amountEgp: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">جهة الاعتماد</label>
                <select
                  value={editingReq.targetApproverRole}
                  onChange={(e) =>
                    setEditingReq({
                      ...editingReq,
                      targetApproverRole: e.target.value as ApprovalRequestRecord['targetApproverRole'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {TARGET_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">التفاصيل</label>
                <textarea
                  rows={3}
                  value={editingReq.description}
                  onChange={(e) => setEditingReq({ ...editingReq, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setEditingReq(null)}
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
              تأكيد حذف طلب الاعتماد ({deleteTarget.requestCode})
            </h3>
            <p className="text-[var(--app-muted)]">
              هل تريد حذف «<strong>{deleteTarget.title}</strong>» نهائياً؟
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

      {/* Move to Future Modal */}
      {moveFutureTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMoveFutureTarget(null)}
        >
          <form
            onSubmit={handleMoveToFutureConfirm}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">نقل الطلب إلى المشاريع المستقبلية</h3>
            <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
              {moveFutureTarget.requestCode} — {moveFutureTarget.title}
            </div>
            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">المشروع المستقبلي</label>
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
                onClick={() => setMoveFutureTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-purple-600 text-white font-bold cursor-pointer"
              >
                تأكيد العزل والنقل
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Convert to Task Modal */}
      {taskModalReq && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTaskModalReq(null)}
        >
          <form
            onSubmit={handleConvertToTaskConfirm}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">تحويل طلب الاعتماد إلى مهمة تنفيذية</h3>
            <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
              {taskModalReq.requestCode} — {taskModalReq.title}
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
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTaskModalReq(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                إنشاء المهمة
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
