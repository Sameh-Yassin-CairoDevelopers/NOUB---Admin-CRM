import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardList,
  Edit3,
  FolderOutput,
  GitBranch,
  LayoutGrid,
  List,
  Lock,
  Megaphone,
  Plus,
  Receipt,
  Save,
  Send,
  Split,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  deleteLedgerEntry,
  deleteMarketingAppProgress,
  deleteMarketingTopic,
  fetchCompanySettings,
  getCompanySettingsLocal,
  getMarketingAppProgressLocal,
  loadLedgerEntries,
  loadMarketingAppProgress,
  loadMarketingTopics,
  loadMarketingTranches,
  moveGenericItemToFuture,
  moveMarketingTopicsToFutureApi,
  saveLedgerEntry,
  saveMarketingAppProgress,
  saveMarketingTopic,
  saveMarketingTranche,
  saveTaskAssignmentsBatch,
} from '../lib/dataService';
import {
  getAppUsers,
  loadAppUsersFromSupabase,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import {
  SEMANTIC_COLOR_LEGEND,
  getCairoTodayIso,
  getSemanticToneForStatus,
} from '../lib/semanticColors';
import type {
  AppUserAccount,
  CompanySettings,
  FutureProjectGroup,
  LedgerEntryItem,
  MarketingAppProgressRecord,
  MarketingTopicItem,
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
import {
  DEFAULT_INITIAL_TRANCHES,
  MarketingTranchesPlan,
} from './MarketingTranchesPlan';

interface MarketingWorkspaceViewProps {
  sectionMode?: 'team-topics' | 'budget';
  canEdit?: boolean;
  canViewCosts?: boolean;
  currentUser?: AppUserAccount;
  onNavigateView?: (view: ViewId) => void;
}

const TOPIC_STATUS_OPTIONS: MarketingTopicItem['status'][] = [
  'معلق',
  'جاري التجهيز',
  'معتمد للنشر',
  'تم النشر',
];

const STATUS_BADGE: Record<MarketingTopicItem['status'], string> = {
  معلق: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'جاري التجهيز': 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  'معتمد للنشر': 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30',
  'تم النشر': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
};

const FUTURE_GROUPS: Array<{ value: FutureProjectGroup; label: string }> = [
  { value: 'daro', label: 'منصة دارو (DARO)' },
  { value: 'wikala', label: 'منصة وكالة (WIKALA)' },
  { value: 'kuwait_subsidiary', label: 'الشركة المصرية الكويتية' },
  { value: 'future_ideas', label: 'أفكار ومشاريع مستقبلية عامة' },
];

export const MarketingWorkspaceView: React.FC<MarketingWorkspaceViewProps> = ({
  sectionMode = 'team-topics',
  canEdit = true,
  canViewCosts = false,
  currentUser,
  onNavigateView,
}) => {
  const [topics, setTopics] = useState<MarketingTopicItem[]>([]);
  const [appProgress, setAppProgress] = useState<MarketingAppProgressRecord[]>(() =>
    getMarketingAppProgressLocal()
  );
  const [companySettings, setCompanySettings] = useState<CompanySettings>(() =>
    getCompanySettingsLocal()
  );
  const [teamUsers, setTeamUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  // Topics state
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [savingProgId, setSavingProgId] = useState<string | null>(null);
  const [savedProgId, setSavedProgId] = useState<string | null>(null);
  const [topicsLayout, setTopicsLayout] = useState<'cards' | 'table' | 'timeline'>('cards');
  const [mktTab, setMktTab] = useState<'topics' | 'progress' | 'team-plan'>('topics');
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [bulkTopicStatus, setBulkTopicStatus] = useState<'' | MarketingTopicItem['status']>('');
  const [bulkTopicBusy, setBulkTopicBusy] = useState(false);

  // Add topic
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicApp, setNewTopicApp] = useState('عام');
  const [newTopicMonth, setNewTopicMonth] = useState('');
  const [newTopicOwner, setNewTopicOwner] = useState('');
  const [newTopicNotes, setNewTopicNotes] = useState('');

  // Edit / Move / Task modals for Topics
  const [editingTopic, setEditingTopic] = useState<MarketingTopicItem | null>(null);
  const [deleteTopicTarget, setDeleteTopicTarget] = useState<MarketingTopicItem | null>(null);
  const [moveTopicTargets, setMoveTopicTargets] = useState<MarketingTopicItem[] | null>(null);
  const [moveFutureGroup, setMoveFutureGroup] =
    useState<FutureProjectGroup>('future_ideas');
  const [topicTaskTarget, setTopicTaskTarget] = useState<MarketingTopicItem | null>(null);
  const [topicTaskAssigneeId, setTopicTaskAssigneeId] = useState(currentUser?.id || '');

  // Add Project Progress state
  const [showAddProgress, setShowAddProgress] = useState(false);
  const [newProgCode, setNewProgCode] = useState<'4B' | 'WIKALA' | 'DARO'>('4B');
  const [newProgName, setNewProgName] = useState('');
  const [newProgStage, setNewProgStage] = useState('الإعداد والتجهيز');

  // Budget Mode state
  const [budgetSubTab, setBudgetSubTab] = useState<'tranches' | 'ledger' | 'timeline'>('tranches');
  const [marketingTranches, setMarketingTranches] = useState<MarketingTrancheItem[]>([]);
  const [budgetLayout, setBudgetLayout] = useState<'cards' | 'table' | 'timeline'>('cards');
  const [showAddBudget, setShowAddBudget] = useState(false);
  const [newBudgetDesc, setNewBudgetDesc] = useState('');
  const [newBudgetAccount, setNewBudgetAccount] = useState('تسويق ودعاية — حملات رقمية');
  const [newBudgetScope, setNewBudgetScope] = useState('تطبيق 4B');
  const [newBudgetAmount, setNewBudgetAmount] = useState('5000');
  const [newBudgetDate, setNewBudgetDate] = useState(() => getCairoTodayIso());
  const [newBudgetStatus, setNewBudgetStatus] = useState<LedgerEntryItem['status']>('مراجعة');

  const [editingBudget, setEditingBudget] = useState<LedgerEntryItem | null>(null);
  const [deleteBudgetTarget, setDeleteBudgetTarget] = useState<LedgerEntryItem | null>(null);
  const [moveBudgetTarget, setMoveBudgetTarget] = useState<LedgerEntryItem | null>(null);
  const [splitBudgetSource, setSplitBudgetSource] = useState<LedgerEntryItem | null>(null);
  const [splitAllocations, setSplitAllocations] = useState<
    Array<{ scope: string; description: string; amount: string }>
  >([
    { scope: 'تطبيق 4B', description: 'حصة الإطلاق الأساسي', amount: '0' },
    { scope: 'حملات التواصل', description: 'حصة الإعلانات الممولة', amount: '0' },
  ]);

  const [inspected, setInspected] = useState<{
    title: string;
    subtitle?: string;
    fields: InspectorField[];
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      loadMarketingTopics(),
      loadMarketingAppProgress(),
      fetchCompanySettings(),
      loadAppUsersFromSupabase(),
      loadLedgerEntries(),
      loadMarketingTranches(),
    ]).then(async ([rows, progRows, settings, users, ledger, tranchesLoaded]) => {
      if (!mounted) return;
      setTopics([...rows].sort((a, b) => Number(a.topicNumber || 0) - Number(b.topicNumber || 0)));
      setAppProgress(progRows);
      setCompanySettings(settings);
      setTeamUsers(users);
      setLedgerEntries(ledger);
      if (tranchesLoaded && tranchesLoaded.length > 0) {
        setMarketingTranches(tranchesLoaded);
      } else {
        for (const item of DEFAULT_INITIAL_TRANCHES) {
          await saveMarketingTranche(item);
        }
        setMarketingTranches(DEFAULT_INITIAL_TRANCHES);
      }
      if (settings.projects.length > 0) {
        const firstProj = settings.projects[0];
        setNewTopicApp(typeof firstProj === 'string' ? firstProj : firstProj.name);
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const notify = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner((curr) => (curr === msg ? null : curr)), 3500);
  };

  const activeUsers = useMemo(
    () => teamUsers.filter((u) => u.active && u.accountType !== 'external_partner'),
    [teamUsers]
  );

  const marketingMembers = useMemo(() => {
    const marketingOnly = activeUsers.filter((u) =>
      `${u.department || ''} ${u.jobTitle || ''}`.toLowerCase().match(/تسويق|دعاية|marketing|media/)
    );
    return marketingOnly.length > 0 ? marketingOnly : activeUsers;
  }, [activeUsers]);

  const marketingLedger = useMemo(
    () =>
      ledgerEntries.filter((e) =>
        `${e.accountName} ${e.description} ${e.appScope}`
          .toLowerCase()
          .match(/تسويق|دعاية|حملة|حملات|إعلان|marketing|ads/)
      ),
    [ledgerEntries]
  );

  const approvedMarketingLedgerCount = useMemo(
    () => marketingLedger.filter((e) => e.ownerApprovalStatus === 'approved_by_owner').length,
    [marketingLedger]
  );

  const totalMarketingSpend = useMemo(
    () =>
      marketingLedger
        .filter((e) => e.ownerApprovalStatus === 'approved_by_owner')
        .reduce((sum, e) => sum + Number(e.debitEgp || 0), 0),
    [marketingLedger]
  );

  const orderedTopics = useMemo(
    () => [...topics].sort((a, b) => Number(a.topicNumber || 0) - Number(b.topicNumber || 0)),
    [topics]
  );

  const handleTopicChange = (
    id: string,
    patch: Partial<
      Pick<
        MarketingTopicItem,
        'topicNumber' | 'title' | 'targetApp' | 'rolloutMonth' | 'owner' | 'status' | 'notes'
      >
    >
  ) => {
    setTopics((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleSaveTopic = async (topic: MarketingTopicItem) => {
    if (!canEdit) return;
    setSavingId(topic.id);
    const updated = await saveMarketingTopic({
      ...topic,
      topicNumber: Number(topic.topicNumber) || 1,
      title: topic.title.trim() || 'موضوع بدون عنوان',
    });
    setTopics([...updated].sort((a, b) => Number(a.topicNumber || 0) - Number(b.topicNumber || 0)));
    setSavingId(null);
    setSavedId(topic.id);
    setTimeout(() => setSavedId((curr) => (curr === topic.id ? null : curr)), 2500);
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newTopicTitle.trim()) return;
    const nextNum = topics.reduce((max, t) => Math.max(max, Number(t.topicNumber || 0)), 0) + 1;
    const newItem: MarketingTopicItem = {
      id: `mkt-topic-${Date.now()}`,
      topicNumber: nextNum,
      title: newTopicTitle.trim(),
      targetApp: newTopicApp || 'عام',
      rolloutMonth: newTopicMonth.trim() || new Date().toISOString().slice(0, 7),
      owner:
        newTopicOwner.trim() || stripJobTitleSuffix(currentUser?.displayLabel || 'فريق التسويق'),
      status: 'جاري التجهيز',
      notes: newTopicNotes.trim(),
    };
    const updated = await saveMarketingTopic(newItem);
    setTopics([...updated].sort((a, b) => Number(a.topicNumber || 0) - Number(b.topicNumber || 0)));
    setNewTopicTitle('');
    setNewTopicNotes('');
    setShowAddTopic(false);
    notify(`تم إضافة الحملة #${nextNum}.`);
  };

  const handleSaveTopicModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTopic || !editingTopic.title.trim()) return;
    await handleSaveTopic(editingTopic);
    setEditingTopic(null);
    notify('تم حفظ تعديلات الحملة بنجاح.');
  };

  const handleDeleteTopicConfirm = async () => {
    if (!deleteTopicTarget) return;
    const updated = await deleteMarketingTopic(deleteTopicTarget.id);
    setTopics([...updated].sort((a, b) => Number(a.topicNumber || 0) - Number(b.topicNumber || 0)));
    setSelectedTopicIds((prev) => prev.filter((id) => id !== deleteTopicTarget.id));
    notify(`تم حذف الحملة «${deleteTopicTarget.title}».`);
    setDeleteTopicTarget(null);
  };

  const handleReorderTopic = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= orderedTopics.length) return;
    const current = orderedTopics[index];
    const swap = orderedTopics[targetIdx];
    const currNum = Number(current.topicNumber || index + 1);
    const swapNum = Number(swap.topicNumber || targetIdx + 1);
    await saveMarketingTopic({ ...current, topicNumber: swapNum === currNum ? targetIdx + 1 : swapNum });
    const latest = await saveMarketingTopic({
      ...swap,
      topicNumber: swapNum === currNum ? index + 1 : currNum,
    });
    setTopics([...latest].sort((a, b) => Number(a.topicNumber || 0) - Number(b.topicNumber || 0)));
  };

  const handleMoveTopicsConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTopicTargets || moveTopicTargets.length === 0) return;
    const remaining = await moveMarketingTopicsToFutureApi(moveTopicTargets, moveFutureGroup);
    setTopics([...remaining].sort((a, b) => Number(a.topicNumber || 0) - Number(b.topicNumber || 0)));
    const movedSet = new Set(moveTopicTargets.map((t) => t.id));
    setSelectedTopicIds((prev) => prev.filter((id) => !movedSet.has(id)));
    notify(`تم عزل ونقل ${movedSet.size} حملة/موضوع إلى «${moveFutureGroup}».`);
    setMoveTopicTargets(null);
  };

  const handleConvertTopicToTaskConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicTaskTarget) return;
    const assignee = activeUsers.find((u) => u.id === topicTaskAssigneeId) || activeUsers[0];
    if (!assignee) return;
    const task: TaskAssignmentRecord = {
      id: `task-mkt-${Date.now()}`,
      taskTitle: `حملة تسويقية (#${topicTaskTarget.topicNumber}): ${topicTaskTarget.title}`,
      category: 'التسويق والدعاية',
      priority: 'عالية',
      assigneeUserId: assignee.id,
      assigneeName: stripJobTitleSuffix(assignee.displayLabel),
      assignedBy: stripJobTitleSuffix(currentUser?.displayLabel || 'إدارة التسويق'),
      status: 'لم يبدأ',
      notificationNote: `المشروع: ${topicTaskTarget.targetApp} · التوقيت: ${topicTaskTarget.rolloutMonth}\n${topicTaskTarget.notes || ''}`,
      createdAt: new Date().toISOString(),
    };
    await saveTaskAssignmentsBatch([task]);
    notify(`تم تحويل الحملة إلى مهمة تنفيذية مسندة إلى ${stripJobTitleSuffix(assignee.displayLabel)}.`);
    setTopicTaskTarget(null);
  };

  const selectedTopics = useMemo(
    () => orderedTopics.filter((t) => selectedTopicIds.includes(t.id)),
    [orderedTopics, selectedTopicIds]
  );

  const toggleTopicSelect = (id: string) => {
    setSelectedTopicIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkTopicStatus = async () => {
    if (!bulkTopicStatus || selectedTopics.length === 0) return;
    setBulkTopicBusy(true);
    let latest = topics;
    for (const t of selectedTopics) {
      latest = await saveMarketingTopic({ ...t, status: bulkTopicStatus });
    }
    setTopics([...latest].sort((a, b) => Number(a.topicNumber || 0) - Number(b.topicNumber || 0)));
    setBulkTopicStatus('');
    setSelectedTopicIds([]);
    setBulkTopicBusy(false);
    notify(`تم تحديث حالة ${selectedTopics.length} موضوع.`);
  };

  const handleBulkTopicDelete = async () => {
    if (selectedTopics.length === 0) return;
    setBulkTopicBusy(true);
    let latest = topics;
    for (const t of selectedTopics) {
      latest = await deleteMarketingTopic(t.id);
    }
    setTopics([...latest].sort((a, b) => Number(a.topicNumber || 0) - Number(b.topicNumber || 0)));
    const count = selectedTopics.length;
    setSelectedTopicIds([]);
    setBulkTopicBusy(false);
    notify(`تم حذف ${count} موضوع تسويقي.`);
  };

  const handleAppProgressChange = (
    id: string,
    patch: Partial<MarketingAppProgressRecord>
  ) => {
    setAppProgress((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleSaveAppProgress = async (record: MarketingAppProgressRecord) => {
    if (!canEdit) return;
    setSavingProgId(record.id);
    const next = await saveMarketingAppProgress({
      ...record,
      updatedBy: stripJobTitleSuffix(currentUser?.displayLabel || record.updatedBy || 'النظام'),
      updatedAt: new Date().toISOString(),
    });
    setAppProgress(next);
    setSavingProgId(null);
    setSavedProgId(record.id);
    setTimeout(() => setSavedProgId((curr) => (curr === record.id ? null : curr)), 2500);
  };

  const handleAddProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProgName.trim()) return;
    const item: MarketingAppProgressRecord = {
      id: `prog-${Date.now()}`,
      appCode: newProgCode,
      appName: newProgName.trim(),
      currentStage: newProgStage.trim() || 'تحت التجهيز',
      progressPct: 10,
      publishedCount: 0,
      activeChannels: 'Meta / Google / TikTok',
      leadsCount: 0,
      updatedBy: stripJobTitleSuffix(currentUser?.displayLabel || 'فريق التسويق'),
      notes: '',
      updatedAt: new Date().toISOString(),
    };
    const next = await saveMarketingAppProgress(item);
    setAppProgress(next);
    setNewProgName('');
    setShowAddProgress(false);
    notify(`تم إضافة تقرير تقدم لـ «${item.appName}».`);
  };

  const handleDeleteProgress = async (id: string) => {
    const next = await deleteMarketingAppProgress(id);
    setAppProgress(next);
    notify('تم حذف سجل التقدم.');
  };

  // Budget handlers
  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBudgetDesc.trim()) return;
    const entry: LedgerEntryItem = {
      id: `mkt-led-${Date.now()}`,
      entryNo: `MKT-${String(marketingLedger.length + 101)}`,
      entryDate: newBudgetDate || getCairoTodayIso(),
      entryType: 'مصروف',
      accountName: newBudgetAccount.trim() || 'تسويق ودعاية',
      appScope: newBudgetScope.trim() || 'تطبيق 4B',
      description: newBudgetDesc.trim(),
      debitEgp: Math.max(0, Number(newBudgetAmount) || 0),
      creditEgp: 0,
      status: newBudgetStatus,
      recordedBy: stripJobTitleSuffix(currentUser?.displayLabel || 'التسويق والمالية'),
    };
    const next = await saveLedgerEntry(entry);
    setLedgerEntries(next);
    setNewBudgetDesc('');
    setNewBudgetAmount('5000');
    setShowAddBudget(false);
    notify(`تم تسجيل بند الميزانية ${entry.entryNo}.`);
  };

  const handleSaveBudgetEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBudget || !editingBudget.description.trim()) return;
    const next = await saveLedgerEntry({
      ...editingBudget,
      debitEgp: Math.max(0, Number(editingBudget.debitEgp) || 0),
    });
    setLedgerEntries(next);
    setEditingBudget(null);
    notify('تم تحديث بند الميزانية بنجاح.');
  };

  const handleToggleBudgetStatus = async (row: LedgerEntryItem) => {
    const nextStatus: LedgerEntryItem['status'] = row.status === 'مرحّل' ? 'مراجعة' : 'مرحّل';
    const next = await saveLedgerEntry({ ...row, status: nextStatus });
    setLedgerEntries(next);
    notify(`تم تغيير حالة القيد ${row.entryNo} إلى «${nextStatus}».`);
  };

  const handleDeleteBudgetConfirm = async () => {
    if (!deleteBudgetTarget) return;
    const next = await deleteLedgerEntry(deleteBudgetTarget.id);
    setLedgerEntries(next);
    notify(`تم حذف البند المالي ${deleteBudgetTarget.entryNo}.`);
    setDeleteBudgetTarget(null);
  };

  const handleMoveBudgetToFutureConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveBudgetTarget) return;
    await moveGenericItemToFuture({
      sourceTable: 'ledger_entries',
      sourceSection: 'ledger_entry',
      sourceId: moveBudgetTarget.id,
      title: `${moveBudgetTarget.entryNo} — ${moveBudgetTarget.description}`,
      details: `${moveBudgetTarget.accountName} · ${moveBudgetTarget.appScope} · ${Number(moveBudgetTarget.debitEgp || 0).toLocaleString('en-US')} ${currency}`,
      owner: stripJobTitleSuffix(moveBudgetTarget.recordedBy),
      status: moveBudgetTarget.status,
      projectGroup: moveFutureGroup,
      originalPayload: moveBudgetTarget,
    });
    const refreshed = await loadLedgerEntries();
    setLedgerEntries(refreshed);
    notify(`تم عزل البند المالي إلى «${moveFutureGroup}».`);
    setMoveBudgetTarget(null);
  };

  const openSplitBudgetModal = (row: LedgerEntryItem) => {
    const half = Math.floor(Number(row.debitEgp || 0) / 2);
    const rem = Math.max(0, Number(row.debitEgp || 0) - half);
    setSplitBudgetSource(row);
    setSplitAllocations([
      { scope: row.appScope || 'تطبيق 4B', description: `${row.description} (الجزء ١)`, amount: String(half) },
      { scope: 'حملات الإطلاق', description: `${row.description} (الجزء ٢)`, amount: String(rem) },
    ]);
  };

  const handleExecuteSplitBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!splitBudgetSource) return;
    const validParts = splitAllocations.filter((p) => Number(p.amount) > 0 && p.description.trim());
    if (validParts.length < 2) return;
    for (let i = 0; i < validParts.length; i++) {
      const part = validParts[i];
      await saveLedgerEntry({
        id: `mkt-led-${Date.now()}-${i}`,
        entryNo: `${splitBudgetSource.entryNo}-${i + 1}`,
        entryDate: splitBudgetSource.entryDate,
        entryType: 'مصروف',
        accountName: splitBudgetSource.accountName || 'تسويق ودعاية',
        appScope: part.scope.trim() || splitBudgetSource.appScope,
        description: part.description.trim(),
        debitEgp: Math.max(0, Number(part.amount) || 0),
        creditEgp: 0,
        status: splitBudgetSource.status,
        recordedBy: stripJobTitleSuffix(currentUser?.displayLabel || splitBudgetSource.recordedBy),
      });
    }
    const latest = await deleteLedgerEntry(splitBudgetSource.id);
    setLedgerEntries(latest);
    setSplitBudgetSource(null);
    notify(`تم تقسيم الميزانية إلى ${validParts.length} بنود مستقلة بنجاح.`);
  };

  const currency = companySettings?.currencyCode || 'EGP';

  const topicTimelineItems: TimelineInfographicNode[] = useMemo(
    () =>
      orderedTopics.map((topic, idx) => {
        const tone = getSemanticToneForStatus({ status: topic.status });
        return {
          id: topic.id,
          orderNumber: topic.topicNumber || idx + 1,
          title: topic.title,
          subtitle: `المشروع / القناة: ${topic.targetApp}`,
          description: topic.notes,
          phaseLabel: topic.targetApp,
          ownerLabel: topic.owner || 'فريق التسويق',
          dateLabel: topic.rolloutMonth,
          statusLabel: topic.status,
          tone: tone.tone,
          canEdit,
          canDelete: canEdit,
          canMove: canEdit,
          canConvertToTask: canEdit,
          canReorder: canEdit,
          onEdit: () => setEditingTopic(topic),
          onDelete: () => setDeleteTopicTarget(topic),
          onMove: () => setMoveTopicTargets([topic]),
          onConvertToTask: () => setTopicTaskTarget(topic),
          onMoveUp: idx > 0 ? () => handleReorderTopic(idx, -1) : undefined,
          onMoveDown: idx < orderedTopics.length - 1 ? () => handleReorderTopic(idx, 1) : undefined,
        };
      }),
    [orderedTopics, canEdit]
  );

  const budgetTimelineItems: TimelineInfographicNode[] = useMemo(
    () =>
      marketingLedger.map((row, idx) => {
        const tone = getSemanticToneForStatus({
          status: row.status === 'مرحّل' ? 'معتمد' : 'قيد المراجعة',
        });
        return {
          id: row.id,
          orderNumber: idx + 1,
          title: `${row.entryNo} — ${row.description}`,
          subtitle: `${Number(row.debitEgp || 0).toLocaleString('en-US')} ${currency} · ${row.accountName}`,
          description: `النطاق: ${row.appScope} · مسجل بواسطة: ${stripJobTitleSuffix(row.recordedBy)}`,
          phaseLabel: row.appScope,
          ownerLabel: stripJobTitleSuffix(row.recordedBy),
          dateLabel: row.entryDate,
          statusLabel: row.status,
          tone: tone.tone,
          canEdit,
          canDelete: canEdit,
          canMove: canEdit,
          onEdit: () => setEditingBudget(row),
          onDelete: () => setDeleteBudgetTarget(row),
          onMove: () => setMoveBudgetTarget(row),
          extraFooter: canEdit ? (
            <IconActionButton
              icon={Split}
              label="تقسيم وتوزيع الميزانية على حملات"
              tone="blue"
              onClick={() => openSplitBudgetModal(row)}
            />
          ) : undefined,
        };
      }),
    [marketingLedger, canEdit, currency]
  );

  // ==================== BUDGET VIEW ====================
  if (sectionMode === 'budget') {
    if (!canViewCosts) {
      return (
        <div className="card-2027 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold">غير مصرح بالاطلاع على ميزانية وتكاليف الدعاية</h3>
          <p className="text-xs text-[var(--app-muted)] max-w-md mx-auto leading-relaxed">
            هذه الشاشة مخصصة للمصرح لهم بالاطلاع على الأرقام المالية وفق مصفوفة الصلاحيات.
          </p>
        </div>
      );
    }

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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="royal-kpi-card royal-kpi-blue">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                  مصروفات التسويق المعتمدة من المالك
                </p>
                <Receipt className="w-5 h-5 royal-kpi-icon" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums royal-kpi-value mt-2">
                {totalMarketingSpend.toLocaleString('en-US')} {currency}
              </p>
              <p className="text-[11px] text-[var(--app-muted)] mt-1 tabular-nums">
                {approvedMarketingLedgerCount} معتمد · {marketingLedger.length - approvedMarketingLedgerCount} بانتظار اعتماد المالك
              </p>
            </div>
            <div className="royal-kpi-bar" />
          </div>

          <div className="royal-kpi-card royal-kpi-green">
            <div className="p-5">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الحملات والمواضيع النشطة
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums royal-kpi-value mt-2">
                {topics.length}
              </p>
              <p className="text-[11px] text-[var(--app-muted)] mt-1">
                {topics.filter((t) => t.status === 'تم النشر').length} منشور فعلياً
              </p>
            </div>
            <div className="royal-kpi-bar" />
          </div>

          <div className="royal-kpi-card royal-kpi-sand">
            <div className="p-5">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                بنود الميزانية المسجلة
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums royal-kpi-value mt-2">
                {marketingLedger.length}
              </p>
              <p className="text-[11px] text-[var(--app-muted)] mt-1 tabular-nums">
                {approvedMarketingLedgerCount} معتمد من المالك
              </p>
            </div>
            <div className="royal-kpi-bar" />
          </div>
        </div>

        {/* Top-Level Budget SubTab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[var(--app-border)]">
          <div className="ui-tab-bar">
            <button
              type="button"
              onClick={() => setBudgetSubTab('tranches')}
              className={`ui-tab-btn ${budgetSubTab === 'tranches' ? 'ui-tab-btn-active' : ''}`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>خطة الدفعات والتايم بلان ({marketingTranches.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setBudgetSubTab('ledger')}
              className={`ui-tab-btn ${budgetSubTab === 'ledger' ? 'ui-tab-btn-active' : ''}`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>سجل المصروفات بالدفتر العام ({marketingLedger.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setBudgetSubTab('timeline')}
              className={`ui-tab-btn ui-tab-btn-timeline ${budgetSubTab === 'timeline' ? 'ui-tab-btn-active' : ''}`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>تايم لاين الدفعات</span>
            </button>
          </div>

          <div className="text-xs font-semibold text-[var(--app-muted)]">
            ميزانية 4B المخططة:{' '}
            <span className="font-mono font-bold text-[var(--app-accent)]">
              {marketingTranches.reduce((s, t) => s + Number(t.totalAmount || 0), 0).toLocaleString('en-US')} {currency}
            </span>
          </div>
        </div>

        {/* Tranches Time-Plan View */}
        {budgetSubTab === 'tranches' && (
          <MarketingTranchesPlan
            tranches={marketingTranches}
            canEdit={canEdit}
            currency={currency}
            marketingMembers={marketingMembers}
            currentUser={currentUser}
            onNavigateView={onNavigateView}
            onUpdateTranches={(updated) => setMarketingTranches(updated)}
            notify={notify}
          />
        )}

        {/* Interactive Timeline Tab View */}
        {budgetSubTab === 'timeline' && (
          <MarketingTranchesPlan
            key="tranches-timeline-view"
            initialLayout="timeline"
            tranches={marketingTranches}
            canEdit={canEdit}
            currency={currency}
            marketingMembers={marketingMembers}
            currentUser={currentUser}
            onNavigateView={onNavigateView}
            onUpdateTranches={(updated) => setMarketingTranches(updated)}
            notify={notify}
          />
        )}

        {/* General Ledger SubTab View */}
        {budgetSubTab === 'ledger' && (
          <>
            {/* Budget Toolbar */}
            <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold">سجل قيود ومصروفات التسويق بالدفتر العام</h3>
                <p className="text-xs text-[var(--app-muted)]">
                  إضافة بنود الميزانية وتعديلها وتوزيعها على الحملات أو عزلها للمشاريع المستقبلية.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="ui-tab-bar">
                  <button
                    type="button"
                    onClick={() => setBudgetLayout('cards')}
                    className={`ui-tab-btn ${budgetLayout === 'cards' ? 'ui-tab-btn-active' : ''}`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>بطاقات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBudgetLayout('table')}
                    className={`ui-tab-btn ${budgetLayout === 'table' ? 'ui-tab-btn-active' : ''}`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>جدول</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBudgetLayout('timeline')}
                    className={`ui-tab-btn ui-tab-btn-timeline ${budgetLayout === 'timeline' ? 'ui-tab-btn-active' : ''}`}
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    <span>تايم لاين</span>
                  </button>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setShowAddBudget((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة بند ميزانية / مصروف</span>
                  </button>
                )}

            {onNavigateView && (
              <button
                type="button"
                onClick={() => onNavigateView('approvals')}
                className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold text-[var(--app-accent)] hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                رفع للاعتماد ←
              </button>
            )}
          </div>
        </div>

        {/* Add Budget Popup Modal */}
        {showAddBudget && canEdit && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowAddBudget(false)}
          >
            <form
              onSubmit={handleAddBudget}
              onClick={(e) => e.stopPropagation()}
              className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
                <h4 className="text-sm font-bold">تسجيل بند ميزانية أو مصروف تسويقي جديد</h4>
                <button
                  type="button"
                  onClick={() => setShowAddBudget(false)}
                  className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    وصف الحملة / البند *
                  </label>
                  <input
                    type="text"
                    required
                    value={newBudgetDesc}
                    onChange={(e) => setNewBudgetDesc(e.target.value)}
                    placeholder="مثال: حملة إطلاق تطبيق 4B — إعلانات Meta"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    بند الحساب
                  </label>
                  <input
                    type="text"
                    value={newBudgetAccount}
                    onChange={(e) => setNewBudgetAccount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    القيمة ({currency}) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    dir="ltr"
                    required
                    value={newBudgetAmount}
                    onChange={(e) => setNewBudgetAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    الحالة
                  </label>
                  <select
                    value={newBudgetStatus}
                    onChange={(e) => setNewBudgetStatus(e.target.value as LedgerEntryItem['status'])}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  >
                    <option value="مراجعة">مراجعة / مخطط</option>
                    <option value="مرحّل">مرحّل / معتمد</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    النطاق / المشروع
                  </label>
                  <input
                    type="text"
                    value={newBudgetScope}
                    onChange={(e) => setNewBudgetScope(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    التاريخ
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={newBudgetDate}
                    onChange={(e) => setNewBudgetDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                <button
                  type="button"
                  onClick={() => setShowAddBudget(false)}
                  className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  حفظ البند المالي
                </button>
              </div>
            </form>
          </div>
        )}

        {budgetLayout === 'timeline' ? (
          <UniversalTimelineInfographic
            title="تايم لاين الصرف والميزانيات التسويقية"
            subtitle="متابعة الصرف الزمني وتقسيم الميزانيات على الحملات والقنوات"
            items={budgetTimelineItems}
            onAddNew={canEdit ? () => setShowAddBudget(true) : undefined}
            addNewLabel="إضافة بند ميزانية"
          />
        ) : budgetLayout === 'table' ? (
          <div className="card-2027 overflow-hidden">
            <div className="table-responsive-container">
              <table className="w-full ui-table-compact border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                    <th className="text-right">الكود</th>
                    <th className="text-right">التاريخ</th>
                    <th className="text-right">الوصف</th>
                    <th className="text-right">النطاق</th>
                    <th className="text-right">القيمة</th>
                    <th className="text-right">الحالة</th>
                    {canEdit && <th className="text-right">إجراءات</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)]">
                  {marketingLedger.map((row) => {
                    const tone = getSemanticToneForStatus({
                      status: row.status === 'مرحّل' ? 'معتمد' : 'قيد المراجعة',
                    });
                    return (
                      <tr key={row.id} className="hover:bg-[var(--app-surface-2)]/50">
                        <td className="font-mono font-bold text-[var(--app-accent)]">{row.entryNo}</td>
                        <td className="font-mono tabular-nums" dir="ltr">
                          {row.entryDate}
                        </td>
                        <td className="font-bold">{row.description}</td>
                        <td>{row.appScope}</td>
                        <td className="font-mono font-bold tabular-nums">
                          {Number(row.debitEgp || 0).toLocaleString('en-US')} {currency}
                        </td>
                        <td>
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => handleToggleBudgetStatus(row)}
                            className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${tone.badgeBgClass}`}
                          >
                            {row.status}
                          </button>
                        </td>
                        {canEdit && (
                          <td>
                            <div className="flex items-center gap-1">
                              <IconActionButton
                                icon={Edit3}
                                label="تعديل البند"
                                tone="amber"
                                onClick={() => setEditingBudget(row)}
                              />
                              <IconActionButton
                                icon={Split}
                                label="تقسيم وتوزيع الميزانية"
                                tone="blue"
                                onClick={() => openSplitBudgetModal(row)}
                              />
                              <IconActionButton
                                icon={FolderOutput}
                                label="نقل للمشاريع المستقبلية"
                                tone="purple"
                                onClick={() => setMoveBudgetTarget(row)}
                              />
                              <IconActionButton
                                icon={Trash2}
                                label="حذف"
                                tone="red"
                                onClick={() => setDeleteBudgetTarget(row)}
                              />
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : marketingLedger.length === 0 ? (
          <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
            لا توجد بنود ميزانية تسويقية مسجلة حتى الآن. اضغط «إضافة بند ميزانية / مصروف» للبدء.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {marketingLedger.map((row, idx) => {
              const tone = getSemanticToneForStatus({
                status: row.status === 'مرحّل' ? 'معتمد' : 'قيد المراجعة',
              });
              const serial = String(idx + 1).padStart(2, '0');
              return (
                <div key={row.id} className="royal-task-card flex flex-col justify-between">
                  <div
                    className={`rounded-t-[15px] px-4 py-3 flex items-center justify-between gap-2 ${tone.headerClass}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-full font-mono text-xs font-extrabold tabular-nums royal-dept-num-badge shrink-0">
                        {serial}
                      </span>
                      <div className="min-w-0">
                        <span className="block font-mono text-[10px] text-amber-200 font-bold">
                          {row.entryNo} · {row.entryDate}
                        </span>
                        <h4 className="text-sm font-bold line-clamp-1">{row.description}</h4>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold font-mono tabular-nums text-[var(--app-gold)] shrink-0">
                      {Number(row.debitEgp || 0).toLocaleString('en-US')} {currency}
                    </span>
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--app-muted)]">
                      <span>
                        {row.accountName} · <strong className="text-[var(--app-text)]">{row.appScope}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleToggleBudgetStatus(row)}
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer ${tone.badgeBgClass}`}
                      >
                        {row.status}
                      </button>
                    </div>
                    {canEdit && (
                      <div className="pt-2 border-t border-[var(--app-border)] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setInspected({
                              title: row.description,
                              subtitle: `${row.accountName} · ${row.entryDate}`,
                              fields: [
                                { label: 'رقم القيد', value: row.entryNo },
                                { label: 'التاريخ', value: row.entryDate, dir: 'ltr' },
                                { label: 'الحساب', value: row.accountName },
                                { label: 'النطاق', value: row.appScope },
                                {
                                  label: 'القيمة',
                                  value: `${Number(row.debitEgp || 0).toLocaleString('en-US')} ${currency}`,
                                },
                                { label: 'الحالة', value: row.status },
                              ],
                            })
                          }
                          className="text-[11px] font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                        >
                          تفاصيل القيد
                        </button>
                        <div className="flex items-center gap-1">
                          <IconActionButton
                            icon={Edit3}
                            label="تعديل القيد"
                            tone="amber"
                            onClick={() => setEditingBudget(row)}
                          />
                          <IconActionButton
                            icon={Split}
                            label="تقسيم وتوزيع الميزانية"
                            tone="blue"
                            onClick={() => openSplitBudgetModal(row)}
                          />
                          <IconActionButton
                            icon={FolderOutput}
                            label="نقل للمشاريع المستقبلية"
                            tone="purple"
                            onClick={() => setMoveBudgetTarget(row)}
                          />
                          <IconActionButton
                            icon={Trash2}
                            label="حذف القيد"
                            tone="red"
                            onClick={() => setDeleteBudgetTarget(row)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </>
    )}

        {/* Edit Budget Modal */}
        {editingBudget && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setEditingBudget(null)}
          >
            <form
              onSubmit={handleSaveBudgetEdit}
              onClick={(e) => e.stopPropagation()}
              className="card-2027 w-full max-w-lg p-5 space-y-4 bg-[var(--app-surface)] text-xs"
            >
              <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
                <h3 className="text-sm font-bold">تعديل بند الميزانية ({editingBudget.entryNo})</h3>
                <button type="button" onClick={() => setEditingBudget(null)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">الوصف *</label>
                  <input
                    type="text"
                    required
                    value={editingBudget.description}
                    onChange={(e) =>
                      setEditingBudget({ ...editingBudget, description: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">القيمة ({currency})</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    dir="ltr"
                    value={editingBudget.debitEgp}
                    onChange={(e) =>
                      setEditingBudget({
                        ...editingBudget,
                        debitEgp: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">النطاق / المشروع</label>
                  <input
                    type="text"
                    value={editingBudget.appScope}
                    onChange={(e) =>
                      setEditingBudget({ ...editingBudget, appScope: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">التاريخ</label>
                  <input
                    type="date"
                    dir="ltr"
                    value={editingBudget.entryDate}
                    onChange={(e) =>
                      setEditingBudget({ ...editingBudget, entryDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">الحالة</label>
                  <select
                    value={editingBudget.status}
                    onChange={(e) =>
                      setEditingBudget({
                        ...editingBudget,
                        status: e.target.value as LedgerEntryItem['status'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    <option value="مراجعة">مراجعة</option>
                    <option value="مرحّل">مرحّل</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingBudget(null)}
                  className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                >
                  حفظ التعديل
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Split Budget Modal */}
        {splitBudgetSource && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSplitBudgetSource(null)}
          >
            <form
              onSubmit={handleExecuteSplitBudget}
              onClick={(e) => e.stopPropagation()}
              className="card-2027 w-full max-w-xl p-5 space-y-4 bg-[var(--app-surface)] text-xs"
            >
              <h3 className="text-sm font-bold">
                تقسيم وتوزيع الميزانية ({splitBudgetSource.entryNo} —{' '}
                {Number(splitBudgetSource.debitEgp || 0).toLocaleString('en-US')} {currency})
              </h3>
              <div className="space-y-2.5 max-h-60 overflow-y-auto">
                {splitAllocations.map((alloc, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={alloc.scope}
                      onChange={(e) =>
                        setSplitAllocations((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, scope: e.target.value } : x))
                        )
                      }
                      placeholder="المشروع/القناة"
                      className="col-span-4 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="text"
                      value={alloc.description}
                      onChange={(e) =>
                        setSplitAllocations((prev) =>
                          prev.map((x, idx) =>
                            idx === i ? { ...x, description: e.target.value } : x
                          )
                        )
                      }
                      placeholder="وصف الحصة"
                      className="col-span-5 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="number"
                      min={0}
                      dir="ltr"
                      value={alloc.amount}
                      onChange={(e) =>
                        setSplitAllocations((prev) =>
                          prev.map((x, idx) => (idx === i ? { ...x, amount: e.target.value } : x))
                        )
                      }
                      className="col-span-3 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setSplitAllocations((prev) => [
                    ...prev,
                    { scope: 'حملة إضافية', description: 'حصة إضافية', amount: '0' },
                  ])
                }
                className="text-[11px] font-bold text-[var(--app-accent)] hover:underline cursor-pointer"
              >
                + إضافة حصة توزيع جديدة
              </button>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                <button
                  type="button"
                  onClick={() => setSplitBudgetSource(null)}
                  className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                >
                  تأكيد تقسيم الميزانية
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Delete Budget Modal */}
        {deleteBudgetTarget && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setDeleteBudgetTarget(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
            >
              <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">
                تأكيد حذف البند المالي ({deleteBudgetTarget.entryNo})
              </h3>
              <p className="text-[var(--app-muted)]">
                هل تريد حذف «<strong>{deleteBudgetTarget.description}</strong>»؟
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteBudgetTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                >
                  تراجع
                </button>
                <button
                  type="button"
                  onClick={handleDeleteBudgetConfirm}
                  className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                >
                  تأكيد الحذف
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Move Budget to Future Modal */}
        {moveBudgetTarget && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setMoveBudgetTarget(null)}
          >
            <form
              onSubmit={handleMoveBudgetToFutureConfirm}
              onClick={(e) => e.stopPropagation()}
              className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
            >
              <h3 className="text-sm font-bold">نقل البند المالي للمشاريع المستقبلية</h3>
              <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
                {moveBudgetTarget.entryNo} — {moveBudgetTarget.description}
              </div>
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
                  onClick={() => setMoveBudgetTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-purple-600 text-white font-bold cursor-pointer"
                >
                  تأكيد النقل
                </button>
              </div>
            </form>
          </div>
        )}

        <RowInspectorModal
          open={Boolean(inspected)}
          onClose={() => setInspected(null)}
          title={inspected?.title || ''}
          subtitle={inspected?.subtitle}
          fields={inspected?.fields || []}
        />
      </div>
    );
  }

  // ==================== TEAM TOPICS & CAMPAIGNS VIEW ====================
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4">
            <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
              أعضاء الفريق المتاحون
            </p>
            <p className="text-2xl font-bold mt-1.5 font-mono tabular-nums royal-kpi-value">
              {marketingMembers.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">من سجل المستخدمين النشطين</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4">
            <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
              مشاريع / قنوات النشر
            </p>
            <p className="text-2xl font-bold mt-1.5 font-mono tabular-nums royal-kpi-value">
              {companySettings.projects.length || appProgress.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1 truncate">
              {companySettings.projects
                .map((p) => (typeof p === 'string' ? p : p.name || p.code))
                .filter(Boolean)
                .join(' · ') || 'تُدار من تعريف الشركة'}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-4">
            <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
              تقارير التقدم المسجلة
            </p>
            <p className="text-2xl font-bold mt-1.5 font-mono tabular-nums royal-kpi-value">
              {appProgress.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">مؤشرات الإنجاز والمشتركين</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4">
            <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
              المواضيع والحملات المسجلة
            </p>
            <p className="text-2xl font-bold mt-1.5 font-mono tabular-nums royal-kpi-value">
              {topics.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)] mt-1">
              {topics.filter((t) => t.status === 'تم النشر').length} منشور ·{' '}
              {topics.filter((t) => t.status !== 'تم النشر').length} قيد المتابعة
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar overflow-x-auto">
          {[
            { id: 'topics' as const, label: `المواضيع والحملات (${topics.length})` },
            { id: 'progress' as const, label: `مؤشرات التقدم (${appProgress.length})` },
            { id: 'team-plan' as const, label: `أعضاء الفريق (${marketingMembers.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMktTab(tab.id)}
              className={`ui-tab-btn ${mktTab === tab.id ? 'ui-tab-btn-active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mktTab === 'progress' && (
        <section className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--app-accent)]" />
              <div>
                <h2 className="text-sm font-bold">تقرير تقدم الحملات والمشاريع</h2>
                <p className="text-[11px] text-[var(--app-muted)]">
                  تحديث نسبة التنفيذ وعدد المواد المنشورة والعملاء المحتملين لكل مشروع.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setShowAddProgress((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة مؤشر مشروع</span>
                </button>
              )}
              {onNavigateView && canEdit && (
                <button
                  type="button"
                  onClick={() => onNavigateView('approvals')}
                  className="text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                >
                  طلب اعتماد حملة / ميزانية ←
                </button>
              )}
            </div>
          </div>

          {showAddProgress && canEdit && (
            <div
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setShowAddProgress(false)}
            >
              <form
                onSubmit={handleAddProgress}
                onClick={(e) => e.stopPropagation()}
                className="card-2027 w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] text-xs shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
                  <h3 className="text-sm font-bold">إضافة مؤشر تقدم مشروع / حملة جديدة</h3>
                  <button
                    type="button"
                    onClick={() => setShowAddProgress(false)}
                    className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">الكود</label>
                    <select
                      value={newProgCode}
                      onChange={(e) => setNewProgCode(e.target.value as '4B' | 'WIKALA' | 'DARO')}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    >
                      <option value="4B">4B</option>
                      <option value="WIKALA">WIKALA</option>
                      <option value="DARO">DARO</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">اسم الحملة/المشروع *</label>
                    <input
                      type="text"
                      required
                      value={newProgName}
                      onChange={(e) => setNewProgName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">المرحلة الحالية</label>
                    <input
                      type="text"
                      value={newProgStage}
                      onChange={(e) => setNewProgStage(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                  <button
                    type="button"
                    onClick={() => setShowAddProgress(false)}
                    className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                  >
                    حفظ المؤشر
                  </button>
                </div>
              </form>
            </div>
          )}

          {appProgress.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--app-muted)]">
              لا توجد تقارير تقدم مسجلة بعد.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {appProgress.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-[var(--app-accent)]">
                        {item.appCode}
                      </span>
                      <h3 className="text-sm font-bold">{item.appName}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-extrabold font-mono tabular-nums text-[var(--app-accent)]">
                        {item.progressPct}%
                      </span>
                      {canEdit && (
                        <IconActionButton
                          icon={Trash2}
                          label="حذف التقرير"
                          tone="red"
                          onClick={() => handleDeleteProgress(item.id)}
                        />
                      )}
                    </div>
                  </div>

                  <div className="h-2 w-full bg-[var(--app-surface)] rounded-full overflow-hidden border border-[var(--app-border)]">
                    <div
                      className="h-full bg-[var(--app-accent)] transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, item.progressPct))}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                        نسبة الإنجاز (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={!canEdit}
                        value={item.progressPct}
                        onChange={(e) =>
                          handleAppProgressChange(item.id, {
                            progressPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                        المواد المنشورة
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={!canEdit}
                        value={item.publishedCount}
                        onChange={(e) =>
                          handleAppProgressChange(item.id, {
                            publishedCount: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                        العملاء المحتملون
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={!canEdit}
                        value={item.leadsCount}
                        onChange={(e) =>
                          handleAppProgressChange(item.id, {
                            leadsCount: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                        المرحلة الحالية
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={item.currentStage}
                        onChange={(e) =>
                          handleAppProgressChange(item.id, { currentStage: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] text-[var(--app-muted)]">آخر تحديث: {item.updatedBy}</span>
                    {canEdit && (
                      <button
                        type="button"
                        disabled={savingProgId === item.id}
                        onClick={() => handleSaveAppProgress(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                      >
                        {savedProgId === item.id ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تم الحفظ</span>
                          </>
                        ) : (
                          <>
                            <Save className="w-3.5 h-3.5" />
                            <span>{savingProgId === item.id ? 'حفظ...' : 'حفظ التقدم'}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {mktTab === 'team-plan' && (
        <section className="card-2027 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-[var(--app-accent)]" />
            <h2 className="text-sm font-bold">أعضاء الفريق المسجلون ({marketingMembers.length})</h2>
          </div>
          {marketingMembers.length === 0 ? (
            <p className="text-xs text-[var(--app-muted)]">لا يوجد أعضاء مسجلون بعد.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {marketingMembers.map((member) => {
                const name = stripJobTitleSuffix(member.displayLabel);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() =>
                      setInspected({
                        title: name,
                        subtitle: member.department || member.jobTitle || 'عضو فريق',
                        fields: [
                          { label: 'الاسم', value: name },
                          { label: 'القسم', value: member.department || '—' },
                          { label: 'المسمى الوظيفي', value: member.jobTitle || '—' },
                        ],
                      })
                    }
                    className="card-2027 card-2027-interactive p-3.5 text-right space-y-1 cursor-pointer"
                  >
                    <p className="text-sm font-bold">{name}</p>
                    <p className="text-xs text-[var(--app-muted)]">
                      {member.department || member.jobTitle || member.rolePreset}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {mktTab === 'topics' && (
        <section className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[var(--app-accent)]" />
              <h2 className="text-sm font-bold">المواضيع والحملات التسويقية ({topics.length})</h2>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setShowAddTopic((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة موضوع / حملة جديدة</span>
                </button>
              )}

              <div className="ui-tab-bar">
                <button
                  type="button"
                  onClick={() => setTopicsLayout('cards')}
                  className={`ui-tab-btn ${topicsLayout === 'cards' ? 'ui-tab-btn-active' : ''}`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>بطاقات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTopicsLayout('table')}
                  className={`ui-tab-btn ${topicsLayout === 'table' ? 'ui-tab-btn-active' : ''}`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>صفوف</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTopicsLayout('timeline')}
                  className={`ui-tab-btn ui-tab-btn-timeline ${topicsLayout === 'timeline' ? 'ui-tab-btn-active' : ''}`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>تايم لاين</span>
                </button>
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--app-muted)]">
                <Megaphone className="w-3.5 h-3.5" />
                <span>متابعة التجهيز والنشر</span>
              </span>
            </div>
          </div>

          {/* Semantic Color Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-[var(--app-border)] text-[11px]">
            <span className="font-bold text-[var(--app-muted)]">دلالة الألوان:</span>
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

          {/* Bulk Selection Toolbar */}
          {canEdit && orderedTopics.length > 0 && (
            <div className="p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const allIds = orderedTopics.map((t) => t.id);
                    const allSelected = allIds.every((id) => selectedTopicIds.includes(id));
                    setSelectedTopicIds(allSelected ? [] : allIds);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold cursor-pointer"
                >
                  {orderedTopics.every((t) => selectedTopicIds.includes(t.id))
                    ? 'إلغاء تحديد الكل'
                    : `تحديد كل الحملات (${orderedTopics.length})`}
                </button>
                {selectedTopicIds.length > 0 && (
                  <span className="font-bold text-[var(--app-accent)]">
                    محدد: {selectedTopicIds.length}
                  </span>
                )}
              </div>

              {selectedTopicIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={bulkTopicStatus}
                    onChange={(e) =>
                      setBulkTopicStatus(e.target.value as '' | MarketingTopicItem['status'])
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    <option value="">تحديث الحالة للمحدد...</option>
                    {TOPIC_STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={bulkTopicBusy || !bulkTopicStatus}
                    onClick={handleBulkTopicStatus}
                    className="px-3 py-1.5 rounded-lg bg-[var(--app-accent)] disabled:opacity-45 text-white font-bold cursor-pointer"
                  >
                    تطبيق
                  </button>
                  <button
                    type="button"
                    disabled={bulkTopicBusy}
                    onClick={() => setMoveTopicTargets(selectedTopics)}
                    className="px-3 py-1.5 rounded-lg border border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300 font-semibold cursor-pointer"
                  >
                    نقل المحدد للمشاريع المستقبلية
                  </button>
                  <button
                    type="button"
                    disabled={bulkTopicBusy}
                    onClick={handleBulkTopicDelete}
                    className="px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold cursor-pointer"
                  >
                    حذف المحدد ({selectedTopicIds.length})
                  </button>
                </div>
              )}
            </div>
          )}

          {showAddTopic && canEdit && (
            <div
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setShowAddTopic(false)}
            >
              <form
                onSubmit={handleAddTopic}
                onClick={(e) => e.stopPropagation()}
                className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
                  <h3 className="text-sm font-bold">إضافة موضوع / حملة تسويقية جديدة</h3>
                  <button
                    type="button"
                    onClick={() => setShowAddTopic(false)}
                    className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      عنوان الموضوع / الحملة الجديدة
                    </label>
                    <input
                      type="text"
                      required
                      value={newTopicTitle}
                      onChange={(e) => setNewTopicTitle(e.target.value)}
                      placeholder="أدخل عنوان الحملة أو المحتوى التسويقي..."
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      المشروع / القناة المستهدفة
                    </label>
                    <select
                      value={newTopicApp}
                      onChange={(e) => setNewTopicApp(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                    >
                      <option value="عام">عام — كافة المشاريع</option>
                      {companySettings.projects.map((proj) => {
                        const name = typeof proj === 'string' ? proj : proj.name || proj.code || proj.id;
                        const key = typeof proj === 'string' ? proj : proj.id;
                        return (
                          <option key={key} value={name}>
                            {name}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      التوقيت / الشهر
                    </label>
                    <input
                      type="text"
                      value={newTopicMonth}
                      onChange={(e) => setNewTopicMonth(e.target.value)}
                      placeholder="2026-12"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      المسؤول
                    </label>
                    <input
                      type="text"
                      value={newTopicOwner}
                      onChange={(e) => setNewTopicOwner(e.target.value)}
                      placeholder="اسم المسؤول أو القسم"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      تفاصيل التنفيذ
                    </label>
                    <input
                      type="text"
                      value={newTopicNotes}
                      onChange={(e) => setNewTopicNotes(e.target.value)}
                      placeholder="الهدف، القنوات الإعلانية، أو المواد المطلوبة..."
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                  <button
                    type="button"
                    onClick={() => setShowAddTopic(false)}
                    className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                  >
                    حفظ وإضافة الموضوع
                  </button>
                </div>
              </form>
            </div>
          )}

          {loading ? (
            <p className="text-xs text-[var(--app-muted)] py-6 text-center">جاري تحميل المواضيع...</p>
          ) : orderedTopics.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--app-muted)]">
              لا توجد حملات أو مواضيع تسويقية مسجلة بعد.
            </div>
          ) : topicsLayout === 'timeline' ? (
            <UniversalTimelineInfographic
              title="تايم لاين الحملات والمحتوى التسويقي"
              subtitle="خطة الحملات مرتبة رقمياً مع إمكانية إعادة الترتيب والتعديل والتحويل لمهام والنقل للمشاريع المستقبلية"
              items={topicTimelineItems}
              onAddNew={canEdit ? () => setShowAddTopic(true) : undefined}
              addNewLabel="إضافة موضوع جديد"
            />
          ) : topicsLayout === 'table' ? (
            <div className="table-responsive-container border border-[var(--app-border)]">
              <table className="w-full ui-table-compact border-collapse">
                <thead>
                  <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                    {canEdit && <th className="w-8 text-center">#</th>}
                    <th className="text-right">الرقم</th>
                    <th className="text-right">عنوان الموضوع</th>
                    <th className="text-right">المشروع</th>
                    <th className="text-right">الشهر</th>
                    <th className="text-right">المسؤول</th>
                    <th className="text-right">الحالة</th>
                    {canEdit && <th className="text-right">إجراءات</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)]">
                  {orderedTopics.map((topic, idx) => (
                    <tr
                      key={topic.id}
                      onClick={() =>
                        setInspected({
                          title: `#${topic.topicNumber} — ${topic.title}`,
                          subtitle: `${topic.targetApp} · ${topic.rolloutMonth}`,
                          fields: [
                            { label: 'المشروع المستهدف', value: topic.targetApp },
                            { label: 'توقيت النشر', value: topic.rolloutMonth },
                            { label: 'المسؤول', value: topic.owner },
                            { label: 'الحالة', value: topic.status },
                            { label: 'ملاحظات التنفيذ', value: topic.notes || 'لا توجد ملاحظات', fullWidth: true },
                          ],
                        })
                      }
                      className="hover:bg-[var(--app-surface-2)]/60 cursor-pointer"
                    >
                      {canEdit && (
                        <td className="text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedTopicIds.includes(topic.id)}
                            onChange={() => toggleTopicSelect(topic.id)}
                            className="rounded accent-[var(--app-accent)] cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="font-mono font-bold" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="number"
                          min={1}
                          disabled={!canEdit}
                          value={topic.topicNumber}
                          onChange={(e) =>
                            handleTopicChange(topic.id, {
                              topicNumber: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-14 px-1.5 py-1 text-xs font-mono font-bold rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td className="min-w-[200px]" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={topic.title}
                          onChange={(e) => handleTopicChange(topic.id, { title: e.target.value })}
                          className="w-full px-2 py-1 text-xs font-bold rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td className="min-w-[110px]" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={topic.targetApp}
                          onChange={(e) => handleTopicChange(topic.id, { targetApp: e.target.value })}
                          className="w-full px-2 py-1 text-xs rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td className="min-w-[90px]" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={topic.rolloutMonth}
                          onChange={(e) => handleTopicChange(topic.id, { rolloutMonth: e.target.value })}
                          className="w-full px-2 py-1 text-xs rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td className="min-w-[110px]" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={topic.owner}
                          onChange={(e) => handleTopicChange(topic.id, { owner: e.target.value })}
                          className="w-full px-2 py-1 text-xs rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <select
                          disabled={!canEdit}
                          value={topic.status}
                          onChange={(e) =>
                            handleTopicChange(topic.id, {
                              status: e.target.value as MarketingTopicItem['status'],
                            })
                          }
                          className={`px-2 py-1 text-xs font-bold rounded border ${STATUS_BADGE[topic.status]} bg-[var(--app-surface)]`}
                        >
                          {TOPIC_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </td>
                      {canEdit && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1">
                            <IconActionButton
                              icon={Save}
                              label={savedId === topic.id ? 'حُفظ' : 'حفظ التعديل'}
                              tone="emerald"
                              disabled={savingId === topic.id}
                              onClick={() => handleSaveTopic(topic)}
                            />
                            <IconActionButton
                              icon={ArrowUp}
                              label="تحريك لأعلى"
                              tone="neutral"
                              disabled={idx === 0}
                              onClick={() => handleReorderTopic(idx, -1)}
                            />
                            <IconActionButton
                              icon={ArrowDown}
                              label="تحريك لأسفل"
                              tone="neutral"
                              disabled={idx === orderedTopics.length - 1}
                              onClick={() => handleReorderTopic(idx, 1)}
                            />
                            <IconActionButton
                              icon={Send}
                              label="تحويل كمهمة"
                              tone="blue"
                              onClick={() => setTopicTaskTarget(topic)}
                            />
                            <IconActionButton
                              icon={FolderOutput}
                              label="نقل للمشاريع المستقبلية"
                              tone="purple"
                              onClick={() => setMoveTopicTargets([topic])}
                            />
                            <IconActionButton
                              icon={Trash2}
                              label="حذف"
                              tone="red"
                              onClick={() => setDeleteTopicTarget(topic)}
                            />
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-4">
              {orderedTopics.map((topic, idx) => {
                const tone = getSemanticToneForStatus({ status: topic.status });
                const isSelected = selectedTopicIds.includes(topic.id);
                return (
                  <div
                    key={topic.id}
                    className={`royal-task-card overflow-hidden ${
                      isSelected ? 'ring-2 ring-[var(--app-accent)]' : ''
                    }`}
                  >
                    <div
                      className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 ${tone.headerClass}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {canEdit && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleTopicSelect(topic.id)}
                            className="rounded accent-amber-400 cursor-pointer shrink-0"
                          />
                        )}
                        <span className="px-2 py-0.5 rounded-full font-mono text-xs font-extrabold tabular-nums royal-dept-num-badge shrink-0">
                          {String(topic.topicNumber).padStart(2, '0')}
                        </span>
                        <h4 className="text-sm font-bold line-clamp-1">{topic.title}</h4>
                      </div>
                      <span className="text-[11px] font-bold text-amber-100">{topic.status}</span>
                    </div>

                    <div className="p-4 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                        <div className="md:col-span-1">
                          <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                            الرقم #
                          </label>
                          <input
                            type="number"
                            min={1}
                            disabled={!canEdit}
                            value={topic.topicNumber}
                            onChange={(e) =>
                              handleTopicChange(topic.id, {
                                topicNumber: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full px-2 py-1.5 text-xs font-mono font-bold text-[var(--app-accent)] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          />
                        </div>
                        <div className="md:col-span-5">
                          <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                            عنوان الموضوع / الحملة
                          </label>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={topic.title}
                            onChange={(e) => handleTopicChange(topic.id, { title: e.target.value })}
                            className="w-full px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                            المشروع / القناة
                          </label>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={topic.targetApp}
                            onChange={(e) => handleTopicChange(topic.id, { targetApp: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                            المسؤول
                          </label>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={topic.owner}
                            onChange={(e) => handleTopicChange(topic.id, { owner: e.target.value })}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                            الحالة
                          </label>
                          <select
                            aria-label={`حالة ${topic.title}`}
                            disabled={!canEdit}
                            value={topic.status}
                            onChange={(e) =>
                              handleTopicChange(topic.id, {
                                status: e.target.value as MarketingTopicItem['status'],
                              })
                            }
                            className={`w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border ${STATUS_BADGE[topic.status]} bg-[var(--app-surface)]`}
                          >
                            {TOPIC_STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                            التوقيت / الشهر
                          </label>
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={topic.rolloutMonth}
                            onChange={(e) =>
                              handleTopicChange(topic.id, { rolloutMonth: e.target.value })
                            }
                            className="w-full px-2.5 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          />
                        </div>
                        <div className="sm:col-span-7">
                          <label
                            htmlFor={`mkt-notes-${topic.id}`}
                            className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1"
                          >
                            مضمون الموضوع وملاحظات التنفيذ
                          </label>
                          <textarea
                            id={`mkt-notes-${topic.id}`}
                            rows={2}
                            disabled={!canEdit}
                            value={topic.notes}
                            onChange={(e) => handleTopicChange(topic.id, { notes: e.target.value })}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] resize-y"
                          />
                        </div>
                        {canEdit && (
                          <div className="sm:col-span-3 flex items-center justify-end gap-1 flex-wrap">
                            <button
                              type="button"
                              disabled={savingId === topic.id}
                              onClick={() => handleSaveTopic(topic)}
                              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--app-accent)] text-white hover:opacity-90 cursor-pointer"
                            >
                              {savedId === topic.id ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>تم الحفظ</span>
                                </>
                              ) : (
                                <>
                                  <Save className="w-3.5 h-3.5" />
                                  <span>حفظ</span>
                                </>
                              )}
                            </button>
                            <IconActionButton
                              icon={ArrowUp}
                              label="تحريك لأعلى"
                              tone="neutral"
                              disabled={idx === 0}
                              onClick={() => handleReorderTopic(idx, -1)}
                            />
                            <IconActionButton
                              icon={ArrowDown}
                              label="تحريك لأسفل"
                              tone="neutral"
                              disabled={idx === orderedTopics.length - 1}
                              onClick={() => handleReorderTopic(idx, 1)}
                            />
                            <IconActionButton
                              icon={Send}
                              label="تحويل كمهمة لموظف"
                              tone="blue"
                              onClick={() => setTopicTaskTarget(topic)}
                            />
                            <IconActionButton
                              icon={FolderOutput}
                              label="نقل للمشاريع المستقبلية"
                              tone="purple"
                              onClick={() => setMoveTopicTargets([topic])}
                            />
                            <IconActionButton
                              icon={Trash2}
                              label="حذف الموضوع"
                              tone="red"
                              onClick={() => setDeleteTopicTarget(topic)}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Edit Topic Modal (used from Timeline) */}
      {editingTopic && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingTopic(null)}
        >
          <form
            onSubmit={handleSaveTopicModal}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-lg p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold">تعديل الحملة / الموضوع (#{editingTopic.topicNumber})</h3>
              <button type="button" onClick={() => setEditingTopic(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">العنوان *</label>
                <input
                  type="text"
                  required
                  value={editingTopic.title}
                  onChange={(e) => setEditingTopic({ ...editingTopic, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">المشروع / القناة</label>
                <input
                  type="text"
                  value={editingTopic.targetApp}
                  onChange={(e) => setEditingTopic({ ...editingTopic, targetApp: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">الحالة</label>
                <select
                  value={editingTopic.status}
                  onChange={(e) =>
                    setEditingTopic({
                      ...editingTopic,
                      status: e.target.value as MarketingTopicItem['status'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {TOPIC_STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">المسؤول</label>
                <input
                  type="text"
                  value={editingTopic.owner}
                  onChange={(e) => setEditingTopic({ ...editingTopic, owner: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">التوقيت / الشهر</label>
                <input
                  type="text"
                  value={editingTopic.rolloutMonth}
                  onChange={(e) =>
                    setEditingTopic({ ...editingTopic, rolloutMonth: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--app-muted)] mb-1">التفاصيل</label>
                <textarea
                  rows={3}
                  value={editingTopic.notes}
                  onChange={(e) => setEditingTopic({ ...editingTopic, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTopic(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                حفظ التعديل
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Topic Confirm */}
      {deleteTopicTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTopicTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">
              تأكيد حذف الحملة التسويقية
            </h3>
            <p className="text-[var(--app-muted)]">
              سيتم حذف «<strong>{deleteTopicTarget.title}</strong>» نهائياً.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTopicTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={handleDeleteTopicConfirm}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Topic(s) to Future Projects Modal */}
      {moveTopicTargets && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMoveTopicTargets(null)}
        >
          <form
            onSubmit={handleMoveTopicsConfirm}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">
              عزل ونقل للمشاريع المستقبلية ({moveTopicTargets.length} بند)
            </h3>
            <p className="text-[var(--app-muted)]">
              سيتم حذف المختار من خطة تسويق 4B الحالية ونقله إلى المشروع المستقبلي المحدد.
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
                onClick={() => setMoveTopicTargets(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-purple-600 text-white font-bold cursor-pointer"
              >
                تأكيد النقل
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Convert Topic to Task Modal */}
      {topicTaskTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTopicTaskTarget(null)}
        >
          <form
            onSubmit={handleConvertTopicToTaskConfirm}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4 bg-[var(--app-surface)] text-xs"
          >
            <h3 className="text-sm font-bold">تحويل الحملة التسويقية إلى مهمة تنفيذية</h3>
            <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] font-semibold">
              #{topicTaskTarget.topicNumber} — {topicTaskTarget.title}
            </div>
            <div>
              <label className="block font-semibold text-[var(--app-muted)] mb-1">إسناد المهمة إلى</label>
              <select
                value={topicTaskAssigneeId}
                onChange={(e) => setTopicTaskAssigneeId(e.target.value)}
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
                onClick={() => setTopicTaskTarget(null)}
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
