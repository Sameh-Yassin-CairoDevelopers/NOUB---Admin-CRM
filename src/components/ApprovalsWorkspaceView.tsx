import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Clock,
  Download,
  FilePlus2,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { hasUserGranularAction, stripJobTitleSuffix } from '../lib/authPermissions';
import {
  getApprovalRequestsLocal,
  loadApprovalRequests,
  saveApprovalRequest,
  updateApprovalDecision,
} from '../lib/dataService';
import type {
  AppUserAccount,
  ApprovalBusinessUnit,
  ApprovalRequestRecord,
  ApprovalRequestType,
  ApprovalStatus,
} from '../types/crm';

interface ApprovalsWorkspaceViewProps {
  currentUser: AppUserAccount;
  canAdd: boolean;
  canEdit: boolean;
  canExport: boolean;
  onApprovalsChanged?: (rows: ApprovalRequestRecord[]) => void;
}

const BUSINESS_UNITS: ApprovalBusinessUnit[] = [
  '4B الموحد',
  'WIKALA',
  'DARO',
  'الدعاية والتسويق',
  'البنية التحتية',
  'الإدارة العامة',
];

const REQUEST_TYPES: ApprovalRequestType[] = [
  'ميزانية / مصروف',
  'أمر شراء / اشتراك',
  'تعيين / عهدة',
  'إطلاق / تغيير نطاق',
  'موافقة تعاقدية',
];

const TARGET_ROLES: Array<{ value: ApprovalRequestRecord['targetApproverRole']; label: string }> = [
  { value: 'cfo', label: 'هاني — الإدارة المالية' },
  { value: 'accounting', label: 'أشرف — الإدارة المالية' },
  { value: 'gm', label: 'فهد — الإدارة التنفيذية' },
  { value: 'admin', label: 'المشرف العام — الإدارة العليا' },
];

const STATUS_STYLE: Record<ApprovalStatus, string> = {
  'في انتظار الموافقة': 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'معتمد مالياً': 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  'معتمد نهائياً': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'مُعاد للمراجعة': 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  مرفوض: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
};

function defaultUnitForUser(user: AppUserAccount): ApprovalBusinessUnit {
  if (user.rolePreset === 'app_4b_lead' || user.rolePreset === 'app_4b_ops' || user.rolePreset === 'ops') {
    return '4B الموحد';
  }
  if (user.rolePreset === 'app_wikala_lead') return 'WIKALA';
  if (user.rolePreset === 'app_daro_lead') return 'DARO';
  if (user.rolePreset === 'marketing_head' || user.rolePreset === 'marketing_sub') {
    return 'الدعاية والتسويق';
  }
  if (user.rolePreset === 'it') return 'البنية التحتية';
  return 'الإدارة العامة';
}

export const ApprovalsWorkspaceView: React.FC<ApprovalsWorkspaceViewProps> = ({
  currentUser,
  canAdd,
  canEdit,
  canExport,
  onApprovalsChanged,
}) => {
  const [rows, setRows] = useState<ApprovalRequestRecord[]>(() => getApprovalRequestsLocal());
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'approved' | 'returned' | 'mine'>('all');
  const [unitFilter, setUnitFilter] = useState<string>('الكل');
  const [search, setSearch] = useState('');
  const [showNewForm, setShowNewForm] = useState(false);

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

  // Decision note per request ID
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [decidingId, setDecidingId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    loadApprovalRequests().then((loaded) => {
      if (mounted) {
        setRows(loaded);
        onApprovalsChanged?.(loaded);
      }
    });
    return () => {
      mounted = false;
    };
  }, [onApprovalsChanged]);

  const canViewCosts = Boolean(currentUser.canViewCosts);
  const canFinancialApprove = hasUserGranularAction(
    currentUser,
    'approvals_financial',
    'approve'
  );

  const isApprover = useMemo(() => {
    if (canFinancialApprove) return true;
    if (currentUser.id === 'acc-admin') return true;
    return (
      ['cfo', 'accounting', 'owner_exec', 'gm', 'finance'].includes(currentUser.rolePreset) ||
      Boolean(canViewCosts && canEdit)
    );
  }, [currentUser, canEdit, canViewCosts, canFinancialApprove]);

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
    setRows(next);
    onApprovalsChanged?.(next);
    setTitle('');
    setDescription('');
    setAmountEgp('0');
    setShowNewForm(false);
    setSavingNew(false);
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
    const next = await updateApprovalDecision(req.id, nextStatus, stripJobTitleSuffix(currentUser.displayLabel), note);
    setRows(next);
    onApprovalsChanged?.(next);
    setDecidingId(null);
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

  return (
    <div className="space-y-5">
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
      <div className="card-2027 p-3.5 text-xs flex flex-wrap items-center justify-between gap-2 border-r-4 border-r-[var(--app-accent)]">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
          <span>
            <strong>ضوابط فصل المهام (Segregation of Duties): </strong>
            يُمنع اعتماد أي طلب ذاتياً بواسطة مقدّمه، كما يُحصر الاعتماد المالي لطلبات الصرف والميزانيات للإدارة المالية (هاني) أو الإدارة التنفيذية (فهد).
          </span>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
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
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالكود أو العنوان..."
              className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-48 focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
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
              onClick={() => setShowNewForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{showNewForm ? 'إغلاق النموذج' : 'رفع طلب اعتماد جديد'}</span>
            </button>
          )}
        </div>
      </div>

      {/* New Request Form */}
      {showNewForm && canAdd && (
        <form onSubmit={handleSubmitNew} className="card-2027 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
            <h4 className="text-sm font-bold">نموذج رفع طلب اعتماد رسمي بين الإدارات</h4>
            <span className="text-[11px] text-[var(--app-muted)]">
              مقدم الطلب: {stripJobTitleSuffix(currentUser.displayLabel)}
            </span>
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
                placeholder="مثال: اعتماد شراء 3 أجهزة أو دفعة حملة 4B..."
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

          <div className="flex justify-end gap-2">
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
      )}

      {/* Requests List */}
      <div className="space-y-3">
        {filteredRows.length === 0 ? (
          <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
            لا توجد طلبات مطابقة للتصفية الحالية.
          </div>
        ) : (
          filteredRows.map((req) => {
            const noteVal = decisionNotes[req.id] ?? req.decisionNote ?? '';
            const busy = decidingId === req.id;
            const isSelfRequest = req.requesterUserId === currentUser.id;
            const isFinancialRequest =
              (Number(req.amountEgp) || 0) > 0 || req.requestType === 'ميزانية / مصروف';
            const approveBlockedBySoD = isSelfRequest || (isFinancialRequest && !canFinancialApprove);

            return (
              <div key={req.id} className="card-2027 p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                      <span className="font-mono font-bold text-[var(--app-text)]">
                        {req.requestCode}
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-[var(--app-accent)]">{req.businessUnit}</span>
                      <span>·</span>
                      <span>{req.requestType}</span>
                      <span>·</span>
                      <span>
                        بواسطة: <strong className="text-[var(--app-text)]">{stripJobTitleSuffix(req.requesterName)}</strong>
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[var(--app-text)] leading-snug">
                      {req.title}
                    </h4>
                    {req.description && (
                      <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                        {req.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-md border text-[11px] font-bold ${STATUS_STYLE[req.status]}`}
                    >
                      {req.status}
                    </span>
                    {canViewCosts && req.amountEgp > 0 && (
                      <span className="text-sm font-bold font-mono tabular-nums text-[var(--app-text)]">
                        {req.amountEgp.toLocaleString('en-US')} ج.م
                      </span>
                    )}
                  </div>
                </div>

                {/* Audit / Decision Trail */}
                {(req.decidedBy || req.decisionNote) && (
                  <div className="p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[var(--app-muted)]">قرار الاعتماد: </span>
                      <strong className="text-[var(--app-text)]">{req.decidedBy ? stripJobTitleSuffix(req.decidedBy) : 'الإدارة'}</strong>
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

                {/* Approver Action Controls */}
                {isApprover && (
                  <div className="pt-2 border-t border-[var(--app-border)] space-y-2">
                    {isSelfRequest && (
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        ممنوع الاعتماد الذاتي (فصل المهام): لا يمكن لمقدم الطلب اعتماده.
                      </p>
                    )}
                    {!isSelfRequest && isFinancialRequest && !canFinancialApprove && (
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        الاعتماد المالي محصور للإدارة المالية (هاني) أو الإدارة التنفيذية (فهد).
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
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy || approveBlockedBySoD}
                        onClick={() => handleDecision(req, 'معتمد مالياً')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-sky-700 dark:text-sky-300 text-xs font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>اعتماد مالي</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy || approveBlockedBySoD}
                        onClick={() => handleDecision(req, 'معتمد نهائياً')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
                      >
                        <BadgeCheck className="w-3.5 h-3.5" />
                        <span>اعتماد نهائي</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy || isSelfRequest}
                        onClick={() => handleDecision(req, 'مُعاد للمراجعة')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>إعادة</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy || isSelfRequest}
                        onClick={() => handleDecision(req, 'مرفوض')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>رفض</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
