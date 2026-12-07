import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { isSuperAdminAccount } from '../lib/authPermissions';
import {
  deleteApprovedCompanyRecord,
  fetchApprovedCompanyRecords,
  fetchCleanSupabaseSql,
  fetchCompanySettings,
  fetchFullBackupExport,
  fetchWorkspaceResets,
  restoreFullBackupApi,
  saveCompanySettings,
  subscribeLocalDataChanged,
  triggerZeroWorkspaces,
} from '../lib/dataService';
import type {
  AppUserAccount,
  CompanyApprovedRecord,
  CompanySettings,
  UserWorkspaceResetItem,
} from '../types/crm';

interface CompanySetupViewProps {
  currentUser: AppUserAccount;
  onSettingsUpdated?: (settings: CompanySettings) => void;
}

export const CompanySetupView: React.FC<CompanySetupViewProps> = ({
  currentUser,
  onSettingsUpdated,
}) => {
  const isSuperAdmin = isSuperAdminAccount(currentUser);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [approvedRecords, setApprovedRecords] = useState<CompanyApprovedRecord[]>([]);
  const [resets, setResets] = useState<UserWorkspaceResetItem[]>([]);
  const [newDeptName, setNewDeptName] = useState('');
  const [newProjectCode, setNewProjectCode] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmZeroOpen, setConfirmZeroOpen] = useState(false);
  const [showGuideSql, setShowGuideSql] = useState(false);
  const [cleanSqlText, setCleanSqlText] = useState('');
  const [sqlCopied, setSqlCopied] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [cfg, recs] = await Promise.all([
        fetchCompanySettings(),
        fetchApprovedCompanyRecords(),
      ]);
      setSettings(cfg);
      setApprovedRecords(recs);
      if (isSuperAdmin) {
        const rst = await fetchWorkspaceResets();
        setResets(rst);
      }
    } catch (err: unknown) {
      setMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'تعذر تحميل إعدادات الشركة.',
      });
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadAll();
    return subscribeLocalDataChanged(() => {
      loadAll();
    });
  }, [loadAll]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMsg(null);
    try {
      const updated = await saveCompanySettings(settings);
      setSettings(updated);
      onSettingsUpdated?.(updated);
      setMsg({ tone: 'ok', text: 'تم حفظ بيانات الشركة وإعداداتها في قاعدة البيانات بنجاح.' });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'فشل الحفظ.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddDepartment = () => {
    if (!settings || !newDeptName.trim()) return;
    setSettings({
      ...settings,
      departments: [
        ...settings.departments,
        { id: `dept-${Date.now()}`, name: newDeptName.trim() },
      ],
    });
    setNewDeptName('');
  };

  const handleAddProject = () => {
    if (!settings || !newProjectName.trim()) return;
    setSettings({
      ...settings,
      projects: [
        ...settings.projects,
        {
          id: `prj-${Date.now()}`,
          code: newProjectCode.trim() || `PRJ-${settings.projects.length + 1}`,
          name: newProjectName.trim(),
        },
      ],
    });
    setNewProjectCode('');
    setNewProjectName('');
  };

  const handleExportBackup = async () => {
    try {
      const backup = await fetchFullBackupExport();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `noub_crm_full_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setMsg({ tone: 'ok', text: 'تم تصدير النسخة الاحتياطية الكاملة بصيغة JSON بنجاح.' });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر التصدير.' });
    }
  };

  const handleRestoreUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await restoreFullBackupApi(parsed);
      setMsg({
        tone: 'ok',
        text: `تمت الاستعادة والتحقق بنجاح (${res.restoredArchiveCount} بند أرشيف · ${res.restoredTasksCount} مهمة).`,
      });
      await loadAll();
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'فشل استعادة النسخة.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleZeroWorkspaces = async () => {
    try {
      const res = await triggerZeroWorkspaces();
      setConfirmZeroOpen(false);
      setMsg({
        tone: 'ok',
        text: `تم تصفير مساحات ${res.resetsCount} حساباً ونقل ${res.clearedTasks} مهمة قديمة إلى الأرشيف المركزي (Class C).`,
      });
      await loadAll();
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'فشل تصفير المساحات.' });
    }
  };

  if (!settings) {
    return (
      <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
        جاري تحميل ملف تأسيس الشركة...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4 border-r-4 border-r-[var(--app-accent)]">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[var(--app-accent)]" />
            <h2 className="text-lg font-bold">إعدادات تأسيس الشركة والهوية المؤسسية</h2>
          </div>
          <p className="text-xs text-[var(--app-muted)] mt-1">
            نموذج NOUB-CRM العام: لا يحتوي على أي بيانات ثابتة لشركة سابقة. أدخل اسم شركتك وأقسامها ومشاريعها أو اعتمد السجلات من الأرشيف المركزي.
          </p>
        </div>

        {isSuperAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>نسخة احتياطية كاملة (JSON)</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>استعادة واختبار نسخة</span>
              <input type="file" accept="application/json" onChange={handleRestoreUpload} className="hidden" />
            </label>
          </div>
        )}
      </div>

      {isSuperAdmin && (
        <div className="card-2027 p-4 space-y-3 border border-[var(--app-border)] bg-[var(--app-surface-2)]/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[var(--app-accent)]">
                <Database className="w-4 h-4" />
                <h3 className="text-sm font-bold">
                  منهجية العمل الصحيحة + ملف SQL النظيف لـ Supabase
                </h3>
              </div>
              <p className="text-xs text-[var(--app-muted)] mt-0.5">
                جميع بياناتك القديمة محفوظة بالكامل داخل أرشيف المشرف العام وبنك الأسئلة. اتبع الخطوات الأربع بالترتيب لتجهيز النظام وقاعدة البيانات بشكل نظيف:
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const next = !showGuideSql;
                setShowGuideSql(next);
                if (next && !cleanSqlText) {
                  try {
                    const res = await fetchCleanSupabaseSql();
                    setCleanSqlText(res.sql);
                  } catch (err: unknown) {
                    setMsg({
                      tone: 'err',
                      text: err instanceof Error ? err.message : 'تعذر تحميل ملف SQL النظيف.',
                    });
                  }
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{showGuideSql ? 'إخفاء خطة العمل و SQL' : 'عرض خطة العمل وملف SQL النظيف'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
            <div className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">
              <p className="font-bold text-[var(--app-accent)]">1. تجهيز Supabase النظيف</p>
              <p className="text-[var(--app-muted)] mt-1">
                انسخ أو نزّل ملف <strong>clean_noub_crm_supabase.sql</strong> ونفّذه في Supabase SQL Editor لتأسيس الجداول الموحدة بدون تكرار أو أخطاء ترحيل.
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">
              <p className="font-bold text-[var(--app-accent)]">2. تأسيس هوية الشركة هنا</p>
              <p className="text-[var(--app-muted)] mt-1">
                املأ اسم الشركة والأقسام والمشاريع في النموذج أدناه واحفظه؛ ستبقى مساحات باقي الموظفين فارغة تماماً حتى تبدأ بالتوزيع.
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">
              <p className="font-bold text-[var(--app-accent)]">3. الإجابة في بنك الأسئلة</p>
              <p className="text-[var(--app-muted)] mt-1">
                افتح تبويب <strong>بنك أسئلة المراجعة</strong> لإكمال الأسئلة الأصلية ومراجعة القرارات الـ36 وبنود السجل بنداً ببند.
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">
              <p className="font-bold text-[var(--app-accent)]">4. الاعتماد والتوزيع من الأرشيف</p>
              <p className="text-[var(--app-muted)] mt-1">
                من تبويب <strong>البيانات الأصلية (Class C)</strong> راجع البنود الأساسية والتعارضات وحوّل الصحيح منها لتعريف الشركة أو لمهام جديدة.
              </p>
            </div>
          </div>

          {showGuideSql && (
            <div className="space-y-2 pt-2 border-t border-[var(--app-border)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold font-mono" dir="ltr">
                  clean_noub_crm_supabase.sql
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!cleanSqlText}
                    onClick={async () => {
                      if (!cleanSqlText) return;
                      await navigator.clipboard.writeText(cleanSqlText);
                      setSqlCopied(true);
                      setTimeout(() => setSqlCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{sqlCopied ? 'تم النسخ!' : 'نسخ كود SQL'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!cleanSqlText}
                    onClick={() => {
                      if (!cleanSqlText) return;
                      const blob = new Blob([cleanSqlText], { type: 'text/sql;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'clean_noub_crm_supabase.sql';
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل .sql</span>
                  </button>
                </div>
              </div>
              <pre
                dir="ltr"
                className="max-h-64 overflow-auto p-3 rounded-lg bg-slate-950 text-slate-100 text-[11px] font-mono leading-relaxed text-left"
              >
                {cleanSqlText || '-- جاري تحميل ملف SQL النظيف...'}
              </pre>
            </div>
          )}
        </div>
      )}

      {msg && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
            msg.tone === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {msg.tone === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Company Settings Form */}
      <form onSubmit={handleSaveSettings} className="card-2027 p-5 space-y-4">
        <h3 className="text-sm font-bold border-b border-[var(--app-border)] pb-2">
          1. البيانات التعريفية الأساسية للشركة
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">اسم الشركة / المنصة</label>
            <input
              type="text"
              required
              value={settings.companyName}
              onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
              className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">الوصف المختصر للنظام</label>
            <input
              type="text"
              value={settings.companyTagline}
              onChange={(e) => setSettings({ ...settings, companyTagline: e.target.value })}
              className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">الاسم القانوني الكامل</label>
            <input
              type="text"
              value={settings.legalName}
              onChange={(e) => setSettings({ ...settings, legalName: e.target.value })}
              className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">رقم السجل التجاري</label>
            <input
              type="text"
              dir="ltr"
              value={settings.commercialRegister}
              onChange={(e) => setSettings({ ...settings, commercialRegister: e.target.value })}
              className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-left font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">رقم التسجيل الضريبي</label>
            <input
              type="text"
              dir="ltr"
              value={settings.taxId}
              onChange={(e) => setSettings({ ...settings, taxId: e.target.value })}
              className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-left font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">النطاق الرئيسي (Domain)</label>
            <input
              type="text"
              dir="ltr"
              value={settings.primaryDomain}
              onChange={(e) => setSettings({ ...settings, primaryDomain: e.target.value })}
              placeholder="example.com"
              className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-left font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">المقر الرئيسي</label>
            <input
              type="text"
              value={settings.hqLabel}
              onChange={(e) => setSettings({ ...settings, hqLabel: e.target.value })}
              className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">العملة الافتراضية</label>
            <input
              type="text"
              dir="ltr"
              value={settings.currencyCode}
              onChange={(e) => setSettings({ ...settings, currencyCode: e.target.value })}
              className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-left font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">رابط الشعار (اختياري)</label>
            <input
              type="text"
              dir="ltr"
              value={settings.logoUrl}
              onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
              className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-left font-mono"
            />
          </div>
        </div>

        {/* Departments & Projects Builders */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--app-border)]">
          <div className="space-y-2">
            <h4 className="text-xs font-bold">الأقسام والإدارات المعتمدة ({settings.departments.length})</h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="اسم القسم الجديد..."
                className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
              <button
                type="button"
                onClick={handleAddDepartment}
                className="px-3 py-1.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة</span>
              </button>
            </div>
            <div className="space-y-1">
              {settings.departments.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[var(--app-surface-2)] text-xs"
                >
                  <span>{d.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        departments: settings.departments.filter((x) => x.id !== d.id),
                      })
                    }
                    className="text-rose-500 hover:opacity-75 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold">المشاريع / التطبيقات ({settings.projects.length})</h4>
            <div className="flex gap-2">
              <input
                type="text"
                value={newProjectCode}
                onChange={(e) => setNewProjectCode(e.target.value)}
                placeholder="الرمز"
                className="w-20 px-2.5 py-1.5 text-xs font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="اسم المشروع أو التطبيق..."
                className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
              <button
                type="button"
                onClick={handleAddProject}
                className="px-3 py-1.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة</span>
              </button>
            </div>
            <div className="space-y-1">
              {settings.projects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[var(--app-surface-2)] text-xs"
                >
                  <span>
                    <strong className="font-mono ml-2">{p.code}</strong>
                    {p.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        projects: settings.projects.filter((x) => x.id !== p.id),
                      })
                    }
                    className="text-rose-500 hover:opacity-75 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[var(--app-accent)] hover:opacity-90 text-white text-xs font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ إعدادات الشركة'}</span>
          </button>
        </div>
      </form>

      {/* Approved Company Records promoted from Class C Archive */}
      <div className="card-2027 p-5 space-y-3">
        <h3 className="text-sm font-bold">
          2. بيانات الشركة الرسمية المعتمدة من الأرشيف ({approvedRecords.length})
        </h3>
        {approvedRecords.length === 0 ? (
          <p className="text-xs text-[var(--app-muted)] py-4">
            لم يتم اعتماد سجلات تاريخية بعد. يمكن للمشرف العام مراجعة الأرشيف (Class C) واعتماد البنود الصحيحة لتظهر هنا رسمياً.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {approvedRecords.map((rec) => (
              <div
                key={rec.id}
                className="p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--app-accent)]">{rec.section}</span>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => deleteApprovedCompanyRecord(rec.id)}
                      className="text-rose-500 hover:opacity-75 cursor-pointer"
                      title="إزالة من السجل المعتمد"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="font-bold">{rec.title}</p>
                <p className="text-[var(--app-muted)]">{rec.valueSummary}</p>
                <p className="text-[10px] text-[var(--app-muted)]">
                  اعتماد: {rec.approvedBy} · {rec.approvedAt.slice(0, 10)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Super Admin Operational Zeroing Panel */}
      {isSuperAdmin && (
        <div className="card-2027 p-5 space-y-3 border border-rose-500/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <ShieldAlert className="w-4 h-4" />
                <h3 className="text-sm font-bold">تصفير مساحات المستخدمين ومديري المبيعات ومديري الفرق</h3>
              </div>
              <p className="text-xs text-[var(--app-muted)] mt-1">
                ينقل أي مهام قديمة مرتبطة بالمستخدمين العاديين ومديري المبيعات ومديري الفرق إلى الأرشيف المركزي (Class C) بحيث تبدأ حساباتهم نظيفة وفارغة تماماً.
              </p>
            </div>
            {!confirmZeroOpen ? (
              <button
                type="button"
                onClick={() => setConfirmZeroOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تصفير مساحات المستخدمين</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleZeroWorkspaces}
                  className="px-3 py-1.5 rounded bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  تأكيد التصفير ونقل المهام للأرشيف
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmZeroOpen(false)}
                  className="px-3 py-1.5 rounded bg-[var(--app-surface-2)] text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>

          {resets.length > 0 && (
            <div className="text-[11px] text-[var(--app-muted)] pt-2 border-t border-[var(--app-border)]">
              سجل عمليات التصفير الموثقة ({resets.length}): آخر عملية بواسطة {resets[resets.length - 1]?.resetBy} في{' '}
              {resets[resets.length - 1]?.resetAt.slice(0, 16).replace('T', ' ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
