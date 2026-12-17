import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Columns2,
  Download,
  Edit3,
  ExternalLink,
  FilePlus2,
  FolderOutput,
  GitBranch,
  List,
  Printer,
  Scale,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  getAppUsers,
  loadAppUsersFromSupabase,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import {
  deleteLegalRecord,
  getLegalRecordsLocal,
  loadLegalRecords,
  moveGenericItemToFuture,
  saveApprovalRequest,
  saveDocument,
  saveLegalRecord,
  saveTaskAssignmentsBatch,
} from '../lib/dataService';
import {
  SEMANTIC_COLOR_LEGEND,
  getCairoTodayIso,
  getSemanticToneForStatus,
} from '../lib/semanticColors';
import type {
  AppUserAccount,
  ApprovalRequestRecord,
  DocumentItem,
  FutureProjectGroup,
  LegalRecordItem,
  LegalRecordKind,
  TaskAssignmentRecord,
  ViewId,
} from '../types/crm';
import { IconActionButton } from './IconActionButton';
import {
  UniversalTimelineInfographic,
  type TimelineInfographicNode,
} from './UniversalTimelineInfographic';

interface LegalWorkspaceViewProps {
  currentUser: AppUserAccount;
  canAdd: boolean;
  canEdit: boolean;
  canExport: boolean;
  onNavigateView?: (view: ViewId) => void;
}

const KINDS: LegalRecordKind[] = [
  'عقد',
  'ترخيص LTRA',
  'مذكرة قانونية',
  'خطاب رسمي',
  'قضية / استشارة',
];

const STATUSES: LegalRecordItem['status'][] = [
  'ساري',
  'قيد المراجعة',
  'بانتظار التوقيع',
  'قريب الانتهاء',
  'مغلق',
];

const FUTURE_GROUPS: Array<{ value: FutureProjectGroup; label: string }> = [
  { value: 'daro', label: 'منصة دارو (DARO)' },
  { value: 'wikala', label: 'منصة وكالة (WIKALA)' },
  { value: 'kuwait_subsidiary', label: 'الشركة المصرية الكويتية' },
  { value: 'future_ideas', label: 'أفكار ومشاريع مستقبلية عامة' },
];

interface LegalTemplate {
  id: string;
  label: string;
  kind: LegalRecordKind;
  title: string;
  counterparty: string;
  summary: string;
  bodyText: string;
}

const LEGAL_TEMPLATES: LegalTemplate[] = [
  {
    id: 'nda',
    label: 'عقد عدم إفصاح (NDA)',
    kind: 'عقد',
    title: 'اتفاقية عدم إفصاح وسرية معلومات (NDA)',
    counterparty: 'الشريك التقني / المتعاقد',
    summary: 'حماية الكود المصدري، قواعد البيانات، وبيانات العملاء والكباتن لمنصة 4B.',
    bodyText:
      'أولاً: يلتزم الطرف الثاني بالحفاظ التام على سرية كافة البيانات البرمجية، الخوارزميات، وقواعد البيانات الخاصة بتطبيق 4B.\nثانياً: يُحظر نسخ أو تداول أو استغلال أي مستندات أو أكواد مصدرية خارج نطاق التعاقد المعتمد.\nثالثاً: تسري أحكام السرية لمدة خمس سنوات بعد انتهاء العقد وتخضع للقانون المصري ومحاكم القاهرة الاقتصادية.',
  },
  {
    id: 'captain',
    label: 'عقد كابتن / شريك 4B',
    kind: 'عقد',
    title: 'عقد انضمام وتشغيل شريك / كابتن معتمد على منصة 4B',
    counterparty: 'كابتن / مالك مركبة مرخصة',
    summary: 'تنظيم التزامات الكابتن، فحص المركبة، التأمين، ونسب التسوية المالية.',
    bodyText:
      '١- يلتزم الشريك بتقديم رخصة قيادة ورخصة مركبة سارية واجتياز الفحص الفني الدوري.\n٢- تطبق قواعد السلامة ومعايير خدمة الركاب المعتمدة من إدارة العمليات.\n٣- تتم التسوية المالية أسبوعياً وفق كشف الرحلات الموثق في المنصة.',
  },
  {
    id: 'ltra-letter',
    label: 'خطاب رسمي لجهة تنظيمية',
    kind: 'خطاب رسمي',
    title: 'خطاب رسمي موجه إلى جهاز تنظيم النقل البري الداخلي والدولي (LTRA)',
    counterparty: 'جهاز تنظيم النقل البري الداخلي والدولي (LTRA)',
    summary: 'تحديث بيانات التراخيص والمركبات المعتمدة وملف الامتثال التنظيمي.',
    bodyText:
      'تحية طيبة وبعد،،،\nنتشرف بإحاطة سيادتكم علماً بأن الشركة قد استوفت كافة الاشتراطات الفنية والتشريعية المطلوبة لتحديث ملف الترخيص التشغيلي لمنظومة النقل الذكي، ومرفق طيه بيان السجل التجاري والبطاقة الضريبية المحدثة.\nوتفضلوا بقبول فائق الاحترام.',
  },
  {
    id: 'legal-notice',
    label: 'إنذار قانوني رسمي',
    kind: 'قضية / استشارة',
    title: 'إنذار قانوني رسمي على يد محضر / إخطار إخلال بالتزام تعاقدي',
    counterparty: 'الطرف المخل بالتعاقد',
    summary: 'إخطار رسمي بمنح مهلة قانونية لتسليم المستحقات أو تصحيح المخالفة التعاقدية.',
    bodyText:
      'بناءً على العقد المؤرخ بين الشركة والطرف المنذر إليه، ونظراً لعدم الالتزام ببنود التسليم في المواعيد المقررة، ننذركم بضرورة إتمام المطلوب خلال ١٥ يوماً من تاريخه وإلا ستضطر الشركة لاتخاذ كافة الإجراءات القانونية والتعويضية اللازمة.',
  },
  {
    id: 'dp-memo',
    label: 'مذكرة حماية بيانات',
    kind: 'مذكرة قانونية',
    title: 'مذكرة سياسة حماية البيانات والخصوصية وفق القانون ١٥١ لسنة ٢٠٢٠',
    counterparty: 'داخلي — إدارة التكنولوجيا والعمليات',
    summary: 'ضوابط تشفير بيانات المستخدمين وصلاحيات الوصول والاحتفاظ بالسجلات.',
    bodyText:
      '١- تقتصر صلاحية الاطلاع على البيانات الشخصية على الموظفين المصرح لهم وفق مبدأ الحاجة للمعرفة.\n٢- يتم حفظ النسخ الاحتياطية مشفرة مع تفعيل سجل مراجعة كامل لعمليات التصدير والطباعة.\n٣- يمنح المستخدم حق طلب تصحيح أو حذف بياناته وفق الإطار القانوني.',
  },
];

function computeDaysUntilExpiry(expiryDate?: string): number | null {
  if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) return null;
  const todayIso = getCairoTodayIso();
  const a = new Date(`${todayIso}T00:00:00Z`).getTime();
  const b = new Date(`${expiryDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function normalizeLegalRecord(raw: any, idx = 0): LegalRecordItem {
  const idStr = String(raw?.id || `leg-${idx + 1}`);
  const title = String(raw?.title || '');
  const kind: LegalRecordKind = KINDS.includes(raw?.kind)
    ? raw.kind
    : idStr.includes('ltra') || title.includes('LTRA')
      ? 'ترخيص LTRA'
      : idStr.includes('valuetech')
        ? 'قضية / استشارة'
        : idStr.includes('hr')
          ? 'عقد'
          : 'مذكرة قانونية';
  const rawStatus = String(raw?.status || '');
  const status: LegalRecordItem['status'] = STATUSES.includes(rawStatus as any)
    ? (rawStatus as LegalRecordItem['status'])
    : rawStatus.includes('نشط')
      ? 'ساري'
      : idStr.includes('hr')
        ? 'بانتظار التوقيع'
        : 'قيد المراجعة';

  return {
    id: idStr,
    refCode: String(raw?.refCode || `LGL-2026-${String(idx + 1).padStart(2, '0')}`),
    kind,
    title,
    counterparty: String(raw?.counterparty || raw?.authority || 'داخلي — الشركة'),
    departmentScope: String(raw?.departmentScope || 'الشؤون القانونية والعمليات'),
    issueDate: String(raw?.issueDate || '2026-05-06'),
    expiryDate: raw?.expiryDate ? String(raw.expiryDate) : undefined,
    status,
    counselName: String(raw?.counselName || raw?.owner || 'محمد مصطفى'),
    summary: String(raw?.summary || raw?.reference || title),
    bodyText: String(raw?.bodyText || [raw?.authority, raw?.reference, raw?.notes].filter(Boolean).join('\n')),
    updatedAt: String(raw?.updatedAt || '2026-11-29T10:00:00+00:00'),
    ...((raw as any)?.orderIndex !== undefined ? { orderIndex: Number((raw as any).orderIndex) } : {}),
  } as LegalRecordItem;
}

export const LegalWorkspaceView: React.FC<LegalWorkspaceViewProps> = ({
  currentUser,
  canAdd,
  canEdit,
  canExport,
  onNavigateView,
}) => {
  const [records, setRecords] = useState<LegalRecordItem[]>(() =>
    getLegalRecordsLocal().map((r, idx) => normalizeLegalRecord(r, idx))
  );
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [kindFilter, setKindFilter] = useState<'الكل' | LegalRecordKind>('الكل');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'split' | 'table' | 'timeline'>('split');
  const [showForm, setShowForm] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // Create form state
  const [kind, setKind] = useState<LegalRecordKind>('مذكرة قانونية');
  const [title, setTitle] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [departmentScope, setDepartmentScope] = useState('الشؤون القانونية والعمليات');
  const [expiryDate, setExpiryDate] = useState('');
  const [summary, setSummary] = useState('');
  const [bodyText, setBodyText] = useState('');

  // Edit / Delete / Move / Task / Approval modals
  const [editingRecord, setEditingRecord] = useState<LegalRecordItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LegalRecordItem | null>(null);
  const [moveFutureTarget, setMoveFutureTarget] = useState<LegalRecordItem | null>(null);
  const [moveFutureGroup, setMoveFutureGroup] =
    useState<FutureProjectGroup>('future_ideas');
  const [taskModalRecord, setTaskModalRecord] = useState<LegalRecordItem | null>(null);
  const [taskAssigneeId, setTaskAssigneeId] = useState(currentUser.id);
  const [approvalModalRecord, setApprovalModalRecord] = useState<LegalRecordItem | null>(null);
  const [approvalAmount, setApprovalAmount] = useState('0');

  useEffect(() => {
    let mounted = true;
    Promise.all([loadLegalRecords(), loadAppUsersFromSupabase()]).then(([loaded, loadedUsers]) => {
      if (!mounted) return;
      setRecords(loaded.map((r, idx) => normalizeLegalRecord(r, idx)));
      setUsers(loadedUsers);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const notify = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner((curr) => (curr === msg ? null : curr)), 3500);
  };

  const orderedRecords = useMemo(() => {
    return [...records].sort((a, b) => {
      const ao = Number((a as any).orderIndex ?? 9999);
      const bo = Number((b as any).orderIndex ?? 9999);
      return ao - bo;
    });
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedRecords.filter((r) => {
      if (kindFilter !== 'الكل' && r.kind !== kindFilter) return false;
      if (q) {
        const hay = `${r.refCode} ${r.title} ${r.counterparty} ${r.counselName} ${r.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orderedRecords, kindFilter, search]);

  const expiringAlerts = useMemo(() => {
    return orderedRecords.filter((r) => {
      if (r.status === 'مغلق') return false;
      if (r.status === 'قريب الانتهاء') return true;
      const days = computeDaysUntilExpiry(r.expiryDate);
      return days !== null && days <= 30;
    });
  }, [orderedRecords]);

  const selected = useMemo(
    () => orderedRecords.find((r) => r.id === selectedId) || filtered[0] || null,
    [orderedRecords, selectedId, filtered]
  );

  const activeUsers = useMemo(
    () => users.filter((u) => u.active && u.accountType !== 'external_partner'),
    [users]
  );

  const applyTemplate = (tpl: LegalTemplate) => {
    setKind(tpl.kind);
    setTitle(tpl.title);
    setCounterparty(tpl.counterparty);
    setSummary(tpl.summary);
    setBodyText(tpl.bodyText);
    setShowForm(true);
  };

  const openQuickCreate = (presetKind: LegalRecordKind) => {
    setKind(presetKind);
    setShowForm(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const seq = String(records.length + 1).padStart(2, '0');
    const newItem: LegalRecordItem = {
      id: `leg-${Date.now()}`,
      refCode: `LGL-2026-${seq}`,
      kind,
      title: title.trim(),
      counterparty: counterparty.trim() || 'داخلي — الشركة',
      departmentScope,
      issueDate: getCairoTodayIso(),
      expiryDate: expiryDate || undefined,
      status: 'قيد المراجعة',
      counselName: stripJobTitleSuffix(currentUser.displayLabel),
      summary: summary.trim(),
      bodyText: bodyText.trim() || summary.trim(),
      updatedAt: new Date().toISOString(),
    };
    const next = await saveLegalRecord({ ...newItem, orderIndex: records.length + 1 } as LegalRecordItem);
    setRecords(next.map((r, idx) => normalizeLegalRecord(r, idx)));
    setSelectedId(newItem.id);
    setTitle('');
    setCounterparty('');
    setExpiryDate('');
    setSummary('');
    setBodyText('');
    setShowForm(false);
    notify(`تم حفظ البند القانوني ${newItem.refCode}.`);
  };

  const handleStatusChange = async (item: LegalRecordItem, status: LegalRecordItem['status']) => {
    if (!canEdit) return;
    const next = await saveLegalRecord({
      ...item,
      status,
      updatedAt: new Date().toISOString(),
    });
    setRecords(next.map((r, idx) => normalizeLegalRecord(r, idx)));
    notify(`تم تحديث حالة ${item.refCode} إلى «${status}».`);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord || !editingRecord.title.trim()) return;
    setSavingEdit(true);
    const next = await saveLegalRecord({
      ...editingRecord,
      title: editingRecord.title.trim(),
      updatedAt: new Date().toISOString(),
    });
    setRecords(next.map((r, idx) => normalizeLegalRecord(r, idx)));
    setSavingEdit(false);
    setEditingRecord(null);
    notify('تم حفظ تعديلات الملف القانوني بنجاح.');
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const next = await deleteLegalRecord(deleteTarget.id);
    setRecords(next.map((r, idx) => normalizeLegalRecord(r, idx)));
    if (selectedId === deleteTarget.id) setSelectedId(null);
    notify(`تم حذف الملف القانوني ${deleteTarget.refCode}.`);
    setDeleteTarget(null);
  };

  const handleReorder = async (indexInFiltered: number, dir: -1 | 1) => {
    const targetIdx = indexInFiltered + dir;
    if (targetIdx < 0 || targetIdx >= filtered.length) return;
    const current = filtered[indexInFiltered];
    const swap = filtered[targetIdx];
    await saveLegalRecord({ ...current, orderIndex: targetIdx + 1 } as LegalRecordItem);
    const latest = await saveLegalRecord({ ...swap, orderIndex: indexInFiltered + 1 } as LegalRecordItem);
    setRecords(latest.map((r, idx) => normalizeLegalRecord(r, idx)));
  };

  const handleMoveToFutureConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveFutureTarget) return;
    await moveGenericItemToFuture({
      sourceTable: 'legal_records',
      sourceSection: 'legal_record',
      sourceId: moveFutureTarget.id,
      title: `${moveFutureTarget.refCode} — ${moveFutureTarget.title}`,
      details: `${moveFutureTarget.kind} · الطرف: ${moveFutureTarget.counterparty} · ${moveFutureTarget.summary}`,
      owner: stripJobTitleSuffix(moveFutureTarget.counselName),
      status: moveFutureTarget.status,
      projectGroup: moveFutureGroup,
      originalPayload: moveFutureTarget,
    });
    const refreshed = await loadLegalRecords();
    setRecords(refreshed.map((r, idx) => normalizeLegalRecord(r, idx)));
    notify(`تم نقل ${moveFutureTarget.refCode} إلى «${moveFutureGroup}».`);
    setMoveFutureTarget(null);
  };

  const handleArchiveToDms = async (item: LegalRecordItem) => {
    const nowIso = new Date().toISOString();
    const doc: DocumentItem = {
      id: `doc-legal-${Date.now()}`,
      docCode: item.refCode,
      title: item.title,
      category:
        item.kind === 'ترخيص LTRA'
          ? 'ترخيص'
          : item.kind === 'عقد'
            ? 'عقد'
            : item.kind === 'خطاب رسمي'
              ? 'خطاب رسمي'
              : 'مذكرة داخلية',
      department: 'الشؤون القانونية',
      linkedEntityType: 'contract',
      linkedEntityRef: item.refCode,
      confidentiality: 'مقيد بالقسم',
      version: 1,
      fileName: `${item.refCode}.txt`,
      mimeType: 'text/plain',
      fileSizeLabel: `${Math.max(1, Math.round((item.bodyText || '').length / 1024))} KB`,
      contentPreview: `${item.summary}\n\n${item.bodyText}`,
      uploadedBy: stripJobTitleSuffix(currentUser.displayLabel),
      uploadedAt: nowIso,
      updatedAt: nowIso,
      archived: false,
      accessLog: [
        {
          id: `acc-${Date.now()}`,
          actorName: stripJobTitleSuffix(currentUser.displayLabel),
          action: 'رفع',
          at: nowIso,
        },
      ],
    };
    await saveDocument(doc);
    notify(`تم حفظ نسخة رسمية من ${item.refCode} في مركز الوثائق.`);
  };

  const handleConvertToTaskConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModalRecord) return;
    const assignee = activeUsers.find((u) => u.id === taskAssigneeId) || currentUser;
    const task: TaskAssignmentRecord = {
      id: `task-lgl-${Date.now()}`,
      taskTitle: `مراجعة قانونية (${taskModalRecord.refCode}): ${taskModalRecord.title}`,
      category: 'الشؤون القانونية والتراخيص',
      priority: expiringAlerts.some((x) => x.id === taskModalRecord.id) ? 'حرجة' : 'عالية',
      assigneeUserId: assignee.id,
      assigneeName: stripJobTitleSuffix(assignee.displayLabel),
      assignedBy: stripJobTitleSuffix(currentUser.displayLabel),
      status: 'لم يبدأ',
      notificationNote: `${taskModalRecord.summary || ''}\nالطرف المقابل: ${taskModalRecord.counterparty}${
        taskModalRecord.expiryDate ? ` · الانتهاء: ${taskModalRecord.expiryDate}` : ''
      }`,
      dueDate: taskModalRecord.expiryDate,
      createdAt: new Date().toISOString(),
    };
    await saveTaskAssignmentsBatch([task]);
    notify(`تم إنشاء مهمة قانونية مسندة إلى ${stripJobTitleSuffix(assignee.displayLabel)}.`);
    setTaskModalRecord(null);
  };

  const handleCreateApprovalConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvalModalRecord) return;
    const req: ApprovalRequestRecord = {
      id: `apr-lgl-${Date.now()}`,
      requestCode: `REQ-LGL-${String(Date.now()).slice(-4)}`,
      businessUnit: 'الشؤون القانونية',
      requestType: 'موافقة تعاقدية',
      title: `اعتماد توقيع/سداد: ${approvalModalRecord.title}`,
      description: `${approvalModalRecord.refCode} · الطرف: ${approvalModalRecord.counterparty} · ${approvalModalRecord.summary}`,
      amountEgp: Math.max(0, Number(approvalAmount) || 0),
      requesterUserId: currentUser.id,
      requesterName: stripJobTitleSuffix(currentUser.displayLabel),
      requesterDepartment: 'الشؤون القانونية',
      targetApproverRole: Number(approvalAmount) > 0 ? 'cfo' : 'gm',
      status: 'في انتظار الموافقة',
      decisionNote: '',
      decidedBy: '',
      createdAt: new Date().toISOString(),
    };
    await saveApprovalRequest(req);
    notify(`تم رفع طلب اعتماد رسمي (${req.requestCode}) لقسم المالية/الإدارة التنفيذية.`);
    setApprovalModalRecord(null);
    setApprovalAmount('0');
  };

  const handleDownloadWordDoc = (item: LegalRecordItem) => {
    const html = `
      <html dir="rtl" lang="ar">
      <head><meta charset="utf-8"><title>${item.refCode}</title></head>
      <body style="font-family: Arial, sans-serif; direction: rtl; line-height: 1.7; padding: 24px;">
        <h2 style="margin-bottom:4px;">ملف الشؤون القانونية الرسمي</h2>
        <p style="color:#475569; margin-top:0;">الشؤون القانونية · المرجع: ${item.refCode} · التصنيف: ${item.kind}</p>
        <hr />
        <h3>${item.title}</h3>
        <p><strong>الطرف المقابل:</strong> ${item.counterparty}</p>
        <p><strong>تاريخ الإصدار:</strong> ${item.issueDate} ${item.expiryDate ? `| <strong>تاريخ الانتهاء:</strong> ${item.expiryDate}` : ''}</p>
        <p><strong>المسؤول:</strong> ${stripJobTitleSuffix(item.counselName)}</p>
        <p><strong>الحالة:</strong> ${item.status}</p>
        <h4>الملخص:</h4>
        <p>${item.summary}</p>
        <h4>النص الكامل والملاحظات القانونية:</h4>
        <p style="white-space: pre-line;">${item.bodyText}</p>
      </body>
      </html>
    `;
    const blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.refCode}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const timelineNodes: TimelineInfographicNode[] = useMemo(
    () =>
      filtered.map((item, idx) => {
        const tone = getSemanticToneForStatus({
          status: item.status,
          expiryDate: item.expiryDate,
        });
        const daysLeft = computeDaysUntilExpiry(item.expiryDate);
        const expiryNote =
          daysLeft === null
            ? undefined
            : daysLeft < 0
              ? `منتهي منذ ${Math.abs(daysLeft)} يوم`
              : daysLeft <= 30
                ? `ينتهي خلال ${daysLeft} يوم`
                : `صالح (${daysLeft} يوم)`;
        return {
          id: item.id,
          orderNumber: idx + 1,
          title: `${item.refCode} — ${item.title}`,
          subtitle: `${item.kind} · ${item.counterparty}${expiryNote ? ` · ${expiryNote}` : ''}`,
          description: item.summary || item.bodyText,
          phaseLabel: item.departmentScope,
          ownerLabel: stripJobTitleSuffix(item.counselName),
          dateLabel: item.expiryDate ? `ينتهي: ${item.expiryDate}` : `صدر: ${item.issueDate}`,
          statusLabel: item.status,
          tone: tone.tone,
          canEdit,
          canDelete: canEdit,
          canMove: canEdit,
          canConvertToTask: canEdit || canAdd,
          canReorder: canEdit,
          onClick: () => {
            setSelectedId(item.id);
            setViewMode('split');
          },
          onEdit: () => setEditingRecord(item),
          onDelete: () => setDeleteTarget(item),
          onMove: () => setMoveFutureTarget(item),
          onConvertToTask: () => setTaskModalRecord(item),
          onMoveUp: idx > 0 ? () => handleReorder(idx, -1) : undefined,
          onMoveDown: idx < filtered.length - 1 ? () => handleReorder(idx, 1) : undefined,
          extraFooter: (
            <div className="flex items-center gap-1">
              {canEdit && (
                <IconActionButton
                  icon={BadgeCheck}
                  label="رفع طلب اعتماد مالي / توقيع"
                  tone="emerald"
                  onClick={() => setApprovalModalRecord(item)}
                />
              )}
              <IconActionButton
                icon={Archive}
                label="نسخ إلى مركز الوثائق"
                tone="accent"
                onClick={() => handleArchiveToDms(item)}
              />
            </div>
          ),
        };
      }),
    [filtered, canEdit, canAdd]
  );

  return (
    <div className="space-y-5">
      {banner && (
        <div className="p-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4">
            <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
              إجمالي الملفات القانونية
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {records.length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-4">
            <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
              تراخيص وعقود سارية
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {records.filter((r) => r.status === 'ساري').length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4">
            <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
              قيد المراجعة / التوقيع
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {records.filter((r) => r.status === 'قيد المراجعة' || r.status === 'بانتظار التوقيع').length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                تنبيهات انتهاء الصلاحية (≤30 يوم)
              </p>
              <AlertTriangle className="w-4 h-4 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {expiringAlerts.length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {/* Quick Actions, Templates & View Bar */}
      <div className="card-2027 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="ui-tab-bar flex-wrap">
            <button
              type="button"
              onClick={() => setKindFilter('الكل')}
              className={`ui-tab-btn ${kindFilter === 'الكل' ? 'ui-tab-btn-active' : ''}`}
            >
              الكل ({records.length})
            </button>
            {KINDS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`ui-tab-btn ${kindFilter === k ? 'ui-tab-btn-active' : ''}`}
              >
                {k}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="ui-tab-bar">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`ui-tab-btn ${viewMode === 'split' ? 'ui-tab-btn-active' : ''}`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>قراءة ومقارنة</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`ui-tab-btn ${viewMode === 'table' ? 'ui-tab-btn-active' : ''}`}
              >
                <List className="w-3.5 h-3.5" />
                <span>جدول</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`ui-tab-btn ui-tab-btn-timeline ${viewMode === 'timeline' ? 'ui-tab-btn-active' : ''}`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>تايم لاين</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالمرجع أو الجهة..."
                className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-44"
              />
            </div>

            {canAdd && (
              <button
                type="button"
                onClick={() => openQuickCreate('مذكرة قانونية')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>سجل قانوني جديد</span>
              </button>
            )}
          </div>
        </div>

        {/* Ready Legal Drafting Templates + Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--app-border)] text-[11px]">
          {canAdd && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-bold text-[var(--app-accent)] ml-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>قوالب صياغة جاهزة:</span>
              </span>
              {LEGAL_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/70 hover:border-[var(--app-accent)] font-semibold cursor-pointer"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {SEMANTIC_COLOR_LEGEND.map((item) => (
              <span key={item.tone} className="inline-flex items-center gap-1 text-[var(--app-muted)]">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: item.strokeHex }}
                />
                <span>{item.shortLabel}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Create Popup Modal */}
      {showForm && canAdd && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowForm(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div>
                <h3 className="text-sm font-bold">إنشاء {kind}</h3>
                <span className="text-[11px] text-[var(--app-muted)]">
                  المسؤول: {stripJobTitleSuffix(currentUser.displayLabel)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">النوع</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as LegalRecordKind)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">العنوان *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  الجهة / الطرف المقابل
                </label>
                <input
                  type="text"
                  value={counterparty}
                  onChange={(e) => setCounterparty(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  تاريخ الانتهاء / التجديد
                </label>
                <input
                  type="date"
                  dir="ltr"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  الملخص التنفيذي
                </label>
                <input
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  النطاق / الإدارة
                </label>
                <input
                  type="text"
                  value={departmentScope}
                  onChange={(e) => setDepartmentScope(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                صياغة البنود / نص المذكرة
              </label>
              <textarea
                rows={4}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs leading-relaxed"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                حفظ في السجل القانوني
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Timeline Mode */}
      {viewMode === 'timeline' ? (
        <UniversalTimelineInfographic
          title="تايم لاين العقود والتراخيص والملفات القانونية"
          items={timelineNodes}
          onAddNew={canAdd ? () => openQuickCreate('مذكرة قانونية') : undefined}
          addNewLabel="إضافة ملف قانوني"
        />
      ) : viewMode === 'table' ? (
        <div className="card-2027 overflow-hidden">
          <div className="table-responsive-container">
            <table className="w-full ui-table-compact border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                  <th className="text-right">#</th>
                  <th className="text-right">المرجع</th>
                  <th className="text-right">النوع</th>
                  <th className="text-right">العنوان</th>
                  <th className="text-right">الطرف المقابل</th>
                  <th className="text-right">تاريخ الانتهاء</th>
                  <th className="text-right">الحالة</th>
                  <th className="text-right">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {filtered.map((item, idx) => {
                  const tone = getSemanticToneForStatus({
                    status: item.status,
                    expiryDate: item.expiryDate,
                  });
                  const daysLeft = computeDaysUntilExpiry(item.expiryDate);
                  return (
                    <tr key={item.id} className="hover:bg-[var(--app-surface-2)]/50">
                      <td className="font-mono font-bold">{idx + 1}</td>
                      <td className="font-mono font-bold text-[var(--app-accent)]">{item.refCode}</td>
                      <td>{item.kind}</td>
                      <td className="font-bold max-w-[240px]">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(item.id);
                            setViewMode('split');
                          }}
                          className="text-right hover:text-[var(--app-accent)] cursor-pointer line-clamp-1"
                        >
                          {item.title}
                        </button>
                      </td>
                      <td>{item.counterparty}</td>
                      <td className="font-mono tabular-nums" dir="ltr">
                        {item.expiryDate || '—'}
                        {daysLeft !== null && daysLeft <= 30 && (
                          <span className="block text-[10px] text-rose-600 dark:text-rose-400 font-bold" dir="rtl">
                            {daysLeft < 0 ? `منتهي (${Math.abs(daysLeft)} ي)` : `${daysLeft} يوم`}
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${tone.badgeBgClass}`}>
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          {canEdit && (
                            <>
                              <IconActionButton
                                icon={ArrowUp}
                                label="أعلى"
                                tone="neutral"
                                disabled={idx === 0}
                                onClick={() => handleReorder(idx, -1)}
                              />
                              <IconActionButton
                                icon={ArrowDown}
                                label="أسفل"
                                tone="neutral"
                                disabled={idx === filtered.length - 1}
                                onClick={() => handleReorder(idx, 1)}
                              />
                              <IconActionButton
                                icon={Edit3}
                                label="تعديل"
                                tone="amber"
                                onClick={() => setEditingRecord(item)}
                              />
                            </>
                          )}
                          {(canEdit || canAdd) && (
                            <IconActionButton
                              icon={Send}
                              label="تحويل كمهمة"
                              tone="blue"
                              onClick={() => setTaskModalRecord(item)}
                            />
                          )}
                          {canEdit && (
                            <>
                              <IconActionButton
                                icon={BadgeCheck}
                                label="رفع طلب اعتماد"
                                tone="emerald"
                                onClick={() => setApprovalModalRecord(item)}
                              />
                              <IconActionButton
                                icon={FolderOutput}
                                label="نقل للمشاريع المستقبلية"
                                tone="purple"
                                onClick={() => setMoveFutureTarget(item)}
                              />
                              <IconActionButton
                                icon={Trash2}
                                label="حذف"
                                tone="red"
                                onClick={() => setDeleteTarget(item)}
                              />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Split List & Document Reader */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-3">
            {filtered.length === 0 ? (
              <div className="card-2027 p-6 text-center text-xs text-[var(--app-muted)]">
                لا توجد ملفات مطابقة.
              </div>
            ) : (
              filtered.map((item, idx) => {
                const tone = getSemanticToneForStatus({
                  status: item.status,
                  expiryDate: item.expiryDate,
                });
                const daysLeft = computeDaysUntilExpiry(item.expiryDate);
                const isSelected = selected?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(item.id);
                      }
                    }}
                    className={`card-2027 card-2027-interactive w-full text-right p-4 cursor-pointer space-y-2.5 transition-all ${
                      isSelected
                        ? 'border-[var(--app-accent)] ring-2 ring-[var(--app-accent)]/25 bg-[var(--app-surface-2)]/60'
                        : 'hover:border-[var(--app-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: tone.strokeHex }}
                        />
                        <span className="font-mono font-bold text-[var(--app-accent)] shrink-0">
                          {item.refCode}
                        </span>
                        <span className="text-[var(--app-muted)] truncate">· {item.kind}</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${tone.badgeBgClass}`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-[var(--app-heading,var(--app-text))] leading-snug">
                      {item.title}
                    </h4>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--app-muted)]">
                      <span className="truncate">الطرف المقابل: {item.counterparty}</span>
                      {daysLeft !== null && daysLeft <= 30 ? (
                        <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 shrink-0 tabular-nums">
                          {daysLeft < 0 ? `منتهي (${Math.abs(daysLeft)} ي)` : `متبقي ${daysLeft} يوم`}
                        </span>
                      ) : item.expiryDate ? (
                        <span className="text-[11px] font-mono tabular-nums shrink-0" dir="ltr">
                          {item.expiryDate}
                        </span>
                      ) : null}
                    </div>

                    {canEdit && (
                      <div
                        className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--app-border)]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1">
                          <IconActionButton
                            icon={ArrowUp}
                            label="تحريك لأعلى"
                            tone="neutral"
                            disabled={idx === 0}
                            onClick={() => handleReorder(idx, -1)}
                          />
                          <IconActionButton
                            icon={ArrowDown}
                            label="تحريك لأسفل"
                            tone="neutral"
                            disabled={idx === filtered.length - 1}
                            onClick={() => handleReorder(idx, 1)}
                          />
                          <IconActionButton
                            icon={Edit3}
                            label="تعديل الملف"
                            tone="amber"
                            onClick={() => setEditingRecord(item)}
                          />
                          <IconActionButton
                            icon={Trash2}
                            label="حذف"
                            tone="red"
                            onClick={() => setDeleteTarget(item)}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-[var(--app-accent)]">
                          {isSelected ? 'معروض للمراجعة ←' : 'اضغط للمعاينة'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7 royal-task-card overflow-hidden">
            {selected ? (
              <>
                <div
                  className={`px-5 py-4 flex flex-wrap items-center justify-between gap-2 ${
                    getSemanticToneForStatus({
                      status: selected.status,
                      expiryDate: selected.expiryDate,
                    }).headerClass
                  }`}
                >
                  <div>
                    <span className="text-[11px] font-mono font-bold text-amber-200">{selected.refCode}</span>
                    <h3 className="text-base font-bold mt-0.5">{selected.title}</h3>
                    <p className="text-xs text-amber-100/90 mt-1">
                      الطرف المقابل: {selected.counterparty} · المسؤول: {stripJobTitleSuffix(selected.counselName)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {canExport && (
                      <button
                        type="button"
                        onClick={() => handleDownloadWordDoc(selected)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Word (.doc)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>طباعة</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]">
                      <span className="text-[var(--app-muted)]">تاريخ الإصدار: </span>
                      <span className="font-mono font-semibold" dir="ltr">
                        {selected.issueDate}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]">
                      <span className="text-[var(--app-muted)]">تاريخ الانتهاء: </span>
                      <span className="font-mono font-semibold" dir="ltr">
                        {selected.expiryDate || 'غير محدد'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]">
                      <span className="text-[var(--app-muted)]">النطاق: </span>
                      <span className="font-semibold">{selected.departmentScope}</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 text-xs space-y-2 leading-relaxed">
                    <p className="font-bold text-[var(--app-text)] flex items-center gap-1.5">
                      <Scale className="w-4 h-4 text-[var(--app-accent)]" />
                      <span>{selected.summary}</span>
                    </p>
                    <p className="text-[var(--app-text)] whitespace-pre-line">{selected.bodyText}</p>
                  </div>

                  {/* Legal Drafting & Execution Lifecycle Timeline */}
                  <div className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/30 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <GitBranch className="w-4 h-4 text-[var(--app-accent)]" />
                        <h4 className="text-xs font-extrabold text-[var(--app-heading,var(--app-text))]">
                          مسار دورة حياة المسودة والاعتماد (Drafting Lifecycle Timeline)
                        </h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-semibold text-[var(--app-muted)]">
                          المرحلة الحالية:{' '}
                          <strong className="text-[var(--app-accent)] font-bold">
                            {selected.status === 'قيد المراجعة'
                              ? 'المرحلة ٢ — مراجعة قانونية'
                              : selected.status === 'بانتظار التوقيع'
                              ? 'المرحلة ٣ — بانتظار التوقيع'
                              : selected.status === 'ساري'
                              ? 'المرحلة ٤ — ساري ومؤرشف'
                              : selected.status === 'قريب الانتهاء'
                              ? 'المرحلة ٥ — تنبيه انتهاء وتجديد'
                              : 'المرحلة ١ — مسودة أولية'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {/* Timeline 5-Stage Stepper */}
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1">
                      {[
                        {
                          num: '01',
                          title: 'مسودة أولية',
                          desc: 'صياغة بنود العقد',
                          isDone: true,
                          isActive: false,
                          badge: 'تمت الصياغة',
                        },
                        {
                          num: '02',
                          title: 'مراجعة قانونية',
                          desc: 'تدقيق الامتثال لـ 4B',
                          isDone: selected.status !== 'قيد المراجعة',
                          isActive: selected.status === 'قيد المراجعة',
                          badge: selected.status === 'قيد المراجعة' ? 'جاري التدقيق' : 'معتمد قانونياً',
                        },
                        {
                          num: '03',
                          title: 'اعتماد التوقيع',
                          desc: 'موافقة ومجلس الإدارة',
                          isDone:
                            selected.status === 'ساري' ||
                            selected.status === 'قريب الانتهاء' ||
                            selected.status === 'مغلق',
                          isActive: selected.status === 'بانتظار التوقيع',
                          badge:
                            selected.status === 'بانتظار التوقيع'
                              ? 'بانتظار التوقيع'
                              : selected.status === 'ساري'
                              ? 'موقّع'
                              : 'قيد الانتظار',
                        },
                        {
                          num: '04',
                          title: 'أرشفة بـ DMS',
                          desc: 'حفظ إلكتروني موثق',
                          isDone: selected.status === 'ساري' || selected.status === 'مغلق',
                          isActive: false,
                          badge: selected.status === 'ساري' ? 'مؤرشف بالوثائق' : 'جاهز للأرشفة',
                        },
                        {
                          num: '05',
                          title: 'متابعة الالتزام',
                          desc: 'مهام تنفيذية للفرق',
                          isDone: selected.status === 'مغلق',
                          isActive: selected.status === 'ساري' || selected.status === 'قريب الانتهاء',
                          badge:
                            selected.status === 'ساري'
                              ? 'جاري المتابعة'
                              : selected.status === 'قريب الانتهاء'
                              ? 'تجديد مطلوب'
                              : 'مكتمل',
                        },
                      ].map((step) => {
                        const bgClass = step.isActive
                          ? 'border-[var(--app-accent)] bg-[var(--app-accent)]/10 ring-1 ring-[var(--app-accent)]'
                          : step.isDone
                          ? 'border-emerald-500/30 bg-emerald-500/10'
                          : 'border-[var(--app-border)] bg-[var(--app-surface)] opacity-70';
                        const numClass = step.isActive
                          ? 'bg-[var(--app-accent)] text-white'
                          : step.isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[var(--app-surface-2)] text-[var(--app-muted)]';
                        return (
                          <div
                            key={step.num}
                            className={`p-2.5 rounded-xl border ${bgClass} space-y-1.5 transition-all`}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center font-mono text-[10px] font-extrabold ${numClass}`}
                              >
                                {step.num}
                              </span>
                              <span className="text-[10px] font-bold text-[var(--app-muted)]">
                                {step.badge}
                              </span>
                            </div>
                            <div>
                              <p className="text-xs font-bold text-[var(--app-text)]">{step.title}</p>
                              <p className="text-[10px] text-[var(--app-muted)] leading-tight mt-0.5">
                                {step.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Stage Advancer and Deep Links Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--app-border)] text-xs">
                      <div className="flex items-center gap-1.5">
                        {canEdit && selected.status === 'قيد المراجعة' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(selected, 'بانتظار التوقيع')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer hover:opacity-95"
                          >
                            <span>اعتماد المراجعة وتمرير للتوقيع ←</span>
                          </button>
                        )}
                        {canEdit && selected.status === 'بانتظار التوقيع' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(selected, 'ساري')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer hover:bg-emerald-700"
                          >
                            <span>تأكيد التوقيع وتفعيل السريان والأرشفة ←</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {onNavigateView && (
                          <>
                            <button
                              type="button"
                              onClick={() => onNavigateView('documents')}
                              className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] text-[11px] font-semibold text-[var(--app-accent)] hover:bg-[var(--app-surface-2)] cursor-pointer inline-flex items-center gap-1"
                            >
                              <span>مركز الوثائق DMS</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigateView('approvals')}
                              className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] text-[11px] font-semibold text-[var(--app-accent)] hover:bg-[var(--app-surface-2)] cursor-pointer inline-flex items-center gap-1"
                            >
                              <span>الاعتمادات</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Operational Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--app-border)]">
                    {canEdit && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-[var(--app-muted)]">الحالة:</span>
                        {STATUSES.map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleStatusChange(selected, st)}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                              selected.status === st
                                ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white'
                                : 'border-[var(--app-border)] bg-[var(--app-surface)]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {canEdit && (
                        <IconActionButton
                          icon={Edit3}
                          label="تعديل البيانات القانونية"
                          tone="amber"
                          onClick={() => setEditingRecord(selected)}
                        />
                      )}
                      {(canEdit || canAdd) && (
                        <IconActionButton
                          icon={Send}
                          label="تحويل كمهمة متابعة لموظف"
                          tone="blue"
                          onClick={() => setTaskModalRecord(selected)}
                        />
                      )}
                      {canEdit && (
                        <IconActionButton
                          icon={BadgeCheck}
                          label="رفع طلب اعتماد مالي / توقيع"
                          tone="emerald"
                          onClick={() => setApprovalModalRecord(selected)}
                        />
                      )}
                      <IconActionButton
                        icon={Archive}
                        label="أرشفة نسخة في مركز الوثائق"
                        tone="accent"
                        onClick={() => handleArchiveToDms(selected)}
                      />
                      {canEdit && (
                        <>
                          <IconActionButton
                            icon={FolderOutput}
                            label="نقل للمشاريع المستقبلية"
                            tone="purple"
                            onClick={() => setMoveFutureTarget(selected)}
                          />
                          <IconActionButton
                            icon={Trash2}
                            label="حذف الملف"
                            tone="red"
                            onClick={() => setDeleteTarget(selected)}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-[var(--app-muted)] text-center py-8">اختر بنداً لعرضه.</p>
            )}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !savingEdit && setEditingRecord(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-2xl p-5 space-y-4 bg-[var(--app-surface)] text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold">تعديل السجل القانوني ({editingRecord.refCode})</h3>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">العنوان *</label>
                <input
                  type="text"
                  required
                  value={editingRecord.title}
                  onChange={(e) => setEditingRecord({ ...editingRecord, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">النوع</label>
                <select
                  value={editingRecord.kind}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, kind: e.target.value as LegalRecordKind })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">الحالة</label>
                <select
                  value={editingRecord.status}
                  onChange={(e) =>
                    setEditingRecord({
                      ...editingRecord,
                      status: e.target.value as LegalRecordItem['status'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">الطرف المقابل</label>
                <input
                  type="text"
                  value={editingRecord.counterparty}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, counterparty: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  المستشار / المسؤول
                </label>
                <input
                  type="text"
                  value={editingRecord.counselName}
                  onChange={(e) =>
                    setEditingRecord({ ...editingRecord, counselName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">تاريخ الإصدار</label>
                <input
                  type="date"
                  dir="ltr"
                  value={editingRecord.issueDate}
                  onChange={(e) => setEditingRecord({ ...editingRecord, issueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">تاريخ الانتهاء</label>
                <input
                  type="date"
                  dir="ltr"
                  value={editingRecord.expiryDate || ''}
                  onChange={(e) =>
                    setEditingRecord({
                      ...editingRecord,
                      expiryDate: e.target.value || undefined,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">الملخص</label>
                <input
                  type="text"
                  value={editingRecord.summary}
                  onChange={(e) => setEditingRecord({ ...editingRecord, summary: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">النص الكامل</label>
                <textarea
                  rows={4}
                  value={editingRecord.bodyText}
                  onChange={(e) => setEditingRecord({ ...editingRecord, bodyText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] leading-relaxed"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">
              تأكيد حذف السجل القانوني ({deleteTarget.refCode})
            </h3>
            <p className="text-[var(--app-muted)]">
              سيتم حذف «<strong>{deleteTarget.title}</strong>» نهائياً من السجل القانوني.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move to Future Projects Modal */}
      {moveFutureTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMoveFutureTarget(null)}
        >
          <form
            onSubmit={handleMoveToFutureConfirm}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">نقل الملف القانوني للمشاريع المستقبلية</h3>
            <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
              {moveFutureTarget.refCode} — {moveFutureTarget.title}
            </div>
            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">المشروع المستقبلي</label>
              <select
                value={moveFutureGroup}
                onChange={(e) => setMoveFutureGroup(e.target.value as FutureProjectGroup)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
              >
                {FUTURE_GROUPS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveFutureTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-purple-600 text-white font-bold cursor-pointer"
              >
                تأكيد العزل والنقل
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Convert to Task Modal */}
      {taskModalRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTaskModalRecord(null)}
        >
          <form
            onSubmit={handleConvertToTaskConfirm}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">تحويل الملف القانوني إلى مهمة تنفيذية</h3>
            <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
              {taskModalRecord.refCode} — {taskModalRecord.title}
            </div>
            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">إسناد المهمة إلى</label>
              <select
                value={taskAssigneeId}
                onChange={(e) => setTaskAssigneeId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
              >
                {activeUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {stripJobTitleSuffix(u.displayLabel)} ({u.department || 'عضو فريق'})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTaskModalRecord(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                إنشاء المهمة
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Approval Request Modal */}
      {approvalModalRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setApprovalModalRecord(null)}
        >
          <form
            onSubmit={handleCreateApprovalConfirm}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">رفع طلب اعتماد توقيع / رسوم ترخيص</h3>
            <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
              {approvalModalRecord.refCode} — {approvalModalRecord.title}
            </div>
            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">
                الرسوم / القيمة المالية المطلوبة (ج.م — 0 لاعتماد التوقيع فقط)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                dir="ltr"
                value={approvalAmount}
                onChange={(e) => setApprovalAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApprovalModalRecord(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
              >
                إرسال إلى مركز الاعتمادات
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
