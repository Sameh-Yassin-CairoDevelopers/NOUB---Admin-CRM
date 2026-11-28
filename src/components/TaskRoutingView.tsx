import React, { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  Bell,
  Users,
  CheckSquare,
  Square,
} from 'lucide-react';
import { MASTER_REGISTRY } from '../data/masterRegistry';
import { JOINT_TASKS_DATA } from '../data/jointTasks';
import { getAppUsers } from '../lib/authPermissions';
import {
  deleteTaskAssignment,
  getTaskAssignmentsLocal,
  loadTaskAssignments,
  saveTaskAssignmentsBatch,
  updateTaskAssignmentStatus,
} from '../lib/dataService';
import type { AppUserAccount, TaskAssignmentRecord } from '../types/crm';

interface TaskRoutingViewProps {
  currentUser: AppUserAccount;
  canAdd: boolean;
  canEdit: boolean;
  onAssignmentsChanged?: (assignments: TaskAssignmentRecord[]) => void;
}

export const TaskRoutingView: React.FC<TaskRoutingViewProps> = ({
  currentUser,
  canAdd,
  canEdit,
  onAssignmentsChanged,
}) => {
  const [assignments, setAssignments] = useState<TaskAssignmentRecord[]>(() =>
    getTaskAssignmentsLocal()
  );
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [assigneeId, setAssigneeId] = useState<string>('user6');
  const [priority, setPriority] = useState<TaskAssignmentRecord['priority']>('عالية');
  const [notificationNote, setNotificationNote] = useState<string>('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('الكل');
  const [onlyUnassigned, setOnlyUnassigned] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<'assign' | 'inbox'>('assign');
  const [sentBanner, setSentBanner] = useState<string | null>(null);

  const users = useMemo(() => getAppUsers().filter((u) => u.active), []);

  useEffect(() => {
    loadTaskAssignments().then((rows) => {
      setAssignments(rows);
      onAssignmentsChanged?.(rows);
    });
  }, []);

  const assignedRegistryIds = useMemo(() => {
    const set = new Set<number>();
    assignments.forEach((a) => {
      if (a.sourceRegistryId) set.add(a.sourceRegistryId);
    });
    return set;
  }, [assignments]);

  // Baseline received joint tasks (105 items already routed between Eng. Sameh & Eng. Emad)
  const receivedJointCount = JOINT_TASKS_DATA.length;
  const totalMasterCount = MASTER_REGISTRY.length; // 450
  const explicitAssignedCount = assignedRegistryIds.size;
  // Remaining unassigned out of 450 (accounting for both received joint baseline & new explicit assignments)
  const remainingUnassignedCount = Math.max(
    0,
    totalMasterCount - receivedJointCount - explicitAssignedCount
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    MASTER_REGISTRY.forEach((r) => set.add(r.category));
    return ['الكل', ...Array.from(set)];
  }, []);

  const filteredRegistry = useMemo(() => {
    const term = search.trim().toLowerCase();
    return MASTER_REGISTRY.filter((item) => {
      const isAssigned = assignedRegistryIds.has(item.id);
      if (onlyUnassigned && isAssigned) return false;
      if (categoryFilter !== 'الكل' && item.category !== categoryFilter) return false;
      if (!term) return true;
      return (
        item.title.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        item.owners.toLowerCase().includes(term)
      );
    });
  }, [search, categoryFilter, onlyUnassigned, assignedRegistryIds]);

  const visibleRegistry = filteredRegistry.slice(0, 80);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBatchAssign = async () => {
    if (!canAdd || selectedIds.length === 0) return;
    const targetUser = users.find((u) => u.id === assigneeId) || users[0];
    if (!targetUser) return;

    const now = new Date().toISOString();
    const newRecords: TaskAssignmentRecord[] = selectedIds
      .map((regId) => MASTER_REGISTRY.find((r) => r.id === regId))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((item) => ({
        id: `assign-${item.id}-${targetUser.id}-${Date.now()}`,
        sourceRegistryId: item.id,
        taskTitle: item.title,
        category: item.category,
        assigneeUserId: targetUser.id,
        assigneeName: targetUser.displayLabel,
        assignedBy: currentUser.displayLabel,
        priority,
        status: 'مُرسل',
        notificationNote:
          notificationNote.trim() || `مهمة مسندة من ${currentUser.displayLabel} للتنفيذ والمتابعة.`,
        createdAt: now,
        updatedAt: now,
      }));

    const next = await saveTaskAssignmentsBatch(newRecords);
    setAssignments(next);
    onAssignmentsChanged?.(next);
    setSelectedIds([]);
    setNotificationNote('');
    setSentBanner(`تم إسناد ${newRecords.length} مهمة إلى «${targetUser.displayLabel}» وإرسال إشعار فوري لحسابه.`);
    setTimeout(() => setSentBanner(null), 4000);
  };

  const handleStatusChange = async (id: string, status: TaskAssignmentRecord['status']) => {
    if (!canEdit && currentUser.rolePreset !== 'admin') {
      // Assignee can acknowledge their own tasks
      const target = assignments.find((a) => a.id === id);
      if (!target || target.assigneeUserId !== currentUser.id) return;
    }
    const next = await updateTaskAssignmentStatus(id, status);
    setAssignments(next);
    onAssignmentsChanged?.(next);
  };

  const handleRemoveAssignment = async (id: string) => {
    if (!canEdit) return;
    const next = await deleteTaskAssignment(id);
    setAssignments(next);
    onAssignmentsChanged?.(next);
  };

  const workloadByUser = useMemo(() => {
    const map = new Map<string, { name: string; total: number; pending: number; done: number }>();
    assignments.forEach((a) => {
      const curr = map.get(a.assigneeUserId) || {
        name: a.assigneeName,
        total: 0,
        pending: 0,
        done: 0,
      };
      curr.total += 1;
      if (a.status === 'مكتمل') curr.done += 1;
      else curr.pending += 1;
      map.set(a.assigneeUserId, curr);
    });
    return Array.from(map.entries());
  }, [assignments]);

  return (
    <div className="space-y-5">
      {/* Live Counters Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">إجمالي بنود السجل الشامل</p>
          <p className="text-2xl font-extrabold tabular-nums mt-1">{totalMasterCount}</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">المرجع العام لجميع محاور مشاوير</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">البنود المستلمة بالعمل المشترك</p>
          <p className="text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {receivedJointCount}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">بنود م/ عماد و م/ سامح الموثقة</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">مهام مُسندة بإشعار مباشر</p>
          <p className="text-2xl font-extrabold tabular-nums text-blue-600 dark:text-blue-400 mt-1">
            {assignments.length}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">
            منها {assignments.filter((a) => a.status === 'مُرسل').length} بانتظار الاستلام
          </p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">المتبقي بدون إسناد (من الـ 450)</p>
          <p className="text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {remainingUnassignedCount}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">جاهز للتوزيع على الفريق</p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-1 gap-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('assign')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              activeSubTab === 'assign'
                ? 'bg-[var(--app-accent)] text-white'
                : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>إسناد مهام من المتبقي ({filteredRegistry.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('inbox')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              activeSubTab === 'inbox'
                ? 'bg-[var(--app-accent)] text-white'
                : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>سجل الإسنادات والإشعارات ({assignments.length})</span>
          </button>
        </div>

        {sentBanner && (
          <div className="px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
            {sentBanner}
          </div>
        )}
      </div>

      {activeSubTab === 'assign' ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
          {/* Left 2 cols: Registry Picker */}
          <div className="xl:col-span-2 card-2027 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث في بنود السجل الشامل..."
                  className="w-full pr-9 pl-3 py-2 rounded-lg border border-[var(--app-border)] text-xs"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'الكل' ? 'كل الأقسام' : c}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={onlyUnassigned}
                  onChange={(e) => setOnlyUnassigned(e.target.checked)}
                  className="rounded accent-[var(--app-accent)]"
                />
                <span>غير المسندة فقط</span>
              </label>
            </div>

            <div className="divide-y divide-[var(--app-border)] max-h-[540px] overflow-y-auto">
              {visibleRegistry.map((item) => {
                const checked = selectedIds.includes(item.id);
                const already = assignedRegistryIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleSelect(item.id)}
                    className={`w-full text-right px-3 py-2.5 flex items-start gap-3 hover:bg-[var(--app-surface-2)]/70 transition-colors cursor-pointer ${
                      checked ? 'bg-blue-500/8' : ''
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-[var(--app-accent)] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[var(--app-muted)] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                        <span className="font-mono font-bold tabular-nums">#{item.id}</span>
                        <span>·</span>
                        <span>{item.category}</span>
                        <span>·</span>
                        <span>{item.owners}</span>
                        {already && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            · تم إسناده
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold mt-0.5 leading-snug">{item.title}</p>
                    </div>
                  </button>
                );
              })}
              {visibleRegistry.length === 0 && (
                <p className="text-xs text-[var(--app-muted)] text-center py-8">
                  لا توجد بنود مطابقة للفلاتر الحالية.
                </p>
              )}
            </div>
            {filteredRegistry.length > 80 && (
              <p className="text-[11px] text-[var(--app-muted)]">
                يتم عرض أول 80 بند من أصل {filteredRegistry.length} — استخدم البحث أو القسم للتضييق.
              </p>
            )}
          </div>

          {/* Right Col: Assignment Composer */}
          <div className="card-2027 p-4 space-y-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--app-accent)]" />
              <h4 className="text-sm font-bold">توجيه المهام المختارة ({selectedIds.length})</h4>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  تعيين إلى المستخدم / المسؤول
                </label>
                <select
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs font-medium"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayLabel} ({u.username})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  درجة الأولوية
                </label>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as TaskAssignmentRecord['priority'])
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs font-medium"
                >
                  <option value="حرجة">حرجة — تنفيذ فوري</option>
                  <option value="عالية">عالية</option>
                  <option value="متوسطة">متوسطة</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  رسالة الإشعار المرفقة
                </label>
                <textarea
                  rows={3}
                  value={notificationNote}
                  onChange={(e) => setNotificationNote(e.target.value)}
                  placeholder="مثال: برجاء المراجعة وتنفيذ هذا البند قبل نهاية الأسبوع..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs"
                />
              </div>

              <button
                type="button"
                disabled={!canAdd || selectedIds.length === 0}
                onClick={handleBatchAssign}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--app-accent)] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إسناد ({selectedIds.length}) وإرسال إشعار فوري</span>
              </button>
            </div>

            {workloadByUser.length > 0 && (
              <div className="pt-3 border-t border-[var(--app-border)] space-y-2">
                <p className="text-[11px] font-bold text-[var(--app-muted)]">توزيع الأحمال الحالي</p>
                {workloadByUser.map(([uid, info]) => (
                  <div
                    key={uid}
                    className="flex items-center justify-between text-xs py-1 border-b border-[var(--app-border)] last:border-b-0"
                  >
                    <span className="truncate font-medium">{info.name}</span>
                    <span className="tabular-nums text-[11px] text-[var(--app-muted)] shrink-0">
                      {info.total} مهمة · {info.done} مكتمل
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="card-2027 divide-y divide-[var(--app-border)]">
          {assignments.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--app-muted)]">
              لم يتم إسناد مهام مخصصة بعد. اختر بنوداً من تبويب الإسناد لتوجيهها وإرسال إشعارات فورية.
            </div>
          ) : (
            assignments.map((a) => (
              <div
                key={a.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--app-surface-2)]/50"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                    <span className="font-bold text-[var(--app-accent)]">{a.assigneeName}</span>
                    <span>·</span>
                    <span>{a.category}</span>
                    <span>·</span>
                    <span>أولوية: {a.priority}</span>
                    <span>·</span>
                    <span>بتكليف من {a.assignedBy}</span>
                  </div>
                  <p className="text-sm font-bold leading-snug">{a.taskTitle}</p>
                  {a.notificationNote && (
                    <p className="text-xs text-[var(--app-muted)]">{a.notificationNote}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={a.status}
                    onChange={(e) =>
                      handleStatusChange(a.id, e.target.value as TaskAssignmentRecord['status'])
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold"
                  >
                    <option value="مُرسل">مُرسل (جديد)</option>
                    <option value="تم الاطلاع">تم الاطلاع</option>
                    <option value="قيد التنفيذ">قيد التنفيذ</option>
                    <option value="مكتمل">مكتمل</option>
                  </select>
                  {a.status === 'مكتمل' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-500" />
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleRemoveAssignment(a.id)}
                      aria-label="حذف الإسناد"
                      className="p-1.5 rounded-lg text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
