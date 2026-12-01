import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileCheck2,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { DecisionLogRecord } from '../types/crm';
import {
  getDecisionsLogLocal,
  loadDecisionsLog,
  updateDecisionLogReview,
} from '../lib/dataService';

interface Questions100ViewProps {
  canEdit: boolean;
  canExport?: boolean;
}

export const Questions100View: React.FC<Questions100ViewProps> = ({ canEdit, canExport = true }) => {
  const [decisions, setDecisions] = useState<DecisionLogRecord[]>(() => getDecisionsLogLocal());
  const [decisionFilter, setDecisionFilter] = useState<'all' | 'needs_review'>('all');
  const [decisionSearch, setDecisionSearch] = useState('');
  const [resolvingDecisionId, setResolvingDecisionId] = useState<string | null>(null);

  useEffect(() => {
    loadDecisionsLog().then((rows) => {
      setDecisions(rows);
    });
  }, []);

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
      {/* Decisions Log Banner */}
      <div className="card-2027 p-4 border-r-4 border-r-emerald-600 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-[var(--app-text)]">
              سجل القرارات المعتمدة ({decisions.length} قراراً محفوظاً)
            </h3>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>قرارات محصنة ومحمية من التصفير</span>
            </span>
            {canExport && (
              <button
                type="button"
                onClick={handleExportDecisionsJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تصدير سجل القرارات (.json)</span>
              </button>
            )}
          </div>
        </div>
        <p className="text-xs text-[var(--app-muted)] leading-relaxed">
          قرارات تشغيلية وهندسية ومالية صريحة ومباشرة تم حسمها واعتمادها ضمن السجل الرسمي ولا تخضع لإعادة الضبط.
        </p>
      </div>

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

          <div className="inline-flex rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] p-0.5 gap-1">
            <button
              type="button"
              onClick={() => setDecisionFilter('all')}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                decisionFilter === 'all'
                  ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs'
                  : 'text-[var(--app-muted)]'
              }`}
            >
              كافة القرارات ({decisions.length})
            </button>
            <button
              type="button"
              onClick={() => setDecisionFilter('needs_review')}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                decisionFilter === 'needs_review'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-red-600 dark:text-red-400 font-bold'
              }`}
            >
              تحتاج مراجعة وتأكيد ({needsReviewCount})
            </button>
          </div>
        </div>

        <span className="font-mono tabular-nums text-[var(--app-muted)]">
          المعروض: {filteredDecisions.length} من {decisions.length}
        </span>
      </div>

      {/* Decisions Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filteredDecisions.map((d) => {
          const isBusy = resolvingDecisionId === d.id;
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

              <div className="pt-2 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--app-muted)]">
                <div className="flex items-center gap-2">
                  <span>بواسطة: <strong className="text-[var(--app-text)]">{d.decided_by}</strong></span>
                  <span>·</span>
                  <span dir="ltr">{d.decided_at ? d.decided_at.slice(0, 10) : ''}</span>
                </div>

                {canEdit && d.needs_review && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleResolveDecisionReview(d)}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                    >
                      {isBusy ? 'جاري الاعتماد...' : 'تأكيد وحسم المراجعة'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
