import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  LayoutGrid,
  List,
  ListTodo,
  Mail,
  Presentation,
  Receipt,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { isSuperAdminAccount } from '../lib/authPermissions';
import {
  appendEmailDigestLog,
  fetchEmailServiceStatus,
  filterDigestItemsBySettings,
  getCurrentHHMM,
  getEmailDigestSettings,
  getTodayIsoDate,
  isValidEmailAddress,
  saveEmailDigestSettings,
  sendDailyEmailDigest,
  syncEmailScheduleWithBackend,
  type CriticalDigestItem,
  type EmailDigestSettings,
} from '../lib/emailDigest';
import {
  fetchCompanySettings,
  getCompanySettingsLocal,
  getMarketingAppProgressLocal,
  getTaskAssignmentsLocal,
  listDueRows,
  listTableRows,
  loadBackupJobs,
  loadDecisionsLog,
  loadMarketingAppProgress,
  loadPaymentSchedule,
  loadProjectTasks,
  loadTaskAssignments,
  normalizeUnifiedTaskStatus,
  subscribeLocalDataChanged,
  updateProjectTaskStatus,
} from '../lib/dataService';
import {
  daysLeft,
  exportRowsToCsv,
  formatMoney,
  getAlertLeadDays,
  getDueStatus,
} from '../lib/supabase';
import type {
  AnyRecord,
  AppRecord,
  AppUserAccount,
  BackupJobRecord,
  CompanySettings,
  DecisionLogRecord,
  DeliverableRecord,
  DueRow,
  MarketingAppProgressRecord,
  PaymentScheduleRecord,
  TaskAssignmentRecord,
  ViewId,
} from '../types/crm';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';

interface ExecutiveDashboardProps {
  sectionMode?: 'overview' | 'alerts' | 'charts';
  currentUser?: AppUserAccount;
  onSelectApp: (appId: string) => void;
  canAccessView?: (view: ViewId) => boolean;
  canViewAdminDetails?: boolean;
  canViewCosts?: boolean;
  canEdit?: boolean;
  canExport?: boolean;
  refreshTick?: number;
  onOpenSettings?: () => void;
  onNavigateView?: (view: ViewId) => void;
}

const CAT_COLORS: Record<string, string> = {
  الاتصالات: '#1E3A5F',
  'الدومينات والاستضافة': '#2563EB',
  'مزودو الخدمات': '#0D9488',
};

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  sectionMode = 'overview',
  currentUser,
  onSelectApp,
  canAccessView,
  canViewCosts = true,
  canEdit = true,
  canExport = true,
  refreshTick = 0,
  onOpenSettings,
  onNavigateView,
}) => {
  const isSuperAdmin = isSuperAdminAccount(currentUser);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(() => getCompanySettingsLocal());
  const [dueRows, setDueRows] = useState<DueRow[]>([]);
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [payments, setPayments] = useState<AnyRecord[]>([]);
  const [projectTasks, setProjectTasks] = useState<AnyRecord[]>([]);
  const [taskAssignments, setTaskAssignments] = useState<TaskAssignmentRecord[]>(() =>
    getTaskAssignmentsLocal()
  );
  const [mktProgress, setMktProgress] = useState<MarketingAppProgressRecord[]>(() =>
    getMarketingAppProgressLocal()
  );
  const [backupJobs, setBackupJobs] = useState<BackupJobRecord[]>([]);
  const [paymentSchedule, setPaymentSchedule] = useState<PaymentScheduleRecord[]>([]);
  const [decisionsLog, setDecisionsLog] = useState<DecisionLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [alertLeadDays] = useState<number>(() => getAlertLeadDays());
  const [emailSettings, setEmailSettings] = useState<EmailDigestSettings>(() => getEmailDigestSettings());
  const [alertFilter, setAlertFilter] = useState<'urgent' | 'overdue' | 'near' | 'all'>('urgent');
  const [statusFilter, setStatusFilter] = useState<'all' | 'bad' | 'warn' | 'ok'>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [duesLayout, setDuesLayout] = useState<'table' | 'cards'>('table');
  const [inspectedItem, setInspectedItem] = useState<{
    title: string;
    subtitle?: string;
    statusLabel?: string;
    statusTone?: 'ok' | 'warn' | 'bad' | 'neutral';
    fields: InspectorField[];
  } | null>(null);

  const fetchData = async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [
        settingsData,
        dueData,
        appsData,
        dlData,
        paymentsData,
        pTasksData,
        assignData,
        mktProgData,
        bJobsData,
        pSchedData,
        decLogData,
      ] = await Promise.all([
        fetchCompanySettings(),
        listDueRows(),
        listTableRows('apps'),
        listTableRows('deliverables'),
        listTableRows('payments'),
        loadProjectTasks(),
        loadTaskAssignments(),
        loadMarketingAppProgress(),
        loadBackupJobs(),
        loadPaymentSchedule(),
        loadDecisionsLog(),
      ]);
      if (settingsData) setCompanySettings(settingsData);
      setDueRows(dueData);
      setApps(appsData as AppRecord[]);
      setDeliverables(dlData as DeliverableRecord[]);
      setPayments(paymentsData);
      setProjectTasks(pTasksData);
      setTaskAssignments(assignData);
      setMktProgress(mktProgData);
      setBackupJobs(bJobsData);
      setPaymentSchedule(pSchedData);
      setDecisionsLog(decLogData);
    } catch (err: any) {
      if (!silent) {
        setError(err?.message || 'تعذر تحميل بيانات لوحة المتابعة.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(false);
    fetchEmailServiceStatus();
    return subscribeLocalDataChanged(() => {
      fetchData(true);
    });
  }, []);

  useEffect(() => {
    if (refreshTick > 0) {
      fetchData(true);
    }
  }, [refreshTick]);

  const currency = companySettings?.currencyCode || 'EGP';
  const canSeeItDues = Boolean(isSuperAdmin || canViewCosts || (canAccessView && canAccessView('domains')));

  const scopedDueRows = useMemo(() => {
    if (canSeeItDues) return dueRows;
    const itTables = new Set(['domains', 'telecom_lines', 'providers', 'api_keys']);
    return dueRows.filter((r) => !r.tableId || !itTables.has(r.tableId));
  }, [dueRows, canSeeItDues]);

  const metrics = useMemo(() => {
    const late = scopedDueRows.filter((r) => r.days_left < 0);
    const wNear = scopedDueRows.filter((r) => r.days_left >= 0 && r.days_left <= alertLeadDays);
    const m30 = scopedDueRows.filter((r) => r.days_left >= 0 && r.days_left <= 30);
    const sum = (list: DueRow[]) => list.reduce((acc, r) => acc + Number(r.amount || 0), 0);

    const approvedPayments = payments.filter((p) => p.ownerApprovalStatus === 'approved_by_owner');
    const totalPaymentsAmount = approvedPayments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const pendingProjectCount = projectTasks.filter(
      (t) => normalizeUnifiedTaskStatus(t.status) !== 'مكتمل' && normalizeUnifiedTaskStatus(t.status) !== 'ملغي'
    ).length;
    const pendingJointCount = taskAssignments.filter(
      (t) => normalizeUnifiedTaskStatus(t.status) !== 'مكتمل' && normalizeUnifiedTaskStatus(t.status) !== 'ملغي'
    ).length;

    return {
      lateCount: late.length,
      lateAmount: sum(late),
      w7Count: wNear.length,
      m30Amount: sum(m30),
      totalPaymentsAmount,
      paymentsCount: approvedPayments.length,
      unapprovedPaymentsCount: payments.length - approvedPayments.length,
      pendingTasksCount: pendingProjectCount + pendingJointCount,
      pendingProjectCount,
      pendingJointCount,
    };
  }, [scopedDueRows, payments, projectTasks, taskAssignments, alertLeadDays]);

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { amount: number; count: number }> = {};
    scopedDueRows.forEach((r) => {
      if (!map[r.cat]) map[r.cat] = { amount: 0, count: 0 };
      map[r.cat].amount += Number(r.amount || 0);
      map[r.cat].count += 1;
    });
    const total = Object.values(map).reduce((s, item) => s + item.amount, 0);
    const items = Object.entries(map).map(([cat, info]) => ({
      cat,
      amount: info.amount,
      count: info.count,
      pct: total > 0 ? (info.amount / total) * 100 : 0,
      color: CAT_COLORS[cat] || '#475569',
    }));
    return { total, items };
  }, [scopedDueRows]);

  const appStats = useMemo(() => {
    const getPct = (d: DeliverableRecord) => {
      if (typeof d.progress_pct === 'number' && Number.isFinite(d.progress_pct)) {
        return Math.max(0, Math.min(100, Math.round(d.progress_pct)));
      }
      if (d.status === 'تم الاستلام') return 100;
      if (d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ') return 50;
      return 0;
    };
    return apps.map((app) => {
      const items = deliverables.filter((d) => d.app_id === app.id);
      const done = items.filter((d) => d.status === 'تم الاستلام' || getPct(d) >= 100).length;
      const inProg = items.filter(
        (d) =>
          (d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ') &&
          getPct(d) < 100
      ).length;
      const revision = items.filter((d) => d.status === 'يحتاج تعديل').length;
      const notStarted = items.length - done - inProg - revision;
      const pct =
        items.length > 0
          ? Math.round(items.reduce((sum, item) => sum + getPct(item), 0) / items.length)
          : 0;
      return { app, total: items.length, done, inProg, revision, notStarted, pct };
    });
  }, [apps, deliverables]);

  const categories = useMemo(
    () => Array.from(new Set(scopedDueRows.map((r) => r.cat))).filter(Boolean),
    [scopedDueRows]
  );

  const filteredDue = useMemo(() => {
    return scopedDueRows.filter((r) => {
      if (catFilter !== 'all' && r.cat !== catFilter) return false;
      if (statusFilter === 'all') return true;
      const st = getDueStatus(r.days_left, alertLeadDays);
      return st?.tone === statusFilter;
    });
  }, [scopedDueRows, statusFilter, catFilter, alertLeadDays]);

  const appNameById = useMemo(() => new Map(apps.map((a) => [a.id, a.name])), [apps]);

  const taskAlerts = useMemo(() => {
    type AlertItem = {
      id: string;
      source: 'task' | 'assignment' | 'deliverable';
      sourceLabel: string;
      title: string;
      category: string;
      owner: string;
      statusLabel: string;
      due_date: string;
      days_left: number;
      urgency: 'overdue' | 'near' | 'scheduled';
      appId?: string;
      isHighPriority?: boolean;
    };

    const items: AlertItem[] = [];
    const classify = (left: number): 'overdue' | 'near' | 'scheduled' =>
      left < 0 ? 'overdue' : left <= alertLeadDays ? 'near' : 'scheduled';

    projectTasks.forEach((t) => {
      const normalizedStatus = normalizeUnifiedTaskStatus(t.status);
      if (normalizedStatus === 'مكتمل' || normalizedStatus === 'ملغي' || !t.due_date) return;
      const left = daysLeft(t.due_date);
      if (left === null) return;
      items.push({
        id: String(t.id),
        source: 'task',
        sourceLabel: `مهمة #${t.task_number || ''}`,
        title: t.title || 'مهمة مشروع',
        category: t.category || 'عام',
        owner: t.assigned_to || 'غير محدد',
        statusLabel: normalizedStatus,
        due_date: t.due_date,
        days_left: left,
        urgency: classify(left),
        isHighPriority: t.priority === 'عالية' || t.priority === 'حرجة',
      });
    });

    taskAssignments.forEach((t) => {
      const normalizedStatus = normalizeUnifiedTaskStatus(t.status);
      if (normalizedStatus === 'مكتمل' || normalizedStatus === 'ملغي' || !t.dueDate) return;
      const left = daysLeft(t.dueDate);
      if (left === null) return;
      items.push({
        id: t.id,
        source: 'assignment',
        sourceLabel: 'مهمة موجهة',
        title: t.taskTitle,
        category: t.category || 'عام',
        owner: t.assigneeName,
        statusLabel: normalizedStatus,
        due_date: t.dueDate,
        days_left: left,
        urgency: classify(left),
        isHighPriority: t.priority === 'عالية' || t.priority === 'حرجة',
      });
    });

    deliverables.forEach((d) => {
      if (d.status === 'تم الاستلام' || !d.end_date) return;
      const left = daysLeft(d.end_date);
      if (left === null) return;
      items.push({
        id: d.id,
        source: 'deliverable',
        sourceLabel: appNameById.get(d.app_id) || 'تسليم مشروع',
        title: d.item,
        category: d.stage || 'التسليمات',
        owner: d.owner || 'غير محدد',
        statusLabel: d.status || 'لم يبدأ',
        due_date: d.end_date,
        days_left: left,
        urgency: classify(left),
        appId: d.app_id,
      });
    });

    return items.sort((a, b) => a.days_left - b.days_left);
  }, [projectTasks, taskAssignments, deliverables, appNameById, alertLeadDays]);

  const unrunBackupJobs = useMemo(
    () => backupJobs.filter((b) => b.last_status === 'never_run'),
    [backupJobs]
  );

  const pendingScheduledPayments = useMemo(
    () => paymentSchedule.filter((p) => !p.due_date),
    [paymentSchedule]
  );

  const pendingDecisionsReviewCount = useMemo(
    () => decisionsLog.filter((d) => d.needs_review).length,
    [decisionsLog]
  );

  const alertCounts = useMemo(() => {
    const overdue = taskAlerts.filter((t) => t.urgency === 'overdue').length;
    const near = taskAlerts.filter((t) => t.urgency === 'near').length;
    return { overdue, near, urgent: overdue + near, total: taskAlerts.length };
  }, [taskAlerts]);

  const filteredTaskAlerts = useMemo(() => {
    if (alertFilter === 'overdue') return taskAlerts.filter((t) => t.urgency === 'overdue');
    if (alertFilter === 'near') return taskAlerts.filter((t) => t.urgency === 'near');
    if (alertFilter === 'urgent') return taskAlerts.filter((t) => t.urgency !== 'scheduled');
    return taskAlerts;
  }, [taskAlerts, alertFilter]);

  const allDigestCandidates = useMemo<CriticalDigestItem[]>(() => {
    const candidates: CriticalDigestItem[] = taskAlerts.map((t) => ({
      id: `${t.source}-${t.id}`,
      sourceLabel: t.sourceLabel,
      title: t.title,
      category: t.category,
      owner: t.owner,
      statusLabel: t.statusLabel,
      dueDate: t.due_date,
      daysLeft: t.days_left,
      urgency: t.urgency,
      isHighPriority: Boolean(t.isHighPriority),
    }));

    scopedDueRows.forEach((r, idx) => {
      const urgency: CriticalDigestItem['urgency'] =
        r.days_left < 0 ? 'overdue' : r.days_left <= alertLeadDays ? 'near' : 'scheduled';
      candidates.push({
        id: `due-${idx}-${r.item}`,
        sourceLabel: r.cat,
        title: r.item,
        category: `التزام مالي · ${r.cat}`,
        owner: 'الإدارة المالية',
        statusLabel:
          canViewCosts && r.amount != null ? `${formatMoney(r.amount)} ${currency}` : 'مستحق',
        dueDate: r.due_date,
        daysLeft: r.days_left,
        urgency,
        isHighPriority: r.days_left < 0 || Number(r.amount || 0) >= 10000,
      });
    });

    return candidates.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [taskAlerts, scopedDueRows, alertLeadDays, canViewCosts, currency]);

  const activeDigestItems = useMemo(
    () => filterDigestItemsBySettings(allDigestCandidates, emailSettings),
    [allDigestCandidates, emailSettings]
  );

  const latestDigestRef = useRef({
    items: activeDigestItems,
    settings: emailSettings,
  });
  latestDigestRef.current = {
    items: activeDigestItems,
    settings: emailSettings,
  };

  useEffect(() => {
    if (loading || !emailSettings.enabled || !isValidEmailAddress(emailSettings.recipientEmail)) return;
    let cancelled = false;

    const runDailyCheck = async () => {
      const { items: digestItems, settings: currentSettings } = latestDigestRef.current;
      const status = await syncEmailScheduleWithBackend(currentSettings, alertLeadDays, digestItems);
      if (cancelled) return;

      const today = getTodayIsoDate();
      if (
        status.configured &&
        currentSettings.lastSentDate !== today &&
        getCurrentHHMM() >= currentSettings.sendTime &&
        digestItems.length > 0
      ) {
        const res = await sendDailyEmailDigest(
          currentSettings.recipientEmail,
          digestItems,
          alertLeadDays
        );
        if (!cancelled && res.delivered) {
          const updated = appendEmailDigestLog(currentSettings, {
            sentAt: res.sentAt,
            recipientEmail: currentSettings.recipientEmail,
            itemCount: digestItems.length,
            overdueCount: digestItems.filter((i) => i.daysLeft < 0).length,
            mode: res.provider === 'resend' ? 'resend' : 'smtp',
            statusText: res.message,
          });
          setEmailSettings(saveEmailDigestSettings(updated));
        }
      }
    };

    runDailyCheck();
    return () => {
      cancelled = true;
    };
  }, [loading, emailSettings.enabled, emailSettings.recipientEmail, emailSettings.sendTime, alertLeadDays]);

  const formatDaysWindowLabel = (days: number) => {
    if (days === 1) return 'يوم واحد';
    if (days === 2) return 'يومين';
    if (days <= 10) return `${days} أيام`;
    return `${days} يوماً`;
  };

  const handleCompleteTaskAlert = async (taskId: string) => {
    const updated = await updateProjectTaskStatus(taskId, 'مكتمل');
    setProjectTasks(updated);
  };

  const formatCountdown = (left: number) => {
    if (left < 0) return `متأخرة بـ ${Math.abs(left)} يوم`;
    if (left === 0) return 'تستحق اليوم';
    if (left === 1) return 'تستحق غداً';
    return `متبقي ${left} أيام`;
  };

  const handleExportDue = () => {
    exportRowsToCsv(
      'noub-crm-dues',
      canViewCosts
        ? ['الفئة', 'البند', `المبلغ (${currency})`, 'تاريخ الاستحقاق', 'الأيام المتبقية', 'الحالة']
        : ['الفئة', 'البند', 'تاريخ الاستحقاق', 'الأيام المتبقية', 'الحالة'],
      filteredDue.map((r) => {
        const st = getDueStatus(r.days_left, alertLeadDays);
        return canViewCosts
          ? [r.cat, r.item, r.amount ?? 0, r.due_date, r.days_left, st?.label || '']
          : [r.cat, r.item, r.due_date, r.days_left, st?.label || ''];
      })
    );
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 card-2027" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-800 space-y-3">
        <div className="flex items-center gap-2 font-bold">
          <AlertTriangle className="w-5 h-5" />
          <span>تعذر تحميل لوحة الملخص</span>
        </div>
        <p className="text-sm">{error}</p>
        <button
          type="button"
          onClick={() => fetchData(false)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>إعادة المحاولة</span>
        </button>
      </div>
    );
  }

  let cumulativePct = 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const hasCriticalBanners =
    unrunBackupJobs.length > 0 ||
    pendingScheduledPayments.length > 0 ||
    (isSuperAdmin && pendingDecisionsReviewCount > 0);

  return (
    <div className="space-y-6">
      {sectionMode === 'overview' && (
        <>
          {hasCriticalBanners && (!canAccessView || canAccessView('dash-alerts')) && (
            <div className="card-2027 px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-amber-500/35 bg-amber-500/8 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="font-bold text-[var(--app-text)]">تنبيهات تشغيلية:</span>
                {unrunBackupJobs.length > 0 && (
                  <span className="text-red-600 dark:text-red-400 font-semibold">
                    {unrunBackupJobs.length} مهام نسخ احتياطي لم تُشغّل
                  </span>
                )}
                {pendingScheduledPayments.length > 0 && (
                  <span className="text-amber-700 dark:text-amber-300 font-semibold">
                    · {pendingScheduledPayments.length} دفعات مجدولة معلقة
                  </span>
                )}
                {isSuperAdmin && pendingDecisionsReviewCount > 0 && (
                  <span className="text-blue-600 dark:text-blue-400 font-semibold">
                    · {pendingDecisionsReviewCount} قرارات بانتظار المراجعة
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigateView?.('dash-alerts')}
                className="text-xs font-bold text-[var(--app-accent)] hover:underline whitespace-nowrap cursor-pointer"
              >
                عرض التفاصيل والتنبيهات ←
              </button>
            </div>
          )}

          {(!canAccessView || canAccessView('owner-briefing')) && onNavigateView && (
            <div className="card-2027 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-[var(--app-gold)]/50 bg-[linear-gradient(135deg,rgba(6,47,74,0.06),rgba(217,164,65,0.12))]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#062F4A] text-[#D9A441] flex items-center justify-center shrink-0">
                  <Presentation className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[var(--app-heading,var(--app-text))]">
                    العرض التنفيذي لصاحب الشركة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateView('owner-briefing')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#062F4A] hover:bg-[#07558B] text-[#FFFDF7] border border-[#D9A441]/60 text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer"
              >
                <Presentation className="w-4 h-4 text-[#D9A441]" />
                <span>العرض التنفيذي لصاحب الشركة (PDF)</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`royal-kpi-card ${metrics.lateCount > 0 ? 'royal-kpi-red' : 'royal-kpi-sand'}`}>
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                    بنود متأخرة عن الاستحقاق
                  </p>
                  <AlertTriangle className="w-5 h-5 royal-kpi-icon shrink-0" />
                </div>
                <p className="mt-2 text-3xl font-bold font-mono tabular-nums royal-kpi-value">
                  {metrics.lateCount}
                </p>
              </div>
              <div className="royal-kpi-bar" />
            </div>

            {canViewCosts && (
              <div className={`royal-kpi-card ${metrics.lateCount > 0 ? 'royal-kpi-red' : 'royal-kpi-sand'}`}>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                      إجمالي المبلغ المتأخر
                    </p>
                    <Receipt className="w-5 h-5 royal-kpi-icon shrink-0" />
                  </div>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums royal-kpi-value">
                    {formatMoney(metrics.lateAmount)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--app-muted)]">{currency}</p>
                </div>
                <div className="royal-kpi-bar" />
              </div>
            )}

            <div className={`royal-kpi-card ${metrics.w7Count > 0 ? 'royal-kpi-red' : 'royal-kpi-sand'}`}>
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                    مستحق خلال {formatDaysWindowLabel(alertLeadDays)}
                  </p>
                  <Clock className="w-5 h-5 royal-kpi-icon shrink-0" />
                </div>
                <p className="mt-2 text-3xl font-bold font-mono tabular-nums royal-kpi-value">
                  {metrics.w7Count}
                </p>
              </div>
              <div className="royal-kpi-bar" />
            </div>

            {canViewCosts && (
              <div className="royal-kpi-card royal-kpi-blue">
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                      مستحق خلال 30 يوماً
                    </p>
                    <CalendarClock className="w-5 h-5 royal-kpi-icon shrink-0" />
                  </div>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums royal-kpi-value">
                    {formatMoney(metrics.m30Amount)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--app-muted)]">{currency}</p>
                </div>
                <div className="royal-kpi-bar" />
              </div>
            )}
          </div>

          <div className={`grid grid-cols-1 ${canViewCosts ? 'sm:grid-cols-2' : 'sm:grid-cols-1'} gap-4`}>
            {canViewCosts && (
              <div className="royal-kpi-card royal-kpi-blue">
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                      المدفوعات المعتمدة من المالك
                    </p>
                    <Receipt className="w-5 h-5 royal-kpi-icon shrink-0" />
                  </div>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums royal-kpi-value">
                    {formatMoney(metrics.totalPaymentsAmount)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--app-muted)] font-mono tabular-nums">
                    {currency} · {metrics.paymentsCount} دفعة معتمدة
                    {metrics.unapprovedPaymentsCount > 0
                      ? ` (${metrics.unapprovedPaymentsCount} بانتظار الاعتماد)`
                      : ''}
                  </p>
                </div>
                <div className="royal-kpi-bar" />
              </div>
            )}

            <div
              className={`royal-kpi-card ${
                metrics.pendingTasksCount > 0 ? 'royal-kpi-red' : 'royal-kpi-green'
              }`}
            >
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                    المهام الجارية والمعلقة
                  </p>
                  <ListTodo className="w-5 h-5 royal-kpi-icon shrink-0" />
                </div>
                <p className="mt-2 text-3xl font-bold font-mono tabular-nums royal-kpi-value">
                  {metrics.pendingTasksCount}
                </p>
                <p className="mt-1 text-xs text-[var(--app-muted)] font-mono tabular-nums">
                  {metrics.pendingJointCount} مهام موزعة · {metrics.pendingProjectCount} مهام مشاريع
                </p>
              </div>
              <div className="royal-kpi-bar" />
            </div>
          </div>

          {((!canAccessView || canAccessView('app-workspace')) || canViewCosts) && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {(!canAccessView || canAccessView('app-workspace')) && (
                <section className={`${canViewCosts ? 'lg:col-span-7' : 'lg:col-span-12'} card-2027 p-6`}>
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                    <div>
                      <h2 className="text-base font-bold">مؤشر جاهزية تطبيق 4B ونسبة الاستلام</h2>
                      <p className="text-xs text-[var(--app-muted)] mt-0.5">
                        {companySettings.projects
                          .map((p) => (typeof p === 'string' ? p : p.name || p.code))
                          .filter(Boolean)
                          .join(' · ') || 'المشروع والتسليمات المسجلة بقاعدة البيانات'}
                      </p>
                    </div>
                  </div>

                  {appStats.length === 0 ? (
                    <p className="text-sm text-[var(--app-muted)] py-8 text-center">لا توجد بيانات مشروع مسجلة بعد.</p>
                  ) : (
                    <div className="space-y-4">
                      {appStats.map(({ app, total, done, inProg, revision, notStarted, pct }) => {
                        const doneW = total ? (done / total) * 100 : 0;
                        const progW = total ? (inProg / total) * 100 : 0;
                        const revW = total ? (revision / total) * 100 : 0;
                        return (
                          <button
                            key={app.id}
                            type="button"
                            disabled={canAccessView ? !canAccessView('app-workspace') : false}
                            onClick={() => onSelectApp(app.id)}
                            className="w-full text-right p-4 rounded-xl border border-[var(--app-border)] hover:border-[var(--app-accent)] hover:bg-[var(--app-surface-2)]/60 transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center justify-between gap-4 mb-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-sm font-bold truncate">{app.name}</span>
                                <span className="text-xs text-[var(--app-muted)]">·</span>
                                <span className="text-xs text-[var(--app-muted)]">{app.status || 'لم يبدأ'}</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs text-[var(--app-muted)] font-mono tabular-nums">
                                  {done}/{total} مستلم
                                </span>
                                <span className="text-sm font-bold font-mono tabular-nums text-[var(--app-accent)]">
                                  {pct}%
                                </span>
                                <ArrowLeft className="w-3.5 h-3.5 text-[var(--app-muted)]" />
                              </div>
                            </div>
                            <div className="h-3 w-full bg-[var(--app-surface-2)] rounded-md overflow-hidden flex">
                              {doneW > 0 && <div style={{ width: `${doneW}%` }} className="bg-emerald-600 h-full" />}
                              {progW > 0 && <div style={{ width: `${progW}%` }} className="bg-amber-500 h-full" />}
                              {revW > 0 && <div style={{ width: `${revW}%` }} className="bg-red-500 h-full" />}
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[var(--app-muted)] tabular-nums">
                              <span>تم الاستلام: {done}</span>
                              <span>جاري: {inProg}</span>
                              <span>تعديل: {revision}</span>
                              <span>لم يبدأ: {notStarted}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {canViewCosts && (
                <section
                  className={`${
                    !canAccessView || canAccessView('app-workspace') ? 'lg:col-span-5' : 'lg:col-span-12'
                  } card-2027 p-6 flex flex-col justify-between`}
                >
                  <div>
                    <h2 className="text-base font-bold">توزيع الالتزامات المسجلة حسب الفئة</h2>
                    <p className="text-xs text-[var(--app-muted)] mt-0.5">إجمالي مبالغ البنود ذات تواريخ الاستحقاق</p>
                  </div>

                  {categoryBreakdown.items.length === 0 ? (
                    <p className="text-sm text-[var(--app-muted)] py-10 text-center">
                      أضف مبالغ وتواريخ استحقاق في الجداول لعرض التوزيع المالي.
                    </p>
                  ) : (
                    <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
                      <div className="relative w-36 h-36 shrink-0">
                        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                          <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="16" />
                          {categoryBreakdown.items.map((item) => {
                            const strokeDash = (item.pct / 100) * circumference;
                            const offset = -(cumulativePct / 100) * circumference;
                            cumulativePct += item.pct;
                            return (
                              <circle
                                key={item.cat}
                                cx="70"
                                cy="70"
                                r={radius}
                                fill="none"
                                stroke={item.color}
                                strokeWidth="16"
                                strokeDasharray={`${strokeDash} ${circumference}`}
                                strokeDashoffset={offset}
                              />
                            );
                          })}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                          <span className="text-[11px] text-[var(--app-muted)]">الإجمالي</span>
                          <span className="text-sm font-bold font-mono tabular-nums">
                            {formatMoney(categoryBreakdown.total)}
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 w-full space-y-3">
                        {categoryBreakdown.items.map((item) => (
                          <div key={item.cat} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="w-2.5 h-2.5 rounded-xs inline-block"
                                  style={{ backgroundColor: item.color }}
                                />
                                {item.cat} ({item.count})
                              </span>
                              <span className="font-mono tabular-nums font-bold">
                                {formatMoney(item.amount)} {currency}
                              </span>
                            </div>
                            <div className="h-1.5 bg-[var(--app-surface-2)] rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${item.pct}%`, backgroundColor: item.color }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-[var(--app-border)] flex items-center justify-between text-xs text-[var(--app-muted)]">
                    <span>إجمالي البنود المجدولة</span>
                    <span className="font-mono tabular-nums font-semibold">{scopedDueRows.length} بند</span>
                  </div>
                </section>
              )}
            </div>
          )}

          {(!canAccessView || canAccessView('marketing')) && mktProgress.length > 0 && (
            <section className="card-2027 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--app-accent)]" />
                  <h3 className="text-sm font-bold">تقرير تقدم الحملات والمشاريع</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateView?.('marketing')}
                  className="text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                >
                  فتح تقارير التسويق ←
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {mktProgress.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{item.appName}</span>
                      <span className="text-sm font-extrabold font-mono text-[var(--app-accent)]">
                        {item.progressPct}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[var(--app-surface)] rounded-full overflow-hidden">
                      <div className="h-full bg-[var(--app-accent)]" style={{ width: `${item.progressPct}%` }} />
                    </div>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      {item.currentStage} · {item.publishedCount} مادة منشورة · {item.leadsCount} عميل
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {sectionMode === 'alerts' && (
        <>

          {(unrunBackupJobs.length > 0 || pendingScheduledPayments.length > 0) && (
            <div className="space-y-3">
              {unrunBackupJobs.length > 0 && (
                <div className="card-2027 p-4 border-red-500/40 bg-red-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-red-600 text-white shrink-0 mt-0.5">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-red-600 dark:text-red-400">
                        مهام نسخ احتياطي لم تُشغّل ({unrunBackupJobs.length} مهام)
                      </h3>
                      <p className="text-xs text-[var(--app-muted)] mt-1">
                        يلزم مراجعة وجدولة النسخ الاحتياطي للأنظمة الحرجة.
                      </p>
                    </div>
                  </div>
                  {(!canAccessView || canAccessView('eco-infra')) && (
                    <button
                      type="button"
                      onClick={() => onNavigateView?.('eco-infra')}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white whitespace-nowrap cursor-pointer"
                    >
                      مراجعة خطة الباك أب ←
                    </button>
                  )}
                </div>
              )}

              {pendingScheduledPayments.length > 0 && (
                <div className="card-2027 p-4 border-amber-500/40 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-amber-500 text-white shrink-0 mt-0.5">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-amber-700 dark:text-amber-400">
                        دفعات مجدولة بانتظار تحديد الاستحقاق ({pendingScheduledPayments.length})
                      </h3>
                      <p className="text-xs text-[var(--app-muted)] mt-1">
                        {pendingScheduledPayments.map((p) => p.title).join(' · ')}
                      </p>
                    </div>
                  </div>
                  {(!canAccessView || canAccessView('eco-finance')) && (
                    <button
                      type="button"
                      onClick={() => onNavigateView?.('eco-finance')}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border border-amber-500/40 bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 whitespace-nowrap cursor-pointer"
                    >
                      مراجعة جدول الدفعات ←
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <section className="card-2027 overflow-hidden">
            <div className="p-5 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                    alertCounts.overdue > 0
                      ? 'bg-red-500/12 border-red-500/35 text-red-600 dark:text-red-400'
                      : alertCounts.near > 0
                        ? 'bg-amber-500/12 border-amber-500/35 text-amber-600 dark:text-amber-400'
                        : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold">تنبيهات المهام القريبة والمتأخرة عن تاريخ الاستحقاق</h2>
                  <p className="text-xs text-[var(--app-muted)] mt-0.5 font-mono tabular-nums">
                    <span className={alertCounts.overdue > 0 ? 'text-red-600 dark:text-red-400 font-bold' : ''}>
                      {alertCounts.overdue} متأخرة
                    </span>
                    {' · '}
                    <span className={alertCounts.near > 0 ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}>
                      {alertCounts.near} قريبة خلال {formatDaysWindowLabel(alertLeadDays)}
                    </span>
                    {' · '}
                    <span>{alertCounts.total} إجمالي المهام المجدولة</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="ui-tab-bar">
                  {[
                    { id: 'urgent', label: `العاجلة (${alertCounts.urgent})` },
                    { id: 'overdue', label: `متأخرة (${alertCounts.overdue})` },
                    { id: 'near', label: `قريبة الاستحقاق (${alertCounts.near})` },
                    { id: 'all', label: `الكل (${alertCounts.total})` },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAlertFilter(opt.id as any)}
                      className={`ui-tab-btn ${alertFilter === opt.id ? 'ui-tab-btn-active' : ''}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                    <span>ضبط التنبيهات ({alertLeadDays} أيام)</span>
                    {emailSettings.enabled && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 border-r border-[var(--app-border)] pr-2 mr-0.5">
                        <Mail className="w-3 h-3" />
                        <span>بريد يومي</span>
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 space-y-2.5">
              {filteredTaskAlerts.length === 0 ? (
                <div className="py-8 text-center text-sm text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>لا توجد مهام متأخرة أو قريبة الاستحقاق ضمن هذا الفلتر.</span>
                </div>
              ) : (
                filteredTaskAlerts.map((item) => {
                  const isOverdue = item.urgency === 'overdue';
                  const isNear = item.urgency === 'near';
                  return (
                    <div
                      key={`${item.source}-${item.id}`}
                      onClick={() =>
                        setInspectedItem({
                          title: item.title,
                          subtitle: `${item.sourceLabel} · ${item.category}`,
                          statusLabel: formatCountdown(item.days_left),
                          statusTone: isOverdue ? 'bad' : isNear ? 'warn' : 'ok',
                          fields: [
                            { label: 'المصدر', value: item.sourceLabel },
                            { label: 'التصنيف', value: item.category },
                            { label: 'المسؤول', value: item.owner },
                            { label: 'الحالة الحالية', value: item.statusLabel },
                            { label: 'تاريخ الاستحقاق', value: item.due_date, dir: 'ltr' },
                            { label: 'العد التنازلي', value: formatCountdown(item.days_left) },
                          ],
                        })
                      }
                      className={`rounded-lg border p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isOverdue
                          ? 'bg-red-500/10 border-red-400/50'
                          : isNear
                            ? 'bg-amber-500/10 border-amber-400/40'
                            : 'bg-[var(--app-surface-2)]/40 border-[var(--app-border)] hover:bg-[var(--app-surface-2)]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`mt-0.5 shrink-0 ${
                            isOverdue
                              ? 'text-red-600 dark:text-red-400'
                              : isNear
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-[var(--app-muted)]'
                          }`}
                        >
                          {isOverdue ? (
                            <AlertTriangle className="w-5 h-5" />
                          ) : isNear ? (
                            <BellRing className="w-5 h-5" />
                          ) : (
                            <Clock className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--app-muted)]">
                            <span className="font-bold text-[var(--app-accent)]">{item.sourceLabel}</span>
                            <span>·</span>
                            <span>{item.category}</span>
                            <span>·</span>
                            <span>{item.statusLabel}</span>
                          </div>
                          <p className="text-sm font-bold leading-snug">{item.title}</p>
                          <p className="text-xs text-[var(--app-muted)]">المسؤول: {item.owner}</p>
                        </div>
                      </div>

                      <div
                        className="flex items-center justify-between md:justify-end gap-3 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div>
                          <p className="text-xs font-bold font-mono tabular-nums">
                            {formatCountdown(item.days_left)}
                          </p>
                          <p className="text-xs font-mono tabular-nums mt-0.5 text-[var(--app-muted)]" dir="ltr">
                            {item.due_date}
                          </p>
                        </div>
                        {item.source === 'task' && canEdit && (
                          <button
                            type="button"
                            onClick={() => handleCompleteTaskAlert(item.id)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-emerald-500/40 bg-[var(--app-surface)] hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 cursor-pointer"
                          >
                            تحديد كمكتمل
                          </button>
                        )}
                        {item.source === 'deliverable' && item.appId && (!canAccessView || canAccessView('app-workspace')) && (
                          <button
                            type="button"
                            onClick={() => onSelectApp(item.appId!)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] cursor-pointer"
                          >
                            عرض المشروع
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="card-2027 overflow-hidden">
            <div className="p-5 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">جدول الاستحقاقات والتنبيهات</h2>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  {canSeeItDues
                    ? 'مجمع تلقائياً من الاشتراكات والدومينات والالتزامات المصرح بها'
                    : 'مجمع تلقائياً من الالتزامات والمواعيد المصرح بها لحسابك'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="ui-tab-bar">
                  <button
                    type="button"
                    onClick={() => setDuesLayout('cards')}
                    className={`ui-tab-btn ${duesLayout === 'cards' ? 'ui-tab-btn-active' : ''}`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>بطاقات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuesLayout('table')}
                    className={`ui-tab-btn ${duesLayout === 'table' ? 'ui-tab-btn-active' : ''}`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>جدول</span>
                  </button>
                </div>

                <div className="ui-tab-bar">
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'bad', label: 'متأخر' },
                    { id: 'warn', label: 'قريب' },
                    { id: 'ok', label: 'سليم' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStatusFilter(opt.id as any)}
                      className={`ui-tab-btn ${statusFilter === opt.id ? 'ui-tab-btn-active' : ''}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="تصفية حسب الفئة"
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                >
                  <option value="all">كل الفئات</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                {canExport && (
                  <button
                    type="button"
                    onClick={handleExportDue}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تصدير CSV</span>
                  </button>
                )}
              </div>
            </div>

            {duesLayout === 'cards' ? (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredDue.length === 0 ? (
                  <p className="col-span-full py-8 text-center text-xs text-[var(--app-muted)]">
                    لا توجد استحقاقات مسجلة حالياً.
                  </p>
                ) : (
                  filteredDue.map((row, idx) => {
                    const st = getDueStatus(row.days_left, alertLeadDays);
                    return (
                      <button
                        key={`${row.cat}-${row.item}-${idx}`}
                        type="button"
                        onClick={() =>
                          setInspectedItem({
                            title: row.item,
                            subtitle: row.cat,
                            statusLabel: st?.label,
                            statusTone: st?.tone === 'bad' ? 'bad' : st?.tone === 'warn' ? 'warn' : 'ok',
                            fields: [
                              { label: 'الفئة', value: row.cat },
                              { label: 'البند', value: row.item },
                              ...(canViewCosts
                                ? [{ label: 'المبلغ', value: row.amount == null ? '—' : `${formatMoney(row.amount)} ${currency}` }]
                                : []),
                              { label: 'تاريخ الاستحقاق', value: row.due_date, dir: 'ltr' as const },
                              { label: 'الأيام المتبقية', value: String(row.days_left), dir: 'ltr' as const },
                            ],
                          })
                        }
                        className="card-2027 card-2027-interactive p-4 text-right space-y-2 cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--app-muted)]">{row.cat}</span>
                          <span className="font-bold">{st?.label}</span>
                        </div>
                        <p className="text-sm font-bold leading-snug">{row.item}</p>
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums pt-1 border-t border-[var(--app-border)]">
                          <span dir="ltr">{row.due_date}</span>
                          {canViewCosts && (
                            <span className="font-bold">
                              {row.amount == null ? '—' : `${formatMoney(row.amount)} ${currency}`}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse ui-table-compact">
                  <thead>
                    <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                      <th className="text-right">الفئة</th>
                      <th className="text-right">البند</th>
                      {canViewCosts && <th className="text-right">المبلغ ({currency})</th>}
                      <th className="text-right">تاريخ الاستحقاق</th>
                      <th className="text-right">الأيام المتبقية</th>
                      <th className="text-right">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {filteredDue.length === 0 ? (
                      <tr>
                        <td colSpan={canViewCosts ? 6 : 5} className="py-10 text-center text-sm text-[var(--app-muted)]">
                          لا توجد استحقاقات مطابقة للتصفية الحالية.
                        </td>
                      </tr>
                    ) : (
                      filteredDue.map((row, idx) => {
                        const st = getDueStatus(row.days_left, alertLeadDays);
                        return (
                          <tr
                            key={`${row.cat}-${row.item}-${idx}`}
                            onClick={() =>
                              setInspectedItem({
                                title: row.item,
                                subtitle: row.cat,
                                statusLabel: st?.label,
                                statusTone: st?.tone === 'bad' ? 'bad' : st?.tone === 'warn' ? 'warn' : 'ok',
                                fields: [
                                  { label: 'الفئة', value: row.cat },
                                  { label: 'البند', value: row.item },
                                  ...(canViewCosts
                                    ? [{ label: 'المبلغ', value: row.amount == null ? '—' : `${formatMoney(row.amount)} ${currency}` }]
                                    : []),
                                  { label: 'تاريخ الاستحقاق', value: row.due_date, dir: 'ltr' as const },
                                  { label: 'الأيام المتبقية', value: String(row.days_left), dir: 'ltr' as const },
                                ],
                              })
                            }
                            className="cursor-pointer hover:bg-[var(--app-surface-2)]/60 transition-colors"
                          >
                            <td className="text-[var(--app-muted)]">{row.cat}</td>
                            <td className="font-bold">{row.item}</td>
                            {canViewCosts && (
                              <td className="font-bold font-mono tabular-nums">
                                {row.amount == null ? '—' : formatMoney(row.amount)}
                              </td>
                            )}
                            <td className="font-mono tabular-nums" dir="ltr">{row.due_date}</td>
                            <td className="font-mono tabular-nums font-bold" dir="ltr">{row.days_left}</td>
                            <td className="font-bold">{st?.label}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {sectionMode === 'charts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className={`${canViewCosts ? 'lg:col-span-7' : 'lg:col-span-12'} card-2027 p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-bold">مؤشر جاهزية المشاريع والتطبيقات ونسبة الاستلام</h2>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  {companySettings.projects
                    .map((p) => (typeof p === 'string' ? p : p.name || p.code))
                    .filter(Boolean)
                    .join(' · ') || 'المشاريع والتسليمات المسجلة بقاعدة البيانات'}
                </p>
              </div>
            </div>

            {appStats.length === 0 ? (
              <p className="text-sm text-[var(--app-muted)] py-8 text-center">لا توجد مشاريع أو تطبيقات مسجلة بعد.</p>
            ) : (
              <div className="space-y-4">
                {appStats.map(({ app, total, done, inProg, revision, notStarted, pct }) => {
                  const doneW = total ? (done / total) * 100 : 0;
                  const progW = total ? (inProg / total) * 100 : 0;
                  const revW = total ? (revision / total) * 100 : 0;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      disabled={canAccessView ? !canAccessView('app-workspace') : false}
                      onClick={() => onSelectApp(app.id)}
                      className="w-full text-right p-4 rounded-xl border border-[var(--app-border)] hover:border-[var(--app-accent)] hover:bg-[var(--app-surface-2)]/60 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-4 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-bold truncate">{app.name}</span>
                          <span className="text-xs text-[var(--app-muted)]">·</span>
                          <span className="text-xs text-[var(--app-muted)]">{app.status || 'لم يبدأ'}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-[var(--app-muted)] font-mono tabular-nums">
                            {done}/{total} مستلم
                          </span>
                          <span className="text-sm font-bold font-mono tabular-nums text-[var(--app-accent)]">
                            {pct}%
                          </span>
                          <ArrowLeft className="w-3.5 h-3.5 text-[var(--app-muted)]" />
                        </div>
                      </div>
                      <div className="h-3 w-full bg-[var(--app-surface-2)] rounded-md overflow-hidden flex">
                        {doneW > 0 && <div style={{ width: `${doneW}%` }} className="bg-emerald-600 h-full" />}
                        {progW > 0 && <div style={{ width: `${progW}%` }} className="bg-amber-500 h-full" />}
                        {revW > 0 && <div style={{ width: `${revW}%` }} className="bg-red-500 h-full" />}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[var(--app-muted)] tabular-nums">
                        <span>تم الاستلام: {done}</span>
                        <span>جاري: {inProg}</span>
                        <span>تعديل: {revision}</span>
                        <span>لم يبدأ: {notStarted}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {canViewCosts && (
            <section className="lg:col-span-5 card-2027 p-6 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-bold">توزيع الالتزامات المسجلة حسب الفئة</h2>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">إجمالي مبالغ البنود ذات تواريخ الاستحقاق</p>
              </div>

              {categoryBreakdown.items.length === 0 ? (
                <p className="text-sm text-[var(--app-muted)] py-10 text-center">
                  أضف مبالغ وتواريخ استحقاق في الجداول لعرض التوزيع المالي.
                </p>
              ) : (
                <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
                  <div className="relative w-36 h-36 shrink-0">
                    <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                      <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="16" />
                      {categoryBreakdown.items.map((item) => {
                        const strokeDash = (item.pct / 100) * circumference;
                        const offset = -(cumulativePct / 100) * circumference;
                        cumulativePct += item.pct;
                        return (
                          <circle
                            key={item.cat}
                            cx="70"
                            cy="70"
                            r={radius}
                            fill="none"
                            stroke={item.color}
                            strokeWidth="16"
                            strokeDasharray={`${strokeDash} ${circumference}`}
                            strokeDashoffset={offset}
                          />
                        );
                      })}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[11px] text-[var(--app-muted)]">الإجمالي</span>
                      <span className="text-sm font-bold font-mono tabular-nums">
                        {formatMoney(categoryBreakdown.total)}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 w-full space-y-3">
                    {categoryBreakdown.items.map((item) => (
                      <div key={item.cat} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="w-2.5 h-2.5 rounded-xs inline-block"
                              style={{ backgroundColor: item.color }}
                            />
                            {item.cat} ({item.count})
                          </span>
                          <span className="font-mono tabular-nums font-bold">
                            {formatMoney(item.amount)} {currency}
                          </span>
                        </div>
                        <div className="h-1.5 bg-[var(--app-surface-2)] rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${item.pct}%`, backgroundColor: item.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[var(--app-border)] flex items-center justify-between text-xs text-[var(--app-muted)]">
                <span>إجمالي البنود المجدولة</span>
                <span className="font-mono tabular-nums font-semibold">{scopedDueRows.length} بند</span>
              </div>
            </section>
          )}
        </div>
      )}

      <RowInspectorModal
        open={Boolean(inspectedItem)}
        onClose={() => setInspectedItem(null)}
        title={inspectedItem?.title || ''}
        subtitle={inspectedItem?.subtitle}
        statusLabel={inspectedItem?.statusLabel}
        statusTone={inspectedItem?.statusTone}
        fields={inspectedItem?.fields || []}
      />
    </div>
  );
};
