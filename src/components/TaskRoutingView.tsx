import React, { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Search,
  CheckCircle2,
  Clock,
  Bell,
  Plus,
  UserCheck,
  UserPlus,
  Users,
  RotateCcw,
  ShieldCheck,
  XCircle,
  Archive,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  ListChecks,
  Calendar,
  GitBranch,
  Edit3,
  Save,
  X,
  MessageSquare,
  PauseCircle,
  Sliders,
  Trash2,
  CalendarClock,
  Sparkles,
  ArrowLeftRight,
  LayoutGrid,
  FolderOutput,
} from 'lucide-react';
import {
  createQuickEmployeeAccount,
  getAppUsers,
  isSuperAdminAccount,
  loadAppUsersFromSupabase,
  normalizeDepartmentName,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import {
  answerArchiveQuestionApi,
  bulkAssignTasksApi,
  convertTaskToDeliverablesApi,
  deleteTaskAssignmentApi,
  fetchArchiveQuestions,
  getTaskAssignmentsLocal,
  listAppsRef,
  loadTaskAssignments,
  moveGenericItemToFuture,
  saveTaskAssignmentsBatch,
  submitTaskExecutionUpdate,
  subscribeLocalDataChanged,
  updateTaskAssignmentStatus,
  updateTaskChecklistItems,
  updateTaskDetails,
  splitTaskAssignmentApi,
} from '../lib/dataService';
import { STAGES } from '../data/tables';
import { getSavedDriveStructure } from '../lib/googleDriveService';
import { UNIFIED_TASK_STATUSES, normalizeUnifiedTaskStatus } from '../data/qbitOperationalSeeds';
import {
  SEMANTIC_COLOR_LEGEND,
  getSemanticToneForTask,
} from '../lib/semanticColors';
import type {
  AppUserAccount,
  ArchiveActionType,
  ArchiveQuestionItem,
  FutureProjectGroup,
  RolePreset,
  TaskAssignmentRecord,
  TaskChecklistItem,
} from '../types/crm';
import { IconActionButton } from './IconActionButton';
import {
  UniversalTimelineInfographic,
  type TimelineInfographicNode,
} from './UniversalTimelineInfographic';

function getTaskHeaderTheme(task: TaskAssignmentRecord): string {
  const status = normalizeUnifiedTaskStatus(task.status);
  return getSemanticToneForTask({
    status,
    priority: task.priority,
    dueDate: task.dueDate,
  }).headerClass;
}

function getCairoTodayIsoClient(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function addDaysToIsoClient(baseIso: string, days: number): string {
  const clean = /^\d{4}-\d{2}-\d{2}$/.test(baseIso) ? baseIso : getCairoTodayIsoClient();
  const d = new Date(`${clean}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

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
  const isSuperAdmin = isSuperAdminAccount(currentUser);
  const canViewAllUsersTasks = isSuperAdmin || currentUser.roleCategory === 'admin';

  const [assignments, setAssignments] = useState<TaskAssignmentRecord[]>(() =>
    getTaskAssignmentsLocal()
  );
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [partnerFilterId, setPartnerFilterId] = useState<string>(
    canViewAllUsersTasks ? 'all' : currentUser.id
  );
  const [statusFilter, setStatusFilter] = useState<'all' | TaskAssignmentRecord['status']>('all');
  const [inboxSearch, setInboxSearch] = useState('');
  const [sentBanner, setSentBanner] = useState<string | null>(null);

  // New task creation composer
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('متابعة تنفيذية');
  const [customAssigneeIds, setCustomAssigneeIds] = useState<string[]>([currentUser.id]);
  const [assignToSuperAdminSelf, setAssignToSuperAdminSelf] = useState(false);
  const [customPriority, setCustomPriority] = useState<TaskAssignmentRecord['priority']>('عالية');
  const [customNote, setCustomNote] = useState('');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customDueDate, setCustomDueDate] = useState('');

  // Super Admin remaining genuinely unresolved executive questions (~10 items max)
  const [pendingQuestions, setPendingQuestions] = useState<ArchiveQuestionItem[]>([]);
  const [questionsPanelOpen, setQuestionsPanelOpen] = useState(true);
  const [questionDrafts, setQuestionDrafts] = useState<
    Record<string, { selectedOption: string; answerText: string; chosenAction: ArchiveActionType }>
  >({});
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);

  // Expanded checklist / unified popup task workspace state + per-item result notes
  const [updatingChecklistTaskId, setUpdatingChecklistTaskId] = useState<string | null>(null);
  const [itemNoteDrafts, setItemNoteDrafts] = useState<Record<string, string>>({});
  const [savedItemNoteKey, setSavedItemNoteKey] = useState<string | null>(null);

  type TaskWorkspaceTab = 'execution' | 'checklist' | 'edit' | 'assign';
  const [taskWorkspaceModal, setTaskWorkspaceModal] = useState<{
    taskId: string;
    tab: TaskWorkspaceTab;
  } | null>(null);

  // Full Task Details Editor (Subject, category, note, dates, postpone, priority, assignees, checklist)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
  const [editDeferredUntil, setEditDeferredUntil] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editPriority, setEditPriority] = useState<TaskAssignmentRecord['priority']>('عالية');
  const [editAssigneeIds, setEditAssigneeIds] = useState<string[]>([]);
  const [editChecklistItems, setEditChecklistItems] = useState<TaskChecklistItem[]>([]);
  const [newEditChecklistText, setNewEditChecklistText] = useState('');
  const [savingTaskEdit, setSavingTaskEdit] = useState(false);

  // Employee Execution Tools state (% slider, structured replies, blockers)
  const [progressDrafts, setProgressDrafts] = useState<Record<string, number>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [blockerTaskId, setBlockerTaskId] = useState<string | null>(null);
  const [blockerReason, setBlockerReason] = useState('');
  const [savingExecTaskId, setSavingExecTaskId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Fast Bulk Assignment & Per-Task Quick Assign state
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [bulkAssigneeIds, setBulkAssigneeIds] = useState<string[]>([]);
  const [bulkDueDate, setBulkDueDate] = useState('');
  const [bulkPriority, setBulkPriority] = useState<'' | TaskAssignmentRecord['priority']>('');
  const [bulkBusy, setBulkBusy] = useState(false);

  const [quickAssignTaskId, setQuickAssignTaskId] = useState<string | null>(null);
  const [quickAssignDraftIds, setQuickAssignDraftIds] = useState<string[]>([]);
  const [quickAssignBusy, setQuickAssignBusy] = useState(false);

  // Inline Quick New Employee Modal state (to add & immediately assign from tasks view)
  const [newEmpModalTarget, setNewEmpModalTarget] = useState<
    null | 'composer' | 'bulk' | 'editor' | { cardTaskId: string }
  >(null);
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpUsername, setNewEmpUsername] = useState('');
  const [newEmpDept, setNewEmpDept] = useState('إدارة العمليات');
  const [newEmpJobTitle, setNewEmpJobTitle] = useState('أخصائي تنفيذ');
  const [newEmpPreset, setNewEmpPreset] = useState<RolePreset>('ops');
  const [newEmpPassword, setNewEmpPassword] = useState('Noub@2026');
  const [newEmpBusy, setNewEmpBusy] = useState(false);
  const [newEmpError, setNewEmpError] = useState<string | null>(null);

  // Split Task Modal state
  const [splitSourceTask, setSplitSourceTask] = useState<TaskAssignmentRecord | null>(null);
  const [splitSelectedIds, setSplitSelectedIds] = useState<string[]>([]);
  const [splitMode, setSplitMode] = useState<'new_task' | 'existing_task'>('new_task');
  const [splitTargetTaskId, setSplitTargetTaskId] = useState('');
  const [splitNewTitle, setSplitNewTitle] = useState('');
  const [splitNewCategory, setSplitNewCategory] = useState('');
  const [splitNewPriority, setSplitNewPriority] = useState<TaskAssignmentRecord['priority']>('عالية');
  const [splitAssigneeIds, setSplitAssigneeIds] = useState<string[]>([]);
  const [splitStartDate, setSplitStartDate] = useState('');
  const [splitDueDate, setSplitDueDate] = useState('');
  const [splitKeepInSource, setSplitKeepInSource] = useState(false);
  const [splittingBusy, setSplittingBusy] = useState(false);

  // Convert Task -> Deliverable Modal state
  const [appsRefList, setAppsRefList] = useState<Array<{ id: string; name: string }>>([
    { id: 'app-4b-unified', name: 'تطبيق 4B الموحد' },
  ]);
  const [convertTaskModal, setConvertTaskModal] = useState<{
    task: TaskAssignmentRecord;
    appId: string;
    stage: string;
    checklistItemIds: string[];
    owner: string;
    progressPct: number;
    removeFromTask: boolean;
    busy: boolean;
    error: string | null;
  } | null>(null);

  // View Switcher (Cards vs Timeline) + Delete & Move-to-Future state
  const [taskViewMode, setTaskViewMode] = useState<'cards' | 'timeline'>('cards');
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<TaskAssignmentRecord | null>(null);
  const [deletingTaskBusy, setDeletingTaskBusy] = useState(false);
  const [moveFutureTaskTarget, setMoveFutureTaskTarget] = useState<TaskAssignmentRecord | null>(null);
  const [moveFutureGroup, setMoveFutureGroup] =
    useState<FutureProjectGroup>('future_ideas');
  const [moveFutureBusy, setMoveFutureBusy] = useState(false);

  const driveFolders = useMemo(() => getSavedDriveStructure()?.folders || [], []);

  const refreshAll = async () => {
    const [rows, loadedUsers, loadedQuestions] = await Promise.all([
      loadTaskAssignments(),
      loadAppUsersFromSupabase(),
      isSuperAdmin ? fetchArchiveQuestions().catch(() => [] as ArchiveQuestionItem[]) : Promise.resolve([]),
    ]);
    setAssignments(rows);
    onAssignmentsChanged?.(rows);
    if (loadedUsers.length > 0) {
      setUsers(loadedUsers.filter((u) => u.active));
    }
    if (canViewAllUsersTasks) {
      listAppsRef()
        .then((appsList) => {
          if (appsList.length > 0) setAppsRefList(appsList);
        })
        .catch(() => {});
    }
    if (isSuperAdmin) {
      const openQs = loadedQuestions.filter((q) => !q.answered);
      setPendingQuestions(openQs);
      setQuestionDrafts((prev) => {
        const next = { ...prev };
        for (const q of openQs) {
          if (!next[q.id]) {
            next[q.id] = {
              selectedOption: q.options?.[0] || '',
              answerText: '',
              chosenAction: 'approve_company_info',
            };
          }
        }
        return next;
      });
    }
  };

  const openConvertTaskToDeliverableModal = (t: TaskAssignmentRecord) => {
    const title = t.taskTitle || '';
    const inferredApp = appsRefList[0]?.id || 'app-4b-unified';
    const inferredStage = /تصميم|فيجما|ui|ux|واجه/i.test(title)
      ? 'التصميم'
      : /اختبار|فحص|qa|جودة/i.test(title)
        ? 'الاختبار والجودة'
        : /إطلاق|نشر|متجر|google play|app store/i.test(title)
          ? 'الإطلاق والتشغيل'
          : /تخطيط|متطلب|عقد|سياسة/i.test(title)
            ? 'التخطيط والمتطلبات'
            : 'التطوير';
    const checklist = Array.isArray(t.checklistItems) ? t.checklistItems : [];
    const defaultPct =
      t.status === 'مكتمل' ? 100 : typeof t.progressPct === 'number' ? t.progressPct : t.status === 'جاري' ? 25 : 0;
    setConvertTaskModal({
      task: t,
      appId: inferredApp,
      stage: inferredStage,
      checklistItemIds: checklist.map((c) => c.id),
      owner: t.assigneeName || '',
      progressPct: defaultPct,
      removeFromTask: true,
      busy: false,
      error: null,
    });
  };

  const handleConfirmConvertTaskToDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertTaskModal) return;
    setConvertTaskModal((prev) => (prev ? { ...prev, busy: true, error: null } : null));
    try {
      const checklist = Array.isArray(convertTaskModal.task.checklistItems)
        ? convertTaskModal.task.checklistItems
        : [];
      if (checklist.length > 0 && convertTaskModal.checklistItemIds.length === 0) {
        setConvertTaskModal((prev) =>
          prev ? { ...prev, busy: false, error: 'اختر بنداً واحداً على الأقل للنقل.' } : null
        );
        return;
      }
      const res = await convertTaskToDeliverablesApi({
        taskId: convertTaskModal.task.id,
        appId: convertTaskModal.appId,
        stage: convertTaskModal.stage,
        checklistItemIds: checklist.length > 0 ? convertTaskModal.checklistItemIds : undefined,
        owner: convertTaskModal.owner,
        progressPct: convertTaskModal.progressPct,
        removeFromTask: convertTaskModal.removeFromTask,
      });
      setConvertTaskModal(null);
      await refreshAll();
      setSentBanner(`تم نقل ${res.createdDeliverables.length} بند إلى مسار استلام التطبيقات بنجاح.`);
      setTimeout(() => setSentBanner(null), 5000);
    } catch (err: any) {
      setConvertTaskModal((prev) =>
        prev ? { ...prev, busy: false, error: err?.message || 'تعذر النقل لمسار الاستلام.' } : null
      );
    }
  };

  useEffect(() => {
    refreshAll();
    const unsub = subscribeLocalDataChanged(() => {
      setAssignments(getTaskAssignmentsLocal());
    });
    return () => unsub();
  }, [isSuperAdmin]);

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
    setPartnerFilterId(canViewAllUsersTasks ? 'all' : currentUser.id);
  }, [currentUser.id, canViewAllUsersTasks]);

  const toggleUserSelection = (uid: string) => {
    setCustomAssigneeIds((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );
  };

  const handleCreateCustomTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdd || !customTitle.trim()) return;

    const effectiveAssignees = assignToSuperAdminSelf
      ? [currentUser.id]
      : canViewAllUsersTasks
        ? customAssigneeIds
        : [currentUser.id];

    const targetUsers = users.filter((u) => effectiveAssignees.includes(u.id));
    if (targetUsers.length === 0) return;

    const now = new Date().toISOString();
    const assignedByClean = stripJobTitleSuffix(currentUser.displayLabel);
    const targetNames = targetUsers.map((u) => stripJobTitleSuffix(u.displayLabel)).join('، ');

    const newTask: TaskAssignmentRecord = {
      id: `tsk-${Date.now()}`,
      companyId: currentUser.companyId || 'default-company',
      assignedToSuperadmin: assignToSuperAdminSelf,
      assigneeUserIds: targetUsers.map((u) => u.id),
      assigneeUserId: targetUsers[0].id,
      assigneeName: targetNames,
      assignedBy: assignedByClean,
      taskTitle: customTitle.trim(),
      category: customCategory.trim() || 'متابعة تنفيذية',
      priority: customPriority,
      status: 'لم يبدأ',
      startDate: customStartDate || null,
      dueDate: customDueDate || null,
      notificationNote:
        customNote.trim() ||
        (assignToSuperAdminSelf
          ? 'مهمة شخصية مسندة إلى المشرف العام.'
          : `مهمة مسندة من ${assignedByClean}.`),
      createdAt: now,
      updatedAt: now,
    };

    const next = await saveTaskAssignmentsBatch([newTask]);
    setAssignments(next);
    onAssignmentsChanged?.(next);
    setCustomTitle('');
    setCustomNote('');
    setCustomStartDate('');
    setCustomDueDate('');
    setAssignToSuperAdminSelf(false);
    setShowCustomForm(false);
    setSentBanner(`تمت إضافة المهمة وتوجيهها بنجاح إلى (${targetNames}).`);
    setTimeout(() => setSentBanner(null), 4000);
  };

  const handleStatusChange = async (id: string, status: TaskAssignmentRecord['status']) => {
    if (!canEdit && !canViewAllUsersTasks) {
      const target = assignments.find((a) => a.id === id);
      const isMine =
        target &&
        (target.assigneeUserId === currentUser.id ||
          (Array.isArray(target.assigneeUserIds) && target.assigneeUserIds.includes(currentUser.id)));
      if (!isMine) return;
    }
    setErrorBanner(null);
    try {
      const next = await updateTaskAssignmentStatus(id, status);
      setAssignments(next);
      onAssignmentsChanged?.(next);
      if (status === 'ملغي') {
        setSentBanner('تم وسم المهمة كملغاة مع الاحتفاظ بسجلها لإمكانية إعادة التفعيل لاحقاً.');
        setTimeout(() => setSentBanner(null), 4000);
      }
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر تغيير حالة المهمة.');
      setTimeout(() => setErrorBanner(null), 5000);
    }
  };

  const handleToggleChecklistItem = async (task: TaskAssignmentRecord, itemId: string) => {
    const isMine =
      task.assigneeUserId === currentUser.id ||
      (Array.isArray(task.assigneeUserIds) && task.assigneeUserIds.includes(currentUser.id));
    if (!canEdit && !canViewAllUsersTasks && !isMine) return;

    const actorClean = stripJobTitleSuffix(currentUser.displayLabel);
    const nowIso = new Date().toISOString();
    const currentItems: TaskChecklistItem[] = Array.isArray(task.checklistItems)
      ? task.checklistItems
      : [];
    const nextItems = currentItems.map((it) => {
      if (it.id !== itemId) return it;
      const nextDone = !it.done;
      return {
        ...it,
        done: nextDone,
        completedBy: nextDone ? actorClean : undefined,
        completedAt: nextDone ? nowIso : null,
      };
    });
    // Optimistic update
    setAssignments((prev) =>
      prev.map((row) => (row.id === task.id ? { ...row, checklistItems: nextItems } : row))
    );
    setUpdatingChecklistTaskId(task.id);
    try {
      const updated = await updateTaskChecklistItems(task.id, nextItems);
      setAssignments(updated);
      onAssignmentsChanged?.(updated);
    } catch {
      const reloaded = await loadTaskAssignments();
      setAssignments(reloaded);
    } finally {
      setUpdatingChecklistTaskId(null);
    }
  };

  const handleSaveChecklistItemNote = async (task: TaskAssignmentRecord, itemId: string) => {
    const isMine =
      task.assigneeUserId === currentUser.id ||
      (Array.isArray(task.assigneeUserIds) && task.assigneeUserIds.includes(currentUser.id));
    if (!canEdit && !canViewAllUsersTasks && !isMine) return;

    const draftKey = `${task.id}::${itemId}`;
    const currentItems: TaskChecklistItem[] = Array.isArray(task.checklistItems)
      ? task.checklistItems
      : [];
    const existingItem = currentItems.find((x) => x.id === itemId);
    const noteText =
      itemNoteDrafts[draftKey] !== undefined
        ? itemNoteDrafts[draftKey].trim()
        : String(existingItem?.resultNote || '');

    const nextItems = currentItems.map((it) =>
      it.id === itemId ? { ...it, resultNote: noteText } : it
    );
    setUpdatingChecklistTaskId(task.id);
    try {
      const updated = await updateTaskChecklistItems(task.id, nextItems);
      setAssignments(updated);
      onAssignmentsChanged?.(updated);
      setSavedItemNoteKey(draftKey);
      setTimeout(() => setSavedItemNoteKey((k) => (k === draftKey ? null : k)), 2000);
    } catch {
      const reloaded = await loadTaskAssignments();
      setAssignments(reloaded);
    } finally {
      setUpdatingChecklistTaskId(null);
    }
  };

  const hydrateTaskModalDrafts = (task: TaskAssignmentRecord) => {
    setEditingTaskId(task.id);
    setEditTitle(task.taskTitle || '');
    setEditCategory(task.category || '');
    setEditNote(task.notificationNote || '');
    setEditStartDate(task.startDate || '');
    setEditDeferredUntil(task.deferredUntil || '');
    setEditDueDate(task.dueDate || '');
    setEditPriority(task.priority);
    const ids =
      Array.isArray(task.assigneeUserIds) && task.assigneeUserIds.length > 0
        ? task.assigneeUserIds
        : [task.assigneeUserId];
    setEditAssigneeIds(ids);
    setEditChecklistItems(
      Array.isArray(task.checklistItems)
        ? task.checklistItems.map((it) => ({ ...it }))
        : []
    );
    setNewEditChecklistText('');
    setQuickAssignTaskId(task.id);
    setQuickAssignDraftIds(ids);
  };

  const openTaskWorkspaceModal = (
    task: TaskAssignmentRecord,
    tab: TaskWorkspaceTab = 'execution'
  ) => {
    hydrateTaskModalDrafts(task);
    setBlockerTaskId(null);
    setBlockerReason('');
    setTaskWorkspaceModal({ taskId: task.id, tab });
  };

  const closeTaskWorkspaceModal = () => {
    if (savingTaskEdit || quickAssignBusy) return;
    setTaskWorkspaceModal(null);
    setEditingTaskId(null);
    setQuickAssignTaskId(null);
    setBlockerTaskId(null);
  };

  useEffect(() => {
    if (!taskWorkspaceModal && !showCustomForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (
        splitSourceTask ||
        newEmpModalTarget !== null ||
        convertTaskModal ||
        deleteTaskTarget ||
        moveFutureTaskTarget
      ) {
        return;
      }
      if (showCustomForm) {
        setShowCustomForm(false);
        return;
      }
      if (taskWorkspaceModal && !savingTaskEdit && !quickAssignBusy) {
        setTaskWorkspaceModal(null);
        setEditingTaskId(null);
        setQuickAssignTaskId(null);
        setBlockerTaskId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    taskWorkspaceModal,
    showCustomForm,
    savingTaskEdit,
    quickAssignBusy,
    splitSourceTask,
    newEmpModalTarget,
    convertTaskModal,
    deleteTaskTarget,
    moveFutureTaskTarget,
  ]);

  const openInlineTaskEditor = (task: TaskAssignmentRecord) => {
    openTaskWorkspaceModal(task, 'edit');
  };

  const handleSaveInlineTaskEdit = async (taskId: string) => {
    if (!canEdit && !canViewAllUsersTasks) return;
    if (editAssigneeIds.length === 0 || !editTitle.trim()) return;
    setSavingTaskEdit(true);
    setErrorBanner(null);
    try {
      const targetNames = users
        .filter((u) => editAssigneeIds.includes(u.id))
        .map((u) => stripJobTitleSuffix(u.displayLabel))
        .join('، ');
      const updated = await updateTaskDetails(taskId, {
        taskTitle: editTitle.trim(),
        category: editCategory.trim() || 'متابعة تنفيذية',
        notificationNote: editNote.trim(),
        startDate: editStartDate || null,
        deferredUntil: editDeferredUntil || null,
        dueDate: editDueDate || null,
        priority: editPriority,
        assigneeUserIds: editAssigneeIds,
        assigneeName: targetNames || undefined,
        checklistItems: editChecklistItems.filter((c) => c.text.trim().length > 0),
      });
      setAssignments(updated);
      onAssignmentsChanged?.(updated);
      setEditingTaskId(null);
      setQuickAssignTaskId(null);
      setTaskWorkspaceModal(null);
      setSentBanner('تم حفظ جميع تعديلات المهمة (العنوان، المحتوى، الجدولة، التعيينات، والبنود) بنجاح.');
      setTimeout(() => setSentBanner(null), 4000);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر حفظ تعديلات المهمة.');
      setTimeout(() => setErrorBanner(null), 5000);
    } finally {
      setSavingTaskEdit(false);
    }
  };

  const toggleTaskSelection = (taskId: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleBulkAssignSubmit = async () => {
    if (!canViewAllUsersTasks || selectedTaskIds.length === 0) return;
    if (bulkAssigneeIds.length === 0 && !bulkDueDate && !bulkPriority) {
      setErrorBanner('يرجى اختيار موظف واحد على الأقل أو تحديد أولوية / موعد تسليم للتطبيق الجماعي.');
      setTimeout(() => setErrorBanner(null), 4000);
      return;
    }
    setBulkBusy(true);
    setErrorBanner(null);
    try {
      const targetNames = users
        .filter((u) => bulkAssigneeIds.includes(u.id))
        .map((u) => stripJobTitleSuffix(u.displayLabel))
        .join('، ');
      const res = await bulkAssignTasksApi({
        taskIds: selectedTaskIds,
        ...(bulkAssigneeIds.length > 0 ? { assigneeUserIds: bulkAssigneeIds, assigneeName: targetNames } : {}),
        ...(bulkPriority ? { priority: bulkPriority } : {}),
        ...(bulkDueDate ? { dueDate: bulkDueDate } : {}),
      });
      setAssignments(res.tasks);
      onAssignmentsChanged?.(res.tasks);
      setSelectedTaskIds([]);
      setSentBanner(`تم تحديث وتوزيع (${res.updatedCount}) مهمة بنجاح${targetNames ? ` إلى: ${targetNames}` : ''}.`);
      setTimeout(() => setSentBanner(null), 4500);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر تنفيذ التوزيع الجماعي للمهام.');
      setTimeout(() => setErrorBanner(null), 5000);
    } finally {
      setBulkBusy(false);
    }
  };

  const openQuickAssignPanel = (task: TaskAssignmentRecord) => {
    openTaskWorkspaceModal(task, 'assign');
  };

  const handleSaveQuickAssign = async (taskId: string) => {
    if (!canViewAllUsersTasks || quickAssignDraftIds.length === 0) return;
    setQuickAssignBusy(true);
    setErrorBanner(null);
    try {
      const targetNames = users
        .filter((u) => quickAssignDraftIds.includes(u.id))
        .map((u) => stripJobTitleSuffix(u.displayLabel))
        .join('، ');
      const updated = await updateTaskDetails(taskId, {
        assigneeUserIds: quickAssignDraftIds,
        assigneeName: targetNames || undefined,
      });
      setAssignments(updated);
      onAssignmentsChanged?.(updated);
      setQuickAssignTaskId(null);
      setEditingTaskId(null);
      setTaskWorkspaceModal(null);
      setSentBanner(`تم إعادة تعيين المهمة بسرعة إلى (${targetNames}).`);
      setTimeout(() => setSentBanner(null), 3500);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر حفظ التعيين السريع.');
      setTimeout(() => setErrorBanner(null), 5000);
    } finally {
      setQuickAssignBusy(false);
    }
  };

  const openNewEmployeeModal = (target: 'composer' | 'bulk' | 'editor' | { cardTaskId: string }) => {
    setNewEmpModalTarget(target);
    setNewEmpName('');
    setNewEmpUsername(`emp_${Math.random().toString(36).slice(2, 6)}`);
    setNewEmpDept('إدارة العمليات');
    setNewEmpJobTitle('أخصائي تنفيذ');
    setNewEmpPreset('ops');
    setNewEmpPassword(`Noub@${Math.floor(1000 + Math.random() * 9000)}`);
    setNewEmpError(null);
  };

  const handleCreateNewEmployeeAndAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpName.trim()) {
      setNewEmpError('يرجى إدخال اسم الموظف الكامل.');
      return;
    }
    const cleanUser = newEmpUsername.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (!cleanUser || cleanUser.length < 3) {
      setNewEmpError('اسم المستخدم للدخول يجب أن يكون بالإنجليزية (3 أحرف على الأقل، مثال: emp_ahmed).');
      return;
    }
    if (!newEmpPassword || newEmpPassword.trim().length < 8) {
      setNewEmpError('كلمة المرور يجب أن لا تقل عن 8 أحرف.');
      return;
    }
    setNewEmpBusy(true);
    setNewEmpError(null);
    try {
      const created = await createQuickEmployeeAccount({
        username: cleanUser,
        displayLabel: newEmpName.trim(),
        password: newEmpPassword.trim(),
        department: newEmpDept.trim() || 'إدارة العمليات',
        jobTitle: newEmpJobTitle.trim() || 'موظف',
        rolePreset: newEmpPreset,
        roleCategory: 'employee',
      });
      setUsers(created.users.filter((u) => u.active));
      const newUid = created.user.id;
      const target = newEmpModalTarget;
      setNewEmpModalTarget(null);

      if (target === 'composer') {
        setAssignToSuperAdminSelf(false);
        setCustomAssigneeIds((prev) => (prev.includes(newUid) ? prev : [...prev, newUid]));
      } else if (target === 'bulk') {
        setBulkAssigneeIds((prev) => (prev.includes(newUid) ? prev : [...prev, newUid]));
      } else if (target === 'editor') {
        setEditAssigneeIds((prev) => (prev.includes(newUid) ? prev : [...prev, newUid]));
      } else if (target && typeof target === 'object' && target.cardTaskId) {
        const task = assignments.find((x) => x.id === target.cardTaskId);
        if (task) {
          const baseIds =
            quickAssignTaskId === task.id
              ? quickAssignDraftIds
              : Array.isArray(task.assigneeUserIds) && task.assigneeUserIds.length > 0
                ? task.assigneeUserIds
                : [task.assigneeUserId];
          const nextIds = baseIds.includes(newUid) ? baseIds : [...baseIds, newUid];
          const allActive = created.users.filter((u) => u.active);
          const nextNames = allActive
            .filter((u) => nextIds.includes(u.id))
            .map((u) => stripJobTitleSuffix(u.displayLabel))
            .join('، ');
          const updatedTasks = await updateTaskDetails(task.id, {
            assigneeUserIds: nextIds,
            assigneeName: nextNames || stripJobTitleSuffix(created.user.displayLabel),
          });
          setAssignments(updatedTasks);
          onAssignmentsChanged?.(updatedTasks);
          setQuickAssignDraftIds(nextIds);
        }
      }

      setSentBanner(
        `تم إدراج الموظف (${created.user.displayLabel}) باسم مستخدم (${created.user.username}) وكلمة مرور (${newEmpPassword.trim()}) وإضافته للتعيين بنجاح.`
      );
      setTimeout(() => setSentBanner(null), 8000);
    } catch (err: unknown) {
      setNewEmpError(err instanceof Error ? err.message : 'تعذر إنشاء حساب الموظف.');
    } finally {
      setNewEmpBusy(false);
    }
  };

  const handleSaveProgressUpdate = async (task: TaskAssignmentRecord, explicitPct?: number) => {
    const pct = explicitPct !== undefined ? explicitPct : (progressDrafts[task.id] ?? task.progressPct ?? 0);
    setSavingExecTaskId(task.id);
    setErrorBanner(null);
    try {
      const next = await submitTaskExecutionUpdate(task.id, {
        progressPct: pct,
        ...(pct === 100 ? { status: 'مكتمل' } : {}),
      });
      setAssignments(next);
      onAssignmentsChanged?.(next);
      setSentBanner(pct === 100 ? 'تم إنجاز المهمة بنسبة 100%.' : `تم تحديث نسبة الإنجاز إلى ${pct}%.`);
      setTimeout(() => setSentBanner(null), 3000);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر تحديث نسبة الإنجاز.');
      setTimeout(() => setErrorBanner(null), 5000);
    } finally {
      setSavingExecTaskId(null);
    }
  };

  const handlePostExecutionReply = async (task: TaskAssignmentRecord) => {
    const msg = (replyDrafts[task.id] || '').trim();
    if (!msg) return;
    setSavingExecTaskId(task.id);
    setErrorBanner(null);
    try {
      const next = await submitTaskExecutionUpdate(task.id, {
        assigneeResponseNote: msg,
        newExecutionUpdate: { message: msg },
      });
      setAssignments(next);
      onAssignmentsChanged?.(next);
      setReplyDrafts((prev) => ({ ...prev, [task.id]: '' }));
      setSentBanner('تم تسجيل ردك وتحديث التنفيذ في سجل المهمة بنجاح.');
      setTimeout(() => setSentBanner(null), 3500);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر إرسال تحديث التنفيذ.');
      setTimeout(() => setErrorBanner(null), 5000);
    } finally {
      setSavingExecTaskId(null);
    }
  };

  const handleSubmitBlocker = async (task: TaskAssignmentRecord) => {
    const reason = blockerReason.trim() || 'يوجد عائق يحتاج مراجعة الإدارة';
    setSavingExecTaskId(task.id);
    setErrorBanner(null);
    try {
      const next = await submitTaskExecutionUpdate(task.id, {
        status: 'متوقف',
        assigneeResponseNote: `عائق: ${reason}`,
        newExecutionUpdate: { message: `تم تسجيل عائق وإيقاف مؤقت: ${reason}` },
      });
      setAssignments(next);
      onAssignmentsChanged?.(next);
      setBlockerTaskId(null);
      setBlockerReason('');
      setSentBanner('تم توثيق العائق وتغيير حالة المهمة إلى متوقف.');
      setTimeout(() => setSentBanner(null), 4000);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر تسجيل العائق.');
      setTimeout(() => setErrorBanner(null), 5000);
    } finally {
      setSavingExecTaskId(null);
    }
  };

  const openSplitTaskModal = (task: TaskAssignmentRecord) => {
    const items = Array.isArray(task.checklistItems) ? task.checklistItems : [];
    setSplitSourceTask(task);
    setSplitSelectedIds(items.slice(0, Math.min(25, items.length)).map((x) => x.id));
    setSplitMode('new_task');
    const otherTasks = assignments.filter(
      (x) => x.id !== task.id && normalizeUnifiedTaskStatus(x.status) !== 'ملغي'
    );
    setSplitTargetTaskId(otherTasks[0]?.id || '');
    setSplitNewTitle(`مرحلة إضافية — ${task.taskTitle}`);
    setSplitNewCategory(task.category || 'متابعة تنفيذية');
    setSplitNewPriority(task.priority);
    setSplitAssigneeIds(
      Array.isArray(task.assigneeUserIds) && task.assigneeUserIds.length > 0
        ? task.assigneeUserIds
        : [task.assigneeUserId]
    );
    setSplitStartDate(task.startDate || '');
    setSplitDueDate(task.dueDate || '');
    setSplitKeepInSource(false);
  };

  const handleExecuteSplitTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!splitSourceTask || splitSelectedIds.length === 0) return;
    if (splitMode === 'new_task' && (!splitNewTitle.trim() || splitAssigneeIds.length === 0)) return;
    if (splitMode === 'existing_task' && !splitTargetTaskId) return;

    setSplittingBusy(true);
    try {
      const res = await splitTaskAssignmentApi(splitSourceTask.id, {
        itemIds: splitSelectedIds,
        mode: splitMode,
        targetTaskId: splitMode === 'existing_task' ? splitTargetTaskId : undefined,
        newTaskTitle: splitMode === 'new_task' ? splitNewTitle.trim() : undefined,
        newCategory: splitMode === 'new_task' ? splitNewCategory.trim() : undefined,
        newPriority: splitMode === 'new_task' ? splitNewPriority : undefined,
        assigneeUserIds: splitMode === 'new_task' ? splitAssigneeIds : undefined,
        startDate: splitMode === 'new_task' ? splitStartDate || null : undefined,
        dueDate: splitMode === 'new_task' ? splitDueDate || null : undefined,
        keepInSource: splitKeepInSource,
      });
      setAssignments(res.tasks);
      onAssignmentsChanged?.(res.tasks);
      setSplitSourceTask(null);
      setSentBanner(
        splitMode === 'new_task'
          ? `تم فصل ونقل ${res.movedCount} بند إلى مهمة جديدة مستقلة (${res.targetTask.taskTitle}).`
          : `تم نقل ${res.movedCount} بند وإلحاقها بالمهمة المستهدفة بنجاح.`
      );
      setTimeout(() => setSentBanner(null), 4500);
    } finally {
      setSplittingBusy(false);
    }
  };

  const handleResolveOpenQuestion = async (q: ArchiveQuestionItem) => {
    if (!isSuperAdmin) return;
    const draft = questionDrafts[q.id] || {
      selectedOption: q.options?.[0] || '',
      answerText: '',
      chosenAction: 'approve_company_info' as ArchiveActionType,
    };
    if (!draft.selectedOption && !draft.answerText.trim()) return;
    setSavingQuestionId(q.id);
    try {
      await answerArchiveQuestionApi(q.id, {
        selectedOptions: draft.selectedOption ? [draft.selectedOption] : [],
        answerText: draft.answerText.trim() || draft.selectedOption,
        chosenAction: draft.chosenAction,
        assigneeUserIds: [currentUser.id],
        taskTitle: q.questionText,
        companySection: 'governance',
      });
      await refreshAll();
      setSentBanner(`تم حسم السؤال (${q.questionText.slice(0, 48)}...) واعتماده بنجاح.`);
      setTimeout(() => setSentBanner(null), 4000);
    } finally {
      setSavingQuestionId(null);
    }
  };

  const workloadByUser = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; total: number; pending: number; done: number }
    >();
    assignments.forEach((a) => {
      const ids = Array.isArray(a.assigneeUserIds) && a.assigneeUserIds.length > 0
        ? a.assigneeUserIds
        : [a.assigneeUserId];
      ids.forEach((uid) => {
        const userObj = users.find((u) => u.id === uid);
        const curr = map.get(uid) || {
          id: uid,
          name: stripJobTitleSuffix(userObj?.displayLabel || a.assigneeName),
          total: 0,
          pending: 0,
          done: 0,
        };
        curr.total += 1;
        if (a.status === 'مكتمل') curr.done += 1;
        else if (a.status !== 'ملغي') curr.pending += 1;
        map.set(uid, curr);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [assignments, users]);

  const matchesAssignee = (a: TaskAssignmentRecord, uid: string) =>
    a.assigneeUserId === uid || (Array.isArray(a.assigneeUserIds) && a.assigneeUserIds.includes(uid));

  const visibleInboxTasks = useMemo(() => {
    const term = inboxSearch.trim().toLowerCase();
    return assignments.filter((a) => {
      if (!canViewAllUsersTasks && !matchesAssignee(a, currentUser.id)) {
        return false;
      }
      if (canViewAllUsersTasks && partnerFilterId === 'superadmin_personal' && !a.assignedToSuperadmin) {
        return false;
      }
      if (
        canViewAllUsersTasks &&
        partnerFilterId !== 'all' &&
        partnerFilterId !== 'superadmin_personal' &&
        !matchesAssignee(a, partnerFilterId)
      ) {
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
  }, [assignments, canViewAllUsersTasks, currentUser.id, partnerFilterId, statusFilter, inboxSearch]);

  const scopedForStats = useMemo(
    () =>
      canViewAllUsersTasks
        ? partnerFilterId === 'all'
          ? assignments
          : partnerFilterId === 'superadmin_personal'
            ? assignments.filter((a) => a.assignedToSuperadmin)
            : assignments.filter((a) => matchesAssignee(a, partnerFilterId))
        : assignments.filter((a) => matchesAssignee(a, currentUser.id)),
    [assignments, canViewAllUsersTasks, partnerFilterId, currentUser.id]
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
  const cancelledCount = scopedForStats.filter(
    (a) => normalizeUnifiedTaskStatus(a.status) === 'ملغي'
  ).length;

  const handleConfirmDeleteTask = async () => {
    if (!deleteTaskTarget) return;
    setDeletingTaskBusy(true);
    setErrorBanner(null);
    try {
      const next = await deleteTaskAssignmentApi(deleteTaskTarget.id, isSuperAdmin);
      setAssignments(next);
      onAssignmentsChanged?.(next);
      setSelectedTaskIds((prev) => prev.filter((id) => id !== deleteTaskTarget.id));
      if (isSuperAdmin && taskWorkspaceModal?.taskId === deleteTaskTarget.id) {
        setTaskWorkspaceModal(null);
      }
      setSentBanner(
        isSuperAdmin
          ? `تم حذف المهمة «${deleteTaskTarget.taskTitle}» نهائياً.`
          : `تم إلغاء المهمة «${deleteTaskTarget.taskTitle}».`
      );
      setTimeout(() => setSentBanner(null), 4000);
      setDeleteTaskTarget(null);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر حذف المهمة.');
    } finally {
      setDeletingTaskBusy(false);
    }
  };

  const handleConfirmMoveTaskToFuture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveFutureTaskTarget) return;
    setMoveFutureBusy(true);
    setErrorBanner(null);
    try {
      await moveGenericItemToFuture({
        sourceSection: 'task',
        sourceId: moveFutureTaskTarget.id,
        title: moveFutureTaskTarget.taskTitle,
        details: `${moveFutureTaskTarget.category} · ${moveFutureTaskTarget.notificationNote || ''}`,
        owner: stripJobTitleSuffix(moveFutureTaskTarget.assigneeName),
        status: moveFutureTaskTarget.status,
        projectGroup: moveFutureGroup,
        originalPayload: moveFutureTaskTarget,
      });
      const next = await deleteTaskAssignmentApi(moveFutureTaskTarget.id, true);
      setAssignments(next);
      onAssignmentsChanged?.(next);
      if (taskWorkspaceModal?.taskId === moveFutureTaskTarget.id) {
        setTaskWorkspaceModal(null);
      }
      setSentBanner(`تم عزل ونقل المهمة إلى «${moveFutureGroup}» وحذفها من قائمة المهام.`);
      setTimeout(() => setSentBanner(null), 4000);
      setMoveFutureTaskTarget(null);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر نقل المهمة للمشاريع المستقبلية.');
    } finally {
      setMoveFutureBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Counters Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                {canViewAllUsersTasks ? 'إجمالي المهام المعينة' : 'مهامي المسندة'}
              </p>
              <Send className="w-4 h-4 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
              {scopedForStats.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">مربوطة مباشرة بقاعدة البيانات</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                بانتظار البدء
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
                نشطة / قيد المتابعة
              </p>
              <Clock className="w-4 h-4 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
              {pendingCount}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">ملغاة محفوظة: {cancelledCount}</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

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
            <p className="text-[11px] text-[var(--app-muted)] mt-1">تُحدّث تلقائياً دون ترحيل يدوي</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[var(--app-muted)]">
          {isSuperAdmin
            ? 'المهام موزعة حسب الأدوار وتفتح المهام المجدولة تلقائياً عند وصول تاريخ البداية، مع تحرير كامل للبيانات والبنود والتأجيل.'
            : 'تظهر هنا المهام المسندة لحسابك مع أدوات التنفيذ، تحديث النسب، وتسجيل الردود والعوائق.'}
        </div>
        {canAdd && (
          <button
            type="button"
            onClick={() => setShowCustomForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إنشاء وإسناد مهمة جديدة</span>
          </button>
        )}
      </div>

      {sentBanner && (
        <div className="px-3.5 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          {sentBanner}
        </div>
      )}

      {errorBanner && (
        <div className="px-3.5 py-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {errorBanner}
        </div>
      )}

      {/* Remaining Unresolved Questions for Super Admin ONLY (Auto-hides at 0) */}
      {isSuperAdmin && pendingQuestions.length > 0 && (
        <div className="card-2027 border-amber-500/40 overflow-hidden">
          <div className="px-4 py-3 bg-amber-500/10 border-b border-amber-500/25 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <HelpCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-[var(--app-text)]">
                  قرارات متبقية للحسم النهائي ({pendingQuestions.length})
                </h3>
                <p className="text-[11px] text-[var(--app-muted)]">
                  هذه فقط النقاط التي لم يُحسم قرارها تلقائياً؛ بمجرد اعتمادها يختفي هذا الصندوق نهائياً.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setQuestionsPanelOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px] font-semibold cursor-pointer"
            >
              <span>{questionsPanelOpen ? 'طي القائمة' : 'عرض الأسئلة'}</span>
              {questionsPanelOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {questionsPanelOpen && (
            <div className="divide-y divide-[var(--app-border)] max-h-[520px] overflow-y-auto">
              {pendingQuestions.map((q, idx) => {
                const draft = questionDrafts[q.id] || {
                  selectedOption: q.options?.[0] || '',
                  answerText: '',
                  chosenAction: 'approve_company_info' as ArchiveActionType,
                };
                const isSaving = savingQuestionId === q.id;
                return (
                  <div key={q.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <span className="inline-block text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300">
                          سؤال #{idx + 1} · {q.id}
                        </span>
                        <p className="text-xs sm:text-sm font-bold text-[var(--app-text)] leading-snug">
                          {q.questionText}
                        </p>
                        {q.questionContext && (
                          <p className="text-[11px] text-[var(--app-muted)]">{q.questionContext}</p>
                        )}
                      </div>
                    </div>

                    {Array.isArray(q.options) && q.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt) => {
                          const checked = draft.selectedOption === opt;
                          return (
                            <label
                              key={opt}
                              className={`flex items-start gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[var(--app-accent)] bg-[var(--app-accent)]/10 font-bold text-[var(--app-text)]'
                                  : 'border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-muted)] hover:text-[var(--app-text)]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`open-q-${q.id}`}
                                checked={checked}
                                onChange={() =>
                                  setQuestionDrafts((prev) => ({
                                    ...prev,
                                    [q.id]: { ...draft, selectedOption: opt },
                                  }))
                                }
                                className="mt-0.5 accent-[var(--app-accent)]"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <input
                        type="text"
                        value={draft.answerText}
                        onChange={(e) =>
                          setQuestionDrafts((prev) => ({
                            ...prev,
                            [q.id]: { ...draft, answerText: e.target.value },
                          }))
                        }
                        placeholder="أو اكتب قراراً مخصصاً / ملاحظة تنفيذية..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                      />
                      <select
                        value={draft.chosenAction}
                        onChange={(e) =>
                          setQuestionDrafts((prev) => ({
                            ...prev,
                            [q.id]: {
                              ...draft,
                              chosenAction: e.target.value as ArchiveActionType,
                            },
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                      >
                        <option value="approve_company_info">اعتماد في بيانات الشركة</option>
                        <option value="convert_to_new_task">تحويل إلى مهمة تنفيذية</option>
                      </select>
                      <button
                        type="button"
                        disabled={isSaving || (!draft.selectedOption && !draft.answerText.trim())}
                        onClick={() => handleResolveOpenQuestion(q)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isSaving ? 'جاري الاعتماد...' : 'اعتماد وحسم'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* New Task Popup Modal */}
      {showCustomForm && canAdd && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowCustomForm(false)}
        >
          <form
            onSubmit={handleCreateCustomTask}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-[var(--app-accent)]" />
                <h4 className="text-sm font-bold">إسناد مهمة جديدة وإرسال تنبيه فوري</h4>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomForm(false)}
                className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  عنوان المهمة
                </label>
                <input
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="مثال: مراجعة ملف التعاقدات / متابعة خطة المبيعات..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                />
              </div>

              {canViewAllUsersTasks && (
                <div className="md:col-span-2 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-[var(--app-muted)]">
                      توجيه إلى ({assignToSuperAdminSelf ? 'المشرف العام شخصياً' : `${customAssigneeIds.length} مختار`})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openNewEmployeeModal('composer')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>+ إدراج شخص / موظف جديد</span>
                      </button>
                      {isSuperAdmin && (
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--app-accent)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={assignToSuperAdminSelf}
                            onChange={(e) => setAssignToSuperAdminSelf(e.target.checked)}
                            className="rounded accent-[var(--app-accent)]"
                          />
                          <span>مهمة شخصية للمشرف العام</span>
                        </label>
                      )}
                    </div>
                  </div>

                  {!assignToSuperAdminSelf && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]">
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
                              onChange={() => toggleUserSelection(u.id)}
                              className="rounded accent-[var(--app-accent)]"
                            />
                            <span className="truncate">
                              {stripJobTitleSuffix(u.displayLabel)} — {normalizeDepartmentName(u.department) || 'عام'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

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
                    تفاصيل / ملاحظة التنفيذ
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
                      <option value="">+ إدراج رابط مجلد Drive...</option>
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
                  placeholder="مطلوب المراجعة والرد..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  تاريخ البدء
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  موعد التسليم النهائي
                </label>
                <input
                  type="date"
                  value={customDueDate}
                  onChange={(e) => setCustomDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setShowCustomForm(false)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={!assignToSuperAdminSelf && canViewAllUsersTasks && customAssigneeIds.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>حفظ وإرسال المهمة</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assignee Filter Cards for Super Admin / Admin */}
      {canViewAllUsersTasks && (
        <div className="card-2027 p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[var(--app-accent)]" />
            <h4 className="text-xs font-bold text-[var(--app-text)]">
              توزيع المهام حسب المسؤول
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
              جميع المهام ({assignments.length})
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setPartnerFilterId('superadmin_personal')}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  partnerFilterId === 'superadmin_personal'
                    ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                    : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-text)]'
                }`}
              >
                مهام المشرف العام الشخصية ({assignments.filter((a) => a.assignedToSuperadmin).length})
              </button>
            )}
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
                  <span>{info.name}</span>
                  <span className="mr-1.5 font-mono text-[11px] opacity-80">
                    ({info.pending} مفتوحة / {info.total})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search, View Mode Switcher, Status Filter & Semantic Legend */}
      <div className="card-2027 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={inboxSearch}
              onChange={(e) => setInboxSearch(e.target.value)}
              placeholder="ابحث داخل المهام..."
              className="w-full pr-9 pl-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
            />
          </div>

          <div className="ui-tab-bar">
            <button
              type="button"
              onClick={() => setTaskViewMode('cards')}
              className={`ui-tab-btn ${taskViewMode === 'cards' ? 'ui-tab-btn-active' : ''}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>بطاقات</span>
            </button>
            <button
              type="button"
              onClick={() => setTaskViewMode('timeline')}
              className={`ui-tab-btn ui-tab-btn-timeline ${taskViewMode === 'timeline' ? 'ui-tab-btn-active' : ''}`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>تايم لاين</span>
            </button>
          </div>

          <div className="ui-tab-bar">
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
                className={`ui-tab-btn ${statusFilter === opt.id ? 'ui-tab-btn-active' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Semantic Color Meaning Strip */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-[var(--app-border)] text-[11px]">
          <span className="font-bold text-[var(--app-muted)]">دلالة ألوان البطاقات:</span>
          {SEMANTIC_COLOR_LEGEND.map((item) => (
            <span key={item.tone} className="inline-flex items-center gap-1.5 text-[var(--app-text)]">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.strokeHex }}
              />
              <span>{item.shortLabel}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Bulk Selection & Fast Distribution Toolbar (Admin / Super Admin) */}
      {canViewAllUsersTasks && visibleInboxTasks.length > 0 && (
        <div className="card-2027 p-3.5 space-y-3 border border-[var(--app-border)] bg-[var(--app-surface-2)]/30">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const visibleIds = visibleInboxTasks.map((t) => t.id);
                  const allSelected = visibleIds.every((id) => selectedTaskIds.includes(id));
                  setSelectedTaskIds(allSelected ? [] : visibleIds);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                <span>
                  {visibleInboxTasks.every((t) => selectedTaskIds.includes(t.id))
                    ? 'إلغاء تحديد الكل'
                    : `تحديد كل المهام الظاهرة (${visibleInboxTasks.length}) للتوزيع السريع`}
                </span>
              </button>
              {selectedTaskIds.length > 0 && (
                <span className="font-bold text-[var(--app-accent)]">
                  تم تحديد {selectedTaskIds.length} مهمة للتوزيع
                </span>
              )}
            </div>
            {selectedTaskIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedTaskIds([])}
                className="text-[11px] text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
              >
                مسح التحديد
              </button>
            )}
          </div>

          {selectedTaskIds.length > 0 && (
            <div className="p-3 rounded-xl border border-[var(--app-accent)]/40 bg-[var(--app-surface)] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[var(--app-text)]">
                  توزيع جماعي سريع على المهام المحددة ({selectedTaskIds.length}):
                </span>
                <button
                  type="button"
                  onClick={() => openNewEmployeeModal('bulk')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>+ إدراج شخص جديد للنظام والتوزيع</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1.5 rounded-lg bg-[var(--app-surface-2)]/40 border border-[var(--app-border)]">
                {users.map((u) => {
                  const selected = bulkAssigneeIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        setBulkAssigneeIds((prev) =>
                          prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                        )
                      }
                      className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                        selected
                          ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                          : 'border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]'
                      }`}
                    >
                      {stripJobTitleSuffix(u.displayLabel)}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={bulkPriority}
                    onChange={(e) => setBulkPriority(e.target.value as '' | TaskAssignmentRecord['priority'])}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  >
                    <option value="">الإبقاء على الأولوية الحالية</option>
                    <option value="حرجة">أولوية: حرجة</option>
                    <option value="عالية">أولوية: عالية</option>
                    <option value="متوسطة">أولوية: متوسطة</option>
                  </select>
                  <input
                    type="date"
                    value={bulkDueDate}
                    onChange={(e) => setBulkDueDate(e.target.value)}
                    title="تحديد موعد تسليم موحد (اختياري)"
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  />
                </div>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={handleBulkAssignSubmit}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--app-accent)] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{bulkBusy ? 'جاري التوزيع...' : `توزيع وتطبيق على (${selectedTaskIds.length}) مهمة`}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Task List (Cards or Interactive Timeline Infographic) */}
      {taskViewMode === 'timeline' ? (
        <UniversalTimelineInfographic
          title="تايم لاين خطة المهام والتنفيذ"
          subtitle="عرض بصري متسلسل للمهام مع إمكانية التعديل، التعيين لموظف، النقل لمسار الاستلام أو المشاريع المستقبلية، والحذف مباشرة"
          onAddNew={canAdd ? () => setShowCustomForm(true) : undefined}
          addNewLabel="إسناد مهمة جديدة"
          items={visibleInboxTasks.map((a, idx): TimelineInfographicNode => {
            const currentStatus = normalizeUnifiedTaskStatus(a.status);
            const toneMeta = getSemanticToneForTask({
              status: currentStatus,
              priority: a.priority,
              dueDate: a.dueDate,
            });
            const checklist = Array.isArray(a.checklistItems) ? a.checklistItems : [];
            const checklistDone = checklist.filter((c) => c.done).length;
            const progressPct =
              checklist.length > 0
                ? Math.round((checklistDone / checklist.length) * 100)
                : typeof a.progressPct === 'number'
                  ? a.progressPct
                  : currentStatus === 'مكتمل'
                    ? 100
                    : currentStatus === 'جاري'
                      ? 15
                      : 0;
            return {
              id: a.id,
              orderNumber: idx + 1,
              title: a.taskTitle,
              subtitle: `${a.category} · أولوية: ${a.priority}`,
              description: a.notificationNote,
              phaseLabel: a.category,
              ownerLabel: stripJobTitleSuffix(a.assigneeName),
              dateLabel: a.dueDate ? `الاستحقاق: ${a.dueDate}` : a.startDate ? `البدء: ${a.startDate}` : undefined,
              statusLabel: currentStatus,
              tone: toneMeta.tone,
              progressPct,
              canEdit: canEdit || canViewAllUsersTasks,
              canDelete: isSuperAdmin || canEdit,
              canMove: canViewAllUsersTasks || canEdit,
              onEdit: () => openInlineTaskEditor(a),
              onDelete: () => setDeleteTaskTarget(a),
              onMove: () => setMoveFutureTaskTarget(a),
              extraFooter: (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <select
                    aria-label={`حالة مهمة ${a.taskTitle}`}
                    value={currentStatus}
                    onChange={(e) =>
                      handleStatusChange(a.id, e.target.value as TaskAssignmentRecord['status'])
                    }
                    className="px-2 py-1 rounded-lg border border-[var(--app-border)] text-[11px] font-semibold bg-[var(--app-surface)] cursor-pointer"
                  >
                    {UNIFIED_TASK_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <IconActionButton
                    icon={Sliders}
                    label="فتح نافذة التحكم والتنفيذ الشاملة"
                    tone="accent"
                    onClick={() => openTaskWorkspaceModal(a, 'execution')}
                  />
                  {canViewAllUsersTasks && (
                    <>
                      <IconActionButton
                        icon={UserPlus}
                        label="تعيين / إسناد لموظف"
                        tone="emerald"
                        onClick={() => openQuickAssignPanel(a)}
                      />
                      <IconActionButton
                        icon={ArrowLeftRight}
                        label="نقل لمسار استلام 4B"
                        tone="blue"
                        onClick={() => openConvertTaskToDeliverableModal(a)}
                      />
                    </>
                  )}
                </div>
              ),
            };
          })}
        />
      ) : (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
        {visibleInboxTasks.length === 0 ? (
          <div className="col-span-full card-2027 p-10 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-[var(--app-muted)] mx-auto opacity-60" />
            <p className="text-sm font-bold text-[var(--app-text)]">
              لا توجد مهام مسندة أو مطابقة حالياً
            </p>
            <p className="text-xs text-[var(--app-muted)] max-w-md mx-auto">
              {isSuperAdmin
                ? 'يمكنك إنشاء مهمة جديدة أعلاه أو تعديل توزيع المهام المسندة للفريق في أي وقت.'
                : 'تظهر هنا جميع المهام المجمعة وبنود المتابعة المسندة لحسابك.'}
            </p>
          </div>
        ) : (
          visibleInboxTasks.map((a, idx) => {
            const todayCairo = getCairoTodayIsoClient();
            const currentStatus = normalizeUnifiedTaskStatus(a.status);
            const isCancelled = currentStatus === 'ملغي';
            const effectiveStartDate = (a.deferredUntil || a.startDate || '').trim();
            const isScheduledFuture = Boolean(
              currentStatus === 'لم يبدأ' &&
              /^\d{4}-\d{2}-\d{2}$/.test(effectiveStartDate) &&
              effectiveStartDate > todayCairo
            );
            const checklist = Array.isArray(a.checklistItems) ? a.checklistItems : [];
            const checklistDone = checklist.filter((c) => c.done).length;
            const checklistPct =
              checklist.length > 0 ? Math.round((checklistDone / checklist.length) * 100) : 0;
            const progressPct =
              checklist.length > 0
                ? checklistPct
                : typeof a.progressPct === 'number'
                  ? a.progressPct
                  : currentStatus === 'مكتمل'
                    ? 100
                    : currentStatus === 'جاري'
                      ? 15
                      : 0;
            const isSelected = selectedTaskIds.includes(a.id);
            const isModalActiveForThis = taskWorkspaceModal?.taskId === a.id;
            const currentUserCleanName = stripJobTitleSuffix(currentUser.displayLabel);
            const isMyAssignedTask =
              matchesAssignee(a, currentUser.id) ||
              (currentUserCleanName.length > 0 &&
                stripJobTitleSuffix(a.assigneeName || '').includes(currentUserCleanName));
            const canToggleChecklist =
              canEdit || canViewAllUsersTasks || isMyAssignedTask;
            const executionUpdates = Array.isArray(a.executionUpdates) ? a.executionUpdates : [];
            const headerClass = getTaskHeaderTheme(a);
            const serialNum = String(idx + 1).padStart(2, '0');

            return (
              <div
                key={a.id}
                onClick={() => openTaskWorkspaceModal(a, 'execution')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openTaskWorkspaceModal(a, 'execution');
                  }
                }}
                className={`royal-task-card flex flex-col justify-between cursor-pointer transition-all hover:shadow-lg hover:border-[var(--app-accent)]/45 ${
                  isCancelled ? 'opacity-75' : ''
                } ${
                  isSelected || isModalActiveForThis
                    ? 'ring-2 ring-[var(--app-accent)]'
                    : ''
                }`}
              >
                <div>
                  {/* Colored Rounded Card Header (Matches Department Cards) */}
                  <div
                    className={`rounded-t-[15px] px-4 py-3 flex items-center justify-between gap-3 ${headerClass}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {canViewAllUsersTasks && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleTaskSelection(a.id)}
                          title="تحديد المهمة للتوزيع الجماعي"
                          aria-label={`تحديد ${a.taskTitle}`}
                          className="rounded accent-amber-400 cursor-pointer shrink-0"
                        />
                      )}
                      <span className="px-2 py-0.5 rounded-full font-mono text-xs font-extrabold tabular-nums royal-dept-num-badge shrink-0">
                        {serialNum}
                      </span>
                      <h4
                        className={`text-sm font-bold leading-snug line-clamp-2 ${
                          isCancelled ? 'line-through opacity-85' : ''
                        }`}
                      >
                        {a.taskTitle}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-bold text-amber-200 max-w-[140px] truncate">
                        {stripJobTitleSuffix(a.assigneeName)}
                      </span>
                      {currentStatus === 'مكتمل' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
                      ) : isCancelled ? (
                        <XCircle className="w-4 h-4 text-rose-200 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-[var(--app-gold)] shrink-0" />
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 space-y-3">
                    {/* Unboxed Clean Metadata Line */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--app-muted)]">
                      <span className="font-semibold text-[var(--app-text)]">{a.category}</span>
                      <span>·</span>
                      <span>أولوية: {a.priority}</span>
                      <span>·</span>
                      <span>من: {stripJobTitleSuffix(a.assignedBy)}</span>
                      {a.startDate && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-emerald-700 dark:text-emerald-300">
                            <Calendar className="w-3 h-3" />
                            <span>البداية: {a.startDate}</span>
                          </span>
                        </>
                      )}
                      {a.deferredUntil && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-indigo-700 dark:text-indigo-300">
                            <CalendarClock className="w-3 h-3" />
                            <span>مؤجلة إلى: {a.deferredUntil}</span>
                          </span>
                        </>
                      )}
                      {isScheduledFuture && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-300">
                            <CalendarClock className="w-3 h-3" />
                            <span>مجدولة ({effectiveStartDate})</span>
                          </span>
                        </>
                      )}
                      {a.autoStartedAt && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                            <Sparkles className="w-3 h-3" />
                            <span>فُتحت تلقائياً</span>
                          </span>
                        </>
                      )}
                      {a.dueDate && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-amber-800 dark:text-amber-300">
                            <Calendar className="w-3 h-3" />
                            <span>الاستحقاق: {a.dueDate}</span>
                          </span>
                        </>
                      )}
                      {a.assignedToSuperadmin && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-amber-800 dark:text-amber-300">
                            شخصية للمشرف العام
                          </span>
                        </>
                      )}
                      {a.sourceArchiveId && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300">
                            <Archive className="w-3 h-3" />
                            <span>مرتبط بسجل سابق</span>
                          </span>
                        </>
                      )}
                      {a.redefinedFromTaskId && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-purple-700 dark:text-purple-300">
                            مرحلة منقولة
                          </span>
                        </>
                      )}
                      {Number(a.reactivatedCount || 0) > 0 && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            تفعيل ×{a.reactivatedCount}
                          </span>
                        </>
                      )}
                    </div>

                    {a.notificationNote && (
                      <p className="text-xs text-[var(--app-muted)] whitespace-pre-line leading-relaxed line-clamp-3">
                        {a.notificationNote}
                      </p>
                    )}

                    {/* Progress Track */}
                    <div className="flex items-center gap-2.5 pt-0.5">
                      <div className="flex-1 h-2 rounded-full bg-[var(--app-border)] overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            progressPct === 100 ? 'bg-emerald-500' : 'bg-[var(--app-accent)]'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-[var(--app-text)] shrink-0">
                        {progressPct}%
                        {checklist.length > 0 ? ` (${checklistDone}/${checklist.length})` : ''}
                      </span>
                    </div>

                    {a.assigneeResponseNote && (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[11px]">
                        <MessageSquare className="w-3.5 h-3.5 text-[var(--app-accent)] shrink-0" />
                        <span className="font-semibold shrink-0">آخر رد تنفيذي:</span>
                        <span className="text-[var(--app-muted)] truncate">{a.assigneeResponseNote}</span>
                      </div>
                    )}

                    {isCancelled && a.cancellationReason && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">
                        سبب الإلغاء: {a.cancellationReason}
                      </p>
                    )}
                  </div>
                </div>

                {/* Compact Footer Toolbar — Never expands inline; clicking opens Popup Controls */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="px-4 py-3 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--app-surface-2)]/20 rounded-b-[15px]"
                >
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`حالة مهمة ${a.taskTitle}`}
                      value={currentStatus}
                      disabled={isScheduledFuture && !canViewAllUsersTasks}
                      onChange={(e) =>
                        handleStatusChange(a.id, e.target.value as TaskAssignmentRecord['status'])
                      }
                      title={
                        isScheduledFuture && !canViewAllUsersTasks
                          ? `تُفتح تلقائياً بتاريخ ${effectiveStartDate}`
                          : 'تغيير حالة المهمة'
                      }
                      className="px-2.5 py-1.5 rounded-xl border border-[var(--app-border)] text-xs font-semibold bg-[var(--app-surface)] disabled:opacity-60 cursor-pointer"
                    >
                      {UNIFIED_TASK_STATUSES.map((st) => {
                        const blockedEarly =
                          !canViewAllUsersTasks &&
                          currentStatus === 'لم يبدأ' &&
                          (st === 'جاري' || st === 'مكتمل') &&
                          isScheduledFuture;
                        return (
                          <option key={st} value={st} disabled={blockedEarly}>
                            {st}
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      onClick={() => openTaskWorkspaceModal(a, 'execution')}
                      className="text-[11px] font-bold text-[var(--app-accent)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      فتح نافذة التحكم ←
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {canToggleChecklist && (
                      <IconActionButton
                        icon={Sliders}
                        label="التنفيذ والمتابعة والردود"
                        tone="accent"
                        badgeText={
                          executionUpdates.length > 0 ? String(executionUpdates.length) : undefined
                        }
                        onClick={() => openTaskWorkspaceModal(a, 'execution')}
                      />
                    )}

                    {canViewAllUsersTasks && (
                      <IconActionButton
                        icon={UserPlus}
                        label="تعيين سريع / شخص"
                        tone="emerald"
                        onClick={() => openTaskWorkspaceModal(a, 'assign')}
                      />
                    )}

                    {checklist.length > 0 && (
                      <IconActionButton
                        icon={ListChecks}
                        label={`بنود المراجعة (${checklistDone}/${checklist.length})`}
                        tone="neutral"
                        badgeText={`${checklistDone}/${checklist.length}`}
                        onClick={() => openTaskWorkspaceModal(a, 'checklist')}
                      />
                    )}

                    {checklist.length > 0 && canToggleChecklist && (
                      <IconActionButton
                        icon={GitBranch}
                        label="تقسيم ونقل بنود"
                        tone="purple"
                        onClick={() => openSplitTaskModal(a)}
                      />
                    )}

                    {canViewAllUsersTasks && (
                      <IconActionButton
                        icon={ArrowLeftRight}
                        label="نقل لمسار الاستلام"
                        tone="blue"
                        onClick={() => openConvertTaskToDeliverableModal(a)}
                      />
                    )}

                    {(canEdit || canViewAllUsersTasks) && (
                      <IconActionButton
                        icon={Edit3}
                        label="تعديل / تأجيل المهمة"
                        tone="amber"
                        onClick={() => openTaskWorkspaceModal(a, 'edit')}
                      />
                    )}

                    {(canViewAllUsersTasks || canEdit) && (
                      <IconActionButton
                        icon={FolderOutput}
                        label="نقل للمشاريع المستقبلية"
                        tone="purple"
                        onClick={() => setMoveFutureTaskTarget(a)}
                      />
                    )}

                    {(isSuperAdmin || canEdit) && (
                      <IconActionButton
                        icon={Trash2}
                        label={isSuperAdmin ? 'حذف المهمة نهائياً' : 'إلغاء وحذف المهمة'}
                        tone="red"
                        onClick={() => setDeleteTaskTarget(a)}
                      />
                    )}

                    {isCancelled && (canEdit || isSuperAdmin) && (
                      <IconActionButton
                        icon={RotateCcw}
                        label="إعادة تفعيل المهمة"
                        tone="emerald"
                        onClick={() => handleStatusChange(a.id, 'لم يبدأ')}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      {/* Split Task / Move Checklist Items Modal */}
      {splitSourceTask && (
        <div
          className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !splittingBusy && setSplitSourceTask(null)}
        >
          <form
            onSubmit={handleExecuteSplitTask}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--app-text)] flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-purple-500" />
                  <span>تقسيم المهمة ونقل بنود محددة</span>
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  المهمة المصدر: {splitSourceTask.taskTitle} ({splitSelectedIds.length} من{' '}
                  {(splitSourceTask.checklistItems || []).length} بند محدد)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSplitSourceTask(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick selection helpers */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setSplitSelectedIds((splitSourceTask.checklistItems || []).map((x) => x.id))
                }
                className="px-2.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
              >
                تحديد الكل
              </button>
              <button
                type="button"
                onClick={() => setSplitSelectedIds([])}
                className="px-2.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
              >
                إلغاء التحديد
              </button>
              <button
                type="button"
                onClick={() =>
                  setSplitSelectedIds(
                    (splitSourceTask.checklistItems || []).slice(0, 25).map((x) => x.id)
                  )
                }
                className="px-2.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
              >
                أول 25 بند
              </button>
              <button
                type="button"
                onClick={() => {
                  const items = splitSourceTask.checklistItems || [];
                  setSplitSelectedIds(
                    items.slice(0, Math.ceil(items.length / 2)).map((x) => x.id)
                  );
                }}
                className="px-2.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
              >
                النصف الأول
              </button>
              <button
                type="button"
                onClick={() =>
                  setSplitSelectedIds(
                    (splitSourceTask.checklistItems || [])
                      .filter((x) => !x.done)
                      .map((x) => x.id)
                  )
                }
                className="px-2.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
              >
                غير المكتمل فقط
              </button>
            </div>

            {/* Checklist items picker */}
            <div className="max-h-48 overflow-y-auto rounded-xl border border-[var(--app-border)] divide-y divide-[var(--app-border)] bg-[var(--app-surface-2)]/30">
              {(splitSourceTask.checklistItems || []).map((item, idx) => {
                const checked = splitSelectedIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2 px-3 py-2 text-xs cursor-pointer ${
                      checked ? 'bg-[var(--app-accent)]/10 font-semibold' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSplitSelectedIds((prev) =>
                          prev.includes(item.id)
                            ? prev.filter((x) => x !== item.id)
                            : [...prev, item.id]
                        )
                      }
                      className="mt-0.5 rounded accent-[var(--app-accent)] shrink-0"
                    />
                    <span className="font-mono text-[10px] text-[var(--app-muted)] shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="flex-1 leading-snug">{item.text}</span>
                  </label>
                );
              })}
            </div>

            {/* Destination mode */}
            <div className="space-y-3 pt-1">
              <div className="ui-tab-bar">
                <button
                  type="button"
                  onClick={() => setSplitMode('new_task')}
                  className={`ui-tab-btn ${splitMode === 'new_task' ? 'ui-tab-btn-active' : ''}`}
                >
                  إنشاء مهمة / مرحلة جديدة
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode('existing_task')}
                  className={`ui-tab-btn ${
                    splitMode === 'existing_task' ? 'ui-tab-btn-active' : ''
                  }`}
                >
                  إلحاق بمهمة قائمة أخرى
                </button>
              </div>

              {splitMode === 'new_task' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      عنوان المهمة / المرحلة الجديدة
                    </label>
                    <input
                      type="text"
                      required
                      value={splitNewTitle}
                      onChange={(e) => setSplitNewTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      القسم / التصنيف
                    </label>
                    <input
                      type="text"
                      value={splitNewCategory}
                      onChange={(e) => setSplitNewCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      الأولوية
                    </label>
                    <select
                      value={splitNewPriority}
                      onChange={(e) =>
                        setSplitNewPriority(e.target.value as TaskAssignmentRecord['priority'])
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                    >
                      <option value="حرجة">حرجة</option>
                      <option value="عالية">عالية</option>
                      <option value="متوسطة">متوسطة</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      تاريخ البدء
                    </label>
                    <input
                      type="date"
                      value={splitStartDate}
                      onChange={(e) => setSplitStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      موعد التسليم
                    </label>
                    <input
                      type="date"
                      value={splitDueDate}
                      onChange={(e) => setSplitDueDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <span className="block text-[11px] font-semibold text-[var(--app-muted)]">
                      توجيه المرحلة الجديدة إلى:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {users.map((u) => {
                        const checked = splitAssigneeIds.includes(u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() =>
                              setSplitAssigneeIds((prev) =>
                                prev.includes(u.id)
                                  ? prev.filter((x) => x !== u.id)
                                  : [...prev, u.id]
                              )
                            }
                            className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                              checked
                                ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                                : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-text)]'
                            }`}
                          >
                            {stripJobTitleSuffix(u.displayLabel)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    اختر المهمة المستهدفة لإلحاق البنود بها
                  </label>
                  <select
                    value={splitTargetTaskId}
                    onChange={(e) => setSplitTargetTaskId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
                  >
                    {assignments
                      .filter(
                        (x) =>
                          x.id !== splitSourceTask.id &&
                          normalizeUnifiedTaskStatus(x.status) !== 'ملغي'
                      )
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.taskTitle} ({stripJobTitleSuffix(t.assigneeName)})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-xs text-[var(--app-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={splitKeepInSource}
                  onChange={(e) => setSplitKeepInSource(e.target.checked)}
                  className="rounded accent-[var(--app-accent)]"
                />
                <span>إبقاء نسخة من البنود في المهمة الأصلية (افتراضياً: نقل كامل بدون تكرار)</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                disabled={splittingBusy}
                onClick={() => setSplitSourceTask(null)}
                className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={
                  splittingBusy ||
                  splitSelectedIds.length === 0 ||
                  (splitMode === 'new_task' &&
                    (!splitNewTitle.trim() || splitAssigneeIds.length === 0)) ||
                  (splitMode === 'existing_task' && !splitTargetTaskId)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>
                  {splittingBusy
                    ? 'جاري التنفيذ...'
                    : `تأكيد نقل ${splitSelectedIds.length} بند`}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: INLINE NEW EMPLOYEE CREATION & ASSIGN ==================== */}
      {newEmpModalTarget !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreateNewEmployeeAndAssign}
            className="w-full max-w-lg card-2027 p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  إدراج شخص / موظف جديد وإسناد المهمة له مباشرة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewEmpModalTarget(null)}
                className="p-1 rounded-lg border border-[var(--app-border)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {newEmpError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-semibold">
                {newEmpError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  الاسم الكامل للموظف *
                </label>
                <input
                  type="text"
                  required
                  value={newEmpName}
                  onChange={(e) => setNewEmpName(e.target.value)}
                  placeholder="مثال: أحمد محمود"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  اسم المستخدم للدخول (إنجليزي) *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={newEmpUsername}
                  onChange={(e) => setNewEmpUsername(e.target.value)}
                  placeholder="emp_ahmed"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">القسم</label>
                <input
                  type="text"
                  value={newEmpDept}
                  onChange={(e) => setNewEmpDept(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">المسمى الوظيفي</label>
                <input
                  type="text"
                  value={newEmpJobTitle}
                  onChange={(e) => setNewEmpJobTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  الدور وصلاحيات الوصول (الحد الأدنى)
                </label>
                <select
                  value={newEmpPreset}
                  onChange={(e) => setNewEmpPreset(e.target.value as RolePreset)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                >
                  <option value="ops">التشغيل والأسطول</option>
                  <option value="cs">خدمة العملاء والدعم</option>
                  <option value="it">إدارة التكنولوجيا والبنية التحتية</option>
                  <option value="legal">الشؤون القانونية</option>
                  <option value="accounting">المحاسبة والمالية</option>
                  <option value="marketing_sub">التسويق والمحتوى</option>
                  <option value="apps">إدارة التطبيقات</option>
                  <option value="hr">الموارد البشرية</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  كلمة المرور المبدئية (8+ أحرف)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={newEmpPassword}
                  onChange={(e) => setNewEmpPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                disabled={newEmpBusy}
                onClick={() => setNewEmpModalTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={newEmpBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{newEmpBusy ? 'جاري الإنشاء...' : 'إدراج الموظف وإسناده للمهمة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {convertTaskModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !convertTaskModal.busy && setConvertTaskModal(null)}
        >
          <form
            onSubmit={handleConfirmConvertTaskToDeliverable}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-lg p-5 space-y-4 text-xs bg-[var(--app-surface)] max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--app-border)]">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ArrowLeftRight className="w-4 h-4 text-[var(--app-accent)]" />
                <span>نقل المهمة إلى مسار استلام التطبيقات</span>
              </div>
              <button
                type="button"
                disabled={convertTaskModal.busy}
                onClick={() => setConvertTaskModal(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {convertTaskModal.error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 font-semibold">
                {convertTaskModal.error}
              </div>
            )}

            <div className="space-y-3">
              <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
                {convertTaskModal.task.taskTitle}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">التطبيق الهدف</label>
                  <select
                    value={convertTaskModal.appId}
                    onChange={(e) =>
                      setConvertTaskModal((prev) => (prev ? { ...prev, appId: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                  >
                    {appsRefList.map((app) => (
                      <option key={app.id} value={app.id}>
                        {app.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">مرحلة الاستلام</label>
                  <select
                    value={convertTaskModal.stage}
                    onChange={(e) =>
                      setConvertTaskModal((prev) => (prev ? { ...prev, stage: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                  >
                    {STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">المسؤول في المسار</label>
                  <input
                    type="text"
                    value={convertTaskModal.owner}
                    onChange={(e) =>
                      setConvertTaskModal((prev) => (prev ? { ...prev, owner: e.target.value } : null))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    نسبة الإنجاز المبدئية ({convertTaskModal.progressPct}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={convertTaskModal.progressPct}
                    onChange={(e) =>
                      setConvertTaskModal((prev) =>
                        prev ? { ...prev, progressPct: Number(e.target.value) } : null
                      )
                    }
                    className="w-full mt-2 accent-[var(--app-accent)] cursor-pointer"
                  />
                </div>
              </div>

              {Array.isArray(convertTaskModal.task.checklistItems) &&
                convertTaskModal.task.checklistItems.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-[var(--app-muted)]">
                        البنود المحددة للتحويل ({convertTaskModal.checklistItemIds.length}/
                        {convertTaskModal.task.checklistItems.length})
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setConvertTaskModal((prev) => {
                            if (!prev) return null;
                            const allIds = (prev.task.checklistItems || []).map((c) => c.id);
                            return {
                              ...prev,
                              checklistItemIds:
                                prev.checklistItemIds.length === allIds.length ? [] : allIds,
                            };
                          })
                        }
                        className="text-[11px] font-bold text-[var(--app-accent)] cursor-pointer"
                      >
                        تحديد / إلغاء الكل
                      </button>
                    </div>
                    <div className="max-h-40 overflow-y-auto border border-[var(--app-border)] rounded-lg p-2 space-y-1.5">
                      {convertTaskModal.task.checklistItems.map((chk) => {
                        const checked = convertTaskModal.checklistItemIds.includes(chk.id);
                        return (
                          <label key={chk.id} className="flex items-start gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setConvertTaskModal((prev) => {
                                  if (!prev) return null;
                                  const next = checked
                                    ? prev.checklistItemIds.filter((id) => id !== chk.id)
                                    : [...prev.checklistItemIds, chk.id];
                                  return { ...prev, checklistItemIds: next };
                                })
                              }
                            />
                            <span className="leading-snug">{chk.text}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={convertTaskModal.removeFromTask}
                  onChange={(e) =>
                    setConvertTaskModal((prev) =>
                      prev ? { ...prev, removeFromTask: e.target.checked } : null
                    )
                  }
                />
                <span>حذف المنقول من قائمة المهام بعد إضافته لمسار الاستلام</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--app-border)]">
              <button
                type="button"
                disabled={convertTaskModal.busy}
                onClick={() => setConvertTaskModal(null)}
                className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={convertTaskModal.busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{convertTaskModal.busy ? 'جاري النقل...' : 'نقل لمسار الاستلام'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== UNIFIED LARGE TASK CONTROL POPUP MODAL ==================== */}
      {(() => {
        if (!taskWorkspaceModal) return null;
        const modalTask = assignments.find((x) => x.id === taskWorkspaceModal.taskId);
        if (!modalTask) return null;

        const todayCairo = getCairoTodayIsoClient();
        const modalStatus = normalizeUnifiedTaskStatus(modalTask.status);
        const isCancelled = modalStatus === 'ملغي';
        const effectiveStartDate = (modalTask.deferredUntil || modalTask.startDate || '').trim();
        const isScheduledFuture = Boolean(
          modalStatus === 'لم يبدأ' &&
          /^\d{4}-\d{2}-\d{2}$/.test(effectiveStartDate) &&
          effectiveStartDate > todayCairo
        );
        const checklist = Array.isArray(modalTask.checklistItems) ? modalTask.checklistItems : [];
        const checklistDone = checklist.filter((c) => c.done).length;
        const checklistPct =
          checklist.length > 0 ? Math.round((checklistDone / checklist.length) * 100) : 0;
        const progressPct =
          checklist.length > 0
            ? checklistPct
            : typeof modalTask.progressPct === 'number'
              ? modalTask.progressPct
              : modalStatus === 'مكتمل'
                ? 100
                : modalStatus === 'جاري'
                  ? 15
                  : 0;
        const currentProgressDraft = progressDrafts[modalTask.id] ?? progressPct;
        const currentUserCleanName = stripJobTitleSuffix(currentUser.displayLabel);
        const isMyAssignedTask =
          matchesAssignee(modalTask, currentUser.id) ||
          (currentUserCleanName.length > 0 &&
            stripJobTitleSuffix(modalTask.assigneeName || '').includes(currentUserCleanName));
        const canToggleChecklist = canEdit || canViewAllUsersTasks || isMyAssignedTask;
        const executionUpdates = Array.isArray(modalTask.executionUpdates)
          ? modalTask.executionUpdates
          : [];
        const headerClass = getTaskHeaderTheme(modalTask);
        const activeTab = taskWorkspaceModal.tab;

        return (
          <div
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
            onClick={closeTaskWorkspaceModal}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="royal-task-card w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden bg-[var(--app-surface)] shadow-2xl"
            >
              {/* Colored Royal Modal Header */}
              <div
                className={`px-5 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0 ${headerClass}`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-amber-200 font-bold">
                    <span className="font-mono">{modalTask.category}</span>
                    <span>·</span>
                    <span>أولوية: {modalTask.priority}</span>
                    <span>·</span>
                    <span>المسؤول: {stripJobTitleSuffix(modalTask.assigneeName)}</span>
                    {modalTask.startDate && <span>· البدء: {modalTask.startDate}</span>}
                    {modalTask.deferredUntil && <span>· مؤجلة إلى: {modalTask.deferredUntil}</span>}
                    {modalTask.dueDate && <span>· الاستحقاق: {modalTask.dueDate}</span>}
                  </div>
                  <h3
                    className={`text-base sm:text-lg font-extrabold leading-snug ${
                      isCancelled ? 'line-through opacity-85' : ''
                    }`}
                  >
                    {modalTask.taskTitle}
                  </h3>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="px-2.5 py-1 rounded-full font-mono text-xs font-extrabold tabular-nums royal-dept-num-badge">
                    {progressPct}%
                  </span>
                  <select
                    aria-label={`حالة مهمة ${modalTask.taskTitle}`}
                    value={modalStatus}
                    disabled={isScheduledFuture && !canViewAllUsersTasks}
                    onChange={(e) =>
                      handleStatusChange(
                        modalTask.id,
                        e.target.value as TaskAssignmentRecord['status']
                      )
                    }
                    className="px-2.5 py-1.5 rounded-xl border border-white/30 bg-slate-950/40 text-white text-xs font-bold cursor-pointer"
                  >
                    {UNIFIED_TASK_STATUSES.map((st) => {
                      const blockedEarly =
                        !canViewAllUsersTasks &&
                        modalStatus === 'لم يبدأ' &&
                        (st === 'جاري' || st === 'مكتمل') &&
                        isScheduledFuture;
                      return (
                        <option key={st} value={st} disabled={blockedEarly} className="text-slate-900 bg-white">
                          {st}
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="button"
                    onClick={closeTaskWorkspaceModal}
                    title="إغلاق نافذة المهمة (Esc)"
                    className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Unified Workspace Tabs & Secondary Operations Toolbar */}
              <div className="px-5 py-3 border-b border-[var(--app-border)] bg-[var(--app-surface-2)]/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="ui-tab-bar overflow-x-auto">
                  <button
                    type="button"
                    onClick={() =>
                      setTaskWorkspaceModal({ taskId: modalTask.id, tab: 'execution' })
                    }
                    className={`ui-tab-btn ${
                      activeTab === 'execution' ? 'ui-tab-btn-active' : ''
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>
                      التنفيذ والردود
                      {executionUpdates.length > 0 ? ` (${executionUpdates.length})` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTaskWorkspaceModal({ taskId: modalTask.id, tab: 'checklist' })
                    }
                    className={`ui-tab-btn ${
                      activeTab === 'checklist' ? 'ui-tab-btn-active' : ''
                    }`}
                  >
                    <ListChecks className="w-3.5 h-3.5" />
                    <span>
                      بنود المراجعة ({checklistDone}/{checklist.length})
                    </span>
                  </button>
                  {(canEdit || canViewAllUsersTasks) && (
                    <button
                      type="button"
                      onClick={() => {
                        hydrateTaskModalDrafts(modalTask);
                        setTaskWorkspaceModal({ taskId: modalTask.id, tab: 'edit' });
                      }}
                      className={`ui-tab-btn ${activeTab === 'edit' ? 'ui-tab-btn-active' : ''}`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل شامل وجدولة</span>
                    </button>
                  )}
                  {canViewAllUsersTasks && (
                    <button
                      type="button"
                      onClick={() => {
                        hydrateTaskModalDrafts(modalTask);
                        setTaskWorkspaceModal({ taskId: modalTask.id, tab: 'assign' });
                      }}
                      className={`ui-tab-btn ${activeTab === 'assign' ? 'ui-tab-btn-active' : ''}`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>تعيين المسؤولين</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {checklist.length > 0 && canToggleChecklist && (
                    <button
                      type="button"
                      onClick={() => openSplitTaskModal(modalTask)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-purple-500/35 bg-purple-500/10 text-purple-700 dark:text-purple-300 text-[11px] font-bold cursor-pointer"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      <span>تقسيم بنود</span>
                    </button>
                  )}
                  {canViewAllUsersTasks && (
                    <button
                      type="button"
                      onClick={() => openConvertTaskToDeliverableModal(modalTask)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>نقل لمسار 4B</span>
                    </button>
                  )}
                  {(canViewAllUsersTasks || canEdit) && (
                    <button
                      type="button"
                      onClick={() => setMoveFutureTaskTarget(modalTask)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold cursor-pointer"
                    >
                      <FolderOutput className="w-3.5 h-3.5" />
                      <span>نقل للمستقبلية</span>
                    </button>
                  )}
                  {(isSuperAdmin || canEdit) && (
                    <button
                      type="button"
                      onClick={() => setDeleteTaskTarget(modalTask)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[11px] font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isSuperAdmin ? 'حذف' : 'إلغاء'}</span>
                    </button>
                  )}
                  {isCancelled && (canEdit || isSuperAdmin) && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(modalTask.id, 'لم يبدأ')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>إعادة تفعيل</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable Modal Content Area */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
                {sentBanner && (
                  <div className="px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                    {sentBanner}
                  </div>
                )}
                {errorBanner && (
                  <div className="px-3.5 py-2 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                    {errorBanner}
                  </div>
                )}

                {/* TAB 1: EXECUTION, PROGRESS & REPLIES */}
                {activeTab === 'execution' && (
                  <div className="space-y-4">
                    {(modalTask.notificationNote || modalTask.cancellationReason) && (
                      <div className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/35 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--app-muted)]">
                          <span className="font-bold text-[var(--app-text)]">
                            تفاصيل وتوجيهات المهمة (من: {stripJobTitleSuffix(modalTask.assignedBy)})
                          </span>
                          {modalTask.assignedToSuperadmin && (
                            <span className="font-bold text-amber-700 dark:text-amber-300">
                              مهمة شخصية للمشرف العام
                            </span>
                          )}
                        </div>
                        {modalTask.notificationNote && (
                          <p className="text-xs text-[var(--app-text)] whitespace-pre-line leading-relaxed">
                            {modalTask.notificationNote}
                          </p>
                        )}
                        {isCancelled && modalTask.cancellationReason && (
                          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                            سبب الإلغاء: {modalTask.cancellationReason}
                          </p>
                        )}
                      </div>
                    )}

                    {canToggleChecklist ? (
                      isScheduledFuture && !canViewAllUsersTasks ? (
                        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs">
                          هذه المهمة مجدولة وتُفتح للتنفيذ تلقائياً بتاريخ{' '}
                          <strong>{effectiveStartDate}</strong> بتوقيت القاهرة، ولا يمكن بدء تنفيذها
                          قبل الموعد المحدد من الإدارة.
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/25">
                            <span className="font-bold text-[var(--app-text)]">
                              إجراءات تنفيذ سريعة للمهمة
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={savingExecTaskId === modalTask.id}
                                onClick={() => handleSaveProgressUpdate(modalTask, 100)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>إتمام المهمة 100%</span>
                              </button>
                              <button
                                type="button"
                                disabled={savingExecTaskId === modalTask.id}
                                onClick={() => {
                                  setBlockerTaskId(
                                    blockerTaskId === modalTask.id ? null : modalTask.id
                                  );
                                  setBlockerReason('');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
                              >
                                <PauseCircle className="w-3.5 h-3.5" />
                                <span>تسجيل عائق وإيقاف مؤقت</span>
                              </button>
                            </div>
                          </div>

                          {blockerTaskId === modalTask.id && (
                            <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/5 flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={blockerReason}
                                onChange={(e) => setBlockerReason(e.target.value)}
                                placeholder="اذكر سبب الإيقاف أو العائق ليظهر للإدارة..."
                                className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                              />
                              <button
                                type="button"
                                disabled={savingExecTaskId === modalTask.id}
                                onClick={() => handleSubmitBlocker(modalTask)}
                                className="px-4 py-2 rounded-lg bg-amber-600 text-white font-bold cursor-pointer"
                              >
                                تأكيد الإيقاف وتوثيق العائق
                              </button>
                            </div>
                          )}

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            <div className="p-4 rounded-xl bg-[var(--app-surface-2)]/35 border border-[var(--app-border)] space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="font-bold">تحديث نسبة التنفيذ</span>
                                <span className="font-mono text-sm font-extrabold text-[var(--app-accent)]">
                                  {currentProgressDraft}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                step={5}
                                value={currentProgressDraft}
                                onChange={(e) =>
                                  setProgressDrafts((prev) => ({
                                    ...prev,
                                    [modalTask.id]: Number(e.target.value),
                                  }))
                                }
                                className="w-full accent-[var(--app-accent)] cursor-pointer"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  {[0, 25, 50, 75, 100].map((pct) => (
                                    <button
                                      key={pct}
                                      type="button"
                                      onClick={() =>
                                        setProgressDrafts((prev) => ({
                                          ...prev,
                                          [modalTask.id]: pct,
                                        }))
                                      }
                                      className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px] font-mono cursor-pointer"
                                    >
                                      {pct}%
                                    </button>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  disabled={savingExecTaskId === modalTask.id}
                                  onClick={() =>
                                    handleSaveProgressUpdate(modalTask, currentProgressDraft)
                                  }
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>حفظ النسبة</span>
                                </button>
                              </div>
                            </div>

                            <div className="p-4 rounded-xl bg-[var(--app-surface-2)]/35 border border-[var(--app-border)] space-y-3">
                              <label className="block font-bold">
                                رد المسؤول وتوثيق مستجدات التنفيذ
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={replyDrafts[modalTask.id] || ''}
                                  onChange={(e) =>
                                    setReplyDrafts((prev) => ({
                                      ...prev,
                                      [modalTask.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handlePostExecutionReply(modalTask);
                                    }
                                  }}
                                  placeholder="اكتب ملخص ما تم تنفيذه أو استفسارك..."
                                  className="flex-1 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={
                                    savingExecTaskId === modalTask.id ||
                                    !(replyDrafts[modalTask.id] || '').trim()
                                  }
                                  onClick={() => handlePostExecutionReply(modalTask)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>إرسال</span>
                                </button>
                              </div>
                              {modalTask.assigneeResponseNote && (
                                <p className="text-[11px] text-[var(--app-muted)]">
                                  آخر رد محفوظ:{' '}
                                  <strong className="text-[var(--app-text)]">
                                    {modalTask.assigneeResponseNote}
                                  </strong>
                                </p>
                              )}
                            </div>
                          </div>
                        </>
                      )
                    ) : (
                      <div className="p-3 rounded-xl bg-[var(--app-surface-2)]/40 border border-[var(--app-border)] text-[var(--app-muted)]">
                        عرض للقراءة فقط — يمكنك استعراض المستجدات والبنود من الأعلى.
                      </div>
                    )}

                    {/* Execution Feed */}
                    <div className="space-y-2 pt-2 border-t border-[var(--app-border)]">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[var(--app-text)]">
                          سجل ردود ومتابعة التنفيذ ({executionUpdates.length})
                        </span>
                        {checklist.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTaskWorkspaceModal({ taskId: modalTask.id, tab: 'checklist' })
                            }
                            className="text-[11px] font-bold text-[var(--app-accent)] hover:underline cursor-pointer"
                          >
                            عرض بنود المراجعة ({checklistDone}/{checklist.length}) ←
                          </button>
                        )}
                      </div>
                      {executionUpdates.length === 0 ? (
                        <p className="text-[11px] text-[var(--app-muted)] py-3 text-center border border-dashed border-[var(--app-border)] rounded-xl">
                          لا توجد ردود تنفيذية مسجلة حتى الآن.
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-60 overflow-y-auto">
                          {executionUpdates.map((upd) => (
                            <div
                              key={upd.id}
                              className="px-3 py-2 rounded-xl bg-[var(--app-surface-2)]/50 border border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <span>
                                <strong className="text-[var(--app-accent)]">
                                  {stripJobTitleSuffix(upd.actorName)}:
                                </strong>{' '}
                                {upd.message}
                              </span>
                              <span className="font-mono text-[10px] text-[var(--app-muted)]">
                                {upd.progressPct !== undefined ? `${upd.progressPct}% · ` : ''}
                                {upd.createdAt.slice(0, 16).replace('T', ' ')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: CHECKLIST & REVIEW ITEMS */}
                {activeTab === 'checklist' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--app-border)]">
                      <div>
                        <h4 className="text-sm font-bold text-[var(--app-text)]">
                          قائمة البنود المدمجة داخل المهمة ({checklistDone} مكتمل من {checklist.length} ·{' '}
                          {progressPct}%)
                        </h4>
                        <p className="text-[11px] text-[var(--app-muted)]">
                          فعّل البنود المنجزة وسجل نتيجة الفحص أو التنفيذ لكل بند مباشرة.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {updatingChecklistTaskId === modalTask.id && (
                          <span className="text-[11px] font-bold text-[var(--app-accent)]">
                            جاري الحفظ...
                          </span>
                        )}
                        {(canEdit || canViewAllUsersTasks) && (
                          <button
                            type="button"
                            onClick={() => {
                              hydrateTaskModalDrafts(modalTask);
                              setTaskWorkspaceModal({ taskId: modalTask.id, tab: 'edit' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-bold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>إضافة / تعديل بنود</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {checklist.length === 0 ? (
                      <div className="p-8 text-center rounded-xl border border-dashed border-[var(--app-border)] text-[var(--app-muted)] space-y-2">
                        <p>لا توجد بنود مراجعة فرعية داخل هذه المهمة حالياً.</p>
                        {(canEdit || canViewAllUsersTasks) && (
                          <button
                            type="button"
                            onClick={() => {
                              hydrateTaskModalDrafts(modalTask);
                              setTaskWorkspaceModal({ taskId: modalTask.id, tab: 'edit' });
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>إضافة بنود الآن</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {checklist.map((item, chkIdx) => {
                          const draftKey = `${modalTask.id}::${item.id}`;
                          const noteValue =
                            itemNoteDrafts[draftKey] !== undefined
                              ? itemNoteDrafts[draftKey]
                              : String(item.resultNote || '');
                          const noteDirty = noteValue.trim() !== String(item.resultNote || '').trim();
                          const noteJustSaved = savedItemNoteKey === draftKey;

                          return (
                            <div
                              key={item.id}
                              className={`p-3 rounded-xl border text-xs space-y-2 transition-colors ${
                                item.done
                                  ? 'border-emerald-500/35 bg-emerald-500/5'
                                  : 'border-[var(--app-border)] bg-[var(--app-surface-2)]/35'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={item.done}
                                  disabled={!canToggleChecklist}
                                  onChange={() => handleToggleChecklistItem(modalTask, item.id)}
                                  className="mt-0.5 rounded accent-[var(--app-accent)] shrink-0 cursor-pointer"
                                />
                                <span className="font-mono text-[10px] text-[var(--app-muted)] mt-0.5 shrink-0">
                                  #{chkIdx + 1}
                                </span>
                                <div
                                  onClick={() =>
                                    canToggleChecklist && handleToggleChecklistItem(modalTask, item.id)
                                  }
                                  className={`flex-1 space-y-1 ${canToggleChecklist ? 'cursor-pointer' : ''}`}
                                >
                                  <span
                                    className={`block leading-relaxed ${
                                      item.done
                                        ? 'line-through text-[var(--app-muted)]'
                                        : 'text-[var(--app-text)] font-semibold'
                                    }`}
                                  >
                                    {item.text}
                                  </span>
                                  {(item.completedBy || item.completedAt) && (
                                    <span className="inline-block text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold">
                                      ✓ تم التأكيد بواسطة: {item.completedBy || 'عضو الفريق'}
                                      {item.completedAt
                                        ? ` (${new Date(item.completedAt).toLocaleDateString('ar-EG')})`
                                        : ''}
                                    </span>
                                  )}
                                </div>
                                {item.refId && (
                                  <span className="font-mono text-[10px] text-[var(--app-muted)] shrink-0">
                                    {item.refId}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 pr-7">
                                <input
                                  type="text"
                                  disabled={!canToggleChecklist}
                                  value={noteValue}
                                  onChange={(e) =>
                                    setItemNoteDrafts((prev) => ({
                                      ...prev,
                                      [draftKey]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && canToggleChecklist) {
                                      e.preventDefault();
                                      handleSaveChecklistItemNote(modalTask, item.id);
                                    }
                                  }}
                                  placeholder="أضف نتيجة التنفيذ أو الاختبار (مثال: تمت التجربة وتعمل بنسبة 100%)..."
                                  className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-[11px] bg-[var(--app-surface)]"
                                />
                                {canToggleChecklist && (
                                  <button
                                    type="button"
                                    disabled={!noteDirty && !noteJustSaved}
                                    onClick={() => handleSaveChecklistItemNote(modalTask, item.id)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                      noteJustSaved
                                        ? 'bg-emerald-600 text-white'
                                        : noteDirty
                                          ? 'bg-[var(--app-accent)] text-white'
                                          : 'border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-muted)] opacity-60'
                                    }`}
                                  >
                                    <Save className="w-3 h-3" />
                                    <span>{noteJustSaved ? 'حُفظ' : 'حفظ النتيجة'}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: FULL ADMIN TASK & CHECKLIST EDITOR */}
                {activeTab === 'edit' && (canEdit || canViewAllUsersTasks) && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                          عنوان المهمة (Subject)
                        </label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                          القسم / التصنيف
                        </label>
                        <input
                          type="text"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                          الأولوية
                        </label>
                        <select
                          value={editPriority}
                          onChange={(e) =>
                            setEditPriority(e.target.value as TaskAssignmentRecord['priority'])
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        >
                          <option value="حرجة">حرجة</option>
                          <option value="عالية">عالية</option>
                          <option value="متوسطة">متوسطة</option>
                        </select>
                      </div>
                      <div className="md:col-span-4">
                        <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                          تفاصيل ومضمون المهمة
                        </label>
                        <textarea
                          rows={3}
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                          تاريخ البدء التلقائي (تُفتح تلقائياً)
                        </label>
                        <input
                          type="date"
                          value={editStartDate}
                          onChange={(e) => setEditStartDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-[var(--app-muted)]">
                            تأجيل المهمة حتى تاريخ
                          </label>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setEditDeferredUntil(addDaysToIsoClient(editDeferredUntil, 3))
                              }
                              className="px-1.5 py-0.5 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[10px] cursor-pointer"
                            >
                              +3 أيام
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditDeferredUntil(addDaysToIsoClient(editDeferredUntil, 7))
                              }
                              className="px-1.5 py-0.5 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[10px] cursor-pointer"
                            >
                              +7 أيام
                            </button>
                            {editDeferredUntil && (
                              <button
                                type="button"
                                onClick={() => setEditDeferredUntil('')}
                                className="px-1.5 py-0.5 rounded text-rose-500 text-[10px] cursor-pointer"
                              >
                                مسح
                              </button>
                            )}
                          </div>
                        </div>
                        <input
                          type="date"
                          value={editDeferredUntil}
                          onChange={(e) => setEditDeferredUntil(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                          موعد التسليم (Due Date)
                        </label>
                        <input
                          type="date"
                          value={editDueDate}
                          onChange={(e) => setEditDueDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                    </div>

                    {canViewAllUsersTasks && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="block text-[11px] font-semibold text-[var(--app-muted)]">
                            إعادة التعيين والمسؤولون عن المهمة ({editAssigneeIds.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => openNewEmployeeModal('editor')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>+ إدراج شخص / موظف جديد</span>
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {users.map((u) => {
                            const selected = editAssigneeIds.includes(u.id);
                            return (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() =>
                                  setEditAssigneeIds((prev) =>
                                    prev.includes(u.id)
                                      ? prev.filter((x) => x !== u.id)
                                      : [...prev, u.id]
                                  )
                                }
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                  selected
                                    ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                                    : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-text)]'
                                }`}
                              >
                                {stripJobTitleSuffix(u.displayLabel)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Checklist Editor */}
                    <div className="space-y-2 pt-3 border-t border-[var(--app-border)]">
                      <span className="block text-[11px] font-semibold text-[var(--app-muted)]">
                        بنود المراجعة والتنفيذ داخل المهمة ({editChecklistItems.length})
                      </span>
                      <div className="space-y-1.5 max-h-56 overflow-y-auto">
                        {editChecklistItems.map((chk, chkIdx) => (
                          <div key={chk.id} className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-[var(--app-muted)] w-6">
                              #{chkIdx + 1}
                            </span>
                            <input
                              type="text"
                              value={chk.text}
                              onChange={(e) =>
                                setEditChecklistItems((prev) =>
                                  prev.map((x) =>
                                    x.id === chk.id ? { ...x, text: e.target.value } : x
                                  )
                                )
                              }
                              className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditChecklistItems((prev) =>
                                  prev.filter((x) => x.id !== chk.id)
                                )
                              }
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                              title="حذف البند"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newEditChecklistText}
                          onChange={(e) => setNewEditChecklistText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newEditChecklistText.trim()) {
                              e.preventDefault();
                              setEditChecklistItems((prev) => [
                                ...prev,
                                {
                                  id: `chk-${Date.now()}-${prev.length}`,
                                  text: newEditChecklistText.trim(),
                                  done: false,
                                },
                              ]);
                              setNewEditChecklistText('');
                            }
                          }}
                          placeholder="أضف بند مراجعة جديد داخل المهمة..."
                          className="flex-1 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newEditChecklistText.trim()) return;
                            setEditChecklistItems((prev) => [
                              ...prev,
                              {
                                id: `chk-${Date.now()}-${prev.length}`,
                                text: newEditChecklistText.trim(),
                                done: false,
                              },
                            ]);
                            setNewEditChecklistText('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة بند</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-[var(--app-border)]">
                      <button
                        type="button"
                        onClick={() => setTaskWorkspaceModal({ taskId: modalTask.id, tab: 'execution' })}
                        className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        disabled={savingTaskEdit || editAssigneeIds.length === 0 || !editTitle.trim()}
                        onClick={() => handleSaveInlineTaskEdit(modalTask.id)}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[var(--app-accent)] disabled:opacity-45 text-white font-bold cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>{savingTaskEdit ? 'جاري الحفظ...' : 'حفظ جميع التعديلات'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 4: QUICK ASSIGN & ADD EMPLOYEE */}
                {activeTab === 'assign' && canViewAllUsersTasks && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--app-border)]">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 text-sm">
                        <UserCheck className="w-4 h-4" />
                        <span>تعيين وتوزيع المسؤولين عن المهمة ({quickAssignDraftIds.length})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => openNewEmployeeModal({ cardTaskId: modalTask.id })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>+ إدراج شخص / موظف جديد وإسناده</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto p-1">
                      {users.map((u) => {
                        const selected = quickAssignDraftIds.includes(u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() =>
                              setQuickAssignDraftIds((prev) =>
                                prev.includes(u.id)
                                  ? prev.filter((x) => x !== u.id)
                                  : [...prev, u.id]
                              )
                            }
                            className={`p-2.5 rounded-xl border text-right transition-colors cursor-pointer ${
                              selected
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'border-[var(--app-border)] bg-[var(--app-surface-2)]/50 text-[var(--app-text)] hover:border-[var(--app-accent)]'
                            }`}
                          >
                            <span className="block font-bold text-xs">
                              {stripJobTitleSuffix(u.displayLabel)}
                            </span>
                            <span
                              className={`block text-[10px] mt-0.5 ${
                                selected ? 'text-emerald-100' : 'text-[var(--app-muted)]'
                              }`}
                            >
                              {normalizeDepartmentName(u.department) || u.jobTitle || 'فريق العمل'}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-[var(--app-border)]">
                      <button
                        type="button"
                        onClick={() => setTaskWorkspaceModal({ taskId: modalTask.id, tab: 'execution' })}
                        className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        disabled={quickAssignBusy || quickAssignDraftIds.length === 0}
                        onClick={() => handleSaveQuickAssign(modalTask.id)}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[var(--app-accent)] disabled:opacity-50 text-white font-bold cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>{quickAssignBusy ? 'جاري الحفظ...' : 'حفظ التوزيع الآن'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete Task Confirmation Modal */}
      {deleteTaskTarget && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingTaskBusy && setDeleteTaskTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">
              {isSuperAdmin ? 'تأكيد الحذف النهائي للمهمة' : 'تأكيد إلغاء المهمة'}
            </h3>
            <p className="text-[var(--app-muted)] leading-relaxed">
              هل تريد {isSuperAdmin ? 'حذف' : 'إلغاء'} المهمة «
              <strong>{deleteTaskTarget.taskTitle}</strong>»؟
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingTaskBusy}
                onClick={() => setDeleteTaskTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                disabled={deletingTaskBusy}
                onClick={handleConfirmDeleteTask}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
              >
                {deletingTaskBusy ? 'جاري التنفيذ...' : isSuperAdmin ? 'حذف نهائي' : 'تأكيد الإلغاء'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Task to Future Projects Modal */}
      {moveFutureTaskTarget && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !moveFutureBusy && setMoveFutureTaskTarget(null)}
        >
          <form
            onSubmit={handleConfirmMoveTaskToFuture}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">نقل المهمة إلى المشاريع المستقبلية والأفكار</h3>
            <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
              {moveFutureTaskTarget.taskTitle}
            </div>
            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">المشروع المستقبلي</label>
              <select
                value={moveFutureGroup}
                onChange={(e) => setMoveFutureGroup(e.target.value as FutureProjectGroup)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
              >
                <option value="daro">منصة دارو (DARO)</option>
                <option value="wikala">منصة وكالة (WIKALA)</option>
                <option value="kuwait_subsidiary">الشركة المصرية الكويتية</option>
                <option value="future_ideas">أفكار ومشاريع مستقبلية عامة</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={moveFutureBusy}
                onClick={() => setMoveFutureTaskTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={moveFutureBusy}
                className="px-4 py-2 rounded-lg bg-purple-600 text-white font-bold cursor-pointer"
              >
                {moveFutureBusy ? 'جاري النقل...' : 'عزل ونقل للمشاريع المستقبلية'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
