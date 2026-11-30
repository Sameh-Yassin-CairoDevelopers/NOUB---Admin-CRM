import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  Archive,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CornerDownLeft,
  Database,
  Download,
  HelpCircle,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  UploadCloud,
  UserCheck,
  Zap,
  ShieldCheck,
  FileCheck2,
} from 'lucide-react';
import type {
  AppUserAccount,
  DecisionLogRecord,
  Question100Item,
  QuestionResolutionStatus,
  TaskAssignmentRecord,
} from '../types/crm';
import {
  applySuggestedAnswersForUnanswered,
  getDecisionsLogLocal,
  getQuestions100Local,
  getQuestionsSyncStatus,
  importQuestionAnswersFromEntries,
  loadDecisionsLog,
  loadQuestions100,
  saveQuestion100AnswerWithStatus,
  saveTaskAssignmentsBatch,
  syncAllQuestionsToSupabase,
  updateDecisionLogReview,
  type QuestionImportEntry,
} from '../lib/dataService';
import { loadAppUsersFromSupabase } from '../lib/authPermissions';

interface Questions100ViewProps {
  canEdit: boolean;
  canExport?: boolean;
}

type GroupKey = 'all' | 'g1' | 'g2' | 'g3' | 'g4';

interface GroupDef {
  id: GroupKey;
  label: string;
  desc: string;
  category: string;
}

const QUESTION_GROUPS: GroupDef[] = [
  { id: 'all', label: 'كل الأسئلة المفتوحة', desc: 'كافة أسئلة بنك القرارات المفتوحة Q26', category: 'الكل' },
  {
    id: 'g1',
    label: 'إطلاق 4B والمتاجر',
    desc: 'الجدول الفعلي للبيتا والإطلاق، قيمة تك، LTRA، المتاجر، الخرائط، والوسائط',
    category: 'إطلاق 4B والمتاجر',
  },
  {
    id: 'g2',
    label: 'المقر والبنية التحتية',
    desc: 'UPS والتكييف، فحص Cat6، جرد الأجهزة والهواتف، التراخيص، الكاميرات، وZoho',
    category: 'المقر والبنية التحتية',
  },
  {
    id: 'g3',
    label: 'المالية والعقود',
    desc: 'السجل التجاري، فواتير ETA، دفعات WE، الفيزا، والدعاية والتكاليف التشغيلية',
    category: 'المالية والعقود',
  },
  {
    id: 'g4',
    label: 'التشغيل والحوكمة',
    desc: 'تفعيل الحسابات وNDA، الكول سنتر، حوافز الكباتن، تسويات CFO، وWIKALA / DARO',
    category: 'التشغيل والحوكمة',
  },
];

interface AssigneeQuickOption {
  label: string;
  userId?: string;
}

const QUICK_ASSIGNEES: AssigneeQuickOption[] = [
  { label: 'م/ عماد (IT والشبكات)', userId: 'acc-user6' },
  { label: 'م/ أحمد عبيد (الدعم الفني)', userId: 'acc-user7' },
  { label: 'أ/ محمد محسن (مدير الدعاية)', userId: 'acc-user1' },
  { label: 'أ/ فهد — أبو خالد (GM)', userId: 'acc-user10' },
  { label: 'أ/ هاني (المدير المالي CFO)', userId: 'acc-user9' },
  { label: 'أ/ أشرف (المتابعة والعمليات)', userId: 'acc-user17' },
  { label: 'أ/ عمرو السيد (التشغيل)', userId: 'acc-user8' },
  { label: 'أ/ موفق صقر (التشغيل)', userId: 'acc-user13' },
  { label: 'أ/ محمد مصطفى (القانونية)', userId: 'acc-user18' },
  { label: 'شركة قيمة تك (التنفيذ)' },
];

const RESOLUTION_BADGE: Record<
  QuestionResolutionStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'قيد المراجعة',
    badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  answered: {
    label: 'تم الحسم',
    badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  cancelled: {
    label: 'تم الإلغاء / معلومة خاطئة',
    badgeClass: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
  postponed: {
    label: 'مؤجل لاحقاً',
    badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  invalid_question: {
    label: 'السؤال خاطئ / مستبعد',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  },
  assigned: {
    label: 'موجّه لمسؤول',
    badgeClass: 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/30',
  },
  reset: {
    label: 'معاد فتحه',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  },
};

const PAGE_STEP = 40;

export const Questions100View: React.FC<Questions100ViewProps> = ({ canEdit, canExport = true }) => {
  const [mainTab, setMainTab] = useState<'open_q26' | 'decisions_36'>('open_q26');

  // Open questions state
  const [questions, setQuestions] = useState<Question100Item[]>(() => getQuestions100Local());
  const [appUsers, setAppUsers] = useState<AppUserAccount[]>([]);
  const [activeGroup, setActiveGroup] = useState<GroupKey>('all');
  const [viewMode, setViewMode] = useState<'pending' | 'archive'>('pending');
  const [archiveFilter, setArchiveFilter] = useState<'all' | Exclude<QuestionResolutionStatus, 'pending'>>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('الكل');
  const [search, setSearch] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);

  // Interaction mode: multi-select + Enter (default) OR 1-click immediate save
  const [interactionMode, setInteractionMode] = useState<'multi_enter' | 'single_click'>('multi_enter');

  // Local multi-select + note drafts before committing
  const [draftOptions, setDraftOptions] = useState<Record<string, string[]>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [openAssignId, setOpenAssignId] = useState<string | null>(null);
  const [customAssigneeByQ, setCustomAssigneeByQ] = useState<Record<string, string>>({});
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_STEP);

  const [lastUndoItem, setLastUndoItem] = useState<{
    id: string;
    number: number;
    message: string;
  } | null>(null);

  const [dbStatus, setDbStatus] = useState<{
    checked: boolean;
    tableReady: boolean;
    remoteCount: number;
    remoteAnsweredCount: number;
  }>({ checked: false, tableReady: false, remoteCount: 0, remoteAnsweredCount: 0 });
  const [syncing, setSyncing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Protected 36 Decisions Log State
  const [decisions, setDecisions] = useState<DecisionLogRecord[]>(() => getDecisionsLogLocal());
  const [decisionFilter, setDecisionFilter] = useState<'all' | 'needs_review'>('all');
  const [decisionSearch, setDecisionSearch] = useState('');
  const [resolvingDecisionId, setResolvingDecisionId] = useState<string | null>(null);
  const [decisionEditNote, setDecisionEditNote] = useState<Record<string, string>>({});

  const refreshSyncStatus = async () => {
    const st = await getQuestionsSyncStatus();
    setDbStatus({ checked: true, ...st });
  };

  useEffect(() => {
    loadQuestions100().then((rows) => {
      setQuestions(rows);
      refreshSyncStatus();
    });
    loadDecisionsLog().then((rows) => {
      setDecisions(rows);
    });
    loadAppUsersFromSupabase().then(setAppUsers).catch(() => {});
  }, []);

  useEffect(() => {
    setVisibleLimit(PAGE_STEP);
  }, [activeGroup, viewMode, categoryFilter, search, archiveFilter]);

  const inGroup = (q: Question100Item, gKey: GroupKey): boolean => {
    const g = QUESTION_GROUPS.find((x) => x.id === gKey);
    if (!g || g.id === 'all') return true;
    return q.category === g.category;
  };

  const groupStats = useMemo(() => {
    const map: Record<GroupKey, { total: number; remaining: number; resolved: number }> = {
      all: { total: 0, remaining: 0, resolved: 0 },
      g1: { total: 0, remaining: 0, resolved: 0 },
      g2: { total: 0, remaining: 0, resolved: 0 },
      g3: { total: 0, remaining: 0, resolved: 0 },
      g4: { total: 0, remaining: 0, resolved: 0 },
    };
    questions.forEach((q) => {
      const isDone = Boolean(q.answered) && (q.resolutionStatus ?? 'answered') !== 'pending';
      map.all.total += 1;
      if (isDone) map.all.resolved += 1;
      else map.all.remaining += 1;

      (['g1', 'g2', 'g3', 'g4'] as GroupKey[]).forEach((k) => {
        if (inGroup(q, k)) {
          map[k].total += 1;
          if (isDone) map[k].resolved += 1;
          else map[k].remaining += 1;
        }
      });
    });
    return map;
  }, [questions]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    questions.forEach((q) => {
      if (inGroup(q, activeGroup)) set.add(q.category);
    });
    return ['الكل', ...Array.from(set)];
  }, [questions, activeGroup]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return questions.filter((q) => {
      const isDone = Boolean(q.answered) && (q.resolutionStatus ?? 'answered') !== 'pending';
      if (viewMode === 'pending' && isDone) return false;
      if (viewMode === 'archive') {
        if (!isDone) return false;
        if (archiveFilter !== 'all' && (q.resolutionStatus || 'answered') !== archiveFilter) {
          return false;
        }
      }
      if (!inGroup(q, activeGroup)) return false;
      if (categoryFilter !== 'الكل' && q.category !== categoryFilter) return false;
      if (!term) return true;
      return (
        String(q.number).includes(term) ||
        q.question.toLowerCase().includes(term) ||
        q.category.toLowerCase().includes(term) ||
        q.suggestedOption.toLowerCase().includes(term) ||
        q.selectedOption.toLowerCase().includes(term) ||
        q.customAnswer.toLowerCase().includes(term) ||
        (q.assignedTo || '').toLowerCase().includes(term)
      );
    });
  }, [questions, viewMode, archiveFilter, activeGroup, categoryFilter, search]);

  const visibleItems = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);

  const clearCardDraft = (qId: string) => {
    setDraftOptions((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
    setDraftNotes((prev) => {
      const next = { ...prev };
      delete next[qId];
      return next;
    });
    if (openAssignId === qId) setOpenAssignId(null);
  };

  const getActiveDraftSelection = (q: Question100Item): string[] => {
    if (draftOptions[q.id] !== undefined) return draftOptions[q.id];
    if (q.selectedOptions && q.selectedOptions.length > 0) return q.selectedOptions;
    if (q.selectedOption && !q.selectedOption.startsWith('[قرار:')) {
      return q.selectedOption
        .split(' | ')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  };

  const getActiveDraftNote = (q: Question100Item): string => {
    return draftNotes[q.id] !== undefined ? draftNotes[q.id] : q.customAnswer || '';
  };

  const commitAnswerAndHide = async (
    q: Question100Item,
    selectedList: string[],
    noteText: string,
    statusLabel = 'تم الحفظ وإزالة الكارت'
  ) => {
    if (!canEdit) return;
    const cleanList = selectedList.map((s) => s.trim()).filter(Boolean);
    const cleanNote = noteText.trim();
    if (cleanList.length === 0 && !cleanNote) return;

    const res = await saveQuestion100AnswerWithStatus(q.id, cleanList.join(' | '), cleanNote, {
      selectedOptions: cleanList,
      resolutionStatus: 'answered',
    });
    setQuestions(res.list);
    clearCardDraft(q.id);
    setLastUndoItem({
      id: q.id,
      number: q.number,
      message: `${statusLabel} للسؤال #${String(q.number).padStart(3, '0')}${res.savedRemote ? ' (محفوظ سحابياً)' : ' (محفوظ محلياً فقط)'}`,
    });
    if (!res.savedRemote && res.error) {
      setSyncFeedback({ ok: false, text: `حُفظ محلياً فقط — تعذر الحفظ على Supabase: ${res.error}` });
    }
    refreshSyncStatus();
  };

  const handleToggleOption = async (q: Question100Item, opt: string) => {
    if (!canEdit) return;
    if (interactionMode === 'single_click') {
      const note = getActiveDraftNote(q);
      await commitAnswerAndHide(q, [opt], note, 'تم الحفظ بنقرة وإزالة الكارت');
      return;
    }

    const current = getActiveDraftSelection(q);
    const exists = current.includes(opt);
    const updated = exists ? current.filter((x) => x !== opt) : [...current, opt];
    setDraftOptions((prev) => ({ ...prev, [q.id]: updated }));
  };

  const handleQuickDecision = async (
    q: Question100Item,
    status: Exclude<QuestionResolutionStatus, 'pending' | 'answered' | 'assigned' | 'reset'>,
    actionText: string
  ) => {
    if (!canEdit) return;
    const note = getActiveDraftNote(q);
    const res = await saveQuestion100AnswerWithStatus(q.id, '', note, {
      selectedOptions: [],
      resolutionStatus: status,
    });
    setQuestions(res.list);
    clearCardDraft(q.id);
    setLastUndoItem({
      id: q.id,
      number: q.number,
      message: `${actionText} — تم استبعاد السؤال #${String(q.number).padStart(3, '0')} من القائمة`,
    });
    if (!res.savedRemote && res.error) {
      setSyncFeedback({ ok: false, text: `حُفظ محلياً فقط — تعذر الحفظ على Supabase: ${res.error}` });
    }
    refreshSyncStatus();
  };

  const handleAssignTo = async (
    q: Question100Item,
    assigneeLabel: string,
    explicitUserId?: string
  ) => {
    if (!canEdit || !assigneeLabel.trim()) return;
    const cleanAssignee = assigneeLabel.trim();
    const note = getActiveDraftNote(q);

    const res = await saveQuestion100AnswerWithStatus(q.id, '', note, {
      selectedOptions: [],
      resolutionStatus: 'assigned',
      assignedTo: cleanAssignee,
    });
    setQuestions(res.list);
    clearCardDraft(q.id);

    // Match user account for live notification dispatch
    const matchedUser =
      (explicitUserId && appUsers.find((u) => u.id === explicitUserId)) ||
      appUsers.find((u) => cleanAssignee.includes(u.displayLabel.split('—')[0].trim()));

    if (matchedUser) {
      const record: TaskAssignmentRecord = {
        id: `qassign-${q.id}-${Date.now()}`,
        sourceRegistryId: undefined,
        taskTitle: `[سؤال #${q.number}] ${q.question}`,
        category: q.category,
        assigneeUserId: matchedUser.id,
        assigneeName: matchedUser.displayLabel,
        assignedBy: 'م/ سامح (بنك القرارات)',
        priority: 'عالية',
        status: 'لم يبدأ',
        notificationNote: note || `توجيه من بنك الأسئلة لحسم الإجابة (${cleanAssignee})`,
        createdAt: new Date().toISOString(),
      };
      saveTaskAssignmentsBatch([record]).catch(() => {});
    }

    setLastUndoItem({
      id: q.id,
      number: q.number,
      message: `تم توجيه السؤال #${String(q.number).padStart(3, '0')} إلى ${cleanAssignee} وإخفاؤه`,
    });
    if (!res.savedRemote && res.error) {
      setSyncFeedback({ ok: false, text: `حُفظ محلياً فقط — تعذر الحفظ على Supabase: ${res.error}` });
    }
    refreshSyncStatus();
  };

  const handleReopenQuestion = async (qId: string, qNumber: number) => {
    if (!canEdit) return;
    const res = await saveQuestion100AnswerWithStatus(qId, '', '', {
      selectedOptions: [],
      resolutionStatus: 'pending',
      assignedTo: '',
    });
    setQuestions(res.list);
    setLastUndoItem(null);
    setSyncFeedback({
      ok: res.savedRemote,
      text: res.savedRemote
        ? `تمت إعادة السؤال #${String(qNumber).padStart(3, '0')} إلى قائمة الأسئلة النشطة.`
        : `أُعيد محلياً لكن تعذر تحديث Supabase: ${res.error || ''}`,
    });
    refreshSyncStatus();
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
    a.download = 'meshawir_q26_open_questions.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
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

  const handleCopySummary = async () => {
    const resolvedOnly = questions.filter((q) => q.answered);
    const source = resolvedOnly.length > 0 ? resolvedOnly : questions;
    const lines = source.map((q) => {
      const ans = q.selectedOption || q.suggestedOption;
      const extra = q.customAnswer ? ` | ملاحظة: ${q.customAnswer}` : '';
      return `${q.number}. [${q.category}] ${q.question}\n   ← القرار/الإجابة: ${ans}${extra}`;
    });
    await navigator.clipboard.writeText(lines.join('\n\n'));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2200);
  };

  const handleImportAnswersFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEdit) return;
    setImporting(true);
    setSyncFeedback(null);
    try {
      const entries: QuestionImportEntry[] = [];
      if (file.name.toLowerCase().endsWith('.json')) {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : [];
        arr.forEach((row: any) => {
          entries.push({
            id: row.id,
            num: Number(row.num ?? row.number ?? row.question_number),
            question: row.question,
            selectedOption: row.selectedOption ?? row.selected_option ?? row.answer ?? '',
            customAnswer: row.customAnswer ?? row.custom_answer ?? row.notes ?? '',
            answered: Boolean(row.answered),
            updated_at: row.updated_at,
          });
        });
      } else {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        wb.SheetNames.forEach((sheetName) => {
          const ws = wb.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });
          rows.forEach((r) => {
            const pick = (...keys: string[]) => {
              for (const k of keys) {
                if (r[k] !== undefined && String(r[k]).trim() !== '') return String(r[k]).trim();
              }
              const normMap = Object.entries(r).map(([rk, rv]) => [rk.trim().toLowerCase(), rv] as const);
              for (const k of keys) {
                const found = normMap.find(([nk]) => nk.includes(k.toLowerCase()));
                if (found && String(found[1]).trim() !== '') return String(found[1]).trim();
              }
              return '';
            };
            const rawNum = pick('#', 'م', 'رقم', 'رقم السؤال', 'question_number', 'num', 'number');
            const rawId = pick('id', 'المعرف');
            const rawQ = pick('السؤال', 'نص السؤال', 'question');
            const rawAns = pick(
              'الإجابة المختارة',
              'الإجابة',
              'القرار',
              'القرار / الإجابة',
              'الجواب',
              'selectedOption',
              'selected_option',
              'answer'
            );
            const rawNote = pick('ملاحظات', 'ملاحظة', 'customAnswer', 'custom_answer', 'notes', 'note');
            const rawDone = pick('تم الحسم', 'الحالة', 'answered', 'status');
            if (!rawNum && !rawId && !rawQ) return;
            entries.push({
              id: rawId || undefined,
              num: rawNum ? Number(String(rawNum).replace(/[^\d]/g, '')) : undefined,
              question: rawQ || undefined,
              selectedOption: rawAns,
              customAnswer: rawNote,
              answered:
                rawDone === 'true' ||
                rawDone === 'نعم' ||
                rawDone === 'تم الحسم' ||
                rawDone === 'مجاب' ||
                Boolean(rawAns) ||
                Boolean(rawNote),
            });
          });
        });
      }
      const result = await importQuestionAnswersFromEntries(entries);
      setQuestions(result.list);
      setSyncFeedback({
        ok: result.importedAnsweredCount > 0,
        text: result.message,
      });
      await refreshSyncStatus();
    } catch (err: any) {
      setSyncFeedback({
        ok: false,
        text: `تعذر قراءة الملف: ${err?.message || 'صيغة غير صالحة'}`,
      });
    } finally {
      setImporting(false);
    }
  };

  // Decisions log helpers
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
    const addedNote = (decisionEditNote[d.id] || '').trim();
    const updatedNote = addedNote
      ? `${d.review_note ? `${d.review_note} · ` : ''}تمت المراجعة والاعتماد: ${addedNote}`
      : `${d.review_note ? `${d.review_note} · ` : ''}تمت المراجعة والاعتماد الميداني`;

    const updated = await updateDecisionLogReview(d.id, {
      needs_review: false,
      review_note: updatedNote,
    });
    setDecisions(updated);
    setResolvingDecisionId(null);
  };

  const resolvedTotal = groupStats.all.resolved;
  const remainingTotal = groupStats.all.remaining;
  const pct = Math.round((resolvedTotal / Math.max(questions.length, 1)) * 100);
  const currentGroupDef = QUESTION_GROUPS.find((g) => g.id === activeGroup) || QUESTION_GROUPS[0];

  return (
    <div className="space-y-4">
      {/* Top 2-Tab Switcher */}
      <div className="card-2027 p-2 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-1 gap-1">
          <button
            type="button"
            onClick={() => setMainTab('open_q26')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              mainTab === 'open_q26'
                ? 'bg-[var(--app-accent)] text-white shadow-xs'
                : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>الأسئلة المفتوحة ({questions.length} سؤالاً Q26)</span>
            {remainingTotal > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 font-mono text-[10px] font-bold tabular-nums">
                {remainingTotal} متبقي
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMainTab('decisions_36')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              mainTab === 'decisions_36'
                ? 'bg-[var(--app-accent)] text-white shadow-xs'
                : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            <span>سجل القرارات المعتمدة ({decisions.length} قراراً محفوظاً)</span>
            {needsReviewCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-red-500/25 text-red-200 font-mono text-[10px] font-bold tabular-nums">
                {needsReviewCount} للمراجعة
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 px-2">
          {mainTab === 'open_q26' ? (
            <span className="text-xs text-[var(--app-muted)]">
              تصفية وحسم الأسئلة المفتوحة مع الحفظ السحابي المباشر
            </span>
          ) : (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>قرارات محصنة ومحمية من التصفير وإعادة الضبط</span>
            </span>
          )}
        </div>
      </div>

      {mainTab === 'decisions_36' ? (
        /* Tab 2: Protected Decisions Log */
        <div className="space-y-4">
          {/* Decisions Log Banner */}
          <div className="card-2027 p-4 border-r-4 border-r-emerald-600 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  سجل القرارات المعتمدة المحفوظة (الـ 36 قراراً الأصلية — نوفمبر 2026)
                </h3>
              </div>
              {canExport && (
                <button
                  type="button"
                  onClick={handleExportDecisionsJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تصدير ملف القرارات الـ 36 (.json)</span>
                </button>
              )}
            </div>
            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              هذه القرارات تم اعتمادها وتثبيتها ولا تخضع للتصفير أو الإلغاء الشامل. يوجد 6 قرارات تم وسمها بـ «تحتاج مراجعة» بسبب تعارض سابق أو معلومة خاطئة، بالإضافة لتنبيه سعة تسجيل الكاميرات (4TB).
            </p>
          </div>

          {/* Warning Banner on dec-020 (NVR 4TB Storage) */}
          <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-300 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>تنبيه هندسي حرج للقرار #20 (كاميرات المراقبة وسعة الـ NVR):</span>
            </p>
            <p className="leading-relaxed">
              المقر مجهز بـ 16 كاميرا داهوا IP بدقة 4K وهارد 4TB واحد فقط (يسجل لـ 5 أيام فقط بمعدل H.265). يشترط إضافة هارد إضافي 6TB إلى 8TB أو تفعيل التسجيل بحركة الحركة (Motion Only) لضمان متطلبات ترخيص المحال العامة والأمن العام (30 يوماً متواصلة).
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
      ) : (
        /* Tab 1: Open Questions Q26 */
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
                      ? `متصل بـ Supabase · محفوظ سحابياً: ${dbStatus.remoteAnsweredCount} قراراً من ${dbStatus.remoteCount} سؤالاً`
                      : `محفوظ محلياً (${resolvedTotal} قراراً محسوماً من ${questions.length}) — اضغط للمزامنة السحابية`}
                </p>
                {!dbStatus.tableReady && dbStatus.checked && (
                  <p className="text-[var(--app-muted)]">
                    لحفظ الإجابات سحابياً على Supabase: تأكد من تشغيل كود SQL المحدث في Supabase SQL Editor ثم اضغط المزامنة.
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
              <span>{syncing ? 'جاري الرفع...' : 'مزامنة كافة الإجابات مع Supabase الآن'}</span>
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

          {lastUndoItem && viewMode === 'pending' && (
            <div className="card-2027 p-3 flex flex-wrap items-center justify-between gap-2 text-xs border-emerald-500/40 bg-emerald-500/5">
              <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{lastUndoItem.message}</span>
              </div>
              <button
                type="button"
                onClick={() => handleReopenQuestion(lastUndoItem.id, lastUndoItem.number)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-500/40 bg-[var(--app-surface)] text-[var(--app-text)] hover:bg-[var(--app-surface-2)] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>تراجع وإعادة فتح</span>
              </button>
            </div>
          )}

          {/* Main Header & Controls */}
          <div className="card-2027 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold">
                  بنك الأسئلة المفتوحة الذكية ({questions.length} سؤالاً Q26 خبيراً بلا تكرار)
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-1">
                  أسئلة محورية دقيقة تتطلب قرارات إدارية أو مالية أو قانونية، خالية من التدقيق الإنشائي أو الحشو المكرر.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canEdit && remainingTotal > 0 && (
                  <button
                    type="button"
                    onClick={handleAcceptAllSuggested}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-accent)]/40 bg-[var(--app-accent)]/10 text-[var(--app-accent)] hover:bg-[var(--app-accent)] hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>اعتماد المقترح للمتبقي ({remainingTotal})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                >
                  {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedJson ? 'تم النسخ' : 'نسخ المحسوم'}</span>
                </button>
                {canExport && (
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تصدير JSON</span>
                  </button>
                )}
                {canEdit && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv,.json"
                      onChange={handleImportAnswersFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{importing ? 'جاري الاستيراد...' : 'استيراد Excel / JSON'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Mode Switcher: Active Remaining vs Archive + Multi-Select vs 1-Click */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[var(--app-border)]">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode('pending')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    viewMode === 'pending'
                      ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                      : 'bg-[var(--app-surface)] text-[var(--app-text)] border-[var(--app-border)]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>الأسئلة المتبقية للحسم ({remainingTotal})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('archive')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    viewMode === 'archive'
                      ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                      : 'bg-[var(--app-surface)] text-[var(--app-text)] border-[var(--app-border)]'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>سجل المحسوم والمستبعد ({resolvedTotal})</span>
                </button>
              </div>

              {viewMode === 'pending' && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-[var(--app-muted)] font-semibold">نمط الاختيار:</span>
                  <button
                    type="button"
                    onClick={() => setInteractionMode('multi_enter')}
                    className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      interactionMode === 'multi_enter'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-[var(--app-surface)] text-[var(--app-muted)] border-[var(--app-border)]'
                    }`}
                  >
                    تحديد متعدد + Enter للحفظ
                  </button>
                  <button
                    type="button"
                    onClick={() => setInteractionMode('single_click')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      interactionMode === 'single_click'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-[var(--app-surface)] text-[var(--app-muted)] border-[var(--app-border)]'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    <span>حفظ فوري بنقرة واحدة</span>
                  </button>
                </div>
              )}
            </div>

            {/* 5 Logical Groups */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {QUESTION_GROUPS.map((g) => {
                const st = groupStats[g.id];
                const isSelected = activeGroup === g.id;
                const displayCount = viewMode === 'pending' ? st.remaining : st.resolved;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setActiveGroup(g.id);
                      setCategoryFilter('الكل');
                    }}
                    className={`p-2.5 rounded-xl border text-right transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                        : 'bg-[var(--app-surface-2)]/50 text-[var(--app-text)] border-[var(--app-border)] hover:bg-[var(--app-surface-2)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold truncate">{g.label}</span>
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded tabular-nums ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-[var(--app-surface)] text-[var(--app-accent)] border border-[var(--app-border)]'
                        }`}
                      >
                        {displayCount}
                      </span>
                    </div>
                    <p
                      className={`text-[10px] mt-1 line-clamp-1 ${
                        isSelected ? 'text-white/85' : 'text-[var(--app-muted)]'
                      }`}
                    >
                      {viewMode === 'pending'
                        ? `متبقي ${st.remaining} من ${st.total}`
                        : `محسوم ${st.resolved} من ${st.total}`}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold">
                  التقدم الإجمالي: <strong className="tabular-nums">{resolvedTotal}</strong> من{' '}
                  <strong className="tabular-nums">{questions.length}</strong> سؤال ({pct}%) ·{' '}
                  <span className="text-[var(--app-muted)]">{currentGroupDef.desc}</span>
                </span>
                <span className="text-[var(--app-muted)] tabular-nums font-semibold">
                  المعروض الآن: {visibleItems.length} من {filtered.length}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--app-surface-2)] overflow-hidden">
                <div
                  className="h-full bg-[var(--app-accent)] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {/* Search & Category / Archive Filters */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث برقم السؤال أو النص أو الكلمة المفتاحية..."
                  className="w-full pr-9 pl-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-xs"
                />
              </div>

              {viewMode === 'archive' && (
                <select
                  value={archiveFilter}
                  onChange={(e) =>
                    setArchiveFilter(e.target.value as 'all' | Exclude<QuestionResolutionStatus, 'pending'>)
                  }
                  className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-xs"
                >
                  <option value="all">كل حالات الأرشيف ({resolvedTotal})</option>
                  <option value="answered">إجابات محفوظة</option>
                  <option value="cancelled">تم الإلغاء / معلومة خاطئة</option>
                  <option value="postponed">مؤجل لاحقاً</option>
                  <option value="invalid_question">السؤال خاطئ</option>
                  <option value="assigned">موجّه لمسؤول</option>
                </select>
              )}

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-xs"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'الكل' ? `كل محاور المجموعة (${categories.length - 1})` : cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Empty State */}
          {filtered.length === 0 && (
            <div className="card-2027 p-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="text-sm font-bold">
                {viewMode === 'pending'
                  ? 'أحسنت! لا توجد أسئلة متبقية في هذه المجموعة أو الفلتر.'
                  : 'لا توجد أسئلة محسومة مطابقة لهذا الفلتر بعد.'}
              </p>
              <p className="text-xs text-[var(--app-muted)]">
                {viewMode === 'pending'
                  ? 'يمكنك الانتقال إلى المحور التالي أو مراجعة «سجل القرارات المعتمدة».'
                  : 'كل سؤال تجيب عنه أو تستبعده في القائمة النشطة سيظهر هنا للمراجعة.'}
              </p>
            </div>
          )}

          {/* Questions Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {visibleItems.map((q) => {
              const draftSel = getActiveDraftSelection(q);
              const draftNote = getActiveDraftNote(q);
              const resStatus: QuestionResolutionStatus = q.resolutionStatus || (q.answered ? 'answered' : 'pending');
              const resMeta = RESOLUTION_BADGE[resStatus];
              const canCommit = draftSel.length > 0 || draftNote.trim().length > 0;
              const isAssignOpen = openAssignId === q.id;

              return (
                <div
                  key={q.id}
                  className={`card-2027 p-4 flex flex-col justify-between gap-3 ${
                    q.answered ? 'border-emerald-500/35' : ''
                  }`}
                >
                  <div className="space-y-3">
                    {/* Question Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--app-muted)]">
                          <span className="font-mono font-bold tabular-nums text-[var(--app-accent)]">
                            #{String(q.number).padStart(3, '0')}
                          </span>
                          <span>·</span>
                          <span>{q.category}</span>
                          {q.topic && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-[var(--app-text)]">{q.topic}</span>
                            </>
                          )}
                        </div>
                        <p className="text-sm font-bold mt-1 leading-snug">{q.question}</p>
                      </div>

                      {viewMode === 'archive' ? (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${resMeta.badgeClass}`}
                        >
                          {resMeta.label}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--app-surface-2)] text-[var(--app-muted)] shrink-0">
                          {interactionMode === 'multi_enter' ? 'متعدد + Enter' : 'نقرة فورية'}
                        </span>
                      )}
                    </div>

                    {/* Multi-select Option Cards */}
                    {viewMode === 'pending' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt) => {
                          const isSelected = draftSel.includes(opt);
                          const isSuggested = q.suggestedOption === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={!canEdit}
                              onClick={() => handleToggleOption(q, opt)}
                              className={`px-2.5 py-2 rounded-lg border text-right text-[11px] leading-snug transition-colors cursor-pointer flex items-start justify-between gap-1.5 ${
                                isSelected
                                  ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)] font-semibold'
                                  : isSuggested
                                    ? 'border-blue-400/50 bg-blue-500/8 text-[var(--app-text)] hover:bg-blue-500/15'
                                    : 'border-[var(--app-border)] text-[var(--app-text)]/85 hover:bg-[var(--app-surface-2)]'
                              }`}
                            >
                              <span className="flex-1">
                                {isSuggested && !isSelected ? `★ ${opt}` : opt}
                              </span>
                              <span
                                className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center mt-0.5 ${
                                  isSelected
                                    ? 'bg-white/20 border-white text-white'
                                    : 'border-[var(--app-border)] bg-[var(--app-surface)]'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 p-2.5 text-xs space-y-1">
                        <p className="font-semibold text-[var(--app-text)]">
                          القرار المسجل: {q.selectedOption || '—'}
                        </p>
                        {q.assignedTo && (
                          <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">
                            المسؤول الموجّه إليه: {q.assignedTo}
                          </p>
                        )}
                        {q.customAnswer && (
                          <p className="text-[11px] text-[var(--app-muted)]">
                            ملاحظة / تفصيل إضافي: {q.customAnswer}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Custom Note + Enter-to-Submit */}
                    {viewMode === 'pending' && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={draftNote}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitAnswerAndHide(q, draftSel, draftNote);
                            }
                          }}
                          placeholder="أضف تاريخاً/رقماً أو ملاحظة ثم اضغط Enter للحفظ والإخفاء..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 text-xs"
                        />
                        {canEdit && (
                          <button
                            type="button"
                            disabled={!canCommit}
                            onClick={() => commitAnswerAndHide(q, draftSel, draftNote)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                          >
                            <CornerDownLeft className="w-3.5 h-3.5" />
                            <span>حفظ وإخفاء</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Fixed Governance / Escape Action Strip */}
                  {viewMode === 'pending' ? (
                    <div className="pt-2 border-t border-[var(--app-border)] space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            handleQuickDecision(q, 'cancelled', 'تم الإلغاء / معلومة خاطئة')
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-rose-500/35 bg-rose-500/8 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 text-[11px] font-semibold cursor-pointer"
                        >
                          <Ban className="w-3 h-3" />
                          <span>تم الإلغاء / معلومة خاطئة</span>
                        </button>

                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => handleQuickDecision(q, 'postponed', 'سوف يتم التأجيل')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-amber-500/35 bg-amber-500/8 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 text-[11px] font-semibold cursor-pointer"
                        >
                          <Clock className="w-3 h-3" />
                          <span>سوف يتم التأجيل</span>
                        </button>

                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() =>
                            handleQuickDecision(q, 'invalid_question', 'السؤال نفسه خاطئ')
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-muted)] hover:text-[var(--app-text)] text-[11px] font-semibold cursor-pointer"
                        >
                          <HelpCircle className="w-3 h-3" />
                          <span>السؤال خاطئ</span>
                        </button>

                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => setOpenAssignId(isAssignOpen ? null : q.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer mr-auto ${
                            isAssignOpen
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'border-blue-500/35 bg-blue-500/8 text-blue-700 dark:text-blue-300 hover:bg-blue-500/15'
                          }`}
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>سيتم التوجيه إلى...</span>
                        </button>
                      </div>

                      {isAssignOpen && (
                        <div className="p-2.5 rounded-lg border border-blue-500/30 bg-blue-500/5 space-y-2">
                          <p className="text-[11px] font-bold text-blue-700 dark:text-blue-300">
                            اختر المسؤول لإسناد القرار إليه (سيختفي الكارت ويصل تنبيه فوري للموظف):
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {QUICK_ASSIGNEES.map((a) => (
                              <button
                                key={a.label}
                                type="button"
                                onClick={() => handleAssignTo(q, a.label, a.userId)}
                                className="px-2 py-1 rounded-md border border-blue-500/30 bg-[var(--app-surface)] hover:bg-blue-600 hover:text-white text-[11px] font-semibold cursor-pointer transition-colors"
                              >
                                {a.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={customAssigneeByQ[q.id] || ''}
                              onChange={(e) =>
                                setCustomAssigneeByQ((prev) => ({
                                  ...prev,
                                  [q.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAssignTo(q, customAssigneeByQ[q.id] || '');
                                }
                              }}
                              placeholder="أو اكتب اسم مسؤول آخر واضغط Enter..."
                              className="flex-1 px-2.5 py-1 rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => handleAssignTo(q, customAssigneeByQ[q.id] || '')}
                              className="px-2.5 py-1 rounded-md bg-blue-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              توجيه
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-[var(--app-border)] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--app-muted)]">
                        {q.updated_at ? `آخر تحديث: ${q.updated_at.slice(0, 10)}` : 'محفوظ'}
                      </span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleReopenQuestion(q.id, q.number)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>إعادة فتح للمناقشة</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pagination Load More */}
          {filtered.length > visibleItems.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + PAGE_STEP)}
                className="px-5 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-bold cursor-pointer"
              >
                عرض {Math.min(PAGE_STEP, filtered.length - visibleItems.length)} سؤالاً إضافياً (متبقي{' '}
                {filtered.length - visibleItems.length} معروض هنا)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
