import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  FileCheck2,
  HelpCircle,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { getAppUsers, normalizeDepartmentName, stripJobTitleSuffix } from '../lib/authPermissions';
import type { DecisionLogRecord, Question100Item, TaskAssignmentRecord } from '../types/crm';
import {
  getDecisionsLogLocal,
  getQuestions100Local,
  loadDecisionsLog,
  loadQuestions100,
  saveQuestion100AnswerWithStatus,
  saveTaskAssignmentsBatch,
  updateDecisionLogReview,
} from '../lib/dataService';

interface Questions100ViewProps {
  canEdit: boolean;
  canExport?: boolean;
  actorName?: string;
}

export const Questions100View: React.FC<Questions100ViewProps> = ({
  canEdit,
  canExport = true,
  actorName = 'المشرف العام',
}) => {
  const [innerTab, setInnerTab] = useState<'questions' | 'decisions'>('questions');

  // Pending open questions state (Super Admin brainstorming)
  const [questions, setQuestions] = useState<Question100Item[]>(() => getQuestions100Local());
  const [qFilter, setQFilter] = useState<'pending' | 'answered' | 'all'>('pending');
  const [qSearch, setQSearch] = useState('');
  const [draftCustom, setDraftCustom] = useState<Record<string, string>>({});
  const [savingQId, setSavingQId] = useState<string | null>(null);

  // Quick dispatch to task inbox state (for both questions and decisions)
  const [dispatchTargetId, setDispatchTargetId] = useState<string | null>(null);
  const [dispatchUserId, setDispatchUserId] = useState<string>('acc-sameh-tech');
  const [dispatchPriority, setDispatchPriority] = useState<TaskAssignmentRecord['priority']>('عالية');
  const [dispatchNote, setDispatchNote] = useState('');
  const [dispatchFeedback, setDispatchFeedback] = useState<string | null>(null);

  // Confirmed 36 decisions log
  const [decisions, setDecisions] = useState<DecisionLogRecord[]>(() => getDecisionsLogLocal());
  const [decisionFilter, setDecisionFilter] = useState<'all' | 'needs_review'>('all');
  const [decisionSearch, setDecisionSearch] = useState('');
  const [resolvingDecisionId, setResolvingDecisionId] = useState<string | null>(null);

  const activeUsers = useMemo(
    () => getAppUsers().filter((u) => u.active && u.id !== 'acc-admin'),
    []
  );

  useEffect(() => {
    loadQuestions100().then((rows) => {
      setQuestions(rows);
    });
    loadDecisionsLog().then((rows) => {
      setDecisions(rows);
    });
  }, []);

  useEffect(() => {
    if (activeUsers.length > 0 && !activeUsers.some((u) => u.id === dispatchUserId)) {
      setDispatchUserId(activeUsers[0].id);
    }
  }, [activeUsers, dispatchUserId]);

  const answeredQCount = useMemo(() => questions.filter((q) => q.answered).length, [questions]);
  const pendingQCount = questions.length - answeredQCount;

  const filteredQuestions = useMemo(() => {
    const term = qSearch.trim().toLowerCase();
    return questions.filter((q) => {
      if (qFilter === 'pending' && q.answered) return false;
      if (qFilter === 'answered' && !q.answered) return false;
      if (!term) return true;
      return (
        String(q.num).includes(term) ||
        q.question.toLowerCase().includes(term) ||
        q.category.toLowerCase().includes(term) ||
        (q.selectedOption || '').toLowerCase().includes(term) ||
        (q.customAnswer || '').toLowerCase().includes(term)
      );
    });
  }, [questions, qFilter, qSearch]);

  const filteredDecisions = useMemo(() => {
    const term = decisionSearch.trim().toLowerCase();
    return decisions.filter((d) => {
      if (decisionFilter === 'needs_review' && !d.needs_review) return false;
      if (!term) return true;
      return (
        String(d.question_num).includes(term) ||
        d.question_text.toLowerCase().includes(term) ||
        d.selected_option.toLowerCase().includes(term) ||
        d.custom_answer.toLowerCase().includes(term) ||
        d.review_note.toLowerCase().includes(term) ||
        d.category.toLowerCase().includes(term)
      );
    });
  }, [decisions, decisionFilter, decisionSearch]);

  const needsReviewCount = useMemo(
    () => decisions.filter((d) => d.needs_review).length,
    [decisions]
  );

  const handleSaveQuestionAnswer = async (
    q: Question100Item,
    option: string,
    customText?: string
  ) => {
    if (!canEdit) return;
    setSavingQId(q.id);
    const note = customText !== undefined ? customText : draftCustom[q.id] ?? q.customAnswer ?? '';
    const res = await saveQuestion100AnswerWithStatus(q.id, option, note, {
      resolutionStatus: 'answered',
    });
    setQuestions(res.list);
    setSavingQId(null);
  };

  const handleDispatchTask = async (payload: {
    key: string;
    title: string;
    category: string;
    defaultNote: string;
    questionItem?: Question100Item;
  }) => {
    const targetUser = activeUsers.find((u) => u.id === dispatchUserId) || activeUsers[0];
    if (!targetUser) return;
    const targetName = stripJobTitleSuffix(targetUser.displayLabel);
    const now = new Date().toISOString();

    const task: TaskAssignmentRecord = {
      id: `admin-q-${payload.key}-${targetUser.id}-${Date.now()}`,
      taskTitle: payload.title,
      category: payload.category || 'مهام موجهة',
      assigneeUserId: targetUser.id,
      assigneeName: targetName,
      assignedBy: stripJobTitleSuffix(actorName) || 'المشرف العام',
      priority: dispatchPriority,
      status: 'لم يبدأ',
      notificationNote: dispatchNote.trim() || payload.defaultNote,
      createdAt: now,
      updatedAt: now,
    };

    await saveTaskAssignmentsBatch([task]);

    if (payload.questionItem) {
      const res = await saveQuestion100AnswerWithStatus(
        payload.questionItem.id,
        payload.questionItem.selectedOption || '',
        dispatchNote.trim() || payload.questionItem.customAnswer || '',
        {
          resolutionStatus: 'assigned',
          assignedTo: targetName,
        }
      );
      setQuestions(res.list);
    }

    setDispatchTargetId(null);
    setDispatchNote('');
    setDispatchFeedback(`تم توجيه المهمة إلى «${targetName}» وظهرت فوراً في صندوق مهامه.`);
    setTimeout(() => setDispatchFeedback(null), 4000);
  };

  const handleResolveDecisionReview = async (d: DecisionLogRecord) => {
    if (!canEdit) return;
    setResolvingDecisionId(d.id);
    const updatedNote = `${d.review_note ? `${d.review_note} · ` : ''}تمت المراجعة والاعتماد الميداني`;

    const updated = await updateDecisionLogReview(d.id, {
      needs_review: false,
      review_note: updatedNote,
    });
    setDecisions(updated);
    setResolvingDecisionId(null);
  };

  const handleExportDecisionsJson = () => {
    const blob = new Blob([JSON.stringify(decisions, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meshawir_36_key_decisions.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Sub-tabs: Open Brainstorming Questions vs. 36 Confirmed Decisions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar w-fit">
          <button
            type="button"
            onClick={() => setInnerTab('questions')}
            className={`ui-tab-btn ${innerTab === 'questions' ? 'ui-tab-btn-active' : ''}`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>المناقشات المعلقة وتوزيع المهام ({pendingQCount} معلقة)</span>
          </button>
          <button
            type="button"
            onClick={() => setInnerTab('decisions')}
            className={`ui-tab-btn ${innerTab === 'decisions' ? 'ui-tab-btn-active' : ''}`}
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>سجل القرارات المعتمدة ({decisions.length})</span>
          </button>
        </div>

        {canExport && innerTab === 'decisions' && (
          <button
            type="button"
            onClick={handleExportDecisionsJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer hover:border-[var(--app-accent)]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير القرارات (.json)</span>
          </button>
        )}
      </div>

      {dispatchFeedback && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{dispatchFeedback}</span>
        </div>
      )}

      {innerTab === 'questions' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="card-2027 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={qSearch}
                  onChange={(e) => setQSearch(e.target.value)}
                  placeholder="ابحث في المواضيع المعلقة أو التصنيف..."
                  className="w-full pr-9 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>

              <div className="ui-tab-bar">
                <button
                  type="button"
                  onClick={() => setQFilter('pending')}
                  className={`ui-tab-btn ${qFilter === 'pending' ? 'ui-tab-btn-active' : ''}`}
                >
                  معلقة ({pendingQCount})
                </button>
                <button
                  type="button"
                  onClick={() => setQFilter('answered')}
                  className={`ui-tab-btn ${qFilter === 'answered' ? 'ui-tab-btn-active' : ''}`}
                >
                  محسومة ({answeredQCount})
                </button>
                <button
                  type="button"
                  onClick={() => setQFilter('all')}
                  className={`ui-tab-btn ${qFilter === 'all' ? 'ui-tab-btn-active' : ''}`}
                >
                  الكل ({questions.length})
                </button>
              </div>
            </div>

            <span className="font-mono tabular-nums text-[var(--app-muted)]">
              المعروض: {filteredQuestions.length} من {questions.length}
            </span>
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
              لا توجد عناصر مطابقة للفلتر الحالي.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {filteredQuestions.map((q) => {
                const isSaving = savingQId === q.id;
                const isDispatchOpen = dispatchTargetId === q.id;
                const customVal = draftCustom[q.id] ?? q.customAnswer ?? '';

                return (
                  <div
                    key={q.id}
                    className={`card-2027 p-4 flex flex-col justify-between gap-3 text-xs ${
                      q.answered ? 'border-emerald-500/30' : 'border-amber-500/35'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono font-bold text-[var(--app-accent)] shrink-0">
                            #{q.num}
                          </span>
                          <span>·</span>
                          <span className="text-[var(--app-muted)] truncate">{q.category}</span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] shrink-0 ${
                            q.answered
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {q.assignedTo ? `مُوجّه إلى: ${q.assignedTo}` : q.answered ? 'تم الحسم' : 'معلق للبت'}
                        </span>
                      </div>

                      <h4 className="font-bold text-[var(--app-text)] leading-snug">{q.question}</h4>

                      <div className="flex flex-wrap gap-1.5">
                        {q.options.map((opt) => {
                          const isSelected = q.selectedOption === opt;
                          const isSuggested = q.suggestedOption === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={!canEdit || isSaving}
                              onClick={() => handleSaveQuestionAnswer(q, opt)}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                                  : isSuggested
                                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/20'
                                    : 'bg-[var(--app-surface)] text-[var(--app-text)] border-[var(--app-border)] hover:border-[var(--app-accent)]'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 inline ml-1" />}
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {canEdit && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            value={customVal}
                            onChange={(e) =>
                              setDraftCustom((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="قرار أو ملاحظة إضافية..."
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                          />
                          <button
                            type="button"
                            disabled={isSaving || (!customVal.trim() && !q.selectedOption)}
                            onClick={() =>
                              handleSaveQuestionAnswer(
                                q,
                                q.selectedOption || q.suggestedOption,
                                customVal
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-[11px] font-bold cursor-pointer disabled:opacity-45 shrink-0"
                          >
                            {isSaving ? 'حفظ...' : 'حفظ'}
                          </button>
                        </div>
                      )}
                    </div>

                    {canEdit && (
                      <div className="pt-2.5 border-t border-[var(--app-border)] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[var(--app-muted)]">
                            {q.selectedOption ? `المختار: ${q.selectedOption}` : `المقترح: ${q.suggestedOption}`}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDispatchTargetId(isDispatchOpen ? null : q.id)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] hover:border-[var(--app-accent)] text-[11px] font-bold text-[var(--app-text)] cursor-pointer shrink-0"
                          >
                            <Send className="w-3 h-3 text-[var(--app-accent)]" />
                            <span>{isDispatchOpen ? 'إغلاق التوجيه' : 'توجيه كمهمة'}</span>
                          </button>
                        </div>

                        {isDispatchOpen && (
                          <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <select
                                value={dispatchUserId}
                                onChange={(e) => setDispatchUserId(e.target.value)}
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                              >
                                {activeUsers.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {stripJobTitleSuffix(u.displayLabel)} — {normalizeDepartmentName(u.department) || 'الإدارة العامة'}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={dispatchPriority}
                                onChange={(e) =>
                                  setDispatchPriority(
                                    e.target.value as TaskAssignmentRecord['priority']
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                              >
                                <option value="حرجة">أولوية حرجة</option>
                                <option value="عالية">أولوية عالية</option>
                                <option value="متوسطة">أولوية متوسطة</option>
                              </select>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={dispatchNote}
                                onChange={(e) => setDispatchNote(e.target.value)}
                                placeholder="تعليمات التنفيذ للموظف..."
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleDispatchTask({
                                    key: q.id,
                                    title: q.question,
                                    category: q.category,
                                    defaultNote: q.selectedOption
                                      ? `القرار المختار: ${q.selectedOption}`
                                      : `مطلوب البت والتنفيذ (#${q.num})`,
                                    questionItem: q,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-[11px] font-bold cursor-pointer shrink-0"
                              >
                                <Send className="w-3 h-3" />
                                <span>إرسال المهمة</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Warning Banner on dec-020 (NVR 4TB Storage) */}
          <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-300 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>تنبيه هندسي للقرار #20 (كاميرات المراقبة وسعة الـ NVR):</span>
            </p>
            <p className="leading-relaxed">
              المقر مجهز بـ 16 كاميرا داهوا IP وهارد 4TB واحد (يكفي 5 أيام تسجيل مستمر بمعدل H.265). يلزم إضافة هارد 6TB–8TB أو تفعيل التسجيل بالحركة لتغطية 30 يوماً.
            </p>
          </div>

          {/* Decisions Filters */}
          <div className="card-2027 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={decisionSearch}
                  onChange={(e) => setDecisionSearch(e.target.value)}
                  placeholder="ابحث في نص القرار أو الإجابة..."
                  className="w-full pr-9 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>

              <div className="ui-tab-bar">
                <button
                  type="button"
                  onClick={() => setDecisionFilter('all')}
                  className={`ui-tab-btn ${decisionFilter === 'all' ? 'ui-tab-btn-active' : ''}`}
                >
                  كافة القرارات ({decisions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDecisionFilter('needs_review')}
                  className={`ui-tab-btn ${decisionFilter === 'needs_review' ? 'ui-tab-btn-active' : ''}`}
                >
                  تحتاج مراجعة وتأكيد ({needsReviewCount})
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[var(--app-muted)]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="font-mono tabular-nums">
                المعروض: {filteredDecisions.length} من {decisions.length}
              </span>
            </div>
          </div>

          {/* Decisions Cards List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredDecisions.map((d) => {
              const isBusy = resolvingDecisionId === d.id;
              const isDispatchOpen = dispatchTargetId === d.id;
              return (
                <div
                  key={d.id}
                  className={`card-2027 p-4 flex flex-col justify-between gap-3 text-xs ${
                    d.needs_review
                      ? 'border-red-400/50 bg-red-500/5'
                      : 'border-emerald-500/30 bg-[var(--app-surface)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-[var(--app-accent)]">
                          قرار #{d.question_num}
                        </span>
                        <span>·</span>
                        <span className="text-[var(--app-muted)]">{d.category}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          d.needs_review
                            ? 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {d.needs_review ? 'يحتاج مراجعة وتأكيد' : 'معتمد ومحسوم'}
                      </span>
                    </div>

                    <h4 className="font-bold text-[var(--app-text)] leading-snug">{d.question_text}</h4>

                    <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]/60 border border-[var(--app-border)] space-y-1">
                      <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                        القرار المعتمد: {d.selected_option || '—'}
                      </p>
                      {d.custom_answer && (
                        <p className="text-[11px] text-[var(--app-muted)]">ملاحظة القرار: {d.custom_answer}</p>
                      )}
                      {d.review_note && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                          ملاحظة التدقيق: {d.review_note}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--app-border)] space-y-2 text-[11px] text-[var(--app-muted)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span>بواسطة: <strong className="text-[var(--app-text)]">{d.decided_by}</strong></span>
                        <span>·</span>
                        <span dir="ltr">{d.decided_at ? d.decided_at.slice(0, 10) : ''}</span>
                      </div>

                      {canEdit && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDispatchTargetId(isDispatchOpen ? null : d.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] hover:border-[var(--app-accent)] text-[var(--app-text)] font-bold text-[11px] cursor-pointer"
                          >
                            <Send className="w-3 h-3 text-[var(--app-accent)]" />
                            <span>{isDispatchOpen ? 'إلغاء' : 'توجيه متابعة'}</span>
                          </button>
                          {d.needs_review && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResolveDecisionReview(d)}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                            >
                              {isBusy ? 'جاري الاعتماد...' : 'تأكيد وحسم المراجعة'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {canEdit && isDispatchOpen && (
                      <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={dispatchUserId}
                            onChange={(e) => setDispatchUserId(e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs text-[var(--app-text)]"
                          >
                            {activeUsers.map((u) => (
                              <option key={u.id} value={u.id}>
                                {stripJobTitleSuffix(u.displayLabel)} — {normalizeDepartmentName(u.department) || 'الإدارة العامة'}
                              </option>
                            ))}
                          </select>
                          <select
                            value={dispatchPriority}
                            onChange={(e) =>
                              setDispatchPriority(
                                e.target.value as TaskAssignmentRecord['priority']
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs text-[var(--app-text)]"
                          >
                            <option value="حرجة">أولوية حرجة</option>
                            <option value="عالية">أولوية عالية</option>
                            <option value="متوسطة">أولوية متوسطة</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={dispatchNote}
                            onChange={(e) => setDispatchNote(e.target.value)}
                            placeholder="تفاصيل المتابعة المطلوبة..."
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs text-[var(--app-text)]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleDispatchTask({
                                key: d.id,
                                title: `متابعة قرار #${d.question_num}: ${d.question_text}`,
                                category: d.category,
                                defaultNote: `القرار المعتمد: ${d.selected_option}`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-[11px] font-bold cursor-pointer shrink-0"
                          >
                            <Send className="w-3 h-3" />
                            <span>إرسال</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
