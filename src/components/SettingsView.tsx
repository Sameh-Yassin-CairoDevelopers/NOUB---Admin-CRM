import React, { useEffect, useMemo, useState } from 'react';
import {
  Palette,
  Database,
  BellRing,
  Download,
  Copy,
  Check,
  FileSpreadsheet,
  RefreshCw,
  Mail,
  Send,
  ShieldCheck,
  RotateCcw,
  CloudUpload,
  KeyRound,
  History,
  Users,
  FileUp,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import { changeOwnPassword } from '../lib/authPermissions';
import { PermissionsView } from './PermissionsView';
import type { AppUserAccount, AuditLogRecord } from '../types/crm';
import { THEME_OPTIONS, type ThemeId } from '../lib/theme';
import { LATEST_UNIFIED_SUPABASE_SQL } from '../data/latestUnifiedSql';
import { JOINT_TASKS_DATA, type JointTaskItem } from '../data/jointTasks';
import { EXTRACTED_DOCUMENT_BATCH } from '../data/documentExtractionBatch';
import {
  dismissDocumentMigrationPanel,
  forceSyncCachesWithLatestSeed,
  getFullLocalSnapshot,
  isDocumentBatchMigrated,
  isDocumentMigrationDismissed,
  loadAuditLogs,
  migrateExtractedDocumentData,
  normalizeUnifiedTaskStatus,
  pushAllBrowserDataToSupabase,
  rollbackAuditLog,
  testDirectSupabaseConnection,
  type GlobalSupabaseSyncResult,
} from '../lib/dataService';
import { downloadLatestExcelWorkbook } from '../lib/excelExport';
import {
  DEFAULT_ALERT_LEAD_DAYS,
  daysLeft,
  getAlertLeadDays,
  saveAlertLeadDays,
} from '../lib/supabase';
import { MESHAWIR_TASKS } from '../data/meshawirMasterData';
import {
  appendEmailDigestLog,
  buildMailtoDigestHref,
  fetchEmailServiceStatus,
  filterDigestItemsBySettings,
  formatLocalDigestText,
  getEmailDigestSettings,
  isValidEmailAddress,
  resetEmailDigestSettings,
  saveEmailDigestSettings,
  sendDailyEmailDigest,
  syncEmailScheduleWithBackend,
  type CriticalDigestItem,
  type DigestSeverityMode,
  type EmailDigestSettings,
  type EmailServiceStatus,
} from '../lib/emailDigest';

interface SettingsViewProps {
  currentTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  canExport: boolean;
  canEdit: boolean;
  currentUser?: AppUserAccount;
  initialTab?: 'appearance' | 'employees' | 'sync' | 'alerts' | 'audit';
  hideTabs?: boolean;
  onUserUpdated?: (user: AppUserAccount) => void;
  onUsersChanged?: (users: AppUserAccount[]) => void;
  onCacheSynced?: () => void;
  onAlertDaysChanged?: (days: number) => void;
}

function readLatestJointTasks(): JointTaskItem[] {
  if (typeof window === 'undefined') return JOINT_TASKS_DATA;
  try {
    const raw = window.localStorage.getItem('noub_crm_joint_tasks_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as JointTaskItem[];
    }
  } catch {
    // ignore
  }
  return JOINT_TASKS_DATA;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentTheme,
  onSelectTheme,
  canExport,
  canEdit,
  currentUser,
  initialTab = 'appearance',
  hideTabs = false,
  onUserUpdated,
  onUsersChanged,
  onCacheSynced,
  onAlertDaysChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'appearance' | 'employees' | 'sync' | 'alerts' | 'audit'>(initialTab);
  const canManageEmployees =
    currentUser?.id === 'acc-admin' || Boolean(currentUser?.canViewAdminDetails);
  const canManageSupabaseSync =
    currentUser?.id === 'acc-admin' ||
    currentUser?.rolePreset === 'it' ||
    currentUser?.department === 'إدارة التكنولوجيا';
  const canViewSyncTab = canManageSupabaseSync || canExport;

  useEffect(() => {
    if (initialTab === 'sync' && !canViewSyncTab) {
      setActiveTab('appearance');
    } else if (initialTab === 'employees' && !canManageEmployees) {
      setActiveTab('appearance');
    } else if (initialTab === 'audit' && currentUser?.id !== 'acc-admin') {
      setActiveTab('appearance');
    } else {
      setActiveTab(initialTab);
    }
  }, [initialTab, canViewSyncTab, canManageEmployees, currentUser?.id]);

  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  // Sync / Export / Staged Document Migration state
  const [copiedSql, setCopiedSql] = useState(false);
  const [showSqlPreview, setShowSqlPreview] = useState(false);
  const [downloadingXlsx, setDownloadingXlsx] = useState(false);
  const [syncedMsg, setSyncedMsg] = useState(false);
  const [dbTestResult, setDbTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingDb, setTestingDb] = useState(false);
  const [pushingAll, setPushingAll] = useState(false);
  const [pushResult, setPushResult] = useState<GlobalSupabaseSyncResult | null>(null);
  const [migratingDocs, setMigratingDocs] = useState(false);
  const [docBatchMigrated, setDocBatchMigrated] = useState(() => isDocumentBatchMigrated());
  const [migrationDismissed, setMigrationDismissed] = useState(() => isDocumentMigrationDismissed());
  const [migrateMsg, setMigrateMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Audit Log & Rollback state (Admin only)
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);
  const [auditActionMsg, setAuditActionMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchAuditLogs = async () => {
    setLoadingAudit(true);
    const logs = await loadAuditLogs();
    setAuditLogs(logs);
    setLoadingAudit(false);
  };

  useEffect(() => {
    if (activeTab === 'audit') {
      fetchAuditLogs();
    }
  }, [activeTab]);

  const handleRollback = async (entry: AuditLogRecord) => {
    setRollingBackId(entry.id);
    const res = await rollbackAuditLog(entry);
    setRollingBackId(null);
    if (res.ok) {
      setAuditActionMsg({ ok: true, text: res.message });
      await fetchAuditLogs();
      onCacheSynced?.();
    } else {
      setAuditActionMsg({ ok: false, text: res.message });
    }
    setTimeout(() => setAuditActionMsg(null), 3500);
  };

  // Alert Lead Days & Email Digest state
  const [leadDays, setLeadDays] = useState<number>(() => getAlertLeadDays());
  const [leadSaved, setLeadSaved] = useState(false);
  const [emailSettings, setEmailSettings] = useState<EmailDigestSettings>(() =>
    getEmailDigestSettings()
  );
  const [emailStatus, setEmailStatus] = useState<EmailServiceStatus>({
    backendAvailable: false,
    configured: false,
    provider: 'none',
  });
  const [digestFeedback, setDigestFeedback] = useState<string | null>(null);
  const [sendingDigest, setSendingDigest] = useState(false);

  useEffect(() => {
    fetchEmailServiceStatus().then(setEmailStatus);
  }, []);

  const previewItems = useMemo<CriticalDigestItem[]>(() => {
    const snap = getFullLocalSnapshot();
    const isSamehUser = currentUser?.id === 'acc-admin' || currentUser?.id === 'acc-sameh-tech';
    const tasks = (snap.meshawirTasks.length > 0 ? snap.meshawirTasks : MESHAWIR_TASKS).filter(
      (t) => isSamehUser || (!t.assigned_to?.includes('سامح فقط') && t.id !== 't-14' && t.id !== 't-15')
    );
    const list: CriticalDigestItem[] = [];
    tasks.forEach((t) => {
      const normalized = normalizeUnifiedTaskStatus(t.status);
      if (normalized === 'مكتمل' || normalized === 'ملغي' || !t.due_date) return;
      const d = daysLeft(t.due_date);
      if (d === null) return;
      list.push({
        id: t.id,
        sourceLabel: t.project_id,
        title: t.title,
        category: t.category,
        owner: t.assigned_to,
        statusLabel: normalized,
        dueDate: t.due_date,
        daysLeft: d,
        urgency: d < 0 ? 'overdue' : d <= leadDays ? 'near' : 'scheduled',
        isHighPriority: t.priority === 'حرجة' || t.priority === 'عالية',
      });
    });
    return filterDigestItemsBySettings(list, emailSettings);
  }, [leadDays, emailSettings, currentUser?.id]);

  const handleCopySql = async () => {
    await navigator.clipboard.writeText(LATEST_UNIFIED_SUPABASE_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleDownloadSql = () => {
    const blob = new Blob([LATEST_UNIFIED_SUPABASE_SQL], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meshawir_noub_crm_latest.sql';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadExcel = () => {
    setDownloadingXlsx(true);
    try {
      const snap = getFullLocalSnapshot();
      downloadLatestExcelWorkbook({
        crmDb: snap.crmDb,
        meshawirTasks: snap.meshawirTasks,
        jointTasks: readLatestJointTasks(),
        rackDevices: snap.rackDevices,
        rackPorts: snap.rackPorts,
        verification30: snap.verification30,
        marketingTopics: snap.marketingTopics,
        canViewCosts: Boolean(currentUser?.canViewCosts),
      });
    } finally {
      setDownloadingXlsx(false);
    }
  };

  const handleSyncCache = () => {
    forceSyncCachesWithLatestSeed();
    setSyncedMsg(true);
    onCacheSynced?.();
    setTimeout(() => setSyncedMsg(false), 2500);
  };

  const handleTestDb = async () => {
    setTestingDb(true);
    const res = await testDirectSupabaseConnection();
    setDbTestResult({
      ok: res.connected,
      message: res.meshawirReady
        ? `متصل بالكامل (${res.liveTablesCount} جدولاً حياً جاهزاً في Supabase + المزامنة اللحظية Realtime مفعّلة)`
        : res.connected
          ? `متصل بـ Supabase (${res.liveTablesCount} جدولاً) — شغّل ملف SQL المحدث لإنشاء أي جدول ناقص`
          : 'تعذر الاتصال المباشر بـ Supabase — يعمل التطبيق الآن بالذاكرة المحلية الهجينة',
    });
    setTestingDb(false);
  };

  const handlePushAllToSupabase = async () => {
    if (!canManageSupabaseSync) return;
    setPushingAll(true);
    const res = await pushAllBrowserDataToSupabase();
    setPushResult(res);
    onCacheSynced?.();
    setPushingAll(false);
  };

  const handleMigrateExtractedDocs = async () => {
    if (!canManageSupabaseSync) return;
    setMigratingDocs(true);
    setMigrateMsg(null);
    const res = await migrateExtractedDocumentData();
    setMigratingDocs(false);
    setDocBatchMigrated(true);
    setMigrateMsg({ ok: res.ok, text: res.message });
    onCacheSynced?.();
  };

  const handleDismissMigrationPanel = () => {
    dismissDocumentMigrationPanel();
    setMigrationDismissed(true);
  };

  const handleSaveAlertSettings = async () => {
    const savedDays = saveAlertLeadDays(leadDays);
    setLeadDays(savedDays);
    onAlertDaysChanged?.(savedDays);
    const savedEmail = saveEmailDigestSettings(emailSettings);
    setEmailSettings(savedEmail);
    await syncEmailScheduleWithBackend(savedEmail, savedDays, previewItems);
    setLeadSaved(true);
    setTimeout(() => setLeadSaved(false), 2200);
  };

  const handleSendDigestNow = async () => {
    if (!isValidEmailAddress(emailSettings.recipientEmail)) {
      setDigestFeedback('برجاء إدخال بريد إلكتروني صحيح للمستلم قبل الإرسال.');
      return;
    }
    setSendingDigest(true);
    setDigestFeedback(null);
    const res = await sendDailyEmailDigest(
      emailSettings.recipientEmail,
      previewItems,
      leadDays
    );
    const updated = appendEmailDigestLog(emailSettings, {
      sentAt: res.sentAt,
      recipientEmail: emailSettings.recipientEmail,
      itemCount: previewItems.length,
      overdueCount: previewItems.filter((i) => i.daysLeft < 0).length,
      mode: res.provider === 'smtp' || res.provider === 'resend' ? res.provider : 'preview',
      statusText: res.message,
    });
    setEmailSettings(updated);
    setDigestFeedback(res.message);
    setSendingDigest(false);
  };

  const mailtoPreview = useMemo(() => {
    const local = formatLocalDigestText(previewItems, leadDays);
    return buildMailtoDigestHref(emailSettings.recipientEmail, local.subject, local.body);
  }, [previewItems, leadDays, emailSettings.recipientEmail]);

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (newPwd.trim().length < 4) {
      setPwdMsg({ ok: false, text: 'يجب ألا تقل كلمة المرور الجديدة عن 4 أحرف أو أرقام.' });
      return;
    }
    if (newPwd.trim() !== confirmPwd.trim()) {
      setPwdMsg({ ok: false, text: 'كلمة المرور غير متطابقة مع التأكيد.' });
      return;
    }
    setSavingPwd(true);
    const updated = await changeOwnPassword(currentUser.id, newPwd.trim());
    setSavingPwd(false);
    if (updated) {
      onUserUpdated?.(updated);
      setNewPwd('');
      setConfirmPwd('');
      setPwdMsg({ ok: true, text: 'تم تحديث كلمة مرور حسابك ومزامنتها بنجاح.' });
    } else {
      setPwdMsg({ ok: false, text: 'تعذر تحديث كلمة المرور.' });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header (with optional internal sub-tabs when opened without sidebar routing) */}
      {!hideTabs && (
        <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold">إعدادات النظام والمظهر والمزامنة</h3>
            <p className="text-xs text-[var(--app-muted)] mt-1">
              ألوان الواجهة، كلمة المرور، مركز المزامنة وتصدير SQL/Excel، وإعدادات التنبيهات.
            </p>
          </div>
          <div className="ui-tab-bar">
            <button
              type="button"
              onClick={() => setActiveTab('appearance')}
              className={`ui-tab-btn ${activeTab === 'appearance' ? 'ui-tab-btn-active' : ''}`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>ألوان الواجهة</span>
            </button>
            {canManageEmployees && (
              <button
                type="button"
                onClick={() => setActiveTab('employees')}
                className={`ui-tab-btn ${activeTab === 'employees' ? 'ui-tab-btn-active' : ''}`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>الموظفون والحسابات</span>
              </button>
            )}
            {canViewSyncTab && (
              <button
                type="button"
                onClick={() => setActiveTab('sync')}
                className={`ui-tab-btn ${activeTab === 'sync' ? 'ui-tab-btn-active' : ''}`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>{canManageSupabaseSync ? 'مزامنة Supabase وتصدير SQL/Excel' : 'تصدير SQL وExcel'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className={`ui-tab-btn ${activeTab === 'alerts' ? 'ui-tab-btn-active' : ''}`}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>تنبيهات المهام والبريد</span>
            </button>
            {currentUser?.id === 'acc-admin' && (
              <button
                type="button"
                onClick={() => setActiveTab('audit')}
                className={`ui-tab-btn ${activeTab === 'audit' ? 'ui-tab-btn-active' : ''}`}
              >
                <History className="w-3.5 h-3.5" />
                <span>سجل التغييرات والتراجع</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tab: Employees & Accounts */}
      {activeTab === 'employees' && canManageEmployees && currentUser && (
        <PermissionsView
          currentUserId={currentUser.id}
          onUsersChanged={(updated) => onUsersChanged?.(updated)}
        />
      )}

      {/* Tab 1: Appearance Themes */}
      {activeTab === 'appearance' && (
        <div className="card-2027 p-6 space-y-4">
          <div>
            <h4 className="text-sm font-bold">مظهر لوحة التحكم وأنماط الإضاءة</h4>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              اختر السمة المريحة للعمل؛ يتم حفظ تفضيلك محلياً فوراً عبر جميع الشاشات.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {THEME_OPTIONS.map((t) => {
              const selected = currentTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className={`p-4 rounded-xl border text-right transition-all cursor-pointer ${
                    selected
                      ? 'border-[var(--app-accent)] ring-2 ring-[var(--app-accent)]/25 bg-[var(--app-surface-2)]'
                      : 'border-[var(--app-border)] hover:border-[var(--app-border-strong)] bg-[var(--app-surface)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: t.swatchSidebar }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: t.swatchAccent }}
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: t.swatchBg }}
                      />
                    </div>
                    {selected && (
                      <span className="text-[10px] font-bold text-[var(--app-accent)]">مُفعل</span>
                    )}
                  </div>
                  <p className="text-sm font-bold">{t.label}</p>
                  <p className="text-[11px] text-[var(--app-muted)] mt-0.5">{t.shortLabel}</p>
                </button>
              );
            })}
          </div>

          {currentUser && (
            <form
              onSubmit={handleChangeOwnPassword}
              className="mt-6 pt-5 border-t border-[var(--app-border)] space-y-3"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--app-accent)]" />
                <div>
                  <h4 className="text-sm font-bold">
                    تغيير كلمة المرور لحسابك ({currentUser.username})
                  </h4>
                  <p className="text-xs text-[var(--app-muted)]">
                    يمكنك تعيين كلمة مرورك الخاصة بدلاً من كلمة المرور الابتدائية (12345678).
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    كلمة المرور الجديدة
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    required
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="أدخل كلمة المرور الجديدة"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    تأكيد كلمة المرور
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    required
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    placeholder="أعد إدخال كلمة المرور"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  {savingPwd ? 'جاري التحديث...' : 'حفظ كلمة المرور الجديدة'}
                </button>
              </div>
              {pwdMsg && (
                <p
                  className={`text-xs font-semibold ${
                    pwdMsg.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {pwdMsg.text}
                </p>
              )}
            </form>
          )}
        </div>
      )}

      {/* Tab 2: SQL + Excel + Supabase Sync (IT & Super Admin only for Supabase Sync & Migration) */}
      {activeTab === 'sync' && canViewSyncTab && (
        <div className="space-y-4">
          {canManageSupabaseSync && !migrationDismissed && (
            <div className="card-2027 p-5 space-y-3 border-emerald-500/35 bg-emerald-500/5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FileUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <h4 className="text-sm font-bold">
                      ترحيل البيانات المستخرجة من الملفات الرسمية المرفوعة ({EXTRACTED_DOCUMENT_BATCH.sourceFiles.length} مجموعات ملفات)
                    </h4>
                    {docBatchMigrated && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>تم الترحيل</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                    البيانات التالية مُجهزة وجاهزة للترحيل الفوري إلى جداول الموردين، الفواتير (قيد التسليم)، جدول الدفعات، SLA، العقود القانونية، الدفتر العام، والأرشيف DMS:
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={migratingDocs}
                    onClick={handleMigrateExtractedDocs}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>
                      {migratingDocs
                        ? 'جاري الترحيل إلى قاعدة البيانات...'
                        : docBatchMigrated
                          ? 'إعادة ترحيل وتحديث البيانات'
                          : 'ترحيل البيانات المستخرجة إلى قاعدة البيانات'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissMigrationPanel}
                    title="إزالة زر ولوحة الترحيل بعد الانتهاء"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold text-[var(--app-muted)] cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>إخفاء لوحة الترحيل</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                {EXTRACTED_DOCUMENT_BATCH.sourceFiles.map((f) => (
                  <div
                    key={f.fileName}
                    className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] space-y-0.5"
                  >
                    <p className="font-bold text-[var(--app-text)]">{f.label}</p>
                    <p className="text-[var(--app-muted)] leading-relaxed">{f.extractedSummary}</p>
                  </div>
                ))}
              </div>

              {migrateMsg && (
                <div
                  className={`p-3 rounded-lg border text-xs font-semibold ${
                    migrateMsg.ok
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {migrateMsg.text}
                </div>
              )}
            </div>
          )}

          {canManageSupabaseSync && (
            <div className="card-2027 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CloudUpload className="w-4 h-4 text-[var(--app-accent)]" />
                    <h4 className="text-sm font-bold">
                      مزامنة وتحديث مباشر لكافة بيانات المتصفح مع Supabase الآن (مخصص لإدارة التكنولوجيا والمشرف العام)
                    </h4>
                  </div>
                  <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                    يحدّث ويزامن فوراً سجل القرارات المعتمدة (36 قراراً محورياً)، الحسابات، دورة الموافقات، إسنادات المهام، مواضيع الدعاية، بنود العمل المشتركة، والراك مع Supabase.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pushingAll}
                  onClick={handlePushAllToSupabase}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--app-accent)] hover:opacity-95 text-white text-xs font-semibold cursor-pointer shrink-0"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>{pushingAll ? 'جاري التحديث والمزامنة...' : 'مزامنة وتحديث مباشر مع Supabase'}</span>
                </button>
              </div>

              {pushResult && (
                <div
                  className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                    pushResult.ok && pushResult.missingTables.length === 0 && !pushResult.schemaUpgradeRecommended
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  <p className="font-bold">{pushResult.message}</p>
                  <p className="text-[11px]">
                    الجداول المتزامنة: {pushResult.syncedTables.join(' · ')}
                  </p>
                  {pushResult.failedTables.length > 0 && (
                    <p className="text-[11px] text-red-600 dark:text-red-400 font-semibold">
                      تفاصيل الأخطاء: {pushResult.failedTables.map((f) => `${f.table}: ${f.error}`).join(' | ')}
                    </p>
                  )}
                  {(pushResult.missingTables.length > 0 || pushResult.schemaUpgradeRecommended) && canExport && (
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <span className="text-[11px]">
                        مطلوب تشغيل كود SQL المحدث مرة واحدة داخل Supabase SQL Editor لإنشاء/تحديث الجداول والأعمدة الجديدة.
                      </span>
                      <button
                        type="button"
                        onClick={handleCopySql}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-current/30 text-[11px] font-bold cursor-pointer"
                      >
                        {copiedSql ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedSql ? 'تم نسخ SQL' : 'نسخ كود SQL المحدث الآن'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {!canExport ? (
            <div className="card-2027 p-6 text-center text-sm text-[var(--app-muted)]">
              حسابك الحالي لا يملك صلاحية تصدير SQL أو Excel. يمكنك استخدام الترحيل السحابي أو إدارة الذاكرة المحلية أدناه.
            </div>
          ) : (
            <>
              <div className="card-2027 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-[var(--app-accent)]" />
                    <h4 className="text-sm font-bold">
                      1) كود SQL الموحد لـ Supabase (صفر تعارضات)
                    </h4>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--app-muted)]" dir="ltr">
                    /exports/meshawir_noub_crm_latest.sql
                  </span>
                </div>
                <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                  يحتوي على تحديثات الجداول، دمج 4B موحداً مع WIKALA وDARO (3 تطبيقات فقط)، وحسابات الموظفين وجداول approval_requests وtask_assignments وdashboard_questions.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopySql}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                  >
                    {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSql ? 'تم نسخ SQL' : 'نسخ كود SQL المحدث'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSql}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل ملف .sql</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSqlPreview((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                  >
                    <span>{showSqlPreview ? 'إخفاء المعاينة' : 'معاينة الكود'}</span>
                  </button>
                </div>
                {showSqlPreview && (
                  <textarea
                    readOnly
                    dir="ltr"
                    value={LATEST_UNIFIED_SUPABASE_SQL}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full h-56 p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-mono leading-relaxed"
                  />
                )}
              </div>

              <div className="card-2027 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h4 className="text-sm font-bold">
                    2) تصدير كتاب Excel الشامل (22 ورقة عمل RTL محدثة)
                  </h4>
                </div>
                <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                  يصدر البيانات الحية شاملة 4B الموحد، فريق الدعاية، جدول توزيع المهام، وسجل القرارات المعتمدة وصلاحيات الحسابات.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={downloadingXlsx}
                    onClick={handleDownloadExcel}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloadingXlsx ? 'جاري التصدير...' : 'تحميل Excel المحدث (.xlsx)'}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {canManageSupabaseSync && (
            <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold">فحص الاتصال بـ Supabase ومزامنة الذاكرة المحلية</p>
                {dbTestResult && (
                  <p className={`text-[11px] mt-1 ${dbTestResult.ok ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {dbTestResult.message}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestDb}
                  disabled={testingDb}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{testingDb ? 'جاري الفحص...' : 'اختبار اتصال Supabase'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSyncCache}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                >
                  {syncedMsg ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  <span>{syncedMsg ? 'تم تحديث البذور' : 'تحديث البذور المحلية'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Alert Lead Days + Daily Email Digest */}
      {activeTab === 'alerts' && (
        <div className="card-2027 p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold">نافذة التنبيه المسبق للمهام</h4>
                <span className="text-xs font-bold tabular-nums text-[var(--app-accent)]">
                  قبل {leadDays} أيام
                </span>
              </div>
              <p className="text-xs text-[var(--app-muted)]">
                تحدد عدد الأيام قبل تاريخ الاستحقاق لتمييز المهام القريبة في شاشة التنبيهات.
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={30}
                  value={leadDays}
                  disabled={!canEdit}
                  onChange={(e) => setLeadDays(Number(e.target.value))}
                  className="flex-1 accent-[var(--app-accent)]"
                />
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={leadDays}
                  disabled={!canEdit}
                  onChange={(e) => setLeadDays(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
                  className="w-16 px-2 py-1.5 text-center rounded-lg border border-[var(--app-border)] text-xs font-bold tabular-nums"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[3, 5, 7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setLeadDays(d)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                      leadDays === d
                        ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                        : 'border-[var(--app-border)] text-[var(--app-muted)]'
                    }`}
                  >
                    {d} أيام
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setLeadDays(DEFAULT_ALERT_LEAD_DAYS)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--app-border)] text-[11px] text-[var(--app-muted)] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>افتراضي</span>
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[var(--app-accent)]" />
                  <h4 className="text-sm font-bold">الملخص البريدي اليومي للمهام الحرجة</h4>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailSettings.enabled}
                    disabled={!canEdit}
                    onChange={(e) =>
                      setEmailSettings((prev) => ({ ...prev, enabled: e.target.checked }))
                    }
                    className="rounded accent-[var(--app-accent)]"
                  />
                  <span>{emailSettings.enabled ? 'مفعّل' : 'متوقف'}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] text-[var(--app-muted)] mb-1">بريد المستلم</label>
                  <input
                    type="email"
                    dir="ltr"
                    disabled={!canEdit}
                    value={emailSettings.recipientEmail}
                    onChange={(e) =>
                      setEmailSettings((prev) => ({ ...prev, recipientEmail: e.target.value }))
                    }
                    placeholder="sameh@mashawer.com.eg"
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--app-muted)] mb-1">ساعة الإرسال</label>
                  <input
                    type="time"
                    dir="ltr"
                    disabled={!canEdit}
                    value={emailSettings.sendTime}
                    onChange={(e) =>
                      setEmailSettings((prev) => ({ ...prev, sendTime: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[var(--app-muted)] mb-1">مستوى الشمول</label>
                <select
                  disabled={!canEdit}
                  value={emailSettings.minimumSeverity}
                  onChange={(e) =>
                    setEmailSettings((prev) => ({
                      ...prev,
                      minimumSeverity: e.target.value as DigestSeverityMode,
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs"
                >
                  <option value="overdue_only">المتأخرة فقط</option>
                  <option value="overdue_and_high">المتأخرة + القريبة عالية الأولوية</option>
                  <option value="all_urgent">كل المتأخرة والقريبة ضمن النافذة</option>
                </select>
              </div>

              <p className="text-[11px] text-[var(--app-muted)]">
                جاهز للإرسال حالياً: <strong className="tabular-nums">{previewItems.length}</strong> بند · حالة الخادم:{' '}
                {emailStatus.backendAvailable ? (emailStatus.configured ? emailStatus.provider : 'متصل بدون مفتاح SMTP') : 'معاينة محلية / Mailto'}
              </p>
            </div>
          </div>

          {digestFeedback && (
            <div className="p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs">
              {digestFeedback}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--app-border)]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSendDigestNow}
                disabled={sendingDigest}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingDigest ? 'جاري الإرسال...' : 'إرسال ملخص تجريبي الآن'}</span>
              </button>
              {isValidEmailAddress(emailSettings.recipientEmail) && (
                <a
                  href={mailtoPreview}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold"
                >
                  <span>فتح في تطبيق البريد</span>
                </a>
              )}
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setEmailSettings(resetEmailDigestSettings())}
                className="px-3 py-2 rounded-lg text-xs text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
              >
                إعادة ضبط البريد
              </button>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={handleSaveAlertSettings}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                {leadSaved ? <Check className="w-3.5 h-3.5" /> : <BellRing className="w-3.5 h-3.5" />}
                <span>{leadSaved ? 'تم حفظ الإعدادات' : 'حفظ إعدادات التنبيه'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Audit Log & Rollback (Admin Only) */}
      {activeTab === 'audit' && currentUser?.id === 'acc-admin' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--app-border)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-[var(--app-accent)]" />
                <h4 className="text-base font-bold">سجل التغييرات والتدقيق والتراجع المباشر (Audit Log & Rollback)</h4>
              </div>
              <p className="text-xs text-[var(--app-muted)]">
                سجل رقابي يحفظ كافة التعديلات وعمليات التحديث على السجلات، مع إمكانية التراجع الفوري عن أي إجراء خاطئ دون فقدان البيانات (مخصص للإدارة العليا).
              </p>
            </div>
            <button
              type="button"
              onClick={fetchAuditLogs}
              disabled={loadingAudit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold hover:bg-[var(--app-surface)] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
              <span>تحديث السجل</span>
            </button>
          </div>

          {auditActionMsg && (
            <div
              className={`p-3 rounded-lg border text-xs font-semibold ${
                auditActionMsg.ok
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300'
              }`}
            >
              {auditActionMsg.text}
            </div>
          )}

          {loadingAudit ? (
            <div className="py-12 text-center text-xs text-[var(--app-muted)] flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[var(--app-accent)]" />
              <span>جاري تحميل سجل التدقيق...</span>
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--app-muted)]">
              لا توجد عمليات مسجلة في سجل التدقيق حالياً.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse ui-table-compact">
                <thead>
                  <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">التاريخ والوقت</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">المنفذ</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">العملية</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">الجدول / الكيان</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">التفاصيل والتغييرات</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">الحالة</th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap text-center">إجراء التراجع</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)]">
                  {auditLogs.map((log) => {
                    return (
                      <tr
                        key={log.id}
                        className="hover:bg-[var(--app-surface-2)]/60 transition-colors"
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap font-mono" dir="ltr">
                          {log.changed_at}
                        </td>
                        <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                          {log.changed_by}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              log.action === 'DELETE'
                                ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                : log.action === 'INSERT'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px]">
                          {log.table_name} · {log.record_id}
                        </td>
                        <td
                          className="py-2.5 px-3 max-w-xs truncate"
                          title={JSON.stringify(log.new_values || log.old_values || {})}
                        >
                          {log.new_values ? JSON.stringify(log.new_values) : log.old_values ? JSON.stringify(log.old_values) : '—'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            <ShieldCheck className="w-3 h-3" />
                            <span>مسجل بالتدقيق</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-center">
                          {log.old_values != null ? (
                            <button
                              type="button"
                              disabled={rollingBackId === log.id}
                              onClick={() => handleRollback(log)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                              title="استعادة الحالة السابقة المسجلة في السجل فوراً"
                            >
                              <RotateCcw className={`w-3 h-3 ${rollingBackId === log.id ? 'animate-spin' : ''}`} />
                              <span>{rollingBackId === log.id ? 'جاري...' : 'تراجع (Rollback)'}</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-[var(--app-muted)]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
