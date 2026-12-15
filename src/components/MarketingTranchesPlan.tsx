import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  DollarSign,
  Edit3,
  ExternalLink,
  FolderOutput,
  GitBranch,
  LayoutGrid,
  List,
  PieChart,
  Plus,
  Receipt,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteMarketingTranche,
  moveGenericItemToFuture,
  saveApprovalRequest,
  saveLedgerEntry,
  saveMarketingTranche,
  saveTaskAssignmentsBatch,
} from '../lib/dataService';
import { stripJobTitleSuffix } from '../lib/authPermissions';
import {
  getCairoTodayIso,
  getSemanticToneForStatus,
} from '../lib/semanticColors';
import type {
  AppUserAccount,
  ApprovalRequestRecord,
  FutureProjectGroup,
  MarketingTrancheAllocation,
  MarketingTrancheItem,
  TaskAssignmentRecord,
  ViewId,
} from '../types/crm';
import { IconActionButton } from './IconActionButton';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';
import {
  UniversalTimelineInfographic,
  type TimelineInfographicNode,
} from './UniversalTimelineInfographic';

export const DEFAULT_INITIAL_TRANCHES: MarketingTrancheItem[] = [
  {
    id: 'tranche-4b-1',
    trancheNumber: 1,
    title: 'الدفعة الأولى — إطلاق تشغيل تطبيق 4B وبدء تسجيل الكباتن',
    targetApp: '4B',
    plannedDate: '2026-12-15',
    totalAmount: 50000,
    disbursedAmount: 18500,
    status: 'معتمد للصرف',
    summary:
      'تفعيل إعلانات الاستحواذ على الكباتن والركاب في نطاق القاهرة الكبرى والجيزة مع إطلاق كود الخصم الترويجي FIRST4B.',
    notes:
      'تم اعتمادها بموافقة الإدارة التنفيذية، والتنسيق المباشر مع فريق الدعاية الميدانية بمقر المعادي.',
    allocations: [
      {
        id: 'alc-1-1',
        channel: 'إعلانات ميتا (Meta / Instagram)',
        amount: 17500,
        sharePct: 35,
        targetKpi: '2,500 تنزيل + 300 كابتن مسجل (CPA: 7 ج.م)',
        notes: 'حملات تثبيت التطبيق وتوليد العملاء المحتملين للكباتن',
      },
      {
        id: 'alc-1-2',
        channel: 'حملات جوجل (Google Ads / UAC)',
        amount: 12500,
        sharePct: 25,
        targetKpi: '1,800 مستخدم رحلات نشط',
        notes: 'Google App Campaigns وكلمات مشاوير وتاكسي وتوصيل',
      },
      {
        id: 'alc-1-3',
        channel: 'تيك توك وسوشيال ميديا (TikTok Ads)',
        amount: 7500,
        sharePct: 15,
        targetKpi: 'فيديوهات ريلز ومحتوى فيروسي (500K تفاعل)',
        notes: 'فيديوهات قصيرة لشرح سهولة طلب رحلة فور بي والأمان',
      },
      {
        id: 'alc-1-4',
        channel: 'دعاية ميدانية وتجهيز كباتن (Fleet & Field)',
        amount: 7500,
        sharePct: 15,
        targetKpi: '100 سيارة استيكر وتيشرتات كباتن',
        notes: 'هدايا ترحيبية وتجهيزات ميدانية بمقر المعادي ومراكز الفحص',
      },
      {
        id: 'alc-1-5',
        channel: 'عروض ترويجية للركاب (Rider Promo Code)',
        amount: 5000,
        sharePct: 10,
        targetKpi: 'خصومات أول مشوار FIRST4B',
        notes: 'كود ترويجي 20% بحد أقصى 25 ج.م للرحلة لتنشيط الحجوزات الأولى',
      },
    ],
  },
  {
    id: 'tranche-4b-2',
    trancheNumber: 2,
    title: 'الدفعة الثانية — توسع تغطية القاهرة الكبرى ومناطق التجمع والشيخ زايد',
    targetApp: '4B',
    plannedDate: '2027-01-05',
    totalAmount: 45000,
    disbursedAmount: 0,
    status: 'مخطط',
    summary:
      'توسيع نطاق الجغرافيا وتكثيف رحلات الذروة الصباحية والمسائية مع بدء شراكات خارجية.',
    notes: 'مخطط تفعيلها بعد تجاوز الأسبوعين الأولين من تشغيل الإصدار الأول.',
    allocations: [
      {
        id: 'alc-2-1',
        channel: 'إعلانات ميتا (Meta / Instagram)',
        amount: 13500,
        sharePct: 30,
        targetKpi: '2,000 مستخدم جديد',
        notes: 'إعلانات ريتارجتنج وتكثيف النطاق الجغرافي',
      },
      {
        id: 'alc-2-2',
        channel: 'حملات جوجل (Google Ads / UAC)',
        amount: 13500,
        sharePct: 30,
        targetKpi: '1,500 حجز مكتمل',
        notes: 'Search + Maps Local Ads للمناطق الحيوية',
      },
      {
        id: 'alc-2-3',
        channel: 'تيك توك وسوشيال ميديا (TikTok Ads)',
        amount: 6750,
        sharePct: 15,
        targetKpi: '500,000 مشاهدة وتفاعل',
        notes: 'تحدي كباتن فور بي وتجارب العملاء الميدانية',
      },
      {
        id: 'alc-2-4',
        channel: 'عروض ترويجية للركاب (Rider Promo Code)',
        amount: 6750,
        sharePct: 15,
        targetKpi: 'كود خصم رحلات العودة والمناطق البعيدة',
        notes: 'حملات تنشيط الركاب ورفع معدل تكرار الرحلات (Retention)',
      },
      {
        id: 'alc-2-5',
        channel: 'دعاية ميدانية وتغليف كباتن (Fleet & Field)',
        amount: 4500,
        sharePct: 10,
        targetKpi: 'نقاط تجمع كباتن التجمع وزايد',
        notes: 'بروشورات وبانرات مراكز الخدمة ومحطات الوقود',
      },
    ],
  },
  {
    id: 'tranche-4b-3',
    trancheNumber: 3,
    title: 'الدفعة الثالثة — استهداف رحلات المطار والشركات والمشاوير المجدولة (B2B)',
    targetApp: '4B',
    plannedDate: '2027-01-25',
    totalAmount: 35000,
    disbursedAmount: 0,
    status: 'مخطط',
    summary:
      'إطلاق باقات الشركات، مشاوير المطار ذهاباً وعودة، وحملات تعاقدات المؤسسات.',
    notes: 'موازاة مع تفعيل قسم التعاقدات الخارجية في الشؤون القانونية والإدارية.',
    allocations: [
      {
        id: 'alc-3-1',
        channel: 'حملات جوجل (Google Ads Search B2B)',
        amount: 12250,
        sharePct: 35,
        targetKpi: '50 شركة متعاقدة مبدئياً',
        notes: 'استهداف كلمات توصيل موظفين ورحلات مطار القاهرة',
      },
      {
        id: 'alc-3-2',
        channel: 'إعلانات ميتا (Meta / LinkedIn B2B)',
        amount: 8750,
        sharePct: 25,
        targetKpi: '150 طلب تسعير شركات',
        notes: 'حملات Lead Gen للمدراء الماليين والإداريين',
      },
      {
        id: 'alc-3-3',
        channel: 'عروض وحوافز الشركات والركاب (Incentives)',
        amount: 8750,
        sharePct: 25,
        targetKpi: 'خصومات فواتير مجمعة للشركات',
        notes: 'حسابات ائتمانية للشركات وتخفيضات شهرية',
      },
      {
        id: 'alc-3-4',
        channel: 'مطبوعات وهدايا تعاقدية ميدانية',
        amount: 5250,
        sharePct: 15,
        targetKpi: 'مجلدات تعاقد B2B ونماذج العقود',
        notes: 'تجهيز ملفات العروض للشركات وزيارات مسؤولي المبيعات',
      },
    ],
  },
];

const FUTURE_GROUPS: Array<{ value: FutureProjectGroup; label: string }> = [
  { value: 'daro', label: 'منصة دارو (DARO)' },
  { value: 'wikala', label: 'منصة وكالة (WIKALA)' },
  { value: 'kuwait_subsidiary', label: 'الشركة المصرية الكويتية' },
  { value: 'future_ideas', label: 'أفكار ومشاريع مستقبلية عامة' },
];

const TRANCHE_STATUS_OPTIONS: MarketingTrancheItem['status'][] = [
  'مخطط',
  'معتمد للصرف',
  'جاري الصرف',
  'منصرف بالكامل',
  'مؤجل',
];

function mapTrancheStatusForTone(status: MarketingTrancheItem['status']): string {
  if (status === 'معتمد للصرف') return 'معتمد';
  if (status === 'جاري الصرف') return 'جاري';
  if (status === 'منصرف بالكامل') return 'مكتمل';
  if (status === 'مؤجل') return 'معلق';
  return 'مخطط';
}

interface MarketingTranchesPlanProps {
  tranches: MarketingTrancheItem[];
  canEdit: boolean;
  currency: string;
  marketingMembers: AppUserAccount[];
  currentUser?: AppUserAccount;
  onNavigateView?: (view: ViewId) => void;
  onUpdateTranches: (tranches: MarketingTrancheItem[]) => void;
  notify: (msg: string) => void;
  initialLayout?: 'cards' | 'table' | 'timeline';
}

export const MarketingTranchesPlan: React.FC<MarketingTranchesPlanProps> = ({
  tranches,
  canEdit,
  currency,
  marketingMembers,
  currentUser,
  onNavigateView,
  onUpdateTranches,
  notify,
  initialLayout = 'cards',
}) => {
  const [layout, setLayout] = useState<'cards' | 'table' | 'timeline'>(initialLayout);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTranche, setEditingTranche] = useState<MarketingTrancheItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MarketingTrancheItem | null>(null);
  const [moveFutureTarget, setMoveFutureTarget] = useState<MarketingTrancheItem | null>(null);
  const [moveFutureGroup, setMoveFutureGroup] = useState<FutureProjectGroup>('future_ideas');
  const [inspected, setInspected] = useState<{
    title: string;
    subtitle?: string;
    fields: InspectorField[];
  } | null>(null);

  // New Tranche Form State
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('50000');
  const [newDate, setNewDate] = useState(() => getCairoTodayIso());
  const [newStatus, setNewStatus] = useState<MarketingTrancheItem['status']>('مخطط');
  const [newSummary, setNewSummary] = useState('');
  const [newAllocations, setNewAllocations] = useState<MarketingTrancheAllocation[]>([
    {
      id: 'alc-meta',
      channel: 'إعلانات ميتا (Meta / Instagram)',
      amount: 17500,
      sharePct: 35,
      targetKpi: '2,500 تنزيل + 300 كابتن',
      notes: 'حملات تثبيت التطبيق وتوليد الكباتن',
    },
    {
      id: 'alc-google',
      channel: 'حملات جوجل (Google Ads / UAC)',
      amount: 12500,
      sharePct: 25,
      targetKpi: '1,800 مستخدم رحلات نشط',
      notes: 'Google App Campaigns',
    },
    {
      id: 'alc-tiktok',
      channel: 'تيك توك وسوشيال ميديا (TikTok Ads)',
      amount: 7500,
      sharePct: 15,
      targetKpi: 'فيديوهات ريلز سريعة',
      notes: 'محتوى توعوي ومسابقات',
    },
    {
      id: 'alc-fleet',
      channel: 'دعاية ميدانية وتغليف كباتن (Fleet & Field)',
      amount: 7500,
      sharePct: 15,
      targetKpi: '100 سيارة استيكر وتيشرتات',
      notes: 'مقر المعادي ومراكز الفحص',
    },
    {
      id: 'alc-promo',
      channel: 'عروض ترويجية للركاب (Rider Promo Code)',
      amount: 5000,
      sharePct: 10,
      targetKpi: 'خصم 20% أول رحلة',
      notes: 'كود FIRST4B الترويجي',
    },
  ]);

  const orderedTranches = useMemo(
    () => [...tranches].sort((a, b) => Number(a.trancheNumber || 0) - Number(b.trancheNumber || 0)),
    [tranches]
  );

  // Overall KPIs
  const totalPlannedBudget = useMemo(
    () => orderedTranches.reduce((sum, t) => sum + Number(t.totalAmount || 0), 0),
    [orderedTranches]
  );

  const totalDisbursedBudget = useMemo(
    () => orderedTranches.reduce((sum, t) => sum + Number(t.disbursedAmount || 0), 0),
    [orderedTranches]
  );

  // Recalculate allocation amounts when sharePct changes
  const handleAllocationPctChange = (
    index: number,
    newPct: number,
    isEdit = false,
    targetItem?: MarketingTrancheItem
  ) => {
    const clampedPct = Math.max(0, Math.min(100, newPct));
    if (isEdit && targetItem) {
      const baseTotal = Number(targetItem.totalAmount || 0);
      const updatedAlloc = targetItem.allocations.map((a, idx) => {
        if (idx !== index) return a;
        return {
          ...a,
          sharePct: clampedPct,
          amount: Math.round((baseTotal * clampedPct) / 100),
        };
      });
      setEditingTranche({ ...targetItem, allocations: updatedAlloc });
    } else {
      const baseTotal = Number(newAmount) || 0;
      setNewAllocations((prev) =>
        prev.map((a, idx) => {
          if (idx !== index) return a;
          return {
            ...a,
            sharePct: clampedPct,
            amount: Math.round((baseTotal * clampedPct) / 100),
          };
        })
      );
    }
  };

  const handleCreateTranche = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newTitle.trim()) return;
    const num =
      orderedTranches.reduce((max, t) => Math.max(max, Number(t.trancheNumber || 0)), 0) + 1;
    const total = Math.max(0, Number(newAmount) || 0);
    const item: MarketingTrancheItem = {
      id: `tranche-${Date.now()}`,
      trancheNumber: num,
      title: newTitle.trim(),
      targetApp: '4B',
      plannedDate: newDate,
      totalAmount: total,
      disbursedAmount: 0,
      status: newStatus,
      summary: newSummary.trim() || `الدفعة رقم ${num} لميزانية التسويق لتطبيق 4B`,
      allocations: newAllocations.map((a) => ({
        ...a,
        amount: Math.round((total * a.sharePct) / 100),
      })),
      createdAt: new Date().toISOString(),
    };
    const updated = await saveMarketingTranche(item);
    onUpdateTranches(updated);
    setShowAddModal(false);
    setNewTitle('');
    setNewSummary('');
    notify(`تمت إضافة الدفعة #${num} «${item.title}» بنجاح.`);
  };

  const handleSaveEditTranche = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTranche || !editingTranche.title.trim()) return;
    const updated = await saveMarketingTranche({
      ...editingTranche,
      updatedAt: new Date().toISOString(),
    });
    onUpdateTranches(updated);
    setEditingTranche(null);
    notify('تم حفظ تعديلات دفعة الميزانية بنجاح.');
  };

  const handleQuickStatusChange = async (
    tranche: MarketingTrancheItem,
    nextStatus: MarketingTrancheItem['status']
  ) => {
    if (!canEdit) return;
    const updated = await saveMarketingTranche({
      ...tranche,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
    onUpdateTranches(updated);
    notify(`تم تحديث حالة الدفعة #${tranche.trancheNumber} إلى «${nextStatus}».`);
  };

  const handleDeleteTrancheConfirm = async () => {
    if (!deleteTarget) return;
    const updated = await deleteMarketingTranche(deleteTarget.id);
    onUpdateTranches(updated);
    notify(`تم حذف الدفعة «${deleteTarget.title}».`);
    setDeleteTarget(null);
  };

  // Push to Approvals directly
  const handlePushApprovalRequest = async (tranche: MarketingTrancheItem) => {
    const req: ApprovalRequestRecord = {
      id: `appr-mkt-${Date.now()}`,
      requestCode: `APPR-MKT-${tranche.trancheNumber}-${Date.now().toString().slice(-4)}`,
      businessUnit: 'التسويق والحملات',
      requestType: 'ميزانية / مصروف',
      title: `اعتماد صرف: ${tranche.title}`,
      description: `مطلوب اعتماد صرف الدفعة التسويقية رقم ${tranche.trancheNumber} بقيمة ${tranche.totalAmount.toLocaleString('en-US')} ${currency}.\nالملخص: ${tranche.summary || ''}\nالقنوات المستهدفة: ${tranche.allocations.map((a) => `${a.channel} (${a.sharePct}%)`).join(' · ')}`,
      amountEgp: tranche.totalAmount,
      requesterUserId: currentUser?.id || 'admin',
      requesterName: stripJobTitleSuffix(currentUser?.displayLabel || 'مدير التسويق'),
      requesterDepartment: 'التسويق والدعاية',
      targetApproverRole: 'cfo',
      status: 'في انتظار الموافقة',
      decisionNote: '',
      decidedBy: '',
      riskLevel: 'medium',
      affectedSystems: 'حملات 4B الإعلانية والميزانية المعتمدة',
      createdAt: new Date().toISOString(),
    };
    await saveApprovalRequest(req);
    const updatedTranche: MarketingTrancheItem = {
      ...tranche,
      approvalRequestId: req.id,
      status: tranche.status === 'مخطط' ? 'مخطط' : tranche.status,
      updatedAt: new Date().toISOString(),
    };
    const latest = await saveMarketingTranche(updatedTranche);
    onUpdateTranches(latest);
    notify(
      `تم رفع طلب الاعتماد المالي (${req.requestCode}) بقيمة ${tranche.totalAmount.toLocaleString('en-US')} ${currency} بنجاح إلى مركز الاعتمادات.`
    );
  };

  // Convert allocations to actionable marketing tasks
  const handleConvertTrancheToTasks = async (tranche: MarketingTrancheItem) => {
    const assignee = marketingMembers[0] || currentUser;
    const assigneeId = assignee?.id || 'admin';
    const assigneeName = stripJobTitleSuffix(assignee?.displayLabel || 'محمد محسن');
    const assignedByName = stripJobTitleSuffix(currentUser?.displayLabel || 'الإدارة التنفيذية');
    const nowIso = getCairoTodayIso();
    const createdTimestamp = new Date().toISOString();

    const tasks: TaskAssignmentRecord[] = tranche.allocations.map((alloc, idx) => ({
      id: `task-mkt-tranche-${tranche.trancheNumber}-${idx}-${Date.now()}`,
      taskTitle: `تنفيذ قناة ${alloc.channel} — ${tranche.title}`,
      category: 'التسويق والدعاية',
      assigneeUserId: assigneeId,
      assigneeName,
      assignedBy: assignedByName,
      priority: 'عالية',
      status: 'لم يبدأ',
      startDate: nowIso,
      dueDate: tranche.plannedDate || nowIso,
      notificationNote: `حصة مخصصة: ${alloc.amount.toLocaleString('en-US')} ${currency} (${alloc.sharePct}%).\nالمستهدف: ${alloc.targetKpi || 'متابعة الحملة وتفعيل الإعلانات'}\n${alloc.notes || ''}`,
      createdAt: createdTimestamp,
    }));
    await saveTaskAssignmentsBatch(tasks);
    notify(
      `تم إنشاء ${tasks.length} مهام تسويقية تنفيذية للدفعة #${tranche.trancheNumber} وإسنادها لفريق التسويق بنجاح.`
    );
  };

  // Sync to General Ledger
  const handleSyncToLedger = async (tranche: MarketingTrancheItem) => {
    await saveLedgerEntry({
      id: `led-tranche-${Date.now()}`,
      entryNo: `JV-MKT-TR${tranche.trancheNumber}-${Date.now().toString().slice(-4)}`,
      entryDate: tranche.plannedDate || getCairoTodayIso(),
      entryType: 'مصروف',
      accountName: 'تسويق ودعاية — دفعات ميزانية الإطلاق',
      appScope: 'تطبيق 4B',
      description: `${tranche.title} (${tranche.allocations.length} قنوات)`,
      debitEgp: tranche.totalAmount,
      creditEgp: 0,
      status: tranche.status === 'معتمد للصرف' || tranche.status === 'منصرف بالكامل' ? 'مرحّل' : 'مراجعة',
      recordedBy: stripJobTitleSuffix(currentUser?.displayLabel || 'مدير التسويق'),
    });
    notify(
      `تم ترحيل قيد الميزانية للدفعة #${tranche.trancheNumber} بقيمة ${tranche.totalAmount.toLocaleString('en-US')} ${currency} إلى الدفتر العام بنجاح.`
    );
  };

  // Move Tranche to Future Projects
  const handleMoveToFutureConfirm = async () => {
    if (!moveFutureTarget) return;
    await moveGenericItemToFuture({
      sourceTable: 'marketing_tranches',
      sourceSection: 'marketing_tranche',
      sourceId: moveFutureTarget.id,
      title: moveFutureTarget.title,
      details: `دفعة ميزانية تسويق رقم ${moveFutureTarget.trancheNumber} بقيمة ${moveFutureTarget.totalAmount.toLocaleString('en-US')} ${currency} · مستهدفة لـ ${moveFutureTarget.targetApp}`,
      owner: stripJobTitleSuffix(currentUser?.displayLabel || 'فريق التسويق'),
      status: moveFutureTarget.status,
      projectGroup: moveFutureGroup,
      originalPayload: moveFutureTarget,
    });
    const latest = await deleteMarketingTranche(moveFutureTarget.id);
    onUpdateTranches(latest);
    notify(`تم عزل ونقل الدفعة «${moveFutureTarget.title}» إلى المشاريع المستقبلية بنجاح.`);
    setMoveFutureTarget(null);
  };

  // Timeline Nodes representation
  const timelineNodes: TimelineInfographicNode[] = useMemo(() => {
    return orderedTranches.map((tranche, idx) => {
      const tone = getSemanticToneForStatus({
        status: mapTrancheStatusForTone(tranche.status),
      });
      const channelsSummary = tranche.allocations
        .map((a) => `${a.channel}: ${a.sharePct}% (${a.amount.toLocaleString('en-US')} ${currency})`)
        .join('\n• ');

      return {
        id: tranche.id,
        orderNumber: tranche.trancheNumber || idx + 1,
        title: tranche.title,
        subtitle: `القيمة: ${tranche.totalAmount.toLocaleString('en-US')} ${currency} · التاريخ: ${tranche.plannedDate}`,
        description: `${tranche.summary || ''}\n\nتوزيع القنوات:\n• ${channelsSummary}`,
        phaseLabel: `الدفعة ${tranche.trancheNumber}`,
        ownerLabel: 'إدارة التسويق',
        dateLabel: tranche.plannedDate,
        statusLabel: tranche.status,
        tone: tone.tone,
        progressPct:
          tranche.totalAmount > 0
            ? Math.min(100, Math.round(((tranche.disbursedAmount || 0) / tranche.totalAmount) * 100))
            : 0,
        canEdit,
        canDelete: canEdit,
        canMove: canEdit,
        canConvertToTask: canEdit,
        onEdit: () => setEditingTranche(tranche),
        onDelete: () => setDeleteTarget(tranche),
        onMove: () => setMoveFutureTarget(tranche),
        onConvertToTask: () => handleConvertTrancheToTasks(tranche),
        extraFooter: (
          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            <button
              type="button"
              onClick={() => handlePushApprovalRequest(tranche)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30 text-[11px] font-bold hover:bg-emerald-600/25 cursor-pointer"
            >
              <BadgeCheck className="w-3.5 h-3.5" />
              <span>رفع طلب اعتماد مالي</span>
            </button>
            <button
              type="button"
              onClick={() => handleSyncToLedger(tranche)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/15 text-sky-800 dark:text-sky-200 border border-sky-500/30 text-[11px] font-bold hover:bg-sky-600/25 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>ترحيل للدفتر العام</span>
            </button>
          </div>
        ),
      };
    });
  }, [orderedTranches, canEdit, currency]);

  return (
    <div className="space-y-5">
      {/* KPI Cards for Marketing Tranches */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                إجمالي خطة ميزانية التسويق
              </p>
              <DollarSign className="w-5 h-5 royal-kpi-icon" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums royal-kpi-value mt-1.5">
              {totalPlannedBudget.toLocaleString('en-US')} {currency}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">
              مقسمة على {orderedTranches.length} دفعات زمنية
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الدفعة الأولى (الإطلاق التجريبي)
              </p>
              <Sparkles className="w-5 h-5 royal-kpi-icon" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums royal-kpi-value mt-1.5">
              {Number(orderedTranches[0]?.totalAmount || 50000).toLocaleString('en-US')} {currency}
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold mt-1">
              {orderedTranches[0]?.status || 'معتمد للصرف'} · {orderedTranches[0]?.allocations.length || 5} قنوات استهداف
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                المنصرف الفعلي حتى الآن
              </p>
              <Receipt className="w-5 h-5 royal-kpi-icon" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums royal-kpi-value mt-1.5">
              {totalDisbursedBudget.toLocaleString('en-US')} {currency}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">
              المتبقي المخطط:{' '}
              {Math.max(0, totalPlannedBudget - totalDisbursedBudget).toLocaleString('en-US')} {currency}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-gold">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                قنوات التوزيع المعتمدة
              </p>
              <PieChart className="w-5 h-5 royal-kpi-icon" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums royal-kpi-value mt-1.5">
              5 قنوات
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">
              Meta 35% · Google 25% · TikTok 15% · أسطول 15% · خصومات 10%
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {/* Toolbar & Layout Switcher */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-extrabold text-[var(--app-heading,var(--app-text))]">
              خطة الدفعات والتوزيع الزمني لميزانية التسويق
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
              تطبيق 4B حصراً
            </span>
          </div>
          <p className="text-xs text-[var(--app-muted)]">
            تقسيم تفصيلي للدفعات التسويقية (50 ألف ج.م للدفعة الأولى)، توزيع القنوات ونسب الصرف، وحسابات الـ KPIs وأدوات ERP للربط مع الاعتمادات والمهام.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Distinct Segmented Tab Bar */}
          <div className="ui-tab-bar">
            <button
              type="button"
              onClick={() => setLayout('cards')}
              className={`ui-tab-btn ${layout === 'cards' ? 'ui-tab-btn-active' : ''}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>بطاقات الدفعات</span>
            </button>
            <button
              type="button"
              onClick={() => setLayout('table')}
              className={`ui-tab-btn ${layout === 'table' ? 'ui-tab-btn-active' : ''}`}
            >
              <List className="w-3.5 h-3.5" />
              <span>جدول الحصص</span>
            </button>
            <button
              type="button"
              onClick={() => setLayout('timeline')}
              className={`ui-tab-btn ui-tab-btn-timeline ${layout === 'timeline' ? 'ui-tab-btn-active' : ''}`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>تايم لاين الدفعات</span>
            </button>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="royal-btn-green inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة دفعة ميزانية جديدة</span>
            </button>
          )}

          {/* Quick Cross-Navigation Links */}
          <div className="flex items-center gap-1">
            {onNavigateView && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateView('approvals')}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold text-[var(--app-accent)] hover:bg-[var(--app-surface-2)] cursor-pointer inline-flex items-center gap-1"
                  title="الانتقال إلى مركز الاعتمادات المالية"
                >
                  <span>الاعتمادات</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('task-routing')}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold text-[var(--app-accent)] hover:bg-[var(--app-surface-2)] cursor-pointer inline-flex items-center gap-1"
                  title="الانتقال إلى مركز المهام"
                >
                  <span>المهام</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main View Mode Content */}
      {layout === 'timeline' ? (
        <UniversalTimelineInfographic
          title="التايم لاين التفاعلي لدفعات ميزانية التسويق"
          subtitle="تتبع زمني متسلسل للدفعات، نسب القنوات الإعلانية، وتفاصيل الاعتماد المالي وفق مخطط إطلاق تطبيق 4B"
          items={timelineNodes}
          onAddNew={canEdit ? () => setShowAddModal(true) : undefined}
          addNewLabel="إضافة دفعة ميزانية"
        />
      ) : layout === 'table' ? (
        <div className="card-2027 overflow-hidden">
          <div className="table-responsive-container">
            <table className="w-full ui-table-compact border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                  <th className="text-right">#</th>
                  <th className="text-right">الدفعة</th>
                  <th className="text-right">تاريخ الاستحقاق</th>
                  <th className="text-right">القيمة الكلية</th>
                  <th className="text-right">توزيع القنوات الرئيسية</th>
                  <th className="text-right">الحالة</th>
                  <th className="text-right">تحكم وإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {orderedTranches.map((tranche, idx) => {
                  const tone = getSemanticToneForStatus({
                    status: mapTrancheStatusForTone(tranche.status),
                  });
                  return (
                    <tr key={tranche.id} className="hover:bg-[var(--app-surface-2)]/50">
                      <td className="font-mono font-bold text-[var(--app-accent)]">{idx + 1}</td>
                      <td className="font-bold">
                        <div className="ui-table-cell-truncate" title={tranche.title}>
                          <p className="text-[var(--app-text)] truncate">{tranche.title}</p>
                          <p className="text-[11px] text-[var(--app-muted)] truncate">
                            {tranche.summary}
                          </p>
                        </div>
                      </td>
                      <td className="font-mono tabular-nums text-xs" dir="ltr">
                        {tranche.plannedDate}
                      </td>
                      <td className="font-mono font-extrabold text-sm tabular-nums text-[var(--app-accent)]">
                        {tranche.totalAmount.toLocaleString('en-US')} {currency}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1 max-w-[260px]">
                          {tranche.allocations.map((a) => (
                            <span
                              key={a.id}
                              className="px-1.5 py-0.5 rounded text-[10px] bg-[var(--app-surface-2)] border border-[var(--app-border)] font-medium"
                            >
                              {a.channel.split(' ')[0]} ({a.sharePct}%)
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <select
                          aria-label={`حالة ${tranche.title}`}
                          disabled={!canEdit}
                          value={tranche.status}
                          onChange={(e) =>
                            handleQuickStatusChange(
                              tranche,
                              e.target.value as MarketingTrancheItem['status']
                            )
                          }
                          className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${tone.badgeBgClass}`}
                        >
                          {TRANCHE_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          {canEdit && (
                            <>
                              <IconActionButton
                                icon={Edit3}
                                label="تعديل الدفعة وتوزيع الحصص"
                                tone="amber"
                                onClick={() => setEditingTranche(tranche)}
                              />
                              <IconActionButton
                                icon={BadgeCheck}
                                label="رفع طلب اعتماد مالي"
                                tone="emerald"
                                onClick={() => handlePushApprovalRequest(tranche)}
                              />
                              <IconActionButton
                                icon={Send}
                                label="تحويل لمهام تسويقية تنفيذية"
                                tone="blue"
                                onClick={() => handleConvertTrancheToTasks(tranche)}
                              />
                              <IconActionButton
                                icon={Receipt}
                                label="ترحيل للدفتر العام"
                                tone="accent"
                                onClick={() => handleSyncToLedger(tranche)}
                              />
                              <IconActionButton
                                icon={FolderOutput}
                                label="نقل للمشاريع المستقبلية"
                                tone="purple"
                                onClick={() => setMoveFutureTarget(tranche)}
                              />
                              <IconActionButton
                                icon={Trash2}
                                label="حذف الدفعة"
                                tone="red"
                                onClick={() => setDeleteTarget(tranche)}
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
        /* Cards View */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {orderedTranches.map((tranche, idx) => {
            const tone = getSemanticToneForStatus({
              status: mapTrancheStatusForTone(tranche.status),
            });
            const serial = String(idx + 1).padStart(2, '0');
            const spentPct =
              tranche.totalAmount > 0
                ? Math.min(
                    100,
                    Math.round(((tranche.disbursedAmount || 0) / tranche.totalAmount) * 100)
                  )
                : 0;

            return (
              <div key={tranche.id} className="royal-task-card flex flex-col justify-between">
                <div>
                  {/* Card Header */}
                  <div
                    className={`rounded-t-[15px] px-4 py-3 flex items-center justify-between gap-2 ${tone.headerClass}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-full font-mono text-xs font-extrabold tabular-nums royal-dept-num-badge shrink-0">
                        {serial}
                      </span>
                      <div className="min-w-0">
                        <span className="block font-mono text-[10px] text-amber-200 font-bold" dir="ltr">
                          {tranche.plannedDate} · {tranche.targetApp}
                        </span>
                        <h4 className="text-sm font-bold truncate">{tranche.title}</h4>
                      </div>
                    </div>
                    <div className="text-left shrink-0">
                      <span className="text-base font-extrabold font-mono tabular-nums text-[var(--app-gold)]">
                        {tranche.totalAmount.toLocaleString('en-US')} {currency}
                      </span>
                    </div>
                  </div>

                  {/* Body & Allocations */}
                  <div className="p-4 space-y-4">
                    {tranche.summary && (
                      <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                        {tranche.summary}
                      </p>
                    )}

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className="text-[var(--app-muted)]">حالة الصرف الفعلي:</span>
                        <span className="font-mono tabular-nums text-[var(--app-accent)]">
                          {(tranche.disbursedAmount || 0).toLocaleString('en-US')} /{' '}
                          {tranche.totalAmount.toLocaleString('en-US')} {currency} ({spentPct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[var(--app-surface-2)] overflow-hidden border border-[var(--app-border)]">
                        <div
                          className="h-full bg-[var(--app-accent)] transition-all duration-300 rounded-full"
                          style={{ width: `${spentPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Channel Breakdown */}
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                        <span className="flex items-center gap-1.5">
                          <PieChart className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                          <span>توزيع القنوات والمستهدفات التفصيلية:</span>
                        </span>
                        <span className="text-[11px] font-mono text-[var(--app-muted)]">
                          {tranche.allocations.length} قنوات
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {tranche.allocations.map((alloc) => (
                          <div
                            key={alloc.id}
                            className="p-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 text-xs flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-bold">
                                <span>{alloc.channel}</span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--app-accent)]/15 text-[var(--app-accent)]">
                                  {alloc.sharePct}%
                                </span>
                              </div>
                              {alloc.targetKpi && (
                                <p className="text-[11px] text-[var(--app-muted)] mt-0.5 line-clamp-1">
                                  🎯 {alloc.targetKpi}
                                </p>
                              )}
                            </div>
                            <div className="text-left font-mono font-bold tabular-nums text-xs">
                              {alloc.amount.toLocaleString('en-US')} {currency}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="p-4 pt-2 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`تغيير حالة ${tranche.title}`}
                      disabled={!canEdit}
                      value={tranche.status}
                      onChange={(e) =>
                        handleQuickStatusChange(
                          tranche,
                          e.target.value as MarketingTrancheItem['status']
                        )
                      }
                      className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${tone.badgeBgClass}`}
                    >
                      {TRANCHE_STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setInspected({
                          title: tranche.title,
                          subtitle: `الدفعة رقم ${tranche.trancheNumber} · ${tranche.plannedDate}`,
                          fields: [
                            { label: 'رقم الدفعة', value: String(tranche.trancheNumber) },
                            { label: 'تاريخ الاستحقاق', value: tranche.plannedDate, dir: 'ltr' },
                            { label: 'المشروع المستهدف', value: tranche.targetApp },
                            {
                              label: 'القيمة الكلية',
                              value: `${tranche.totalAmount.toLocaleString('en-US')} ${currency}`,
                            },
                            {
                              label: 'المنصرف الفعلي',
                              value: `${(tranche.disbursedAmount || 0).toLocaleString('en-US')} ${currency}`,
                            },
                            { label: 'الحالة', value: tranche.status },
                            { label: 'الملخص', value: tranche.summary || '—' },
                            { label: 'الملاحظات', value: tranche.notes || '—' },
                          ],
                        })
                      }
                      className="text-[11px] font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                    >
                      معاينة البطاقة
                    </button>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <IconActionButton
                        icon={Edit3}
                        label="تعديل وتوزيع الحصص"
                        tone="amber"
                        onClick={() => setEditingTranche(tranche)}
                      />
                      <IconActionButton
                        icon={BadgeCheck}
                        label="رفع طلب اعتماد مالي مباشر"
                        tone="emerald"
                        onClick={() => handlePushApprovalRequest(tranche)}
                      />
                      <IconActionButton
                        icon={Send}
                        label="تحويل لمهام تسويقية تنفيذية"
                        tone="blue"
                        onClick={() => handleConvertTrancheToTasks(tranche)}
                      />
                      <IconActionButton
                        icon={Receipt}
                        label="ترحيل للدفتر العام"
                        tone="accent"
                        onClick={() => handleSyncToLedger(tranche)}
                      />
                      <IconActionButton
                        icon={FolderOutput}
                        label="نقل للمشاريع المستقبلية"
                        tone="purple"
                        onClick={() => setMoveFutureTarget(tranche)}
                      />
                      <IconActionButton
                        icon={Trash2}
                        label="حذف الدفعة"
                        tone="red"
                        onClick={() => setDeleteTarget(tranche)}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Tranche Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleCreateTranche}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-2xl p-5 space-y-4 bg-[var(--app-surface)] text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold">إضافة دفعة ميزانية تسويقية جديدة</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  عنوان ومسمى الدفعة *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="مثال: الدفعة الرابعة — حملة عروض شهر رمضان وركاب المطار"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  إجمالي الدفعة ({currency}) *
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  step={500}
                  dir="ltr"
                  value={newAmount}
                  onChange={(e) => {
                    const amt = e.target.value;
                    setNewAmount(amt);
                    const val = Number(amt) || 0;
                    setNewAllocations((prev) =>
                      prev.map((a) => ({
                        ...a,
                        amount: Math.round((val * a.sharePct) / 100),
                      }))
                    );
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  تاريخ الصرف المستهدف
                </label>
                <input
                  type="date"
                  dir="ltr"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">الحالة</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as MarketingTrancheItem['status'])}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
                >
                  {TRANCHE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  المشروع المستهدف
                </label>
                <input
                  type="text"
                  disabled
                  value="تطبيق 4B"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-bold text-emerald-700 dark:text-emerald-300"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">
                الملخص والغرض التشغيلي
              </label>
              <textarea
                rows={2}
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="أهداف الحملة والمناطق المستهدفة ومخرجات الإطلاق..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>

            {/* Dynamic Allocation Breakdown */}
            <div className="space-y-2 pt-2 border-t border-[var(--app-border)]">
              <div className="flex items-center justify-between">
                <span className="font-bold flex items-center gap-1.5">
                  <PieChart className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                  <span>توزيع القنوات والنسب المئوية (الحاسبة الفورية):</span>
                </span>
                <span className="font-mono text-[11px] font-bold text-[var(--app-accent)]">
                  الإجمالي: {newAllocations.reduce((s, a) => s + a.sharePct, 0)}% ={' '}
                  {newAllocations.reduce((s, a) => s + a.amount, 0).toLocaleString('en-US')}{' '}
                  {currency}
                </span>
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {newAllocations.map((alloc, idx) => (
                  <div
                    key={alloc.id}
                    className="p-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 grid grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={alloc.channel}
                      onChange={(e) =>
                        setNewAllocations((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, channel: e.target.value } : x))
                        )
                      }
                      className="col-span-5 px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                    />
                    <div className="col-span-3 flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={alloc.sharePct}
                        onChange={(e) => handleAllocationPctChange(idx, Number(e.target.value) || 0)}
                        className="w-14 px-1.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-center font-mono font-bold"
                      />
                      <span className="text-[11px] text-[var(--app-muted)]">%</span>
                    </div>
                    <div className="col-span-4 text-left font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {alloc.amount.toLocaleString('en-US')} {currency}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="royal-btn-green px-5 py-2 rounded-xl text-xs font-bold cursor-pointer shadow-sm"
              >
                تأكيد إضافة الدفعة
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Tranche Modal */}
      {editingTranche && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingTranche(null)}
        >
          <form
            onSubmit={handleSaveEditTranche}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-2xl p-5 space-y-4 bg-[var(--app-surface)] text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold">
                تعديل الدفعة #{editingTranche.trancheNumber} ({editingTranche.title})
              </h3>
              <button
                type="button"
                onClick={() => setEditingTranche(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  عنوان الدفعة *
                </label>
                <input
                  type="text"
                  required
                  value={editingTranche.title}
                  onChange={(e) =>
                    setEditingTranche({ ...editingTranche, title: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  القيمة الكلية ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  dir="ltr"
                  value={editingTranche.totalAmount}
                  onChange={(e) => {
                    const total = Number(e.target.value) || 0;
                    const recomputed = editingTranche.allocations.map((a) => ({
                      ...a,
                      amount: Math.round((total * a.sharePct) / 100),
                    }));
                    setEditingTranche({
                      ...editingTranche,
                      totalAmount: total,
                      allocations: recomputed,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  تاريخ الاستحقاق
                </label>
                <input
                  type="date"
                  dir="ltr"
                  value={editingTranche.plannedDate}
                  onChange={(e) =>
                    setEditingTranche({ ...editingTranche, plannedDate: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  المنصرف الفعلي
                </label>
                <input
                  type="number"
                  min={0}
                  dir="ltr"
                  value={editingTranche.disbursedAmount || 0}
                  onChange={(e) =>
                    setEditingTranche({
                      ...editingTranche,
                      disbursedAmount: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">الحالة</label>
                <select
                  value={editingTranche.status}
                  onChange={(e) =>
                    setEditingTranche({
                      ...editingTranche,
                      status: e.target.value as MarketingTrancheItem['status'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                >
                  {TRANCHE_STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">الملخص</label>
              <textarea
                rows={2}
                value={editingTranche.summary || ''}
                onChange={(e) =>
                  setEditingTranche({ ...editingTranche, summary: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
            </div>

            {/* Channels Allocations Editor */}
            <div className="space-y-2 pt-2 border-t border-[var(--app-border)]">
              <div className="flex items-center justify-between">
                <span className="font-bold flex items-center gap-1.5">
                  <PieChart className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                  <span>تعديل نسب القنوات والمبالغ:</span>
                </span>
                <span className="font-mono text-[11px] font-bold text-[var(--app-accent)]">
                  المجموع: {editingTranche.allocations.reduce((s, a) => s + a.sharePct, 0)}%
                </span>
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {editingTranche.allocations.map((alloc, idx) => (
                  <div
                    key={alloc.id}
                    className="p-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 grid grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={alloc.channel}
                      onChange={(e) =>
                        setEditingTranche({
                          ...editingTranche,
                          allocations: editingTranche.allocations.map((x, i) =>
                            i === idx ? { ...x, channel: e.target.value } : x
                          ),
                        })
                      }
                      className="col-span-5 px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                    />
                    <div className="col-span-3 flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={alloc.sharePct}
                        onChange={(e) =>
                          handleAllocationPctChange(
                            idx,
                            Number(e.target.value) || 0,
                            true,
                            editingTranche
                          )
                        }
                        className="w-14 px-1.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-center font-mono font-bold"
                      />
                      <span className="text-[11px] text-[var(--app-muted)]">%</span>
                    </div>
                    <div className="col-span-4 text-left font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {alloc.amount.toLocaleString('en-US')} {currency}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setEditingTranche(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="royal-btn-green px-5 py-2 rounded-xl text-xs font-bold cursor-pointer shadow-sm"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Target Modal */}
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
              تأكيد حذف دفعة الميزانية ({deleteTarget.title})
            </h3>
            <p className="text-[var(--app-muted)]">
              هل أنت متأكد من حذف هذه الدفعة بقيمة{' '}
              <strong className="text-[var(--app-text)]">
                {deleteTarget.totalAmount.toLocaleString('en-US')} {currency}
              </strong>
              ؟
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
                onClick={handleDeleteTrancheConfirm}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Tranche to Future Modal */}
      {moveFutureTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMoveFutureTarget(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleMoveToFutureConfirm();
            }}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">عزل ونقل الدفعة للمشاريع المستقبلية</h3>
            <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
              {moveFutureTarget.title} — {moveFutureTarget.totalAmount.toLocaleString('en-US')}{' '}
              {currency}
            </div>
            <p className="text-[var(--app-muted)] leading-relaxed">
              وفق توجيهات العزل التام لمنصة 4B، سيتم نقل هذه الدفعة إلى قسم المشاريع المستقبلية والشركات التابعة وإزالتها من سجل 4B.
            </p>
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

      {/* Inspector Modal */}
      <RowInspectorModal
        open={Boolean(inspected)}
        onClose={() => setInspected(null)}
        title={inspected?.title || ''}
        subtitle={inspected?.subtitle}
        fields={inspected?.fields || []}
      />
    </div>
  );
};
