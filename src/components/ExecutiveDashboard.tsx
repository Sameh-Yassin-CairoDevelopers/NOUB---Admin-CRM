import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  LayoutGrid,
  List,
  ListTodo,
  Mail,
  Receipt,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
  Plus,
  Minus,
  HelpCircle,
} from 'lucide-react';
import { MESHAWIR_MILESTONES, type ProjectTaskItem } from '../data/meshawirMasterData';
import { Questions100View } from './Questions100View';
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
  getMarketingAppProgressLocal,
  getTaskAssignmentsLocal,
  listDueRows,
  listTableRows,
  loadBackupJobs,
  loadDecisionsLog,
  loadMarketingAppProgress,
  loadMeshawirTasks,
  loadPaymentSchedule,
  loadTaskAssignments,
  normalizeUnifiedTaskStatus,
  updateMeshawirTaskStatus,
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
  DecisionRecord,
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
  onOpenSettings,
  onNavigateView,
}) => {
  const isSamehUser = currentUser?.id === 'acc-admin';
  const [dueRows, setDueRows] = useState<DueRow[]>([]);
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [domains, setDomains] = useState<AnyRecord[]>([]);
  const [payments, setPayments] = useState<AnyRecord[]>([]);
  const [meshawirTasks, setMeshawirTasks] = useState<ProjectTaskItem[]>([]);
  const [taskAssignments, setTaskAssignments] = useState<TaskAssignmentRecord[]>(() =>
    getTaskAssignmentsLocal()
  );
  const [mktProgress, setMktProgress] = useState<MarketingAppProgressRecord[]>(() =>
    getMarketingAppProgressLocal()
  );
  const [backupJobs, setBackupJobs] = useState<BackupJobRecord[]>([]);
  const [paymentSchedule, setPaymentSchedule] = useState<PaymentScheduleRecord[]>([]);
  const [decisionsLog, setDecisionsLog] = useState<DecisionRecord[]>([]);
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
  const [showQuestionsCollapse, setShowQuestionsCollapse] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [dueData, appsData, dlData, domainsData, paymentsData, mTasksData, assignData, mktProgData, bJobsData, pSchedData, decLogData] =
        await Promise.all([
          listDueRows(),
          listTableRows('apps'),
          listTableRows('deliverables'),
          listTableRows('domains'),
          listTableRows('payments'),
          loadMeshawirTasks(),
          loadTaskAssignments(),
          loadMarketingAppProgress(),
          loadBackupJobs(),
          loadPaymentSchedule(),
          loadDecisionsLog(),
        ]);
      setDueRows(dueData);
      setApps(appsData as AppRecord[]);
      setDeliverables(dlData as DeliverableRecord[]);
      setDomains(domainsData);
      setPayments(paymentsData);
      setMeshawirTasks(mTasksData);
      setTaskAssignments(assignData);
      setMktProgress(mktProgData);
      setBackupJobs(bJobsData);
      setPaymentSchedule(pSchedData);
      setDecisionsLog(decLogData);
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل بيانات الملخص.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchEmailServiceStatus();
  }, []);

  const metrics = useMemo(() => {
    const late = dueRows.filter((r) => r.days_left < 0);
    const wNear = dueRows.filter((r) => r.days_left >= 0 && r.days_left <= alertLeadDays);
    const m30 = dueRows.filter((r) => r.days_left >= 0 && r.days_left <= 30);
    const sum = (list: DueRow[]) => list.reduce((acc, r) => acc + Number(r.amount || 0), 0);

    const activeDomains = domains.filter((d) => {
      const left = daysLeft(d.due_date);
      return left === null || left >= 0;
    });
    const activeDomainEntriesOnly = activeDomains.filter((d) => d.kind === 'دومين').length;
    const totalPaymentsAmount = payments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const visibleMeshawirTasks = meshawirTasks.filter(
      (t) => isSamehUser || (!t.assigned_to?.includes('سامح فقط') && t.id !== 't-14' && t.id !== 't-15')
    );
    const pendingMeshawirCount = visibleMeshawirTasks.filter(
      (t) => normalizeUnifiedTaskStatus(t.status) !== 'مكتمل'
    ).length;
    const pendingJointCount = taskAssignments.filter(
      (t) => normalizeUnifiedTaskStatus(t.status) !== 'مكتمل'
    ).length;
    const pendingTasksCount = pendingMeshawirCount + pendingJointCount;

    return {
      lateCount: late.length,
      lateAmount: sum(late),
      w7Count: wNear.length,
      m30Amount: sum(m30),
      activeDomainsCount: activeDomains.length,
      totalDomainsCount: domains.length,
      activeDomainEntriesOnly,
      totalPaymentsAmount,
      paymentsCount: payments.length,
      pendingTasksCount,
      pendingMeshawirCount,
      pendingJointCount,
    };
  }, [dueRows, domains, payments, meshawirTasks, taskAssignments, alertLeadDays, isSamehUser]);

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { amount: number; count: number }> = {};
    dueRows.forEach((r) => {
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
  }, [dueRows]);

  const appStats = useMemo(() => {
    return apps.map((app) => {
      const items = deliverables.filter((d) => d.app_id === app.id);
      const done = items.filter((d) => d.status === 'تم الاستلام').length;
      const inProg = items.filter((d) => d.status === 'قيد التنفيذ').length;
      const revision = items.filter((d) => d.status === 'يحتاج تعديل').length;
      const notStarted = items.length - done - inProg - revision;
      const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;
      return { app, total: items.length, done, inProg, revision, notStarted, pct };
    });
  }, [apps, deliverables]);

  const categories = useMemo(
    () => Array.from(new Set(dueRows.map((r) => r.cat))).filter(Boolean),
    [dueRows]
  );

  const filteredDue = useMemo(() => {
    return dueRows.filter((r) => {
      if (catFilter !== 'all' && r.cat !== catFilter) return false;
      if (statusFilter === 'all') return true;
      const st = getDueStatus(r.days_left, alertLeadDays);
      return st?.tone === statusFilter;
    });
  }, [dueRows, statusFilter, catFilter, alertLeadDays]);

  const appNameById = useMemo(() => new Map(apps.map((a) => [a.id, a.name])), [apps]);

  const taskAlerts = useMemo(() => {
    type AlertItem = {
      id: string;
      source: 'task' | 'milestone' | 'deliverable';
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

    meshawirTasks.forEach((t) => {
      if (!isSamehUser && (t.assigned_to?.includes('سامح فقط') || t.id === 't-14' || t.id === 't-15')) return;
      const normalizedStatus = normalizeUnifiedTaskStatus(t.status);
      if (normalizedStatus === 'مكتمل' || normalizedStatus === 'ملغي' || !t.due_date) return;
      const left = daysLeft(t.due_date);
      if (left === null) return;
      items.push({
        id: t.id,
        source: 'task',
        sourceLabel: `مهمة #${t.task_number}`,
        title: t.title,
        category: t.category,
        owner: t.assigned_to,
        statusLabel: normalizedStatus,
        due_date: t.due_date,
        days_left: left,
        urgency: classify(left),
        isHighPriority: t.priority === 'عالية' || t.priority === 'حرجة',
      });
    });

    MESHAWIR_MILESTONES.forEach((m) => {
      if (m.completion_percentage >= 100 || !m.target_date) return;
      const left = daysLeft(m.target_date);
      if (left === null) return;
      items.push({
        id: m.id,
        source: 'milestone',
        sourceLabel: `مرحلة ${m.phase_code}`,
        title: m.title,
        category: 'خطة تسليم 4B',
        owner: m.sign_off_by,
        statusLabel: `${m.status} (${m.completion_percentage}%)`,
        due_date: m.target_date,
        days_left: left,
        urgency: classify(left),
      });
    });

    deliverables.forEach((d) => {
      if (d.status === 'تم الاستلام' || !d.end_date) return;
      const left = daysLeft(d.end_date);
      if (left === null) return;
      items.push({
        id: d.id,
        source: 'deliverable',
        sourceLabel: appNameById.get(d.app_id) || 'تسليم تطبيق',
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
  }, [meshawirTasks, deliverables, appNameById, alertLeadDays, isSamehUser]);

  const samehPersonalPriorities = useMemo(
    () =>
      isSamehUser
        ? meshawirTasks.filter(
            (t) => t.assigned_to?.includes('سامح فقط') || t.id === 't-14' || t.id === 't-15'
          )
        : [],
    [isSamehUser, meshawirTasks]
  );

  const handleTogglePersonalPriority = async (task: ProjectTaskItem) => {
    const isDone = normalizeUnifiedTaskStatus(task.status) === 'مكتمل';
    const nextStatus = isDone ? 'لم يبدأ' : 'مكتمل';
    const updated = await updateMeshawirTaskStatus(task.id, nextStatus);
    setMeshawirTasks(updated);
  };

  const unrunBackupJobs = useMemo(
    () => backupJobs.filter((b) => b.last_status === 'never_run'),
    [backupJobs]
  );

  const pendingQuarterlyPayments = useMemo(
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
      isHighPriority: t.isHighPriority || t.source === 'milestone',
    }));

    dueRows.forEach((r, idx) => {
      const urgency: CriticalDigestItem['urgency'] =
        r.days_left < 0 ? 'overdue' : r.days_left <= alertLeadDays ? 'near' : 'scheduled';
      candidates.push({
        id: `due-${idx}-${r.item}`,
        sourceLabel: r.cat,
        title: r.item,
        category: `التزام مالي · ${r.cat}`,
        owner: 'الإدارة المالية / التقنية',
        statusLabel:
          canViewCosts && r.amount != null ? `${formatMoney(r.amount)} ج.م` : 'مستحق',
        dueDate: r.due_date,
        daysLeft: r.days_left,
        urgency,
        isHighPriority: r.days_left < 0 || Number(r.amount || 0) >= 10000,
      });
    });

    return candidates.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [taskAlerts, dueRows, alertLeadDays, canViewCosts]);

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
    const updated = await updateMeshawirTaskStatus(taskId, 'مكتمل');
    setMeshawirTasks(updated);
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
        ? ['الفئة', 'البند', 'المبلغ (ج.م)', 'تاريخ الاستحقاق', 'الأيام المتبقية', 'الحالة']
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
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
          onClick={fetchData}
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

  return (
    <div className="space-y-6">
      {/* CRITICAL OPERATIONAL BANNERS: BACKUP & WE SCHEDULE & DECISIONS */}
      <div className="space-y-3">
        {unrunBackupJobs.length > 0 && (
          <div className="card-2027 p-4 border-r-4 border-r-red-600 bg-red-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-red-600 text-white shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-red-600 dark:text-red-400">
                  تنبيه أمان وتشغيل حرج: مهام النسخ الاحتياطي (Backup Jobs) لم يتم تشغيلها قط ({unrunBackupJobs.length} مهام never_run)
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-1">
                  قواعد البيانات الأساسية ولقطات التخزين السحابي بحاجة لتفعيل الجدولة اليومية الآلية (Automated PG Dumps & Offsite S3/Cold Archive) فور استلام الخوادم.
                </p>
              </div>
            </div>
            {(!canAccessView || canAccessView('eco-infra')) && (
              <button
                type="button"
                onClick={() => onNavigateView?.('eco-infra')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white whitespace-nowrap self-start sm:self-center cursor-pointer transition-colors"
              >
                مراجعة خطة الباك أب ←
              </button>
            )}
          </div>
        )}

        {pendingQuarterlyPayments.length > 0 && (
          <div className="card-2027 p-4 border-r-4 border-r-amber-500 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-500 text-white shrink-0 mt-0.5">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-700 dark:text-amber-400">
                  دفعات ربع سنوية معلقة حتى التفعيل الرسمي ({pendingQuarterlyPayments.length} التزامات WE)
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-1">
                  {pendingQuarterlyPayments.map((p) => p.title).join(' · ')}
                  {canViewCosts && (
                    <span className="font-bold mr-1 text-[var(--app-text)]">
                      {' '}(إجمالي تقديري:{' '}
                      {formatMoney(
                        pendingQuarterlyPayments.reduce(
                          (acc, p) => acc + (p.installment_amount || 0),
                          0
                        )
                      )}{' '}
                      ج.م / ربع سنوي)
                    </span>
                  )}
                  {' — '}
                  تستحق الدفعة الأولى فور تفعيل الخط والربط السحابي مع المصرية للاتصالات.
                </p>
              </div>
            </div>
            {(!canAccessView || canAccessView('eco-finance')) && (
              <button
                type="button"
                onClick={() => onNavigateView?.('eco-finance')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold border border-amber-500/40 bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 whitespace-nowrap self-start sm:self-center cursor-pointer transition-colors"
              >
                جدول دفعات WE ←
              </button>
            )}
          </div>
        )}

        {pendingDecisionsReviewCount > 0 && (
          <div className="card-2027 p-4 border-r-4 border-r-blue-600 bg-blue-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-blue-600 text-white shrink-0 mt-0.5">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-blue-600 dark:text-blue-400">
                  سجل القرارات والأسئلة: {pendingDecisionsReviewCount} قرارات بحاجة لمراجعة وتأكيد إداري (needs_review)
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-1">
                  تتضمن استفسارات الفايبر وسعة الـ NVR (4TB) واعتمادات المطورين قبل الإغلاق النهائي.
                </p>
              </div>
            </div>
            {(!canAccessView || canAccessView('dash-alerts')) && (
              <button
                type="button"
                onClick={() => onNavigateView?.('dash-alerts')}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap self-start sm:self-center cursor-pointer transition-colors"
              >
                مراجعة الـ 36 قرار والأسئلة ←
              </button>
            )}
          </div>
        )}
      </div>

      {/* SECTION: OVERVIEW KPIs */}
      {sectionMode === 'overview' && (
        <>
          {isSamehUser && samehPersonalPriorities.length > 0 && (
            <section className="card-2027 p-5 border-r-4 border-r-amber-500 bg-amber-500/5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <h2 className="text-sm font-bold text-[var(--app-text)]">
                    أولوياتي اليوم — 29/11/2026 (خاصة بـ سامح ياسين — مسؤول التكنولوجيا)
                  </h2>
                </div>
                <span className="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-300">
                  {samehPersonalPriorities.filter((t) => normalizeUnifiedTaskStatus(t.status) !== 'مكتمل').length} معلقة من{' '}
                  {samehPersonalPriorities.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {samehPersonalPriorities.map((task, idx) => {
                  const isDone = normalizeUnifiedTaskStatus(task.status) === 'مكتمل';
                  return (
                    <div
                      key={task.id}
                      className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 transition-colors ${
                        isDone
                          ? 'border-emerald-500/35 bg-emerald-500/8'
                          : 'border-amber-400/45 bg-[var(--app-surface)]'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--app-muted)]">
                          <span className="font-bold text-amber-700 dark:text-amber-300">
                            أولوية #{idx + 1}
                          </span>
                          <span>·</span>
                          <span dir="ltr">{task.due_date || '2026-11-29'}</span>
                        </div>
                        <p
                          className={`text-xs sm:text-sm font-bold leading-snug ${
                            isDone ? 'line-through text-[var(--app-muted)]' : 'text-[var(--app-text)]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">
                          {task.description}
                        </p>
                      </div>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleTogglePersonalPriority(task)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            isDone
                              ? 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-muted)]'
                              : 'border-emerald-500/40 bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {isDone ? 'إعادة فتح' : 'تم التنفيذ'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              className={`card-2027 p-5 ${
                metrics.lateCount > 0 ? 'border-red-400/50 bg-red-500/8' : ''
              }`}
            >
              <p className="text-xs font-semibold text-[var(--app-muted)]">بنود متأخرة عن السداد</p>
              <p
                className={`mt-2 text-3xl font-bold font-mono tabular-nums ${
                  metrics.lateCount > 0 ? 'text-red-600 dark:text-red-400' : ''
                }`}
              >
                {metrics.lateCount}
              </p>
              <p className="mt-1 text-xs text-[var(--app-muted)]">تتطلب متابعة فورية</p>
            </div>

            {canViewCosts && (
              <div
                className={`card-2027 p-5 ${
                  metrics.lateCount > 0 ? 'border-red-400/50 bg-red-500/8' : ''
                }`}
              >
                <p className="text-xs font-semibold text-[var(--app-muted)]">إجمالي المبلغ المتأخر</p>
                <p
                  className={`mt-2 text-3xl font-bold font-mono tabular-nums ${
                    metrics.lateCount > 0 ? 'text-red-600 dark:text-red-400' : ''
                  }`}
                >
                  {formatMoney(metrics.lateAmount)}
                </p>
                <p className="mt-1 text-xs text-[var(--app-muted)]">جنيه مصري (ج.م)</p>
              </div>
            )}

            <div
              className={`card-2027 p-5 ${
                metrics.w7Count > 0 ? 'border-amber-400/50 bg-amber-500/8' : ''
              }`}
            >
              <p className="text-xs font-semibold text-[var(--app-muted)]">
                مستحق خلال {formatDaysWindowLabel(alertLeadDays)}
              </p>
              <p
                className={`mt-2 text-3xl font-bold font-mono tabular-nums ${
                  metrics.w7Count > 0 ? 'text-amber-600 dark:text-amber-400' : ''
                }`}
              >
                {metrics.w7Count}
              </p>
              <p className="mt-1 text-xs text-[var(--app-muted)]">بنود قريبة الاستحقاق</p>
            </div>

            {canViewCosts && (
              <div className="card-2027 p-5">
                <p className="text-xs font-semibold text-[var(--app-muted)]">مستحق خلال 30 يوماً</p>
                <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[var(--app-accent)]">
                  {formatMoney(metrics.m30Amount)}
                </p>
                <p className="mt-1 text-xs text-[var(--app-muted)]">جنيه مصري (ج.م)</p>
              </div>
            )}
          </div>

          {/* 3-column Operational & Financial KPIs */}
          <div className={`grid grid-cols-1 ${canViewCosts ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
            <div className="card-2027 p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--app-muted)]">الدومينات والاستضافة النشطة</p>
                <Globe className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
              </div>
              <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {metrics.activeDomainsCount}
              </p>
              <p className="mt-1 text-xs text-[var(--app-muted)] font-mono tabular-nums">
                من إجمالي {metrics.totalDomainsCount} مسجلة ({metrics.activeDomainEntriesOnly} نطاقات)
              </p>
            </div>

            {canViewCosts && (
              <div className="card-2027 p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--app-muted)]">إجمالي المدفوعات المسجلة</p>
                  <Receipt className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                </div>
                <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[var(--app-accent)]">
                  {formatMoney(metrics.totalPaymentsAmount)}
                </p>
                <p className="mt-1 text-xs text-[var(--app-muted)] font-mono tabular-nums">
                  ج.م · عبر {metrics.paymentsCount} عملية سداد
                </p>
              </div>
            )}

            <div
              className={`card-2027 p-5 ${
                metrics.pendingTasksCount > 0 ? 'border-amber-400/50 bg-amber-500/8' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--app-muted)]">عدد المهام المعلقة</p>
                <ListTodo className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              </div>
              <p
                className={`mt-2 text-3xl font-bold font-mono tabular-nums ${
                  metrics.pendingTasksCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {metrics.pendingTasksCount}
              </p>
              <p className="mt-1 text-xs text-[var(--app-muted)] font-mono tabular-nums">
                {metrics.pendingJointCount} مشتركة (لم يتم) · {metrics.pendingMeshawirCount} مشاوير معلقة
              </p>
            </div>
          </div>

          {/* Quick Jump Cards to Focused Sub-Screens */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(!canAccessView || canAccessView('dash-alerts')) && (
              <button
                type="button"
                onClick={() => onNavigateView?.('dash-alerts')}
                className="card-2027 card-2027-interactive p-5 text-right space-y-2 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-600 dark:text-red-400">
                    شاشة الاستحقاقات والتنبيهات
                  </span>
                  <ArrowLeft className="w-4 h-4 text-[var(--app-muted)]" />
                </div>
                <p className="text-lg font-bold tabular-nums">
                  {alertCounts.overdue} متأخرة · {alertCounts.near} قريبة
                </p>
                <p className="text-xs text-[var(--app-muted)]">
                  استعراض كافة التنبيهات الحرجة ومواعيد تجديد الدومينات والاتصالات.
                </p>
              </button>
            )}

            {(!canAccessView || canAccessView('dash-charts')) && (
              <button
                type="button"
                onClick={() => onNavigateView?.('dash-charts')}
                className="card-2027 card-2027-interactive p-5 text-right space-y-2 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--app-accent)]">
                    الرسوم البيانية وجاهزية التطبيقات الـ 3
                  </span>
                  <ArrowLeft className="w-4 h-4 text-[var(--app-muted)]" />
                </div>
                <p className="text-lg font-bold tabular-nums">{apps.length} تطبيقات رئيسية</p>
                <p className="text-xs text-[var(--app-muted)]">
                  مؤشرات استلام 4B الموحد و WIKALA و DARO وتوزيع الالتزامات.
                </p>
              </button>
            )}

            {(!canAccessView || canAccessView('task-routing')) && (
              <button
                type="button"
                onClick={() => onNavigateView?.('task-routing')}
                className="card-2027 card-2027-interactive p-5 text-right space-y-2 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    مهامي المشتركة وتوزيع المهام
                  </span>
                  <ArrowLeft className="w-4 h-4 text-[var(--app-muted)]" />
                </div>
                <p className="text-lg font-bold tabular-nums">
                  {taskAssignments.length} مهمة مشتركة
                </p>
                <p className="text-xs text-[var(--app-muted)]">
                  متابعة المهام المشتركة حسب كل شخص مع وصول الإشعارات الفورية لحسابات الفريق.
                </p>
              </button>
            )}
          </div>

          {/* Live Marketing Campaign Progress Strip for Abu Khaled / Sameh */}
          {(!canAccessView || canAccessView('marketing')) && (
            <section className="card-2027 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--app-accent)]" />
                  <h3 className="text-sm font-bold">
                    تقرير تقدم الدعاية والتسويق للتطبيقات الثلاثة (تحديث فريق محمد محسن — مسؤول التسويق والدعاية)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateView?.('marketing')}
                  className="text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                >
                  فتح تقارير الدعاية ←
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
                      <div
                        className="h-full bg-[var(--app-accent)]"
                        style={{ width: `${item.progressPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      {item.currentStage} · {item.publishedCount} مادة منشورة · {item.leadsCount} مسجل
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* SECTION: ALERTS & DUES */}
      {sectionMode === 'alerts' && (
        <>
          {/* Collapsible Approved Decisions Log inside Alerts View */}
          <div className="card-2027 overflow-hidden">
            <div className="p-4 border-b border-[var(--app-border)] flex items-center justify-between gap-3 bg-[var(--app-surface-2)]">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-[var(--app-accent)]" />
                <div>
                  <h3 className="text-sm font-bold">سجل القرارات المعتمدة (36 قراراً)</h3>
                  <p className="text-xs text-[var(--app-muted)]">
                    اضغط على زر الإضافة (+) لاستعراض وتصفية القرارات المعتمدة ومراجعة بنود التحقق.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQuestionsCollapse((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                {showQuestionsCollapse ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>{showQuestionsCollapse ? 'إخفاء السجل' : 'عرض سجل القرارات (+)'}</span>
              </button>
            </div>
            {showQuestionsCollapse && (
              <div className="p-4 border-t border-[var(--app-border)] bg-[var(--app-surface)]">
                <Questions100View canEdit={canEdit} canExport={canExport} />
              </div>
            )}
          </div>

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
                  <h2 className="text-base font-bold">
                    تنبيهات المهام القريبة والمتأخرة عن تاريخ الاستحقاق
                  </h2>
                  <p className="text-xs text-[var(--app-muted)] mt-0.5 font-mono tabular-nums">
                    <span className={alertCounts.overdue > 0 ? 'text-red-600 dark:text-red-400 font-bold' : ''}>
                      {alertCounts.overdue} مهام متأخرة (بالأحمر)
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
                <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-lg border border-[var(--app-border)]">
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
                      className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        alertFilter === opt.id
                          ? opt.id === 'overdue'
                            ? 'bg-red-700 text-white'
                            : 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs'
                          : opt.id === 'overdue' && alertCounts.overdue > 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                      }`}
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
                    title="ضبط عدد الأيام المسبقة والبريد اليومي من شاشة الإعدادات"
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
                            <span
                              className={`font-bold ${
                                isOverdue
                                  ? 'text-red-600 dark:text-red-400'
                                  : isNear
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-[var(--app-accent)]'
                              }`}
                            >
                              {item.sourceLabel}
                            </span>
                            <span>·</span>
                            <span>{item.category}</span>
                            <span>·</span>
                            <span>{item.statusLabel}</span>
                          </div>

                          <p
                            className={`text-sm font-bold leading-snug ${
                              isOverdue ? 'text-red-700 dark:text-red-300' : ''
                            }`}
                          >
                            {item.title}
                          </p>

                          <p className="text-xs text-[var(--app-muted)]">المسؤول: {item.owner}</p>
                        </div>
                      </div>

                      <div
                        className="flex items-center justify-between md:justify-end gap-3 shrink-0 pr-8 md:pr-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div>
                          <p
                            className={`text-xs font-bold font-mono tabular-nums flex items-center gap-1.5 ${
                              isOverdue
                                ? 'text-red-600 dark:text-red-400'
                                : isNear
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-[var(--app-muted)]'
                            }`}
                          >
                            {(isOverdue || isNear) && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                            <span>{formatCountdown(item.days_left)}</span>
                          </p>
                          <p className="text-xs font-mono tabular-nums mt-0.5 text-[var(--app-muted)]" dir="ltr">
                            {item.due_date}
                          </p>
                        </div>

                        {item.source === 'task' && canEdit && (
                          <button
                            type="button"
                            onClick={() => handleCompleteTaskAlert(item.id)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap cursor-pointer transition-colors ${
                              isOverdue
                                ? 'bg-red-700 hover:bg-red-800 text-white border-red-800'
                                : 'bg-[var(--app-surface)] hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                            }`}
                          >
                            تحديد كمكتمل
                          </button>
                        )}

                        {item.source === 'deliverable' &&
                          item.appId &&
                          (!canAccessView || canAccessView('app-workspace')) && (
                            <button
                              type="button"
                              onClick={() => onSelectApp(item.appId!)}
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] whitespace-nowrap cursor-pointer"
                            >
                              عرض التطبيق
                            </button>
                          )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Upcoming & Overdue Dues Table / Cards */}
          <section className="card-2027 overflow-hidden">
            <div className="p-5 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">جدول الاستحقاقات والتنبيهات</h2>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  مجمع تلقائياً من الاتصالات والدومينات ومزودي الخدمات · اضغط على أي بند للتكبير والتفاصيل
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] p-0.5">
                  <button
                    type="button"
                    onClick={() => setDuesLayout('cards')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      duesLayout === 'cards' ? 'bg-[var(--app-accent)] text-white' : 'text-[var(--app-muted)]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>بطاقات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuesLayout('table')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      duesLayout === 'table' ? 'bg-[var(--app-accent)] text-white' : 'text-[var(--app-muted)]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>جدول</span>
                  </button>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-lg">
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
                      className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === opt.id
                          ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs'
                          : 'text-[var(--app-muted)]'
                      }`}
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تصدير CSV</span>
                  </button>
                )}
              </div>
            </div>

            {duesLayout === 'cards' ? (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredDue.map((row, idx) => {
                  const st = getDueStatus(row.days_left, alertLeadDays);
                  const isLate = st?.tone === 'bad';
                  const isNear = st?.tone === 'warn';
                  return (
                    <button
                      key={`${row.cat}-${row.item}-${idx}`}
                      type="button"
                      onClick={() =>
                        setInspectedItem({
                          title: row.item,
                          subtitle: row.cat,
                          statusLabel: st?.label,
                          statusTone: isLate ? 'bad' : isNear ? 'warn' : 'ok',
                          fields: [
                            { label: 'الفئة', value: row.cat },
                            { label: 'البند', value: row.item },
                            ...(canViewCosts
                              ? [
                                  {
                                    label: 'المبلغ',
                                    value: row.amount == null ? '—' : `${formatMoney(row.amount)} ج.م`,
                                  },
                                ]
                              : []),
                            { label: 'تاريخ الاستحقاق', value: row.due_date, dir: 'ltr' as const },
                            { label: 'الأيام المتبقية', value: String(row.days_left), dir: 'ltr' as const },
                            { label: 'الحالة', value: st?.label || '—' },
                          ],
                        })
                      }
                      className={`card-2027 card-2027-interactive p-4 text-right space-y-2 cursor-pointer ${
                        isLate ? 'border-red-400/50 bg-red-500/8' : isNear ? 'border-amber-400/40 bg-amber-500/8' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--app-muted)]">{row.cat}</span>
                        <span
                          className={`font-bold ${
                            isLate
                              ? 'text-red-600 dark:text-red-400'
                              : isNear
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {st?.label}
                        </span>
                      </div>
                      <p className="text-sm font-bold leading-snug">{row.item}</p>
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums pt-1 border-t border-[var(--app-border)]">
                        <span dir="ltr">{row.due_date}</span>
                        {canViewCosts && (
                          <span className="font-bold">
                            {row.amount == null ? '—' : `${formatMoney(row.amount)} ج.م`}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                      <th className="py-3 px-4 text-right font-bold whitespace-nowrap">الفئة</th>
                      <th className="py-3 px-4 text-right font-bold whitespace-nowrap">البند</th>
                      {canViewCosts && (
                        <th className="py-3 px-4 text-right font-bold whitespace-nowrap">المبلغ (ج.م)</th>
                      )}
                      <th className="py-3 px-4 text-right font-bold whitespace-nowrap">تاريخ الاستحقاق</th>
                      <th className="py-3 px-4 text-right font-bold whitespace-nowrap">الأيام المتبقية</th>
                      <th className="py-3 px-4 text-right font-bold whitespace-nowrap">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {filteredDue.length === 0 ? (
                      <tr>
                        <td
                          colSpan={canViewCosts ? 6 : 5}
                          className="py-10 text-center text-sm text-[var(--app-muted)]"
                        >
                          لا توجد استحقاقات مطابقة للتصفية الحالية.
                        </td>
                      </tr>
                    ) : (
                      filteredDue.map((row, idx) => {
                        const st = getDueStatus(row.days_left, alertLeadDays);
                        const isLate = st?.tone === 'bad';
                        const isNear = st?.tone === 'warn';
                        return (
                          <tr
                            key={`${row.cat}-${row.item}-${idx}`}
                            onClick={() =>
                              setInspectedItem({
                                title: row.item,
                                subtitle: row.cat,
                                statusLabel: st?.label,
                                statusTone: isLate ? 'bad' : isNear ? 'warn' : 'ok',
                                fields: [
                                  { label: 'الفئة', value: row.cat },
                                  { label: 'البند', value: row.item },
                                  ...(canViewCosts
                                    ? [
                                        {
                                          label: 'المبلغ',
                                          value: row.amount == null ? '—' : `${formatMoney(row.amount)} ج.م`,
                                        },
                                      ]
                                    : []),
                                  { label: 'تاريخ الاستحقاق', value: row.due_date, dir: 'ltr' as const },
                                  { label: 'الأيام المتبقية', value: String(row.days_left), dir: 'ltr' as const },
                                  { label: 'الحالة', value: st?.label || '—' },
                                ],
                              })
                            }
                            className={`cursor-pointer transition-colors ${
                              isLate
                                ? 'bg-red-500/10 hover:bg-red-500/15'
                                : isNear
                                  ? 'bg-amber-500/8 hover:bg-amber-500/14'
                                  : 'hover:bg-[var(--app-surface-2)]/60'
                            }`}
                          >
                            <td className="py-2.5 px-4 whitespace-nowrap text-[var(--app-muted)]">
                              {row.cat}
                            </td>
                            <td className={`py-2.5 px-4 font-bold ${isLate ? 'text-red-600 dark:text-red-400' : ''}`}>
                              <div className="flex items-center gap-2">
                                {isLate && <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />}
                                {isNear && <BellRing className="w-4 h-4 text-amber-600 shrink-0" />}
                                <span>{row.item}</span>
                              </div>
                            </td>
                            {canViewCosts && (
                              <td className="py-2.5 px-4 font-bold font-mono tabular-nums">
                                {row.amount == null ? '—' : formatMoney(row.amount)}
                              </td>
                            )}
                            <td className="py-2.5 px-4 font-mono tabular-nums" dir="ltr">
                              {row.due_date}
                            </td>
                            <td className="py-2.5 px-4 font-mono tabular-nums font-bold" dir="ltr">
                              {row.days_left}
                            </td>
                            <td
                              className={`py-2.5 px-4 font-bold whitespace-nowrap ${
                                isLate
                                  ? 'text-red-600 dark:text-red-400'
                                  : isNear
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {st?.label}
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
        </>
      )}

      {/* SECTION: CHARTS */}
      {sectionMode === 'charts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* App Readiness & Deliverables Stacked Chart */}
          <section className={`${canViewCosts ? 'lg:col-span-7' : 'lg:col-span-12'} card-2027 p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-bold">مؤشر جاهزية التطبيقات الثلاثة ونسبة الاستلام</h2>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  تطبيق 4B الموحد (العملاء + الكابتن) · WIKALA · DARO
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-[var(--app-muted)] shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                  تم الاستلام
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                  قيد التنفيذ
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="w-2.5 h-2.5 rounded-xs bg-red-500 inline-block" />
                  يحتاج تعديل
                </span>
              </div>
            </div>

            {appStats.length === 0 ? (
              <p className="text-sm text-[var(--app-muted)] py-8 text-center">لا توجد تطبيقات مسجلة بعد.</p>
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
                      className="w-full text-right p-4 rounded-xl border border-[var(--app-border)] hover:border-[var(--app-accent)] hover:bg-[var(--app-surface-2)]/60 transition-colors cursor-pointer group disabled:cursor-default"
                    >
                      <div className="flex items-center justify-between gap-4 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-bold truncate">{app.name}</span>
                          <span className="text-xs text-[var(--app-muted)]">·</span>
                          <span className="text-xs text-[var(--app-muted)] whitespace-nowrap">
                            {app.status || 'لم يبدأ'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-[var(--app-muted)] font-mono tabular-nums">
                            {done}/{total} بند
                          </span>
                          <span className="text-sm font-bold font-mono tabular-nums text-[var(--app-accent)]">
                            {pct}%
                          </span>
                          <ArrowLeft className="w-3.5 h-3.5 text-[var(--app-muted)] group-hover:text-[var(--app-accent)] transition-colors" />
                        </div>
                      </div>

                      <div className="h-3 w-full bg-[var(--app-surface-2)] rounded-md overflow-hidden flex">
                        {doneW > 0 && <div style={{ width: `${doneW}%` }} className="bg-emerald-600 h-full" />}
                        {progW > 0 && <div style={{ width: `${progW}%` }} className="bg-amber-500 h-full" />}
                        {revW > 0 && <div style={{ width: `${revW}%` }} className="bg-red-500 h-full" />}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[var(--app-muted)] tabular-nums">
                        <span>تم الاستلام: {done}</span>
                        <span>قيد التنفيذ: {inProg}</span>
                        <span>يحتاج تعديل: {revision}</span>
                        <span>لم يبدأ: {notStarted}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Financial Commitments Donut Chart (Gated by canViewCosts) */}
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
                            {formatMoney(item.amount)} ج.م
                          </span>
                        </div>
                        <div className="h-1.5 bg-[var(--app-surface-2)] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[var(--app-border)] flex items-center justify-between text-xs text-[var(--app-muted)]">
                <span>إجمالي البنود المجدولة</span>
                <span className="font-mono tabular-nums font-semibold">
                  {dueRows.length} بند
                </span>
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
