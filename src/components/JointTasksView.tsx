import React, { useMemo, useState } from 'react';
import { Search, Download, Plus, RotateCcw, LayoutGrid, Table2, Eye, Pencil, X } from 'lucide-react';
import { JOINT_TASKS_DATA, type JointTaskItem, type JointTaskStatus } from '../data/jointTasks';
import { exportRowsToCsv } from '../lib/supabase';
import { RowInspectorModal } from './RowInspectorModal';

const STORAGE_KEY = 'noub_crm_joint_tasks_v1';
const JOINT_VERSION_KEY = 'noub_crm_joint_tasks_ver_v1';
const CURRENT_JOINT_VER = '2026-11-25-v2';

function loadTasks(): JointTaskItem[] {
  if (typeof window === 'undefined') return JOINT_TASKS_DATA;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const savedVer = window.localStorage.getItem(JOINT_VERSION_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(JOINT_TASKS_DATA));
      window.localStorage.setItem(JOINT_VERSION_KEY, CURRENT_JOINT_VER);
      return JOINT_TASKS_DATA;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      if (savedVer === CURRENT_JOINT_VER) return parsed;
      const prevMap = new Map((parsed as JointTaskItem[]).map((item) => [item.id, item]));
      const seedIds = new Set(JOINT_TASKS_DATA.map((item) => item.id));
      const merged = JOINT_TASKS_DATA.map((seedItem) => {
        const prev = prevMap.get(seedItem.id);
        return prev ? { ...seedItem, status: prev.status } : seedItem;
      });
      const custom = (parsed as JointTaskItem[]).filter((item) => !seedIds.has(item.id));
      const next = [...merged, ...custom];
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.localStorage.setItem(JOINT_VERSION_KEY, CURRENT_JOINT_VER);
      return next;
    }
  } catch {
    // ignore
  }
  return JOINT_TASKS_DATA;
}

interface JointTasksViewProps {
  canAdd?: boolean;
  canEdit?: boolean;
  canExport?: boolean;
}

export const JointTasksView: React.FC<JointTasksViewProps> = ({
  canAdd,
  canEdit = true,
  canExport = true,
}) => {
  const allowAdd = canAdd ?? canEdit;
  const [tasks, setTasks] = useState<JointTaskItem[]>(loadTasks);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | JointTaskStatus>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [selectedTask, setSelectedTask] = useState<JointTaskItem | null>(null);
  const [editingTask, setEditingTask] = useState<JointTaskItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newOwner, setNewOwner] = useState('م/ عماد + م/ سامح');
  const [newSection, setNewSection] = useState('العتاد والراك');
  const [newStatus, setNewStatus] = useState<JointTaskStatus>('جاري التنفيذ');

  const persist = (next: JointTaskItem[]) => {
    setTasks(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  };

  const counts = useMemo(() => {
    const done = tasks.filter((t) => t.status === 'تم').length;
    const prog = tasks.filter((t) => t.status === 'جاري التنفيذ').length;
    const todo = tasks.filter((t) => t.status === 'لم يتم').length;
    const total = tasks.length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, prog, todo, pct };
  }, [tasks]);

  const sections = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.section))),
    [tasks]
  );

  const ownerKeywords = ['عماد', 'سامح', 'هاني', 'أبو خالد', 'حاتم', 'علي', 'محمد مصطفى', 'WE'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (sectionFilter !== 'all' && t.section !== sectionFilter) return false;
      if (ownerFilter !== 'all' && !t.owner.includes(ownerFilter)) return false;
      if (!q) return true;
      return (
        String(t.id).includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.owner.toLowerCase().includes(q) ||
        t.section.toLowerCase().includes(q)
      );
    });
  }, [tasks, statusFilter, sectionFilter, ownerFilter, search]);

  const sectionStats = useMemo(() => {
    return sections.map((sec) => {
      const items = tasks.filter((t) => t.section === sec);
      const done = items.filter((t) => t.status === 'تم').length;
      const pct = items.length ? Math.round((done / items.length) * 100) : 0;
      return { sec, total: items.length, done, pct };
    });
  }, [tasks, sections]);

  const handleStatusChange = (id: number, status: JointTaskStatus) => {
    persist(tasks.map((t) => (t.id === id ? { ...t, status } : t)));
    if (selectedTask && selectedTask.id === id) {
      setSelectedTask({ ...selectedTask, status });
    }
  };

  const handleSaveTaskEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !editingTask || !editingTask.title.trim()) return;
    const cleaned = {
      ...editingTask,
      title: editingTask.title.trim(),
      owner: editingTask.owner.trim() || 'م/ عماد',
      section: editingTask.section.trim() || 'عام',
    };
    persist(tasks.map((t) => (t.id === cleaned.id ? cleaned : t)));
    if (selectedTask && selectedTask.id === cleaned.id) {
      setSelectedTask(cleaned);
    }
    setEditingTask(null);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowAdd || !newTitle.trim()) return;
    const nextId = tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;
    persist([
      ...tasks,
      {
        id: nextId,
        title: newTitle.trim(),
        owner: newOwner.trim() || 'م/ عماد',
        section: newSection,
        status: newStatus,
      },
    ]);
    setNewTitle('');
    setAdding(false);
  };

  const handleReset = () => {
    persist(JOINT_TASKS_DATA);
  };

  const handleExport = () => {
    exportRowsToCsv(
      'joint-tasks-emad-sameh',
      ['رقم البند', 'القسم', 'البند', 'الحالة', 'المسؤول'],
      filtered.map((t) => [t.id, t.section, t.title, t.status, t.owner])
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-2027 p-5">
          <p className="text-xs font-semibold text-[var(--app-muted)]">إجمالي البنود المشتركة</p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[var(--app-accent)]">
            {counts.total}
          </p>
          <p className="mt-1 text-xs text-[var(--app-muted)]">نسبة الإنجاز الكلية: {counts.pct}%</p>
        </div>

        <div className="card-2027 p-5 border-r-4 border-r-emerald-600">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">بنود مكتملة (تم)</p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {counts.done}
          </p>
          <p className="mt-1 text-xs text-[var(--app-muted)]">منفذة ومعتمدة</p>
        </div>

        <div className="card-2027 p-5 border-r-4 border-r-amber-500">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">جاري التنفيذ</p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {counts.prog}
          </p>
          <p className="mt-1 text-xs text-[var(--app-muted)]">تحت العمل حالياً</p>
        </div>

        <div className="card-2027 p-5 border-r-4 border-r-red-600">
          <p className="text-xs font-semibold text-red-700 dark:text-red-300">لم يتم بعد</p>
          <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {counts.todo}
          </p>
          <p className="mt-1 text-xs text-[var(--app-muted)]">بنود معلقة للتنفيذ</p>
        </div>
      </div>

      {/* Overall Stacked Chart + Section Breakdown */}
      <div className="card-2027 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[var(--app-text)]">
              مؤشر إنجاز جدول العمل المشترك — م/ عماد وم/ سامح
            </h2>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              يمكنك تحديث حالة أي بند مباشرة وسيتم تحديث النسب والرسوم البيانية فوراً
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[var(--app-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" /> تم ({counts.done})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" /> جاري ({counts.prog})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="w-2.5 h-2.5 rounded-xs bg-red-500 inline-block" /> لم يتم ({counts.todo})
            </span>
          </div>
        </div>

        <div className="h-3.5 w-full bg-[var(--app-surface-2)] rounded-md overflow-hidden flex">
          <div style={{ width: `${counts.total ? (counts.done / counts.total) * 100 : 0}%` }} className="bg-emerald-600 h-full" />
          <div style={{ width: `${counts.total ? (counts.prog / counts.total) * 100 : 0}%` }} className="bg-amber-500 h-full" />
          <div style={{ width: `${counts.total ? (counts.todo / counts.total) * 100 : 0}%` }} className="bg-red-500 h-full" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
          {sectionStats.map((s) => (
            <button
              key={s.sec}
              type="button"
              onClick={() => setSectionFilter((prev) => (prev === s.sec ? 'all' : s.sec))}
              className={`text-right p-3 rounded-xl border transition-colors cursor-pointer ${
                sectionFilter === s.sec
                  ? 'border-[var(--app-accent)] bg-[var(--app-surface-2)]'
                  : 'border-[var(--app-border)] hover:bg-[var(--app-surface-2)]'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-[var(--app-text)] mb-1.5">
                <span className="truncate">{s.sec}</span>
                <span className="font-mono tabular-nums text-[var(--app-accent)]">
                  {s.done}/{s.total} ({s.pct}%)
                </span>
              </div>
              <div className="h-1.5 bg-[var(--app-surface-2)] rounded-full overflow-hidden">
                <div className="h-full bg-[var(--app-accent)] rounded-full" style={{ width: `${s.pct}%` }} />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="card-2027 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="بحث في بنود العمل المشتركة"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث برقم البند أو الوصف أو المسؤول..."
                className="w-full pr-9 pl-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg">
              {(['all', 'تم', 'جاري التنفيذ', 'لم يتم'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs'
                      : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                  }`}
                >
                  {st === 'all' ? 'الكل' : st}
                </button>
              ))}
            </div>

            <select
              aria-label="تصفية حسب المسؤول"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
            >
              <option value="all">كل المسؤولين</option>
              {ownerKeywords.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <select
              aria-label="تصفية حسب القسم"
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
            >
              <option value="all">كل الأقسام</option>
              {sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-[var(--app-surface)] text-[var(--app-accent)] shadow-xs'
                    : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>عرض بطاقات</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[var(--app-surface)] text-[var(--app-accent)] shadow-xs'
                    : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>جدول منسق</span>
              </button>
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={handleReset}
                title="استعادة الحالات الافتراضية"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>استعادة</span>
              </button>
            )}
            {canExport && (
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                <span>تصدير Excel</span>
              </button>
            )}
            {allowAdd && (
              <button
                type="button"
                onClick={() => setAdding((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة بند</span>
              </button>
            )}
          </div>
        </div>

        {adding && allowAdd && (
          <form onSubmit={handleAddTask} className="pt-3 border-t border-[var(--app-border)] grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              type="text"
              aria-label="عنوان البند الجديد"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="عنوان البند الجديد..."
              className="md:col-span-5 px-3 py-2 text-xs border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] rounded-lg"
            />
            <input
              type="text"
              aria-label="المسؤول"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              placeholder="المسؤول..."
              className="md:col-span-3 px-3 py-2 text-xs border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] rounded-lg"
            />
            <select
              aria-label="القسم"
              value={newSection}
              onChange={(e) => setNewSection(e.target.value)}
              className="md:col-span-2 px-2 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
            >
              {sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <div className="md:col-span-2 flex items-center gap-1.5">
              <select
                aria-label="حالة البند الجديد"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as JointTaskStatus)}
                className="flex-1 px-2 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
              >
                <option value="تم">تم</option>
                <option value="جاري التنفيذ">جاري التنفيذ</option>
                <option value="لم يتم">لم يتم</option>
              </select>
              <button
                type="submit"
                className="px-3 py-2 bg-[var(--app-accent)] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                حفظ
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 105 Items Content */}
      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((item) => (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedTask(item)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedTask(item);
                }
              }}
              className={`card-2027-interactive p-4 flex flex-col justify-between gap-3 cursor-pointer border-r-4 ${
                item.status === 'تم'
                  ? 'border-r-emerald-600'
                  : item.status === 'جاري التنفيذ'
                    ? 'border-r-amber-500'
                    : 'border-r-red-600'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono tabular-nums font-bold text-[var(--app-accent)]">
                    #{item.id} · {item.section}
                  </span>
                  <Eye className="w-3.5 h-3.5 text-[var(--app-muted)] shrink-0" />
                </div>
                <p className="text-sm font-bold text-[var(--app-text)] leading-snug">{item.title}</p>
              </div>

              <div
                className="pt-2.5 border-t border-[var(--app-border)] flex items-center justify-between gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-xs font-medium text-[var(--app-muted)] truncate">{item.owner}</span>
                <select
                  aria-label={`حالة البند ${item.id}`}
                  disabled={!canEdit}
                  value={item.status}
                  onChange={(e) => handleStatusChange(item.id, e.target.value as JointTaskStatus)}
                  className={`px-2 py-1 text-xs font-bold border border-[var(--app-border)] rounded-md bg-[var(--app-surface)] cursor-pointer disabled:cursor-default ${
                    item.status === 'تم'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : item.status === 'جاري التنفيذ'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  <option value="تم">تم</option>
                  <option value="جاري التنفيذ">جاري التنفيذ</option>
                  <option value="لم يتم">لم يتم</option>
                </select>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-3 card-2027 py-10 text-center text-sm text-[var(--app-muted)]">
              لا توجد بنود مطابقة لبحثك.
            </div>
          )}
        </div>
      ) : (
        <div className="card-2027 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)] text-xs">
                  <th className="py-3 px-4 text-right font-bold w-16">#</th>
                  <th className="py-3 px-4 text-right font-bold whitespace-nowrap">القسم</th>
                  <th className="py-3 px-4 text-right font-bold">البند / المهمة</th>
                  <th className="py-3 px-4 text-right font-bold whitespace-nowrap">المسؤول</th>
                  <th className="py-3 px-4 text-right font-bold whitespace-nowrap">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {filtered.map((item, idx) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedTask(item)}
                    className={`cursor-pointer transition-colors hover:bg-[var(--app-surface-2)] ${
                      idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-[var(--app-muted)]">
                      {item.id}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[var(--app-muted)] whitespace-nowrap">
                      {item.section}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[var(--app-text)]">{item.title}</td>
                    <td className="py-2.5 px-4 text-xs font-medium text-[var(--app-accent)] whitespace-nowrap">
                      {item.owner}
                    </td>
                    <td
                      className="py-2.5 px-4 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label={`حالة البند ${item.id}`}
                        disabled={!canEdit}
                        value={item.status}
                        onChange={(e) =>
                          handleStatusChange(item.id, e.target.value as JointTaskStatus)
                        }
                        className={`px-2.5 py-1 text-xs font-bold border border-[var(--app-border)] rounded-md bg-[var(--app-surface)] cursor-pointer disabled:cursor-default ${
                          item.status === 'تم'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : item.status === 'جاري التنفيذ'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        <option value="تم">تم</option>
                        <option value="جاري التنفيذ">جاري التنفيذ</option>
                        <option value="لم يتم">لم يتم</option>
                      </select>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-[var(--app-muted)]">
                      لا توجد بنود مطابقة لبحثك.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 bg-[var(--app-surface-2)] border-t border-[var(--app-border)] flex items-center justify-between text-xs text-[var(--app-muted)]">
            <span>عدد البنود المعروضة (اضغط على أي صف لفتحه بالكامل)</span>
            <span className="font-mono tabular-nums font-bold text-[var(--app-text)]">
              {filtered.length} من {tasks.length}
            </span>
          </div>
        </div>
      )}

      <RowInspectorModal
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        title={selectedTask ? `بند العمل المشترك #${selectedTask.id}` : ''}
        subtitle={selectedTask?.section}
        statusLabel={selectedTask?.status}
        statusTone={
          selectedTask?.status === 'تم'
            ? 'ok'
            : selectedTask?.status === 'جاري التنفيذ'
              ? 'warn'
              : 'bad'
        }
        fields={
          selectedTask
            ? [
                { label: 'القسم التشغيلي', value: selectedTask.section },
                { label: 'المسؤول المباشر', value: selectedTask.owner },
                { label: 'وصف البند والمهمة', value: selectedTask.title, fullWidth: true },
                { label: 'الحالة الحالية', value: selectedTask.status },
              ]
            : []
        }
        footerExtra={
          selectedTask && canEdit ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditingTask({ ...selectedTask });
                  setSelectedTask(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                <span>تعديل كامل</span>
              </button>
              {(['تم', 'جاري التنفيذ', 'لم يتم'] as JointTaskStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleStatusChange(selectedTask.id, st)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    selectedTask.status === st
                      ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                      : 'bg-[var(--app-surface)] text-[var(--app-text)] border-[var(--app-border)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          ) : undefined
        }
      />

      {editingTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveTaskEdit}
            className="card-2027 w-full max-w-lg p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-base font-bold">تعديل البند المشترك #{editingTask.id}</h3>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="p-1.5 rounded-lg text-[var(--app-muted)] hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">وصف البند والمهمة</label>
              <textarea
                rows={3}
                required
                value={editingTask.title}
                onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">القسم</label>
                <input
                  type="text"
                  value={editingTask.section}
                  onChange={(e) => setEditingTask({ ...editingTask, section: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">المسؤول</label>
                <input
                  type="text"
                  value={editingTask.owner}
                  onChange={(e) => setEditingTask({ ...editingTask, owner: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">الحالة</label>
                <select
                  value={editingTask.status}
                  onChange={(e) =>
                    setEditingTask({ ...editingTask, status: e.target.value as JointTaskStatus })
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  <option value="تم">تم</option>
                  <option value="جاري التنفيذ">جاري التنفيذ</option>
                  <option value="لم يتم">لم يتم</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface-2)] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg text-xs font-semibold bg-[var(--app-accent)] text-white cursor-pointer"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
