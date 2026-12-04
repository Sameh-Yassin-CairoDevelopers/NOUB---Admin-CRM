import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  Edit3,
  Eye,
  FileCode2,
  FileText,
  LayoutGrid,
  Paperclip,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type { MasterRegistryAttachment, MasterRegistryItem } from '../data/masterRegistry';
import {
  getAppUsers,
  normalizeDepartmentName,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import {
  bulkMarkRegistryAsCompanyInfo,
  deleteCompanyInfoEntry,
  dismissRegistryItemFromQueue,
  getCompanyInfoRegistryLocal,
  getMasterRegistryLocal,
  loadMasterRegistryItems,
  markRegistryItemAsCompanyInfo,
  purgeRegistryItemPermanently,
  restoreCompanyInfoToRegistry,
  saveDocument,
  saveTaskAssignmentsBatch,
  subscribeLocalDataChanged,
  updateMasterRegistryItem,
  type CompanyInfoEntry,
} from '../lib/dataService';
import { exportRowsToCsv } from '../lib/supabase';
import type { AppUserAccount, DocumentItem, TaskAssignmentRecord } from '../types/crm';
import { RowInspectorModal } from './RowInspectorModal';

interface MasterRegistryViewProps {
  canExport?: boolean;
  canEdit?: boolean;
  actorName?: string;
  currentUser?: AppUserAccount;
  onAssignmentsChanged?: (assignments: TaskAssignmentRecord[]) => void;
  refreshTick?: number;
}

const QUICK_STATUS_PRESETS = [
  'تم تعديله',
  'تم التنفيذ والحصر',
  'جاري المتابعة',
  'معتمد ومستمر',
];

function formatFileSizeEn(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadTextBlob(fileName: string, content: string, mime: string): void {
  const blob = new Blob([`\uFEFF${content}`], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const MasterRegistryView: React.FC<MasterRegistryViewProps> = ({
  canExport = true,
  canEdit = true,
  actorName = 'النظام',
  currentUser,
  onAssignmentsChanged,
  refreshTick = 0,
}) => {
  const cleanActorName = stripJobTitleSuffix(currentUser?.displayLabel || actorName);

  const [activeTab, setActiveTab] = useState<'queue' | 'company_seeds'>('queue');
  const [items, setItems] = useState<MasterRegistryItem[]>(() => getMasterRegistryLocal());
  const [companyInfoList, setCompanyInfoList] = useState<CompanyInfoEntry[]>(() =>
    getCompanyInfoRegistryLocal()
  );

  // Filters & view state
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [limit, setLimit] = useState(60);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [selectedRow, setSelectedRow] = useState<MasterRegistryItem | null>(null);

  // Inline feedback & confirmations (never window.alert / window.confirm)
  const [actionBanner, setActionBanner] = useState<{
    tone: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmBulkSeeds, setConfirmBulkSeeds] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [copiedSeeds, setCopiedSeeds] = useState(false);

  // Convert-to-Task Modal State
  const [taskModalItem, setTaskModalItem] = useState<MasterRegistryItem | null>(null);
  const [taskTitleDraft, setTaskTitleDraft] = useState('');
  const [taskCategoryDraft, setTaskCategoryDraft] = useState('');
  const [taskAssigneeIds, setTaskAssigneeIds] = useState<string[]>([]);
  const [taskPriority, setTaskPriority] = useState<TaskAssignmentRecord['priority']>('عالية');
  const [taskNote, setTaskNote] = useState('');
  const [submittingTask, setSubmittingTask] = useState(false);

  // Edit + Attachments Modal State
  const [editModalItem, setEditModalItem] = useState<MasterRegistryItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editKind, setEditKind] = useState('');
  const [editOwners, setEditOwners] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editResolutionNote, setEditResolutionNote] = useState('');
  const [editAttachments, setEditAttachments] = useState<MasterRegistryAttachment[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Company Profile Seeds Filter
  const [seedsSearch, setSeedsSearch] = useState('');
  const [seedsCategoryFilter, setSeedsCategoryFilter] = useState('all');

  const users = useMemo(() => getAppUsers().filter((u) => u.active), []);

  const flashBanner = (tone: 'success' | 'info' | 'error', text: string) => {
    setActionBanner({ tone, text });
    window.setTimeout(() => {
      setActionBanner((cur) => (cur?.text === text ? null : cur));
    }, 4500);
  };

  useEffect(() => {
    let mounted = true;
    loadMasterRegistryItems().then((loaded) => {
      if (mounted) {
        setItems(loaded);
        setCompanyInfoList(getCompanyInfoRegistryLocal());
      }
    });
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  useEffect(() => {
    return subscribeLocalDataChanged((tbl) => {
      if (tbl === 'master_registry' || tbl === '*') {
        setItems(getMasterRegistryLocal());
      }
      if (tbl === 'company_info_registry' || tbl === '*') {
        setCompanyInfoList(getCompanyInfoRegistryLocal());
      }
    });
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(items.map((r) => r.category))),
    [items]
  );

  const kinds = useMemo(() => Array.from(new Set(items.map((r) => r.kind))), [items]);

  const foundationalCandidates = useMemo(
    () =>
      items.filter(
        (r) =>
          r.kind === 'معلومة تأسيسية' ||
          r.kind === 'معلومة قيادية' ||
          r.kind === 'معلومة' ||
          r.kind === 'معلومة هيكلية'
      ),
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (kindFilter !== 'all' && r.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        String(r.id).includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.kind.toLowerCase().includes(q) ||
        r.owners.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q) ||
        (r.resolutionNote || '').toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, kindFilter]);

  const visibleRows = useMemo(() => filtered.slice(0, limit), [filtered, limit]);

  // Company Info Seeds grouping
  const seedsCategories = useMemo(
    () => Array.from(new Set(companyInfoList.map((e) => e.category))),
    [companyInfoList]
  );

  const filteredSeeds = useMemo(() => {
    const q = seedsSearch.trim().toLowerCase();
    return companyInfoList.filter((entry) => {
      if (seedsCategoryFilter !== 'all' && entry.category !== seedsCategoryFilter) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        (entry.owners || '').toLowerCase().includes(q) ||
        entry.sourceId.toLowerCase().includes(q)
      );
    });
  }, [companyInfoList, seedsSearch, seedsCategoryFilter]);

  const groupedSeeds = useMemo(() => {
    const map = new Map<string, CompanyInfoEntry[]>();
    filteredSeeds.forEach((entry) => {
      const cat = entry.category || 'معلومات عامة';
      const list = map.get(cat) || [];
      list.push(entry);
      map.set(cat, list);
    });
    return Array.from(map.entries());
  }, [filteredSeeds]);

  // --- Handlers ---

  const openConvertToTaskModal = (row: MasterRegistryItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setTaskModalItem(row);
    setTaskTitleDraft(row.title);
    setTaskCategoryDraft(row.category);
    setTaskPriority('عالية');
    setTaskNote('');
    // Default select matching owners if recognized, otherwise currentUser or first active user
    const matched = users
      .filter((u) => {
        const clean = stripJobTitleSuffix(u.displayLabel);
        const firstToken = clean.split(' ')[0];
        return (
          row.owners.includes(clean) ||
          (firstToken.length >= 3 && row.owners.includes(firstToken))
        );
      })
      .map((u) => u.id);
    if (matched.length > 0) {
      setTaskAssigneeIds(matched);
    } else if (currentUser) {
      setTaskAssigneeIds([currentUser.id]);
    } else if (users.length > 0) {
      setTaskAssigneeIds([users[0].id]);
    }
  };

  const toggleTaskAssignee = (uid: string) => {
    setTaskAssigneeIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleConfirmConvertToTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModalItem || taskAssigneeIds.length === 0 || !taskTitleDraft.trim()) return;
    const targetUsers = users.filter((u) => taskAssigneeIds.includes(u.id));
    if (targetUsers.length === 0) return;

    setSubmittingTask(true);
    try {
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      const newRecords: TaskAssignmentRecord[] = targetUsers.map((targetUser, idx) => ({
        id: `assign-${taskModalItem.id}-${targetUser.id}-${nowMs}-${idx}`,
        sourceRegistryId: taskModalItem.id,
        taskTitle: taskTitleDraft.trim(),
        category: taskCategoryDraft.trim() || taskModalItem.category,
        assigneeUserId: targetUser.id,
        assigneeName: stripJobTitleSuffix(targetUser.displayLabel),
        assignedBy: cleanActorName,
        priority: taskPriority,
        status: 'لم يبدأ',
        notificationNote:
          taskNote.trim() ||
          `تم تحويل البند المرجعي #${taskModalItem.id} إلى مهمة بواسطة ${cleanActorName}.`,
        createdAt: now,
        updatedAt: now,
      }));

      const nextAssignments = await saveTaskAssignmentsBatch(newRecords);
      onAssignmentsChanged?.(nextAssignments);

      // Remove from active Reference Registry WITHOUT deleting the newly created task!
      const nextRegistry = await dismissRegistryItemFromQueue(taskModalItem.id, {
        keepLinkedTasks: true,
        reason: 'converted_to_task',
        actorName: cleanActorName,
        note: `تحول إلى مهمة لـ: ${targetUsers.map((u) => stripJobTitleSuffix(u.displayLabel)).join('، ')}`,
      });
      setItems(nextRegistry);
      if (selectedRow?.id === taskModalItem.id) setSelectedRow(null);

      const names = targetUsers.map((u) => stripJobTitleSuffix(u.displayLabel)).join('، ');
      flashBanner(
        'success',
        `تم تحويل البند #${taskModalItem.id} إلى مهمة موجّهة إلى (${names}) وإزالته من السجل المرجعي.`
      );
      setTaskModalItem(null);
    } finally {
      setSubmittingTask(false);
    }
  };

  const handleConfirmToCompanySeeds = async (row: MasterRegistryItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setBusyId(row.id);
    try {
      const next = await markRegistryItemAsCompanyInfo(row, cleanActorName);
      setItems(next);
      setCompanyInfoList(getCompanyInfoRegistryLocal());
      if (selectedRow?.id === row.id) setSelectedRow(null);
      flashBanner(
        'success',
        `تم تأكيد البند #${row.id} وإضافته إلى ملف «تعريف عن الشركة (Seeds)» وإزالته من السجل المرجعي.`
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkConfirmFoundational = async () => {
    if (foundationalCandidates.length === 0) return;
    const count = foundationalCandidates.length;
    const next = await bulkMarkRegistryAsCompanyInfo(foundationalCandidates, cleanActorName);
    setItems(next);
    setCompanyInfoList(getCompanyInfoRegistryLocal());
    setConfirmBulkSeeds(false);
    flashBanner(
      'success',
      `تم تأكيد وترحيل ${count} بنداً تأسيسياً إلى ملف «تعريف عن الشركة (Seeds)».`
    );
  };

  const handlePurgeCancelled = async (row: MasterRegistryItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setBusyId(row.id);
    try {
      const next = await purgeRegistryItemPermanently(row.id);
      setItems(next);
      setConfirmDeleteId(null);
      if (selectedRow?.id === row.id) setSelectedRow(null);
      flashBanner('info', `تم إلغاء وحذف البند #${row.id} نهائياً من السجل المرجعي.`);
    } finally {
      setBusyId(null);
    }
  };

  const openEditModal = (row: MasterRegistryItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditModalItem(row);
    setEditTitle(row.title);
    setEditCategory(row.category);
    setEditKind(row.kind);
    setEditOwners(row.owners);
    setEditStatus(row.status);
    setEditResolutionNote(row.resolutionNote || '');
    setEditAttachments(row.attachments || []);
  };

  const handleAttachFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !editModalItem) return;
    setUploadingFiles(true);
    try {
      const now = new Date().toISOString();
      const dept = normalizeDepartmentName(currentUser?.department) || 'الإدارة التنفيذية';
      const newAtts: MasterRegistryAttachment[] = [];

      for (const file of Array.from(files)) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });

        const docId = `doc-reg-${editModalItem.id}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)}`;
        const sizeLabel = formatFileSizeEn(file.size);
        const docItem: DocumentItem = {
          id: docId,
          docCode: `REG-${editModalItem.id}`,
          title: `مرفق البند المرجعي #${editModalItem.id} — ${file.name}`,
          category: 'مذكرة داخلية',
          department: dept,
          linkedEntityType: 'task',
          linkedEntityRef: `السجل المرجعي #${editModalItem.id}`,
          confidentiality: 'عام داخلي',
          version: 1,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          fileSizeLabel: sizeLabel,
          contentPreview: editTitle.slice(0, 180),
          dataUrl: dataUrl || undefined,
          uploadedBy: cleanActorName,
          uploadedAt: now,
          updatedAt: now,
          archived: false,
          accessLog: [
            {
              id: `dlog-${Date.now()}`,
              actorName: cleanActorName,
              action: 'رفع',
              at: now,
            },
          ],
        };
        await saveDocument(docItem);
        newAtts.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          docId,
          fileName: file.name,
          fileSizeLabel: sizeLabel,
          mimeType: file.type || 'application/octet-stream',
          uploadedAt: now,
        });
      }

      setEditAttachments((prev) => [...prev, ...newAtts]);
      flashBanner('info', `تم إرفاق ${newAtts.length} ملف بنجاح وحفظه في مركز الوثائق.`);
    } finally {
      setUploadingFiles(false);
      e.target.value = '';
    }
  };

  const handleSaveEdit = async (closeAndDismiss: boolean) => {
    if (!editModalItem || !editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const updatedList = await updateMasterRegistryItem(
        editModalItem.id,
        {
          title: editTitle.trim(),
          category: editCategory.trim() || editModalItem.category,
          kind: editKind.trim() || editModalItem.kind,
          owners: editOwners.trim(),
          status: editStatus.trim() || 'تم تعديله',
          resolutionNote: editResolutionNote.trim(),
          attachments: editAttachments,
        },
        cleanActorName
      );

      if (closeAndDismiss) {
        const finalRegistry = await dismissRegistryItemFromQueue(editModalItem.id, {
          keepLinkedTasks: true,
          reason: 'modified_closed',
          actorName: cleanActorName,
          note: editResolutionNote.trim() || 'تم التعديل وإغلاق البند من السجل المرجعي',
        });
        setItems(finalRegistry);
        if (selectedRow?.id === editModalItem.id) setSelectedRow(null);
        flashBanner(
          'success',
          `تم تعديل البند #${editModalItem.id} وحفظ المرفقات (${editAttachments.length}) ثم إزالته من السجل المرجعي.`
        );
      } else {
        setItems(updatedList);
        if (selectedRow?.id === editModalItem.id) {
          setSelectedRow(updatedList.find((x) => x.id === editModalItem.id) || null);
        }
        flashBanner('success', `تم حفظ التعديلات والمرفقات على البند #${editModalItem.id}.`);
      }
      setEditModalItem(null);
    } finally {
      setSavingEdit(false);
    }
  };

  // --- Exports & Seeds Document Builders ---

  const handleExportRegistryCsv = () => {
    exportRowsToCsv(
      `noub-master-registry-${items.length}`,
      ['م', 'التصنيف', 'البيان / المهمة / الفكرة', 'نوع البند', 'الأطراف المشاركة', 'الحالة', 'ملاحظة المعالجة', 'المرفقات'],
      filtered.map((r) => [
        r.id,
        r.category,
        r.title,
        r.kind,
        r.owners,
        r.status,
        r.resolutionNote || '',
        (r.attachments || []).map((a) => a.fileName).join(' | '),
      ])
    );
  };

  const buildSeedsMarkdown = () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const lines: string[] = [
      '# ملف تعريف عام عن الشركة — Seeds (NOUB-CRM / شركة مشاوير للمنصات الرقمية)',
      `تاريخ التصدير: ${dateStr} | عدد البنود المؤكدة: ${companyInfoList.length}`,
      '',
    ];
    groupedSeeds.forEach(([cat, entries]) => {
      lines.push(`## ${cat} (${entries.length})`);
      entries.forEach((e, idx) => {
        const ownersPart = e.owners ? ` — [المسؤول: ${e.owners}]` : '';
        lines.push(`${idx + 1}. ${e.title}${ownersPart} (مرجع #${e.sourceId})`);
      });
      lines.push('');
    });
    return lines.join('\n');
  };

  const buildSeedsPlainText = () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const lines: string[] = [
      'ملف تعريف عام عن الشركة — Seeds',
      `شركة مشاوير للمنصات الرقمية (4B / WIKALA / DARO) — ${dateStr}`,
      `إجمالي البنود المعتمدة: ${companyInfoList.length}`,
      '============================================================',
      '',
    ];
    groupedSeeds.forEach(([cat, entries]) => {
      lines.push(`[ ${cat} ] (${entries.length})`);
      lines.push('------------------------------------------------------------');
      entries.forEach((e, idx) => {
        lines.push(`${idx + 1}- ${e.title}`);
        if (e.owners) lines.push(`   المسؤولون: ${e.owners}`);
        lines.push(`   تاريخ التأكيد: ${e.markedAt.slice(0, 10)} | بواسطة: ${e.markedBy}`);
      });
      lines.push('');
    });
    return lines.join('\n');
  };

  const handleCopyAllSeeds = () => {
    const txt = buildSeedsPlainText();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(txt).catch(() => {});
    }
    setCopiedSeeds(true);
    window.setTimeout(() => setCopiedSeeds(false), 2000);
  };

  const handleRestoreSeed = async (entry: CompanyInfoEntry) => {
    const res = await restoreCompanyInfoToRegistry(entry);
    setItems(res.registry);
    setCompanyInfoList(res.companyInfo);
    flashBanner('info', `تمت إعادة البند #${entry.sourceId} إلى قائمة معالجة السجل المرجعي.`);
  };

  const handleDeleteSeed = (entry: CompanyInfoEntry) => {
    const next = deleteCompanyInfoEntry(entry.id);
    setCompanyInfoList(next);
    flashBanner('info', 'تم حذف السطر من ملف تعريف الشركة (Seeds).');
  };

  return (
    <div className="space-y-4">
      {/* Top Tabs & Summary Strip */}
      <div className="card-2027 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="ui-tab-bar">
            <button
              type="button"
              onClick={() => setActiveTab('queue')}
              className={`ui-tab-btn ${activeTab === 'queue' ? 'ui-tab-btn-active' : ''}`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>بنود السجل المرجعي للمعالجة</span>
              <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 text-[11px]">
                {items.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('company_seeds')}
              className={`ui-tab-btn ${activeTab === 'company_seeds' ? 'ui-tab-btn-active' : ''}`}
            >
              <Building2 className="w-4 h-4" />
              <span>ملف تعريف عن الشركة (Seeds)</span>
              <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 text-[11px]">
                {companyInfoList.length}
              </span>
            </button>
          </div>

          <div className="text-xs text-[var(--app-muted)]">
            {activeTab === 'queue' ? (
              <span>
                حوّل البند لمهمة أو أكّده في ملف الشركة أو عدّله أو احذفه — كل بند معالَج يُزال تلقائياً من هنا
              </span>
            ) : (
              <span>
                يجمع كل المعلومات والحقائق المؤسسية المؤكدة جاهزة للتحميل كملف Seeds نصي أو Markdown أو Excel
              </span>
            )}
          </div>
        </div>

        {/* Inline Action Banner */}
        {actionBanner && (
          <div
            className={`px-3.5 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
              actionBanner.tone === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
                : actionBanner.tone === 'error'
                  ? 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-300'
                  : 'bg-sky-500/10 border-sky-500/40 text-sky-800 dark:text-sky-200'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{actionBanner.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setActionBanner(null)}
              className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: TRIAGE QUEUE */}
      {activeTab === 'queue' && (
        <>
          {/* Foundational Quick-Clean Helper + Filters Toolbar */}
          <div className="card-2027 p-4 space-y-3">
            {canEdit && foundationalCandidates.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-[var(--app-text)]">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    يوجد <b className="font-mono tabular-nums">{foundationalCandidates.length}</b> بنداً مصنفاً كـ
                    (معلومة تأسيسية / قيادية / هيكلية) يمكن ترحيلها دفعة واحدة إلى ملف تعريف الشركة (Seeds).
                  </span>
                </div>
                {confirmBulkSeeds ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleBulkConfirmFoundational}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                    >
                      تأكيد الترحيل ({foundationalCandidates.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkSeeds(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-text)] cursor-pointer"
                    >
                      تراجع
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmBulkSeeds(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>ترحيل المعلومات التأسيسية لملف الشركة</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <Search className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    aria-label="بحث في السجل المرجعي"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={`بحث في ${items.length} بنداً متبقياً...`}
                    className="w-full pr-9 pl-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                  />
                </div>

                <select
                  aria-label="تصفية حسب التصنيف"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setLimit(100);
                  }}
                  className="px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] max-w-[210px]"
                >
                  <option value="all">كل التصنيفات ({categories.length})</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="تصفية حسب نوع البند"
                  value={kindFilter}
                  onChange={(e) => setKindFilter(e.target.value)}
                  className="px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] max-w-[180px]"
                >
                  <option value="all">كل أنواع البنود ({kinds.length})</option>
                  {kinds.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="ui-tab-bar">
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    className={`ui-tab-btn ${viewMode === 'cards' ? 'ui-tab-btn-active' : ''}`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>بطاقات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`ui-tab-btn ${viewMode === 'table' ? 'ui-tab-btn-active' : ''}`}
                  >
                    <Table2 className="w-3.5 h-3.5" />
                    <span>جدول</span>
                  </button>
                </div>

                {canExport && items.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportRegistryCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] rounded-lg cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                    <span>تصدير Excel ({filtered.length})</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Empty Registry Celebration State */}
          {items.length === 0 ? (
            <div className="card-2027 p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[var(--app-text)]">
                السجل المرجعي نظيف بالكامل — تمت معالجة جميع البنود!
              </h3>
              <p className="text-xs text-[var(--app-muted)] max-w-lg mx-auto leading-relaxed">
                تم تحويل القرارات المطلوبة إلى مهام تنفيذية، وترحيل الحقائق المؤسسية إلى ملف تعريف الشركة (Seeds)، وحذف البنود الملغاة.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('company_seeds')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <Building2 className="w-4 h-4" />
                <span>فتح ملف تعريف عن الشركة ({companyInfoList.length})</span>
              </button>
            </div>
          ) : viewMode === 'cards' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {visibleRows.map((row) => {
                  const attCount = row.attachments?.length || 0;
                  return (
                    <div
                      key={row.id}
                      onClick={() => setSelectedRow(row)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedRow(row);
                      }}
                      className="card-2027-interactive p-4 text-right flex flex-col justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-2 w-full">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono tabular-nums font-bold text-[var(--app-accent)]">
                            #{row.id} · {row.category}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[var(--app-surface-2)] text-[var(--app-muted)] font-semibold text-[10px]">
                            {row.kind}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-[var(--app-text)] leading-snug line-clamp-3">
                          {row.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                          <span>الأطراف: {row.owners || '—'}</span>
                          <span>·</span>
                          <span className="font-semibold text-[var(--app-text)]">{row.status}</span>
                          {attCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-cyan-700 dark:text-cyan-300 font-mono">
                              <Paperclip className="w-3 h-3" />
                              {attCount}
                            </span>
                          )}
                        </div>
                      </div>

                      {canEdit && (
                        <div
                          className="pt-2.5 border-t border-[var(--app-border)] flex flex-wrap items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={(e) => openConvertToTaskModal(row, e)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--app-accent)] hover:opacity-90 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>تحويل لمهمة</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={(e) => handleConfirmToCompanySeeds(row, e)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <Building2 className="w-3 h-3" />
                            <span>تأكيد ← الشركة</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={(e) => openEditModal(row, e)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] text-[11px] font-semibold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>تعديل</span>
                          </button>

                          {confirmDeleteId === row.id ? (
                            <div className="inline-flex items-center gap-1 mr-auto">
                              <button
                                type="button"
                                disabled={busyId === row.id}
                                onClick={(e) => handlePurgeCancelled(row, e)}
                                className="px-2 py-1 rounded bg-red-600 text-white text-[10px] font-bold cursor-pointer"
                              >
                                تأكيد الحذف
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteId(null);
                                }}
                                className="px-1.5 py-1 rounded border border-[var(--app-border)] text-[10px] cursor-pointer"
                              >
                                لا
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteId(row.id);
                              }}
                              title="إلغاء وحذف البند نهائياً"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-red-600 hover:bg-red-500/10 text-[11px] font-semibold cursor-pointer mr-auto"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>حذف</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="card-2027 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--app-muted)]">
                <span>
                  معروض <b className="font-mono tabular-nums text-[var(--app-text)]">{visibleRows.length}</b> من{' '}
                  <b className="font-mono tabular-nums text-[var(--app-text)]">{filtered.length}</b> بند
                </span>
                {visibleRows.length < filtered.length && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLimit((l) => l + 100)}
                      className="px-3 py-1.5 bg-[var(--app-surface)] border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] font-semibold rounded-md cursor-pointer"
                    >
                      عرض 100 إضافية
                    </button>
                    <button
                      type="button"
                      onClick={() => setLimit(filtered.length)}
                      className="px-3 py-1.5 bg-[var(--app-accent)] text-white font-semibold rounded-md cursor-pointer"
                    >
                      عرض الكل ({filtered.length})
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="card-2027 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full ui-table-compact border-collapse">
                  <thead>
                    <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                      <th className="text-right font-bold w-12">م</th>
                      <th className="text-right font-bold">التصنيف</th>
                      <th className="text-right font-bold">البيان / القرار / المهمة</th>
                      <th className="text-right font-bold">النوع</th>
                      <th className="text-right font-bold">الأطراف</th>
                      <th className="text-right font-bold">الحالة</th>
                      <th className="text-right font-bold min-w-[290px]">إجراء سريع (تحويل / تأكيد / تعديل / حذف)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {visibleRows.map((row, idx) => {
                      const attCount = row.attachments?.length || 0;
                      return (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedRow(row)}
                          className={`cursor-pointer transition-colors hover:bg-[var(--app-surface-2)] ${
                            idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''
                          }`}
                        >
                          <td className="font-mono tabular-nums font-bold text-[var(--app-muted)]">
                            {row.id}
                          </td>
                          <td
                            className="font-semibold text-[var(--app-accent)] max-w-[130px] truncate"
                            title={row.category}
                          >
                            {row.category}
                          </td>
                          <td
                            className="text-[var(--app-text)] font-medium max-w-[320px]"
                            title={row.title}
                          >
                            <div className="line-clamp-2 leading-snug">{row.title}</div>
                            {(row.resolutionNote || attCount > 0) && (
                              <div className="mt-1 flex items-center gap-2 text-[10px] text-[var(--app-muted)]">
                                {attCount > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-cyan-700 dark:text-cyan-300 font-mono">
                                    <Paperclip className="w-3 h-3" />
                                    {attCount} مرفق
                                  </span>
                                )}
                                {row.resolutionNote && (
                                  <span className="truncate max-w-[220px]">{row.resolutionNote}</span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="text-[var(--app-muted)] max-w-[110px] truncate" title={row.kind}>
                            {row.kind}
                          </td>
                          <td className="text-[var(--app-text)] max-w-[140px] truncate" title={row.owners}>
                            {row.owners || '—'}
                          </td>
                          <td className="font-semibold text-[var(--app-text)] whitespace-nowrap">
                            {row.status}
                          </td>
                          <td onClick={(e) => e.stopPropagation()}>
                            {canEdit ? (
                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  disabled={busyId === row.id}
                                  onClick={(e) => openConvertToTaskModal(row, e)}
                                  title="تحويل إلى مهمة وتوجيهها وإزالته من السجل"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--app-accent)] hover:opacity-90 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>لمهمة</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={busyId === row.id}
                                  onClick={(e) => handleConfirmToCompanySeeds(row, e)}
                                  title="تأكيد وإضافة إلى ملف تعريف الشركة (Seeds)"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  <Building2 className="w-3 h-3" />
                                  <span>للشركة</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={busyId === row.id}
                                  onClick={(e) => openEditModal(row, e)}
                                  title="تعديل البند وإرفاق ملف"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>تعديل</span>
                                </button>

                                {confirmDeleteId === row.id ? (
                                  <span className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={busyId === row.id}
                                      onClick={(e) => handlePurgeCancelled(row, e)}
                                      className="px-2 py-1 rounded bg-red-600 text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
                                    >
                                      تأكيد
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setConfirmDeleteId(null);
                                      }}
                                      className="px-1.5 py-1 rounded border border-[var(--app-border)] text-[10px] cursor-pointer"
                                    >
                                      لا
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConfirmDeleteId(row.id);
                                    }}
                                    title="إلغاء وحذف البند نهائياً"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-red-600 hover:bg-red-500/10 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>حذف</span>
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--app-muted)]">
                                <Eye className="w-3.5 h-3.5" />
                                <span>عرض</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-3 bg-[var(--app-surface-2)] border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--app-muted)]">
                <span>
                  معروض <b className="font-mono tabular-nums text-[var(--app-text)]">{visibleRows.length}</b> من{' '}
                  <b className="font-mono tabular-nums text-[var(--app-text)]">{filtered.length}</b> بند — اضغط على أي صف لمعاينة التفاصيل الكاملة
                </span>
                {visibleRows.length < filtered.length && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLimit((l) => l + 100)}
                      className="px-3 py-1.5 bg-[var(--app-surface)] border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] font-semibold rounded-md cursor-pointer"
                    >
                      عرض 100 إضافية
                    </button>
                    <button
                      type="button"
                      onClick={() => setLimit(filtered.length)}
                      className="px-3 py-1.5 bg-[var(--app-accent)] text-white font-semibold rounded-md cursor-pointer"
                    >
                      عرض الكل ({filtered.length})
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: COMPANY PROFILE (SEEDS) */}
      {activeTab === 'company_seeds' && (
        <div className="space-y-4">
          <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={seedsSearch}
                  onChange={(e) => setSeedsSearch(e.target.value)}
                  placeholder="بحث في ملف تعريف الشركة..."
                  className="w-full pr-9 pl-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <select
                value={seedsCategoryFilter}
                onChange={(e) => setSeedsCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] max-w-[210px]"
              >
                <option value="all">كل أقسام التعريف ({seedsCategories.length})</option>
                {seedsCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={companyInfoList.length === 0}
                onClick={handleCopyAllSeeds}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold text-[var(--app-text)] cursor-pointer disabled:opacity-50"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedSeeds ? 'تم النسخ!' : 'نسخ النص الكامل'}</span>
              </button>

              <button
                type="button"
                disabled={companyInfoList.length === 0}
                onClick={() =>
                  downloadTextBlob(
                    `noub-company-seeds-${new Date().toISOString().slice(0, 10)}.txt`,
                    buildSeedsPlainText(),
                    'text/plain;charset=utf-8;'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--app-accent)] hover:opacity-90 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>تحميل ملف Seeds (.txt)</span>
              </button>

              <button
                type="button"
                disabled={companyInfoList.length === 0}
                onClick={() =>
                  downloadTextBlob(
                    `noub-company-seeds-${new Date().toISOString().slice(0, 10)}.md`,
                    buildSeedsMarkdown(),
                    'text/markdown;charset=utf-8;'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold text-[var(--app-text)] cursor-pointer disabled:opacity-50"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>تحميل Markdown (.md)</span>
              </button>

              {canExport && (
                <button
                  type="button"
                  disabled={companyInfoList.length === 0}
                  onClick={() =>
                    exportRowsToCsv(
                      `noub-company-seeds-${companyInfoList.length}`,
                      ['المرجع', 'القسم', 'التعريف / المعلومة المعتمدة', 'المسؤولون', 'تم التأكيد بواسطة', 'التاريخ'],
                      filteredSeeds.map((e) => [
                        e.sourceId,
                        e.category,
                        e.title,
                        e.owners || '',
                        e.markedBy,
                        e.markedAt.slice(0, 10),
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold text-[var(--app-text)] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                  <span>Excel (.csv)</span>
                </button>
              )}
            </div>
          </div>

          {groupedSeeds.length === 0 ? (
            <div className="card-2027 p-10 text-center space-y-2">
              <Building2 className="w-8 h-8 text-[var(--app-muted)] mx-auto" />
              <p className="text-sm font-bold text-[var(--app-text)]">
                ملف تعريف الشركة (Seeds) لا يحتوي على بنود بعد
              </p>
              <p className="text-xs text-[var(--app-muted)]">
                من تبويب «بنود السجل المرجعي»، اضغط على «تأكيد ← الشركة» أو استخدم زر ترحيل المعلومات التأسيسية لبناء ملف الشركة تلقائياً.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedSeeds.map(([cat, entries]) => (
                <div key={cat} className="card-2027 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--app-border)]">
                    <h3 className="text-sm font-bold text-[var(--app-accent)]">{cat}</h3>
                    <span className="text-xs font-mono tabular-nums px-2 py-0.5 rounded bg-[var(--app-surface-2)] text-[var(--app-text)]">
                      {entries.length} بند
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--app-border)]">
                    {entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="py-2.5 flex flex-wrap items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 flex-1 min-w-[240px]">
                          <p className="font-semibold text-[var(--app-text)] leading-relaxed">
                            {entry.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                            <span className="font-mono">مرجع #{entry.sourceId}</span>
                            {entry.owners && <span>· المسؤول: {entry.owners}</span>}
                            <span>· أكّده: {entry.markedBy}</span>
                            <span className="font-mono" dir="ltr">
                              {entry.markedAt.slice(0, 10)}
                            </span>
                          </div>
                        </div>

                        {canEdit && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {entry.sourceType === 'registry' && (
                              <button
                                type="button"
                                onClick={() => handleRestoreSeed(entry)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[11px] text-[var(--app-text)] cursor-pointer"
                                title="إعادة البند إلى قائمة السجل المرجعي"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>إعادة للسجل</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteSeed(entry)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-red-600 hover:bg-red-500/10 cursor-pointer"
                              title="حذف من ملف تعريف الشركة"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Row Details Inspector */}
      <RowInspectorModal
        open={Boolean(selectedRow)}
        onClose={() => setSelectedRow(null)}
        title={selectedRow ? `البند المرجعي #${selectedRow.id}` : ''}
        subtitle={selectedRow?.category}
        statusLabel={selectedRow?.status}
        statusTone={
          selectedRow?.status.includes('تم') || selectedRow?.status.includes('معتمد')
            ? 'ok'
            : selectedRow?.status.includes('جاري') || selectedRow?.status.includes('انتظار')
              ? 'warn'
              : 'neutral'
        }
        fields={
          selectedRow
            ? [
                { label: 'التصنيف الرئيسي', value: selectedRow.category },
                { label: 'نوع البند', value: selectedRow.kind },
                {
                  label: 'البيان / القرار / المهمة الكاملة',
                  value: selectedRow.title,
                  fullWidth: true,
                },
                { label: 'الأطراف المشاركة / المسؤولون', value: selectedRow.owners || '—' },
                { label: 'الحالة الحالية', value: selectedRow.status },
                ...(selectedRow.resolutionNote
                  ? [{ label: 'ملاحظة المعالجة', value: selectedRow.resolutionNote, fullWidth: true }]
                  : []),
                ...(selectedRow.attachments && selectedRow.attachments.length > 0
                  ? [
                      {
                        label: 'المرفقات المحفوظة',
                        value: selectedRow.attachments
                          .map((a) => `${a.fileName} (${a.fileSizeLabel})`)
                          .join(' — '),
                        fullWidth: true,
                      },
                    ]
                  : []),
              ]
            : []
        }
      />

      {/* MODAL 1: Convert Registry Item -> Directed Task (with Self-Assignment Support) */}
      {taskModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmConvertToTask}
            className="card-2027 w-full max-w-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--app-border)]">
              <div>
                <span className="text-[11px] font-mono font-bold text-[var(--app-accent)]">
                  تحويل بند مرجعي إلى مهمة تنفيذية #{taskModalItem.id}
                </span>
                <h3 className="text-base font-bold text-[var(--app-text)] mt-0.5">
                  توجيه المهمة وإزالتها من السجل المرجعي
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTaskModalItem(null)}
                className="p-1 text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--app-text)] mb-1">عنوان المهمة</label>
                <textarea
                  rows={2}
                  required
                  value={taskTitleDraft}
                  onChange={(e) => setTaskTitleDraft(e.target.value)}
                  className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-text)] mb-1">التصنيف</label>
                  <input
                    type="text"
                    value={taskCategoryDraft}
                    onChange={(e) => setTaskCategoryDraft(e.target.value)}
                    className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-text)] mb-1">الأولوية</label>
                  <select
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(e.target.value as TaskAssignmentRecord['priority'])
                    }
                    className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                  >
                    <option value="حرجة">حرجة</option>
                    <option value="عالية">عالية</option>
                    <option value="متوسطة">متوسطة</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-text)] mb-1.5">
                  توجيه المهمة إلى ({taskAssigneeIds.length} محدد — يمكنك اختيار نفسك أو أي موظف):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto p-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/50">
                  {users.map((u) => {
                    const checked = taskAssigneeIds.includes(u.id);
                    const isSelf = currentUser?.id === u.id;
                    return (
                      <label
                        key={u.id}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border cursor-pointer text-xs ${
                          checked
                            ? 'bg-[var(--app-accent)]/15 border-[var(--app-accent)] text-[var(--app-text)] font-semibold'
                            : 'bg-[var(--app-surface)] border-[var(--app-border)] text-[var(--app-text)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTaskAssignee(u.id)}
                          className="accent-[var(--app-accent)] cursor-pointer"
                        />
                        <span className="truncate flex-1">
                          {stripJobTitleSuffix(u.displayLabel)}
                        </span>
                        {isSelf && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                            <UserCheck className="w-3 h-3" />
                            نفسي
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-text)] mb-1">
                  ملاحظة أو تعليمات التنفيذ (تصل في الإشعار)
                </label>
                <input
                  type="text"
                  value={taskNote}
                  onChange={(e) => setTaskNote(e.target.value)}
                  placeholder="مثال: مطلوب المراجعة والرد خلال 48 ساعة..."
                  className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setTaskModalItem(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold text-[var(--app-text)] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submittingTask || taskAssigneeIds.length === 0 || !taskTitleDraft.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {submittingTask ? 'جاري التحويل...' : 'تحويل لمهمة وإزالته من السجل'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: Edit Item + File Attachments + Optional Dismiss */}
      {editModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="card-2027 w-full max-w-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--app-border)]">
              <div>
                <span className="text-[11px] font-mono font-bold text-[var(--app-accent)]">
                  تعديل البند المرجعي #{editModalItem.id} وإرفاق مستندات
                </span>
                <h3 className="text-base font-bold text-[var(--app-text)] mt-0.5">
                  تحديث البيان أو إرفاق ملف وإنهاء المعالجة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditModalItem(null)}
                className="p-1 text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--app-text)] mb-1">نص البند / القرار</label>
                <textarea
                  rows={3}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-[var(--app-text)] mb-1">التصنيف</label>
                  <input
                    type="text"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-2.5 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-text)] mb-1">نوع البند</label>
                  <input
                    type="text"
                    value={editKind}
                    onChange={(e) => setEditKind(e.target.value)}
                    className="w-full px-2.5 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-text)] mb-1">الأطراف المسؤولة</label>
                  <input
                    type="text"
                    value={editOwners}
                    onChange={(e) => setEditOwners(e.target.value)}
                    className="w-full px-2.5 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-text)] mb-1">الحالة</label>
                <input
                  type="text"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] mb-1.5"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_STATUS_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEditStatus(preset)}
                      className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                        editStatus === preset
                          ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                          : 'bg-[var(--app-surface-2)] border-[var(--app-border)] text-[var(--app-text)]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-text)] mb-1">
                  ملاحظة المعالجة أو التوضيح
                </label>
                <input
                  type="text"
                  value={editResolutionNote}
                  onChange={(e) => setEditResolutionNote(e.target.value)}
                  placeholder="أضف سبب التعديل أو ملخص ما تم بخصوص هذا البند..."
                  className="w-full px-3 py-2 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              {/* File Attachment Uploader */}
              <div className="p-3 rounded-lg border border-dashed border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--app-text)] inline-flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                    <span>المرفقات ({editAttachments.length}) — تحفظ تلقائياً في مركز الوثائق</span>
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-xs font-semibold text-[var(--app-text)] cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                    <span>{uploadingFiles ? 'جاري الرفع...' : 'رفع / إرفاق ملف'}</span>
                    <input
                      type="file"
                      multiple
                      disabled={uploadingFiles}
                      onChange={handleAttachFiles}
                      className="hidden"
                    />
                  </label>
                </div>

                {editAttachments.length > 0 && (
                  <div className="space-y-1.5">
                    {editAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[var(--app-surface)] border border-[var(--app-border)]"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Paperclip className="w-3 h-3 text-[var(--app-accent)] shrink-0" />
                          <span className="truncate font-medium text-[var(--app-text)]">
                            {att.fileName}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--app-muted)] shrink-0" dir="ltr">
                            {att.fileSizeLabel}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditAttachments((prev) => prev.filter((x) => x.id !== att.id))
                          }
                          className="text-red-600 hover:text-red-500 p-0.5 cursor-pointer"
                          title="إزالة المرفق من البند"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setEditModalItem(null)}
                className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold text-[var(--app-text)] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={savingEdit || !editTitle.trim()}
                onClick={() => handleSaveEdit(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--app-accent)] text-[var(--app-accent)] hover:bg-[var(--app-accent)]/10 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>حفظ التعديل والمرفقات</span>
              </button>
              <button
                type="button"
                disabled={savingEdit || !editTitle.trim()}
                onClick={() => handleSaveEdit(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>حفظ وإنهاء (إزالة من السجل)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
