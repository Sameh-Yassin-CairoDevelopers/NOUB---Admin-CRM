import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Network,
  Search,
  CheckCircle2,
  HelpCircle,
  ClipboardList,
  Layers,
  Lock,
  FileSpreadsheet,
  PlusCircle,
  Plus,
  Pencil,
  Trash2,
  CloudUpload,
  RefreshCw,
  Copy,
  Send,
  Share2,
  Save,
  X,
  Users,
  ArrowUpRight,
  Archive,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  answerSystemInquiry,
  approveOwnerFinancialRecordApi,
  deleteFourBModule,
  deleteInvoice,
  deleteLedgerEntry,
  deletePaymentScheduleItem,
  deleteProjectTask,
  deleteSupplier,
  deleteSystemInquiry,
  deleteTableRow,
  fetchCompanySettings,
  getCompanySettingsLocal,
  getFinanceSyncErrors,
  getInvoicesLocal,
  getLedgerEntriesLocal,
  getPaymentScheduleLocal,
  getSuppliersLocal,
  insertTableRow,
  listTableRows,
  loadBackupJobs,
  loadFourBModules,
  loadHandoverMeta,
  loadInvoices,
  loadLedgerEntries,
  loadPaymentSchedule,
  loadProjectTasks,
  loadSlaAgreements,
  loadSuppliers,
  loadSystemInquiries,
  loadVerificationMatrix,
  normalizeUnifiedTaskStatus,
  pushFinanceToSupabase,
  saveCompanySettings,
  saveFourBModule,
  saveInvoice,
  saveLedgerEntry,
  savePaymentScheduleItem,
  saveProjectTask,
  saveSupplier,
  saveSystemInquiry,
  saveTaskAssignmentsBatch,
  subscribeLocalDataChanged,
  updateProjectTaskStatus,
  updateTableRow,
  updateVerificationItem,
} from '../lib/dataService';
import {
  canUserAccess4BSection,
  canUserAccessView,
  getAppUsers,
  loadAppUsersFromSupabase,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import { TEAM_LEVELS } from '../data/tables';
import {
  UNIFIED_TASK_STATUSES,
  type AnyRecord,
  type AppUserAccount,
  type BackupJobRecord,
  type CompanyProjectDef,
  type CompanySettings,
  type DeliverableRecord,
  type FourBModuleRecord,
  type HandoverPhaseMeta,
  type InvoiceDeliveryStatus,
  type InvoiceRecord,
  type LedgerEntryItem,
  type OwnerFinancialApprovalStatus,
  type PaymentRecord,
  type PaymentScheduleRecord,
  type SlaAgreementRecord,
  type SupplierRecord,
  type TaskAssignmentRecord,
  type TeamRecord,
  type ViewId,
} from '../types/crm';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';
import { EcoInfraManager } from './EcoInfraManager';

export type EcosystemSectionMode =
  | '4b'
  | '4b-b2b'
  | 'infra'
  | 'finance'
  | 'ledger';

const DEFAULT_SUBTAB: Record<EcosystemSectionMode, string> = {
  '4b': 'modules',
  '4b-b2b': 'modules',
  infra: 'facility',
  finance: 'invoices',
  ledger: 'ledger',
};

const FOURB_MODULE_CATEGORIES: FourBModuleRecord['category'][] = [
  'تطبيق الراكب',
  'تطبيق الكابتن',
  'الخوادم والربط',
  'المدفوعات',
  'البنية والمقر',
  'الامتثال والتراخيص',
  'تشغيل',
];

const FOURB_MODULE_STATUSES: FourBModuleRecord['status'][] = [
  'مكتمل',
  'متقدم',
  'قيد التطوير',
  'قيد الربط',
  'قيد الاعتماد',
  'مخطط',
];

const JOB_STATUSES = ['نشط / معين', 'مطلوب التعيين', 'جزئي / استشاري', 'مؤرشف'];
const PARTY_TYPES = ['شركتنا', 'مقاول خارجي', 'استشاري'];
const APP_STATUS_OPTIONS = ['لم يبدأ', 'جاري', 'في الفترة التجريبية', 'تم الإطلاق', 'مكتمل', 'متوقف'];

const HARDWARE_INVOICE_IDS_SET = new Set<string>([
  'inv-digital-dreams-4310',
  'inv-qts-1169',
  'inv-qts-1172',
  'inv-qts-1219',
  'inv-qts-1226',
  'inv-qts-1227',
  'inv-redline-15947',
  'inv-redline-126',
  'inv-redline-134',
  'inv-redline-140',
  'inv-techno-1660',
  'inv-techno-5355',
  'inv-raneen-40',
  'inv-tiba-0076',
  'inv-menshawy-1096',
  'inv-vodafone-748994',
  'inv-friends-cctv',
]);

function isHardwareInvoice(inv: InvoiceRecord): boolean {
  if (inv.invoiceCategory) {
    return inv.invoiceCategory === 'hardware_equipment';
  }
  return HARDWARE_INVOICE_IDS_SET.has(inv.id);
}

function resolveOwnerApprovalLabel(status?: OwnerFinancialApprovalStatus): string {
  if (status === 'approved_by_owner') return 'معتمد من المالك';
  if (status === 'rejected_by_owner') return 'مرفوض / معلق من المالك';
  return 'بانتظار اعتماد المالك';
}

function resolveOwnerApprovalBadgeClass(status?: OwnerFinancialApprovalStatus): string {
  if (status === 'approved_by_owner') {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35';
  }
  if (status === 'rejected_by_owner') {
    return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/35';
  }
  return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35';
}

export interface EcosystemWorkspaceViewProps {
  sectionMode?: EcosystemSectionMode;
  currentUser?: AppUserAccount;
  canViewAdminDetails?: boolean;
  canViewCosts?: boolean;
  canEdit?: boolean;
  isSuperAdmin?: boolean;
  onNavigateView?: (view: ViewId) => void;
}

interface InspectorPayload {
  title: string;
  subtitle?: string;
  statusLabel?: string;
  statusTone?: 'ok' | 'warn' | 'bad' | 'neutral';
  fields: InspectorField[];
  externalHref?: string;
  copyText?: string;
  handoffTitle?: string;
  handoffNote?: string;
  handoffCategory?: string;
}

export const EcosystemWorkspaceView: React.FC<EcosystemWorkspaceViewProps> = ({
  sectionMode = '4b',
  currentUser,
  canViewCosts = false,
  canEdit = true,
  isSuperAdmin = false,
  onNavigateView,
}) => {
  const [companySettings, setCompanySettings] = useState<CompanySettings>(() => getCompanySettingsLocal());
  const [search, setSearch] = useState('');
  const [tasks, setTasks] = useState<AnyRecord[]>([]);
  const [inquiries, setInquiries] = useState<AnyRecord[]>([]);
  const [verificationItems, setVerificationItems] = useState<AnyRecord[]>([]);
  const [apps, setApps] = useState<AnyRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [fourbModules, setFourbModules] = useState<FourBModuleRecord[]>([]);
  const [appTeam, setAppTeam] = useState<TeamRecord[]>([]);
  const [handoverMeta, setHandoverMeta] = useState<HandoverPhaseMeta | null>(null);
  const [telecomLines, setTelecomLines] = useState<AnyRecord[]>([]);
  const [domains, setDomains] = useState<AnyRecord[]>([]);
  const [sites, setSites] = useState<AnyRecord[]>([]);
  const [teamUsers, setTeamUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [inquiryAnswerDrafts, setInquiryAnswerDrafts] = useState<Record<string, string>>({});
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [inspector, setInspector] = useState<InspectorPayload | null>(null);
  const [subTab, setSubTab] = useState<string>(DEFAULT_SUBTAB[sectionMode]);
  const [confirmDelete4BId, setConfirmDelete4BId] = useState<string | null>(null);

  // Interactive Project CRUD modal
  const [projectModal, setProjectModal] = useState<{
    mode: 'add' | 'edit';
    id?: string;
    code: string;
    name: string;
    description: string;
    busy: boolean;
  } | null>(null);

  // Interactive Project Task CRUD modal
  const [taskModal, setTaskModal] = useState<{
    mode: 'add' | 'edit';
    id?: string;
    title: string;
    category: string;
    priority: string;
    assigned_to: string;
    due_date: string;
    status: string;
    description: string;
    busy: boolean;
  } | null>(null);

  // Interactive Inquiry CRUD modal
  const [inquiryModal, setInquiryModal] = useState<{
    question: string;
    context: string;
    category: string;
    urgency: string;
    answer: string;
    busy: boolean;
  } | null>(null);

  // Interactive 4B Module Add/Edit modal
  const [moduleModal, setModuleModal] = useState<{
    mode: 'add' | 'edit';
    id?: string;
    name: string;
    category: FourBModuleRecord['category'];
    owner: string;
    status: FourBModuleRecord['status'];
    progressPct: string;
    description: string;
    notes: string;
    busy: boolean;
  } | null>(null);

  // Interactive App Team Member Add/Edit modal
  const [teamModal, setTeamModal] = useState<{
    mode: 'add' | 'edit';
    id?: string;
    app_id: string;
    title: string;
    person: string;
    level: string;
    party: string;
    job_status: string;
    reports_to: string;
    contact: string;
    duties: string;
    busy: boolean;
  } | null>(null);

  // Interactive Primary App Profile Modal
  const [appMetaModal, setAppMetaModal] = useState<{
    id: string;
    name: string;
    platforms: string;
    status: string;
    start_date: string;
    launch_date: string;
    design_pct: string;
    build_pct: string;
    description: string;
    busy: boolean;
  } | null>(null);

  // Interactive Handoff-to-Employee Modal
  const [handoffModal, setHandoffModal] = useState<{
    title: string;
    category: string;
    priority: 'حرجة' | 'عالية' | 'متوسطة';
    assigneeUserId: string;
    dueDate: string;
    note: string;
    busy: boolean;
  } | null>(null);

  useEffect(() => {
    setSubTab(DEFAULT_SUBTAB[sectionMode]);
  }, [sectionMode]);

  const [backupJobs, setBackupJobs] = useState<BackupJobRecord[]>([]);
  const [slaAgreements, setSlaAgreements] = useState<SlaAgreementRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>(() => getSuppliersLocal());
  const [paymentSchedule, setPaymentSchedule] = useState<PaymentScheduleRecord[]>(() =>
    getPaymentScheduleLocal()
  );
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(() => getInvoicesLocal());
  const [crmPayments, setCrmPayments] = useState<PaymentRecord[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntryItem[]>(() =>
    getLedgerEntriesLocal()
  );
  const [approvalBusyKey, setApprovalBusyKey] = useState<string | null>(null);
  const [approvalNoteDrafts, setApprovalNoteDrafts] = useState<Record<string, string>>({});

  // Finance CRUD states
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'الكل' | InvoiceDeliveryStatus>('الكل');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [invNo, setInvNo] = useState('');
  const [invTitle, setInvTitle] = useState('');
  const [invSupplierId, setInvSupplierId] = useState('');
  const [invDate, setInvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [invSubtotal, setInvSubtotal] = useState('0');
  const [invVat, setInvVat] = useState('0');
  const [invTotal, setInvTotal] = useState('0');
  const [invIsTax, setInvIsTax] = useState(true);
  const [invEtaUuid, setInvEtaUuid] = useState('');
  const [invStatus, setInvStatus] = useState<InvoiceDeliveryStatus>('قيد المراجعة');
  const [invNotes, setInvNotes] = useState('');

  const [ledgerFilter, setLedgerFilter] = useState<'الكل' | 'الإيجارات' | 'مصروف' | 'أصل' | 'إيراد' | 'تسوية'>('الكل');
  const [showLedgerForm, setShowLedgerForm] = useState(false);
  const [editingLedgerId, setEditingLedgerId] = useState<string | null>(null);
  const [glDate, setGlDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [glType, setGlType] = useState<LedgerEntryItem['entryType']>('مصروف');
  const [glApp, setGlApp] = useState<LedgerEntryItem['appScope']>('عام');
  const [glAccount, setGlAccount] = useState('');
  const [glDesc, setGlDesc] = useState('');
  const [glDebit, setGlDebit] = useState('0');
  const [glCredit, setGlCredit] = useState('0');
  const [glInvoiceRef, setGlInvoiceRef] = useState('');
  const [glStatus, setGlStatus] = useState<LedgerEntryItem['status']>('مراجعة');

  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [supName, setSupName] = useState('');
  const [supTaxId, setSupTaxId] = useState('');
  const [supCategory, setSupCategory] = useState('عام');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supNotes, setSupNotes] = useState('');

  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payItem, setPayItem] = useState('');
  const [payAmount, setPayAmount] = useState('0');
  const [payMethod, setPayMethod] = useState('تحويل بنكي');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [syncingFinance, setSyncingFinance] = useState(false);
  const [financeSyncBanner, setFinanceSyncBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [financeSyncErrors, setFinanceSyncErrors] = useState<Record<string, string | null>>({});

  const currency = companySettings?.currencyCode || 'EGP';
  const safeProjects = useMemo(
    () => (Array.isArray(companySettings?.projects) ? companySettings.projects : []),
    [companySettings]
  );

  // Granular section permissions for the unified 4B workspace
  const canViewModules = currentUser
    ? canUserAccess4BSection(currentUser, '4b_modules', 'view')
    : true;
  const canEditModules = canEdit && (currentUser ? canUserAccess4BSection(currentUser, '4b_modules', 'edit') : true);
  const canViewTasks = currentUser ? canUserAccess4BSection(currentUser, '4b_tasks', 'view') : true;
  const canEditTasks = canEdit && (currentUser ? canUserAccess4BSection(currentUser, '4b_tasks', 'edit') : true);
  const canViewTeam = currentUser ? canUserAccess4BSection(currentUser, '4b_team', 'view') : true;
  const canEditTeam = canEdit && (currentUser ? canUserAccess4BSection(currentUser, '4b_team', 'edit') : true);
  const canViewInquiries = currentUser
    ? canUserAccess4BSection(currentUser, '4b_inquiries', 'view')
    : true;
  const canEditInquiries =
    canEdit && (currentUser ? canUserAccess4BSection(currentUser, '4b_inquiries', 'edit') : true);
  const canAny4BEdit = canEditModules || canEditTasks || canEditTeam || canEditInquiries;

  const available4BTabs = useMemo(() => {
    const list: Array<{ id: 'modules' | 'tasks' | 'team' | 'inquiries'; label: string }> = [];
    if (canViewModules) {
      list.push({ id: 'modules', label: `المكونات والنطاقات (${fourbModules.length})` });
    }
    if (canViewTasks) {
      list.push({ id: 'tasks', label: `المتطلبات ومهام التطبيق (${tasks.length})` });
    }
    if (canViewTeam) {
      list.push({ id: 'team', label: `فريق التطبيق والمسؤوليات (${appTeam.length})` });
    }
    if (canViewInquiries) {
      list.push({ id: 'inquiries', label: `القرارات والاستفسارات (${inquiries.length})` });
    }
    return list;
  }, [
    canViewModules,
    canViewTasks,
    canViewTeam,
    canViewInquiries,
    fourbModules.length,
    tasks.length,
    appTeam.length,
    inquiries.length,
  ]);

  useEffect(() => {
    if (sectionMode !== '4b') return;
    if (available4BTabs.length > 0 && !available4BTabs.some((t) => t.id === subTab)) {
      setSubTab(available4BTabs[0].id);
    }
  }, [sectionMode, available4BTabs, subTab]);

  const notify = (msg: string) => {
    setActionBanner(msg);
    setTimeout(() => setActionBanner(null), 3500);
  };

  const refreshFinanceErrors = () => {
    setFinanceSyncErrors(getFinanceSyncErrors());
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      fetchCompanySettings(),
      loadProjectTasks(),
      loadSystemInquiries(),
      loadVerificationMatrix(),
      loadBackupJobs(),
      loadSlaAgreements(),
      loadSuppliers(),
      loadPaymentSchedule(),
      loadInvoices(),
      loadLedgerEntries(),
      listTableRows('payments'),
      listTableRows('apps'),
      listTableRows('deliverables') as Promise<DeliverableRecord[]>,
      listTableRows('team') as Promise<TeamRecord[]>,
      loadFourBModules(),
      listTableRows('telecom_lines'),
      listTableRows('domains'),
      listTableRows('sites'),
      loadAppUsersFromSupabase().catch(() => getAppUsers()),
    ]).then(([settings, tRows, qRows, vRows, bRows, sRows, supRows, pRows, iRows, lRows, crmPayRows, appsRows, dlvRows, teamRows, modRows, telRows, domRows, siteRows, usersRows]) => {
      if (!mounted) return;
      if (settings) setCompanySettings(settings);
      setTasks(tRows);
      setInquiries(qRows);
      setVerificationItems(vRows);
      setBackupJobs(bRows);
      setSlaAgreements(sRows);
      setSuppliers(supRows);
      setPaymentSchedule(pRows);
      setInvoices(iRows);
      setLedgerEntries(lRows);
      setCrmPayments((crmPayRows || []) as PaymentRecord[]);
      setApps(appsRows);
      setDeliverables(dlvRows);
      setAppTeam(teamRows);
      setFourbModules(modRows);
      setTelecomLines(telRows);
      setDomains(domRows);
      setSites(siteRows);
      setTeamUsers(
        (usersRows || []).filter((u) => u.active && u.rolePreset !== 'field_partner')
      );
      const primaryAppId = appsRows?.[0]?.id || 'app-4b-unified';
      loadHandoverMeta(primaryAppId)
        .then((meta) => {
          if (mounted) setHandoverMeta(meta);
        })
        .catch(() => {});
      setFinanceSyncErrors(getFinanceSyncErrors());
      const drafts: Record<string, string> = {};
      vRows.forEach((v: any) => {
        drafts[v.id] = v.verificationNote || '';
      });
      setNoteDrafts(drafts);
      const ansDrafts: Record<string, string> = {};
      qRows.forEach((q: any) => {
        ansDrafts[q.id] = q.answer || '';
      });
      setInquiryAnswerDrafts(ansDrafts);
    });
    const unsub = subscribeLocalDataChanged((tbl) => {
      if (tbl === '*' || tbl === 'company_settings') {
        fetchCompanySettings()
          .then((cfg) => {
            if (mounted && cfg) setCompanySettings(cfg);
          })
          .catch(() => {});
      }
      if (tbl === '*' || tbl === 'deliverables') {
        listTableRows('deliverables')
          .then((rows) => {
            if (mounted) setDeliverables(rows as DeliverableRecord[]);
          })
          .catch(() => {});
      }
      if (tbl === '*' || tbl === 'team') {
        listTableRows('team')
          .then((rows) => {
            if (mounted) setAppTeam(rows as TeamRecord[]);
          })
          .catch(() => {});
      }
      if (tbl === '*' || tbl === 'fourb_modules') {
        loadFourBModules()
          .then((rows) => {
            if (mounted) setFourbModules(rows);
          })
          .catch(() => {});
      }
      if (tbl === '*' || tbl === 'fourb_handover_meta') {
        const primaryId = apps[0]?.id || 'app-4b-unified';
        loadHandoverMeta(primaryId)
          .then((meta) => {
            if (mounted) setHandoverMeta(meta);
          })
          .catch(() => {});
      }
      if (tbl === '*' || tbl === 'telecom_lines') {
        listTableRows('telecom_lines')
          .then((rows) => {
            if (mounted) setTelecomLines(rows);
          })
          .catch(() => {});
      }
      if (tbl === '*' || tbl === 'domains') {
        listTableRows('domains')
          .then((rows) => {
            if (mounted) setDomains(rows);
          })
          .catch(() => {});
      }
      if (tbl === '*' || tbl === 'sites') {
        listTableRows('sites')
          .then((rows) => {
            if (mounted) setSites(rows);
          })
          .catch(() => {});
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const handleTaskStatusChange = async (id: string, status: string) => {
    if (!canEditTasks) return;
    const next = await updateProjectTaskStatus(id, status);
    setTasks(next);
  };

  const copyShareBrief = (text: string, label = 'المعلومة') => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    notify(`تم نسخ ${label} للحافظة — جاهزة للإرسال أو المشاركة مع أي طرف.`);
  };

  const copyFull4BSummary = () => {
    const doneDlv = deliverables.filter((d) => d.status === 'تم الاستلام').length;
    const dlvPct = deliverables.length > 0 ? Math.round((doneDlv / deliverables.length) * 100) : 0;
    const avgModPct =
      fourbModules.length > 0
        ? Math.round(
            fourbModules.reduce((acc, m) => acc + Number(m.progressPct || 0), 0) / fourbModules.length
          )
        : 0;
    const openTasks = tasks.filter((t) => normalizeUnifiedTaskStatus(t.status) !== 'مكتمل').length;
    const text = [
      `ملخص إدارة تطبيق 4B والتشغيل — ${companySettings?.companyName || 'NOUB CRM'}`,
      `• متوسط جاهزية مكونات المنظومة: ${avgModPct}% (${fourbModules.length} وحدات أساسية)`,
      `• المتطلبات والمهام النشطة: ${openTasks} من أصل ${tasks.length}`,
      `• أعضاء فريق التطبيق: ${appTeam.length}`,
      `• القرارات والاستفسارات المفتوحة: ${inquiries.filter((i) => !i.answered && !i.answer).length} من ${inquiries.length}`,
      `• مسار الاستلام (التسليم): ${doneDlv}/${deliverables.length} (${dlvPct}%) — ${handoverMeta?.isClosed ? 'مغلق كمرجع نهائي' : 'قيد التسليم'}`,
      '',
      '— مكونات منظومة 4B —',
      ...fourbModules.map(
        (m, idx) =>
          `${idx + 1}. ${m.name} (${m.category}) — ${m.progressPct}% · ${m.status} · المسؤول: ${m.owner}`
      ),
    ].join('\n');
    copyShareBrief(text, 'الملخص التنفيذي لتطبيق 4B');
  };

  const openHandoffModal = (title: string, note: string, category = 'منظومة 4B والمشاريع') => {
    setHandoffModal({
      title,
      category,
      priority: 'عالية',
      assigneeUserId: teamUsers[0]?.id || '',
      dueDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      note,
      busy: false,
    });
  };

  const handleSendHandoffTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoffModal) return;
    const assignee = teamUsers.find((u) => u.id === handoffModal.assigneeUserId);
    if (!assignee) return;
    setHandoffModal((p) => (p ? { ...p, busy: true } : p));
    try {
      const now = new Date().toISOString();
      const newTask: TaskAssignmentRecord = {
        id: `task-eco-${Date.now()}`,
        taskTitle: handoffModal.title.trim(),
        category: handoffModal.category,
        priority: handoffModal.priority,
        assigneeUserId: assignee.id,
        assigneeUserIds: [assignee.id],
        assigneeName: assignee.displayLabel,
        assignedBy: stripJobTitleSuffix(currentUser?.displayLabel || 'الإدارة'),
        createdAt: now,
        startDate: now.slice(0, 10),
        dueDate: handoffModal.dueDate || null,
        status: 'لم يبدأ',
        progressPct: 0,
        notificationNote: handoffModal.note.trim(),
        updatedAt: now,
      };
      await saveTaskAssignmentsBatch([newTask]);
      setHandoffModal(null);
      notify(`تم إرسال المعلومة وإسنادها كمهمة مباشرة إلى ${stripJobTitleSuffix(assignee.displayLabel)}.`);
    } finally {
      setHandoffModal((p) => (p ? { ...p, busy: false } : p));
    }
  };

  const handleSaveProjectModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectModal || !projectModal.name.trim()) return;
    setProjectModal((p) => (p ? { ...p, busy: true } : p));
    try {
      const currentList: CompanyProjectDef[] = safeProjects.map((p, idx) =>
        typeof p === 'string'
          ? { id: `proj-${idx}`, code: '', name: p, description: '' }
          : { id: p.id || `proj-${idx}`, code: p.code || '', name: p.name || '', description: p.description || '' }
      );
      let nextProjects: CompanyProjectDef[];
      if (projectModal.mode === 'edit' && projectModal.id) {
        nextProjects = currentList.map((item) =>
          item.id === projectModal.id
            ? {
                ...item,
                code: projectModal.code.trim(),
                name: projectModal.name.trim(),
                description: projectModal.description.trim(),
              }
            : item
        );
      } else {
        nextProjects = [
          ...currentList,
          {
            id: `proj-${Date.now()}`,
            code: projectModal.code.trim() || `PRJ-${currentList.length + 1}`,
            name: projectModal.name.trim(),
            description: projectModal.description.trim(),
          },
        ];
      }
      const saved = await saveCompanySettings({
        ...companySettings,
        projects: nextProjects,
      });
      setCompanySettings(saved);
      setProjectModal(null);
      notify(projectModal.mode === 'edit' ? 'تم تحديث بيانات المشروع.' : 'تم إضافة المشروع لمنظومة العمل.');
    } finally {
      setProjectModal((p) => (p ? { ...p, busy: false } : p));
    }
  };

  const handleDeleteProjectItem = async (projId: string) => {
    if (!canEdit) return;
    const nextProjects = safeProjects
      .map((p, idx) =>
        typeof p === 'string'
          ? { id: `proj-${idx}`, code: '', name: p, description: '' }
          : p
      )
      .filter((p) => p.id !== projId);
    const saved = await saveCompanySettings({ ...companySettings, projects: nextProjects });
    setCompanySettings(saved);
    notify('تم حذف المشروع من القائمة.');
  };

  const handleSaveTaskModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskModal || !taskModal.title.trim()) return;
    setTaskModal((p) => (p ? { ...p, busy: true } : p));
    try {
      const existing = taskModal.mode === 'edit' && taskModal.id
        ? tasks.find((t) => String(t.id) === taskModal.id)
        : null;
      const payload = {
        ...(existing || {}),
        id: existing ? existing.id : `ptask-${Date.now()}`,
        title: taskModal.title.trim(),
        category: taskModal.category.trim() || 'تطبيق 4B الموحد',
        priority: taskModal.priority || 'عالية',
        assigned_to: taskModal.assigned_to.trim() || 'غير محدد',
        due_date: taskModal.due_date || null,
        status: taskModal.status || 'لم يبدأ',
        description: taskModal.description.trim(),
      };
      const next = await saveProjectTask(payload);
      setTasks(next);
      setTaskModal(null);
      notify(taskModal.mode === 'edit' ? 'تم تحديث مهمة المشروع.' : 'تم إضافة مهمة مشروع جديدة.');
    } finally {
      setTaskModal((p) => (p ? { ...p, busy: false } : p));
    }
  };

  const handleDeleteProjectTaskItem = async (id: string) => {
    const next = await deleteProjectTask(id);
    setTasks(next);
    notify('تم حذف مهمة المشروع.');
  };

  const handleCreateInquiryModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryModal || !inquiryModal.question.trim()) return;
    setInquiryModal((p) => (p ? { ...p, busy: true } : p));
    try {
      const newInq = {
        id: `inq-${Date.now()}`,
        question: inquiryModal.question.trim(),
        context: inquiryModal.context.trim(),
        category: inquiryModal.category.trim() || 'تشغيل ومشاريع 4B',
        urgency: inquiryModal.urgency || 'medium',
        answer: inquiryModal.answer.trim(),
        answered: Boolean(inquiryModal.answer.trim()),
      };
      const next = await saveSystemInquiry(newInq);
      setInquiries(next);
      setInquiryAnswerDrafts((prev) => ({ ...prev, [newInq.id]: newInq.answer }));
      setInquiryModal(null);
      notify('تم إضافة الاستفسار ونقطة المتابعة بنجاح.');
    } finally {
      setInquiryModal((p) => (p ? { ...p, busy: false } : p));
    }
  };

  const handleDeleteInquiryItem = async (id: string) => {
    const next = await deleteSystemInquiry(id);
    setInquiries(next);
    notify('تم حذف الاستفسار.');
  };

  const handleSaveFourBModuleModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moduleModal || !moduleModal.name.trim() || !canEditModules) return;
    setModuleModal((p) => (p ? { ...p, busy: true } : p));
    try {
      const pct = Math.max(0, Math.min(100, Number(moduleModal.progressPct) || 0));
      const next = await saveFourBModule({
        id: moduleModal.mode === 'edit' && moduleModal.id ? moduleModal.id : `4b-mod-${Date.now()}`,
        name: moduleModal.name.trim(),
        category: moduleModal.category,
        owner: moduleModal.owner.trim() || 'الإدارة التقنية',
        status: moduleModal.status,
        progressPct: moduleModal.status === 'مكتمل' ? 100 : pct,
        description: moduleModal.description.trim(),
        notes: moduleModal.notes.trim() || undefined,
      });
      setFourbModules(next);
      setModuleModal(null);
      notify(moduleModal.mode === 'edit' ? 'تم تحديث مكون منظومة 4B.' : 'تم إضافة مكون جديد لمنظومة 4B.');
    } finally {
      setModuleModal((p) => (p ? { ...p, busy: false } : p));
    }
  };

  const handleDeleteFourBModuleItem = async (id: string) => {
    if (!canEditModules) return;
    const next = await deleteFourBModule(id);
    setFourbModules(next);
    setConfirmDelete4BId(null);
    notify('تم حذف المكون من منظومة 4B.');
  };

  const handleSaveTeamModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamModal || !teamModal.title.trim() || !canEditTeam) return;
    setTeamModal((p) => (p ? { ...p, busy: true } : p));
    try {
      const payload = {
        app_id: teamModal.app_id || apps[0]?.id || 'app-4b-unified',
        title: teamModal.title.trim(),
        person: teamModal.person.trim() || null,
        level: teamModal.level || TEAM_LEVELS[0],
        party: teamModal.party || 'شركتنا',
        job_status: teamModal.job_status || 'نشط / معين',
        reports_to: teamModal.reports_to.trim() || null,
        contact: teamModal.contact.trim() || null,
        duties: teamModal.duties.trim() || null,
      };
      if (teamModal.mode === 'edit' && teamModal.id) {
        await updateTableRow('team', teamModal.id, payload);
      } else {
        await insertTableRow('team', payload);
      }
      const latest = (await listTableRows('team')) as TeamRecord[];
      setAppTeam(latest);
      setTeamModal(null);
      notify(teamModal.mode === 'edit' ? 'تم تحديث بيانات عضو الفريق.' : 'تم إضافة عضو/دور جديد لفريق 4B.');
    } finally {
      setTeamModal((p) => (p ? { ...p, busy: false } : p));
    }
  };

  const handleDeleteTeamMemberItem = async (id: string) => {
    if (!canEditTeam) return;
    await deleteTableRow('team', id);
    const latest = (await listTableRows('team')) as TeamRecord[];
    setAppTeam(latest);
    setConfirmDelete4BId(null);
    notify('تم حذف الدور من فريق التطبيق.');
  };

  const handleSaveAppMetaModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appMetaModal || !appMetaModal.name.trim() || !canEditModules) return;
    setAppMetaModal((p) => (p ? { ...p, busy: true } : p));
    try {
      await updateTableRow('apps', appMetaModal.id, {
        name: appMetaModal.name.trim(),
        platforms: appMetaModal.platforms.trim() || null,
        status: appMetaModal.status || 'جاري',
        start_date: appMetaModal.start_date || null,
        launch_date: appMetaModal.launch_date || null,
        design_pct: Math.max(0, Math.min(100, Number(appMetaModal.design_pct) || 0)),
        build_pct: Math.max(0, Math.min(100, Number(appMetaModal.build_pct) || 0)),
        description: appMetaModal.description.trim() || null,
      });
      const latestApps = await listTableRows('apps');
      setApps(latestApps);
      setAppMetaModal(null);
      notify('تم تحديث ملف التطبيق الأساسي بنجاح.');
    } finally {
      setAppMetaModal((p) => (p ? { ...p, busy: false } : p));
    }
  };

  const handleAnswerInquiry = async (id: string, answer: string) => {
    const next = await answerSystemInquiry(id, answer);
    setInquiries(next);
    notify('تم حفظ الإجابة والقرار في سجل الاستفسارات.');
  };

  const handleVerificationUpdate = async (item: AnyRecord, nextStatus: string) => {
    const next = await updateVerificationItem({
      ...item,
      status: nextStatus,
      verificationNote: noteDrafts[item.id] ?? item.verificationNote ?? '',
    });
    setVerificationItems(next);
  };

  const resetInvoiceForm = () => {
    setEditingInvoiceId(null);
    setInvNo('');
    setInvTitle('');
    setInvSupplierId('');
    setInvDate(new Date().toISOString().slice(0, 10));
    setInvSubtotal('0');
    setInvVat('0');
    setInvTotal('0');
    setInvIsTax(true);
    setInvEtaUuid('');
    setInvStatus('قيد المراجعة');
    setInvNotes('');
  };

  const startEditInvoice = (inv: InvoiceRecord) => {
    setEditingInvoiceId(inv.id);
    setInvNo(inv.invoice_no);
    setInvTitle(inv.title);
    setInvSupplierId(inv.supplier_id || '');
    setInvDate(inv.issue_date || new Date().toISOString().slice(0, 10));
    setInvSubtotal(String(inv.subtotal ?? 0));
    setInvVat(String(inv.vat ?? 0));
    setInvTotal(String(inv.total ?? 0));
    setInvIsTax(Boolean(inv.is_tax_invoice));
    setInvEtaUuid(inv.eta_uuid || '');
    setInvStatus(inv.delivery_status);
    setInvNotes(inv.notes || '');
    setShowInvoiceForm(true);
  };

  const handleSaveInvoiceForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invNo.trim() || !invTitle.trim()) return;
    const sub = Math.max(0, Number(invSubtotal) || 0);
    const vat = Math.max(0, Number(invVat) || 0);
    const tot = Math.max(0, Number(invTotal) || 0) || Number((sub + vat).toFixed(2));
    const existing = editingInvoiceId ? invoices.find((x) => x.id === editingInvoiceId) : null;
    const record: InvoiceRecord = {
      id: existing ? existing.id : `inv-${Date.now()}`,
      supplier_id: invSupplierId || null,
      invoice_no: invNo.trim(),
      eta_uuid: invEtaUuid.trim() || null,
      issue_date: invDate || new Date().toISOString().slice(0, 10),
      subtotal: sub,
      vat,
      total: tot,
      is_tax_invoice: invIsTax,
      delivery_status: invStatus,
      title: invTitle.trim(),
      notes: invNotes.trim() || null,
      last_verified_at:
        invStatus === 'مؤكد ومعتمد' ? new Date().toISOString().slice(0, 10) : existing?.last_verified_at || null,
    };
    const next = await saveInvoice(record);
    setInvoices(next);
    refreshFinanceErrors();
    resetInvoiceForm();
    setShowInvoiceForm(false);
  };

  const handleQuickInvoiceStatus = async (inv: InvoiceRecord, nextStatus: InvoiceDeliveryStatus) => {
    const next = await saveInvoice({
      ...inv,
      delivery_status: nextStatus,
      last_verified_at:
        nextStatus === 'مؤكد ومعتمد' ? new Date().toISOString().slice(0, 10) : inv.last_verified_at || null,
    });
    setInvoices(next);
    refreshFinanceErrors();
  };

  const handleDeleteInvoiceConfirmed = async (id: string) => {
    const next = await deleteInvoice(id);
    setInvoices(next);
    setConfirmDeleteKey(null);
    refreshFinanceErrors();
  };

  const resetLedgerForm = () => {
    setEditingLedgerId(null);
    setGlDate(new Date().toISOString().slice(0, 10));
    setGlType('مصروف');
    setGlApp('عام');
    setGlAccount('');
    setGlDesc('');
    setGlDebit('0');
    setGlCredit('0');
    setGlInvoiceRef('');
    setGlStatus('مراجعة');
  };

  const startEditLedger = (gl: LedgerEntryItem) => {
    setEditingLedgerId(gl.id);
    setGlDate(gl.entryDate || new Date().toISOString().slice(0, 10));
    setGlType(gl.entryType);
    setGlApp(gl.appScope);
    setGlAccount(gl.accountName);
    setGlDesc(gl.description);
    setGlDebit(String(gl.debitEgp || 0));
    setGlCredit(String(gl.creditEgp || 0));
    setGlInvoiceRef(gl.invoiceRef || '');
    setGlStatus(gl.status);
    setShowLedgerForm(true);
  };

  const handleSaveLedgerEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!glAccount.trim() || !glDesc.trim()) return;
    const existing = editingLedgerId ? ledgerEntries.find((x) => x.id === editingLedgerId) : null;
    const seq = String(ledgerEntries.length + 1).padStart(3, '0');
    const newEntry: LedgerEntryItem = {
      id: existing ? existing.id : `gl-${Date.now()}`,
      entryNo: existing ? existing.entryNo : `JV-${new Date().getFullYear()}-${seq}`,
      entryDate: glDate || new Date().toISOString().slice(0, 10),
      entryType: glType,
      accountName: glAccount.trim(),
      appScope: glApp,
      description: glDesc.trim(),
      debitEgp: Math.max(0, Number(glDebit) || 0),
      creditEgp: Math.max(0, Number(glCredit) || 0),
      invoiceRef: glInvoiceRef.trim() || undefined,
      status: glStatus,
      recordedBy: existing?.recordedBy || 'الإدارة المالية',
    };
    const next = await saveLedgerEntry(newEntry);
    setLedgerEntries(next);
    refreshFinanceErrors();
    resetLedgerForm();
    setShowLedgerForm(false);
  };

  const handleToggleLedgerStatus = async (gl: LedgerEntryItem) => {
    const nextStatus: LedgerEntryItem['status'] = gl.status === 'مرحّل' ? 'مراجعة' : 'مرحّل';
    const next = await saveLedgerEntry({ ...gl, status: nextStatus });
    setLedgerEntries(next);
    refreshFinanceErrors();
  };

  const handleDeleteLedgerConfirmed = async (id: string) => {
    const next = await deleteLedgerEntry(id);
    setLedgerEntries(next);
    setConfirmDeleteKey(null);
    refreshFinanceErrors();
  };

  const handleSaveSupplierForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    const existing = editingSupplierId ? suppliers.find((x) => x.id === editingSupplierId) : null;
    const rec: SupplierRecord = {
      id: existing ? existing.id : `sup-${Date.now()}`,
      name: supName.trim(),
      tax_id: supTaxId.trim() || null,
      category: supCategory.trim() || 'عام',
      contact_name: supContact.trim() || null,
      phone: supPhone.trim() || null,
      email: existing?.email || null,
      notes: supNotes.trim() || null,
    };
    const next = await saveSupplier(rec);
    setSuppliers(next);
    refreshFinanceErrors();
    setEditingSupplierId(null);
    setSupName('');
    setSupTaxId('');
    setSupContact('');
    setSupPhone('');
    setSupNotes('');
    setShowSupplierForm(false);
  };

  const handleDeleteSupplierConfirmed = async (id: string) => {
    const next = await deleteSupplier(id);
    setSuppliers(next);
    setConfirmDeleteKey(null);
    refreshFinanceErrors();
  };

  const handleDeleteScheduleConfirmed = async (id: string) => {
    const next = await deletePaymentScheduleItem(id);
    setPaymentSchedule(next);
    setConfirmDeleteKey(null);
    refreshFinanceErrors();
  };

  const handleToggleScheduleStatus = async (p: PaymentScheduleRecord) => {
    const nextStatus = p.status === 'معتمد' ? 'مجدول' : 'معتمد';
    const next = await savePaymentScheduleItem({ ...p, status: nextStatus });
    setPaymentSchedule(next);
    refreshFinanceErrors();
  };

  const handleSaveCrmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payItem.trim()) return;
    await insertTableRow('payments', {
      paid_on: payDate || new Date().toISOString().slice(0, 10),
      item: payItem.trim(),
      amount: Math.max(0, Number(payAmount) || 0),
      method: payMethod.trim() || 'تحويل بنكي',
      ref: payRef.trim() || null,
      notes: payNotes.trim() || null,
    });
    const refreshed = await listTableRows('payments');
    setCrmPayments((refreshed || []) as PaymentRecord[]);
    setPayItem('');
    setPayAmount('0');
    setPayRef('');
    setPayNotes('');
    setShowPaymentForm(false);
  };

  const handleDeleteCrmPaymentConfirmed = async (id: string) => {
    await deleteTableRow('payments', id);
    const refreshed = await listTableRows('payments');
    setCrmPayments((refreshed || []) as PaymentRecord[]);
    setConfirmDeleteKey(null);
  };

  const handlePushFinanceNow = async () => {
    setSyncingFinance(true);
    setFinanceSyncBanner(null);
    const res = await pushFinanceToSupabase();
    setFinanceSyncBanner({ ok: res.ok, text: res.message });
    refreshFinanceErrors();
    setSyncingFinance(false);
  };

  const handleExportFinanceXlsx = () => {
    const wb = XLSX.utils.book_new();
    const invRows = invoices.map((inv) => ({
      'رقم المرجع': inv.invoice_no,
      البيان: inv.title,
      التاريخ: inv.issue_date || '—',
      'قبل الضريبة': inv.subtotal,
      الضريبة: inv.vat,
      الإجمالي: inv.total,
      'ETA UUID': inv.eta_uuid || '—',
      الحالة: inv.delivery_status,
      ملاحظات: inv.notes || '—',
    }));
    const glRows = ledgerEntries.map((gl) => ({
      'رقم القيد': gl.entryNo,
      التاريخ: gl.entryDate,
      النوع: gl.entryType,
      الحساب: gl.accountName,
      النطاق: gl.appScope,
      البيان: gl.description,
      مدين: gl.debitEgp,
      دائن: gl.creditEgp,
      المرجع: gl.invoiceRef || '—',
      الحالة: gl.status,
      'القائم بالقيد': gl.recordedBy,
    }));
    const payRows = paymentSchedule.map((p) => ({
      البند: p.title,
      الجهة: p.vendor,
      القسط: p.installment_amount ?? 0,
      الاستحقاق: p.due_date || 'غير محدد',
      الحالة: p.status,
    }));
    const supRows = suppliers.map((s) => ({
      الاسم: s.name,
      'الرقم الضريبي': s.tax_id || '—',
      التصنيف: s.category,
      المسؤول: s.contact_name || '—',
      الهاتف: s.phone || '—',
      ملاحظات: s.notes || '—',
    }));

    const append = (name: string, rows: Record<string, unknown>[]) => {
      const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ ملاحظة: 'لا توجد بيانات' }]);
      ws['!views'] = [{ rightToLeft: true }];
      XLSX.utils.book_append_sheet(wb, ws, name);
    };
    append('الفواتير', invRows);
    append('الدفتر_العام', glRows);
    append('جدول_الدفعات', payRows);
    append('الموردون', supRows);
    XLSX.writeFile(wb, 'NOUB_CRM_Finance.xlsx', { compression: true });
  };



  const canOwnerApprove = Boolean(
    isSuperAdmin || currentUser?.isSuperAdmin || currentUser?.roleCategory === 'admin'
  );

  const handleOwnerApproveFinancial = async (
    table: 'invoices' | 'ledger_entries' | 'payments',
    id: string,
    decision: 'approve' | 'reject' | 'reset'
  ) => {
    if (!canOwnerApprove) return;
    const busyKey = `${table}:${id}`;
    setApprovalBusyKey(busyKey);
    try {
      const note = approvalNoteDrafts[busyKey]?.trim() || undefined;
      const res = await approveOwnerFinancialRecordApi({ table, id, decision, note });
      if (table === 'invoices') {
        setInvoices((prev) => prev.map((x) => (x.id === id ? (res.row as InvoiceRecord) : x)));
      } else if (table === 'ledger_entries') {
        setLedgerEntries((prev) => prev.map((x) => (x.id === id ? (res.row as LedgerEntryItem) : x)));
      } else if (table === 'payments') {
        setCrmPayments((prev) => prev.map((x) => (x.id === id ? (res.row as PaymentRecord) : x)));
      }
      if (decision === 'approve') {
        notify('تم تسجيل اعتماد المالك للبند المالي وتحديث الإجماليات المعتمدة.');
      } else if (decision === 'reject') {
        notify('تم تسجيل تعليق/رفض البند من قِبل المالك مع بقاء المبلغ غير محتسب.');
      } else {
        notify('تمت إعادة البند إلى حالة «بانتظار اعتماد المالك».');
      }
    } catch (err: any) {
      notify(err?.message || 'تعذر تحديث حالة اعتماد المالك.');
    } finally {
      setApprovalBusyKey(null);
    }
  };

  const supplierNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of suppliers) {
      m.set(s.id, s.name);
    }
    return m;
  }, [suppliers]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (invoiceStatusFilter !== 'الكل' && inv.delivery_status !== invoiceStatusFilter) return false;
      if (!q) return true;
      const supName = inv.supplier_id ? (supplierNameMap.get(inv.supplier_id) || '') : '';
      return (
        inv.invoice_no.toLowerCase().includes(q) ||
        inv.title.toLowerCase().includes(q) ||
        supName.toLowerCase().includes(q) ||
        (inv.notes || '').toLowerCase().includes(q)
      );
    });
  }, [invoices, invoiceStatusFilter, invoiceSearch, supplierNameMap]);

  const hardwareInvoices = useMemo(
    () => filteredInvoices.filter((inv) => isHardwareInvoice(inv)),
    [filteredInvoices]
  );

  const nonHardwareInvoices = useMemo(
    () => filteredInvoices.filter((inv) => !isHardwareInvoice(inv)),
    [filteredInvoices]
  );

  const filteredLedger = useMemo(() => {
    return ledgerEntries.filter((gl) => {
      if (ledgerFilter === 'الكل') return true;
      if (ledgerFilter === 'الإيجارات') {
        return gl.accountName.includes('إيجار') || gl.description.includes('إيجار');
      }
      return gl.entryType === ledgerFilter;
    });
  }, [ledgerEntries, ledgerFilter]);

  const rentLedgerEntries = useMemo(
    () =>
      filteredLedger.filter(
        (gl) => gl.id.startsWith('gl-rent-') || gl.accountName.includes('إيجار')
      ),
    [filteredLedger]
  );

  const otherLedgerEntries = useMemo(
    () =>
      filteredLedger.filter(
        (gl) => !(gl.id.startsWith('gl-rent-') || gl.accountName.includes('إيجار'))
      ),
    [filteredLedger]
  );

  const financeSummary = useMemo(() => {
    const approvedInvList = invoices.filter((i) => i.ownerApprovalStatus === 'approved_by_owner');
    const pendingInvList = invoices.filter((i) => i.ownerApprovalStatus !== 'approved_by_owner');
    const confirmedTotal = approvedInvList.reduce((s, i) => s + Number(i.total || 0), 0);
    const pendingTotal = pendingInvList.reduce((s, i) => s + Number(i.total || 0), 0);

    const approvedLedgerList = ledgerEntries.filter(
      (l) => l.ownerApprovalStatus === 'approved_by_owner'
    );
    const ledgerDebit = approvedLedgerList.reduce((s, l) => s + Number(l.debitEgp || 0), 0);
    const ledgerCredit = approvedLedgerList.reduce((s, l) => s + Number(l.creditEgp || 0), 0);
    const referenceLedgerDebit = ledgerEntries.reduce((s, l) => s + Number(l.debitEgp || 0), 0);

    const allRentRows = ledgerEntries.filter(
      (gl) => gl.id.startsWith('gl-rent-') || gl.accountName.includes('إيجار')
    );
    const approvedRentRows = allRentRows.filter(
      (gl) => gl.ownerApprovalStatus === 'approved_by_owner'
    );
    const approvedRentTotal = approvedRentRows.reduce((s, gl) => s + Number(gl.debitEgp || 0), 0);

    const approvedPayments = crmPayments.filter(
      (p) => p.ownerApprovalStatus === 'approved_by_owner'
    );
    const approvedPaymentsTotal = approvedPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const referencePaymentsTotal = crmPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

    return {
      approvedInvoicesCount: approvedInvList.length,
      pendingInvoicesCount: pendingInvList.length,
      confirmedTotal,
      pendingTotal,
      approvedLedgerCount: approvedLedgerList.length,
      ledgerDebit,
      ledgerCredit,
      referenceLedgerDebit,
      rentTotalCount: allRentRows.length,
      approvedRentCount: approvedRentRows.length,
      approvedRentTotal,
      approvedPaymentsCount: approvedPayments.length,
      totalPaymentsCount: crmPayments.length,
      approvedPaymentsTotal,
      referencePaymentsTotal,
    };
  }, [invoices, ledgerEntries, crmPayments]);

  const filteredOverviewProjects = useMemo(() => {
    const base =
      safeProjects.length > 0
        ? safeProjects.map((p, idx) => ({
            id: typeof p === 'string' ? `proj-${idx}` : p.id || `proj-${idx}`,
            code: typeof p === 'string' ? '' : p.code || '',
            name: typeof p === 'string' ? p : p.name || p.code || `مشروع #${idx + 1}`,
            description: typeof p === 'string' ? '' : p.description || '',
            status: 'نشط',
            isCompanyProject: typeof p !== 'string',
          }))
        : apps.map((a) => ({
            id: a.id,
            code: a.project_id || 'APP',
            name: a.name,
            description: a.description || '',
            status: a.status || 'نشط',
            isCompanyProject: false,
          }));
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [safeProjects, apps, search]);

  const filteredOverviewTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        String(t.title || '').toLowerCase().includes(q) ||
        String(t.category || '').toLowerCase().includes(q) ||
        String(t.assigned_to || '').toLowerCase().includes(q)
    );
  }, [tasks, search]);

  const filteredOverviewInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inquiries;
    return inquiries.filter(
      (i) =>
        String(i.question || i.title || '').toLowerCase().includes(q) ||
        String(i.answer || '').toLowerCase().includes(q) ||
        String(i.category || '').toLowerCase().includes(q)
    );
  }, [inquiries, search]);

  const filteredFourBModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return fourbModules;
    return fourbModules.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.owner.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
    );
  }, [fourbModules, search]);

  const filteredAppTeam = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return appTeam;
    return appTeam.filter(
      (m) =>
        String(m.title || '').toLowerCase().includes(q) ||
        String(m.person || '').toLowerCase().includes(q) ||
        String(m.level || '').toLowerCase().includes(q) ||
        String(m.party || '').toLowerCase().includes(q) ||
        String(m.duties || '').toLowerCase().includes(q)
    );
  }, [appTeam, search]);

  const fourBStats = useMemo(() => {
    const avgModulesPct =
      fourbModules.length > 0
        ? Math.round(
            fourbModules.reduce((acc, m) => acc + Number(m.progressPct || 0), 0) / fourbModules.length
          )
        : 0;
    const readyModulesCount = fourbModules.filter(
      (m) => m.status === 'مكتمل' || m.status === 'متقدم' || Number(m.progressPct || 0) >= 80
    ).length;
    const doneTasksCount = tasks.filter((t) => normalizeUnifiedTaskStatus(t.status) === 'مكتمل').length;
    const openTasksCount = tasks.length - doneTasksCount;
    const filledTeamCount = appTeam.filter(
      (m) => Boolean(m.person && m.person.trim()) && m.job_status !== 'مطلوب التعيين'
    ).length;
    const openInquiriesCount = inquiries.filter((i) => !i.answered && !i.answer).length;
    const doneDeliverablesCount = deliverables.filter((d) => d.status === 'تم الاستلام').length;
    const handoverPct =
      deliverables.length > 0 ? Math.round((doneDeliverablesCount / deliverables.length) * 100) : 0;
    return {
      avgModulesPct,
      readyModulesCount,
      doneTasksCount,
      openTasksCount,
      filledTeamCount,
      openInquiriesCount,
      doneDeliverablesCount,
      handoverPct,
    };
  }, [fourbModules, tasks, appTeam, inquiries, deliverables]);

  return (
    <div className="space-y-5">
      {actionBanner && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {/* UNIFIED 4B MANAGEMENT HUB (Modules + Tasks + Team + Inquiries, linked to Handover Console) */}
      {sectionMode === '4b' && (
        <div className="space-y-4">
          {/* Executive KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="card-2027 p-4 space-y-1">
              <p className="text-xs font-semibold text-[var(--app-muted)]">متوسط جاهزية مكونات 4B</p>
              <p className="text-2xl font-bold text-[var(--app-heading)] tabular-nums">
                {fourBStats.avgModulesPct}%
              </p>
              <p className="text-[11px] text-[var(--app-muted)] tabular-nums">
                {fourBStats.readyModulesCount} من {fourbModules.length} وحدات متقدمة/مكتملة
              </p>
            </div>

            <div className="card-2027 p-4 space-y-1">
              <p className="text-xs font-semibold text-[var(--app-muted)]">المتطلبات ومهام التطبيق</p>
              <p className="text-2xl font-bold text-[var(--app-heading)] tabular-nums">
                {fourBStats.openTasksCount} <span className="text-xs font-normal text-[var(--app-muted)]">نشطة</span>
              </p>
              <p className="text-[11px] text-[var(--app-muted)] tabular-nums">
                إجمالي {tasks.length} · مكتمل {fourBStats.doneTasksCount}
              </p>
            </div>

            <div className="card-2027 p-4 space-y-1">
              <p className="text-xs font-semibold text-[var(--app-muted)]">فريق التطبيق والاستفسارات</p>
              <p className="text-2xl font-bold text-[var(--app-heading)] tabular-nums">
                {appTeam.length} <span className="text-xs font-normal text-[var(--app-muted)]">عضو</span>
              </p>
              <p className="text-[11px] text-[var(--app-muted)] tabular-nums">
                معين {fourBStats.filledTeamCount} · استفسارات معلقة {fourBStats.openInquiriesCount}
              </p>
            </div>

            <div className="card-2027 p-4 flex flex-col justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[var(--app-muted)]">مسار استلام التطبيق (التسليم)</p>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <p className="text-2xl font-bold text-[var(--app-heading)] tabular-nums">
                    {fourBStats.handoverPct}%
                  </p>
                  <span className="text-[11px] font-semibold text-[var(--app-muted)] tabular-nums">
                    {fourBStats.doneDeliverablesCount}/{deliverables.length} بند
                  </span>
                </div>
                <p className="text-[11px] text-[var(--app-muted)] mt-0.5">
                  {handoverMeta?.isClosed
                    ? 'ملف الاستلام مُغلق كمرجع نهائي'
                    : 'مرحلة الاستلام الفنية جارية'}
                </p>
              </div>
              {onNavigateView && canUserAccessView(currentUser || null, 'app-workspace') && (
                <button
                  type="button"
                  onClick={() => onNavigateView('app-workspace')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] hover:bg-[var(--app-surface)] text-[11px] font-bold text-[var(--app-accent)] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {handoverMeta?.isClosed ? (
                    <Archive className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{handoverMeta?.isClosed ? 'عرض أرشيف الاستلام' : 'فتح مسار الاستلام'}</span>
                </button>
              )}
            </div>
          </div>

          {handoverMeta?.isClosed && (
            <div className="card-2027 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs bg-emerald-500/5 border-emerald-500/30">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                <p className="font-semibold text-[var(--app-heading)]">
                  تم اعتماد وإغلاق ملف استلام المراحل الخمس كمرجع نهائي ({handoverMeta.closedAt?.slice(0, 10) || 'مؤرشف'}) — تستمر إدارة المكونات والمتطلبات والفريق من هذه الشاشة.
                </p>
              </div>
              {onNavigateView && canUserAccessView(currentUser || null, 'app-workspace') && (
                <button
                  type="button"
                  onClick={() => onNavigateView('app-workspace')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-500/35 bg-[var(--app-surface)] text-emerald-700 dark:text-emerald-300 font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>فتح السجل المرجعي</span>
                </button>
              )}
            </div>
          )}

          {/* Search & Global Share/Handoff Bar */}
          <div className="card-2027 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث في مكونات 4B، المتطلبات، فريق العمل، أو الاستفسارات..."
                className="w-full bg-transparent text-xs text-[var(--app-text)] outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyFull4BSummary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] hover:bg-[var(--app-surface)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[var(--app-accent)] shrink-0" />
                <span>نسخ الملخص الكامل للمشاركة</span>
              </button>
              {canAny4BEdit && (
                <button
                  type="button"
                  onClick={() =>
                    openHandoffModal(
                      'توجيه معلومة / مهمة من إدارة 4B',
                      `ملخص تنفيذي: جاهزية 4B ${fourBStats.avgModulesPct}% · ${tasks.length} مهام · ${appTeam.length} أعضاء فريق · تسليم ${fourBStats.handoverPct}%.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>تسليم معلومة لموظف</span>
                </button>
              )}
            </div>
          </div>

          {available4BTabs.length === 0 ? (
            <div className="card-2027 p-8 text-center space-y-2">
              <Lock className="w-8 h-8 text-[var(--app-muted)] mx-auto" />
              <p className="text-sm font-bold text-[var(--app-heading)]">
                لا توجد أقسام مفعلة لحسابك داخل إدارة 4B
              </p>
              <p className="text-xs text-[var(--app-muted)]">
                يمكن للمشرف العام تفعيل أقسام المكونات أو المتطلبات أو الفريق أو الاستفسارات من شاشة الصلاحيات.
              </p>
            </div>
          ) : (
            <>
              {/* Permission-Filtered Section Tabs & Context Action */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="ui-tab-bar w-fit overflow-x-auto max-w-full">
                  {available4BTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSubTab(tab.id)}
                      className={`ui-tab-btn whitespace-nowrap shrink-0 ${
                        subTab === tab.id ? 'ui-tab-btn-active' : ''
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {subTab === 'modules' && canEditModules && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setModuleModal({
                            mode: 'add',
                            name: '',
                            category: 'تطبيق الراكب',
                            owner: '',
                            status: 'قيد التطوير',
                            progressPct: '50',
                            description: '',
                            notes: '',
                            busy: false,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>إضافة مكون 4B</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setProjectModal({ mode: 'add', code: '', name: '', description: '', busy: false })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>إضافة مشروع / نطاق</span>
                      </button>
                    </>
                  )}
                  {subTab === 'tasks' && canEditTasks && (
                    <button
                      type="button"
                      onClick={() =>
                        setTaskModal({
                          mode: 'add',
                          title: '',
                          category: 'تطبيق 4B الموحد',
                          priority: 'عالية',
                          assigned_to: '',
                          due_date: '',
                          status: 'لم يبدأ',
                          description: '',
                          busy: false,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>إضافة متطلب / مهمة</span>
                    </button>
                  )}
                  {subTab === 'team' && canEditTeam && (
                    <button
                      type="button"
                      onClick={() =>
                        setTeamModal({
                          mode: 'add',
                          app_id: apps[0]?.id || 'app-4b-unified',
                          title: '',
                          person: '',
                          level: TEAM_LEVELS[0],
                          party: 'شركتنا',
                          job_status: 'نشط / معين',
                          reports_to: '',
                          contact: '',
                          duties: '',
                          busy: false,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>إضافة عضو / دور</span>
                    </button>
                  )}
                  {subTab === 'inquiries' && canEditInquiries && (
                    <button
                      type="button"
                      onClick={() =>
                        setInquiryModal({
                          question: '',
                          context: '',
                          category: 'تشغيل ومشاريع 4B',
                          urgency: 'medium',
                          answer: '',
                          busy: false,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>إضافة نقطة استفسار</span>
                    </button>
                  )}
                </div>
              </div>

              {/* TAB 1: MODULES, APP PROFILE & SCOPES */}
              {subTab === 'modules' && canViewModules && (
                <div className="space-y-4">
                  {/* Primary App Record Summary */}
                  {apps[0] && (
                    <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--app-muted)]">
                          <span className="font-bold text-[var(--app-accent)]">ملف المنصة الأساسي</span>
                          <span>·</span>
                          <span>{apps[0].platforms || 'Android · iOS · Backend'}</span>
                          <span>·</span>
                          <span>الحالة: {apps[0].status || 'جاري'}</span>
                          {apps[0].launch_date && (
                            <>
                              <span>·</span>
                              <span dir="ltr" className="tabular-nums">
                                الإطلاق المستهدف: {apps[0].launch_date}
                              </span>
                            </>
                          )}
                        </div>
                        <h2 className="text-base font-bold text-[var(--app-heading)]">{apps[0].name}</h2>
                        {apps[0].description && (
                          <p className="text-xs text-[var(--app-muted)] leading-relaxed">{apps[0].description}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <div className="flex items-center gap-4 text-xs tabular-nums">
                          <div>
                            <span className="text-[var(--app-muted)] block text-[11px]">التصميم</span>
                            <span className="font-bold text-[var(--app-heading)]">{apps[0].design_pct ?? 85}%</span>
                          </div>
                          <div>
                            <span className="text-[var(--app-muted)] block text-[11px]">البناء والربط</span>
                            <span className="font-bold text-[var(--app-heading)]">{apps[0].build_pct ?? 78}%</span>
                          </div>
                        </div>
                        {canEditModules && (
                          <button
                            type="button"
                            onClick={() =>
                              setAppMetaModal({
                                id: String(apps[0].id),
                                name: apps[0].name || 'تطبيق 4B الموحد',
                                platforms: apps[0].platforms || '',
                                status: apps[0].status || 'جاري',
                                start_date: apps[0].start_date || '',
                                launch_date: apps[0].launch_date || '',
                                design_pct: String(apps[0].design_pct ?? 85),
                                build_pct: String(apps[0].build_pct ?? 78),
                                description: apps[0].description || '',
                                busy: false,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] hover:bg-[var(--app-surface)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل الملف</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 4B Core Modules Grid */}
                  <div className="card-2027 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                        <h3 className="text-sm font-bold text-[var(--app-heading)]">
                          مكونات منظومة 4B وجاهزية التشغيل ({filteredFourBModules.length})
                        </h3>
                      </div>
                      <span className="text-[11px] text-[var(--app-muted)]">
                        متابعة حية لمكونات المنصة المستمرة بعيداً عن بنود استلام المورد
                      </span>
                    </div>

                    {filteredFourBModules.length === 0 ? (
                      <p className="text-xs text-[var(--app-muted)] py-6 text-center">
                        لا توجد مكونات مطابقة لنتائج البحث.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                        {filteredFourBModules.map((mod) => {
                          const pct = Math.max(0, Math.min(100, Number(mod.progressPct || 0)));
                          const modBrief = [
                            `مكون 4B: ${mod.name}`,
                            `الفئة: ${mod.category} | الحالة: ${mod.status} (${pct}%)`,
                            `المسؤول: ${mod.owner}`,
                            mod.description ? `النطاق: ${mod.description}` : null,
                            mod.notes ? `ملاحظات: ${mod.notes}` : null,
                          ]
                            .filter(Boolean)
                            .join('\n');
                          return (
                            <div
                              key={mod.id}
                              className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 flex flex-col justify-between gap-3"
                            >
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-semibold text-[var(--app-muted)]">
                                      {mod.category} · {mod.owner}
                                    </p>
                                    <h4 className="text-sm font-bold text-[var(--app-heading)] mt-0.5">
                                      {mod.name}
                                    </h4>
                                  </div>
                                  <span className="text-xs font-bold text-[var(--app-accent)] tabular-nums shrink-0">
                                    {pct}%
                                  </span>
                                </div>

                                <div className="w-full h-1.5 rounded-full bg-[var(--app-border)] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      pct >= 90
                                        ? 'bg-emerald-500'
                                        : pct >= 70
                                          ? 'bg-[var(--app-accent)]'
                                          : 'bg-amber-500'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>

                                <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                                  {mod.description || 'مكون أساسي ضمن منظومة 4B.'}
                                </p>
                                <p className="text-[11px] font-semibold text-[var(--app-heading)]">
                                  الحالة: {mod.status}
                                </p>
                              </div>

                              <div className="pt-2.5 border-t border-[var(--app-border)] flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setInspector({
                                      title: mod.name,
                                      subtitle: `${mod.category} · ${mod.owner}`,
                                      statusLabel: `${mod.status} (${pct}%)`,
                                      statusTone: pct >= 90 ? 'ok' : pct >= 70 ? 'warn' : 'neutral',
                                      copyText: modBrief,
                                      handoffTitle: `[مكون 4B] ${mod.name}`,
                                      handoffNote: modBrief,
                                      handoffCategory: mod.category,
                                      fields: [
                                        { label: 'الفئة', value: mod.category },
                                        { label: 'المسؤول', value: mod.owner },
                                        { label: 'الحالة', value: mod.status },
                                        { label: 'نسبة الجاهزية', value: `${pct}%`, dir: 'ltr' },
                                        { label: 'الوصف', value: mod.description || '—', fullWidth: true },
                                        { label: 'ملاحظات', value: mod.notes || 'لا توجد ملاحظات', fullWidth: true },
                                      ],
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  معاينة
                                </button>
                                <button
                                  type="button"
                                  onClick={() => copyShareBrief(modBrief, `بيانات "${mod.name}"`)}
                                  className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] cursor-pointer"
                                  title="نسخ للمشاركة"
                                >
                                  <Copy className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                                </button>
                                {canEditModules && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openHandoffModal(`متابعة: ${mod.name}`, modBrief, mod.category)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--app-accent)]/12 text-[var(--app-accent)] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Send className="w-3 h-3" />
                                      <span>إسناد</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setModuleModal({
                                          mode: 'edit',
                                          id: mod.id,
                                          name: mod.name,
                                          category: mod.category,
                                          owner: mod.owner,
                                          status: mod.status,
                                          progressPct: String(pct),
                                          description: mod.description,
                                          notes: mod.notes || '',
                                          busy: false,
                                        })
                                      }
                                      className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] cursor-pointer"
                                      title="تعديل"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    {confirmDelete4BId === `mod-${mod.id}` ? (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteFourBModuleItem(mod.id)}
                                        className="px-2 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold mr-auto whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        تأكيد الحذف
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDelete4BId(`mod-${mod.id}`)}
                                        className="p-1.5 rounded-lg border border-red-500/30 text-red-600 hover:bg-red-500/10 mr-auto cursor-pointer"
                                        title="حذف"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Company Operational Scopes / Projects */}
                  <div className="card-2027 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                        <h3 className="text-sm font-bold text-[var(--app-heading)]">
                          المشاريع والنطاقات التشغيلية ({filteredOverviewProjects.length})
                        </h3>
                      </div>
                    </div>

                    {filteredOverviewProjects.length === 0 ? (
                      <p className="text-xs text-[var(--app-muted)] py-6 text-center">
                        لا توجد نطاقات تشغيلية مطابقة. اضغط &quot;إضافة مشروع / نطاق&quot; للإضافة.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                        {filteredOverviewProjects.map((proj) => {
                          const projBrief = [
                            `مشروع / نطاق: ${proj.name}${proj.code ? ` (${proj.code})` : ''}`,
                            `الحالة: ${proj.status}`,
                            `الوصف: ${proj.description || 'مسار عمل معتمد ضمن منظومة الشركة.'}`,
                          ].join('\n');
                          return (
                            <div
                              key={proj.id}
                              className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 flex flex-col justify-between gap-3"
                            >
                              <div className="space-y-1.5">
                                <p className="text-[11px] text-[var(--app-muted)] font-mono">
                                  {proj.code || 'PRJ'} · {proj.status}
                                </p>
                                <h4 className="text-sm font-bold text-[var(--app-heading)]">{proj.name}</h4>
                                <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                                  {proj.description || 'نطاق تشغيلي مسجل ضمن بيانات الشركة.'}
                                </p>
                              </div>
                              <div className="pt-2.5 border-t border-[var(--app-border)] flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => copyShareBrief(projBrief, `بيانات "${proj.name}"`)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px] font-semibold cursor-pointer"
                                >
                                  <Copy className="w-3 h-3 text-[var(--app-accent)]" />
                                  <span>نسخ</span>
                                </button>
                                {canEditModules && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openHandoffModal(
                                        `[${proj.code || 'نطاق'}] متابعة ${proj.name}`,
                                        projBrief,
                                        proj.name
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--app-accent)]/12 text-[var(--app-accent)] text-[11px] font-bold cursor-pointer"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>إسناد</span>
                                  </button>
                                )}
                                {canEditModules && proj.isCompanyProject && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setProjectModal({
                                          mode: 'edit',
                                          id: proj.id,
                                          code: proj.code,
                                          name: proj.name,
                                          description: proj.description,
                                          busy: false,
                                        })
                                      }
                                      className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] cursor-pointer"
                                      title="تعديل"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteProjectItem(proj.id)}
                                      className="p-1.5 rounded-lg border border-red-500/30 text-red-600 hover:bg-red-500/10 mr-auto cursor-pointer"
                                      title="حذف"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: REQUIREMENTS & TASKS */}
              {subTab === 'tasks' && canViewTasks && (
                <div className="card-2027 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                      <h2 className="text-sm font-bold text-[var(--app-heading)]">
                        المتطلبات ومهام التطبيق المستمرة ({filteredOverviewTasks.length})
                      </h2>
                    </div>
                  </div>
                  {filteredOverviewTasks.length === 0 ? (
                    <p className="text-xs text-[var(--app-muted)] py-6 text-center">
                      لا توجد متطلبات أو مهام مطابقة حالياً.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredOverviewTasks.map((task) => {
                        const normSt = normalizeUnifiedTaskStatus(task.status);
                        const taskBrief = [
                          `متطلب / مهمة 4B: ${task.title}`,
                          `التصنيف: ${task.category || 'عام'} | الحالة: ${normSt}`,
                          `المسؤول: ${task.assigned_to || 'غير محدد'}`,
                          task.due_date ? `الموعد: ${task.due_date}` : null,
                          task.description ? `التفاصيل: ${task.description}` : null,
                        ]
                          .filter(Boolean)
                          .join('\n');
                        return (
                          <div
                            key={task.id}
                            className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="font-bold text-[var(--app-heading)]">{task.title}</p>
                              <p className="text-[var(--app-muted)]">
                                {task.category || 'عام'} · {task.assigned_to || 'غير محدد'}
                                {task.due_date ? ` · استحقاق: ${task.due_date}` : ''}
                              </p>
                              {task.description && (
                                <p className="text-[11px] text-[var(--app-muted)]">{task.description}</p>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                disabled={!canEditTasks}
                                value={normSt}
                                onChange={(e) => handleTaskStatusChange(task.id, e.target.value)}
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
                              >
                                {UNIFIED_TASK_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => copyShareBrief(taskBrief, 'بيانات المهمة')}
                                className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] cursor-pointer"
                                title="نسخ للمشاركة"
                              >
                                <Copy className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                              </button>
                              {canEditTasks && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openHandoffModal(task.title, taskBrief, task.category || 'مهام 4B')
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--app-accent)]/12 text-[var(--app-accent)] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>توجيه لموظف</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTaskModal({
                                        mode: 'edit',
                                        id: String(task.id),
                                        title: task.title || '',
                                        category: task.category || 'تطبيق 4B الموحد',
                                        priority: task.priority || 'عالية',
                                        assigned_to: task.assigned_to || '',
                                        due_date: task.due_date || '',
                                        status: normSt,
                                        description: task.description || '',
                                        busy: false,
                                      })
                                    }
                                    className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] cursor-pointer"
                                    title="تعديل"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProjectTaskItem(String(task.id))}
                                    className="p-1.5 rounded-lg border border-red-500/30 text-red-600 hover:bg-red-500/10 cursor-pointer"
                                    title="حذف"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: APP TEAM & ROLES */}
              {subTab === 'team' && canViewTeam && (
                <div className="card-2027 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                      <h2 className="text-sm font-bold text-[var(--app-heading)]">
                        فريق التطبيق والمسؤوليات ({filteredAppTeam.length})
                      </h2>
                    </div>
                    <span className="text-[11px] text-[var(--app-muted)]">
                      الأدوار القيادية والتقنية والتشغيلية المرتبطة بإدارة منظومة 4B
                    </span>
                  </div>

                  {filteredAppTeam.length === 0 ? (
                    <p className="text-xs text-[var(--app-muted)] py-6 text-center">
                      لا يوجد أعضاء أو أدوار مسجلة حالياً. اضغط &quot;إضافة عضو / دور&quot; للبدء.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                      {filteredAppTeam.map((member) => {
                        const memberBrief = [
                          `الدور الوظيفي: ${member.title}`,
                          `المسؤول المعين: ${member.person || 'غير معين بعد'}`,
                          `الإدارة / المستوى: ${member.level || '—'} · الجهة: ${member.party || 'شركتنا'}`,
                          `الحالة: ${member.job_status || 'نشط / معين'}`,
                          member.reports_to ? `يتبع إلى: ${member.reports_to}` : null,
                          member.contact ? `بيانات التواصل: ${member.contact}` : null,
                          member.duties ? `المهام والمسؤوليات: ${member.duties}` : null,
                        ]
                          .filter(Boolean)
                          .join('\n');
                        return (
                          <div
                            key={member.id}
                            className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 flex flex-col justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1.5">
                              <p className="text-[11px] text-[var(--app-muted)]">
                                {member.level || 'إدارة عامة'} · {member.party || 'شركتنا'} · {member.job_status || 'نشط'}
                              </p>
                              <h3 className="text-sm font-bold text-[var(--app-heading)]">{member.title}</h3>
                              <p className="font-semibold text-[var(--app-accent)]">
                                {member.person || 'بانتظار تعيين مسؤول'}
                              </p>
                              {member.reports_to && (
                                <p className="text-[11px] text-[var(--app-muted)]">يتبع: {member.reports_to}</p>
                              )}
                              {member.duties && (
                                <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">
                                  {member.duties}
                                </p>
                              )}
                            </div>

                            <div className="pt-2.5 border-t border-[var(--app-border)] flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setInspector({
                                    title: member.title,
                                    subtitle: `${member.person || 'غير معين'} · ${member.level || ''}`,
                                    statusLabel: member.job_status || 'نشط / معين',
                                    statusTone: member.job_status === 'مطلوب التعيين' ? 'warn' : 'ok',
                                    copyText: memberBrief,
                                    handoffTitle: `متابعة دور: ${member.title}`,
                                    handoffNote: memberBrief,
                                    handoffCategory: 'فريق تطبيق 4B',
                                    fields: [
                                      { label: 'الاسم المعين', value: member.person || 'غير معين بعد' },
                                      { label: 'الإدارة / المستوى', value: member.level || '—' },
                                      { label: 'الجهة', value: member.party || 'شركتنا' },
                                      { label: 'حالة الدور', value: member.job_status || 'نشط / معين' },
                                      { label: 'يتبع إلى', value: member.reports_to || '—' },
                                      { label: 'بيانات التواصل', value: member.contact || '—', dir: 'ltr' },
                                      { label: 'المسؤوليات والمهام', value: member.duties || '—', fullWidth: true },
                                    ],
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
                              >
                                معاينة
                              </button>
                              <button
                                type="button"
                                onClick={() => copyShareBrief(memberBrief, `بيانات "${member.title}"`)}
                                className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] cursor-pointer"
                                title="نسخ للمشاركة"
                              >
                                <Copy className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                              </button>
                              {canEditTeam && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openHandoffModal(
                                        `تنسيق مع ${member.title}`,
                                        memberBrief,
                                        'فريق تطبيق 4B'
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--app-accent)]/12 text-[var(--app-accent)] text-[11px] font-bold cursor-pointer"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>تكليف</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTeamModal({
                                        mode: 'edit',
                                        id: member.id,
                                        app_id: member.app_id || apps[0]?.id || 'app-4b-unified',
                                        title: member.title || '',
                                        person: member.person || '',
                                        level: member.level || TEAM_LEVELS[0],
                                        party: member.party || 'شركتنا',
                                        job_status: member.job_status || 'نشط / معين',
                                        reports_to: member.reports_to || '',
                                        contact: member.contact || '',
                                        duties: member.duties || '',
                                        busy: false,
                                      })
                                    }
                                    className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] cursor-pointer"
                                    title="تعديل"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  {confirmDelete4BId === `team-${member.id}` ? (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteTeamMemberItem(member.id)}
                                      className="px-2 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold mr-auto cursor-pointer"
                                    >
                                      تأكيد الحذف
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDelete4BId(`team-${member.id}`)}
                                      className="p-1.5 rounded-lg border border-red-500/30 text-red-600 hover:bg-red-500/10 mr-auto cursor-pointer"
                                      title="حذف"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: INQUIRIES & DECISIONS */}
              {subTab === 'inquiries' && canViewInquiries && (
                <div className="card-2027 p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                    <h2 className="text-sm font-bold text-[var(--app-heading)]">
                      القرارات والاستفسارات المفتوحة ({filteredOverviewInquiries.length})
                    </h2>
                  </div>
                  {filteredOverviewInquiries.length === 0 ? (
                    <p className="text-xs text-[var(--app-muted)] py-6 text-center">
                      لا توجد استفسارات معلقة حالياً.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {filteredOverviewInquiries.map((inq) => {
                        const draftAns = inquiryAnswerDrafts[inq.id] ?? inq.answer ?? '';
                        const qaBrief = [
                          `استفسار / قرار (${inq.category || 'عام'}): ${inq.question || inq.title}`,
                          inq.context ? `السياق: ${inq.context}` : null,
                          `القرار / الإجابة: ${draftAns || 'بانتظار الحسم'}`,
                        ]
                          .filter(Boolean)
                          .join('\n');
                        return (
                          <div
                            key={inq.id}
                            className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-2.5 text-xs"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="space-y-1 flex-1">
                                <span className="text-[11px] font-bold text-[var(--app-accent)]">
                                  {inq.category || 'نقطة متابعة'}
                                </span>
                                <p className="font-bold text-sm text-[var(--app-heading)]">
                                  {inq.question || inq.title}
                                </p>
                                {inq.context && (
                                  <p className="text-[11px] text-[var(--app-muted)]">{inq.context}</p>
                                )}
                                {!canEditInquiries && draftAns && (
                                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 pt-1">
                                    القرار المعتمد: {draftAns}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => copyShareBrief(qaBrief, 'الاستفسار والإجابة')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px] font-semibold cursor-pointer"
                                >
                                  <Copy className="w-3 h-3 text-[var(--app-accent)]" />
                                  <span>نسخ</span>
                                </button>
                                {canEditInquiries && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openHandoffModal(
                                          `[استفسار] ${inq.question || inq.title}`,
                                          qaBrief,
                                          inq.category || 'استفسارات 4B'
                                        )
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--app-accent)]/12 text-[var(--app-accent)] text-[11px] font-bold cursor-pointer"
                                    >
                                      <Send className="w-3 h-3" />
                                      <span>تحويل لمهمة</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteInquiryItem(String(inq.id))}
                                      className="p-1.5 rounded-lg border border-red-500/30 text-red-600 hover:bg-red-500/10 cursor-pointer"
                                      title="حذف"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                            {canEditInquiries && (
                              <div className="flex flex-wrap gap-2">
                                <input
                                  type="text"
                                  value={draftAns}
                                  onChange={(e) =>
                                    setInquiryAnswerDrafts((prev) => ({
                                      ...prev,
                                      [inq.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="أدخل الإجابة أو القرار المعتمد..."
                                  className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAnswerInquiry(inq.id, draftAns)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                  <span>حفظ الإجابة</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* INFRASTRUCTURE */}
      {sectionMode === 'infra' && (
        <EcoInfraManager
          subTab={subTab}
          onSubTabChange={setSubTab}
          search={search}
          canEdit={canEdit}
          canDelete={isSuperAdmin}
          canViewCosts={canViewCosts}
          currency={currency}
          telecomLines={telecomLines}
          setTelecomLines={setTelecomLines}
          domains={domains}
          setDomains={setDomains}
          sites={sites}
          setSites={setSites}
          slaAgreements={slaAgreements}
          setSlaAgreements={setSlaAgreements}
          backupJobs={backupJobs}
          setBackupJobs={setBackupJobs}
        />
      )}

      {/* FINANCE & GENERAL LEDGER */}
      {(sectionMode === 'finance' || sectionMode === 'ledger') && (
        !canViewCosts ? (
          <div className="card-2027 p-8 text-center space-y-3">
            <Lock className="w-10 h-10 text-red-500 mx-auto" />
            <h3 className="text-sm font-bold">غير مصرح بالاطلاع على البيانات المالية</h3>
            <p className="text-xs text-[var(--app-muted)]">
              الوصول إلى الفواتير والدفتر العام مقيد حسب صلاحيات الحساب.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card-2027 p-4">
                <p className="text-xs text-[var(--app-muted)]">الفواتير المعتمدة من المالك</p>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                  {financeSummary.confirmedTotal.toLocaleString('en-US')} {currency}
                </p>
                <p className="text-[11px] text-[var(--app-muted)] mt-1 tabular-nums">
                  {financeSummary.approvedInvoicesCount} من {invoices.length} فاتورة معتمدة
                </p>
              </div>
              <div className="card-2027 p-4">
                <p className="text-xs text-[var(--app-muted)]">بانتظار اعتماد المالك (مرجعي غير محتسب)</p>
                <p className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                  {financeSummary.pendingTotal.toLocaleString('en-US')} {currency}
                </p>
                <p className="text-[11px] text-[var(--app-muted)] mt-1 tabular-nums">
                  {financeSummary.pendingInvoicesCount} فاتورة قيد المراجعة المالية
                </p>
              </div>
              <div className="card-2027 p-4">
                <p className="text-xs text-[var(--app-muted)]">مدين الدفتر المعتمد من المالك</p>
                <p className="text-xl font-bold font-mono tabular-nums mt-1">
                  {financeSummary.ledgerDebit.toLocaleString('en-US')} {currency}
                </p>
                <p className="text-[11px] text-[var(--app-muted)] mt-1 tabular-nums">
                  {financeSummary.approvedLedgerCount} من {ledgerEntries.length} قيد · مرجعي: {financeSummary.referenceLedgerDebit.toLocaleString('en-US')}
                </p>
              </div>
              <div className="card-2027 p-4">
                <p className="text-xs text-[var(--app-muted)]">المدفوعات المعتمدة من المالك</p>
                <p className="text-xl font-bold font-mono tabular-nums mt-1">
                  {financeSummary.approvedPaymentsTotal.toLocaleString('en-US')} {currency}
                </p>
                <p className="text-[11px] text-[var(--app-muted)] mt-1 tabular-nums">
                  {financeSummary.approvedPaymentsCount} من {financeSummary.totalPaymentsCount} دفعة · مرجعي: {financeSummary.referencePaymentsTotal.toLocaleString('en-US')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="ui-tab-bar">
                {[
                  { id: 'invoices', label: `الفواتير (${invoices.length})` },
                  { id: 'ledger', label: `الدفتر العام (${ledgerEntries.length})` },
                  { id: 'payments', label: `الدفعات والسداد (${paymentSchedule.length + crmPayments.length})` },
                  { id: 'suppliers', label: `الموردون (${suppliers.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSubTab(tab.id)}
                    className={`ui-tab-btn ${subTab === tab.id ? 'ui-tab-btn-active' : ''}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportFinanceXlsx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>تصدير XLSX</span>
                </button>
                <button
                  type="button"
                  disabled={syncingFinance}
                  onClick={handlePushFinanceNow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  {syncingFinance ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
                  <span>مزامنة مالية</span>
                </button>
              </div>
            </div>

            {financeSyncBanner && (
              <div
                className={`p-3 rounded-xl border text-xs font-semibold ${
                  financeSyncBanner.ok
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                }`}
              >
                {financeSyncBanner.text}
              </div>
            )}

            {Object.values(financeSyncErrors).some(Boolean) && (
              <div className="p-3 rounded-xl border border-red-500/35 bg-red-500/10 text-xs text-red-700 dark:text-red-300">
                يوجد تنبيه مزامنة مالية مع القاعدة الخارجية. راجع الإعدادات.
              </div>
            )}

            {/* TAB: INVOICES */}
            {subTab === 'invoices' && (
              <div className="space-y-4">
                <div className="card-2027 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={invoiceSearch}
                          onChange={(e) => setInvoiceSearch(e.target.value)}
                          placeholder="بحث برقم أو بيان أو مورد الفاتورة..."
                          className="pr-9 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                        />
                      </div>
                      <select
                        value={invoiceStatusFilter}
                        onChange={(e) => setInvoiceStatusFilter(e.target.value as any)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                      >
                        <option value="الكل">كل حالات التوريد/الوثيقة</option>
                        <option value="قيد المراجعة">قيد المراجعة</option>
                        <option value="مؤكد ومعتمد">مؤكد ومعتمد (توريد/ضرائب)</option>
                        <option value="قيد التسليم">قيد التسليم</option>
                        <option value="مستبعد / خطأ">مستبعد / خطأ</option>
                      </select>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          resetInvoiceForm();
                          setShowInvoiceForm((v) => !v);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>إضافة فاتورة</span>
                      </button>
                    )}
                  </div>

                  {showInvoiceForm && canEdit && (
                    <form
                      onSubmit={handleSaveInvoiceForm}
                      className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
                    >
                      <input
                        type="text"
                        required
                        value={invNo}
                        onChange={(e) => setInvNo(e.target.value)}
                        placeholder="رقم الفاتورة"
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                      <input
                        type="text"
                        required
                        value={invTitle}
                        onChange={(e) => setInvTitle(e.target.value)}
                        placeholder="بيان الفاتورة"
                        className="md:col-span-2 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                      <input
                        type="date"
                        value={invDate}
                        onChange={(e) => setInvDate(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                      <select
                        value={invSupplierId}
                        onChange={(e) => setInvSupplierId(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      >
                        <option value="">بدون مورد محدد</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        value={invSubtotal}
                        onChange={(e) => setInvSubtotal(e.target.value)}
                        placeholder="قبل الضريبة"
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={invVat}
                        onChange={(e) => setInvVat(e.target.value)}
                        placeholder="الضريبة"
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={invTotal}
                        onChange={(e) => setInvTotal(e.target.value)}
                        placeholder="الإجمالي"
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={invIsTax} onChange={(e) => setInvIsTax(e.target.checked)} />
                        <span>فاتورة ضريبية إلكترونية</span>
                      </label>
                      <input
                        type="text"
                        value={invEtaUuid}
                        onChange={(e) => setInvEtaUuid(e.target.value)}
                        placeholder="UUID الضريبي (اختياري)"
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                      <select
                        value={invStatus}
                        onChange={(e) => setInvStatus(e.target.value as InvoiceDeliveryStatus)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      >
                        <option value="قيد المراجعة">قيد المراجعة</option>
                        <option value="مؤكد ومعتمد">مؤكد ومعتمد (توريد/ضرائب)</option>
                        <option value="قيد التسليم">قيد التسليم</option>
                        <option value="مستبعد / خطأ">مستبعد / خطأ</option>
                      </select>
                      <input
                        type="text"
                        value={invNotes}
                        onChange={(e) => setInvNotes(e.target.value)}
                        placeholder="ملاحظات"
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                      <div className="md:col-span-4 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowInvoiceForm(false)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-semibold cursor-pointer"
                        >
                          {editingInvoiceId ? 'حفظ التعديلات' : 'حفظ الفاتورة'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Dedicated Section 1: 17 Hardware/Equipment Invoices */}
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/5 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[var(--app-heading)]">
                          فواتير ومشتريات الأجهزة — بانتظار اعتماد المالك ({hardwareInvoices.length})
                        </h3>
                        <p className="text-[11px] text-[var(--app-muted)] mt-0.5">
                          حالة التحقق الضريبي (ETA) والتوريد مستقلة تماماً عن الاعتماد المالي للمالك؛ لا تُحتسب أي فاتورة في الإجماليات المعتمدة إلا بعد النقر على «اعتماد».
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                        <span className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold">
                          ضريبية ETA: {hardwareInvoices.filter((i) => i.is_tax_invoice).length}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
                          معتمدة من المالك: {hardwareInvoices.filter((i) => i.ownerApprovalStatus === 'approved_by_owner').length}
                        </span>
                      </div>
                    </div>

                    {hardwareInvoices.length === 0 ? (
                      <p className="text-xs text-[var(--app-muted)] py-4 text-center">
                        لا توجد فواتير أجهزة مطابقة لخيار البحث الحالي.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full ui-table-compact border-collapse text-xs">
                          <thead>
                            <tr className="bg-[var(--app-surface)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                              <th className="text-right">المرجع والمورد</th>
                              <th className="text-right">البيان والتجهيزات</th>
                              <th className="text-right">التاريخ</th>
                              <th className="text-right">الإجمالي</th>
                              <th className="text-right">التحقق الضريبي (ETA)</th>
                              <th className="text-right">التوريد / الوثيقة</th>
                              <th className="text-right">اعتماد المالك المالي</th>
                              {(canOwnerApprove || canEdit) && <th className="text-right">الإجراء</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)] bg-[var(--app-surface)]">
                            {hardwareInvoices.map((inv) => {
                              const busyKey = `invoices:${inv.id}`;
                              const isBusy = approvalBusyKey === busyKey;
                              const isApproved = inv.ownerApprovalStatus === 'approved_by_owner';
                              const supName = inv.supplier_id ? supplierNameMap.get(inv.supplier_id) : null;
                              return (
                                <tr key={inv.id}>
                                  <td>
                                    <p className="font-mono font-bold">{inv.invoice_no}</p>
                                    {supName && (
                                      <p className="text-[11px] text-[var(--app-muted)] mt-0.5">{supName}</p>
                                    )}
                                  </td>
                                  <td>
                                    <p className="font-semibold">{inv.title}</p>
                                    {inv.notes && (
                                      <p className="text-[11px] text-[var(--app-muted)] mt-0.5 max-w-xs truncate" title={inv.notes}>
                                        {inv.notes}
                                      </p>
                                    )}
                                  </td>
                                  <td className="font-mono tabular-nums" dir="ltr">{inv.issue_date || '—'}</td>
                                  <td className="font-mono font-bold tabular-nums whitespace-nowrap">
                                    {Number(inv.total || 0).toLocaleString('en-US')} {currency}
                                  </td>
                                  <td>
                                    {inv.is_tax_invoice ? (
                                      <div className="space-y-0.5">
                                        <span className="inline-block px-2 py-0.5 rounded border border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                                          ضريبية ETA
                                        </span>
                                        {inv.eta_uuid && (
                                          <p className="font-mono text-[10px] text-[var(--app-muted)]" dir="ltr">
                                            {inv.eta_uuid.slice(0, 12)}...
                                          </p>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="inline-block px-2 py-0.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-muted)] text-[10px]">
                                        غير ضريبية / قيد الفحص
                                      </span>
                                    )}
                                  </td>
                                  <td>
                                    {canEdit ? (
                                      <select
                                        value={inv.delivery_status}
                                        onChange={(e) =>
                                          handleQuickInvoiceStatus(inv, e.target.value as InvoiceDeliveryStatus)
                                        }
                                        className="px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px]"
                                      >
                                        <option value="قيد المراجعة">قيد المراجعة</option>
                                        <option value="مؤكد ومعتمد">مؤكد ومعتمد</option>
                                        <option value="قيد التسليم">قيد التسليم</option>
                                        <option value="مستبعد / خطأ">مستبعد / خطأ</option>
                                      </select>
                                    ) : (
                                      <span className="text-[11px]">{inv.delivery_status}</span>
                                    )}
                                  </td>
                                  <td>
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${resolveOwnerApprovalBadgeClass(
                                        inv.ownerApprovalStatus
                                      )}`}
                                    >
                                      {resolveOwnerApprovalLabel(inv.ownerApprovalStatus)}
                                    </span>
                                    {inv.ownerApprovedBy && (
                                      <p className="text-[10px] text-[var(--app-muted)] mt-0.5">
                                        {inv.ownerApprovedBy}
                                        {inv.ownerApprovedAt ? ` · ${inv.ownerApprovedAt.slice(0, 10)}` : ''}
                                      </p>
                                    )}
                                  </td>
                                  {(canOwnerApprove || canEdit) && (
                                    <td>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {canOwnerApprove && !isApproved && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleOwnerApproveFinancial('invoices', inv.id, 'approve')}
                                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                          >
                                            {isBusy ? '...' : 'اعتماد'}
                                          </button>
                                        )}
                                        {canOwnerApprove && inv.ownerApprovalStatus !== 'rejected_by_owner' && !isApproved && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleOwnerApproveFinancial('invoices', inv.id, 'reject')}
                                            className="px-2 py-1 rounded-lg border border-red-500/40 text-red-600 dark:text-red-400 text-[11px] font-semibold cursor-pointer"
                                          >
                                            رفض
                                          </button>
                                        )}
                                        {canOwnerApprove && (isApproved || inv.ownerApprovalStatus === 'rejected_by_owner') && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleOwnerApproveFinancial('invoices', inv.id, 'reset')}
                                            className="px-2 py-1 rounded-lg border border-[var(--app-border)] text-[11px] cursor-pointer"
                                          >
                                            إعادة للمراجعة
                                          </button>
                                        )}
                                        {canEdit && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => startEditInvoice(inv)}
                                              className="p-1 text-blue-600 cursor-pointer"
                                              aria-label="تعديل"
                                            >
                                              <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            {confirmDeleteKey === `inv-${inv.id}` ? (
                                              <button
                                                type="button"
                                                onClick={() => handleDeleteInvoiceConfirmed(inv.id)}
                                                className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] cursor-pointer"
                                              >
                                                تأكيد الحذف
                                              </button>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={() => setConfirmDeleteKey(`inv-${inv.id}`)}
                                                className="p-1 text-red-600 cursor-pointer"
                                                aria-label="حذف"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Section 2: Cloud, Telecom & Annual Contracts */}
                  <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/35 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[var(--app-heading)]">
                          فواتير الخدمات السحابية والاتصالات والعقود السنوية ({nonHardwareInvoices.length})
                        </h3>
                        <p className="text-[11px] text-[var(--app-muted)] mt-0.5">
                          تخضع لنفس دورة اعتماد المالك قبل احتسابها في الإجماليات المالية المعتمدة.
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold tabular-nums">
                        معتمدة من المالك: {nonHardwareInvoices.filter((i) => i.ownerApprovalStatus === 'approved_by_owner').length}
                      </span>
                    </div>

                    {nonHardwareInvoices.length === 0 ? (
                      <p className="text-xs text-[var(--app-muted)] py-4 text-center">
                        لا توجد فواتير خدمات أو عقود مطابقة.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full ui-table-compact border-collapse text-xs">
                          <thead>
                            <tr className="bg-[var(--app-surface)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                              <th className="text-right">المرجع والمورد</th>
                              <th className="text-right">البيان</th>
                              <th className="text-right">التاريخ</th>
                              <th className="text-right">الإجمالي</th>
                              <th className="text-right">التحقق الضريبي (ETA)</th>
                              <th className="text-right">التوريد / الوثيقة</th>
                              <th className="text-right">اعتماد المالك المالي</th>
                              {(canOwnerApprove || canEdit) && <th className="text-right">الإجراء</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--app-border)] bg-[var(--app-surface)]">
                            {nonHardwareInvoices.map((inv) => {
                              const busyKey = `invoices:${inv.id}`;
                              const isBusy = approvalBusyKey === busyKey;
                              const isApproved = inv.ownerApprovalStatus === 'approved_by_owner';
                              const supName = inv.supplier_id ? supplierNameMap.get(inv.supplier_id) : null;
                              return (
                                <tr key={inv.id}>
                                  <td>
                                    <p className="font-mono font-bold">{inv.invoice_no}</p>
                                    {supName && (
                                      <p className="text-[11px] text-[var(--app-muted)] mt-0.5">{supName}</p>
                                    )}
                                  </td>
                                  <td>
                                    <p className="font-semibold">{inv.title}</p>
                                    {inv.notes && (
                                      <p className="text-[11px] text-[var(--app-muted)] mt-0.5 max-w-xs truncate" title={inv.notes}>
                                        {inv.notes}
                                      </p>
                                    )}
                                  </td>
                                  <td className="font-mono tabular-nums" dir="ltr">{inv.issue_date || '—'}</td>
                                  <td className="font-mono font-bold tabular-nums whitespace-nowrap">
                                    {Number(inv.total || 0).toLocaleString('en-US')} {currency}
                                  </td>
                                  <td>
                                    {inv.is_tax_invoice ? (
                                      <span className="inline-block px-2 py-0.5 rounded border border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[10px] font-semibold">
                                        ضريبية ETA
                                      </span>
                                    ) : (
                                      <span className="inline-block px-2 py-0.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-muted)] text-[10px]">
                                        عقد / أمر توريد
                                      </span>
                                    )}
                                  </td>
                                  <td>
                                    {canEdit ? (
                                      <select
                                        value={inv.delivery_status}
                                        onChange={(e) =>
                                          handleQuickInvoiceStatus(inv, e.target.value as InvoiceDeliveryStatus)
                                        }
                                        className="px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px]"
                                      >
                                        <option value="قيد المراجعة">قيد المراجعة</option>
                                        <option value="مؤكد ومعتمد">مؤكد ومعتمد</option>
                                        <option value="قيد التسليم">قيد التسليم</option>
                                        <option value="مستبعد / خطأ">مستبعد / خطأ</option>
                                      </select>
                                    ) : (
                                      <span className="text-[11px]">{inv.delivery_status}</span>
                                    )}
                                  </td>
                                  <td>
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${resolveOwnerApprovalBadgeClass(
                                        inv.ownerApprovalStatus
                                      )}`}
                                    >
                                      {resolveOwnerApprovalLabel(inv.ownerApprovalStatus)}
                                    </span>
                                    {inv.ownerApprovedBy && (
                                      <p className="text-[10px] text-[var(--app-muted)] mt-0.5">
                                        {inv.ownerApprovedBy}
                                        {inv.ownerApprovedAt ? ` · ${inv.ownerApprovedAt.slice(0, 10)}` : ''}
                                      </p>
                                    )}
                                  </td>
                                  {(canOwnerApprove || canEdit) && (
                                    <td>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {canOwnerApprove && !isApproved && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleOwnerApproveFinancial('invoices', inv.id, 'approve')}
                                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                          >
                                            {isBusy ? '...' : 'اعتماد'}
                                          </button>
                                        )}
                                        {canOwnerApprove && inv.ownerApprovalStatus !== 'rejected_by_owner' && !isApproved && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleOwnerApproveFinancial('invoices', inv.id, 'reject')}
                                            className="px-2 py-1 rounded-lg border border-red-500/40 text-red-600 dark:text-red-400 text-[11px] font-semibold cursor-pointer"
                                          >
                                            رفض
                                          </button>
                                        )}
                                        {canOwnerApprove && (isApproved || inv.ownerApprovalStatus === 'rejected_by_owner') && (
                                          <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleOwnerApproveFinancial('invoices', inv.id, 'reset')}
                                            className="px-2 py-1 rounded-lg border border-[var(--app-border)] text-[11px] cursor-pointer"
                                          >
                                            إعادة للمراجعة
                                          </button>
                                        )}
                                        {canEdit && (
                                          <>
                                            <button
                                              type="button"
                                              onClick={() => startEditInvoice(inv)}
                                              className="p-1 text-blue-600 cursor-pointer"
                                              aria-label="تعديل"
                                            >
                                              <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            {confirmDeleteKey === `inv-${inv.id}` ? (
                                              <button
                                                type="button"
                                                onClick={() => handleDeleteInvoiceConfirmed(inv.id)}
                                                className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] cursor-pointer"
                                              >
                                                تأكيد الحذف
                                              </button>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={() => setConfirmDeleteKey(`inv-${inv.id}`)}
                                                className="p-1 text-red-600 cursor-pointer"
                                                aria-label="حذف"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            )}
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: GENERAL LEDGER */}
            {subTab === 'ledger' && (
              <div className="card-2027 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="ui-tab-bar">
                    {(['الكل', 'الإيجارات', 'مصروف', 'أصل', 'إيراد', 'تسوية'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setLedgerFilter(f)}
                        className={`ui-tab-btn ${ledgerFilter === f ? 'ui-tab-btn-active' : ''}`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        resetLedgerForm();
                        setShowLedgerForm((v) => !v);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>إضافة قيد</span>
                    </button>
                  )}
                </div>

                {showLedgerForm && canEdit && (
                  <form
                    onSubmit={handleSaveLedgerEntry}
                    className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs"
                  >
                    <input
                      type="date"
                      value={glDate}
                      onChange={(e) => setGlDate(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                    <select
                      value={glType}
                      onChange={(e) => setGlType(e.target.value as LedgerEntryItem['entryType'])}
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    >
                      <option value="مصروف">مصروف</option>
                      <option value="أصل">أصل</option>
                      <option value="إيراد">إيراد</option>
                      <option value="تسوية">تسوية</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={glAccount}
                      onChange={(e) => setGlAccount(e.target.value)}
                      placeholder="اسم الحساب"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="text"
                      value={glApp}
                      onChange={(e) => setGlApp(e.target.value)}
                      placeholder="المشروع / النطاق"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="text"
                      required
                      value={glDesc}
                      onChange={(e) => setGlDesc(e.target.value)}
                      placeholder="البيان التفصيلي"
                      className="md:col-span-2 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={glDebit}
                      onChange={(e) => setGlDebit(e.target.value)}
                      placeholder="مدين"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={glCredit}
                      onChange={(e) => setGlCredit(e.target.value)}
                      placeholder="دائن"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                    <div className="md:col-span-4 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowLedgerForm(false)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-semibold cursor-pointer"
                      >
                        {editingLedgerId ? 'حفظ القيد' : 'إدراج القيد'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Monthly Office Rent Entries — Individual Owner Approval per Month */}
                {rentLedgerEntries.length > 0 && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/5 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[var(--app-heading)]">
                          إيجارات المقر الشهرية — مراجعة واعتماد كل شهر على حدة ({rentLedgerEntries.length})
                        </h3>
                        <p className="text-[11px] text-[var(--app-muted)] mt-0.5">
                          كل شهر مفصول كسجل مستقل (50,000 {currency}/شهر) ولا يُحتسب في الإجمالي المعتمد إلا بعد اعتماد المالك للشهر نفسه.
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold tabular-nums">
                        المعتمد: {financeSummary.approvedRentCount} / {financeSummary.rentTotalCount} · {financeSummary.approvedRentTotal.toLocaleString('en-US')} {currency}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full ui-table-compact border-collapse text-xs">
                        <thead>
                          <tr className="bg-[var(--app-surface)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                            <th className="text-right">القيد</th>
                            <th className="text-right">الشهر / التاريخ</th>
                            <th className="text-right">البيان</th>
                            <th className="text-right">القيمة</th>
                            <th className="text-right">اعتماد المالك</th>
                            {(canOwnerApprove || canEdit) && <th className="text-right">إجراءات</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--app-border)] bg-[var(--app-surface)]">
                          {rentLedgerEntries.map((gl) => {
                            const busyKey = `ledger_entries:${gl.id}`;
                            const isBusy = approvalBusyKey === busyKey;
                            const isApproved = gl.ownerApprovalStatus === 'approved_by_owner';
                            return (
                              <tr key={gl.id}>
                                <td className="font-mono font-bold">{gl.entryNo}</td>
                                <td className="font-mono tabular-nums" dir="ltr">{gl.entryDate}</td>
                                <td>{gl.description}</td>
                                <td className="font-mono font-bold tabular-nums">
                                  {Number(gl.debitEgp || 0).toLocaleString('en-US')} {currency}
                                </td>
                                <td>
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${resolveOwnerApprovalBadgeClass(
                                      gl.ownerApprovalStatus
                                    )}`}
                                  >
                                    {resolveOwnerApprovalLabel(gl.ownerApprovalStatus)}
                                  </span>
                                  {gl.ownerApprovedBy && (
                                    <p className="text-[10px] text-[var(--app-muted)] mt-0.5">
                                      {gl.ownerApprovedBy}
                                      {gl.ownerApprovedAt ? ` · ${gl.ownerApprovedAt.slice(0, 10)}` : ''}
                                    </p>
                                  )}
                                </td>
                                {(canOwnerApprove || canEdit) && (
                                  <td>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {canOwnerApprove && !isApproved && (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleOwnerApproveFinancial('ledger_entries', gl.id, 'approve')}
                                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                        >
                                          {isBusy ? '...' : 'اعتماد'}
                                        </button>
                                      )}
                                      {canOwnerApprove && gl.ownerApprovalStatus !== 'rejected_by_owner' && !isApproved && (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleOwnerApproveFinancial('ledger_entries', gl.id, 'reject')}
                                          className="px-2 py-1 rounded-lg border border-red-500/40 text-red-600 dark:text-red-400 text-[11px] font-semibold cursor-pointer"
                                        >
                                          رفض
                                        </button>
                                      )}
                                      {canOwnerApprove && (isApproved || gl.ownerApprovalStatus === 'rejected_by_owner') && (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleOwnerApproveFinancial('ledger_entries', gl.id, 'reset')}
                                          className="px-2 py-1 rounded-lg border border-[var(--app-border)] text-[11px] cursor-pointer"
                                        >
                                          إعادة للمراجعة
                                        </button>
                                      )}
                                      {canEdit && (
                                        <button
                                          type="button"
                                          onClick={() => startEditLedger(gl)}
                                          className="p-1 text-blue-600 cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                      )}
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
                )}

                {/* Other General Ledger Entries */}
                {otherLedgerEntries.length === 0 && rentLedgerEntries.length === 0 ? (
                  <p className="text-xs text-[var(--app-muted)] py-8 text-center">لا توجد قيود مسجلة بعد.</p>
                ) : otherLedgerEntries.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-[var(--app-heading)]">
                      باقي قيود الدفتر العام والتسويات ({otherLedgerEntries.length})
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full ui-table-compact border-collapse text-xs">
                        <thead>
                          <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                            <th className="text-right">القيد</th>
                            <th className="text-right">التاريخ</th>
                            <th className="text-right">الحساب</th>
                            <th className="text-right">البيان</th>
                            <th className="text-right">مدين</th>
                            <th className="text-right">دائن</th>
                            <th className="text-right">اعتماد المالك</th>
                            {(canOwnerApprove || canEdit) && <th className="text-right">إجراءات</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--app-border)]">
                          {otherLedgerEntries.map((gl) => {
                            const busyKey = `ledger_entries:${gl.id}`;
                            const isBusy = approvalBusyKey === busyKey;
                            const isApproved = gl.ownerApprovalStatus === 'approved_by_owner';
                            return (
                              <tr key={gl.id}>
                                <td className="font-mono font-bold">{gl.entryNo}</td>
                                <td className="font-mono tabular-nums" dir="ltr">{gl.entryDate}</td>
                                <td className="font-semibold">{gl.accountName}</td>
                                <td>{gl.description}</td>
                                <td className="font-mono tabular-nums">{Number(gl.debitEgp || 0).toLocaleString('en-US')}</td>
                                <td className="font-mono tabular-nums">{Number(gl.creditEgp || 0).toLocaleString('en-US')}</td>
                                <td>
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${resolveOwnerApprovalBadgeClass(
                                      gl.ownerApprovalStatus
                                    )}`}
                                  >
                                    {resolveOwnerApprovalLabel(gl.ownerApprovalStatus)}
                                  </span>
                                  {gl.ownerApprovedBy && (
                                    <p className="text-[10px] text-[var(--app-muted)] mt-0.5">
                                      {gl.ownerApprovedBy}
                                      {gl.ownerApprovedAt ? ` · ${gl.ownerApprovedAt.slice(0, 10)}` : ''}
                                    </p>
                                  )}
                                </td>
                                {(canOwnerApprove || canEdit) && (
                                  <td>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {canOwnerApprove && !isApproved && (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleOwnerApproveFinancial('ledger_entries', gl.id, 'approve')}
                                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                        >
                                          {isBusy ? '...' : 'اعتماد'}
                                        </button>
                                      )}
                                      {canOwnerApprove && gl.ownerApprovalStatus !== 'rejected_by_owner' && !isApproved && (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleOwnerApproveFinancial('ledger_entries', gl.id, 'reject')}
                                          className="px-2 py-1 rounded-lg border border-red-500/40 text-red-600 dark:text-red-400 text-[11px] font-semibold cursor-pointer"
                                        >
                                          رفض
                                        </button>
                                      )}
                                      {canOwnerApprove && (isApproved || gl.ownerApprovalStatus === 'rejected_by_owner') && (
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={() => handleOwnerApproveFinancial('ledger_entries', gl.id, 'reset')}
                                          className="px-2 py-1 rounded-lg border border-[var(--app-border)] text-[11px] cursor-pointer"
                                        >
                                          إعادة للمراجعة
                                        </button>
                                      )}
                                      {canEdit && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => startEditLedger(gl)}
                                            className="p-1 text-blue-600 cursor-pointer"
                                          >
                                            <Pencil className="w-3.5 h-3.5" />
                                          </button>
                                          {confirmDeleteKey === `gl-${gl.id}` ? (
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteLedgerConfirmed(gl.id)}
                                              className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] cursor-pointer"
                                            >
                                              حذف
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteKey(`gl-${gl.id}`)}
                                              className="p-1 text-red-600 cursor-pointer"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </>
                                      )}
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
                )}
              </div>
            )}

            {/* TAB: PAYMENTS */}
            {subTab === 'payments' && (
              <div className="card-2027 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">سجل المدفوعات والالتزامات المجدولة</h3>
                    <p className="text-[11px] text-[var(--app-muted)] mt-0.5 tabular-nums">
                      المعتمد من المالك: {financeSummary.approvedPaymentsTotal.toLocaleString('en-US')} {currency} ({financeSummary.approvedPaymentsCount} / {crmPayments.length} دفعة) · سجل مرجعي بانتظار المراجعة: {financeSummary.referencePaymentsTotal.toLocaleString('en-US')} {currency}
                    </p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setShowPaymentForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>تسجيل دفعة</span>
                    </button>
                  )}
                </div>

                {showPaymentForm && canEdit && (
                  <form
                    onSubmit={handleSaveCrmPayment}
                    className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs"
                  >
                    <input
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                    <input
                      type="text"
                      required
                      value={payItem}
                      onChange={(e) => setPayItem(e.target.value)}
                      placeholder="بيان الدفعة"
                      className="md:col-span-2 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="المبلغ"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                    <input
                      type="text"
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                      placeholder="وسيلة الدفع"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="text"
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="رقم المرجع"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="text"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      placeholder="ملاحظات"
                      className="md:col-span-3 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-semibold cursor-pointer"
                    >
                      حفظ الدفعة
                    </button>
                  </form>
                )}

                {crmPayments.length === 0 && paymentSchedule.length === 0 ? (
                  <p className="text-xs text-[var(--app-muted)] py-8 text-center">لا توجد مدفوعات مسجلة بعد.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {crmPayments.map((cp) => {
                      const busyKey = `payments:${cp.id}`;
                      const isBusy = approvalBusyKey === busyKey;
                      const isApproved = cp.ownerApprovalStatus === 'approved_by_owner';
                      return (
                        <div key={cp.id} className="p-3 rounded-xl border border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <p className="font-bold">{cp.item}</p>
                            <p className="text-[var(--app-muted)]">{cp.paid_on} · {cp.method}{cp.ref ? ` · ${cp.ref}` : ''}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold tabular-nums">
                              {Number(cp.amount || 0).toLocaleString('en-US')} {currency}
                            </span>
                            <span
                              className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${resolveOwnerApprovalBadgeClass(
                                cp.ownerApprovalStatus
                              )}`}
                            >
                              {resolveOwnerApprovalLabel(cp.ownerApprovalStatus)}
                            </span>
                            {cp.ownerApprovedBy && (
                              <span className="text-[10px] text-[var(--app-muted)]">
                                ({cp.ownerApprovedBy})
                              </span>
                            )}
                            {canOwnerApprove && !isApproved && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleOwnerApproveFinancial('payments', cp.id, 'approve')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {isBusy ? '...' : 'اعتماد'}
                              </button>
                            )}
                            {canOwnerApprove && cp.ownerApprovalStatus !== 'rejected_by_owner' && !isApproved && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleOwnerApproveFinancial('payments', cp.id, 'reject')}
                                className="px-2 py-1 rounded-lg border border-red-500/40 text-red-600 dark:text-red-400 text-[11px] font-semibold cursor-pointer"
                              >
                                رفض
                              </button>
                            )}
                            {canOwnerApprove && (isApproved || cp.ownerApprovalStatus === 'rejected_by_owner') && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleOwnerApproveFinancial('payments', cp.id, 'reset')}
                                className="px-2 py-1 rounded-lg border border-[var(--app-border)] text-[11px] cursor-pointer"
                              >
                                إعادة للمراجعة
                              </button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCrmPaymentConfirmed(cp.id)}
                                className="p-1 text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {paymentSchedule.map((ps) => (
                      <div key={ps.id} className="p-3 rounded-xl border border-[var(--app-border)] flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold">{ps.title}</p>
                          <p className="text-[var(--app-muted)]">{ps.vendor} · {ps.due_date || 'بانتظار التفعيل'}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => canEdit && handleToggleScheduleStatus(ps)}
                            className="px-2 py-0.5 rounded border border-[var(--app-border)] cursor-pointer"
                          >
                            {ps.status}
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleDeleteScheduleConfirmed(ps.id)}
                              className="p-1 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: SUPPLIERS */}
            {subTab === 'suppliers' && (
              <div className="card-2027 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">دليل الموردين والجهات المتعاقدة ({suppliers.length})</h3>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setShowSupplierForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>إضافة مورد</span>
                    </button>
                  )}
                </div>

                {showSupplierForm && canEdit && (
                  <form
                    onSubmit={handleSaveSupplierForm}
                    className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
                  >
                    <input
                      type="text"
                      required
                      value={supName}
                      onChange={(e) => setSupName(e.target.value)}
                      placeholder="اسم المورد"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="text"
                      value={supCategory}
                      onChange={(e) => setSupCategory(e.target.value)}
                      placeholder="التصنيف"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="text"
                      value={supTaxId}
                      onChange={(e) => setSupTaxId(e.target.value)}
                      placeholder="الرقم الضريبي"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                    <input
                      type="text"
                      value={supContact}
                      onChange={(e) => setSupContact(e.target.value)}
                      placeholder="اسم المسؤول"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="text"
                      value={supPhone}
                      onChange={(e) => setSupPhone(e.target.value)}
                      placeholder="الهاتف"
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-semibold cursor-pointer"
                    >
                      حفظ المورد
                    </button>
                  </form>
                )}

                {suppliers.length === 0 ? (
                  <p className="text-xs text-[var(--app-muted)] py-8 text-center">لا يوجد موردون مسجلون بعد.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    {suppliers.map((s) => (
                      <div key={s.id} className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">{s.name}</span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSupplierConfirmed(s.id)}
                              className="p-1 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-[var(--app-muted)]">{s.category}</p>
                        {s.tax_id && <p className="font-mono text-[11px]">{s.tax_id}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      )}

      {/* Interactive Project Modal */}
      {projectModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProjectModal(null);
          }}
        >
          <form
            onSubmit={handleSaveProjectModal}
            className="card-2027 w-full max-w-xl p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                {projectModal.mode === 'edit' ? 'تعديل بطاقة المشروع' : 'إضافة مشروع / نطاق عمل جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setProjectModal(null)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">الكود المختصر</label>
                <input
                  type="text"
                  dir="ltr"
                  value={projectModal.code}
                  onChange={(e) => setProjectModal({ ...projectModal, code: e.target.value })}
                  placeholder="4B / HQ / ..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">اسم المشروع / المنصة *</label>
                <input
                  type="text"
                  required
                  value={projectModal.name}
                  onChange={(e) => setProjectModal({ ...projectModal, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block font-semibold mb-1">الوصف والمعلومات الجاهزة للمشاركة</label>
                <textarea
                  rows={3}
                  value={projectModal.description}
                  onChange={(e) =>
                    setProjectModal({ ...projectModal, description: e.target.value })
                  }
                  placeholder="وصف النطاق، المخرجات، الروابط أو المعلومات المراد مشاركتها..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setProjectModal(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={projectModal.busy}
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {projectModal.busy ? 'جاري الحفظ...' : 'حفظ المشروع'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Interactive Project Task Modal */}
      {taskModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTaskModal(null);
          }}
        >
          <form
            onSubmit={handleSaveTaskModal}
            className="card-2027 w-full max-w-xl p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                {taskModal.mode === 'edit' ? 'تعديل مهمة المشروع' : 'إضافة مهمة مشروع جديدة'}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModal(null)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">عنوان المهمة *</label>
                <input
                  type="text"
                  required
                  value={taskModal.title}
                  onChange={(e) => setTaskModal({ ...taskModal, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">التصنيف / المرحلة</label>
                <input
                  type="text"
                  value={taskModal.category}
                  onChange={(e) => setTaskModal({ ...taskModal, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">المسؤول</label>
                <input
                  type="text"
                  value={taskModal.assigned_to}
                  onChange={(e) => setTaskModal({ ...taskModal, assigned_to: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">الحالة</label>
                <select
                  value={taskModal.status}
                  onChange={(e) => setTaskModal({ ...taskModal, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {UNIFIED_TASK_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">تاريخ الاستحقاق</label>
                <input
                  type="date"
                  value={taskModal.due_date}
                  onChange={(e) => setTaskModal({ ...taskModal, due_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">التفاصيل</label>
                <textarea
                  rows={2}
                  value={taskModal.description}
                  onChange={(e) => setTaskModal({ ...taskModal, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setTaskModal(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={taskModal.busy}
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {taskModal.busy ? 'جاري الحفظ...' : 'حفظ المهمة'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Interactive Inquiry Modal */}
      {inquiryModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInquiryModal(null);
          }}
        >
          <form
            onSubmit={handleCreateInquiryModal}
            className="card-2027 w-full max-w-xl p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                إضافة استفسار أو نقطة حسم جديدة
              </h3>
              <button
                type="button"
                onClick={() => setInquiryModal(null)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">السؤال أو نقطة الاستيضاح *</label>
                <input
                  type="text"
                  required
                  value={inquiryModal.question}
                  onChange={(e) => setInquiryModal({ ...inquiryModal, question: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">التصنيف</label>
                <input
                  type="text"
                  value={inquiryModal.category}
                  onChange={(e) => setInquiryModal({ ...inquiryModal, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">السياق والملاحظات</label>
                <textarea
                  rows={2}
                  value={inquiryModal.context}
                  onChange={(e) => setInquiryModal({ ...inquiryModal, context: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">الإجابة / القرار المبدئي (اختياري)</label>
                <input
                  type="text"
                  value={inquiryModal.answer}
                  onChange={(e) => setInquiryModal({ ...inquiryModal, answer: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setInquiryModal(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={inquiryModal.busy}
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {inquiryModal.busy ? 'جاري الحفظ...' : 'حفظ الاستفسار'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Interactive 4B Module Add/Edit Modal */}
      {moduleModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModuleModal(null);
          }}
        >
          <form
            onSubmit={handleSaveFourBModuleModal}
            className="card-2027 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                {moduleModal.mode === 'edit' ? 'تعديل مكون في منظومة 4B' : 'إضافة مكون جديد لمنظومة 4B'}
              </h3>
              <button
                type="button"
                onClick={() => setModuleModal(null)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">اسم المكون / الوحدة *</label>
                <input
                  type="text"
                  required
                  value={moduleModal.name}
                  onChange={(e) => setModuleModal({ ...moduleModal, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">الفئة</label>
                <select
                  value={moduleModal.category}
                  onChange={(e) =>
                    setModuleModal({
                      ...moduleModal,
                      category: e.target.value as FourBModuleRecord['category'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {FOURB_MODULE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">الفريق / المسؤول</label>
                <input
                  type="text"
                  value={moduleModal.owner}
                  onChange={(e) => setModuleModal({ ...moduleModal, owner: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">الحالة</label>
                <select
                  value={moduleModal.status}
                  onChange={(e) =>
                    setModuleModal({
                      ...moduleModal,
                      status: e.target.value as FourBModuleRecord['status'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {FOURB_MODULE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">نسبة الجاهزية (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={moduleModal.progressPct}
                  onChange={(e) => setModuleModal({ ...moduleModal, progressPct: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">الوصف والنطاق</label>
                <textarea
                  rows={2}
                  value={moduleModal.description}
                  onChange={(e) => setModuleModal({ ...moduleModal, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  value={moduleModal.notes}
                  onChange={(e) => setModuleModal({ ...moduleModal, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setModuleModal(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={moduleModal.busy}
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {moduleModal.busy ? 'جاري الحفظ...' : 'حفظ المكون'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Interactive App Team Member Add/Edit Modal */}
      {teamModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTeamModal(null);
          }}
        >
          <form
            onSubmit={handleSaveTeamModal}
            className="card-2027 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                {teamModal.mode === 'edit' ? 'تعديل دور / عضو في فريق 4B' : 'إضافة دور / عضو لفريق 4B'}
              </h3>
              <button
                type="button"
                onClick={() => setTeamModal(null)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">المسمى الوظيفي / الدور *</label>
                <input
                  type="text"
                  required
                  value={teamModal.title}
                  onChange={(e) => setTeamModal({ ...teamModal, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">اسم المسؤول المعين</label>
                <input
                  type="text"
                  value={teamModal.person}
                  onChange={(e) => setTeamModal({ ...teamModal, person: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">الإدارة / المستوى</label>
                <select
                  value={teamModal.level}
                  onChange={(e) => setTeamModal({ ...teamModal, level: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {TEAM_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">الجهة</label>
                <select
                  value={teamModal.party}
                  onChange={(e) => setTeamModal({ ...teamModal, party: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {PARTY_TYPES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">حالة الدور</label>
                <select
                  value={teamModal.job_status}
                  onChange={(e) => setTeamModal({ ...teamModal, job_status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {JOB_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">يتبع إلى</label>
                <input
                  type="text"
                  value={teamModal.reports_to}
                  onChange={(e) => setTeamModal({ ...teamModal, reports_to: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">بيانات التواصل</label>
                <input
                  type="text"
                  dir="ltr"
                  value={teamModal.contact}
                  onChange={(e) => setTeamModal({ ...teamModal, contact: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">المسؤوليات والمهام</label>
                <textarea
                  rows={2}
                  value={teamModal.duties}
                  onChange={(e) => setTeamModal({ ...teamModal, duties: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setTeamModal(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={teamModal.busy}
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {teamModal.busy ? 'جاري الحفظ...' : 'حفظ العضو'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Interactive Primary App Metadata Modal */}
      {appMetaModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAppMetaModal(null);
          }}
        >
          <form
            onSubmit={handleSaveAppMetaModal}
            className="card-2027 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">تعديل ملف تطبيق 4B الأساسي</h3>
              <button
                type="button"
                onClick={() => setAppMetaModal(null)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">اسم المنصة / التطبيق *</label>
                <input
                  type="text"
                  required
                  value={appMetaModal.name}
                  onChange={(e) => setAppMetaModal({ ...appMetaModal, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">الحالة العامة</label>
                <select
                  value={appMetaModal.status}
                  onChange={(e) => setAppMetaModal({ ...appMetaModal, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {APP_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">المنصات المدعومة</label>
                <input
                  type="text"
                  value={appMetaModal.platforms}
                  onChange={(e) => setAppMetaModal({ ...appMetaModal, platforms: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">تاريخ البدء</label>
                <input
                  type="date"
                  value={appMetaModal.start_date}
                  onChange={(e) => setAppMetaModal({ ...appMetaModal, start_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">الإطلاق المستهدف</label>
                <input
                  type="date"
                  value={appMetaModal.launch_date}
                  onChange={(e) => setAppMetaModal({ ...appMetaModal, launch_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">نسبة التصميم (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={appMetaModal.design_pct}
                  onChange={(e) => setAppMetaModal({ ...appMetaModal, design_pct: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">نسبة البناء والربط (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={appMetaModal.build_pct}
                  onChange={(e) => setAppMetaModal({ ...appMetaModal, build_pct: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">الوصف التنفيذي</label>
                <textarea
                  rows={2}
                  value={appMetaModal.description}
                  onChange={(e) => setAppMetaModal({ ...appMetaModal, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setAppMetaModal(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={appMetaModal.busy}
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {appMetaModal.busy ? 'جاري الحفظ...' : 'حفظ التعديلات'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Handoff-to-Employee Modal */}
      {handoffModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHandoffModal(null);
          }}
        >
          <form
            onSubmit={handleSendHandoffTask}
            className="card-2027 w-full max-w-xl p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                تسليم وإسناد المعلومة لموظف كمهمة مباشرة
              </h3>
              <button
                type="button"
                onClick={() => setHandoffModal(null)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">عنوان المهمة / المعلومة *</label>
                <input
                  type="text"
                  required
                  value={handoffModal.title}
                  onChange={(e) => setHandoffModal({ ...handoffModal, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block font-semibold mb-1">الموظف المستلم</label>
                  <select
                    value={handoffModal.assigneeUserId}
                    onChange={(e) =>
                      setHandoffModal({ ...handoffModal, assigneeUserId: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    {teamUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {stripJobTitleSuffix(u.displayLabel)}
                        {u.department ? ` — ${u.department}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">الأولوية</label>
                  <select
                    value={handoffModal.priority}
                    onChange={(e) =>
                      setHandoffModal({
                        ...handoffModal,
                        priority: e.target.value as 'حرجة' | 'عالية' | 'متوسطة',
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    <option value="حرجة">حرجة</option>
                    <option value="عالية">عالية</option>
                    <option value="متوسطة">متوسطة</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">تاريخ الاستحقاق</label>
                <input
                  type="date"
                  value={handoffModal.dueDate}
                  onChange={(e) => setHandoffModal({ ...handoffModal, dueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">المحتوى والملاحظات المسلمة</label>
                <textarea
                  rows={3}
                  value={handoffModal.note}
                  onChange={(e) => setHandoffModal({ ...handoffModal, note: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setHandoffModal(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={handoffModal.busy || !handoffModal.assigneeUserId}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{handoffModal.busy ? 'جاري الإرسال...' : 'إسناد وإرسال للموظف'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <RowInspectorModal
        open={Boolean(inspector)}
        onClose={() => setInspector(null)}
        title={inspector?.title || ''}
        subtitle={inspector?.subtitle}
        statusLabel={inspector?.statusLabel}
        statusTone={inspector?.statusTone}
        fields={inspector?.fields || []}
        externalHref={inspector?.externalHref}
        footerExtra={
          inspector && (
            <>
              {inspector.copyText && (
                <button
                  type="button"
                  onClick={() => copyShareBrief(inspector.copyText!, 'التفاصيل')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                  <span>نسخ للمشاركة</span>
                </button>
              )}
              {canEdit && inspector.handoffTitle && (
                <button
                  type="button"
                  onClick={() => {
                    const hTitle = inspector.handoffTitle!;
                    const hNote = inspector.handoffNote || inspector.title;
                    const hCat = inspector.handoffCategory || 'منظومة 4B';
                    setInspector(null);
                    openHandoffModal(hTitle, hNote, hCat);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--app-accent)]/12 text-[var(--app-accent)] text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>إسناد لموظف</span>
                </button>
              )}
            </>
          )
        }
      />
    </div>
  );
};
