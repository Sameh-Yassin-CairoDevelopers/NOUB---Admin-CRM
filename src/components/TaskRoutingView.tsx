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
  Building2,
  HardDrive,
  Layers,
} from 'lucide-react';
import type { MasterRegistryItem } from '../data/masterRegistry';
import { JOINT_TASKS_DATA } from '../data/jointTasks';
import { getAppUsers, normalizeDepartmentName, stripJobTitleSuffix } from '../lib/authPermissions';
import {
  deleteTaskAssignment,
  getMasterRegistryLocal,
  getTaskAssignmentsLocal,
  loadMasterRegistryItems,
  loadTaskAssignments,
  markRegistryItemAsCompanyInfo,
  purgeRegistryItemPermanently,
  saveTaskAssignmentsBatch,
  updateTaskAssignmentStatus,
} from '../lib/dataService';
import { getSavedDriveStructure } from '../lib/googleDriveService';
import { UNIFIED_TASK_STATUSES, normalizeUnifiedTaskStatus } from '../data/qbitOperationalSeeds';
import type { AppUserAccount, TaskAssignmentRecord } from '../types/crm';

interface TaskRoutingViewProps {
  currentUser: AppUserAccount;
  canAdd: boolean;
  canEdit: boolean;
  onAssignmentsChanged?: (assignments: TaskAssignmentRecord[]) => void;
  pendingDriveRef?: string | null;
  onConsumePendingDriveRef?: () => void;
}

export const TaskRoutingView: React.FC<TaskRoutingViewProps> = ({
  currentUser,
  canAdd,
  canEdit,
  onAssignmentsChanged,
  pendingDriveRef,
  onConsumePendingDriveRef,
}) => {
  const isExecutiveOrAdmin =
    currentUser.id === 'acc-admin' ||
    currentUser.rolePreset === 'admin' ||
    currentUser.rolePreset === 'owner_exec' ||
    currentUser.rolePreset === 'gm';

  const [assignments, setAssignments] = useState<TaskAssignmentRecord[]>(() =>
    getTaskAssignmentsLocal()
  );
  const [registryItems, setRegistryItems] = useState<MasterRegistryItem[]>(() =>
    getMasterRegistryLocal()
  );
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [assigneeIds, setAssigneeIds] = useState<string[]>(['acc-sameh-tech']);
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
  const [customAssigneeIds, setCustomAssigneeIds] = useState<string[]>(['acc-sameh-tech']);
  const [customPriority, setCustomPriority] = useState<TaskAssignmentRecord['priority']>('عالية');
  const [customNote, setCustomNote] = useState('');

  const driveFolders = useMemo(() => getSavedDriveStructure()?.folders || [], []);

  const users = useMemo(
    () => getAppUsers().filter((u) => u.active && u.id !== 'acc-admin'),
    []
  );

  useEffect(() => {
    loadTaskAssignments().then((rows) => {
      setAssignments(rows);
      onAssignmentsChanged?.(rows);
    });
    loadMasterRegistryItems().then((rows) => {
      setRegistryItems(rows);
    });
  }, []);

  useEffect(() => {
    if (pendingDriveRef && canAdd) {
      setShowCustomForm(true);
      setCustomNote((prev) =>
        prev.includes(pendingDriveRef)
          ? prev
          : prev
            ? `${prev}\n${pendingDriveRef}`
            : pendingDriveRef
      );
      onConsumePendingDriveRef?.();
    }
  }, [pendingDriveRef, canAdd, onConsumePendingDriveRef]);

  useEffect(() => {
    setPartnerFilterId(isExecutiveOrAdmin ? 'all' : currentUser.id);
  }, [currentUser.id, isExecutiveOrAdmin]);

  useEffect(() => {
    if (users.length === 0) return;
    setAssigneeIds((prev) => {
      const valid = prev.filter((id) => users.some((u) => u.id === id));
      return valid.length > 0 ? valid : [users[0].id];
    });
    setCustomAssigneeIds((prev) => {
      const valid = prev.filter((id) => users.some((u) => u.id === id));
      return valid.length > 0 ? valid : [users[0].id];
    });
  }, [users]);

  const toggleUserSelection = (
    uid: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  };

  const assignedRegistryIds = useMemo(() => {
    const set = new Set<number>();
    assignments.forEach((a) => {
      if (a.sourceRegistryId && !a.id.startsWith('joint-')) {
        set.add(a.sourceRegistryId);
      }
    });
    return set;
  }, [assignments]);

  const jointIdSet = useMemo(() => new Set(JOINT_TASKS_DATA.map((j) => j.id)), []);
  const totalMasterCount = registryItems.length;
  const openRegistryItems = useMemo(
    () =>
      registryItems.filter(
        (item) =>
          !assignedRegistryIds.has(item.id) &&
          item.kind !== 'معلومة تخص الشركة فقط' &&
          !jointIdSet.has(item.id)
      ),
    [registryItems, assignedRegistryIds, jointIdSet]
  );
  const remainingUnassignedCount = openRegistryItems.length;

  const categories = useMemo(() => {
    const set = new Set<string>();
    registryItems.forEach((r) => set.add(r.category));
    return ['الكل', ...Array.from(set)];
  }, [registryItems]);

  const filteredRegistry = useMemo(() => {
    const term = search.trim().toLowerCase();
    return registryItems.filter((item) => {
      const isAssigned = assignedRegistryIds.has(item.id);
      const isCompanyInfo = item.kind === 'معلومة تخص الشركة فقط';
      if (onlyUnassigned && (isAssigned || isCompanyInfo)) return false;
      if (categoryFilter !== 'الكل' && item.category !== categoryFilter) return false;
      if (!term) return true;
      return (
        item.title.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        item.owners.toLowerCase().includes(term)
      );
    });
  }, [registryItems, search, categoryFilter, onlyUnassigned, assignedRegistryIds]);

  const visibleRegistry = filteredRegistry.slice(0, 80);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBatchAssign = async () => {
    if (!canAdd || selectedIds.length === 0) return;
    const targetUsers = users.filter((u) => assigneeIds.includes(u.id));
    if (targetUsers.length === 0) return;

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const assignedByClean = stripJobTitleSuffix(currentUser.displayLabel);
    const chosenItems = selectedIds
      .map((regId) => registryItems.find((r) => r.id === regId))
      .filter((r): r is MasterRegistryItem => Boolean(r));

    const newRecords: TaskAssignmentRecord[] = [];
    chosenItems.forEach((item, itemIdx) => {
      targetUsers.forEach((targetUser, userIdx) => {
        newRecords.push({
          id: `assign-${item.id}-${targetUser.id}-${nowMs}-${itemIdx}-${userIdx}`,
          sourceRegistryId: item.id,
          taskTitle: item.title,
          category: item.category,
          assigneeUserId: targetUser.id,
          assigneeName: stripJobTitleSuffix(targetUser.displayLabel),
          assignedBy: assignedByClean,
          priority,
          status: 'لم يبدأ',
          notificationNote:
            notificationNote.trim() || `مهمة مشتركة مسندة من ${assignedByClean} للمتابعة.`,
          createdAt: now,
          updatedAt: now,
        });
      });
    });

    const next = await saveTaskAssignmentsBatch(newRecords);
    setAssignments(next);
    onAssignmentsChanged?.(next);
    setSelectedIds([]);
    setNotificationNote('');
    const names = targetUsers.map((u) => stripJobTitleSuffix(u.displayLabel)).join('، ');
    setSentBanner(
      `تم إسناد ${chosenItems.length} بند إلى (${names}) وظهرت فوراً في إشعاراتهم.`
    );
    setTimeout(() => setSentBanner(null), 4000);
  };

  const handleMarkRegistryCompanyInfo = async (itemsToMark: MasterRegistryItem[]) => {
    if (!canEdit || itemsToMark.length === 0) return;
    const actor = stripJobTitleSuffix(currentUser.displayLabel);
    let updatedRegistry = registryItems;
    for (const item of itemsToMark) {
      updatedRegistry = await markRegistryItemAsCompanyInfo(item, actor);
    }
    setRegistryItems(updatedRegistry);
    const markedSet = new Set(itemsToMark.map((i) => i.id));
    setSelectedIds((prev) => prev.filter((id) => !markedSet.has(id)));
    setSentBanner(
      `تم تصنيف ${itemsToMark.length} بند كمعلومة تخص الشركة فقط وإزالتها من المهام المعلقة.`
    );
    setTimeout(() => setSentBanner(null), 4000);
  };

  const handlePurgeRegistryItems = async (idsToPurge: number[]) => {
    if (!canEdit || idsToPurge.length === 0) return;
    let updatedRegistry = registryItems;
    for (const id of idsToPurge) {
      updatedRegistry = await purgeRegistryItemPermanently(id);
    }
    setRegistryItems(updatedRegistry);
    const purgedSet = new Set(idsToPurge);
    setSelectedIds((prev) => prev.filter((id) => !purgedSet.has(id)));
    const nextAssignments = getTaskAssignmentsLocal();
    setAssignments(nextAssignments);
    onAssignmentsChanged?.(nextAssignments);
    setSentBanner(
      `تم إلغاء وحذف ${idsToPurge.length} بند نهائياً من قاعدة البيانات بدون أي أثر.`
    );
    setTimeout(() => setSentBanner(null), 4000);
  };

  const handleCreateCustomTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdd || !customTitle.trim()) return;
    const targetUsers = users.filter((u) => customAssigneeIds.includes(u.id));
    if (targetUsers.length === 0) return;

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const assignedByClean = stripJobTitleSuffix(currentUser.displayLabel);

    const newTasks: TaskAssignmentRecord[] = targetUsers.map((targetUser, idx) => {
      const targetName = stripJobTitleSuffix(targetUser.displayLabel);
      return {
        id: `custom-${targetUser.id}-${nowMs}-${idx}`,
        taskTitle: customTitle.trim(),
        category: customCategory.trim() || 'متابعة تنفيذية',
        assigneeUserId: targetUser.id,
        assigneeName: targetName,
        assignedBy: assignedByClean,
        priority: customPriority,
        status: 'لم يبدأ',
        notificationNote:
          customNote.trim() || `مهمة مشتركة موجهة من ${assignedByClean} إلى ${targetName}.`,
        createdAt: now,
        updatedAt: now,
      };
    });

    const next = await saveTaskAssignmentsBatch(newTasks);
    setAssignments(next);
    onAssignmentsChanged?.(next);
    setCustomTitle('');
    setCustomNote('');
    setShowCustomForm(false);
    if (targetUsers.length === 1) {
      setPartnerFilterId(targetUsers[0].id);
    }
    const names = targetUsers.map((u) => stripJobTitleSuffix(u.displayLabel)).join('، ');
    setSentBanner(`تمت إضافة المهمة المشتركة وإرسال إشعار فوري إلى (${names}).`);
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
    if (status === 'ملغي') {
      setSentBanner('تم إلغاء المهمة وحذفها نهائياً من قاعدة البيانات بدون أثر.');
      setTimeout(() => setSentBanner(null), 4000);
    }
  };

  const handleRemoveAssignment = async (id: string) => {
    if (!canEdit) return;
    const next = await deleteTaskAssignment(id);
    setAssignments(next);
    onAssignmentsChanged?.(next);
    setSentBanner('تم حذف المهمة نهائياً من المتصفح وقاعدة البيانات بدون أثر.');
    setTimeout(() => setSentBanner(null), 4000);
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
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                {isExecutiveOrAdmin ? 'إجمالي المهام المشتركة والمسندة' : 'مهامي المشتركة والمسندة'}
              </p>
              <Send className="w-4 h-4 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
              {scopedForStats.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">موزعة مباشرة في إشعارات الحسابات</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                بانتظار الاستلام / التنبيه
              </p>
              <Bell className="w-4 h-4 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
              {newAlertsCount}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">تظهر تلقائياً في جرس التنبيهات</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                قيد التنفيذ والمتابعة
              </p>
              <Clock className="w-4 h-4 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
              {pendingCount}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">منجز منها: {doneCount} مهمة</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        {isExecutiveOrAdmin ? (
          <div className="royal-kpi-card royal-kpi-green">
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                  المتبقي من السجل العام ({totalMasterCount})
                </p>
                <Layers className="w-4 h-4 royal-kpi-icon shrink-0" />
              </div>
              <p className="text-2xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
                {remainingUnassignedCount}
              </p>
              <p className="text-[11px] text-[var(--app-muted)] mt-1">جاهز للتوجيه عند الحاجة</p>
            </div>
            <div className="royal-kpi-bar" />
          </div>
        ) : (
          <div className="royal-kpi-card royal-kpi-green">
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                  المهام المنجزة
                </p>
                <CheckCircle2 className="w-4 h-4 royal-kpi-icon shrink-0" />
              </div>
              <p className="text-2xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
                {doneCount}
              </p>
              <p className="text-[11px] text-[var(--app-muted)] mt-1">من إجمالي مهامك المسندة</p>
            </div>
            <div className="royal-kpi-bar" />
          </div>
        )}
      </div>

      {/* Sub-navigation + Quick Add */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar">
          <button
            type="button"
            onClick={() => setActiveSubTab('inbox')}
            className={`ui-tab-btn ${activeSubTab === 'inbox' ? 'ui-tab-btn-active' : ''}`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              {isExecutiveOrAdmin
                ? `المهام المشتركة والإشعارات (${assignments.length})`
                : `مهامي المشتركة وإشعاراتي (${scopedForStats.length})`}
            </span>
          </button>

          {canAdd && isExecutiveOrAdmin && (
            <button
              type="button"
              onClick={() => setActiveSubTab('assign')}
              className={`ui-tab-btn ${activeSubTab === 'assign' ? 'ui-tab-btn-active' : ''}`}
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
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-[var(--app-muted)]">
                  توجيه إلى الموظفين (اختيار واحد أو أكثر — {customAssigneeIds.length})
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setCustomAssigneeIds((prev) =>
                      prev.length === users.length ? [] : users.map((u) => u.id)
                    )
                  }
                  className="text-[10px] font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                >
                  {customAssigneeIds.length === users.length ? 'إلغاء الكل' : 'تحديد الكل'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto p-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">
                {users.map((u) => {
                  const checked = customAssigneeIds.includes(u.id);
                  return (
                    <label
                      key={u.id}
                      className={`flex items-center gap-2 px-2 py-1 rounded text-xs cursor-pointer ${
                        checked
                          ? 'bg-[var(--app-accent)]/10 font-bold text-[var(--app-text)]'
                          : 'text-[var(--app-muted)] hover:bg-[var(--app-surface-2)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleUserSelection(u.id, setCustomAssigneeIds)}
                        className="rounded accent-[var(--app-accent)]"
                      />
                      <span className="truncate">
                        {stripJobTitleSuffix(u.displayLabel)} — {normalizeDepartmentName(u.department) || 'الإدارة العامة'}
                      </span>
                    </label>
                  );
                })}
              </div>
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
            <div>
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
            <div className="md:col-span-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-[11px] font-semibold text-[var(--app-muted)]">
                  تفاصيل / ملاحظة الإشعار (يمكن إرفاق رابط مجلد Google Drive)
                </label>
                {driveFolders.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      setCustomNote((prev) => (prev ? `${prev}\n${val}` : val));
                      e.target.value = '';
                    }}
                    className="px-2 py-1 rounded border border-[var(--app-border)] text-[11px] bg-[var(--app-surface)]"
                  >
                    <option value="">+ إدراج رابط مجلد Google Drive...</option>
                    {driveFolders.map((df) => (
                      <option key={df.folderId} value={`📁 مجلد ${df.name}: ${df.webViewLink}`}>
                        {df.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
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
              disabled={customAssigneeIds.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>حفظ وإرسال إشعار فوري ({customAssigneeIds.length})</span>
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

            <div className="ui-tab-bar">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'لم يبدأ', label: 'لم يبدأ' },
                  { id: 'جاري', label: 'جاري' },
                  { id: 'متوقف', label: 'متوقف' },
                  { id: 'مكتمل', label: 'مكتمل' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`ui-tab-btn ${statusFilter === opt.id ? 'ui-tab-btn-active' : ''}`}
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
                          {st === 'ملغي' ? 'ملغي (حذف نهائي)' : st}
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
      ) : visibleRegistry.length === 0 && onlyUnassigned && !search && categoryFilter === 'الكل' ? (
        <div className="card-2027 p-8 text-center space-y-2.5">
          <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <h4 className="text-sm font-bold text-[var(--app-text)]">
            تم توزيع أو تصنيف كافة البنود المعلقة في السجل العام
          </h4>
          <p className="text-xs text-[var(--app-muted)] max-w-md mx-auto leading-relaxed">
            لا توجد أي بنود غير مسندة حالياً؛ تم إخفاء لوحة التوزيع وأزرارها تلقائياً. يمكنك عرض البنود المسندة أو المعلومات المصنفة بتعطيل خيار «غير المسندة فقط».
          </p>
          <button
            type="button"
            onClick={() => setOnlyUnassigned(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
          >
            <span>عرض كافة بنود السجل</span>
          </button>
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

            <div className="divide-y divide-[var(--app-border)] max-h-[560px] overflow-y-auto">
              {visibleRegistry.map((item) => {
                const checked = selectedIds.includes(item.id);
                const already = assignedRegistryIds.has(item.id);
                const isCompanyInfo = item.kind === 'معلومة تخص الشركة فقط';
                return (
                  <div
                    key={item.id}
                    className={`px-3 py-2.5 flex flex-wrap items-start justify-between gap-2.5 hover:bg-[var(--app-surface-2)]/70 transition-colors ${
                      checked ? 'bg-blue-500/8' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSelect(item.id)}
                      className="flex-1 min-w-[220px] text-right flex items-start gap-3 cursor-pointer"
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
                          <span>{item.kind}</span>
                          {already && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              · تم إسناده
                            </span>
                          )}
                          {isCompanyInfo && (
                            <span className="text-sky-600 dark:text-sky-400 font-semibold">
                              · معلومة تخص الشركة فقط
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold mt-0.5 leading-snug">{item.title}</p>
                      </div>
                    </button>

                    {canEdit && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isCompanyInfo && (
                          <button
                            type="button"
                            onClick={() => handleMarkRegistryCompanyInfo([item])}
                            title="تصنيف كمعلومة تخص الشركة فقط وإزالته من المهام المعلقة"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-[10px] font-bold text-sky-700 dark:text-sky-300 cursor-pointer"
                          >
                            <Building2 className="w-3 h-3" />
                            <span>معلومة للشركة</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handlePurgeRegistryItems([item.id])}
                          title="إلغاء وحذف البند نهائياً من قاعدة البيانات بدون أثر"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-[10px] font-bold text-red-700 dark:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>حذف نهائي</span>
                        </button>
                      </div>
                    )}
                  </div>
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

          {/* Right Col: Multi-User Assignment Composer */}
          <div className="card-2027 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--app-accent)]" />
                <h4 className="text-sm font-bold">توجيه البنود المختارة ({selectedIds.length})</h4>
              </div>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-[11px] text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                >
                  إلغاء التحديد
                </button>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-[var(--app-muted)]">
                    تعيين إلى المستخدمين (اختيار متعدد — {assigneeIds.length})
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setAssigneeIds((prev) =>
                        prev.length === users.length ? [] : users.map((u) => u.id)
                      )
                    }
                    className="text-[10px] font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                  >
                    {assigneeIds.length === users.length ? 'إلغاء الكل' : 'تحديد الكل'}
                  </button>
                </div>
                <div className="max-h-44 overflow-y-auto p-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] space-y-1">
                  {users.map((u) => {
                    const checked = assigneeIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className={`flex items-center gap-2 px-2 py-1 rounded text-xs cursor-pointer ${
                          checked
                            ? 'bg-[var(--app-accent)]/10 font-bold text-[var(--app-text)]'
                            : 'text-[var(--app-muted)] hover:bg-[var(--app-surface-2)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleUserSelection(u.id, setAssigneeIds)}
                          className="rounded accent-[var(--app-accent)]"
                        />
                        <span className="truncate">
                          {stripJobTitleSuffix(u.displayLabel)} — {normalizeDepartmentName(u.department) || 'الإدارة العامة'}
                        </span>
                      </label>
                    );
                  })}
                </div>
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

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)]">
                    رسالة الإشعار المرفقة
                  </label>
                  {driveFolders.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setNotificationNote((prev) => (prev ? `${prev}\n${val}` : val));
                        e.target.value = '';
                      }}
                      className="px-2 py-1 rounded border border-[var(--app-border)] text-[11px] bg-[var(--app-surface)]"
                    >
                      <option value="">+ إرفاق مجلد Google Drive</option>
                      {driveFolders.map((df) => (
                        <option key={df.folderId} value={`📁 مجلد ${df.name}: ${df.webViewLink}`}>
                          {df.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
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
                disabled={!canAdd || selectedIds.length === 0 || assigneeIds.length === 0}
                onClick={handleBatchAssign}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--app-accent)] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  إسناد ({selectedIds.length}) لـ {assigneeIds.length} مستخدم وإرسال إشعار
                </span>
              </button>

              {canEdit && selectedIds.length > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleMarkRegistryCompanyInfo(
                        registryItems.filter((item) => selectedIds.includes(item.id))
                      )
                    }
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>معلومة للشركة ({selectedIds.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePurgeRegistryItems(selectedIds)}
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-red-700 dark:text-red-300 text-[11px] font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف نهائي ({selectedIds.length})</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
