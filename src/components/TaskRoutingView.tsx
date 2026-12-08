import React, { useEffect, useMemo, useState } from 'react';
import {
  Send,
  Search,
  CheckCircle2,
  Clock,
  Bell,
  Plus,
  UserCheck,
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
} from 'lucide-react';
import {
  getAppUsers,
  isSuperAdminAccount,
  loadAppUsersFromSupabase,
  normalizeDepartmentName,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import {
  answerArchiveQuestionApi,
  fetchArchiveQuestions,
  getTaskAssignmentsLocal,
  loadTaskAssignments,
  saveTaskAssignmentsBatch,
  submitTaskExecutionUpdate,
  subscribeLocalDataChanged,
  updateTaskAssignmentStatus,
  updateTaskChecklistItems,
  updateTaskDetails,
  splitTaskAssignmentApi,
} from '../lib/dataService';
import { getSavedDriveStructure } from '../lib/googleDriveService';
import { UNIFIED_TASK_STATUSES, normalizeUnifiedTaskStatus } from '../data/qbitOperationalSeeds';
import type {
  AppUserAccount,
  ArchiveActionType,
  ArchiveQuestionItem,
  TaskAssignmentRecord,
  TaskChecklistItem,
} from '../types/crm';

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

  // Expanded checklist state per task card + per-item result notes
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [updatingChecklistTaskId, setUpdatingChecklistTaskId] = useState<string | null>(null);
  const [itemNoteDrafts, setItemNoteDrafts] = useState<Record<string, string>>({});
  const [savedItemNoteKey, setSavedItemNoteKey] = useState<string | null>(null);

  // Full Inline Task Details Editor (Subject, category, note, dates, postpone, priority, assignees, checklist)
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
  const [executionOpenIds, setExecutionOpenIds] = useState<Record<string, boolean>>({});
  const [progressDrafts, setProgressDrafts] = useState<Record<string, number>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [blockerTaskId, setBlockerTaskId] = useState<string | null>(null);
  const [blockerReason, setBlockerReason] = useState('');
  const [savingExecTaskId, setSavingExecTaskId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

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

  const openInlineTaskEditor = (task: TaskAssignmentRecord) => {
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
      setSentBanner('تم حفظ جميع تعديلات المهمة (العنوان، المحتوى، الجدولة، التعيينات، والبنود) بنجاح.');
      setTimeout(() => setSentBanner(null), 4000);
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? err.message : 'تعذر حفظ تعديلات المهمة.');
      setTimeout(() => setErrorBanner(null), 5000);
    } finally {
      setSavingTaskEdit(false);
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

      {/* Quick Task Form */}
      {showCustomForm && canAdd && (
        <form onSubmit={handleCreateCustomTask} className="card-2027 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold">إسناد مهمة جديدة وإرسال تنبيه فوري</h4>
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
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-[var(--app-muted)]">
                    توجيه إلى ({assignToSuperAdminSelf ? 'المشرف العام شخصياً' : `${customAssigneeIds.length} مختار`})
                  </label>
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

                {!assignToSuperAdminSelf && (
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
          <div className="flex justify-end">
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

      {/* Search & Status Filter */}
      <div className="card-2027 p-3.5 flex flex-wrap items-center gap-2.5">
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

      {/* Task List */}
      <div className="card-2027 divide-y divide-[var(--app-border)]">
        {visibleInboxTasks.length === 0 ? (
          <div className="p-10 text-center space-y-2">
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
          visibleInboxTasks.map((a) => {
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
            const currentProgressDraft = progressDrafts[a.id] ?? progressPct;
            const isExpanded = Boolean(expandedTaskIds[a.id]);
            const isExecutionOpen = Boolean(executionOpenIds[a.id]);
            const isEditingThis = editingTaskId === a.id;
            const canToggleChecklist =
              canEdit ||
              canViewAllUsersTasks ||
              matchesAssignee(a, currentUser.id);
            const executionUpdates = Array.isArray(a.executionUpdates) ? a.executionUpdates : [];

            return (
              <div
                key={a.id}
                className={`p-4 space-y-3 hover:bg-[var(--app-surface-2)]/50 ${
                  isCancelled ? 'opacity-70' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                      <span className="font-bold text-[var(--app-accent)]">
                        {stripJobTitleSuffix(a.assigneeName)}
                      </span>
                      <span>·</span>
                      <span>{a.category}</span>
                      <span>·</span>
                      <span>أولوية: {a.priority}</span>
                      <span>·</span>
                      <span>من: {stripJobTitleSuffix(a.assignedBy)}</span>
                      {a.startDate && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px]">
                          <Calendar className="w-3 h-3" />
                          <span>البداية: {a.startDate}</span>
                        </span>
                      )}
                      {a.deferredUntil && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-mono text-[10px]">
                          <CalendarClock className="w-3 h-3" />
                          <span>مؤجلة إلى: {a.deferredUntil}</span>
                        </span>
                      )}
                      {isScheduledFuture && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 font-semibold text-[10px]">
                          <CalendarClock className="w-3 h-3" />
                          <span>مجدولة — تُفتح تلقائياً {effectiveStartDate}</span>
                        </span>
                      )}
                      {a.autoStartedAt && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold text-[10px]">
                          <Sparkles className="w-3 h-3" />
                          <span>فُتحت تلقائياً</span>
                        </span>
                      )}
                      {a.dueDate && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 font-mono text-[10px]">
                          <Calendar className="w-3 h-3" />
                          <span>الاستحقاق: {a.dueDate}</span>
                        </span>
                      )}
                      {a.assignedToSuperadmin && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold">
                          شخصية للمشرف العام
                        </span>
                      )}
                      {a.sourceArchiveId && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold">
                          <Archive className="w-3 h-3" />
                          <span>مرتبط بسجل سابق</span>
                        </span>
                      )}
                      {a.redefinedFromTaskId && (
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-700 dark:text-purple-300 font-semibold">
                          مرحلة منقولة / معاد تقسيمها
                        </span>
                      )}
                      {Number(a.reactivatedCount || 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
                          أعيد تفعيلها ×{a.reactivatedCount}
                        </span>
                      )}
                    </div>
                    <p className={`text-sm font-bold leading-snug ${isCancelled ? 'line-through' : ''}`}>
                      {a.taskTitle}
                    </p>
                    {a.notificationNote && (
                      <p className="text-xs text-[var(--app-muted)] whitespace-pre-line">{a.notificationNote}</p>
                    )}
                    <div className="flex items-center gap-2.5 max-w-md pt-0.5">
                      <div className="flex-1 h-1.5 rounded-full bg-[var(--app-border)] overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            progressPct === 100 ? 'bg-emerald-500' : 'bg-[var(--app-accent)]'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-[var(--app-text)]">
                        {progressPct}%
                        {checklist.length > 0 ? ` (${checklistDone}/${checklist.length})` : ''}
                      </span>
                    </div>
                    {a.assigneeResponseNote && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[11px]">
                        <MessageSquare className="w-3 h-3 text-[var(--app-accent)] shrink-0" />
                        <span className="font-semibold">آخر رد تنفيذي:</span>
                        <span className="text-[var(--app-muted)]">{a.assigneeResponseNote}</span>
                      </div>
                    )}
                    {isCancelled && a.cancellationReason && (
                      <p className="text-[11px] text-red-600 dark:text-red-400">
                        سبب الإلغاء: {a.cancellationReason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {canToggleChecklist && (
                      <button
                        type="button"
                        onClick={() =>
                          setExecutionOpenIds((prev) => ({
                            ...prev,
                            [a.id]: !prev[a.id],
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          isExecutionOpen
                            ? 'border-[var(--app-accent)] bg-[var(--app-accent)]/15 text-[var(--app-accent)]'
                            : 'border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)]'
                        }`}
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>
                          أدوات التنفيذ{executionUpdates.length > 0 ? ` (${executionUpdates.length})` : ''}
                        </span>
                      </button>
                    )}

                    {checklist.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTaskIds((prev) => ({
                            ...prev,
                            [a.id]: !prev[a.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                      >
                        <ListChecks className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                        <span>
                          بنود المراجعة ({checklistDone}/{checklist.length})
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    {checklist.length > 0 && canToggleChecklist && (
                      <button
                        type="button"
                        onClick={() => openSplitTaskModal(a)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300 hover:bg-purple-500/20 text-xs font-semibold cursor-pointer"
                        title="فصل ونقل بنود محددة إلى مهمة جديدة أو قائمة أخرى"
                      >
                        <GitBranch className="w-3.5 h-3.5" />
                        <span>تقسيم ونقل بنود</span>
                      </button>
                    )}

                    {(canEdit || canViewAllUsersTasks) && (
                      <button
                        type="button"
                        onClick={() =>
                          isEditingThis ? setEditingTaskId(null) : openInlineTaskEditor(a)
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          isEditingThis
                            ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white'
                            : 'border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)]'
                        }`}
                        title="تعديل عنوان ومحتوى المهمة والتواريخ والتأجيل والمسؤولين والبنود"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل / تأجيل</span>
                      </button>
                    )}

                    <select
                      value={currentStatus}
                      disabled={isScheduledFuture && !canViewAllUsersTasks}
                      onChange={(e) =>
                        handleStatusChange(a.id, e.target.value as TaskAssignmentRecord['status'])
                      }
                      title={
                        isScheduledFuture && !canViewAllUsersTasks
                          ? `تُفتح تلقائياً بتاريخ ${effectiveStartDate}`
                          : undefined
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold bg-[var(--app-surface)] disabled:opacity-60"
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

                    {isCancelled && (canEdit || isSuperAdmin) && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(a.id, 'لم يبدأ')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>إعادة تفعيل</span>
                      </button>
                    )}

                    {currentStatus === 'مكتمل' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : isCancelled ? (
                      <XCircle className="w-4 h-4 text-red-600" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-500" />
                    )}
                  </div>
                </div>

                {/* Employee Execution Tools Panel */}
                {isExecutionOpen && canToggleChecklist && (
                  <div className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] pb-2">
                      <span className="font-bold flex items-center gap-1.5 text-[var(--app-accent)]">
                        <Sliders className="w-3.5 h-3.5" />
                        <span>أدوات التنفيذ ومتابعة التقدم والردود</span>
                      </span>
                      {!isScheduledFuture || canViewAllUsersTasks ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={savingExecTaskId === a.id}
                            onClick={() => handleSaveProgressUpdate(a, 100)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>إتمام المهمة 100%</span>
                          </button>
                          <button
                            type="button"
                            disabled={savingExecTaskId === a.id}
                            onClick={() => {
                              setBlockerTaskId(blockerTaskId === a.id ? null : a.id);
                              setBlockerReason('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
                          >
                            <PauseCircle className="w-3.5 h-3.5" />
                            <span>تسجيل عائق وإيقاف مؤقت</span>
                          </button>
                        </div>
                      ) : null}
                    </div>

                    {isScheduledFuture && !canViewAllUsersTasks ? (
                      <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs">
                        هذه المهمة مجدولة وتُفتح للتنفيذ تلقائياً بتاريخ <strong>{effectiveStartDate}</strong> بتوقيت القاهرة، ولا يمكن بدء تنفيذها قبل الموعد المحدد من الإدارة.
                      </div>
                    ) : (
                      <>
                        {blockerTaskId === a.id && (
                          <div className="p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/5 flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={blockerReason}
                              onChange={(e) => setBlockerReason(e.target.value)}
                              placeholder="اذكر سبب الإيقاف أو العائق ليظهر للإدارة..."
                              className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                            />
                            <button
                              type="button"
                              disabled={savingExecTaskId === a.id}
                              onClick={() => handleSubmitBlocker(a)}
                              className="px-3 py-1.5 rounded bg-amber-600 text-white font-bold cursor-pointer"
                            >
                              تأكيد الإيقاف وتوثيق العائق
                            </button>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]/40 border border-[var(--app-border)] space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold">تحديث نسبة التنفيذ</span>
                              <span className="font-mono font-bold text-[var(--app-accent)]">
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
                                  [a.id]: Number(e.target.value),
                                }))
                              }
                              className="w-full accent-[var(--app-accent)] cursor-pointer"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1">
                                {[0, 25, 50, 75, 100].map((pct) => (
                                  <button
                                    key={pct}
                                    type="button"
                                    onClick={() =>
                                      setProgressDrafts((prev) => ({ ...prev, [a.id]: pct }))
                                    }
                                    className="px-2 py-0.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-[10px] font-mono cursor-pointer"
                                  >
                                    {pct}%
                                  </button>
                                ))}
                              </div>
                              <button
                                type="button"
                                disabled={savingExecTaskId === a.id}
                                onClick={() => handleSaveProgressUpdate(a, currentProgressDraft)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--app-accent)] text-white text-[11px] font-bold cursor-pointer"
                              >
                                <Save className="w-3 h-3" />
                                <span>حفظ النسبة</span>
                              </button>
                            </div>
                          </div>

                          <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]/40 border border-[var(--app-border)] space-y-2">
                            <label className="block font-semibold">
                              رد المسؤول وتوثيق مستجدات التنفيذ
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={replyDrafts[a.id] || ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [a.id]: e.target.value }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handlePostExecutionReply(a);
                                  }
                                }}
                                placeholder="اكتب ملخص ما تم تنفيذه أو استفسارك..."
                                className="flex-1 px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                              />
                              <button
                                type="button"
                                disabled={savingExecTaskId === a.id || !(replyDrafts[a.id] || '').trim()}
                                onClick={() => handlePostExecutionReply(a)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[var(--app-accent)] disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                <span>إرسال الرد</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {executionUpdates.length > 0 && (
                          <div className="space-y-1.5 pt-1 border-t border-[var(--app-border)]">
                            <span className="block text-[11px] font-bold text-[var(--app-muted)]">
                              سجل ردود ومتابعة التنفيذ ({executionUpdates.length})
                            </span>
                            <div className="space-y-1 max-h-40 overflow-y-auto">
                              {executionUpdates.map((upd) => (
                                <div
                                  key={upd.id}
                                  className="px-2.5 py-1.5 rounded bg-[var(--app-surface-2)]/60 border border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2 text-[11px]"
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
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Full Admin Task & Checklist Editor */}
                {isEditingThis && (
                  <div className="p-3.5 rounded-xl border border-[var(--app-accent)]/40 bg-[var(--app-surface)] space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-2">
                      <span className="font-bold text-[var(--app-text)]">
                        تحرير المهمة بالكامل (العنوان، المحتوى، الجدولة والتأجيل، المسؤولين، وبنود المراجعة)
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingTaskId(null)}
                        className="text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                      >
                        إغلاق
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                          عنوان المهمة (Subject)
                        </label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                          القسم / التصنيف
                        </label>
                        <input
                          type="text"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                          الأولوية
                        </label>
                        <select
                          value={editPriority}
                          onChange={(e) =>
                            setEditPriority(e.target.value as TaskAssignmentRecord['priority'])
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        >
                          <option value="حرجة">حرجة</option>
                          <option value="عالية">عالية</option>
                          <option value="متوسطة">متوسطة</option>
                        </select>
                      </div>
                      <div className="md:col-span-4">
                        <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                          تفاصيل ومضمون المهمة
                        </label>
                        <textarea
                          rows={2}
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                          تاريخ البدء التلقائي (تُفتح تلقائياً)
                        </label>
                        <input
                          type="date"
                          value={editStartDate}
                          onChange={(e) => setEditStartDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10px] font-semibold text-[var(--app-muted)]">
                            تأجيل المهمة حتى تاريخ
                          </label>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditDeferredUntil(addDaysToIsoClient(editDeferredUntil, 3))}
                              className="px-1.5 py-0.5 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[9px] cursor-pointer"
                            >
                              +3 أيام
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditDeferredUntil(addDaysToIsoClient(editDeferredUntil, 7))}
                              className="px-1.5 py-0.5 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[9px] cursor-pointer"
                            >
                              +7 أيام
                            </button>
                            {editDeferredUntil && (
                              <button
                                type="button"
                                onClick={() => setEditDeferredUntil('')}
                                className="px-1.5 py-0.5 rounded text-rose-500 text-[9px] cursor-pointer"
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
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                          موعد التسليم (Due Date)
                        </label>
                        <input
                          type="date"
                          value={editDueDate}
                          onChange={(e) => setEditDueDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                      </div>
                    </div>

                    {canViewAllUsersTasks && (
                      <div className="space-y-1">
                        <span className="block text-[10px] font-semibold text-[var(--app-muted)]">
                          إعادة التعيين والمسؤولون عن المهمة ({editAssigneeIds.length})
                        </span>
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
                                className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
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
                    <div className="space-y-2 pt-2 border-t border-[var(--app-border)]">
                      <span className="block text-[10px] font-semibold text-[var(--app-muted)]">
                        بنود المراجعة والتنفيذ داخل المهمة ({editChecklistItems.length})
                      </span>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {editChecklistItems.map((chk, idx) => (
                          <div key={chk.id} className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-[var(--app-muted)] w-6">
                              #{idx + 1}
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
                              className="flex-1 px-2.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditChecklistItems((prev) => prev.filter((x) => x.id !== chk.id))
                              }
                              className="p-1 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer"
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
                          className="flex-1 px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة بند</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingTaskId(null)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        disabled={savingTaskEdit || editAssigneeIds.length === 0 || !editTitle.trim()}
                        onClick={() => handleSaveInlineTaskEdit(a.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] disabled:opacity-45 text-white font-bold cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingTaskEdit ? 'جاري الحفظ...' : 'حفظ جميع التعديلات'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {checklist.length > 0 && isExpanded && (
                  <div className="mr-1 sm:mr-3 p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[var(--app-muted)] pb-1.5 border-b border-[var(--app-border)]">
                      <span className="font-bold text-[var(--app-text)]">
                        قائمة البنود المدمجة داخل المهمة ({checklistDone} مكتمل من {checklist.length} · {progressPct}%)
                      </span>
                      {updatingChecklistTaskId === a.id && <span>جاري الحفظ...</span>}
                    </div>
                    <div className="space-y-2 pt-1">
                      {checklist.map((item) => {
                        const draftKey = `${a.id}::${item.id}`;
                        const noteValue =
                          itemNoteDrafts[draftKey] !== undefined
                            ? itemNoteDrafts[draftKey]
                            : String(item.resultNote || '');
                        const noteDirty = noteValue.trim() !== String(item.resultNote || '').trim();
                        const noteJustSaved = savedItemNoteKey === draftKey;

                        return (
                          <div
                            key={item.id}
                            className={`p-2.5 rounded-lg border text-xs space-y-2 transition-colors ${
                              item.done
                                ? 'border-emerald-500/30 bg-emerald-500/5'
                                : 'border-[var(--app-border)] bg-[var(--app-surface-2)]/40'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <input
                                type="checkbox"
                                checked={item.done}
                                disabled={!canToggleChecklist}
                                onChange={() => handleToggleChecklistItem(a, item.id)}
                                className="mt-0.5 rounded accent-[var(--app-accent)] shrink-0 cursor-pointer"
                              />
                              <div
                                onClick={() => canToggleChecklist && handleToggleChecklistItem(a, item.id)}
                                className={`flex-1 space-y-1 ${canToggleChecklist ? 'cursor-pointer' : ''}`}
                              >
                                <span
                                  className={`block leading-relaxed ${
                                    item.done
                                      ? 'line-through text-[var(--app-muted)]'
                                      : 'text-[var(--app-text)] font-medium'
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

                            {/* Result / Test Note Row */}
                            <div className="flex items-center gap-1.5 pr-6">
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
                                    handleSaveChecklistItemNote(a, item.id);
                                  }
                                }}
                                placeholder="أضف نتيجة التنفيذ أو الاختبار (مثال: تمت التجربة وتعمل بنسبة 100%)..."
                                className="flex-1 px-2.5 py-1 rounded border border-[var(--app-border)] text-[11px] bg-[var(--app-surface)]"
                              />
                              {canToggleChecklist && (
                                <button
                                  type="button"
                                  disabled={!noteDirty && !noteJustSaved}
                                  onClick={() => handleSaveChecklistItemNote(a, item.id)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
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
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Split Task / Move Checklist Items Modal */}
      {splitSourceTask && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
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
    </div>
  );
};
