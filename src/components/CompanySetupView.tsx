import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Building2,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Edit3,
  FolderOutput,
  GitCommitHorizontal,
  LayoutGrid,
  ListOrdered,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { isSuperAdminAccount } from '../lib/authPermissions';
import {
  deleteApprovedCompanyRecord,
  fetchApprovedCompanyRecords,
  fetchCleanSupabaseSql,
  fetchCompanySettings,
  fetchFullBackupExport,
  fetchWorkspaceResets,
  moveApprovedCompanyRecordsToFutureApi,
  renumberApprovedCompanyRecordsApi,
  reorderApprovedCompanyRecordsApi,
  restoreFullBackupApi,
  saveApprovedCompanyRecord,
  saveCompanySettings,
  subscribeLocalDataChanged,
  triggerZeroWorkspaces,
} from '../lib/dataService';
import type {
  AppUserAccount,
  CompanyApprovedRecord,
  CompanySettings,
  FutureProjectGroup,
  UserWorkspaceResetItem,
} from '../types/crm';
import { CompanyDecisionsTimeline, FUTURE_GROUP_OPTIONS } from './CompanyDecisionsTimeline';

interface CompanySetupViewProps {
  currentUser: AppUserAccount;
  onSettingsUpdated?: (settings: CompanySettings) => void;
}

const APPROVED_SECTION_LABELS: Record<CompanyApprovedRecord['section'], string> = {
  identity: 'هوية الشركة والتأسيس',
  departments: 'الأقسام والهيكل التنظيمي',
  employees: 'القيادة وفريق العمل',
  apps: 'التطبيقات والمنصات',
  partners: 'الشركاء والجهات المتعاقدة',
  finance: 'المالية والموردون والبنوك',
  legal: 'الشؤون القانونية والتراخيص',
  infrastructure: 'البنية التحتية والخوادم والشبكة',
  governance: 'الحوكمة وسجل القرارات',
};

export const CompanySetupView: React.FC<CompanySetupViewProps> = ({
  currentUser,
  onSettingsUpdated,
}) => {
  const isSuperAdmin = isSuperAdminAccount(currentUser);
  const canManageApprovedRecords = isSuperAdmin || currentUser.roleCategory === 'admin';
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

  // Approved Company Records filtering, inline editing, adding & auto-renumber
  const [recSearch, setRecSearch] = useState('');
  const [recSectionFilter, setRecSectionFilter] = useState<string>('all');
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [editRecDraft, setEditRecDraft] = useState<{
    recordNumber: number;
    section: CompanyApprovedRecord['section'];
    title: string;
    valueSummary: string;
  }>({ recordNumber: 1, section: 'identity', title: '', valueSummary: '' });
  const [savingRecId, setSavingRecId] = useState<string | null>(null);
  const [renumberingRecs, setRenumberingRecs] = useState(false);
  const [reorderingRecId, setReorderingRecId] = useState<string | null>(null);
  const [jumpRecId, setJumpRecId] = useState<string | null>(null);
  const [jumpRecVal, setJumpRecVal] = useState<string>('');
  const [showAddRecForm, setShowAddRecForm] = useState(false);
  const [newRecSection, setNewRecSection] = useState<CompanyApprovedRecord['section']>('identity');
  const [newRecTitle, setNewRecTitle] = useState('');
  const [newRecSummary, setNewRecSummary] = useState('');
  const [newRecNumber, setNewRecNumber] = useState<string>('');
  const [recViewMode, setRecViewMode] = useState<'timeline' | 'cards'>('timeline');
  const [selectedRecIds, setSelectedRecIds] = useState<string[]>([]);
  const [bulkMoveGroup, setBulkMoveGroup] = useState<FutureProjectGroup>('kuwait_subsidiary');
  const [movingRecsBusy, setMovingRecsBusy] = useState(false);
  const [cardMovePickerId, setCardMovePickerId] = useState<string | null>(null);
  const [cardMoveGroup, setCardMoveGroup] = useState<FutureProjectGroup>('kuwait_subsidiary');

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

  const handleAddDepartment = async () => {
    if (!settings) return;
    const clean = newDeptName.trim();
    if (!clean) {
      setMsg({ tone: 'err', text: 'يرجى كتابة اسم القسم أولاً قبل الضغط على إضافة.' });
      return;
    }
    const nextSettings: CompanySettings = {
      ...settings,
      departments: [...settings.departments, { id: `dept-${Date.now()}`, name: clean }],
    };
    setSettings(nextSettings);
    setNewDeptName('');
    setSaving(true);
    setMsg(null);
    try {
      const updated = await saveCompanySettings(nextSettings);
      setSettings(updated);
      onSettingsUpdated?.(updated);
      setMsg({ tone: 'ok', text: `تمت إضافة القسم (${clean}) وحفظه في قاعدة البيانات بنجاح.` });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر حفظ القسم الجديد.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDepartment = async (deptId: string, deptName: string) => {
    if (!settings) return;
    const nextSettings: CompanySettings = {
      ...settings,
      departments: settings.departments.filter((x) => x.id !== deptId),
    };
    setSettings(nextSettings);
    setSaving(true);
    setMsg(null);
    try {
      const updated = await saveCompanySettings(nextSettings);
      setSettings(updated);
      onSettingsUpdated?.(updated);
      setMsg({ tone: 'ok', text: `تم حذف القسم (${deptName}) وحفظ التعديل بنجاح.` });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر حذف القسم.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddProject = async () => {
    if (!settings) return;
    const cleanName = newProjectName.trim();
    if (!cleanName) {
      setMsg({ tone: 'err', text: 'يرجى كتابة اسم المشروع أو التطبيق أولاً قبل الإضافة.' });
      return;
    }
    const code = newProjectCode.trim() || `PRJ-${settings.projects.length + 1}`;
    const nextSettings: CompanySettings = {
      ...settings,
      projects: [...settings.projects, { id: `prj-${Date.now()}`, code, name: cleanName }],
    };
    setSettings(nextSettings);
    setNewProjectCode('');
    setNewProjectName('');
    setSaving(true);
    setMsg(null);
    try {
      const updated = await saveCompanySettings(nextSettings);
      setSettings(updated);
      onSettingsUpdated?.(updated);
      setMsg({ tone: 'ok', text: `تمت إضافة المشروع (${cleanName}) وحفظه في قاعدة البيانات بنجاح.` });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر حفظ المشروع الجديد.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async (projId: string, projName: string) => {
    if (!settings) return;
    const nextSettings: CompanySettings = {
      ...settings,
      projects: settings.projects.filter((x) => x.id !== projId),
    };
    setSettings(nextSettings);
    setSaving(true);
    setMsg(null);
    try {
      const updated = await saveCompanySettings(nextSettings);
      setSettings(updated);
      onSettingsUpdated?.(updated);
      setMsg({ tone: 'ok', text: `تم حذف المشروع (${projName}) وحفظ التعديل بنجاح.` });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر حذف المشروع.' });
    } finally {
      setSaving(false);
    }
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

  const handleStartEditRec = (rec: CompanyApprovedRecord, fallbackIdx: number) => {
    setEditingRecId(rec.id);
    setEditRecDraft({
      recordNumber: rec.recordNumber || fallbackIdx + 1,
      section: rec.section,
      title: rec.title,
      valueSummary: rec.valueSummary,
    });
  };

  const handleSaveEditRec = async (recId: string) => {
    if (!canManageApprovedRecords || !editRecDraft.title.trim()) return;
    setSavingRecId(recId);
    setMsg(null);
    try {
      const next = await saveApprovedCompanyRecord({
        id: recId,
        recordNumber: Number(editRecDraft.recordNumber) || undefined,
        section: editRecDraft.section,
        title: editRecDraft.title.trim(),
        valueSummary: editRecDraft.valueSummary.trim(),
      });
      setApprovedRecords(next);
      setEditingRecId(null);
      setMsg({ tone: 'ok', text: 'تم حفظ تعديلات بند الشركة الرسمي بنجاح.' });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر حفظ التعديل.' });
    } finally {
      setSavingRecId(null);
    }
  };

  const handleAddApprovedRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageApprovedRecords || !newRecTitle.trim()) return;
    setMsg(null);
    try {
      const next = await saveApprovedCompanyRecord({
        section: newRecSection,
        title: newRecTitle.trim(),
        valueSummary: newRecSummary.trim(),
        recordNumber: newRecNumber.trim() ? Number(newRecNumber) : undefined,
      });
      setApprovedRecords(next);
      setNewRecTitle('');
      setNewRecSummary('');
      setNewRecNumber('');
      setShowAddRecForm(false);
      setMsg({ tone: 'ok', text: 'تمت إضافة المعلومة الرسمية الجديدة وترقيمها في سجل الشركة.' });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر إضافة المعلومة.' });
    }
  };

  const handleRenumberRecords = async () => {
    if (!canManageApprovedRecords) return;
    setRenumberingRecs(true);
    setMsg(null);
    try {
      const next = await renumberApprovedCompanyRecordsApi();
      setApprovedRecords(next);
      setMsg({ tone: 'ok', text: `تم إعادة ترتيب وترقيم (${next.length}) معلومة تلقائياً حسب الأقسام.` });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر إعادة الترقيم.' });
    } finally {
      setRenumberingRecs(false);
    }
  };

  const handleReorderDirection = async (recId: string, direction: 'up' | 'down') => {
    if (!canManageApprovedRecords) return;
    setReorderingRecId(recId);
    setMsg(null);
    try {
      const next = await reorderApprovedCompanyRecordsApi({ recordId: recId, direction });
      setApprovedRecords(next);
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر تغيير الترتيب.' });
    } finally {
      setReorderingRecId(null);
    }
  };

  const handleJumpRecordNumber = async (recId: string) => {
    if (!canManageApprovedRecords) return;
    const parsed = Math.max(1, Number(jumpRecVal) || 1);
    setReorderingRecId(recId);
    setMsg(null);
    try {
      const next = await reorderApprovedCompanyRecordsApi({
        recordId: recId,
        targetNumber: parsed,
      });
      setApprovedRecords(next);
      setJumpRecId(null);
      setMsg({ tone: 'ok', text: `تم نقل البند وتثبيته في الترتيب #${Math.min(parsed, next.length)} بنجاح.` });
    } catch (err: unknown) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'تعذر نقل البند للرقم المطلوب.' });
    } finally {
      setReorderingRecId(null);
    }
  };

  const toggleRecSelection = (recId: string) => {
    setSelectedRecIds((prev) =>
      prev.includes(recId) ? prev.filter((id) => id !== recId) : [...prev, recId]
    );
  };

  const handleMoveRecordsToFuture = async (
    recordIds: string[],
    projectGroup: FutureProjectGroup
  ) => {
    if (!canManageApprovedRecords || recordIds.length === 0) return;
    setMovingRecsBusy(true);
    setMsg(null);
    try {
      const res = await moveApprovedCompanyRecordsToFutureApi(recordIds, projectGroup);
      setApprovedRecords(res.records);
      setSelectedRecIds((prev) => prev.filter((id) => !recordIds.includes(id)));
      setCardMovePickerId(null);
      const groupLabel =
        FUTURE_GROUP_OPTIONS.find((g) => g.id === projectGroup)?.label || 'المشاريع المستقبلية';
      setMsg({
        tone: 'ok',
        text: `تم نقل (${res.movedCount}) بند من بيانات الشركة إلى «${groupLabel}» وإعادة ترقيم الباقي تلقائياً (${res.records.length}).`,
      });
    } catch (err: unknown) {
      setMsg({
        tone: 'err',
        text: err instanceof Error ? err.message : 'تعذر نقل البنود إلى المشاريع المستقبلية.',
      });
    } finally {
      setMovingRecsBusy(false);
    }
  };

  const handleSaveTimelineEdit = async (
    recId: string,
    draft: {
      recordNumber: number;
      section: CompanyApprovedRecord['section'];
      title: string;
      valueSummary: string;
    }
  ) => {
    if (!canManageApprovedRecords || !draft.title.trim()) return;
    setMsg(null);
    const next = await saveApprovedCompanyRecord({
      id: recId,
      recordNumber: Number(draft.recordNumber) || undefined,
      section: draft.section,
      title: draft.title.trim(),
      valueSummary: draft.valueSummary.trim(),
    });
    setApprovedRecords(next);
    setMsg({ tone: 'ok', text: 'تم حفظ تعديلات بند الشركة الرسمي بنجاح.' });
  };

  const filteredApprovedRecords = [...approvedRecords]
    .sort((a, b) => (a.recordNumber || 9999) - (b.recordNumber || 9999))
    .filter((rec) => {
      if (recSectionFilter !== 'all' && rec.section !== recSectionFilter) return false;
      const q = recSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.valueSummary.toLowerCase().includes(q) ||
        String(rec.recordNumber || '').includes(q)
      );
    });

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
                إرشادات النسخ الاحتياطي وتأسيس قاعدة بيانات Supabase النظيفة من الصفر (بدون أي بقايا من بنك الأسئلة القديم):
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
              <p className="font-bold text-[var(--app-accent)]">1. حفظ نسخة أمان (JSON)</p>
              <p className="text-[var(--app-muted)] mt-1">
                زر <strong>نسخة احتياطية كاملة (JSON)</strong> بالأعلى يحفظ نسخة أمان لاستعادتها داخل البرنامج فقط (وليس لرفعه في Supabase SQL Editor).
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">
              <p className="font-bold text-[var(--app-accent)]">2. تجهيز Supabase من الصفر</p>
              <p className="text-[var(--app-muted)] mt-1">
                ملف <strong>clean_noub_crm_supabase.sql</strong> يتضمن تلقائياً تصفير المخطط (<span className="font-mono" dir="ltr">DROP SCHEMA public CASCADE</span>) وإعادة بناء الجداول والبيانات النظيفة بالكامل.
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">
              <p className="font-bold text-[var(--app-accent)]">3. تعديل وترتيب سجل الشركة</p>
              <p className="text-[var(--app-muted)] mt-1">
                عدّل هوية الشركة وبنود السجل الـ 81 وموضوعات التسويق مباشرة من الجداول المرقمة أدناه قبل التصدير أو التشغيل.
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">
              <p className="font-bold text-[var(--app-accent)]">4. تشغيل ومتابعة المهام</p>
              <p className="text-[var(--app-muted)] mt-1">
                من لوحة المهام يمكنك تحديد تواريخ البدء والتأجيل تلقائياً، ومتابعة نسب التنفيذ وردود الموظفين دون الحاجة لأي خطوة إضافية.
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
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDepartment();
                  }
                }}
                placeholder="اسم القسم الجديد..."
                className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleAddDepartment}
                className="px-3 py-1.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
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
                    disabled={saving}
                    onClick={() => handleDeleteDepartment(d.id, d.name)}
                    className="text-rose-500 hover:opacity-75 cursor-pointer disabled:opacity-50"
                    title="حذف القسم وحفظ"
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
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddProject();
                  }
                }}
                placeholder="الرمز"
                className="w-20 px-2.5 py-1.5 text-xs font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddProject();
                  }
                }}
                placeholder="اسم المشروع أو التطبيق..."
                className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleAddProject}
                className="px-3 py-1.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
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
                    disabled={saving}
                    onClick={() => handleDeleteProject(p.id, p.name)}
                    className="text-rose-500 hover:opacity-75 cursor-pointer disabled:opacity-50"
                    title="حذف المشروع وحفظ"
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

      {/* Approved Company Records — Chronologically Ordered & Inline Editable */}
      <div className="card-2027 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold">
              2. بيانات الشركة الرسمية المعتمدة ({approvedRecords.length})
            </h3>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              مرتبة ومرقمة بالتسلسل الصحيح من الهوية والقيادة حتى البنية التحتية والمالية، مع قابلية تعديل العنوان والقسم والمحتوى بالكامل قبل الحفظ.
            </p>
          </div>
          {canManageApprovedRecords && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="ui-tab-bar">
                <button
                  type="button"
                  onClick={() => setRecViewMode('timeline')}
                  className={`ui-tab-btn ${recViewMode === 'timeline' ? 'ui-tab-btn-active' : ''}`}
                >
                  <GitCommitHorizontal className="w-3.5 h-3.5" />
                  <span>تايم لاين بياني</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRecViewMode('cards')}
                  className={`ui-tab-btn ${recViewMode === 'cards' ? 'ui-tab-btn-active' : ''}`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>بطاقات سريعة</span>
                </button>
              </div>
              <button
                type="button"
                disabled={renumberingRecs}
                onClick={handleRenumberRecords}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
                title="تجميع وإعادة ترقيم جميع السجلات تلقائياً حسب تصنيف الأقسام"
              >
                <ListOrdered className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                <span>{renumberingRecs ? 'جاري الترتيب...' : 'ترتيب تلقائي حسب الأقسام (1..N)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddRecForm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة معلومة شركة جديدة</span>
              </button>
            </div>
          )}
        </div>

        {showAddRecForm && canManageApprovedRecords && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowAddRecForm(false);
            }}
          >
            <form
              onSubmit={handleAddApprovedRecord}
              className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 rounded-xl border border-[var(--app-accent)]/40 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
                <span className="text-sm font-bold text-[var(--app-heading)]">
                  إضافة بند جديد إلى معلومات الشركة الرسمية
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddRecForm(false)}
                  className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">القسم</label>
                  <select
                    value={newRecSection}
                    onChange={(e) => setNewRecSection(e.target.value as CompanyApprovedRecord['section'])}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    {Object.entries(APPROVED_SECTION_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">رقم التسلسل (اختياري)</label>
                  <input
                    type="number"
                    min={1}
                    value={newRecNumber}
                    onChange={(e) => setNewRecNumber(e.target.value)}
                    placeholder="تلقائي"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold mb-1">عنوان البند (Subject)</label>
                  <input
                    type="text"
                    required
                    value={newRecTitle}
                    onChange={(e) => setNewRecTitle(e.target.value)}
                    placeholder="مثال: رقم DUNS / حساب بنكي / ترخيص تشغيل..."
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="block font-semibold mb-1">المحتوى والتفاصيل المعتمدة</label>
                  <textarea
                    rows={3}
                    value={newRecSummary}
                    onChange={(e) => setNewRecSummary(e.target.value)}
                    placeholder="أدخل النص الكامل للمعلومة..."
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                <button
                  type="button"
                  onClick={() => setShowAddRecForm(false)}
                  className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                >
                  حفظ وإضافة البند
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={recSearch}
              onChange={(e) => setRecSearch(e.target.value)}
              placeholder="بحث برقم التسلسل أو العنوان أو المحتوى..."
              className="w-full pr-9 pl-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
            />
          </div>
          <select
            value={recSectionFilter}
            onChange={(e) => setRecSectionFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
          >
            <option value="all">كل الأقسام ({approvedRecords.length})</option>
            {Object.entries(APPROVED_SECTION_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl} ({approvedRecords.filter((x) => x.section === k).length})
              </option>
            ))}
          </select>
          {canManageApprovedRecords && filteredApprovedRecords.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const visibleIds = filteredApprovedRecords.map((r) => r.id);
                const allSelected = visibleIds.every((id) => selectedRecIds.includes(id));
                setSelectedRecIds(allSelected ? [] : visibleIds);
              }}
              className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold cursor-pointer"
            >
              {filteredApprovedRecords.every((r) => selectedRecIds.includes(r.id))
                ? 'إلغاء تحديد المعروض'
                : `تحديد كل المعروض (${filteredApprovedRecords.length})`}
            </button>
          )}
        </div>

        {canManageApprovedRecords && selectedRecIds.length > 0 && (
          <div className="p-3.5 rounded-xl border border-amber-400/70 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-bold text-amber-800 dark:text-amber-300">
              تم تحديد <span className="font-mono tabular-nums">{selectedRecIds.length}</span> بند لنقلهم من ملف الشركة إلى المشاريع المستقبلية:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkMoveGroup}
                onChange={(e) => setBulkMoveGroup(e.target.value as FutureProjectGroup)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
              >
                {FUTURE_GROUP_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={movingRecsBusy}
                onClick={() => handleMoveRecordsToFuture(selectedRecIds, bulkMoveGroup)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                <FolderOutput className="w-3.5 h-3.5" />
                <span>{movingRecsBusy ? 'جاري النقل...' : `نقل المحدد (${selectedRecIds.length})`}</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedRecIds([])}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold cursor-pointer"
              >
                إلغاء التحديد
              </button>
            </div>
          </div>
        )}

        {recViewMode === 'timeline' ? (
          <CompanyDecisionsTimeline
            records={filteredApprovedRecords}
            totalRecordsCount={approvedRecords.length}
            sectionFilter={recSectionFilter}
            onSectionFilterChange={setRecSectionFilter}
            canManageRecords={canManageApprovedRecords}
            canDelete={isSuperAdmin}
            reorderingId={reorderingRecId}
            movingBusy={movingRecsBusy}
            onReorderDirection={handleReorderDirection}
            onJumpNumber={async (recId, targetNumber) => {
              setReorderingRecId(recId);
              setMsg(null);
              try {
                const next = await reorderApprovedCompanyRecordsApi({ recordId: recId, targetNumber });
                setApprovedRecords(next);
                setMsg({
                  tone: 'ok',
                  text: `تم نقل القرار وتثبيته في الترتيب #${Math.min(targetNumber, next.length)} بنجاح.`,
                });
              } finally {
                setReorderingRecId(null);
              }
            }}
            onSaveEdit={handleSaveTimelineEdit}
            onMoveToFuture={handleMoveRecordsToFuture}
            onDelete={(rec) => deleteApprovedCompanyRecord(rec.id)}
            selectedIds={selectedRecIds}
            onToggleSelect={toggleRecSelection}
          />
        ) : filteredApprovedRecords.length === 0 ? (
          <p className="text-xs text-[var(--app-muted)] py-4">
            لا توجد سجلات مطابقة في معلومات الشركة المعتمدة.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredApprovedRecords.map((rec, idx) => {
              const isEditingThis = editingRecId === rec.id;
              const isSelected = selectedRecIds.includes(rec.id);
              return (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 text-xs space-y-2"
                >
                  {isEditingThis ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold mb-1">الرقم</label>
                          <input
                            type="number"
                            min={1}
                            value={editRecDraft.recordNumber}
                            onChange={(e) =>
                              setEditRecDraft({
                                ...editRecDraft,
                                recordNumber: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full px-2 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="block text-[10px] font-semibold mb-1">القسم</label>
                          <select
                            value={editRecDraft.section}
                            onChange={(e) =>
                              setEditRecDraft({
                                ...editRecDraft,
                                section: e.target.value as CompanyApprovedRecord['section'],
                              })
                            }
                            className="w-full px-2 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                          >
                            {Object.entries(APPROVED_SECTION_LABELS).map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">العنوان (Subject)</label>
                        <input
                          type="text"
                          value={editRecDraft.title}
                          onChange={(e) =>
                            setEditRecDraft({ ...editRecDraft, title: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold mb-1">المحتوى والتفاصيل</label>
                        <textarea
                          rows={3}
                          value={editRecDraft.valueSummary}
                          onChange={(e) =>
                            setEditRecDraft({ ...editRecDraft, valueSummary: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingRecId(null)}
                          className="px-2.5 py-1 rounded border border-[var(--app-border)] cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={savingRecId === rec.id}
                          onClick={() => handleSaveEditRec(rec.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                        >
                          <Save className="w-3 h-3" />
                          <span>{savingRecId === rec.id ? 'جاري الحفظ...' : 'حفظ التعديل'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {canManageApprovedRecords && jumpRecId === rec.id ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <input
                                type="number"
                                min={1}
                                max={approvedRecords.length}
                                value={jumpRecVal}
                                onChange={(e) => setJumpRecVal(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleJumpRecordNumber(rec.id);
                                  } else if (e.key === 'Escape') {
                                    setJumpRecId(null);
                                  }
                                }}
                                className="w-12 px-1 py-0.5 rounded border border-[var(--app-accent)] bg-[var(--app-surface)] font-mono text-[10px] text-center"
                                autoFocus
                              />
                              <button
                                type="button"
                                disabled={reorderingRecId === rec.id}
                                onClick={() => handleJumpRecordNumber(rec.id)}
                                className="px-1.5 py-0.5 rounded bg-[var(--app-accent)] text-white text-[10px] font-bold cursor-pointer"
                              >
                                نقل
                              </button>
                              <button
                                type="button"
                                onClick={() => setJumpRecId(null)}
                                className="text-[10px] text-[var(--app-muted)] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={!canManageApprovedRecords}
                              onClick={() => {
                                if (!canManageApprovedRecords) return;
                                setJumpRecId(rec.id);
                                setJumpRecVal(String(rec.recordNumber || idx + 1));
                              }}
                              title={canManageApprovedRecords ? 'انقر لتغيير رقم الترتيب مباشرة' : undefined}
                              className="px-1.5 py-0.5 rounded bg-[var(--app-accent)] text-white font-mono font-bold text-[10px] shrink-0 cursor-pointer disabled:cursor-default"
                            >
                              #{rec.recordNumber || idx + 1}
                            </button>
                          )}
                          <span className="font-bold text-[var(--app-accent)] truncate">
                            {APPROVED_SECTION_LABELS[rec.section] || rec.section}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {canManageApprovedRecords && (
                            <>
                              <button
                                type="button"
                                disabled={reorderingRecId === rec.id || (rec.recordNumber || idx + 1) <= 1}
                                onClick={() => handleReorderDirection(rec.id, 'up')}
                                className="p-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] disabled:opacity-35 cursor-pointer"
                                title="تحريك لأعلى خطوة"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  reorderingRecId === rec.id ||
                                  (rec.recordNumber || idx + 1) >= approvedRecords.length
                                }
                                onClick={() => handleReorderDirection(rec.id, 'down')}
                                className="p-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] disabled:opacity-35 cursor-pointer"
                                title="تحريك لأسفل خطوة"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEditRec(rec, idx)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px] font-semibold cursor-pointer"
                                title="تعديل العنوان والمحتوى والقسم"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>تعديل</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setCardMovePickerId(cardMovePickerId === rec.id ? null : rec.id)
                                }
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-400/70 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[11px] font-bold cursor-pointer"
                                title="نقل البند إلى المشاريع المستقبلية"
                              >
                                <FolderOutput className="w-3 h-3" />
                                <span>للمستقبلية</span>
                              </button>
                            </>
                          )}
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
                      </div>
                      {cardMovePickerId === rec.id && canManageApprovedRecords && (
                        <div className="p-2.5 rounded-lg border border-amber-400/60 bg-amber-50/70 dark:bg-amber-950/25 flex flex-wrap items-center gap-2">
                          <select
                            value={cardMoveGroup}
                            onChange={(e) => setCardMoveGroup(e.target.value as FutureProjectGroup)}
                            className="flex-1 min-w-[160px] px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                          >
                            {FUTURE_GROUP_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={movingRecsBusy}
                            onClick={() => handleMoveRecordsToFuture([rec.id], cardMoveGroup)}
                            className="px-2.5 py-1 rounded bg-amber-600 text-white font-bold cursor-pointer"
                          >
                            {movingRecsBusy ? 'جاري...' : 'تأكيد النقل'}
                          </button>
                        </div>
                      )}
                      <div className="flex items-start gap-2">
                        {canManageApprovedRecords && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRecSelection(rec.id)}
                            aria-label={`تحديد البند #${rec.recordNumber || idx + 1}`}
                            className="mt-1 cursor-pointer shrink-0"
                          />
                        )}
                        <div className="space-y-1">
                          <p className="font-bold text-[var(--app-text)]">{rec.title}</p>
                          <p className="text-[var(--app-muted)] whitespace-pre-line">{rec.valueSummary}</p>
                        </div>
                      </div>
                      <p className="text-[10px] text-[var(--app-muted)]">
                        اعتماد: {rec.approvedBy} · {rec.approvedAt.slice(0, 10)}
                      </p>
                    </>
                  )}
                </div>
              );
            })}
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
