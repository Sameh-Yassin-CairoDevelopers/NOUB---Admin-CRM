import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  Receipt,
  Scale,
  Lightbulb,
  Network,
  ExternalLink,
  Search,
  PhoneCall,
  Cpu,
  CheckCircle2,
  HelpCircle,
  Ticket,
  ClipboardList,
  ShieldAlert,
  Smartphone,
  Truck,
  Layers,
  Lock,
  Bug,
  FolderTree,
  Copy,
  Check,
  AlertTriangle,
  ShieldCheck,
  Eye,
  BookOpen,
  FileSpreadsheet,
  PlusCircle,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  APP_REVIEW_7_LAYERS,
  CAPTAIN_APP_SPECS,
  DARO_FIGMA_AUDIT,
  DIGITAL_ASSETS_12,
  EXTERNAL_SERVICES_17,
  FIREBASE_IOS_CHECKLIST,
  FOURB_FEATURES_18,
  FOURB_GORIDE_TECHNICAL_HANDOVER,
  FOURB_PREPAID_TRIPS_DATA,
  FOURB_VEHICLE_CATEGORIES,
  GOOGLE_DRIVE_ARCHIVE_TREE,
  GPS_SECURITY_TEST_01,
  MESHAWIR_CCTV_CAMERAS,
  MESHAWIR_ENTERPRISE,
  MESHAWIR_FACILITY_ZONES,
  MESHAWIR_HARDWARE,
  MESHAWIR_LEASED_LINES,
  MESHAWIR_LEGAL_DOSSIERS,
  MESHAWIR_MILESTONES,
  MESHAWIR_PROJECTS,
  MESHAWIR_PROVIDERS,
  MESHAWIR_QUOTATIONS,
  MESHAWIR_TEAM_PROFILES,
  MESHAWIR_VOIP_EXTENSIONS,
  NETWORK_VPN_WAVE_SPEC,
  PBX_SECTOR_PLAN,
  SAMEH_ROLE_BOUNDARY,
  TEAM_SIMULATION_ROUTING_10,
  WE_CLOUD_AND_FIBER_BREAKDOWN,
  WEKALA_SPECS,
  type KnowledgeStatus,
  type ProjectTaskItem,
  type SystemInquiryItem,
  type VerificationMatrixItem,
} from '../data/meshawirMasterData';
import {
  answerSystemInquiry,
  loadBackupJobs,
  loadInvoices,
  loadMeshawirTasks,
  loadPaymentSchedule,
  loadSlaAgreements,
  loadSuppliers,
  loadSystemInquiries,
  loadVerificationMatrix,
  normalizeUnifiedTaskStatus,
  updateMeshawirTaskStatus,
  updateVerificationItem,
  getLedgerEntriesLocal,
  loadLedgerEntries,
  saveLedgerEntry,
} from '../lib/dataService';
import {
  UNIFIED_TASK_STATUSES,
  type BackupJobRecord,
  type InvoiceRecord,
  type LedgerEntryItem,
  type PaymentScheduleRecord,
  type SlaAgreementRecord,
  type SupplierRecord,
} from '../types/crm';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';

export type EcosystemSectionMode =
  | 'overview'
  | '4b'
  | 'wikala-daro'
  | 'infra'
  | 'finance'
  | 'verification';

const DEFAULT_SUBTAB: Record<EcosystemSectionMode, string> = {
  overview: 'programs',
  '4b': 'summary',
  'wikala-daro': 'all',
  infra: 'facility',
  finance: 'invoices',
  verification: 'all',
};

const STATUS_TEXT_CLASS: Record<KnowledgeStatus, string> = {
  'مؤكد': 'text-emerald-600 dark:text-emerald-400',
  'جاري': 'text-blue-600 dark:text-blue-400',
  'مؤجل': 'text-[var(--app-muted)]',
  'مقترح': 'text-amber-600 dark:text-amber-400',
  'يحتاج تحققاً': 'text-red-600 dark:text-red-400',
};

const STATUS_BORDER_CLASS: Record<KnowledgeStatus, string> = {
  'مؤكد': 'border-r-emerald-600',
  'جاري': 'border-r-blue-600',
  'مؤجل': 'border-r-slate-400',
  'مقترح': 'border-r-amber-500',
  'يحتاج تحققاً': 'border-r-red-600',
};

export interface MeshawirEcosystemViewProps {
  sectionMode?: EcosystemSectionMode;
  canViewAdminDetails?: boolean;
  canViewCosts?: boolean;
  canEdit?: boolean;
}

interface InspectorPayload {
  title: string;
  subtitle?: string;
  statusLabel?: string;
  statusTone?: 'ok' | 'warn' | 'bad' | 'neutral';
  fields: InspectorField[];
  externalHref?: string;
}

export const MeshawirEcosystemView: React.FC<MeshawirEcosystemViewProps> = ({
  sectionMode = 'overview',
  canViewAdminDetails = false,
  canViewCosts = false,
  canEdit = true,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | KnowledgeStatus>('all');
  const [tasks, setTasks] = useState<ProjectTaskItem[]>([]);
  const [inquiries, setInquiries] = useState<SystemInquiryItem[]>([]);
  const [verificationItems, setVerificationItems] = useState<VerificationMatrixItem[]>([]);
  const [verCatFilter, setVerCatFilter] = useState<string>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [copiedPortal, setCopiedPortal] = useState<string | null>(null);
  const [inspector, setInspector] = useState<InspectorPayload | null>(null);
  const [subTab, setSubTab] = useState<string>(DEFAULT_SUBTAB[sectionMode]);

  useEffect(() => {
    setSubTab(DEFAULT_SUBTAB[sectionMode]);
  }, [sectionMode]);

  // Operational Live Seed States
  const [backupJobs, setBackupJobs] = useState<BackupJobRecord[]>([]);
  const [slaAgreements, setSlaAgreements] = useState<SlaAgreementRecord[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [paymentSchedule, setPaymentSchedule] = useState<PaymentScheduleRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntryItem[]>(() =>
    getLedgerEntriesLocal()
  );
  const [showLedgerForm, setShowLedgerForm] = useState(false);
  const [glType, setGlType] = useState<LedgerEntryItem['entryType']>('مصروف');
  const [glApp, setGlApp] = useState<LedgerEntryItem['appScope']>('4B');
  const [glAccount, setGlAccount] = useState('');
  const [glDesc, setGlDesc] = useState('');
  const [glDebit, setGlDebit] = useState('0');
  const [glCredit, setGlCredit] = useState('0');
  const [glInvoiceRef, setGlInvoiceRef] = useState('');

  // Interactive 4B Prepaid Trips B2B Estimator
  const [b2bBudget, setB2bBudget] = useState<number>(100000);
  const [b2bCoupons, setB2bCoupons] = useState<number>(1000);
  const [b2bIssuancePct, setB2bIssuancePct] = useState<number>(5);
  const [b2b4bDiscountPct, setB2b4bDiscountPct] = useState<number>(3);
  const [b2bRedeemPct, setB2bRedeemPct] = useState<number>(75);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      loadMeshawirTasks(),
      loadSystemInquiries(),
      loadVerificationMatrix(),
      loadBackupJobs(),
      loadSlaAgreements(),
      loadSuppliers(),
      loadPaymentSchedule(),
      loadInvoices(),
      loadLedgerEntries(),
    ]).then(([tRows, qRows, vRows, bRows, sRows, supRows, pRows, iRows, lRows]) => {
      if (!mounted) return;
      setTasks(tRows);
      setInquiries(qRows);
      setVerificationItems(vRows);
      setBackupJobs(bRows);
      setSlaAgreements(sRows);
      setSuppliers(supRows);
      setPaymentSchedule(pRows);
      setInvoices(iRows);
      setLedgerEntries(lRows);
      const drafts: Record<string, string> = {};
      vRows.forEach((v) => {
        drafts[v.id] = v.verificationNote || '';
      });
      setNoteDrafts(drafts);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleCopyPortalUser = (id: string, value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedPortal(id);
    window.setTimeout(() => {
      setCopiedPortal((cur) => (cur === id ? null : cur));
    }, 1800);
  };

  const handleTaskStatusChange = async (id: string, status: string) => {
    const next = await updateMeshawirTaskStatus(id, status);
    setTasks(next);
  };

  const handleAnswerInquiry = async (id: string, answer: string) => {
    const next = await answerSystemInquiry(id, answer);
    setInquiries(next);
  };

  const handleVerificationStatusChange = async (id: string, status: KnowledgeStatus) => {
    const next = await updateVerificationItem(id, status, noteDrafts[id] ?? '');
    setVerificationItems(next);
  };

  const handleVerificationNoteSave = async (item: VerificationMatrixItem) => {
    const next = await updateVerificationItem(item.id, item.status, noteDrafts[item.id] ?? '');
    setVerificationItems(next);
  };

  const handleSaveLedgerEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!glAccount.trim() || !glDesc.trim()) return;
    const seq = String(ledgerEntries.length + 1).padStart(3, '0');
    const newEntry: LedgerEntryItem = {
      id: `gl-${Date.now()}`,
      entryNo: `JV-2026-${seq}`,
      entryDate: new Date().toISOString().slice(0, 10),
      entryType: glType,
      accountName: glAccount.trim(),
      appScope: glApp,
      description: glDesc.trim(),
      debitEgp: Math.max(0, Number(glDebit) || 0),
      creditEgp: Math.max(0, Number(glCredit) || 0),
      invoiceRef: glInvoiceRef.trim() || undefined,
      status: 'مراجعة',
      recordedBy: 'الإدارة المالية والمحاسبية',
    };
    const next = await saveLedgerEntry(newEntry);
    setLedgerEntries(next);
    setGlAccount('');
    setGlDesc('');
    setGlDebit('0');
    setGlCredit('0');
    setGlInvoiceRef('');
    setShowLedgerForm(false);
  };

  const handleExportFinanceXlsx = () => {
    const wb = XLSX.utils.book_new();
    const invRows = MESHAWIR_QUOTATIONS.map((inv) => ({
      'رقم المرجع': inv.quote_number,
      'البيان': inv.title,
      'التاريخ': inv.submission_date,
      'الإجمالي ج.م': inv.total_egp,
      'ETA UUID': inv.eta_uuid || '—',
      'الحالة': 'قيد التسليم',
    }));
    const glRows = ledgerEntries.map((gl) => ({
      'رقم القيد': gl.entryNo,
      'التاريخ': gl.entryDate,
      'النوع': gl.entryType,
      'الحساب': gl.accountName,
      'النطاق': gl.appScope,
      'البيان': gl.description,
      'مدين ج.م': gl.debitEgp,
      'دائن ج.م': gl.creditEgp,
      'المرجع': gl.invoiceRef || '—',
      'الحالة': gl.status,
      'القائم بالقيد': gl.recordedBy,
    }));
    const payRows = paymentSchedule.map((p) => ({
      'البند': p.title,
      'الجهة': p.vendor,
      'ربع سنوي ج.م': p.installment_amount ?? 0,
      'الاستحقاق': p.due_date || 'بانتظار التفعيل',
      'الحالة': p.status,
    }));
    const supRows = suppliers.map((s) => ({
      'المورد': s.name,
      'التصنيف': s.category,
      'الرقم الضريبي': s.tax_id || '—',
      'المسؤول': s.contact_name || '—',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(invRows), 'الفواتير_قيد_التسليم');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(glRows), 'الدفتر_العام');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payRows), 'جدول_الدفعات');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(supRows), 'الموردين');
    XLSX.writeFile(wb, `meshawir_finance_ledger_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const etaTotals = useMemo(() => {
    const grand = MESHAWIR_QUOTATIONS.reduce((s, item) => s + Number(item.total_egp || 0), 0);
    const localHw = MESHAWIR_QUOTATIONS.filter((item) => !item.id.startsWith('qt-we-')).reduce(
      (s, item) => s + Number(item.total_egp || 0),
      0
    );
    const etaCount = MESHAWIR_QUOTATIONS.filter((item) => item.is_tax_invoice).length;
    return { grand, localHw, etaCount };
  }, []);

  const verificationStats = useMemo(() => {
    const counts: Record<KnowledgeStatus, number> = {
      'مؤكد': 0,
      'جاري': 0,
      'مؤجل': 0,
      'مقترح': 0,
      'يحتاج تحققاً': 0,
    };
    verificationItems.forEach((v) => {
      counts[v.status] = (counts[v.status] || 0) + 1;
    });
    return counts;
  }, [verificationItems]);

  const b2bCalc = useMemo(() => {
    const soldValue = Math.max(0, b2bBudget);
    const count = Math.max(1, b2bCoupons);
    const maxPerCoupon = soldValue / count;
    const issuanceFees = Math.round(soldValue * (b2bIssuancePct / 100));
    const discount4b = Math.round(soldValue * (b2b4bDiscountPct / 100));
    const buyerFundedRidePool = Math.max(0, soldValue - issuanceFees);
    const redeemedShare = Math.min(1, Math.max(0, b2bRedeemPct / 100));
    const actualUsedTotal = Math.round(buyerFundedRidePool * redeemedShare);
    const unusedBalance = Math.max(0, buyerFundedRidePool - actualUsedTotal);
    const captainDues = Math.round(actualUsedTotal * 0.85);
    const recognizedRevenue = Math.round(issuanceFees + actualUsedTotal * 0.15 - discount4b);
    return {
      soldValue,
      maxPerCoupon,
      issuanceFees,
      discount4b,
      buyerFundedRidePool,
      captainDues,
      recognizedRevenue,
      unusedBalance,
    };
  }, [b2bBudget, b2bCoupons, b2bIssuancePct, b2b4bDiscountPct, b2bRedeemPct]);

  const q = search.trim().toLowerCase();
  const verCategories = useMemo(
    () => [...new Set(verificationItems.map((v) => v.category))],
    [verificationItems]
  );

  const filteredVerification = useMemo(() => {
    return verificationItems.filter((v) => {
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (verCatFilter !== 'all' && v.category !== verCatFilter) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.contextNote.toLowerCase().includes(q) ||
        String(v.num).includes(q)
      );
    });
  }, [verificationItems, statusFilter, verCatFilter, q]);

  const unifiedThreePrograms = useMemo(() => {
    const fourB = MESHAWIR_PROJECTS.find((p) => p.id === 'proj-4b');
    const captain = MESHAWIR_PROJECTS.find((p) => p.id === 'proj-captain-mashawir');
    const wekala = MESHAWIR_PROJECTS.find((p) => p.id === 'proj-wekala');
    const daro = MESHAWIR_PROJECTS.find((p) => p.id === 'proj-daro');
    return [
      {
        id: 'unified-4b',
        code: '4B · UNIFIED',
        name: '4B — برنامج النقل الذكي الموحد (العملاء + الكابتن)',
        status: 'نشط — الأولوية الأولى',
        knowledgeStatus: 'قيد التنفيذ' as KnowledgeStatus,
        summary:
          'برنامج واحد موحد بشقّين مرتبطين (تطبيق العملاء 4B + تطبيق الكابتن) مع لوحة الإدارة وبوابة LTRA و4B Prepaid Trips.',
        details: [
          ...(fourB?.context_hints || []),
          ...(captain ? [`شق الكابتن: ${captain.description}`] : []),
        ],
        url: fourB?.figma_url,
      },
      {
        id: 'unified-wekala',
        code: wekala?.code || 'WEKALA',
        name: wekala?.name || 'WIKALA — سوق وكالة الإلكتروني',
        status: wekala?.status || 'مؤجل لما بعد 4B',
        knowledgeStatus: 'مؤجل' as KnowledgeStatus,
        summary: wekala?.description || WEKALA_SPECS.summary,
        details: wekala?.context_hints || [WEKALA_SPECS.deferralRule, WEKALA_SPECS.commissionNote],
        url: wekala?.figma_url,
      },
      {
        id: 'unified-daro',
        code: daro?.code || 'DARO',
        name: daro?.name || 'DARO — سوبر آب الزوار العرب والسياح',
        status: daro?.status || 'مؤجل لما بعد 4B',
        knowledgeStatus: 'مؤجل' as KnowledgeStatus,
        summary: daro?.description || DARO_FIGMA_AUDIT.targetAudience,
        details: daro?.context_hints || [DARO_FIGMA_AUDIT.flightConstraint, DARO_FIGMA_AUDIT.autoAnalysisNote],
        url: daro?.figma_url || DARO_FIGMA_AUDIT.figmaUrl,
      },
    ];
  }, []);

  const fourBProjects = useMemo(
    () => MESHAWIR_PROJECTS.filter((p) => p.id === 'proj-4b' || p.id === 'proj-captain-mashawir'),
    []
  );

  const nonAppProjects = useMemo(
    () =>
      MESHAWIR_PROJECTS.filter(
        (p) =>
          p.id !== 'proj-4b' &&
          p.id !== 'proj-captain-mashawir' &&
          p.id !== 'proj-daro' &&
          p.id !== 'proj-wekala'
      ).filter((p) => {
        if (statusFilter !== 'all' && p.knowledge_status !== statusFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }),
    [statusFilter, q]
  );

  const sectionTitleMap: Record<EcosystemSectionMode, string> = {
    overview: 'الهيكل المؤسسي لمنظومة مشاوير والتطبيقات الثلاثة',
    '4b': 'برنامج 4B الموحد (العملاء + الكابتن) و4B Prepaid Trips B2B',
    'wikala-daro': 'منصتا WIKALA وDARO (مؤجل لما بعد إطلاق 4B)',
    infra: 'الشبكات وStatic IP وGPS وFirebase والعتاد والأبواب الـ 20',
    finance: 'المالية والفواتير الضريبية ETA وعقود WE',
    verification: 'مصفوفة التحقق الـ 30 والقرارات الاستراتيجية والـ 13 مهمة',
  };

  return (
    <div className="space-y-6">
      {/* Compact Search & Knowledge Status Toolbar */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Building2 className="w-5 h-5 text-[var(--app-accent)] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[var(--app-text)] truncate">
              {sectionTitleMap[sectionMode]}
            </h2>
            <p className="text-[11px] text-[var(--app-muted)] truncate">
              {MESHAWIR_ENTERPRISE.legal_name} · مسؤول التكنولوجيا: سامح ياسين · البنية التحتية: عماد
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="بحث في مشاريع أو بنود مشاوير"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث في بنود هذا القسم..."
              className="w-full pr-9 pl-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
            />
          </div>
          <select
            aria-label="تصفية حسب حالة التصنيف المعرفي"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | KnowledgeStatus)}
            className="px-3 py-2 text-xs font-semibold border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
          >
            <option value="all">كل حالات التصنيف</option>
            <option value="مؤكد">مؤكد</option>
            <option value="قيد التنفيذ">قيد التنفيذ</option>
            <option value="مؤجل">مؤجل</option>
            <option value="مقترح">مقترح</option>
            <option value="يحتاج تحققاً">يحتاج تحققاً</option>
          </select>
        </div>
      </div>

      {/* SECTION: OVERVIEW */}
      {sectionMode === 'overview' && (
        <div className="space-y-6">
          <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-xl border border-[var(--app-border)] w-fit max-w-full overflow-x-auto">
            {[
              { id: 'programs', label: 'الشركة والبرامج (3)' },
              { id: 'team', label: `الفريق ومصفوفة التوجيه (${MESHAWIR_TEAM_PROFILES.length})` },
              { id: 'assets', label: 'الأصول والقانونية والأرشيف' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-[var(--app-accent)] text-white shadow-xs'
                    : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'programs' && (
            <>
          {/* Enterprise Registration Strip */}
          <div className="card-2027 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--app-muted)]">{MESHAWIR_ENTERPRISE.headquarters_address}</p>
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                3 تطبيقات رئيسية معتمدة فقط: 4B (العملاء + الكابتن) · WIKALA · DARO
              </span>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-[var(--app-muted)]">
              <span>
                السجل التجاري:{' '}
                <strong className="font-mono tabular-nums text-[var(--app-text)]">
                  {MESHAWIR_ENTERPRISE.commercial_register}
                </strong>
              </span>
              <span>
                البطاقة الضريبية:{' '}
                <strong className="font-mono tabular-nums text-[var(--app-text)]">
                  {MESHAWIR_ENTERPRISE.tax_number}
                </strong>
              </span>
              <span>
                مسؤول التكنولوجيا: <strong className="text-[var(--app-text)]">سامح ياسين</strong>
              </span>
              <span>
                مهندس البنية التحتية والشبكات: <strong className="text-[var(--app-text)]">عماد</strong>
              </span>
            </div>
          </div>

          {/* 3 Unified Programs Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {unifiedThreePrograms.map((prog) => (
              <button
                key={prog.id}
                type="button"
                onClick={() =>
                  setInspector({
                    title: prog.name,
                    subtitle: prog.code,
                    statusLabel: prog.knowledgeStatus,
                    statusTone: prog.knowledgeStatus === 'مؤجل' ? 'neutral' : 'warn',
                    externalHref: prog.url,
                    fields: [
                      { label: 'الحالة التشغيلية', value: prog.status },
                      { label: 'التصنيف المعرفي', value: prog.knowledgeStatus },
                      { label: 'النطاق المعتمد', value: prog.summary, fullWidth: true },
                      {
                        label: 'تفاصيل ومحددات التنفيذ',
                        value: prog.details.map((d) => `• ${d}`).join('\n'),
                        fullWidth: true,
                      },
                    ],
                  })
                }
                className={`card-2027-interactive p-5 text-right border-r-4 ${STATUS_BORDER_CLASS[prog.knowledgeStatus]} flex flex-col justify-between gap-3 cursor-pointer`}
              >
                <div className="space-y-2 w-full">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold text-[var(--app-accent)]">{prog.code}</span>
                    <span className={`font-bold ${STATUS_TEXT_CLASS[prog.knowledgeStatus]}`}>
                      {prog.knowledgeStatus}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--app-text)]">{prog.name}</h3>
                  <p className="text-xs text-[var(--app-muted)] leading-relaxed">{prog.summary}</p>
                </div>
                <div className="pt-2.5 border-t border-[var(--app-border)] w-full flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--app-text)]">{prog.status}</span>
                  <span className="inline-flex items-center gap-1 text-[var(--app-accent)] font-semibold">
                    <span>عرض التفاصيل</span>
                    <Eye className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Supporting Workstreams Grid */}
          {nonAppProjects.length > 0 && (
            <div className="card-2027 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                مسارات العمل الداعمة بالمنظومة ({nonAppProjects.length} مسارات)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {nonAppProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() =>
                      setInspector({
                        title: proj.name,
                        subtitle: `${proj.code} · ${proj.category}`,
                        statusLabel: proj.knowledge_status,
                        statusTone:
                          proj.knowledge_status === 'مؤكد'
                            ? 'ok'
                            : proj.knowledge_status === 'يحتاج تحققاً'
                              ? 'bad'
                              : 'warn',
                        externalHref: proj.figma_url || proj.repo_url || undefined,
                        fields: [
                          { label: 'الحالة', value: proj.status },
                          { label: 'الأولوية', value: proj.priority_tier },
                          { label: 'الوصف', value: proj.description, fullWidth: true },
                          {
                            label: 'ملاحظات المرجعية',
                            value: proj.context_hints.map((h) => `• ${h}`).join('\n'),
                            fullWidth: true,
                          },
                        ],
                      })
                    }
                    className={`card-2027-interactive p-3.5 text-right border-r-4 ${STATUS_BORDER_CLASS[proj.knowledge_status]} flex flex-col justify-between gap-2 cursor-pointer`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-bold text-[var(--app-muted)]">{proj.code}</span>
                        <span className={`font-bold ${STATUS_TEXT_CLASS[proj.knowledge_status]}`}>
                          {proj.knowledge_status}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-[var(--app-text)] mt-1">{proj.name}</h4>
                      <p className="text-[11px] text-[var(--app-muted)] mt-1 line-clamp-2">{proj.description}</p>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--app-accent)] inline-flex items-center gap-1">
                      <span>{proj.status}</span>
                      <Eye className="w-3 h-3" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
            </>
          )}

          {subTab === 'team' && (
            <>
          {/* Governance Boundary (Admin Only) */}
          {canViewAdminDetails && (
            <div className="card-2027 p-5 space-y-4">
              <div className="border-b border-[var(--app-border)] pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    الحوكمة والصلاحيات — سامح ياسين ({SAMEH_ROLE_BOUNDARY.officialTitle})
                  </h3>
                  <p className="text-xs text-[var(--app-muted)] mt-1">{SAMEH_ROLE_BOUNDARY.governancePrinciple}</p>
                </div>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">مرجعية مؤكدة</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="border border-emerald-500/30 bg-emerald-500/5 rounded-xl p-4 space-y-2">
                  <h4 className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>يشمل الدور التقني وإدارة المشروعات (11 اختصاصاً):</span>
                  </h4>
                  <ul className="space-y-1.5 text-[var(--app-text)]">
                    {SAMEH_ROLE_BOUNDARY.included11.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="border border-red-500/30 bg-red-500/5 rounded-xl p-4 space-y-2">
                  <h4 className="font-bold text-red-700 dark:text-red-300 flex items-center gap-1.5">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>لا يشمل الاعتماد المالي أو التعاقدي (5 حدود صارمة):</span>
                  </h4>
                  <ul className="space-y-2 text-[var(--app-text)]">
                    {SAMEH_ROLE_BOUNDARY.excluded5.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Team Profiles */}
          <div className="card-2027 p-5">
            <h3 className="text-sm font-bold text-[var(--app-text)] mb-3">
              ملفات الفريق ({MESHAWIR_TEAM_PROFILES.length} أعضاء — قيادة التكنولوجيا والعمليات والمالية والقانونية)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {MESHAWIR_TEAM_PROFILES.filter(
                (t) =>
                  !q ||
                  t.full_name.toLowerCase().includes(q) ||
                  t.short_name.toLowerCase().includes(q) ||
                  t.title.toLowerCase().includes(q) ||
                  t.role_description.toLowerCase().includes(q)
              ).map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() =>
                    setInspector({
                      title: canViewAdminDetails ? member.full_name : member.short_name,
                      subtitle: canViewAdminDetails ? member.title : member.category,
                      statusLabel: member.readiness_status,
                      statusTone: member.readiness_status.includes('يحتاج تحقق') ? 'bad' : 'ok',
                      fields: [
                        { label: 'التصنيف', value: member.category },
                        { label: 'الحالة', value: member.readiness_status },
                        ...(canViewAdminDetails
                          ? [
                              { label: 'نسبة الكفاءة التقديرية', value: `${member.efficiency_rate}%` },
                              { label: 'البريد / الهاتف', value: [member.email, member.phone].filter(Boolean).join(' · ') || '—', dir: 'ltr' as const },
                              { label: 'الوصف الوظيفي', value: member.role_description, fullWidth: true },
                            ]
                          : []),
                      ],
                    })
                  }
                  className="card-2027-interactive p-3.5 text-right space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-[11px] font-mono text-[var(--app-muted)]">#{member.priority_order}</span>
                    <span
                      className={`text-[11px] font-mono tabular-nums font-bold ${
                        member.readiness_status.includes('يحتاج تحقق')
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {canViewAdminDetails ? `${member.efficiency_rate}% · ` : ''}
                      {member.readiness_status}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[var(--app-text)]">
                    {canViewAdminDetails ? member.full_name : member.short_name}
                  </h4>
                  <p className="text-xs font-semibold text-[var(--app-accent)]">
                    {canViewAdminDetails ? member.title : member.category}
                  </p>
                  {canViewAdminDetails && (
                    <p className="text-xs text-[var(--app-muted)] leading-relaxed line-clamp-2">
                      {member.role_description}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* 10-Role Routing Matrix */}
          <div className="card-2027 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                مصفوفة توجيه المهام وحدود المسؤوليات الحمراء (10 أدوار وظيفية معتمدة)
              </h3>
              <span className="text-[11px] font-semibold text-[var(--app-accent)]">اضغط على أي صف للتفصيل</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                  <tr>
                    <th className="py-2.5 px-4 text-right">الدور / الاسم</th>
                    {canViewAdminDetails && <th className="py-2.5 px-4 text-right">الكفاءة</th>}
                    <th className="py-2.5 px-4 text-right">التبعية والإشراف</th>
                    <th className="py-2.5 px-4 text-right">متى نوجّه له المهمة</th>
                    <th className="py-2.5 px-4 text-right">الخط الأحمر (ممنوع)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)] text-xs">
                  {TEAM_SIMULATION_ROUTING_10.map((r, idx) => (
                    <tr
                      key={r.id}
                      onClick={() =>
                        setInspector({
                          title: r.name,
                          subtitle: r.supervisionRole,
                          statusLabel: canViewAdminDetails ? `كفاءة ${r.efficiencyPct}%` : undefined,
                          statusTone: 'ok',
                          fields: [
                            { label: 'التبعية والإشراف', value: r.supervisionRole },
                            ...(canViewAdminDetails ? [{ label: 'نسبة الكفاءة', value: `${r.efficiencyPct}%` }] : []),
                            { label: 'متى نوجّه له المهمة', value: r.whenToRoute, fullWidth: true },
                            { label: 'الخط الأحمر (ممنوع)', value: r.redLine, fullWidth: true },
                          ],
                        })
                      }
                      className={`cursor-pointer hover:bg-[var(--app-surface-2)] ${
                        idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4 font-bold text-[var(--app-text)] whitespace-nowrap">{r.name}</td>
                      {canViewAdminDetails && (
                        <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {r.efficiencyPct}%
                        </td>
                      )}
                      <td className="py-2.5 px-4 text-[var(--app-muted)]">{r.supervisionRole}</td>
                      <td className="py-2.5 px-4 text-[var(--app-text)]">{r.whenToRoute}</td>
                      <td className="py-2.5 px-4 text-red-600 dark:text-red-400 font-semibold">{r.redLine}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
            </>
          )}

          {subTab === 'assets' && (
            <>
          {/* 12 Digital Assets + 4 Legal Dossiers + Subsidiary + Kaggle */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="card-2027 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  سجل الأصول الرقمية والبرمجية الـ 12 الواجب حصرها واستلامها
                </h3>
                <span className="font-bold text-red-600 dark:text-red-400">شرط السداد النهائي</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DIGITAL_ASSETS_12.map((asset) => (
                  <div
                    key={asset}
                    className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 text-[var(--app-text)] font-medium"
                  >
                    {asset}
                  </div>
                ))}
              </div>
            </div>

            <div className="card-2027 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  الملفات القانونية الـ 4 (محمد مصطفى — مستشار قانوني)
                </h3>
              </div>
              <div className="space-y-2.5">
                {MESHAWIR_LEGAL_DOSSIERS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      setInspector({
                        title: d.dossier_title,
                        subtitle: `${d.authority_name} — ${d.case_reference}`,
                        statusLabel: d.status,
                        statusTone: 'warn',
                        fields: [
                          { label: 'الجهة / المرجع', value: `${d.authority_name} — ${d.case_reference}` },
                          { label: 'الحالة', value: d.status },
                          { label: 'الإجراء المطلوب', value: d.action_required, fullWidth: true },
                        ],
                      })
                    }
                    className="w-full text-right p-3 rounded-lg bg-[var(--app-surface-2)]/60 border border-[var(--app-border)] hover:border-[var(--app-accent)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--app-text)]">{d.dossier_title}</span>
                      <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">{d.status}</span>
                    </div>
                    <p className="text-[var(--app-muted)] mt-1">{d.authority_name} — {d.case_reference}</p>
                    <p className="text-[var(--app-accent)] font-semibold mt-1">{d.action_required}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>



          {/* Google Drive 5-Folder Master Archive */}
          <div className="card-2027 p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
              <div className="flex items-center gap-2">
                <FolderTree className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  هيكلة الأرشيف المركزي الموحد على Google Drive (5 مجلدات أساسية)
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-[var(--app-muted)]">المرجع الرسمي للعقود والأصول</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {GOOGLE_DRIVE_ARCHIVE_TREE.map((folder) => (
                <div key={folder.id} className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 space-y-1.5">
                  <p className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                    {folder.folderName}
                  </p>
                  <p className="font-semibold text-[var(--app-text)]">{folder.scope}</p>
                  <ul className="space-y-1 text-[11px] text-[var(--app-muted)] pt-1">
                    {folder.files.map((file) => (
                      <li key={file} className="break-words">
                        • {file}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
            </>
          )}
        </div>
      )}

      {/* SECTION: 4B UNIFIED PLATFORM (PASSENGER + CAPTAIN + B2B PREPAID) */}
      {sectionMode === '4b' && (
        <div className="space-y-6">
          <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-xl border border-[var(--app-border)] w-fit max-w-full overflow-x-auto">
            {[
              { id: 'summary', label: 'نظرة عامة والمركبات' },
              { id: 'features', label: 'المزايا (18) والكابتن (10)' },
              { id: 'delivery', label: 'المراحل M1–M5 والتسليم التقني' },
              { id: 'b2b', label: 'باقات الشركات B2B' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-[var(--app-accent)] text-white shadow-xs'
                    : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {subTab === 'summary' && (
            <>
          {/* Governance Banner */}
          <div className="card-2027 p-4 text-xs text-[var(--app-text)] flex flex-wrap items-center justify-between gap-2 border-r-4 border-r-[var(--app-accent)]">
            <div>
              <strong>أولوية التنفيذ الحاسمة: </strong>
              التركيز الكامل الآن على استلام وتشغيل <strong>برنامج 4B الموحد بشقّيه (العملاء + الكابتن)</strong> وتجهيز مقر المعادي؛ بينما يظل <strong>Daro</strong> و<strong>WIKALA</strong> مؤجلين لما بعد 4B دون فريق تشغيل مستقل حالياً.
            </div>
            <span className="font-mono font-semibold text-red-600 dark:text-red-400">
              ملاحظة جودة: اكتمال Figma لا يعني جاهزية الكود في الإنتاج
            </span>
          </div>

          {/* Unified 4B Dual-Track Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {fourBProjects.map((proj) => (
              <div
                key={proj.id}
                className={`card-2027 border-r-4 ${STATUS_BORDER_CLASS[proj.knowledge_status]} p-5 space-y-3`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono font-bold text-[var(--app-accent)]">
                      {proj.id === 'proj-4b'
                        ? '4B · شق العملاء + المنصة الرئيسية'
                        : '4B · شق الكابتن داخل نفس المنظومة'}
                    </span>
                    <h3 className="text-sm font-bold text-[var(--app-text)] mt-0.5">{proj.name}</h3>
                  </div>
                  <span className={`text-xs font-bold shrink-0 ${STATUS_TEXT_CLASS[proj.knowledge_status]}`}>
                    {proj.knowledge_status}
                  </span>
                </div>
                <p className="text-xs text-[var(--app-muted)] leading-relaxed">{proj.description}</p>
                {proj.context_hints.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-[var(--app-text)] bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3">
                    {proj.context_hints.map((h, i) => (
                      <li key={i}>• {h}</li>
                    ))}
                  </ul>
                )}
                <div className="pt-2 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[var(--app-text)]">{proj.status}</span>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span>Figma {proj.figma_completion_pct}%</span>
                    {proj.figma_url && (
                      <a
                        href={proj.figma_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--app-accent)] hover:underline"
                      >
                        <span>Figma</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {proj.repo_url && (
                      <a
                        href={proj.repo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--app-text)] hover:underline"
                      >
                        <span>Repo</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* 4 Vehicle Categories */}
          <div className="card-2027 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  فئات المركبات الأربع المعتمدة في 4B وقواعد التشغيل الصارمة
                </h3>
              </div>
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                قيد صارم: فئة النصف نقل (Pickup) للبضائع والطرود فقط ولا تنقل ركاباً
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {FOURB_VEHICLE_CATEGORIES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() =>
                    setInspector({
                      title: v.name,
                      subtitle: v.serviceScope,
                      statusLabel: v.knowledgeStatus,
                      statusTone: v.knowledgeStatus === 'مؤكد' ? 'ok' : 'warn',
                      fields: [
                        { label: 'نطاق الخدمة', value: v.serviceScope },
                        { label: 'الحالة', value: v.knowledgeStatus },
                        { label: 'القيود التشغيلية', value: v.constraints, fullWidth: true },
                        { label: 'ملاحظة التحقق', value: v.verificationNote, fullWidth: true },
                      ],
                    })
                  }
                  className={`card-2027-interactive p-3.5 text-right border-r-4 ${STATUS_BORDER_CLASS[v.knowledgeStatus]} space-y-1.5 text-xs cursor-pointer`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <h4 className="font-bold text-[var(--app-text)]">{v.name}</h4>
                    <span className={`font-bold ${STATUS_TEXT_CLASS[v.knowledgeStatus]}`}>
                      {v.knowledgeStatus}
                    </span>
                  </div>
                  <p className="font-semibold text-[var(--app-accent)]">{v.serviceScope}</p>
                  <p className="text-[var(--app-muted)] leading-relaxed">{v.constraints}</p>
                  <p className="text-[11px] text-[var(--app-muted)] border-t border-[var(--app-border)] pt-1.5">
                    {v.verificationNote}
                  </p>
                </button>
              ))}
            </div>
          </div>
            </>
          )}

          {subTab === 'features' && (
            <>
          {/* 18 Features + 7-Layer Review */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 card-2027 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  قائمة المزايا الـ 18 لـ 4B (متطلبات مرجعية — ليست كلها مثبتة في الإنتاج)
                </h3>
                <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  ميزة تعدد المحطات Add Stop مدمجة بالكامل
                </span>
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-[var(--app-border)] text-xs">
                {FOURB_FEATURES_18.map((f) => (
                  <div key={f.id} className="px-4 py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-[var(--app-text)]">
                        <span className="font-mono text-[var(--app-muted)] ml-1.5">#{f.id}</span>
                        {f.name}
                      </p>
                      <p className="text-[var(--app-muted)] mt-0.5">{f.scope}</p>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--app-muted)] shrink-0">
                      {f.statusNote}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 card-2027 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  منهجية المراجعة ذات الطبقات الـ 7 للتطبيقات
                </h3>
              </div>
              <div className="divide-y divide-[var(--app-border)] text-xs">
                {APP_REVIEW_7_LAYERS.map((layer) => (
                  <div key={layer.layerNumber} className="px-4 py-2.5 space-y-0.5">
                    <span className="font-bold text-[var(--app-text)] font-mono">
                      {layer.layerNumber}. {layer.name}
                    </span>
                    <p className="text-[var(--app-muted)]">{layer.arabicFocus}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Captain Track Inside Unified 4B */}
          <div className="card-2027 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                شق الكابتن داخل برنامج 4B الموحد — الوحدات الـ 10 الحرجة
              </h3>
              <span className="text-xs font-semibold text-[var(--app-accent)]">
                باقة الكابتن المربوطة مباشرة بمنظومة 4B
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {CAPTAIN_APP_SPECS.map((c) => (
                <div
                  key={c.id}
                  className={`p-3 rounded-lg border border-[var(--app-border)] border-r-4 ${STATUS_BORDER_CLASS[c.governanceStatus]} bg-[var(--app-surface-2)]/50`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--app-text)]">
                      <span className="font-mono text-[var(--app-muted)] ml-1">#{c.id}</span>
                      {c.module}
                    </span>
                    <span className={`font-bold shrink-0 ${STATUS_TEXT_CLASS[c.governanceStatus]}`}>
                      {c.governanceStatus}
                    </span>
                  </div>
                  <p className="text-[var(--app-muted)] mt-1">{c.detail}</p>
                </div>
              ))}
            </div>
          </div>
            </>
          )}

          {subTab === 'delivery' && (
            <>
          {/* M1-M5 Table */}
          <div className="card-2027 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)]">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                خطة تسليم قيمة تك المرحلية (7 أسابيع · M1 حتى M5)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                  <tr>
                    <th className="py-2.5 px-4 text-right">المرحلة</th>
                    <th className="py-2.5 px-4 text-right">العنوان والمخرجات</th>
                    <th className="py-2.5 px-4 text-right">التاريخ المستهدف</th>
                    <th className="py-2.5 px-4 text-right">الإنجاز</th>
                    <th className="py-2.5 px-4 text-right">الاعتماد</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)] text-xs">
                  {MESHAWIR_MILESTONES.map((m, idx) => (
                    <tr
                      key={m.id}
                      onClick={() =>
                        setInspector({
                          title: `${m.phase_code} — ${m.title}`,
                          subtitle: `المستهدف: ${m.target_date}`,
                          statusLabel: `${m.completion_percentage}%`,
                          statusTone: m.completion_percentage >= 80 ? 'ok' : 'warn',
                          fields: [
                            { label: 'التاريخ المستهدف', value: m.target_date, dir: 'ltr' },
                            { label: 'الاعتماد', value: m.sign_off_by },
                            { label: 'ملخص المخرجات', value: m.deliverables_summary, fullWidth: true },
                          ],
                        })
                      }
                      className={`cursor-pointer hover:bg-[var(--app-surface-2)] ${
                        idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-[var(--app-text)] whitespace-nowrap">
                        {m.phase_code}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-[var(--app-text)]">{m.title}</p>
                        <p className="text-[var(--app-muted)] mt-0.5">{m.deliverables_summary}</p>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[var(--app-muted)] whitespace-nowrap" dir="ltr">
                        {m.target_date}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-[var(--app-accent)]">
                        {m.completion_percentage}%
                      </td>
                      <td className="py-3 px-4 text-[var(--app-text)]">{m.sign_off_by}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4B / GoRide Technical Handover + 5 Critical Bugs + WE F5 WAF */}
          <div className="card-2027 p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
              <div className="flex items-center gap-2">
                <Bug className="w-4 h-4 text-red-600 dark:text-red-400" />
                <div>
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    التسليم التقني لمنظومة 4B / GoRide وثغرات ما قبل الإطلاق الحرجة (5 أخطاء)
                  </h3>
                  <p className="text-[11px] text-[var(--app-muted)] mt-0.5 font-mono" dir="ltr">
                    {FOURB_GORIDE_TECHNICAL_HANDOVER.packageIds.join(' · ')} · Brand {FOURB_GORIDE_TECHNICAL_HANDOVER.brandHex}
                  </p>
                </div>
              </div>
              <span className="font-mono font-bold text-red-600 dark:text-red-400">فحص الإنتاج والأمان الإلزامي</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1">
                  <p className="font-bold text-[var(--app-text)]">المكدس البرمجي وأوامر التشغيل الفعلية:</p>
                  <p className="font-mono text-[11px] text-[var(--app-accent)]" dir="ltr">
                    {FOURB_GORIDE_TECHNICAL_HANDOVER.stack}
                  </p>
                  <p className="font-mono text-[11px] text-[var(--app-muted)]" dir="ltr">
                    {FOURB_GORIDE_TECHNICAL_HANDOVER.apkRelease}
                  </p>
                  <ul className="space-y-1 pt-1 font-mono text-[11px] text-[var(--app-text)]" dir="ltr">
                    {FOURB_GORIDE_TECHNICAL_HANDOVER.processCommands.map((cmd) => (
                      <li key={cmd} className="bg-[var(--app-surface)] px-2 py-1 rounded border border-[var(--app-border)]">
                        {cmd}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[var(--app-text)]">
                  <strong className="text-amber-700 dark:text-amber-300 block mb-1">قاعدة العزل التقني الصارمة:</strong>
                  {FOURB_GORIDE_TECHNICAL_HANDOVER.strictIsolationRule}
                </div>

                <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1">
                  <p className="font-bold text-[var(--app-text)] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>مواصفات جدار حماية WE F5 WAF ({FOURB_GORIDE_TECHNICAL_HANDOVER.weF5WafSpec.virtualServer}):</span>
                  </p>
                  <p className="font-mono text-[11px] text-[var(--app-muted)]" dir="ltr">
                    {FOURB_GORIDE_TECHNICAL_HANDOVER.weF5WafSpec.ports} · {FOURB_GORIDE_TECHNICAL_HANDOVER.weF5WafSpec.concurrency}
                  </p>
                  <p className="text-[var(--app-text)]">{FOURB_GORIDE_TECHNICAL_HANDOVER.weF5WafSpec.websocketRule}</p>
                  <p className="text-[var(--app-muted)]">{FOURB_GORIDE_TECHNICAL_HANDOVER.weF5WafSpec.uploadLimit}</p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-bold text-red-600 dark:text-red-400">الأخطاء الحرجة الخمسة المكتشفة قبل الإطلاق:</p>
                {FOURB_GORIDE_TECHNICAL_HANDOVER.criticalBugs5.map((bug) => (
                  <div
                    key={bug.id}
                    className="p-3 rounded-lg border border-red-500/30 bg-red-500/5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--app-text)]">{bug.title}</span>
                      <span className="font-bold text-red-600 dark:text-red-400 shrink-0">{bug.severity}</span>
                    </div>
                    <p className="text-[var(--app-muted)]">{bug.detail}</p>
                    <p className="text-emerald-700 dark:text-emerald-300 font-semibold">الإجراء: {bug.remediation}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
            </>
          )}

          {subTab === 'b2b' && (
            <>
          {/* 4B Prepaid Trips (B2B Corporate Rides) */}
          <div className="card-2027 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ticket className="w-4 h-4 text-[var(--app-accent)]" />
                <div>
                  <h3 className="text-base font-bold text-[var(--app-text)]">
                    {FOURB_PREPAID_TRIPS_DATA.workingName}
                  </h3>
                  <p className="text-xs text-[var(--app-muted)]">
                    المسودة السابقة: {FOURB_PREPAID_TRIPS_DATA.draftName}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400">قيد التنفيذ · يحتاج تحقق تعاقدي</span>
            </div>

            <p className="text-xs text-[var(--app-text)] bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg p-3 leading-relaxed">
              <strong>توضيح النطاق التجاري: </strong>
              {FOURB_PREPAID_TRIPS_DATA.domainClarification}
            </p>

            {canViewCosts ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-3 text-xs">
                  <h4 className="text-sm font-bold text-[var(--app-text)]">
                    محاكي الفصل المحاسبي السبعي لـ 4B Prepaid Trips (استرشادي)
                  </h4>
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="b2b-budget" className="block font-semibold text-[var(--app-muted)] mb-1">القيمة المباعة مسبقاً (ج.م)</label>
                      <input
                        id="b2b-budget"
                        type="number"
                        min={1000}
                        step={5000}
                        value={b2bBudget}
                        onChange={(e) => setB2bBudget(Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] rounded-lg font-mono tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="b2b-coupons" className="block font-semibold text-[var(--app-muted)] mb-1">عدد الكوبونات</label>
                        <input
                          id="b2b-coupons"
                          type="number"
                          min={1}
                          value={b2bCoupons}
                          onChange={(e) => setB2bCoupons(Number(e.target.value) || 1)}
                          className="w-full px-3 py-1.5 border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] rounded-lg font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <span className="block font-semibold text-[var(--app-muted)] mb-1">متوسط سقف الكوبون</span>
                        <div className="px-3 py-1.5 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] font-mono tabular-nums font-bold text-[var(--app-text)]">
                          {b2bCalc.maxPerCoupon.toFixed(0)} ج.م
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label htmlFor="b2b-issuance" className="block font-semibold text-[var(--app-muted)] mb-1">رسوم إصدار %</label>
                        <input
                          id="b2b-issuance"
                          type="number"
                          min={0}
                          max={40}
                          value={b2bIssuancePct}
                          onChange={(e) => setB2bIssuancePct(Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-1.5 border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] rounded-lg font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="b2b-discount" className="block font-semibold text-[var(--app-muted)] mb-1">خصم من 4B %</label>
                        <input
                          id="b2b-discount"
                          type="number"
                          min={0}
                          max={30}
                          value={b2b4bDiscountPct}
                          onChange={(e) => setB2b4bDiscountPct(Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-1.5 border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] rounded-lg font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="b2b-redeem" className="block font-semibold text-[var(--app-muted)] mb-1">نسبة استخدام %</label>
                        <input
                          id="b2b-redeem"
                          type="number"
                          min={0}
                          max={100}
                          value={b2bRedeemPct}
                          onChange={(e) => setB2bRedeemPct(Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-1.5 border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] rounded-lg font-mono tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[var(--app-border)] pt-3 grid grid-cols-2 gap-2 font-mono tabular-nums">
                    <div className="p-2.5 rounded bg-[var(--app-surface)] border border-[var(--app-border)]">
                      <span className="text-[var(--app-muted)] block font-sans">1. القيمة المباعة</span>
                      <strong className="text-[var(--app-text)]">{b2bCalc.soldValue.toLocaleString('en-US')} ج.م</strong>
                    </div>
                    <div className="p-2.5 rounded bg-[var(--app-surface)] border border-[var(--app-border)]">
                      <span className="text-[var(--app-muted)] block font-sans">4. مستحقات الكباتن</span>
                      <strong className="text-[var(--app-text)]">{b2bCalc.captainDues.toLocaleString('en-US')} ج.م</strong>
                    </div>
                    <div className="p-2.5 rounded bg-[var(--app-surface)] border border-[var(--app-border)]">
                      <span className="text-[var(--app-muted)] block font-sans">5. رسوم الإصدار</span>
                      <strong className="text-[var(--app-accent)]">{b2bCalc.issuanceFees.toLocaleString('en-US')} ج.م</strong>
                    </div>
                    <div className="p-2.5 rounded bg-[var(--app-surface)] border border-[var(--app-border)]">
                      <span className="text-[var(--app-muted)] block font-sans">7. غير المستخدم</span>
                      <strong className="text-amber-600 dark:text-amber-400">{b2bCalc.unusedBalance.toLocaleString('en-US')} ج.م</strong>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 p-4 rounded-xl border border-[var(--app-border)] space-y-3 text-xs">
                  <h4 className="text-sm font-bold text-[var(--app-text)]">
                    البنود المحاسبية الـ 7 المفصولة إلزامياً + أمثلة استرشادية
                  </h4>
                  <div className="divide-y divide-[var(--app-border)]">
                    {FOURB_PREPAID_TRIPS_DATA.accountingMetrics7.map((m) => (
                      <div key={m.key} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <span className="font-bold text-[var(--app-text)]">{m.label}</span>
                        <span className="text-[var(--app-muted)]">{m.rule}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 text-xs text-[var(--app-muted)] flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>المحاكي المالي والتسعير التفصيلي لباقات 4B Prepaid Trips مقصور على صلاحية الاطلاع على التكاليف.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
              {FOURB_PREPAID_TRIPS_DATA.dashboardControls9.map((ctrl) => (
                <div key={ctrl} className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 text-[var(--app-text)]">
                  {ctrl}
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/35 space-y-3 text-xs">
              <h4 className="text-sm font-bold text-[var(--app-text)]">
                {FOURB_PREPAID_TRIPS_DATA.b2bSalesPlaybook.title}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] space-y-1">
                  <p className="font-bold text-[var(--app-accent)] mb-1">القطاعات الـ 8 المستهدفة:</p>
                  <ul className="space-y-1 text-[var(--app-muted)]">
                    {FOURB_PREPAID_TRIPS_DATA.b2bSalesPlaybook.sectors8.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] space-y-1">
                  <p className="font-bold text-[var(--app-accent)] mb-1">خطة الإطلاق (30 يوماً):</p>
                  <ul className="space-y-1 text-[var(--app-muted)]">
                    {FOURB_PREPAID_TRIPS_DATA.b2bSalesPlaybook.rollout30Day.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] space-y-1">
                  <p className="font-bold text-[var(--app-accent)] mb-1">مؤشرات الأداء (6 KPIs):</p>
                  <ul className="space-y-1 text-[var(--app-muted)]">
                    {FOURB_PREPAID_TRIPS_DATA.b2bSalesPlaybook.kpis6.map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
            </>
          )}
        </div>
      )}

      {/* SECTION: WIKALA & DARO (DEFERRED) */}
      {sectionMode === 'wikala-daro' && (
        <div className="space-y-6">
          <div className="card-2027 p-4 text-xs text-[var(--app-text)] border-r-4 border-r-amber-500">
            <strong>حالة المنصتين: </strong>
            كل من <strong>DARO</strong> و<strong>WIKALA</strong> مؤجلان رسمياً لحين استلام وتشغيل <strong>4B الموحد</strong> بالكامل في الإنتاج؛ وتُعرض هنا المواصفات والتدقيقات المرجعية المعتمدة دون فريق تشغيل مستقل حالياً.
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card-2027 p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    DARO — تدقيق Figma الفعلي ({DARO_FIGMA_AUDIT.auditDate}) · مؤجل لما بعد 4B
                  </h3>
                  <p className="text-[var(--app-muted)] mt-0.5">{DARO_FIGMA_AUDIT.targetAudience}</p>
                </div>
                <a
                  href={DARO_FIGMA_AUDIT.figmaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--app-accent)] hover:underline font-mono shrink-0"
                >
                  <span>node-id=3214-2</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1">
                <p className="font-semibold text-[var(--app-text)]">{DARO_FIGMA_AUDIT.flightConstraint}</p>
                <p className="text-amber-600 dark:text-amber-400 font-semibold">{DARO_FIGMA_AUDIT.autoAnalysisNote}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DARO_FIGMA_AUDIT.categories6.map((cat) => (
                  <div key={cat.id} className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/40">
                    <p className="font-bold text-[var(--app-text)]">{cat.title}</p>
                    <p className="text-[var(--app-muted)] mt-0.5">{cat.details}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="font-bold text-[var(--app-text)] mb-1.5">الأدوار المنطقية الـ 5:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-[var(--app-text)]">
                  {DARO_FIGMA_AUDIT.logicalRoles5.map((r) => (
                    <div key={r} className="px-2 py-1 border border-[var(--app-border)] rounded bg-[var(--app-surface-2)]">
                      {r}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="font-bold text-red-600 dark:text-red-400 mb-1.5">
                  المشاكل والعيوب الـ 8 المكتشفة في مراجعة Figma:
                </p>
                <ul className="space-y-1 divide-y divide-[var(--app-border)]">
                  {DARO_FIGMA_AUDIT.defects8.map((d) => (
                    <li key={d.id} className="pt-1.5 flex items-start justify-between gap-2">
                      <span className="text-[var(--app-text)]">
                        <strong className="font-mono ml-1">#{d.id}</strong>
                        {d.title}
                      </span>
                      <span className="font-semibold text-red-600 dark:text-red-400 shrink-0">{d.severity}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="card-2027 p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    WIKALA — سوق وكالة الإلكتروني (Marketplace) · مؤجل لما بعد 4B
                  </h3>
                  <p className="text-[var(--app-muted)] mt-0.5">{WEKALA_SPECS.summary}</p>
                </div>
                <span className="font-bold text-[var(--app-muted)] shrink-0">مؤجل</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[var(--app-text)] space-y-1">
                <p>{WEKALA_SPECS.deferralRule}</p>
                <p className="text-red-600 dark:text-red-400 font-semibold">{WEKALA_SPECS.commissionNote}</p>
              </div>
              <div className="space-y-2">
                {WEKALA_SPECS.modules5.map((mod) => (
                  <div key={mod.id} className="p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/50">
                    <p className="font-bold text-[var(--app-text)]">{mod.name}</p>
                    <p className="text-[var(--app-muted)] mt-0.5">{mod.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: INFRASTRUCTURE & SERVICES */}
      {sectionMode === 'infra' && (
        <div className="space-y-6">
          <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-xl border border-[var(--app-border)] w-fit max-w-full overflow-x-auto">
            {[
              { id: 'facility', label: `المقر والأجهزة (${MESHAWIR_HARDWARE.length})` },
              { id: 'network', label: 'الشبكات وGPS وFirebase' },
              { id: 'cctv-voip', label: 'الكاميرات (16) والسنترال' },
              { id: 'portals', label: `الـ 20 بوابة والخدمات (${EXTERNAL_SERVICES_17.length})` },
              { id: 'backup-sla', label: 'النسخ الاحتياطي وSLA' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-[var(--app-accent)] text-white shadow-xs'
                    : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 10 Maadi Facility Zones */}
          {subTab === 'facility' && (
          <div className="card-2027 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)]">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                المناطق المعمارية لمقر المعادي (25.91م × 20.94م · 10 مناطق)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                  <tr>
                    <th className="py-2.5 px-4 text-right">المنطقة / الغرفة</th>
                    <th className="py-2.5 px-4 text-right">التخصيص</th>
                    <th className="py-2.5 px-4 text-right">الأبعاد</th>
                    <th className="py-2.5 px-4 text-right">مخارج شبكة</th>
                    <th className="py-2.5 px-4 text-right">كاميرات</th>
                    <th className="py-2.5 px-4 text-right">المسؤولون</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)] text-xs">
                  {MESHAWIR_FACILITY_ZONES.map((z, idx) => (
                    <tr
                      key={z.id}
                      onClick={() =>
                        setInspector({
                          title: z.zone_name,
                          subtitle: z.allocated_purpose,
                          fields: [
                            { label: 'الأبعاد', value: z.dimensions_text },
                            { label: 'المسؤولون', value: z.assigned_staff },
                            { label: 'مخارج شبكة Cat6', value: String(z.workstation_ports_count) },
                            { label: 'عدد الكاميرات', value: String(z.cctv_cameras_count) },
                          ],
                        })
                      }
                      className={`cursor-pointer hover:bg-[var(--app-surface-2)] ${
                        idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4 font-bold text-[var(--app-text)]">{z.zone_name}</td>
                      <td className="py-2.5 px-4 text-[var(--app-muted)]">{z.allocated_purpose}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-[var(--app-muted)]">{z.dimensions_text}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-[var(--app-accent)]">
                        {z.workstation_ports_count}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-purple-600 dark:text-purple-400">
                        {z.cctv_cameras_count}
                      </td>
                      <td className="py-2.5 px-4 text-[var(--app-text)]">{z.assigned_staff}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* Static IP, WireGuard VPN + Grandstream Wave + ISO + R730 */}
          {subTab === 'network' && (
          <div className="card-2027 p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                تحديثات الشبكة والأمان والعمل عن بُعد (Static Public IP + WireGuard + Wave)
              </h3>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">قرار 25 نوفمبر 2026</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg border border-[var(--app-border)] border-r-4 border-r-emerald-600 space-y-1">
                <div className="flex items-center justify-between">
                  <strong className="text-[var(--app-text)]">شراء Static Public IP للمقر</strong>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{NETWORK_VPN_WAVE_SPEC.staticIpStatus}</span>
                </div>
                <p className="text-[var(--app-muted)]">{NETWORK_VPN_WAVE_SPEC.staticPublicIpDecision}</p>
              </div>
              <div className="p-3.5 rounded-lg border border-[var(--app-border)] border-r-4 border-r-blue-600 space-y-1">
                <div className="flex items-center justify-between">
                  <strong className="text-[var(--app-text)]">{NETWORK_VPN_WAVE_SPEC.remoteWorkPlanTitle}</strong>
                  <span className="font-bold text-blue-600 dark:text-blue-400">{NETWORK_VPN_WAVE_SPEC.remoteWorkStatus}</span>
                </div>
                <p className="text-[var(--app-muted)]">{NETWORK_VPN_WAVE_SPEC.concurrentUsersTarget}</p>
                <p className="text-[var(--app-text)] font-semibold">{NETWORK_VPN_WAVE_SPEC.waveSecurityRule}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1">
                <strong className="text-[var(--app-text)]">خطوات تهيئة WireGuard على ER8411:</strong>
                <ul className="space-y-1 text-[var(--app-muted)] pt-1">
                  {NETWORK_VPN_WAVE_SPEC.checklistSteps.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/5 text-[var(--app-text)]">
                  <strong className="text-red-600 dark:text-red-400 block mb-0.5">تنبيه شهادة ISO 27001 وFortiGate:</strong>
                  {NETWORK_VPN_WAVE_SPEC.isoSecurityNote}
                </div>
                <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 text-[var(--app-text)]">
                  <strong className="text-amber-600 dark:text-amber-400 block mb-0.5">تمييز الجرد التاريخي (Dell R730 vs R640):</strong>
                  {NETWORK_VPN_WAVE_SPEC.historicalLegacyServerNote}
                </div>
              </div>
            </div>
          </div>
          )}

          {/* GPS Test 01 + Firebase */}
          {subTab === 'network' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="card-2027 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" />
                  <h3 className="text-sm font-bold text-[var(--app-text)]">{GPS_SECURITY_TEST_01.id}</h3>
                </div>
                <span className="font-bold text-red-600 dark:text-red-400">يحتاج تحققاً ميدانياً</span>
              </div>
              <p className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-[var(--app-text)] font-semibold leading-relaxed">
                {GPS_SECURITY_TEST_01.disclaimer23Nov}
              </p>
              <div className="space-y-1 max-h-60 overflow-y-auto divide-y divide-[var(--app-border)]">
                {GPS_SECURITY_TEST_01.checks9.map((c) => (
                  <div key={c.id} className="pt-1.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--app-text)]">
                      <span className="font-mono text-[var(--app-muted)] ml-1">#{c.id}</span>
                      {c.check}
                    </span>
                    <span className="text-[var(--app-muted)]">{c.target}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-2027 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[var(--app-accent)]" />
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    فحص Firebase &amp; إشعارات الدفع (Android + iOS APNs .p8)
                  </h3>
                </div>
                <span className="font-bold text-blue-600 dark:text-blue-400">قيد التنفيذ</span>
              </div>
              <div className="p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] space-y-1">
                <p className="font-bold text-[var(--app-text)]">أولاً: متطلبات Android (FCM OAuth2 V1):</p>
                <ul className="space-y-1 text-[var(--app-muted)] list-disc list-inside">
                  {FIREBASE_IOS_CHECKLIST.android.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 space-y-1">
                <p className="font-bold text-[var(--app-text)]">ثانياً: متطلبات iOS وملف APNs .p8:</p>
                <ul className="space-y-1 text-[var(--app-muted)] list-disc list-inside">
                  {FIREBASE_IOS_CHECKLIST.ios.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          )}

          {/* 17 External Services Matrix */}
          {subTab === 'portals' && (
          <div className="card-2027 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)]">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                مصفوفة الخدمات والتكاملات الخارجية الـ 17
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                  <tr>
                    <th className="py-2.5 px-4 text-right">الخدمة</th>
                    <th className="py-2.5 px-4 text-right">الدور بالمنظومة</th>
                    <th className="py-2.5 px-4 text-right">الحالة الحقيقية</th>
                    <th className="py-2.5 px-4 text-right">ملاحظات الحوكمة والتشغيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)] text-xs">
                  {EXTERNAL_SERVICES_17.filter(
                    (s) =>
                      (statusFilter === 'all' || s.knowledgeStatus === statusFilter) &&
                      (!q || s.name.toLowerCase().includes(q) || s.notes.toLowerCase().includes(q))
                  ).map((srv, idx) => (
                    <tr
                      key={srv.id}
                      className={idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''}
                    >
                      <td className="py-2.5 px-4 font-bold text-[var(--app-text)]">{srv.name}</td>
                      <td className="py-2.5 px-4 text-[var(--app-muted)]">{srv.role}</td>
                      <td className={`py-2.5 px-4 font-bold whitespace-nowrap ${STATUS_TEXT_CLASS[srv.knowledgeStatus]}`}>
                        {srv.knowledgeStatus}
                      </td>
                      <td className="py-2.5 px-4 text-[var(--app-text)]">{srv.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* 4 Live Telecom & Fiber Circuits */}
          {subTab === 'network' && (
          <div className="card-2027 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center gap-2">
              <Network className="w-4 h-4 text-[var(--app-accent)]" />
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                دوائر الاتصالات والإنترنت الحية بمقر المعادي
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                  <tr>
                    <th className="py-2.5 px-4 text-right">المرجع</th>
                    <th className="py-2.5 px-4 text-right">الخدمة والمسار</th>
                    <th className="py-2.5 px-4 text-right">البوابة / IP</th>
                    {canViewCosts && <th className="py-2.5 px-4 text-right">التكلفة الشهرية</th>}
                    <th className="py-2.5 px-4 text-right">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)] text-xs">
                  {MESHAWIR_LEASED_LINES.map((l, idx) => (
                    <tr
                      key={l.id}
                      className={idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''}
                    >
                      <td className="py-2.5 px-4 font-mono font-bold text-[var(--app-text)]" dir="ltr">
                        {l.circuit_reference}
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-bold text-[var(--app-text)]">{l.service_type}</p>
                        <p className="text-[var(--app-muted)]">{l.destination_endpoint}</p>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[var(--app-muted)]" dir="ltr">
                        {l.primary_gateway_ip}
                      </td>
                      {canViewCosts && (
                        <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-[var(--app-text)]">
                          {l.monthly_cost_egp.toLocaleString('en-US')} ج.م
                        </td>
                      )}
                      <td className="py-2.5 px-4 text-emerald-600 dark:text-emerald-400 font-semibold">{l.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* Hardware Inventory */}
          {subTab === 'facility' && (
          <div className="card-2027 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Cpu className="w-4 h-4 text-[var(--app-accent)]" />
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                سجل الأجهزة والعتاد المورد بمقر المعادي ({MESHAWIR_HARDWARE.length} أصول)
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MESHAWIR_HARDWARE.map((hw) => (
                <button
                  key={hw.id}
                  type="button"
                  onClick={() =>
                    setInspector({
                      title: hw.name,
                      subtitle: hw.role,
                      statusLabel: hw.status,
                      statusTone: 'ok',
                      fields: [
                        { label: 'الموقع', value: hw.location },
                        { label: 'مرجع الفاتورة', value: hw.invoice_ref },
                        { label: 'المواصفات الفنية', value: hw.specs, fullWidth: true },
                      ],
                    })
                  }
                  className="card-2027-interactive p-3.5 text-right cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <h4 className="text-xs font-bold text-[var(--app-text)]">{hw.name}</h4>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{hw.status}</span>
                  </div>
                  <p className="text-xs text-[var(--app-accent)] font-semibold mt-0.5">{hw.role}</p>
                  <p className="text-[11px] text-[var(--app-muted)] mt-1">{hw.specs}</p>
                  <p className="text-[11px] font-mono text-[var(--app-muted)] mt-1">
                    {hw.location} · {hw.invoice_ref}
                  </p>
                </button>
              ))}
            </div>
          </div>
          )}

          {/* 16 CCTV + Sector VoIP */}
          {subTab === 'cctv-voip' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card-2027 overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center gap-2">
                <Camera className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  كاميرات Hikvision 5MP (16 كاميرا · منها 4 صوتية)
                </h3>
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-[var(--app-border)] text-xs">
                {MESHAWIR_CCTV_CAMERAS.map((c) => (
                  <div key={c.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[var(--app-text)]">
                        CH{c.nvr_channel} — {c.location_in_office}
                      </p>
                      <p className="text-[11px] text-[var(--app-muted)]">
                        {c.model} · منفذ سيسكو Gi1/0/{c.switch_port}
                        {c.has_audio_mic ? ' · صوت + صورة' : ''}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-purple-600 dark:text-purple-400 font-bold" dir="ltr">
                      {c.ip_address}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-2027 overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    تحويلات سنترال Grandstream 604A ({MESHAWIR_VOIP_EXTENSIONS.length} جهات اتصال نشطة · نظام القطاعات 1xx–7xx)
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  FXO-1: 0225177224
                </span>
              </div>
              <div className="px-4 py-2.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)]/40 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                {PBX_SECTOR_PLAN.map((sec) => (
                  <div key={sec.sectorRange} className="flex items-center justify-between gap-2 px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)]">
                    <span className="font-bold text-[var(--app-text)]">{sec.sectorTitle}</span>
                    <span className="font-mono text-[var(--app-accent)]" dir="ltr">{sec.sectorRange}</span>
                  </div>
                ))}
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-[var(--app-border)] text-xs">
                {MESHAWIR_VOIP_EXTENSIONS.map((v) => (
                  <div key={v.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[var(--app-text)]">
                        تحويلة {v.extension_number} — {v.user_name}
                      </p>
                      <p className="text-[11px] text-[var(--app-muted)]">
                        {v.department} · {v.device_model} · Gi1/0/{v.switch_port}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-bold" dir="ltr">
                      {v.ip_address}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          )}

          {/* 20-Portal Vault */}
          {subTab === 'portals' && (
          <div className="card-2027 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                خزنة الوصول السريع للبوابات ومزودي الخدمات الرسميين ({MESHAWIR_PROVIDERS.length} بوابة)
              </h3>
              <span className="text-[11px] font-semibold text-[var(--app-accent)]">فتح الرابط الرسمي + نسخ المعرف</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
              {MESHAWIR_PROVIDERS.map((p) => {
                const isHttp = p.portal_url.startsWith('http');
                return (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 text-xs flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-[var(--app-text)]">{p.name}</h4>
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">{p.status}</span>
                      </div>
                      <p className="text-[var(--app-accent)] font-semibold">{p.category}</p>
                      {canViewCosts && <p className="text-[var(--app-muted)]">{p.cost_or_plan}</p>}
                      <p className="text-[11px] text-[var(--app-muted)]">المسؤول: {p.account_manager}</p>
                    </div>
                    <div className="pt-2 border-t border-[var(--app-border)] flex items-center justify-between gap-2">
                      {isHttp ? (
                        <a
                          href={p.portal_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--app-accent)] hover:underline font-semibold truncate"
                        >
                          <span>فتح البوابة</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-[11px] font-mono text-[var(--app-muted)] truncate" dir="ltr">
                          {p.portal_url}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyPortalUser(p.id, p.username)}
                        title={`نسخ: ${p.username}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] font-mono text-[10px] cursor-pointer shrink-0"
                      >
                        {copiedPortal === p.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span className="max-w-[110px] truncate" dir="ltr">
                              {p.username}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          )}

          {/* Backup Jobs & Disaster Recovery */}
          {subTab === 'backup-sla' && (
            <>
          <div className="card-2027 overflow-hidden space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  مهام النسخ الاحتياطي وخطط الطوارئ (Backup & Disaster Recovery Jobs)
                </h3>
              </div>
              <span className="text-xs font-mono text-[var(--app-muted)]">
                {backupJobs.length} مهام مجدولة
              </span>
            </div>

            {backupJobs.some((b) => b.last_status === 'never_run') && (
              <div className="p-3.5 rounded-xl border border-red-500/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                <div>
                  <strong className="block font-bold">تنبيه أمان تشغيلي عاجل:</strong>
                  توجد مهام نسخ احتياطي لم تعمل بعد (&quot;never_run&quot;)؛ يجب تشغيل وتأكيد السحب الآلي لقواعد البيانات ونسخ التخزين البارد فور استلام واستقرار بيئة الخوادم.
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {backupJobs.map((b) => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--app-text)]">{b.job_name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        b.last_status === 'never_run'
                          ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                          : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {b.last_status === 'never_run' ? 'لم ينفذ بعد (never_run)' : b.last_status}
                    </span>
                  </div>
                  <p className="text-[var(--app-muted)] text-[11px]">
                    الهدف: <strong className="text-[var(--app-text)]">{b.target_system}</strong> · الوجهة: {b.storage_location}
                  </p>
                  <p className="text-[11px] font-mono text-[var(--app-muted)]">
                    الجدولة: {b.schedule_cron} · الاحتفاظ: {b.retention_days} يوماً
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* SLA Agreements */}
          <div className="card-2027 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                اتفاقيات مستوى الخدمة الرسمية (SLA Agreements)
              </h3>
              <span className="text-xs text-[var(--app-muted)]">{slaAgreements.length} اتفاقيات موثقة</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                  <tr>
                    <th className="py-2.5 px-4 text-right">المزود والخدمة</th>
                    <th className="py-2.5 px-4 text-right">نسبة التوفر المستهدفة (Uptime)</th>
                    <th className="py-2.5 px-4 text-right">زمن الاستجابة للخلل</th>
                    <th className="py-2.5 px-4 text-right">آلية الدعم والمتابعة</th>
                    <th className="py-2.5 px-4 text-right">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)]">
                  {slaAgreements.map((sla) => (
                    <tr key={sla.id} className="hover:bg-[var(--app-surface-2)]/60">
                      <td className="py-2.5 px-4 font-bold text-[var(--app-text)]">
                        {sla.provider_name} — {sla.service_name}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
                        {sla.uptime_target_pct != null ? `${sla.uptime_target_pct}%` : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-[var(--app-muted)]">
                        {sla.response_target_minutes != null ? `${sla.response_target_minutes} دقيقة` : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-[var(--app-text)]">{sla.notes || sla.penalty_clause || 'دعم متواصل'}</td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400">
                          {sla.contract_ref || 'ساري'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
            </>
          )}
        </div>
      )}

      {/* SECTION: FINANCE (STRICTLY GATED BY canViewCosts) */}
      {sectionMode === 'finance' && (
        canViewCosts ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="card-2027 p-4">
                <span className="text-xs text-[var(--app-muted)]">فواتير العتاد المحلي بالمقر</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-[var(--app-text)] mt-1">
                  {etaTotals.localHw.toLocaleString('en-US')} ج.م
                </p>
              </div>
              <div className="card-2027 p-4">
                <span className="text-xs text-[var(--app-muted)]">إجمالي السجل (شامل عقود WE السنوية)</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-[var(--app-accent)] mt-1">
                  {etaTotals.grand.toLocaleString('en-US')} ج.م
                </p>
              </div>
              <div className="card-2027 p-4">
                <span className="text-xs text-[var(--app-muted)]">فواتير ضريبية موثقة ETA</span>
                <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                  {etaTotals.etaCount} / {MESHAWIR_QUOTATIONS.length}
                </p>
              </div>
            </div>

            <div className="card-2027 p-3.5 text-xs text-[var(--app-text)] border-r-4 border-r-blue-500 bg-blue-500/5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong>حالة أرشفة الفواتير: </strong>
                كافة فواتير التوريدات والعتاد والخدمات في وضع <strong>&quot;قيد التسليم&quot;</strong> لأرشفتها الخاصة من قبل مسؤول التكنولوجيا (سامح ياسين)، بانتظار تسليمها رسمياً لمدير المالية (هاني) ومحاسب المراجعة (أشرف) للمراجعة والاعتماد النهائي.
              </div>
              <button
                type="button"
                onClick={handleExportFinanceXlsx}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>تصدير Excel (.xlsx)</span>
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-xl border border-[var(--app-border)] w-fit max-w-full overflow-x-auto">
              {[
                { id: 'invoices', label: `الفواتير وعقود WE (${MESHAWIR_QUOTATIONS.length})` },
                { id: 'ledger', label: `الدفتر العام والتسويات (${ledgerEntries.length})` },
                { id: 'payments', label: `الدفعات والموردون (${suppliers.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    subTab === tab.id
                      ? 'bg-[var(--app-accent)] text-white shadow-xs'
                      : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {subTab === 'invoices' && (
              <>
            <div className="card-2027 overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold text-[var(--app-text)]">فواتير المشتريات والضرائب ETA ({MESHAWIR_QUOTATIONS.length})</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                    <tr>
                      <th className="py-3 px-4 text-right">رقم المرجع</th>
                      <th className="py-3 px-4 text-right">البيان والبنود</th>
                      <th className="py-3 px-4 text-right">التاريخ</th>
                      <th className="py-3 px-4 text-right">الإجمالي (ج.م)</th>
                      <th className="py-3 px-4 text-right">رقم الضرائب ETA UUID</th>
                      <th className="py-3 px-4 text-right">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)] text-xs">
                    {MESHAWIR_QUOTATIONS.map((inv, idx) => (
                      <tr
                        key={inv.id}
                        onClick={() =>
                          setInspector({
                            title: `${inv.quote_number} — ${inv.title}`,
                            subtitle: inv.submission_date,
                            statusLabel: 'قيد التسليم',
                            statusTone: 'warn',
                            fields: [
                              { label: 'رقم المرجع', value: inv.quote_number, dir: 'ltr' },
                              { label: 'التاريخ', value: inv.submission_date, dir: 'ltr' },
                              { label: 'الإجمالي', value: `${inv.total_egp.toLocaleString('en-US')} ج.م` },
                              { label: 'ETA UUID', value: inv.eta_uuid || '—', dir: 'ltr' },
                              { label: 'البيان الكامل', value: inv.title, fullWidth: true },
                              { label: 'حالة التسليم', value: 'قيد التسليم (أرشفة سامح ياسين قبل تسليم المالية)' },
                            ],
                          })
                        }
                        className={`cursor-pointer hover:bg-[var(--app-surface-2)] ${
                          idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-[var(--app-text)]" dir="ltr">
                          {inv.quote_number}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[var(--app-text)]">{inv.title}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[var(--app-muted)]" dir="ltr">
                          {inv.submission_date}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums font-bold text-[var(--app-text)]">
                          {inv.total_egp.toLocaleString('en-US')}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-[var(--app-muted)]" dir="ltr">
                          {inv.eta_uuid || '—'}
                        </td>
                        <td className="py-3 px-4 font-semibold text-amber-600 dark:text-amber-400">قيد التسليم</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* WE Cloud & Fiber PO Breakdown */}
            <div className="card-2027 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    التفصيل المالي لعقود WE: السحابة ({WE_CLOUD_AND_FIBER_BREAKDOWN.poCloudRef}) والفايبر ({WE_CLOUD_AND_FIBER_BREAKDOWN.poFiberRef})
                  </h3>
                  <p className="text-[11px] text-[var(--app-muted)] mt-0.5">
                    توصيف البنود الثمانية السنوية والربع سنوية + دوائر 4B بالمقر
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 font-mono tabular-nums text-xs">
                  <span className="font-bold text-[var(--app-accent)]">
                    السحابة: {WE_CLOUD_AND_FIBER_BREAKDOWN.poCloudAnnualEgp.toLocaleString('en-US')} ج.م/سنة
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    الفايبر: {WE_CLOUD_AND_FIBER_BREAKDOWN.poFiberAnnualEgp.toLocaleString('en-US')} ج.م/سنة
                  </span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                    <tr>
                      <th className="py-2.5 px-4 text-right">أمر التوريد PO</th>
                      <th className="py-2.5 px-4 text-right">البند</th>
                      <th className="py-2.5 px-4 text-right">المواصفات الفنية</th>
                      <th className="py-2.5 px-4 text-right">السنوي (ج.م)</th>
                      <th className="py-2.5 px-4 text-right">الربع سنوي (ج.م)</th>
                      <th className="py-2.5 px-4 text-right">ملاحظات التشغيل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)] text-xs">
                    {WE_CLOUD_AND_FIBER_BREAKDOWN.items.map((row, idx) => (
                      <tr key={row.id} className={idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''}>
                        <td className="py-2.5 px-4 font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                          {row.poNumber}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-[var(--app-text)]">{row.item}</td>
                        <td className="py-2.5 px-4 font-mono text-[var(--app-muted)]" dir="ltr">
                          {row.specs}
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-[var(--app-text)]">
                          {row.annualEgp.toLocaleString('en-US')}
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-[var(--app-accent)] font-semibold">
                          {row.quarterlyEgp.toLocaleString('en-US')}
                        </td>
                        <td className="py-2.5 px-4 text-[var(--app-muted)]">{row.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
              </>
            )}

            {/* General Ledger & Revenue/Expense Journal */}
            {subTab === 'ledger' && (
              <>
            <div className="card-2027 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[var(--app-accent)]" />
                  <div>
                    <h3 className="text-sm font-bold text-[var(--app-text)]">
                      دفتر القيود العام والإيرادات والمصروفات ({ledgerEntries.length} قيود)
                    </h3>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      متابعة القيود المحاسبية والأصول والمصروفات التشغيلية لكل تطبيق على حدة
                    </p>
                  </div>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setShowLedgerForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>{showLedgerForm ? 'إغلاق نموذج القيد' : 'إضافة قيد محاسبي'}</span>
                  </button>
                )}
              </div>

              {showLedgerForm && canEdit && (
                <form
                  onSubmit={handleSaveLedgerEntry}
                  className="p-4 border-b border-[var(--app-border)] bg-[var(--app-surface-2)]/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
                >
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">نوع القيد</label>
                    <select
                      value={glType}
                      onChange={(e) => setGlType(e.target.value as LedgerEntryItem['entryType'])}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                    >
                      <option value="مصروف">مصروف</option>
                      <option value="إيراد">إيراد</option>
                      <option value="تسوية">تسوية</option>
                      <option value="أصل">أصل</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">نطاق التطبيق</label>
                    <select
                      value={glApp}
                      onChange={(e) => setGlApp(e.target.value as LedgerEntryItem['appScope'])}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                    >
                      <option value="4B">4B</option>
                      <option value="WIKALA">WIKALA</option>
                      <option value="DARO">DARO</option>
                      <option value="مشترك">مشترك</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">اسم الحساب *</label>
                    <input
                      type="text"
                      required
                      value={glAccount}
                      onChange={(e) => setGlAccount(e.target.value)}
                      placeholder="مصروفات التشغيل / إيرادات اشتراكات..."
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">مرجع الفاتورة</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={glInvoiceRef}
                      onChange={(e) => setGlInvoiceRef(e.target.value)}
                      placeholder="ETA #..."
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">البيان التفصيلي *</label>
                    <input
                      type="text"
                      required
                      value={glDesc}
                      onChange={(e) => setGlDesc(e.target.value)}
                      placeholder="شرح القيد المحاسبي..."
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">مدين (ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      dir="ltr"
                      value={glDebit}
                      onChange={(e) => setGlDebit(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">دائن (ج.م)</label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        dir="ltr"
                        value={glCredit}
                        onChange={(e) => setGlCredit(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded bg-[var(--app-accent)] text-white font-semibold cursor-pointer"
                    >
                      حفظ
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                    <tr>
                      <th className="py-2.5 px-4 text-right">رقم القيد</th>
                      <th className="py-2.5 px-4 text-right">التاريخ</th>
                      <th className="py-2.5 px-4 text-right">النوع والنطاق</th>
                      <th className="py-2.5 px-4 text-right">الحساب والبيان</th>
                      <th className="py-2.5 px-4 text-right">مدين (ج.م)</th>
                      <th className="py-2.5 px-4 text-right">دائن (ج.م)</th>
                      <th className="py-2.5 px-4 text-right">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {ledgerEntries.map((gl) => (
                      <tr key={gl.id} className="hover:bg-[var(--app-surface-2)]/50">
                        <td className="py-2.5 px-4 font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                          {gl.entryNo}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[var(--app-muted)]" dir="ltr">
                          {gl.entryDate}
                        </td>
                        <td className="py-2.5 px-4 font-semibold">
                          {gl.entryType} · {gl.appScope}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-bold text-[var(--app-text)]">{gl.accountName}</div>
                          <div className="text-[11px] text-[var(--app-muted)]">{gl.description}</div>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums font-bold">
                          {gl.debitEgp > 0 ? gl.debitEgp.toLocaleString('en-US') : '—'}
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {gl.creditEgp > 0 ? gl.creditEgp.toLocaleString('en-US') : '—'}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-[var(--app-text)]">{gl.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Financial Director Operational Card: Subscriptions & Commissions */}
            <div className="card-2027 p-5 space-y-3 border-r-4 border-r-emerald-500 bg-emerald-500/5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] pb-2.5">
                <div className="flex items-center gap-2">
                  <Scale className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    لوحة متابعة مدير المالية (هاني) — الاشتراكات والعمولات والتسويات
                  </h3>
                </div>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  تطبيقات مشاوير الـ 3 (4B الموحد · وكالة · داره)
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] space-y-1">
                  <span className="font-bold text-[var(--app-text)]">متابعة اشتراكات الكباتن (4B)</span>
                  <p className="text-[var(--app-muted)]">
                    نموذج الاشتراكات الأسبوعية / الشهرية للكباتن وباقات الرحلات المدفوعة مقدماً، مع مراقبة التدفقات النقدية اللحظية للمحفظة.
                  </p>
                  <span className="inline-block text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    مستهدف: 3 باقات اشتراك (أسبوعي / شهري / سنوي)
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] space-y-1">
                  <span className="font-bold text-[var(--app-text)]">تسوية العمولات ومستحقات الشركاء</span>
                  <p className="text-[var(--app-muted)]">
                    تتبع نسب عمولة المنصة (15% - 20%) واقتطاعات الدفع الإلكتروني (Paymob/Fawry) وجدولة التسويات البنكية الأسبوعية مع السائقين.
                  </p>
                  <span className="inline-block text-[11px] font-bold text-blue-700 dark:text-blue-300">
                    تكامل المحافظ البنكية الآلي
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] space-y-1">
                  <span className="font-bold text-[var(--app-text)]">الرقابة المالية والموازنة التشغيلية</span>
                  <p className="text-[var(--app-muted)]">
                    ربط تكاليف السيرفرات وشبكة WE وخطوط الفايبر بموازنة كل تطبيق على حدة، وضمان استقلالية الذمة المالية بين التطبيقات الثلاثة.
                  </p>
                  <span className="inline-block text-[11px] font-bold text-purple-700 dark:text-purple-300">
                    المراجعة الدورية مع محاسب المراجعة
                  </span>
                </div>
              </div>
            </div>
              </>
            )}

            {/* Payment Schedule (WE Fiber & Cloud Quarterly) */}
            {subTab === 'payments' && (
              <>
            <div className="card-2027 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[var(--app-accent)]" />
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    جدول الدفعات المجدولة والالتزامات الدورية (Payment Schedule)
                  </h3>
                </div>
                <span className="text-xs text-[var(--app-muted)]">
                  {paymentSchedule.length} التزامات ربع سنوية وسنوية
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                    <tr>
                      <th className="py-2.5 px-4 text-right">البند والجهة</th>
                      <th className="py-2.5 px-4 text-right">الفئة</th>
                      <th className="py-2.5 px-4 text-right">المبلغ ربع السنوي (ج.م)</th>
                      <th className="py-2.5 px-4 text-right">المبلغ السنوي (ج.م)</th>
                      <th className="py-2.5 px-4 text-right">تاريخ الاستحقاق القادم</th>
                      <th className="py-2.5 px-4 text-right">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {paymentSchedule.map((p) => (
                      <tr key={p.id} className="hover:bg-[var(--app-surface-2)]/60">
                        <td className="py-2.5 px-4 font-bold text-[var(--app-text)]">{p.title}</td>
                        <td className="py-2.5 px-4 text-[var(--app-muted)]">{p.vendor}</td>
                        <td className="py-2.5 px-4 font-mono font-bold text-[var(--app-accent)]">
                          {p.installment_amount != null ? p.installment_amount.toLocaleString('en-US') : '—'}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[var(--app-text)]">
                          {p.installment_amount != null ? (p.installment_amount * 4).toLocaleString('en-US') : '—'}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[var(--app-muted)]" dir="ltr">
                          {p.due_date || 'معلق حتى التفعيل الرسمي'}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              !p.due_date
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {!p.due_date ? 'بانتظار تفعيل الخدمة' : p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Suppliers Registry (11 Official Suppliers) */}
            <div className="card-2027 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[var(--app-accent)]" />
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    سجل الموردين ومزودي الخدمات الرسميين ({suppliers.length} موردين معتمدين)
                  </h3>
                </div>
                <span className="text-xs text-[var(--app-muted)]">بيانات الضرائب والتعاقدات الرسمية</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                    <tr>
                      <th className="py-2.5 px-4 text-right">اسم المورد</th>
                      <th className="py-2.5 px-4 text-right">التصنيف</th>
                      <th className="py-2.5 px-4 text-right">السجل / البطاقة الضريبية</th>
                      <th className="py-2.5 px-4 text-right">شروط السداد</th>
                      <th className="py-2.5 px-4 text-right">مسؤول التواصل</th>
                      <th className="py-2.5 px-4 text-right">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {suppliers.map((s) => (
                      <tr key={s.id} className="hover:bg-[var(--app-surface-2)]/60">
                        <td className="py-2.5 px-4 font-bold text-[var(--app-text)]">{s.name}</td>
                        <td className="py-2.5 px-4 text-[var(--app-muted)]">{s.category}</td>
                        <td className="py-2.5 px-4 font-mono text-[var(--app-muted)]" dir="ltr">
                          {s.tax_id || '—'}
                        </td>
                        <td className="py-2.5 px-4 text-[var(--app-text)]">{s.notes || 'سداد رسمي'}</td>
                        <td className="py-2.5 px-4 text-[var(--app-muted)]">{s.contact_name || s.phone || '—'}</td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            معتمد
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
              </>
            )}
          </div>
        ) : (
          <div className="card-2027 p-8 text-center space-y-2">
            <Lock className="w-8 h-8 text-[var(--app-muted)] mx-auto" />
            <h3 className="text-base font-bold text-[var(--app-text)]">قسم المالية والتكاليف مقيد بالصلاحيات</h3>
            <p className="text-xs text-[var(--app-muted)]">
              لا يتضمن حسابك الحالي صلاحية الاطلاع على الفواتير أو التكاليف المالية.
            </p>
          </div>
        )
      )}

      {/* SECTION: VERIFICATION & DECISIONS */}
      {sectionMode === 'verification' && (
        <div className="space-y-6">
          {/* 5 Status Summary Filter Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(['مؤكد', 'جاري', 'يحتاج تحققاً', 'مؤجل', 'مقترح'] as KnowledgeStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter((prev) => (prev === st ? 'all' : st))}
                className={`card-2027 text-right p-3.5 cursor-pointer transition-colors ${
                  statusFilter === st ? 'ring-2 ring-[var(--app-accent)]' : ''
                }`}
              >
                <span className={`text-xs font-bold block ${STATUS_TEXT_CLASS[st]}`}>{st}</span>
                <strong className="text-2xl font-mono tabular-nums text-[var(--app-text)] block mt-1">
                  {verificationStats[st]}
                </strong>
              </button>
            ))}
          </div>

          <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[var(--app-accent)]" />
              <span className="font-bold text-[var(--app-text)]">تصفية مصفوفة التحقق بالمجال:</span>
              <select
                aria-label="تصفية مصفوفة التحقق حسب المجال"
                value={verCatFilter}
                onChange={(e) => setVerCatFilter(e.target.value)}
                className="px-3 py-1.5 border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
              >
                <option value="all">كل المجالات ({verificationItems.length} بنداً)</option>
                {verCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-[var(--app-muted)] font-mono tabular-nums">
              المعروض: {filteredVerification.length} من 30
            </span>
          </div>

          {/* 30-Point Matrix */}
          <div className="card-2027 overflow-hidden divide-y divide-[var(--app-border)]">
            {filteredVerification.map((item) => (
              <div
                key={item.id}
                className={`p-4 border-r-4 ${STATUS_BORDER_CLASS[item.status]} flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setInspector({
                      title: `بند التحقق #${String(item.num).padStart(2, '0')} — ${item.title}`,
                      subtitle: item.category,
                      statusLabel: item.status,
                      statusTone:
                        item.status === 'مؤكد' ? 'ok' : item.status === 'يحتاج تحققاً' ? 'bad' : 'warn',
                      fields: [
                        { label: 'المجال', value: item.category },
                        { label: 'الحالة', value: item.status },
                        { label: 'السياق المرجعي', value: item.contextNote, fullWidth: true },
                        { label: 'ملاحظة التحقق المسجلة', value: noteDrafts[item.id] || 'لا توجد', fullWidth: true },
                      ],
                    })
                  }
                  className="space-y-1 flex-1 min-w-0 text-right cursor-pointer"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono tabular-nums font-bold text-[var(--app-muted)]">
                      #{String(item.num).padStart(2, '0')}
                    </span>
                    <span className="font-bold text-[var(--app-accent)]">{item.category}</span>
                    <span className="text-[var(--app-muted)]">·</span>
                    <span className={`font-bold ${STATUS_TEXT_CLASS[item.status]}`}>{item.status}</span>
                  </div>
                  <p className="text-sm font-bold text-[var(--app-text)]">{item.title}</p>
                  <p className="text-[var(--app-muted)]">{item.contextNote}</p>
                </button>

                {canEdit && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 lg:w-[440px]">
                    <input
                      type="text"
                      aria-label={`ملاحظة التحقق للبند ${item.num}`}
                      value={noteDrafts[item.id] ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="ملاحظة التحقق أو المرجع الرسمي..."
                      className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
                    />
                    <button
                      type="button"
                      onClick={() => handleVerificationNoteSave(item)}
                      className="px-3 py-1.5 bg-[var(--app-surface-2)] hover:opacity-80 text-[var(--app-text)] font-semibold rounded-lg border border-[var(--app-border)] whitespace-nowrap cursor-pointer"
                    >
                      حفظ
                    </button>
                    <select
                      aria-label={`تغيير حالة البند ${item.num}`}
                      value={item.status}
                      onChange={(e) =>
                        handleVerificationStatusChange(item.id, e.target.value as KnowledgeStatus)
                      }
                      className={`px-2.5 py-1.5 text-xs font-bold border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] ${STATUS_TEXT_CLASS[item.status]}`}
                    >
                      <option value="يحتاج تحققاً">يحتاج تحققاً</option>
                      <option value="قيد التنفيذ">قيد التنفيذ</option>
                      <option value="مؤكد">مؤكد</option>
                      <option value="مؤجل">مؤجل</option>
                      <option value="مقترح">مقترح</option>
                    </select>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="card-2027 border border-amber-500/40 p-4 text-xs text-[var(--app-text)]">
            <strong className="text-amber-600 dark:text-amber-400">قاعدة العقود والمستندات القانونية المؤقتة: </strong>
            أي نموذج اتفاقية عدم إفصاح (NDA) أو مسودة عقد سابقة أُعدّت كمستند تمهيدي/استرشادي فقط؛ لا تحل محل المراجعة القانونية ولا تُعتمد تجارياً إلا عبر المستشار القانوني <strong>محمد مصطفى</strong> وتوقيع مالك الشركة <strong>فهد</strong>.
          </div>

          {/* Strategic Inquiries */}
          <div className="card-2027 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                الاستفسارات والقرارات الاستراتيجية الحرجة ({inquiries.length} محوراً محدثاً)
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className={`p-4 rounded-xl border ${
                    inq.answered
                      ? 'bg-emerald-500/5 border-emerald-500/30'
                      : 'bg-amber-500/5 border-amber-500/30'
                  } space-y-2`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[var(--app-muted)]">{inq.category}</span>
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{inq.urgency}</span>
                  </div>
                  <h4 className="text-xs font-bold text-[var(--app-text)]">{inq.question}</h4>
                  <p className="text-[11px] text-[var(--app-muted)]">{inq.context}</p>
                  {inq.answer && (
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>القرار المعتمد: {inq.answer}</span>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {inq.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleAnswerInquiry(inq.id, opt)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                          canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'
                        } ${
                          inq.answer === opt
                            ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                            : 'bg-[var(--app-surface)] text-[var(--app-text)] border-[var(--app-border)] hover:bg-[var(--app-surface-2)]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 13 Consolidated Tasks */}
          <div className="card-2027 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)]">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                المهام الـ 13 الموحدة لتنفيذ المنظومة
              </h3>
            </div>
            <div className="divide-y divide-[var(--app-border)]">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-[var(--app-muted)]">#{t.task_number}</span>
                      <span className="font-bold text-[var(--app-accent)]">{t.category}</span>
                      <span className="text-[var(--app-muted)]">·</span>
                      <span className="font-semibold text-[var(--app-text)]">{t.assigned_to}</span>
                    </div>
                    <p className="text-sm font-bold text-[var(--app-text)]">{t.title}</p>
                    <p className="text-[var(--app-muted)]">{t.description}</p>
                  </div>
                  <select
                    aria-label={`حالة المهمة ${t.task_number}`}
                    disabled={!canEdit}
                    value={normalizeUnifiedTaskStatus(t.status)}
                    onChange={(e) => handleTaskStatusChange(t.id, e.target.value)}
                    className="px-3 py-1.5 text-xs font-bold border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] shrink-0 disabled:opacity-70"
                  >
                    {UNIFIED_TASK_STATUSES.map((st: string) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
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
      />
    </div>
  );
};
