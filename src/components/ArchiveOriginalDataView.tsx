import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Eye,
  FileWarning,
  GitMerge,
  Layers,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Split,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { getAppUsers, loadAppUsersFromSupabase } from '../lib/authPermissions';
import {
  executeArchiveItemAction,
  fetchArchiveDecisions,
  fetchArchiveItems,
  fetchArchiveSummary,
  fetchCleanSupabaseSql,
  reextractArchiveSources,
  subscribeLocalDataChanged,
  type ArchiveSummaryResponse,
} from '../lib/dataService';
import type {
  AppUserAccount,
  ArchiveActionType,
  ArchiveDecisionLogItem,
  CompanyApprovedRecord,
  HistoricalArchiveItem,
  UnifiedTaskStatus,
} from '../types/crm';

const ACTION_OPTIONS: Array<{
  id: ArchiveActionType;
  label: string;
  desc: string;
  needsAssignees?: boolean;
  needsSection?: boolean;
  needsStatus?: boolean;
}> = [
  { id: 'approve_company_info', label: '1. اعتماد كمعلومة رسمية للشركة', desc: 'ترحيل البند كسجل رسمي معتمد في ملف الشركة.', needsSection: true },
  { id: 'move_to_company_definition', label: '2. نقل لقسم تعريف الشركة', desc: 'إدراج المعلومة مباشرة تحت القسم المحدد في تعريف الشركة.', needsSection: true },
  { id: 'convert_to_new_task', label: '3. تحويل إلى مهمة جديدة', desc: 'إنشاء مهمة جديدة وإظهارها في شاشة المهام الموحدة.', needsAssignees: true },
  { id: 'redefine_old_task', label: '4. إعادة تعريف مهمة قديمة', desc: 'تحديث صياغة المهمة القديمة وإصدار تكليف محدث لها.', needsAssignees: true },
  { id: 'assign_single_user', label: '5. توزيع على موظف واحد', desc: 'تحويل وإسناد البند لموظف أو مدير مبيعات أو مدير فريق محدد.', needsAssignees: true },
  { id: 'assign_multi_users', label: '6. توزيع على عدة موظفين', desc: 'إنشاء مهمة مشتركة وإسنادها لمجموعة موظفين محددين.', needsAssignees: true },
  { id: 'assign_superadmin_personal', label: '7. مهمة شخصية للمشرف العام', desc: 'إسناد المهمة لحساب المشرف العام لمتابعتها مباشرة.' },
  { id: 'cancel_task', label: '8. إلغاء المهمة', desc: 'وسم البند أو المهمة المرتبطة كملغاة مع حفظ التاريخ.' },
  { id: 'reactivate_task', label: '9. إعادة تفعيل مهمة ملغاة', desc: 'استعادة بند ملغى كمهمة نشطة قابلة للتنفيذ.', needsAssignees: true },
  { id: 'update_task_status', label: '10. تعديل حالة المهمة', desc: 'تحديث حالة التنفيذ للمهمة المرتبطة.', needsStatus: true },
  { id: 'merge_duplicates', label: '11. دمج التكرارات مع حفظ المصادر', desc: 'توحيد البنود المكررة مع الاحتفاظ بكل المصادر الأصلية.' },
  { id: 'defer_for_later', label: '12. حفظ للمراجعة لاحقاً', desc: 'إبقاء البند مؤجلاً للمراجعة في مرحلة تالية.' },
  { id: 'mark_unapproved', label: '13. وسم كغير معتمد', desc: 'توثيق أن البند غير معتمد دون حذفه من الأرشيف.' },
  { id: 'record_superadmin_decision', label: '14. تسجيل قرار المشرف العام', desc: 'تثبيت ملاحظة وقرار إداري رسمي في السجل.' },
];

const SECTION_OPTIONS: Array<{ id: CompanyApprovedRecord['section']; label: string }> = [
  { id: 'identity', label: 'الهوية والكيان القانوني' },
  { id: 'departments', label: 'الأقسام والإدارات' },
  { id: 'employees', label: 'الموظفون والهيكل' },
  { id: 'apps', label: 'المشاريع والتطبيقات' },
  { id: 'partners', label: 'الشركاء والموردون' },
  { id: 'finance', label: 'المالية والفواتير والعقود' },
  { id: 'legal', label: 'الشؤون القانونية والتراخيص' },
  { id: 'infrastructure', label: 'البنية التحتية والمقر' },
  { id: 'governance', label: 'الحوكمة والقرارات' },
];

const REVIEW_STATE_LABELS: Record<string, string> = {
  pending_review: 'بانتظار المراجعة',
  approved_company_info: 'معتمد بملف الشركة',
  converted_to_task: 'مُحول لمهمة',
  redefined_task: 'أُعيد تعريفه كمهمة',
  assigned: 'مُوزّع للتنفيذ',
  cancelled: 'ملغي',
  reactivated: 'مُعاد تفعيله',
  merged: 'مدمج (محفوظ المصدر)',
  deferred: 'مؤجل لاحقاً',
  rejected_unapproved: 'غير معتمد',
  archived_later: 'مؤرشف لاحقاً',
};

export const ArchiveOriginalDataView: React.FC = () => {
  const [summary, setSummary] = useState<ArchiveSummaryResponse | null>(null);
  const [items, setItems] = useState<HistoricalArchiveItem[]>([]);
  const [total, setTotal] = useState(0);
  const [decisions, setDecisions] = useState<ArchiveDecisionLogItem[]>([]);
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'items' | 'audit' | 'decisions' | 'unavailable'>('items');

  const [search, setSearch] = useState('');
  const [sourceType, setSourceType] = useState('');
  const [itemKind, setItemKind] = useState('');
  const [reviewState, setReviewState] = useState('');
  const [conflictOnly, setConflictOnly] = useState(false);
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [hideExcelDuplicates, setHideExcelDuplicates] = useState(true);
  const [showGuideSql, setShowGuideSql] = useState(false);
  const [cleanSqlText, setCleanSqlText] = useState('');
  const [sqlCopied, setSqlCopied] = useState(false);
  const [pageOffset, setPageOffset] = useState(0);
  const pageLimit = 40;

  const [selectedItem, setSelectedItem] = useState<HistoricalArchiveItem | null>(null);
  const [conflictSiblings, setConflictSiblings] = useState<HistoricalArchiveItem[]>([]);
  const [actionType, setActionType] = useState<ArchiveActionType>('approve_company_info');
  const [decisionNote, setDecisionNote] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [companySection, setCompanySection] = useState<CompanyApprovedRecord['section']>('identity');
  const [assigneeUserIds, setAssigneeUserIds] = useState<string[]>([]);
  const [newTaskStatus, setNewTaskStatus] = useState<UnifiedTaskStatus>('جاري');
  const [selectedDupIds, setSelectedDupIds] = useState<string[]>([]);
  const [duplicateSiblings, setDuplicateSiblings] = useState<HistoricalArchiveItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const effectiveSource =
        activeTab === 'audit'
          ? 'audit_diff'
          : activeTab === 'unavailable'
            ? 'source_unavailable'
            : sourceType;
      const [sum, listRes, decs, usrList] = await Promise.all([
        fetchArchiveSummary(),
        fetchArchiveItems({
          search,
          sourceType: effectiveSource,
          itemKind,
          reviewState,
          conflictOnly,
          duplicatesOnly,
          excludeAudit: activeTab === 'items' && effectiveSource !== 'audit_diff',
          hideExcelDuplicates: activeTab === 'items' && hideExcelDuplicates,
          limit: pageLimit,
          offset: pageOffset,
        }),
        fetchArchiveDecisions(),
        loadAppUsersFromSupabase(),
      ]);
      setSummary(sum);
      setItems(listRes.items);
      setTotal(listRes.total);
      setDecisions(decs);
      setUsers(usrList);
    } catch (err: unknown) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'تعذر تحميل الأرشيف المركزي.',
      });
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, sourceType, itemKind, reviewState, conflictOnly, duplicatesOnly, hideExcelDuplicates, pageOffset]);

  useEffect(() => {
    loadData();
    return subscribeLocalDataChanged(() => {
      loadData();
    });
  }, [loadData]);

  const openInspector = async (item: HistoricalArchiveItem) => {
    setSelectedItem(item);
    setTaskTitle(item.title);
    setDecisionNote(item.decisionNote || '');
    setAssigneeUserIds([]);
    setSelectedDupIds([]);
    setActionType(
      item.itemKind === 'cancelled'
        ? 'reactivate_task'
        : item.duplicateGroupId
          ? 'merge_duplicates'
          : item.itemKind === 'task'
            ? 'convert_to_new_task'
            : 'approve_company_info'
    );

    if (item.conflictGroupId) {
      const res = await fetchArchiveItems({ conflictGroupId: item.conflictGroupId, limit: 50 });
      setConflictSiblings(res.items);
    } else {
      setConflictSiblings([]);
    }

    if (item.duplicateGroupId) {
      const res = await fetchArchiveItems({ search: item.title.slice(0, 35), limit: 30 });
      const sibs = res.items.filter((x) => x.duplicateGroupId === item.duplicateGroupId && x.id !== item.id);
      setDuplicateSiblings(sibs);
      setSelectedDupIds(sibs.map((s) => s.id));
    } else {
      setDuplicateSiblings([]);
    }
  };

  const activeActionMeta = useMemo(
    () => ACTION_OPTIONS.find((a) => a.id === actionType) || ACTION_OPTIONS[0],
    [actionType]
  );

  const handleExecuteAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await executeArchiveItemAction(selectedItem.id, {
        actionType,
        decisionNote,
        taskTitle,
        companySection,
        assigneeUserIds,
        newStatus: newTaskStatus,
        duplicateIds: selectedDupIds,
      });
      setFeedback({
        tone: 'ok',
        text: `تم تنفيذ «${activeActionMeta.label}» بنجاح (${res.createdTasks.length} مهمة · ${res.approvedRecord ? 'تم الترحيل لتعريف الشركة' : 'محفوظ في السجل'}).`,
      });
      setSelectedItem(res.archiveItem);
      await loadData();
    } catch (err: unknown) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'تعذر تنفيذ الإجراء.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReextract = async () => {
    setFeedback(null);
    try {
      const res = await reextractArchiveSources();
      setFeedback({
        tone: 'ok',
        text: `تم فحص كافة المصادر المتاحة: إجمالي ${res.totalItems} بند (أضيف ${res.addedCount} بند جديد).`,
      });
      await loadData();
    } catch (err: unknown) {
      setFeedback({ tone: 'err', text: err instanceof Error ? err.message : 'فشل إعادة الفحص.' });
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4 border-r-4 border-r-[var(--app-gold,#D9A441)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[var(--app-gold,#D9A441)]" />
            <h2 className="text-lg font-bold text-[var(--app-text)]">
              البيانات الأصلية — Original Data Review (رمز التصنيف الداخلي: C)
            </h2>
          </div>
          <p className="text-xs text-[var(--app-muted)] max-w-3xl leading-relaxed">
            الأرشيف المركزي الحصري للمشرف العام: يضم كافة السجلات التاريخية من قاعدة البيانات وملف الإكسل الـ22 ورقة والفواتير الضريبية وسجلات التدقيق والأفكار والبنود الملغاة والتعارضات دون حذف أي نسخة أو دمجها تلقائياً.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const next = !showGuideSql;
              setShowGuideSql(next);
              if (next && !cleanSqlText) {
                try {
                  const res = await fetchCleanSupabaseSql();
                  setCleanSqlText(res.sql);
                } catch {
                  // ignore
                }
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--app-accent)]/40 bg-[var(--app-accent)]/10 text-[var(--app-accent)] hover:opacity-90 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>خطة العمل + ملف SQL النظيف</span>
          </button>
          <button
            type="button"
            onClick={handleReextract}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] hover:opacity-90 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة فحص المصادر</span>
          </button>
        </div>
      </div>

      {showGuideSql && (
        <div className="card-2027 p-5 space-y-3 border border-[var(--app-accent)]/35 bg-[var(--app-accent)]/5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-[var(--app-text)]">
              منهجية العمل الصحيحة (4 خطوات) + ملف Supabase SQL النظيف
            </h3>
            {cleanSqlText && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(cleanSqlText);
                    setSqlCopied(true);
                    setTimeout(() => setSqlCopied(false), 2500);
                  }}
                  className="px-3 py-1 rounded bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                >
                  {sqlCopied ? 'تم النسخ ✓' : 'نسخ SQL النظيف'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([cleanSqlText], { type: 'text/sql;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'clean_noub_crm_supabase.sql';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-3 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold cursor-pointer"
                >
                  تحميل ملف .sql
                </button>
              </div>
            )}
          </div>
          <ol className="list-decimal list-inside space-y-1 text-[var(--app-muted)] leading-relaxed">
            <li><strong>أين بياناتنا؟</strong> كل البيانات القديمة محفوظة هنا في الأرشيف وبنك الأسئلة (لم يضِع أي سجل). واجهات الموظفين فقط فُرّغت لتبدأ الشركة بنظافة.</li>
            <li><strong>الخطوة 1 (Supabase SQL):</strong> انسخ ملف <span className="font-mono">clean_noub_crm_supabase.sql</span> أدناه ونفّذه في Supabase SQL Editor لإصلاح الجداول بدون أخطاء ترحيل.</li>
            <li><strong>الخطوة 2 (تعريف الشركة):</strong> أدخل اسم الشركة وأقسامها ومشاريعها من شاشة «تأسيس الشركة».</li>
            <li><strong>الخطوة 3 و4 (المراجعة والتوزيع):</strong> راجع «بنك الأسئلة الأصلي» والبنود المتعارضة هنا، ثم اعتمد لملف الشركة أو وزّع كمهام على الموظفين.</li>
          </ol>
          {cleanSqlText && (
            <pre
              dir="ltr"
              className="max-h-56 overflow-auto p-3 rounded-lg bg-slate-950 text-slate-200 text-[11px] font-mono border border-slate-800"
            >
              {cleanSqlText}
            </pre>
          )}
        </div>
      )}

      {/* Summary KPI Strip */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="card-2027 p-3.5">
            <p className="text-[11px] text-[var(--app-muted)]">البيانات الأصلية الأساسية</p>
            <p className="text-xl font-black tabular-nums text-[var(--app-text)] mt-1">
              {(summary.coreItemsCount ?? summary.totalItems).toLocaleString('en-US')}
            </p>
          </div>
          <div className="card-2027 p-3.5">
            <p className="text-[11px] text-[var(--app-muted)]">نسخ متعارضة حقيقية</p>
            <p className="text-xl font-black tabular-nums text-amber-600 dark:text-amber-400 mt-1">
              {summary.conflictItemsCount.toLocaleString('en-US')}
            </p>
          </div>
          <div className="card-2027 p-3.5">
            <p className="text-[11px] text-[var(--app-muted)]">سجل التصفح والتدقيق (منفصل)</p>
            <p className="text-xl font-black tabular-nums text-[var(--app-muted)] mt-1">
              {(summary.auditLogsCount ?? 0).toLocaleString('en-US')}
            </p>
          </div>
          <div className="card-2027 p-3.5">
            <p className="text-[11px] text-[var(--app-muted)]">بنود ومهام ملغاة</p>
            <p className="text-xl font-black tabular-nums text-rose-600 dark:text-rose-400 mt-1">
              {summary.cancelledCount.toLocaleString('en-US')}
            </p>
          </div>
          <div className="card-2027 p-3.5">
            <p className="text-[11px] text-[var(--app-muted)]">أفكار ومقترحات</p>
            <p className="text-xl font-black tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
              {summary.ideasCount.toLocaleString('en-US')}
            </p>
          </div>
          <div className="card-2027 p-3.5">
            <p className="text-[11px] text-[var(--app-muted)]">قرارات منجزة</p>
            <p className="text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
              {summary.decisionsLogCount.toLocaleString('en-US')}
            </p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--app-border)] pb-2">
        <button
          type="button"
          onClick={() => {
            setActiveTab('items');
            setSourceType('');
            setPageOffset(0);
          }}
          className={`px-3.5 py-2 text-xs font-bold rounded-lg cursor-pointer ${
            activeTab === 'items'
              ? 'bg-[var(--app-accent)] text-white'
              : 'bg-[var(--app-surface-2)] text-[var(--app-text)]'
          }`}
        >
          سجل البيانات الأصلية الأساسية
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('audit');
            setSourceType('audit_diff');
            setPageOffset(0);
          }}
          className={`px-3.5 py-2 text-xs font-bold rounded-lg cursor-pointer ${
            activeTab === 'audit'
              ? 'bg-slate-700 text-white'
              : 'bg-[var(--app-surface-2)] text-[var(--app-text)]'
          }`}
        >
          سجل التصفح والتدقيق القديم ({summary?.auditLogsCount ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('decisions')}
          className={`px-3.5 py-2 text-xs font-bold rounded-lg cursor-pointer ${
            activeTab === 'decisions'
              ? 'bg-[var(--app-accent)] text-white'
              : 'bg-[var(--app-surface-2)] text-[var(--app-text)]'
          }`}
        >
          سجل قرارات المشرف العام ({decisions.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('unavailable');
            setSourceType('source_unavailable');
            setPageOffset(0);
          }}
          className={`px-3.5 py-2 text-xs font-bold rounded-lg cursor-pointer ${
            activeTab === 'unavailable'
              ? 'bg-rose-600 text-white'
              : 'bg-[var(--app-surface-2)] text-[var(--app-text)]'
          }`}
        >
          مصادر غير متاحة للمراجعة ({summary?.unavailableSourcesCount ?? 0})
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
            feedback.tone === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.tone === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {activeTab === 'decisions' ? (
        <div className="card-2027 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)]">
                <tr>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">الإجراء المنفذ</th>
                  <th className="p-3">البند / السؤال</th>
                  <th className="p-3">القرار والملاحظة</th>
                  <th className="p-3">المهام الناتجة</th>
                  <th className="p-3">بواسطة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {decisions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[var(--app-muted)]">
                      لم تُسجل قرارات أرشيفية بعد.
                    </td>
                  </tr>
                ) : (
                  decisions.map((d) => (
                    <tr key={d.id} className="hover:bg-[var(--app-surface-2)]/50">
                      <td className="p-3 font-mono whitespace-nowrap" dir="ltr">
                        {d.createdAt.slice(0, 16).replace('T', ' ')}
                      </td>
                      <td className="p-3 font-bold text-[var(--app-accent)]">{d.actionType}</td>
                      <td className="p-3 font-mono">{d.archiveItemId || d.questionId || '-'}</td>
                      <td className="p-3">{d.decisionNote || '-'}</td>
                      <td className="p-3 font-mono">{d.targetTaskIds.length || 0}</td>
                      <td className="p-3">{d.actorName}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left / Main Archive Browser */}
          <div className={`${selectedItem ? 'xl:col-span-7' : 'xl:col-span-12'} space-y-3`}>
            {/* Filters */}
            <div className="card-2027 p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPageOffset(0);
                  }}
                  placeholder="بحث في كل المصادر..."
                  className="w-full pr-8 pl-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                />
              </div>

              <select
                value={sourceType}
                onChange={(e) => {
                  setSourceType(e.target.value);
                  setPageOffset(0);
                  if (activeTab === 'unavailable' && e.target.value !== 'source_unavailable') {
                    setActiveTab('items');
                  }
                }}
                className="px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              >
                <option value="">كل المصادر</option>
                <option value="supabase_live">قاعدة البيانات الحية</option>
                <option value="excel_sheet">ملف Excel (22 ورقة)</option>
                <option value="code_seed">السجلات المضمنة</option>
                <option value="pdf_invoice">فواتير PDF الضريبية</option>
                <option value="audit_diff">سجل التدقيق audit_logs</option>
                <option value="source_unavailable">مصادر غير متاحة للمراجعة</option>
              </select>

              <select
                value={itemKind}
                onChange={(e) => {
                  setItemKind(e.target.value);
                  setPageOffset(0);
                }}
                className="px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              >
                <option value="">كل التصنيفات</option>
                <option value="conflict">تضاربات وتعارضات</option>
                <option value="cancelled">ملغاة / مستبعدة</option>
                <option value="idea">أفكار ومقترحات</option>
                <option value="invoice">مالية وفواتير</option>
                <option value="task">مهام وتكليفات</option>
                <option value="fact">معلومات وحقائق</option>
                <option value="audit_change">سجلات التغييرات</option>
                <option value="unavailable_source">مصدر غير متاح</option>
              </select>

              <select
                value={reviewState}
                onChange={(e) => {
                  setReviewState(e.target.value);
                  setPageOffset(0);
                }}
                className="px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
              >
                <option value="">كل حالات المراجعة</option>
                {Object.entries(REVIEW_STATE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>

              <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3 pt-1">
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={conflictOnly}
                    onChange={(e) => {
                      setConflictOnly(e.target.checked);
                      setPageOffset(0);
                    }}
                  />
                  <span>عرض التعارضات فقط</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={duplicatesOnly}
                    onChange={(e) => {
                      setDuplicatesOnly(e.target.checked);
                      setPageOffset(0);
                    }}
                  />
                  <span>عرض التكرارات المرشحة للدمج فقط</span>
                </label>
                {activeTab === 'items' && (
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!hideExcelDuplicates}
                      onChange={(e) => {
                        setHideExcelDuplicates(!e.target.checked);
                        setPageOffset(0);
                      }}
                    />
                    <span>إظهار النسخ المكررة من Excel ({summary?.duplicateCandidatesCount ?? 0})</span>
                  </label>
                )}
                <span className="text-[11px] text-[var(--app-muted)] mr-auto">
                  النتائج المطابقة: <strong>{total.toLocaleString('en-US')}</strong>
                </span>
              </div>
            </div>

            {/* Archive Items List */}
            <div className="card-2027 overflow-hidden">
              {loading ? (
                <div className="p-8 text-center text-xs text-[var(--app-muted)]">
                  جاري تحميل الأرشيف المركزي...
                </div>
              ) : items.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--app-muted)]">
                  لا توجد عناصر مطابقة لعوامل التصفية الحالية.
                </div>
              ) : (
                <div className="divide-y divide-[var(--app-border)]">
                  {items.map((item) => {
                    const isSelected = selectedItem?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => openInspector(item)}
                        className={`p-3.5 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[var(--app-accent)]/10 border-r-2 border-r-[var(--app-accent)]'
                            : 'hover:bg-[var(--app-surface-2)]/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--app-surface-2)] text-[var(--app-text)]">
                              {item.reviewCode} · {item.id}
                            </span>
                            <span className="text-[var(--app-muted)]">{item.sourceName}</span>
                            {item.historicalDate && (
                              <span className="font-mono text-[var(--app-muted)]" dir="ltr">
                                {item.historicalDate}
                              </span>
                            )}
                            {item.conflictGroupId && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                                تعارض: {item.conflictGroupId}
                              </span>
                            )}
                            {item.duplicateGroupId && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold">
                                مكرر محتمل: {item.duplicateGroupId}
                              </span>
                            )}
                            {item.availabilityStatus === 'source_unavailable' && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold">
                                مصدر غير متاح للمراجعة
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[var(--app-surface-2)] text-[var(--app-text)]">
                            {REVIEW_STATE_LABELS[item.reviewState] || item.reviewState}
                          </span>
                        </div>

                        <p className="text-xs font-bold text-[var(--app-text)] leading-relaxed">
                          {item.title}
                        </p>

                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-[var(--app-muted)]">
                          <span>الفئة: {item.category}</span>
                          <span>الحالة السابقة: {item.previousStatus}</span>
                          <span>المسؤول السابق: {item.previousOwner}</span>
                          <span className="font-mono truncate max-w-[260px]" dir="ltr">
                            {item.sourceReference}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pagination */}
              {total > pageLimit && (
                <div className="p-3 bg-[var(--app-surface-2)]/40 border-t border-[var(--app-border)] flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={pageOffset === 0}
                    onClick={() => setPageOffset((p) => Math.max(0, p - pageLimit))}
                    className="px-3 py-1 rounded border border-[var(--app-border)] disabled:opacity-40 cursor-pointer"
                  >
                    السابق
                  </button>
                  <span className="font-mono">
                    {pageOffset + 1} – {Math.min(pageOffset + pageLimit, total)} / {total}
                  </span>
                  <button
                    type="button"
                    disabled={pageOffset + pageLimit >= total}
                    onClick={() => setPageOffset((p) => p + pageLimit)}
                    className="px-3 py-1 rounded border border-[var(--app-border)] disabled:opacity-40 cursor-pointer"
                  >
                    التالي
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Inspection & 14-Action Decision Panel */}
          {selectedItem && (
            <div className="xl:col-span-5 card-2027 p-4 space-y-4 sticky top-4">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--app-border)]">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[var(--app-accent)] font-bold">
                    <Archive className="w-4 h-4" />
                    <span>مراجعة البند الأرشيفي ({selectedItem.id})</span>
                  </div>
                  <h3 className="text-sm font-bold mt-1 leading-snug">{selectedItem.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="text-xs px-2 py-1 rounded bg-[var(--app-surface-2)] hover:opacity-80 cursor-pointer"
                >
                  إغلاق
                </button>
              </div>

              {/* Provenance Metadata */}
              <div className="p-3 rounded-lg bg-[var(--app-surface-2)]/70 border border-[var(--app-border)] text-xs space-y-1">
                <div>
                  <span className="text-[var(--app-muted)]">المصدر الأصلي: </span>
                  <strong>{selectedItem.sourceName}</strong>
                </div>
                <div className="font-mono text-[11px]" dir="ltr">
                  Ref: {selectedItem.sourceReference}
                </div>
                <div className="flex flex-wrap gap-3 text-[11px]">
                  <span>التاريخ السابق: {selectedItem.historicalDate || 'غير مسجل'}</span>
                  <span>الحالة السابقة: {selectedItem.previousStatus}</span>
                  <span>المالك السابق: {selectedItem.previousOwner}</span>
                </div>
                {selectedItem.description && (
                  <p className="pt-1.5 border-t border-[var(--app-border)] text-[var(--app-text)] leading-relaxed">
                    {selectedItem.description}
                  </p>
                )}
              </div>

              {/* Side-by-side Conflict Comparison */}
              {conflictSiblings.length > 1 && (
                <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                    <Split className="w-4 h-4" />
                    <span>مقارنة النسخ المتعارضة ({conflictSiblings.length}) — لم يُحذف أي إصدار</span>
                  </div>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {conflictSiblings.map((cs) => (
                      <div
                        key={cs.id}
                        onClick={() => openInspector(cs)}
                        className={`p-2 rounded border text-[11px] cursor-pointer ${
                          cs.id === selectedItem.id
                            ? 'border-[var(--app-accent)] bg-[var(--app-surface)]'
                            : 'border-[var(--app-border)] bg-[var(--app-surface)]/60'
                        }`}
                      >
                        <div className="font-bold flex items-center justify-between gap-2">
                          <span>{cs.sourceName}</span>
                          <span className="font-mono">{cs.historicalDate || '-'}</span>
                        </div>
                        <p className="mt-0.5 text-[var(--app-text)]">{cs.title}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Duplicate Candidates Selection for Merge */}
              {duplicateSiblings.length > 0 && (
                <div className="p-3 rounded-lg border border-sky-500/40 bg-sky-500/5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-300">
                    <GitMerge className="w-4 h-4" />
                    <span>نسخ مكررة مرشحة للدمج ({duplicateSiblings.length})</span>
                  </div>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {duplicateSiblings.map((ds) => (
                      <label key={ds.id} className="flex items-start gap-2 text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedDupIds.includes(ds.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedDupIds((p) => [...p, ds.id]);
                            } else {
                              setSelectedDupIds((p) => p.filter((x) => x !== ds.id));
                            }
                          }}
                        />
                        <span>
                          <strong>{ds.sourceName}</strong> ({ds.id}) — {ds.previousStatus}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Raw Payload Accordion */}
              <details className="text-xs border border-[var(--app-border)] rounded-lg p-2.5 bg-[var(--app-surface)]">
                <summary className="cursor-pointer font-semibold flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  <span>عرض البيانات الخام الأصلية (Raw Payload)</span>
                </summary>
                <pre
                  dir="ltr"
                  className="mt-2 p-2 rounded bg-slate-950 text-slate-100 text-[10px] overflow-x-auto max-h-40"
                >
                  {JSON.stringify(selectedItem.rawPayload, null, 2)}
                </pre>
              </details>

              {/* 14-Action Decision Form */}
              <form onSubmit={handleExecuteAction} className="space-y-3 pt-2 border-t border-[var(--app-border)]">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    اختر إجراء المشرف العام (14 إجراءً معتمداً)
                  </label>
                  <select
                    value={actionType}
                    onChange={(e) => setActionType(e.target.value as ArchiveActionType)}
                    className="w-full px-2.5 py-2 text-xs font-semibold border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                  >
                    {ACTION_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[var(--app-muted)] mt-1">{activeActionMeta.desc}</p>
                </div>

                {activeActionMeta.needsSection && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">قسم تعريف الشركة المستهدف</label>
                    <select
                      value={companySection}
                      onChange={(e) => setCompanySection(e.target.value as CompanyApprovedRecord['section'])}
                      className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                    >
                      {SECTION_OPTIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {activeActionMeta.needsStatus && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">الحالة الجديدة للمهمة</label>
                    <select
                      value={newTaskStatus}
                      onChange={(e) => setNewTaskStatus(e.target.value as UnifiedTaskStatus)}
                      className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                    >
                      <option value="لم يبدأ">لم يبدأ</option>
                      <option value="جاري">جاري</option>
                      <option value="مكتمل">مكتمل</option>
                      <option value="متوقف">متوقف</option>
                      <option value="ملغي">ملغي</option>
                    </select>
                  </div>
                )}

                {activeActionMeta.needsAssignees && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">
                      اختر المستلمين ({actionType === 'assign_single_user' ? 'موظف واحد' : 'موظف أو أكثر'})
                    </label>
                    <div className="max-h-32 overflow-y-auto border border-[var(--app-border)] rounded-lg p-2 space-y-1 bg-[var(--app-surface)]">
                      {users.length === 0 ? (
                        <p className="text-[11px] text-[var(--app-muted)]">
                          لا يوجد مستخدمون إضافيون بعد؛ أنشئ حسابات من «إدارة الصلاحيات والمستخدمين».
                        </p>
                      ) : (
                        users.map((u) => (
                          <label key={u.id} className="flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type={actionType === 'assign_single_user' ? 'radio' : 'checkbox'}
                              name="archive-assignee"
                              checked={assigneeUserIds.includes(u.id)}
                              onChange={(e) => {
                                if (actionType === 'assign_single_user') {
                                  setAssigneeUserIds([u.id]);
                                } else if (e.target.checked) {
                                  setAssigneeUserIds((p) => [...p, u.id]);
                                } else {
                                  setAssigneeUserIds((p) => p.filter((id) => id !== u.id));
                                }
                              }}
                            />
                            <span>
                              {u.displayLabel}{' '}
                              <span className="text-[10px] text-[var(--app-muted)] font-mono">
                                ({u.roleCategory || 'employee'})
                              </span>
                            </span>
                          </label>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold mb-1">العنوان / الصياغة المعتمدة</label>
                  <input
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">ملاحظة وقرار المشرف العام</label>
                  <textarea
                    rows={2}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="وثق سبب القرار أو التوجيه التنفيذي..."
                    className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2 px-4 rounded-lg bg-[var(--app-accent)] hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>{submitting ? 'جاري التنفيذ...' : 'اعتماد وتنفيذ الإجراء'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
