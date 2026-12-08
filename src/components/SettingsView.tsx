import React, { useEffect, useMemo, useState } from 'react';
import {
  Palette,
  Database,
  BellRing,
  Download,
  Check,
  FileSpreadsheet,
  RefreshCw,
  Mail,
  Send,
  ShieldCheck,
  RotateCcw,
  KeyRound,
  History,
  Users,
  Cloud,
  AlertCircle,
} from 'lucide-react';
import { changeOwnPassword, isSuperAdminAccount } from '../lib/authPermissions';
import { PermissionsView } from './PermissionsView';
import type { AppUserAccount, AuditLogRecord } from '../types/crm';
import { THEME_OPTIONS, type ThemeId } from '../lib/theme';
const GENERIC_OPEN_SOURCE_SQL = `-- NOUB-CRM Open-Source Core Schema (PostgreSQL / Supabase)
CREATE TABLE IF NOT EXISTS public.company_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  company_id TEXT NOT NULL UNIQUE DEFAULT 'default-company',
  company_name TEXT NOT NULL DEFAULT 'NOUB-CRM',
  company_tagline TEXT NOT NULL DEFAULT 'Open-Source Modular CRM',
  legal_name TEXT DEFAULT '',
  tax_id TEXT DEFAULT '',
  commercial_register TEXT DEFAULT '',
  primary_domain TEXT DEFAULT '',
  hq_label TEXT DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'EGP',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  departments JSONB NOT NULL DEFAULT '[]'::jsonb,
  branches JSONB NOT NULL DEFAULT '[]'::jsonb,
  projects JSONB NOT NULL DEFAULT '[]'::jsonb,
  initialized BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.app_users (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  display_label TEXT NOT NULL,
  department TEXT DEFAULT '',
  role_category TEXT NOT NULL DEFAULT 'employee',
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  allowed_views JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`;
import {
  fetchFullBackupExport,
  forceSyncCachesWithLatestSeed,
  getTaskAssignmentsLocal,
  loadAuditLogs,
  normalizeUnifiedTaskStatus,
  rollbackAuditLog,
  testDirectSupabaseConnection,
} from '../lib/dataService';
import {
  DEFAULT_ALERT_LEAD_DAYS,
  daysLeft,
  getAlertLeadDays,
  saveAlertLeadDays,
  getSupabaseConfig,
  saveSupabaseConfig,
  resetSupabaseConfig,
  getSupabaseClient,
} from '../lib/supabase';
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
  const isSuperAdmin = isSuperAdminAccount(currentUser);
  const canManageEmployees =
    isSuperAdmin || currentUser?.roleCategory === 'admin' || Boolean(currentUser?.canViewAdminDetails);
  const canViewSyncTab = isSuperAdmin || canExport;

  const [activeTab, setActiveTab] = useState<'appearance' | 'employees' | 'sync' | 'alerts' | 'audit'>(initialTab);

  useEffect(() => {
    if (initialTab === 'sync' && !canViewSyncTab) {
      setActiveTab('appearance');
    } else if (initialTab === 'employees' && !canManageEmployees) {
      setActiveTab('appearance');
    } else if (initialTab === 'audit' && !isSuperAdmin) {
      setActiveTab('appearance');
    } else {
      setActiveTab(initialTab);
    }
  }, [initialTab, canViewSyncTab, canManageEmployees, isSuperAdmin]);

  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const [copiedSql, setCopiedSql] = useState(false);
  const [showSqlPreview, setShowSqlPreview] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [syncedMsg, setSyncedMsg] = useState(false);
  const [dbTestResult, setDbTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingDb, setTestingDb] = useState(false);

  const [supabaseUrlInput, setSupabaseUrlInput] = useState(() => getSupabaseConfig().url);
  const [supabaseAnonKeyInput, setSupabaseAnonKeyInput] = useState(() => getSupabaseConfig().anonKey);
  const [supabaseConfigSaved, setSupabaseConfigSaved] = useState<string | null>(null);
  const [testingDirectSupabase, setTestingDirectSupabase] = useState(false);
  const [directSupabaseStatus, setDirectSupabaseStatus] = useState<{ ok: boolean; message: string } | null>(null);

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
    if (activeTab === 'audit' && isSuperAdmin) {
      fetchAuditLogs();
    }
  }, [activeTab, isSuperAdmin]);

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
    const tasks = getTaskAssignmentsLocal().filter((t) =>
      isSuperAdmin ? true : t.assigneeUserId === currentUser?.id
    );
    const list: CriticalDigestItem[] = [];
    tasks.forEach((t) => {
      const normalized = normalizeUnifiedTaskStatus(t.status);
      if (normalized === 'مكتمل' || normalized === 'ملغي' || !t.dueDate) return;
      const d = daysLeft(t.dueDate);
      if (d === null) return;
      list.push({
        id: t.id,
        sourceLabel: t.category,
        title: t.taskTitle,
        category: t.category,
        owner: t.assigneeName,
        statusLabel: normalized,
        dueDate: t.dueDate,
        daysLeft: d,
        urgency: d < 0 ? 'overdue' : d <= leadDays ? 'near' : 'scheduled',
        isHighPriority: t.priority === 'حرجة' || t.priority === 'عالية',
      });
    });
    return filterDigestItemsBySettings(list, emailSettings);
  }, [leadDays, emailSettings, isSuperAdmin, currentUser?.id]);

  const handleCopySql = async () => {
    await navigator.clipboard.writeText(GENERIC_OPEN_SOURCE_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleDownloadSql = () => {
    const blob = new Blob([GENERIC_OPEN_SOURCE_SQL], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'noub_crm_open_source_schema.sql';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadBackupJson = async () => {
    setDownloadingBackup(true);
    try {
      const data = await fetchFullBackupExport();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `noub_crm_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingBackup(false);
    }
  };

  const handleSyncCache = async () => {
    await forceSyncCachesWithLatestSeed();
    setSyncedMsg(true);
    onCacheSynced?.();
    setTimeout(() => setSyncedMsg(false), 2500);
  };

  const handleTestDb = async () => {
    setTestingDb(true);
    const res = await testDirectSupabaseConnection();
    setDbTestResult({
      ok: res.connected,
      message: res.connected
        ? 'الخادم وقاعدة البيانات متصلان والمزامنة الفورية SSE مفعلة.'
        : res.errorMessage || 'تعذر الاتصال بالخادم.',
    });
    setTestingDb(false);
  };

  const handleSaveSupabaseConfig = () => {
    if (!supabaseUrlInput.trim() || !supabaseAnonKeyInput.trim()) {
      setSupabaseConfigSaved('يرجى إدخال رابط المشروع والمفتاح العام.');
      return;
    }
    saveSupabaseConfig(supabaseUrlInput, supabaseAnonKeyInput);
    setSupabaseConfigSaved('تم حفظ بيانات الاتصال بسوبابيز بنجاح في المتصفح!');
    setTimeout(() => setSupabaseConfigSaved(null), 3000);
  };

  const handleResetSupabaseConfig = () => {
    resetSupabaseConfig();
    setSupabaseUrlInput('');
    setSupabaseAnonKeyInput('');
    setDirectSupabaseStatus(null);
    setSupabaseConfigSaved('تم إعادة ضبط الاتصال للوضع المحلي.');
    setTimeout(() => setSupabaseConfigSaved(null), 3000);
  };

  const handleTestDirectSupabase = async () => {
    if (!supabaseUrlInput.trim() || !supabaseAnonKeyInput.trim()) {
      setDirectSupabaseStatus({ ok: false, message: 'يرجى إدخال رابط المشروع ومفتاح Anon أولاً.' });
      return;
    }
    setTestingDirectSupabase(true);
    try {
      saveSupabaseConfig(supabaseUrlInput, supabaseAnonKeyInput);
      const client = getSupabaseClient();
      const { error } = await client.from('app_users').select('id').limit(1);
      if (error) {
        setDirectSupabaseStatus({ ok: false, message: `تعذر الاتصال بقاعدة Supabase: ${error.message}` });
      } else {
        setDirectSupabaseStatus({ ok: true, message: 'الاتصال المباشر بقاعدة Supabase سليم 100% وجداول النظام متاحة!' });
      }
    } catch (err: unknown) {
      setDirectSupabaseStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'خطأ في الاتصال بسوبابيز.',
      });
    } finally {
      setTestingDirectSupabase(false);
    }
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
      setDigestFeedback('يرجى إدخال بريد إلكتروني صحيح للمستلم قبل الإرسال.');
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
    if (newPwd.trim().length < 8) {
      setPwdMsg({ ok: false, text: 'يجب ألا تقل كلمة المرور الجديدة عن 8 أحرف.' });
      return;
    }
    if (newPwd.trim() !== confirmPwd.trim()) {
      setPwdMsg({ ok: false, text: 'كلمة المرور غير متطابقة مع التأكيد.' });
      return;
    }
    setSavingPwd(true);
    try {
      const updatedUsers = await changeOwnPassword(currentUser.id, newPwd.trim());
      const updatedSelf = updatedUsers.find((u) => u.id === currentUser.id) || currentUser;
      onUserUpdated?.(updatedSelf);
      setNewPwd('');
      setConfirmPwd('');
      setPwdMsg({ ok: true, text: 'تم تحديث كلمة مرور حسابك وتشفيرها بنجاح.' });
    } catch (err: any) {
      setPwdMsg({ ok: false, text: err?.message || 'تعذر تحديث كلمة المرور.' });
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="space-y-5">
      {!hideTabs && (
        <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold">إعدادات النظام والمظهر والأمان</h3>
            <p className="text-xs text-[var(--app-muted)] mt-1">
              سمات الواجهة، تحديث كلمة المرور، النسخ الاحتياطي، وإعدادات التنبيهات.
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
                <span>المستخدمون والحسابات</span>
              </button>
            )}
            {canViewSyncTab && (
              <button
                type="button"
                onClick={() => setActiveTab('sync')}
                className={`ui-tab-btn ${activeTab === 'sync' ? 'ui-tab-btn-active' : ''}`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>المزامنة والنسخ الاحتياطي</span>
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
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('audit')}
                className={`ui-tab-btn ${activeTab === 'audit' ? 'ui-tab-btn-active' : ''}`}
              >
                <History className="w-3.5 h-3.5" />
                <span>سجل التغييرات</span>
              </button>
            )}
          </div>
        </div>
      )}

      {activeTab === 'employees' && canManageEmployees && currentUser && (
        <PermissionsView
          currentUserId={currentUser.id}
          onUsersChanged={(updated) => onUsersChanged?.(updated)}
        />
      )}

      {activeTab === 'appearance' && (
        <div className="card-2027 p-6 space-y-4">
          <div>
            <h4 className="text-sm font-bold">مظهر لوحة التحكم وأنماط الإضاءة</h4>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              اختر السمة المريحة للعمل عبر جميع الشاشات.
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
                      <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: t.swatchSidebar }} />
                      <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: t.swatchAccent }} />
                      <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: t.swatchBg }} />
                    </div>
                    {selected && <span className="text-[10px] font-bold text-[var(--app-accent)]">مُفعل</span>}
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
                    تُخزّن كلمات المرور بتجزئة مشفرة وآمنة (8 أحرف على الأقل).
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
                    minLength={8}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="8 أحرف على الأقل"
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
                    minLength={8}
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

      {activeTab === 'sync' && canViewSyncTab && (
        <div className="space-y-4">
          {/* كارت الربط المباشر مع Supabase Cloud للمتصفح واستضافة GitHub Pages */}
          <div className="card-2027 p-5 space-y-4 border-2 border-[var(--app-accent)]/20 bg-gradient-to-br from-[var(--app-surface)] to-[var(--app-surface-2)]">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Cloud className="w-5 h-5 text-[var(--app-accent)]" />
                <div>
                  <h4 className="text-sm font-bold flex items-center gap-2">
                    <span>الاتصال المباشر بقاعدة بيانات Supabase الحية</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-mono font-bold">
                      Direct Browser Sync
                    </span>
                  </h4>
                  <p className="text-xs text-[var(--app-muted)] mt-0.5">
                    يمكّن موقعك على GitHub Pages من الاتصال بقاعدة بيانات Supabase الخاصة بك وحفظ البيانات حياً من المتصفح بدون وسيط.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  رابط المشروع في Supabase (Project URL)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={supabaseUrlInput}
                  onChange={(e) => setSupabaseUrlInput(e.target.value)}
                  placeholder="https://xxxxxxxxxxxxxxxxxxxx.supabase.co"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  المفتاح العام (anon / public API key)
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={supabaseAnonKeyInput}
                  onChange={(e) => setSupabaseAnonKeyInput(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-[var(--app-border)]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestDirectSupabase}
                  disabled={testingDirectSupabase}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer hover:opacity-95"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{testingDirectSupabase ? 'جاري اختبار الاتصال...' : 'فحص الاتصال بسوبابيز'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveSupabaseConfig}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] text-xs font-bold cursor-pointer hover:bg-[var(--app-surface-2)]"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>حفظ البيانات بالمتصفح</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetSupabaseConfig}
                  className="px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs font-medium text-[var(--app-muted)] cursor-pointer hover:text-red-500"
                >
                  إعادة الضبط
                </button>
              </div>
              {supabaseConfigSaved && (
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {supabaseConfigSaved}
                </span>
              )}
            </div>

            {directSupabaseStatus && (
              <div
                className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                  directSupabaseStatus.ok
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                    : 'bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/20'
                }`}
              >
                {directSupabaseStatus.ok ? (
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{directSupabaseStatus.message}</span>
              </div>
            )}
          </div>

          <div className="card-2027 p-5 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[var(--app-accent)]" />
                <h4 className="text-sm font-bold">هيكلة قاعدة البيانات SQL</h4>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{copiedSql ? 'تم نسخ SQL' : 'نسخ SQL'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSql}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل .sql</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSqlPreview((v) => !v)}
                  className="px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold text-[var(--app-muted)] cursor-pointer"
                >
                  {showSqlPreview ? 'إخفاء المعاينة' : 'معاينة'}
                </button>
              </div>
            </div>
            {showSqlPreview && (
              <textarea
                readOnly
                dir="ltr"
                value={GENERIC_OPEN_SOURCE_SQL}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full h-56 p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-mono"
              />
            )}
          </div>

          {isSuperAdmin && (
            <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>النسخة الاحتياطية الكاملة لقاعدة البيانات (JSON Backup)</span>
                </h4>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  تصدير كافة الجداول والأرشيف المركزي وسجل القرارات والمستخدمين بصيغة JSON.
                </p>
              </div>
              <button
                type="button"
                disabled={downloadingBackup}
                onClick={handleDownloadBackupJson}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadingBackup ? 'جاري التجهيز...' : 'تحميل النسخة الاحتياطية'}</span>
              </button>
            </div>
          )}

          <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold">فحص الاتصال بالخادم وتحديث العرض</p>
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{testingDb ? 'جاري الفحص...' : 'اختبار الاتصال'}</span>
              </button>
              <button
                type="button"
                onClick={handleSyncCache}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                {syncedMsg ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>{syncedMsg ? 'تم التحديث' : 'تحديث البيانات من الخادم'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setLeadDays(DEFAULT_ALERT_LEAD_DAYS)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--app-border)] text-[11px] text-[var(--app-muted)] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>الافتراضي</span>
              </button>
            </div>

            <div className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[var(--app-accent)]" />
                  <h4 className="text-sm font-bold">الملخص البريدي اليومي</h4>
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
                    placeholder="alerts@company.example"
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

              <p className="text-[11px] text-[var(--app-muted)]">
                جاهز للإرسال حالياً: <strong>{previewItems.length}</strong> بند · حالة الخادم:{' '}
                {emailStatus.backendAvailable ? (emailStatus.configured ? emailStatus.provider : 'متصل بدون مفتاح SMTP') : 'معاينة محلية'}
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingDigest ? 'جاري الإرسال...' : 'إرسال ملخص تجريبي'}</span>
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
                إعادة ضبط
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

      {activeTab === 'audit' && isSuperAdmin && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--app-border)]">
            <div>
              <h4 className="text-base font-bold">سجل المراجعة والتدقيق (Audit Log)</h4>
              <p className="text-xs text-[var(--app-muted)]">
                سجل الحركات الإدارية على مستوى النظام (متاح للمشرف العام فقط).
              </p>
            </div>
            <button
              type="button"
              onClick={fetchAuditLogs}
              disabled={loadingAudit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
              <span>تحديث السجل</span>
            </button>
          </div>

          {auditActionMsg && (
            <div className="p-3 rounded-lg border border-[var(--app-border)] text-xs font-semibold">
              {auditActionMsg.text}
            </div>
          )}

          {loadingAudit ? (
            <div className="py-10 text-center text-xs text-[var(--app-muted)]">جاري تحميل السجل...</div>
          ) : auditLogs.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--app-muted)]">لا توجد عمليات مسجلة بعد.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse ui-table-compact">
                <thead>
                  <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                    <th className="py-2 px-3">التاريخ</th>
                    <th className="py-2 px-3">المنفذ</th>
                    <th className="py-2 px-3">العملية</th>
                    <th className="py-2 px-3">الجدول</th>
                    <th className="py-2 px-3">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 px-3 font-mono" dir="ltr">{log.changed_at}</td>
                      <td className="py-2 px-3 font-semibold">{log.changed_by}</td>
                      <td className="py-2 px-3">{log.action}</td>
                      <td className="py-2 px-3 font-mono">{log.table_name}</td>
                      <td className="py-2 px-3">
                        {log.old_values != null ? (
                          <button
                            type="button"
                            disabled={rollingBackId === log.id}
                            onClick={() => handleRollback(log)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>تراجع</span>
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
