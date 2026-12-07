import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  HelpCircle,
  ListChecks,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { getAppUsers, loadAppUsersFromSupabase } from '../lib/authPermissions';
import {
  answerArchiveQuestionApi,
  exportQuestionBankAnswersApi,
  fetchArchiveQuestions,
  fetchPopulatedQuestionBankSql,
  importQuestionBankAnswersApi,
  subscribeLocalDataChanged,
} from '../lib/dataService';
import type {
  AppUserAccount,
  ArchiveActionType,
  ArchiveQuestionItem,
  CompanyApprovedRecord,
} from '../types/crm';

const COMPANY_SECTIONS: Array<{ id: CompanyApprovedRecord['section']; label: string }> = [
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

export const SuperAdminQuestionBankView: React.FC = () => {
  const [questions, setQuestions] = useState<ArchiveQuestionItem[]>([]);
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [activeSection, setActiveSection] = useState<string>('SEC_Q26');
  const [answerFilter, setAnswerFilter] = useState<'all' | 'pending' | 'answered'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const [loading, setLoading] = useState(true);
  const [draftAnswers, setDraftAnswers] = useState<
    Record<
      string,
      {
        selectedOptions: string[];
        answerText: string;
        chosenAction: ArchiveActionType;
        assigneeUserIds: string[];
        companySection: CompanyApprovedRecord['section'];
      }
    >
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [qs, usrs] = await Promise.all([
        fetchArchiveQuestions(),
        loadAppUsersFromSupabase(),
      ]);
      setQuestions(qs);
      setUsers(usrs);
      setDraftAnswers((prev) => {
        const next = { ...prev };
        for (const q of qs) {
          if (!next[q.id]) {
            next[q.id] = {
              selectedOptions: q.selectedOptions || [],
              answerText: q.answerText || '',
              chosenAction:
                q.chosenAction ||
                (q.questionType === 'company_approval'
                  ? 'approve_company_info'
                  : q.questionType === 'reactivation'
                    ? 'reactivate_task'
                    : 'record_superadmin_decision'),
              assigneeUserIds: [],
              companySection: 'identity',
            };
          }
        }
        return next;
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    return subscribeLocalDataChanged(() => {
      loadAll();
    });
  }, [loadAll]);

  const sections = useMemo(() => {
    const map = new Map<string, { code: string; title: string; total: number; answered: number }>();
    for (const q of questions) {
      const entry = map.get(q.sectionCode) || {
        code: q.sectionCode,
        title: q.sectionTitle,
        total: 0,
        answered: 0,
      };
      entry.total += 1;
      if (q.answered) entry.answered += 1;
      map.set(q.sectionCode, entry);
    }
    return Array.from(map.values());
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((q) => {
      if (activeSection !== 'ALL' && q.sectionCode !== activeSection) return false;
      if (answerFilter === 'pending' && q.answered) return false;
      if (answerFilter === 'answered' && !q.answered) return false;
      if (qLower) {
        const blob = `${q.id} ${q.questionText} ${q.questionContext} ${q.answerText}`.toLowerCase();
        if (!blob.includes(qLower)) return false;
      }
      return true;
    });
  }, [questions, activeSection, answerFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visibleQuestions = useMemo(
    () => filteredQuestions.slice(safePage * pageSize, (safePage + 1) * pageSize),
    [filteredQuestions, safePage]
  );

  const answeredCount = questions.filter((q) => q.answered).length;

  const handleSaveAnswer = async (q: ArchiveQuestionItem) => {
    const draft = draftAnswers[q.id];
    if (!draft) return;
    setSavingId(q.id);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await answerArchiveQuestionApi(q.id, {
        selectedOptions: draft.selectedOptions,
        answerText: draft.answerText,
        chosenAction: draft.chosenAction,
        assigneeUserIds: draft.assigneeUserIds,
        companySection: draft.companySection,
      });
      setStatusMsg(
        `تم حفظ قرار السؤال #${q.questionNumber} وتنفيذ الأثر التشغيلي (${res.createdTasks.length} مهمة${res.approvedRecord ? ' · أُدرج في ملف الشركة' : ''}).`
      );
      await loadAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ إجابة السؤال.');
    } finally {
      setSavingId(null);
    }
  };

  const triggerDownload = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportAnswersJson = async () => {
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const data = await exportQuestionBankAnswersApi();
      const dateTag = new Date().toISOString().slice(0, 10);
      triggerDownload(
        `noub_question_bank_answers_${dateTag}.json`,
        JSON.stringify(data, null, 2),
        'application/json;charset=utf-8'
      );
      setStatusMsg(
        `تم تنزيل ملف الإجابات بنجاح (${data.summary?.answeredCount || answeredCount} إجابة من ${data.summary?.totalQuestions || questions.length}). يمكنك حفظه كنسخة مرحلية أو إرساله لتجهيز قاعدة البيانات النهائية.`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تصدير ملف الإجابات.');
    } finally {
      setExporting(false);
    }
  };

  const handleImportAnswersJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await importQuestionBankAnswersApi(parsed);
      setStatusMsg(
        `تم استيراد واستكمال ${res.importedAnswers} إجابة محفوظة بنجاح (${res.approvedRecordsCount} سجل شركة · ${res.tasksCount} مهمة).`
      );
      await loadAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر استيراد ملف الإجابات.');
    } finally {
      e.target.value = '';
      setExporting(false);
    }
  };

  const handleDownloadPopulatedSql = async () => {
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetchPopulatedQuestionBankSql();
      triggerDownload(res.filename, res.sql, 'text/sql;charset=utf-8');
      setStatusMsg(
        `تم توليد وتنزيل ملف SQL الكامل المعبأ بالإجابات (${res.stats.questionsAnswered} سؤال مجاب · ${res.stats.approvedRecords} سجل معتمد · ${res.stats.tasks} مهمة).`
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر توليد ملف SQL الكامل.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="card-2027 p-5 space-y-4 border-r-4 border-r-[var(--app-accent)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[var(--app-accent)]" />
              <h2 className="text-lg font-bold">
                بنك الأسئلة الأصلي والقرارات المحفوظة (مقيد بالمشرف العام فقط)
              </h2>
            </div>
            <p className="text-xs text-[var(--app-muted)] max-w-3xl leading-relaxed">
              لا تقم بحذف أو تعديل قاعدة Supabase القديمة الآن: أجب هنا براحتك، ثم نزّل ملف الإجابات (JSON) في أي وقت كحفظ احتياطي أو أرسله عند الانتهاء لتسليمك قاعدة البيانات الكاملة النظيفة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="px-3 py-2 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] font-bold">
              المنجز / المجاب: {answeredCount} / {questions.length}
            </div>
          </div>
        </div>

        {/* Export / Resume / Full SQL Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--app-border)]">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportAnswersJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--app-accent)] hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تنزيل إجابات الأسئلة (JSON) لإرساله وتجهيز القاعدة</span>
          </button>

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>استكمال إجابات من ملف (JSON)</span>
            <input
              type="file"
              accept="application/json"
              disabled={exporting}
              onChange={handleImportAnswersJson}
              className="hidden"
            />
          </label>

          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPopulatedSql}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>تنزيل ملف SQL الكامل المعبأ بالإجابات (.sql)</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Search & Filter Strip */}
      <div className="card-2027 p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(0);
            }}
            placeholder="بحث في نص السؤال أو الرقم (مثل Q26-001 أو 59625 أو ديجيتال)..."
            className="w-full pr-8 pl-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
          />
        </div>
        <select
          value={answerFilter}
          onChange={(e) => {
            setAnswerFilter(e.target.value as 'all' | 'pending' | 'answered');
            setPage(0);
          }}
          className="px-3 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
        >
          <option value="all">كل الأسئلة ({questions.length})</option>
          <option value="pending">بانتظار الإجابة ({questions.length - answeredCount})</option>
          <option value="answered">تمت الإجابة / الحسم ({answeredCount})</option>
        </select>
        <span className="text-[11px] text-[var(--app-muted)] font-mono">
          المطابق: {filteredQuestions.length} · صفحة {safePage + 1} / {totalPages}
        </span>
      </div>

      {/* Section Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveSection('ALL');
            setPage(0);
          }}
          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
            activeSection === 'ALL'
              ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
              : 'bg-[var(--app-surface)] border-[var(--app-border)]'
          }`}
        >
          جميع الأقسام ({questions.length})
        </button>
        {sections.map((sec) => (
          <button
            key={sec.code}
            type="button"
            onClick={() => {
              setActiveSection(sec.code);
              setPage(0);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
              activeSection === sec.code
                ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                : 'bg-[var(--app-surface)] border-[var(--app-border)]'
            }`}
          >
            {sec.title} ({sec.answered}/{sec.total})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
          جاري تحميل بنك الأسئلة الأصلي...
        </div>
      ) : visibleQuestions.length === 0 ? (
        <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
          لا توجد أسئلة مطابقة لعوامل البحث والتصفية الحالية.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleQuestions.map((q) => {
            const draft = draftAnswers[q.id] || {
              selectedOptions: [],
              answerText: '',
              chosenAction: 'record_superadmin_decision' as ArchiveActionType,
              assigneeUserIds: [],
              companySection: 'identity' as CompanyApprovedRecord['section'],
            };
            const isMulti = q.questionType === 'multi_choice';
            const needsUsers =
              draft.chosenAction === 'assign_single_user' ||
              draft.chosenAction === 'assign_multi_users' ||
              draft.chosenAction === 'convert_to_new_task' ||
              draft.chosenAction === 'reactivate_task';

            return (
              <div key={q.id} className="card-2027 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--app-border)]">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-[var(--app-surface-2)]">
                      #{q.questionNumber} · {q.id}
                    </span>
                    <span className="font-semibold text-[var(--app-accent)]">{q.sectionTitle}</span>
                    {q.conflictGroupId && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                        مجموعة تعارض: {q.conflictGroupId}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded ${
                      q.answered
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-500/15 text-[var(--app-muted)]'
                    }`}
                  >
                    {q.answered
                      ? `مجاب (${q.answeredBy || 'محفوظ سابقاً'})`
                      : 'بانتظار قرار المشرف العام'}
                  </span>
                </div>

                <h3 className="text-sm font-bold leading-relaxed">{q.questionText}</h3>
                <p className="text-xs text-[var(--app-muted)] leading-relaxed">{q.questionContext}</p>

                {q.relatedArchiveIds.length > 0 && (
                  <div className="text-[11px] text-[var(--app-muted)] flex flex-wrap items-center gap-1.5">
                    <ListChecks className="w-3.5 h-3.5" />
                    <span>السجلات الأرشيفية المرتبطة:</span>
                    {q.relatedArchiveIds.slice(0, 6).map((rid) => (
                      <span key={rid} className="font-mono px-1.5 py-0.5 rounded bg-[var(--app-surface-2)]">
                        {rid}
                      </span>
                    ))}
                  </div>
                )}

                {/* Options */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                  {q.options.map((opt) => {
                    const checked = draft.selectedOptions.includes(opt);
                    return (
                      <label
                        key={opt}
                        className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 cursor-pointer transition-colors ${
                          checked
                            ? 'border-[var(--app-accent)] bg-[var(--app-accent)]/10 font-semibold'
                            : 'border-[var(--app-border)] bg-[var(--app-surface)]'
                        }`}
                      >
                        <input
                          type={isMulti ? 'checkbox' : 'radio'}
                          name={`q-opt-${q.id}`}
                          checked={checked}
                          onChange={(e) => {
                            const nextOpts = isMulti
                              ? e.target.checked
                                ? [...draft.selectedOptions, opt]
                                : draft.selectedOptions.filter((o) => o !== opt)
                              : [opt];
                            setDraftAnswers((prev) => ({
                              ...prev,
                              [q.id]: { ...draft, selectedOptions: nextOpts },
                            }));
                          }}
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>

                {/* Action & Execution Wiring */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--app-border)]">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      الإجراء التنفيذي المترتب على القرار
                    </label>
                    <select
                      value={draft.chosenAction}
                      onChange={(e) =>
                        setDraftAnswers((prev) => ({
                          ...prev,
                          [q.id]: { ...draft, chosenAction: e.target.value as ArchiveActionType },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                    >
                      <option value="record_superadmin_decision">تسجيل قرار المشرف العام فقط</option>
                      <option value="approve_company_info">اعتماد كمعلومة رسمية في تعريف الشركة</option>
                      <option value="convert_to_new_task">تحويل إلى مهمة جديدة وتوزيعها</option>
                      <option value="assign_single_user">توزيع كمهمة على موظف محدد</option>
                      <option value="assign_multi_users">توزيع كمهمة على عدة موظفين</option>
                      <option value="assign_superadmin_personal">تحويل لمهمة شخصية للمشرف العام</option>
                      <option value="reactivate_task">إعادة تفعيل بند ملغى كمهمة نشطة</option>
                      <option value="defer_for_later">حفظ للمراجعة لاحقاً</option>
                      <option value="mark_unapproved">وسم كغير معتمد</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      تفصيل أو تعليق إضافي من المشرف العام
                    </label>
                    <input
                      type="text"
                      value={draft.answerText}
                      onChange={(e) =>
                        setDraftAnswers((prev) => ({
                          ...prev,
                          [q.id]: { ...draft, answerText: e.target.value },
                        }))
                      }
                      placeholder="اكتب قراراً مخصصاً أو ملاحظة تنفيذية..."
                      className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
                    />
                  </div>
                </div>

                {draft.chosenAction === 'approve_company_info' && (
                  <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]/60 border border-[var(--app-border)] flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-semibold">القسم المستهدف في تعريف الشركة:</span>
                    <select
                      value={draft.companySection}
                      onChange={(e) =>
                        setDraftAnswers((prev) => ({
                          ...prev,
                          [q.id]: {
                            ...draft,
                            companySection: e.target.value as CompanyApprovedRecord['section'],
                          },
                        }))
                      }
                      className="px-2.5 py-1 text-xs border border-[var(--app-border)] rounded bg-[var(--app-surface)]"
                    >
                      {COMPANY_SECTIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {needsUsers && users.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
                    <p className="text-[11px] font-semibold mb-1.5">الموظفون المكلفون بالتنفيذ:</p>
                    <div className="flex flex-wrap gap-3">
                      {users.map((u) => (
                        <label key={u.id} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.assigneeUserIds.includes(u.id)}
                            onChange={(e) => {
                              const nextIds = e.target.checked
                                ? [...draft.assigneeUserIds, u.id]
                                : draft.assigneeUserIds.filter((x) => x !== u.id);
                              setDraftAnswers((prev) => ({
                                ...prev,
                                [q.id]: { ...draft, assigneeUserIds: nextIds },
                              }));
                            }}
                          />
                          <span>{u.displayLabel}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <div className="text-[11px] text-[var(--app-muted)]">
                    {q.resultingTaskIds.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        أنشأ {q.resultingTaskIds.length} مهمة في نظام المهام
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={savingId === q.id}
                    onClick={() => handleSaveAnswer(q)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--app-accent)] hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>{savingId === q.id ? 'جاري الحفظ...' : 'اعتماد القرار وتطبيق الأثر'}</span>
                  </button>
                </div>
              </div>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-between card-2027 p-3 text-xs">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="px-3 py-1.5 rounded border border-[var(--app-border)] disabled:opacity-40 cursor-pointer"
              >
                السابق
              </button>
              <span className="font-mono">
                صفحة {safePage + 1} من {totalPages} ({filteredQuestions.length} سؤالاً)
              </span>
              <button
                type="button"
                disabled={safePage + 1 >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="px-3 py-1.5 rounded border border-[var(--app-border)] disabled:opacity-40 cursor-pointer"
              >
                التالي
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
