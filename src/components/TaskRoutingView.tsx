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
  Plus,
  UserCheck,
} from 'lucide-react';
import { MASTER_REGISTRY } from '../data/masterRegistry';
import { JOINT_TASKS_DATA } from '../data/jointTasks';
import { getAppUsers, normalizeDepartmentName, stripJobTitleSuffix } from '../lib/authPermissions';
import {
  deleteTaskAssignment,
  getTaskAssignmentsLocal,
  loadTaskAssignments,
  saveTaskAssignmentsBatch,
  updateTaskAssignmentStatus,
} from '../lib/dataService';
import { UNIFIED_TASK_STATUSES, normalizeUnifiedTaskStatus } from '../data/qbitOperationalSeeds';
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
  const isExecutiveOrAdmin =
    currentUser.id === 'acc-admin' ||
    currentUser.rolePreset === 'admin' ||
    currentUser.rolePreset === 'owner_exec' ||
    currentUser.rolePreset === 'gm';

  const [assignments, setAssignments] = useState<TaskAssignmentRecord[]>(() =>
    getTaskAssignmentsLocal()
  );
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [assigneeId, setAssigneeId] = useState<string>('acc-user6');
  const [priority, setPriority] = useState<TaskAssignmentRecord['priority']>('عالية');
  const [notificationNote, setNotificationNote] = useState<string>('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('الكل');
  const [onlyUnassigned, setOnlyUnassigned] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<'inbox' | 'assign'>('inbox');
  const [partnerFilterId, setPartnerFilterId] = useState<string>(
    isExecutiveOrAdmin ? 'all' : currentUser.id
  );
  const [statusFilter, setStatusFilter] = useState<'all' | TaskAssignmentRecord['status']>('all');
  const [inboxSearch, setInboxSearch] = useState('');
  const [sentBanner, setSentBanner] = useState<string | null>(null);

  // Quick custom shared task form
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('متابعة تنفيذية مشتركة');
  const [customAssigneeId, setCustomAssigneeId] = useState('acc-user6');
  const [customPriority, setCustomPriority] = useState<TaskAssignmentRecord['priority']>('عالية');
  const [customNote, setCustomNote] = useState('');

  const users = useMemo(() => getAppUsers().filter((u) => u.active), []);

  useEffect(() => {
    loadTaskAssignments().then((rows) => {
      setAssignments(rows);
      onAssignmentsChanged?.(rows);
    });
  }, []);

  useEffect(() => {
    setPartnerFilterId(isExecutiveOrAdmin ? 'all' : currentUser.id);
  }, [currentUser.id, isExecutiveOrAdmin]);

  const assignedRegistryIds = useMemo(() => {
    const set = new Set<number>();
    assignments.forEach((a) => {
      if (a.sourceRegistryId && !a.id.startsWith('joint-')) {
        set.add(a.sourceRegistryId);
      }
    });
    return set;
  }, [assignments]);

  const receivedJointCount = JOINT_TASKS_DATA.length;
  const totalMasterCount = MASTER_REGISTRY.length;
  const explicitAssignedCount = assignedRegistryIds.size;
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
        assigneeName: stripJobTitleSuffix(targetUser.displayLabel),
        assignedBy: stripJobTitleSuffix(currentUser.displayLabel),
        priority,
        status: 'لم يبدأ',
        notificationNote:
          notificationNote.trim() || `مهمة مشتركة مسندة من ${stripJobTitleSuffix(currentUser.displayLabel)} للمتابعة.`,
        createdAt: now,
        updatedAt: now,
      }));

    const next = await saveTaskAssignmentsBatch(newRecords);
    setAssignments(next);
    onAssignmentsChanged?.(next);
    setSelectedIds([]);
    setNotificationNote('');
    setSentBanner(
      `تم إسناد ${newRecords.length} مهمة إلى «${stripJobTitleSuffix(targetUser.displayLabel)}» وظهرت فوراً في إشعاراته.`
    );
    setTimeout(() => setSentBanner(null), 4000);
  };

  const handleCreateCustomTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdd || !customTitle.trim()) return;
    const targetUser = users.find((u) => u.id === customAssigneeId) || users[0];
    if (!targetUser) return;

    const now = new Date().toISOString();
    const newTask: TaskAssignmentRecord = {
      id: `custom-${targetUser.id}-${Date.now()}`,
      taskTitle: customTitle.trim(),
      category: customCategory.trim() || 'متابعة تنفيذية',
      assigneeUserId: targetUser.id,
      assigneeName: stripJobTitleSuffix(targetUser.displayLabel),
      assignedBy: stripJobTitleSuffix(currentUser.displayLabel),
      priority: customPriority,
      status: 'لم يبدأ',
      notificationNote:
        customNote.trim() || `مهمة مشتركة موجهة من ${stripJobTitleSuffix(currentUser.displayLabel)} إلى ${stripJobTitleSuffix(targetUser.displayLabel)}.`,
      createdAt: now,
      updatedAt: now,
    };

    const next = await saveTaskAssignmentsBatch([newTask]);
    setAssignments(next);
    onAssignmentsChanged?.(next);
    setCustomTitle('');
    setCustomNote('');
    setShowCustomForm(false);
    setPartnerFilterId(targetUser.id);
    setSentBanner(`تمت إضافة المهمة المشتركة وإرسال إشعار لحساب «${stripJobTitleSuffix(targetUser.displayLabel)}».`);
    setTimeout(() => setSentBanner(null), 4000);
  };

  const handleStatusChange = async (id: string, status: TaskAssignmentRecord['status']) => {
    if (!canEdit && currentUser.rolePreset !== 'admin') {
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
    const map = new Map<
      string,
      { id: string; name: string; total: number; pending: number; done: number }
    >();
    assignments.forEach((a) => {
      const curr = map.get(a.assigneeUserId) || {
        id: a.assigneeUserId,
        name: stripJobTitleSuffix(a.assigneeName),
        total: 0,
        pending: 0,
        done: 0,
      };
      curr.total += 1;
      if (a.status === 'مكتمل') curr.done += 1;
      else curr.pending += 1;
      map.set(a.assigneeUserId, curr);
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [assignments]);

  const visibleInboxTasks = useMemo(() => {
    const term = inboxSearch.trim().toLowerCase();
    return assignments.filter((a) => {
      if (!isExecutiveOrAdmin && a.assigneeUserId !== currentUser.id) {
        return false;
      }
      if (isExecutiveOrAdmin && partnerFilterId !== 'all' && a.assigneeUserId !== partnerFilterId) {
        return false;
      }
      if (statusFilter !== 'all' && normalizeUnifiedTaskStatus(a.status) !== statusFilter) return false;
      if (!term) return true;
      return (
        a.taskTitle.toLowerCase().includes(term) ||
        a.category.toLowerCase().includes(term) ||
        a.assigneeName.toLowerCase().includes(term) ||
        (a.notificationNote || '').toLowerCase().includes(term)
      );
    });
  }, [assignments, isExecutiveOrAdmin, currentUser.id, partnerFilterId, statusFilter, inboxSearch]);

  const scopedForStats = useMemo(
    () =>
      isExecutiveOrAdmin
        ? partnerFilterId === 'all'
          ? assignments
          : assignments.filter((a) => a.assigneeUserId === partnerFilterId)
        : assignments.filter((a) => a.assigneeUserId === currentUser.id),
    [assignments, isExecutiveOrAdmin, partnerFilterId, currentUser.id]
  );

  const pendingCount = scopedForStats.filter(
    (a) => normalizeUnifiedTaskStatus(a.status) !== 'مكتمل' && normalizeUnifiedTaskStatus(a.status) !== 'ملغي'
  ).length;
  const newAlertsCount = scopedForStats.filter(
    (a) => normalizeUnifiedTaskStatus(a.status) === 'لم يبدأ'
  ).length;
  const doneCount = scopedForStats.filter(
    (a) => normalizeUnifiedTaskStatus(a.status) === 'مكتمل'
  ).length;

  return (
    <div className="space-y-5">
      {/* Live Counters Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">
            {isExecutiveOrAdmin ? 'إجمالي المهام المشتركة والمسندة' : 'مهامي المشتركة والمسندة'}
          </p>
          <p className="text-2xl font-extrabold tabular-nums mt-1">{scopedForStats.length}</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">موزعة مباشرة في إشعارات الحسابات</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">بانتظار الاستلام / التنبيه</p>
          <p className="text-2xl font-extrabold tabular-nums text-red-600 dark:text-red-400 mt-1">
            {newAlertsCount}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">تظهر تلقائياً في جرس التنبيهات</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">قيد التنفيذ والمتابعة</p>
          <p className="text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            {pendingCount}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">منجز منها: {doneCount} مهمة</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">المتبقي من السجل العام ({totalMasterCount})</p>
          <p className="text-2xl font-extrabold tabular-nums text-[var(--app-accent)] mt-1">
            {remainingUnassignedCount}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">جاهز للتوجيه عند الحاجة</p>
        </div>
      </div>

      {/* Sub-navigation + Quick Add */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-1 gap-1">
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
            <span>
              {isExecutiveOrAdmin
                ? `المهام المشتركة والإشعارات (${assignments.length})`
                : `مهامي المشتركة وإشعاراتي (${scopedForStats.length})`}
            </span>
          </button>

          {canAdd && (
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
              <span>توزيع من السجل العام ({filteredRegistry.length})</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canAdd && (
            <button
              type="button"
              onClick={() => setShowCustomForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة مهمة مشتركة جديدة</span>
            </button>
          )}
        </div>
      </div>

      {sentBanner && (
        <div className="px-3.5 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          {sentBanner}
        </div>
      )}

      {/* Quick Custom Shared Task Form */}
      {showCustomForm && canAdd && (
        <form onSubmit={handleCreateCustomTask} className="card-2027 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold">توجيه مهمة مشتركة جديدة وإرسال إشعار فوري</h4>
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
            >
              إلغاء
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                عنوان المهمة المشتركة
              </label>
              <input
                type="text"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="مثال: مراجعة ميزانية حملة 4B / تجهيز ملف السيرفرات..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                توجيه إلى الحساب
              </label>
              <select
                value={customAssigneeId}
                onChange={(e) => setCustomAssigneeId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {stripJobTitleSuffix(u.displayLabel)} — {normalizeDepartmentName(u.department) || 'الإدارة العامة'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                الأولوية
              </label>
              <select
                value={customPriority}
                onChange={(e) => setCustomPriority(e.target.value as TaskAssignmentRecord['priority'])}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
              >
                <option value="حرجة">حرجة</option>
                <option value="عالية">عالية</option>
                <option value="متوسطة">متوسطة</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                القسم / التصنيف
              </label>
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                تفاصيل / ملاحظة الإشعار
              </label>
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="مطلوب المراجعة والرد في أقرب وقت..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>حفظ وإرسال إشعار فوري</span>
            </button>
          </div>
        </form>
      )}

      {activeSubTab === 'inbox' ? (
        <div className="space-y-4">
          {/* Partner Selector Cards for Admin / Executive */}
          {isExecutiveOrAdmin && workloadByUser.length > 0 && (
            <div className="card-2027 p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[var(--app-accent)]" />
                <h4 className="text-xs font-bold text-[var(--app-text)]">
                  مهامي المشتركة حسب الشخص (اختر أي موظف لعرض مهامه المشتركة معك)
                </h4>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPartnerFilterId('all')}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    partnerFilterId === 'all'
                      ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                      : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-text)]'
                  }`}
                >
                  جميع الأشخاص ({assignments.length})
                </button>
                {workloadByUser.map((info) => {
                  const selected = partnerFilterId === info.id;
                  return (
                    <button
                      key={info.id}
                      type="button"
                      onClick={() => setPartnerFilterId(info.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        selected
                          ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-text)] hover:opacity-85'
                      }`}
                    >
                      <span>{info.name.split('—')[0].trim()}</span>
                      <span className="mr-1.5 font-mono text-[11px] opacity-80">
                        ({info.pending} مفتوحة / {info.total})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Filter Strip for Inbox */}
          <div className="card-2027 p-3.5 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inboxSearch}
                onChange={(e) => setInboxSearch(e.target.value)}
                placeholder="ابحث داخل المهام المشتركة..."
                className="w-full pr-9 pl-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
              />
            </div>

            <div className="inline-flex flex-wrap rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] p-0.5 gap-0.5">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'لم يبدأ', label: 'لم يبدأ' },
                  { id: 'جاري', label: 'جاري' },
                  { id: 'متوقف', label: 'متوقف' },
                  { id: 'مكتمل', label: 'مكتمل' },
                  { id: 'ملغي', label: 'ملغي' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                    statusFilter === opt.id
                      ? 'bg-[var(--app-surface)] text-[var(--app-text)] shadow-xs'
                      : 'text-[var(--app-muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card-2027 divide-y divide-[var(--app-border)]">
            {visibleInboxTasks.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--app-muted)]">
                لا توجد مهام مطابقة للفلاتر الحالية.
              </div>
            ) : (
              visibleInboxTasks.map((a) => {
                const currentStatus = normalizeUnifiedTaskStatus(a.status);
                return (
                <div
                  key={a.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--app-surface-2)]/50"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                      {a.sourceRegistryId && (
                        <span className="font-mono font-bold">#{a.sourceRegistryId}</span>
                      )}
                      <span className="font-bold text-[var(--app-accent)]">{stripJobTitleSuffix(a.assigneeName)}</span>
                      <span>·</span>
                      <span>{a.category}</span>
                      <span>·</span>
                      <span>أولوية: {a.priority}</span>
                      <span>·</span>
                      <span>من: {stripJobTitleSuffix(a.assignedBy)}</span>
                    </div>
                    <p className="text-sm font-bold leading-snug">{a.taskTitle}</p>
                    {a.notificationNote && (
                      <p className="text-xs text-[var(--app-muted)]">{a.notificationNote}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={currentStatus}
                      onChange={(e) =>
                        handleStatusChange(a.id, e.target.value as TaskAssignmentRecord['status'])
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold bg-[var(--app-surface)]"
                    >
                      {UNIFIED_TASK_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    {currentStatus === 'مكتمل' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-500" />
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAssignment(a.id)}
                        aria-label="حذف المهمة"
                        className="p-1.5 rounded-lg text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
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
                  className="w-full pr-9 pl-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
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
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs font-medium bg-[var(--app-surface)]"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {stripJobTitleSuffix(u.displayLabel)} — {normalizeDepartmentName(u.department) || 'الإدارة العامة'}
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
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs font-medium bg-[var(--app-surface)]"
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
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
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
          </div>
        </div>
      )}
    </div>
  );
};
