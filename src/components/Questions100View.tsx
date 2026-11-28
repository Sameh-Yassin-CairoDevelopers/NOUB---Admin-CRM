import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Sparkles,
  Search,
  Download,
  Copy,
  Check,
  Filter,
  Database,
  UploadCloud,
  AlertTriangle,
} from 'lucide-react';
import type { Question100Item } from '../types/crm';
import {
  applySuggestedAnswersForUnanswered,
  getQuestions100Local,
  getQuestionsSyncStatus,
  loadQuestions100,
  saveQuestion100Answer,
  syncAllQuestionsToSupabase,
} from '../lib/dataService';

interface Questions100ViewProps {
  canEdit: boolean;
}

export const Questions100View: React.FC<Questions100ViewProps> = ({ canEdit }) => {
  const [questions, setQuestions] = useState<Question100Item[]>(() => getQuestions100Local());
  const [batchFilter, setBatchFilter] = useState<'all' | 'batch1' | 'batch2'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('الكل');
  const [statusFilter, setStatusFilter] = useState<'all' | 'answered' | 'unanswered'>('all');
  const [search, setSearch] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);

  const [dbStatus, setDbStatus] = useState<{
    checked: boolean;
    tableReady: boolean;
    remoteCount: number;
    remoteAnsweredCount: number;
  }>({ checked: false, tableReady: false, remoteCount: 0, remoteAnsweredCount: 0 });
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const refreshSyncStatus = async () => {
    const st = await getQuestionsSyncStatus();
    setDbStatus({ checked: true, ...st });
  };

  useEffect(() => {
    loadQuestions100().then((rows) => {
      setQuestions(rows);
      refreshSyncStatus();
    });
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    questions.forEach((q) => set.add(q.category));
    return ['الكل', ...Array.from(set)];
  }, [questions]);

  const answeredCount = useMemo(
    () => questions.filter((q) => q.answered).length,
    [questions]
  );

  const batch1Answered = useMemo(
    () => questions.filter((q) => q.number <= 100 && q.answered).length,
    [questions]
  );

  const batch2Answered = useMemo(
    () => questions.filter((q) => q.number > 100 && q.answered).length,
    [questions]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (batchFilter === 'batch1' && q.number > 100) return false;
      if (batchFilter === 'batch2' && q.number <= 100) return false;
      if (categoryFilter !== 'الكل' && q.category !== categoryFilter) return false;
      if (statusFilter === 'answered' && !q.answered) return false;
      if (statusFilter === 'unanswered' && q.answered) return false;
      if (!term) return true;
      return (
        String(q.number).includes(term) ||
        q.question.toLowerCase().includes(term) ||
        q.category.toLowerCase().includes(term) ||
        q.suggestedOption.toLowerCase().includes(term) ||
        q.selectedOption.toLowerCase().includes(term) ||
        q.customAnswer.toLowerCase().includes(term)
      );
    });
  }, [questions, batchFilter, categoryFilter, statusFilter, search]);

  const handleSelectOption = async (q: Question100Item, opt: string) => {
    if (!canEdit) return;
    const next = await saveQuestion100Answer(q.id, opt, q.customAnswer);
    setQuestions(next);
    if (dbStatus.tableReady) {
      refreshSyncStatus();
    }
  };

  const handleCustomChange = async (q: Question100Item, custom: string) => {
    if (!canEdit) return;
    const next = await saveQuestion100Answer(q.id, q.selectedOption, custom);
    setQuestions(next);
  };

  const handleAcceptAllSuggested = async () => {
    if (!canEdit) return;
    const next = await applySuggestedAnswersForUnanswered();
    setQuestions(next);
    await refreshSyncStatus();
  };

  const handleSyncToSupabase = async () => {
    setSyncing(true);
    setSyncFeedback(null);
    const res = await syncAllQuestionsToSupabase();
    setDbStatus({
      checked: true,
      tableReady: res.synced,
      remoteCount: res.remoteCount,
      remoteAnsweredCount: res.remoteAnsweredCount,
    });
    setSyncFeedback({ ok: res.synced, text: res.message });
    setSyncing(false);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(questions, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meshawir_200_questions_answers.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopySummary = async () => {
    const lines = questions.map((q) => {
      const ans = q.selectedOption || q.suggestedOption;
      const extra = q.customAnswer ? ` | ملاحظة: ${q.customAnswer}` : '';
      return `${q.number}. [${q.category}] ${q.question}\n   ← الإجابة: ${ans}${extra}`;
    });
    await navigator.clipboard.writeText(lines.join('\n\n'));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2200);
  };

  const pct = Math.round((answeredCount / Math.max(questions.length, 1)) * 100);

  return (
    <div className="space-y-4">
      {/* Live Supabase Database Sync Status Strip */}
      <div
        className={`card-2027 p-4 flex flex-wrap items-center justify-between gap-3 text-xs border-r-4 ${
          !dbStatus.checked
            ? 'border-r-slate-400'
            : dbStatus.tableReady
              ? 'border-r-emerald-600'
              : 'border-r-amber-500'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          {dbStatus.tableReady ? (
            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <p className="font-bold text-[var(--app-text)]">
              {!dbStatus.checked
                ? 'جاري فحص حالة جدول dashboard_questions في Supabase...'
                : dbStatus.tableReady
                  ? `متصل بقاعدة البيانات Supabase · محفوظ سحابياً: ${dbStatus.remoteAnsweredCount} إجابة من ${dbStatus.remoteCount} سؤال`
                  : `إجاباتك محفوظة محلياً بالمتصفح فقط (${answeredCount} إجابة) — جدول dashboard_questions غير مُنشأ بعد في Supabase`}
            </p>
            {!dbStatus.tableReady && dbStatus.checked && (
              <p className="text-[var(--app-muted)]">
                لحفظ الإجابات سحابياً على Supabase: افتح «الإعدادات» ← انسخ كود SQL المحدث وشغّله في Supabase SQL Editor، ثم اضغط زر المزامنة هنا.
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSyncToSupabase}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          <span>{syncing ? 'جاري الرفع...' : 'فحص ومزامنة الإجابات مع Supabase الآن'}</span>
        </button>
      </div>

      {syncFeedback && (
        <div
          className={`card-2027 p-3.5 text-xs font-semibold ${
            syncFeedback.ok
              ? 'text-emerald-700 dark:text-emerald-300 border-emerald-500/40 bg-emerald-500/5'
              : 'text-amber-700 dark:text-amber-300 border-amber-500/40 bg-amber-500/5'
          }`}
        >
          {syncFeedback.text}
        </div>
      )}

      {/* Header & Progress */}
      <div className="card-2027 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-bold">
              بنك الـ 200 سؤال (الأدمن فقط) — إعادة هيكلة CRM وتنظيف البيانات
            </h3>
            <p className="text-xs text-[var(--app-muted)] mt-1">
              الدفعة 1 ({batch1Answered}/100) + الدفعة 2 الجديدة للتنظيف وإعادة الهيكلة ({batch2Answered}/100) مع حفظ فوري.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && answeredCount < questions.length && (
              <button
                type="button"
                onClick={handleAcceptAllSuggested}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>اعتماد جميع الاقتراحات المتبقية ({questions.length - answeredCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
            >
              {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedJson ? 'تم النسخ' : 'نسخ الإجابات'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير JSON</span>
            </button>
          </div>
        </div>

        {/* Batch Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `الكل (${questions.length})` },
            { id: 'batch1', label: `الدفعة الأولى 1–100 (${batch1Answered}/100)` },
            { id: 'batch2', label: `دفعة التنظيف وهيكلة 2027 الجديدة 101–200 (${batch2Answered}/100)` },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBatchFilter(b.id as 'all' | 'batch1' | 'batch2')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                batchFilter === b.id
                  ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                  : 'bg-[var(--app-surface-2)] text-[var(--app-text)] border-[var(--app-border)]'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">
              نسبة الحسم: <strong className="tabular-nums">{answeredCount}</strong> من{' '}
              <strong className="tabular-nums">{questions.length}</strong> سؤال ({pct}%)
            </span>
            <span className="text-[var(--app-muted)] tabular-nums">
              معروض: {filtered.length} سؤال
            </span>
          </div>
          <div className="h-2 rounded-full bg-[var(--app-surface-2)] overflow-hidden">
            <div
              className="h-full bg-[var(--app-accent)] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث برقم السؤال أو النص أو المحور..."
              className="w-full pr-9 pl-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-xs"
            />
          </div>
          <div className="inline-flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[var(--app-muted)]" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'answered' | 'unanswered')}
              className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-xs"
            >
              <option value="all">جميع الحالات</option>
              <option value="answered">تمت الإجابة ({answeredCount})</option>
              <option value="unanswered">قيد الانتظار ({questions.length - answeredCount})</option>
            </select>
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-xs"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'الكل' ? `كل المحاور (${categories.length - 1})` : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Questions Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {filtered.map((q) => {
          const activeChoice = q.selectedOption || '';
          return (
            <div
              key={q.id}
              className={`card-2027 p-4 space-y-3 ${
                q.answered ? 'border-emerald-500/35' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-[var(--app-muted)]">
                    <span className="font-mono font-bold tabular-nums text-[var(--app-accent)]">
                      #{String(q.number).padStart(3, '0')}
                    </span>
                    <span>·</span>
                    <span>{q.category}</span>
                  </div>
                  <p className="text-sm font-bold mt-1 leading-snug">{q.question}</p>
                </div>
                {q.answered ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>محسوم</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold shrink-0">
                    مقترح جاهز
                  </span>
                )}
              </div>

              {/* Fast Dropdown Select + Option Buttons */}
              <div className="space-y-2">
                <select
                  disabled={!canEdit}
                  value={activeChoice}
                  onChange={(e) => handleSelectOption(q, e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-xs font-medium"
                >
                  <option value="">— اختر من القائمة (الاقتراح: {q.suggestedOption}) —</option>
                  {q.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt === q.suggestedOption ? `★ مقترح: ${opt}` : opt}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {q.options.map((opt) => {
                    const isSelected = activeChoice === opt;
                    const isSuggested = q.suggestedOption === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleSelectOption(q, opt)}
                        className={`px-2.5 py-1.5 rounded-lg border text-right text-[11px] leading-snug transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)] font-semibold'
                            : isSuggested
                              ? 'border-blue-400/50 bg-blue-500/8 text-[var(--app-text)]'
                              : 'border-[var(--app-border)] text-[var(--app-muted)] hover:text-[var(--app-text)] hover:bg-[var(--app-surface-2)]'
                        }`}
                      >
                        {isSuggested && !isSelected ? `★ ${opt}` : opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Free-text Answer */}
              <input
                type="text"
                disabled={!canEdit}
                value={q.customAnswer}
                onChange={(e) => handleCustomChange(q, e.target.value)}
                placeholder="التاريخ أو الرقم الدقيق أو ملاحظة م/ سامح (اختياري)..."
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 text-xs"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
