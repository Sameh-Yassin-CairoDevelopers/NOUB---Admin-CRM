import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Receipt,
  Network,
  Search,
  Cpu,
  CheckCircle2,
  HelpCircle,
  ClipboardList,
  ShieldAlert,
  Layers,
  Lock,
  ShieldCheck,
  FileSpreadsheet,
  PlusCircle,
  Pencil,
  Trash2,
  CloudUpload,
  RefreshCw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  answerSystemInquiry,
  deleteInvoice,
  deleteLedgerEntry,
  deletePaymentScheduleItem,
  deleteSupplier,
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
  saveInvoice,
  saveLedgerEntry,
  savePaymentScheduleItem,
  saveSupplier,
  subscribeLocalDataChanged,
  updateProjectTaskStatus,
  updateTableRow,
  updateVerificationItem,
} from '../lib/dataService';
import {
  UNIFIED_TASK_STATUSES,
  type AnyRecord,
  type BackupJobRecord,
  type CompanySettings,
  type DeliverableRecord,
  type InvoiceDeliveryStatus,
  type InvoiceRecord,
  type LedgerEntryItem,
  type PaymentScheduleRecord,
  type SlaAgreementRecord,
  type SupplierRecord,
} from '../types/crm';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';
import { FourBTimelineInfographic } from './FourBTimelineInfographic';
import { EcoInfraManager } from './EcoInfraManager';

export type EcosystemSectionMode =
  | 'overview'
  | '4b'
  | '4b-b2b'
  | '4b-stages'
  | 'wikala-daro'
  | 'infra'
  | 'finance'
  | 'ledger'
  | 'verification';

const DEFAULT_SUBTAB: Record<EcosystemSectionMode, string> = {
  overview: 'programs',
  '4b': 'summary',
  '4b-b2b': 'b2b',
  '4b-stages': 'delivery',
  'wikala-daro': 'all',
  infra: 'facility',
  finance: 'invoices',
  ledger: 'ledger',
  verification: 'all',
};

export interface EcosystemWorkspaceViewProps {
  sectionMode?: EcosystemSectionMode;
  canViewAdminDetails?: boolean;
  canViewCosts?: boolean;
  canEdit?: boolean;
  isSuperAdmin?: boolean;
}

interface InspectorPayload {
  title: string;
  subtitle?: string;
  statusLabel?: string;
  statusTone?: 'ok' | 'warn' | 'bad' | 'neutral';
  fields: InspectorField[];
  externalHref?: string;
}

export const EcosystemWorkspaceView: React.FC<EcosystemWorkspaceViewProps> = ({
  sectionMode = 'overview',
  canViewCosts = false,
  canEdit = true,
  isSuperAdmin = false,
}) => {
  const [companySettings, setCompanySettings] = useState<CompanySettings>(() => getCompanySettingsLocal());
  const [search, setSearch] = useState('');
  const [tasks, setTasks] = useState<AnyRecord[]>([]);
  const [inquiries, setInquiries] = useState<AnyRecord[]>([]);
  const [verificationItems, setVerificationItems] = useState<AnyRecord[]>([]);
  const [apps, setApps] = useState<AnyRecord[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [telecomLines, setTelecomLines] = useState<AnyRecord[]>([]);
  const [domains, setDomains] = useState<AnyRecord[]>([]);
  const [sites, setSites] = useState<AnyRecord[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [inspector, setInspector] = useState<InspectorPayload | null>(null);
  const [subTab, setSubTab] = useState<string>(DEFAULT_SUBTAB[sectionMode]);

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
  const [crmPayments, setCrmPayments] = useState<AnyRecord[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntryItem[]>(() =>
    getLedgerEntriesLocal()
  );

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

  // Interactive B2B Estimator
  const [b2bBudget, setB2bBudget] = useState<number>(100000);
  const [b2bCoupons, setB2bCoupons] = useState<number>(1000);
  const [b2bIssuancePct, setB2bIssuancePct] = useState<number>(5);
  const [b2bDiscountPct, setB2bDiscountPct] = useState<number>(3);
  const [b2bRedeemPct, setB2bRedeemPct] = useState<number>(75);

  const currency = companySettings.currencyCode || 'EGP';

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
      listTableRows('telecom_lines'),
      listTableRows('domains'),
      listTableRows('sites'),
    ]).then(([settings, tRows, qRows, vRows, bRows, sRows, supRows, pRows, iRows, lRows, crmPayRows, appsRows, dlvRows, telRows, domRows, siteRows]) => {
      if (!mounted) return;
      setCompanySettings(settings);
      setTasks(tRows);
      setInquiries(qRows);
      setVerificationItems(vRows);
      setBackupJobs(bRows);
      setSlaAgreements(sRows);
      setSuppliers(supRows);
      setPaymentSchedule(pRows);
      setInvoices(iRows);
      setLedgerEntries(lRows);
      setCrmPayments(crmPayRows);
      setApps(appsRows);
      setDeliverables(dlvRows);
      setTelecomLines(telRows);
      setDomains(domRows);
      setSites(siteRows);
      setFinanceSyncErrors(getFinanceSyncErrors());
      const drafts: Record<string, string> = {};
      vRows.forEach((v: any) => {
        drafts[v.id] = v.verificationNote || '';
      });
      setNoteDrafts(drafts);
    });
    const unsub = subscribeLocalDataChanged((tbl) => {
      if (tbl === '*' || tbl === 'deliverables') {
        listTableRows('deliverables')
          .then((rows) => {
            if (mounted) setDeliverables(rows as DeliverableRecord[]);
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
    const next = await updateProjectTaskStatus(id, status);
    setTasks(next);
  };

  const handleQuickDeliverableStatus = async (deliverableId: string, newStatus: string) => {
    if (!canEdit) return;
    const current = deliverables.find((d) => d.id === deliverableId);
    const currentPct =
      typeof current?.progress_pct === 'number'
        ? current.progress_pct
        : current?.status === 'تم الاستلام'
          ? 100
          : current?.status === 'جاري' || current?.status === 'قيد التنفيذ' || current?.status === 'جاري التنفيذ'
            ? 50
            : 0;
    const nextPct =
      newStatus === 'تم الاستلام'
        ? 100
        : newStatus === 'لم يبدأ'
          ? 0
          : currentPct > 0 && currentPct < 100
            ? currentPct
            : 50;
    const receivedOn = newStatus === 'تم الاستلام' ? new Date().toISOString().slice(0, 10) : null;
    const nextAcceptance =
      newStatus === 'تم الاستلام' ? 'اجتاز' : newStatus === 'لم يبدأ' ? 'لم يُختبر' : current?.acceptance;
    setDeliverables((prev) =>
      prev.map((item) =>
        item.id === deliverableId
          ? {
              ...item,
              status: newStatus,
              progress_pct: nextPct,
              acceptance: nextAcceptance ?? item.acceptance,
              received_on: receivedOn ?? item.received_on,
            }
          : item
      )
    );
    await updateTableRow('deliverables', deliverableId, {
      status: newStatus,
      progress_pct: nextPct,
      ...(nextAcceptance ? { acceptance: nextAcceptance } : {}),
      ...(receivedOn ? { received_on: receivedOn } : {}),
    });
  };

  const openDeliverableInspector = (d: DeliverableRecord) => {
    const pct =
      typeof d.progress_pct === 'number'
        ? d.progress_pct
        : d.status === 'تم الاستلام'
          ? 100
          : d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ'
            ? 50
            : 0;
    const tone: 'ok' | 'warn' | 'bad' | 'neutral' =
      d.status === 'تم الاستلام'
        ? 'ok'
        : d.status === 'يحتاج تعديل'
          ? 'bad'
          : d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ'
            ? 'warn'
            : 'neutral';
    setInspector({
      title: d.item,
      subtitle: `تطبيق 4B الموحد · ${d.stage || 'مرحلة غير محددة'}`,
      statusLabel: `${d.status || 'لم يبدأ'} (${pct}%)`,
      statusTone: tone,
      fields: [
        { label: 'المرحلة', value: d.stage || '—' },
        { label: 'نسبة الإنجاز', value: `${pct}%`, dir: 'ltr' },
        { label: 'المسؤول', value: d.owner || '—' },
        { label: 'القبول', value: d.acceptance || 'لم يُختبر' },
        { label: 'بداية متوقعة', value: d.start_date || '—', dir: 'ltr' },
        { label: 'الموعد المستهدف', value: d.end_date || '—', dir: 'ltr' },
        { label: 'تاريخ الاستلام الفعلي', value: d.received_on || '—', dir: 'ltr' },
        { label: 'ملاحظات', value: d.notes || 'لا توجد ملاحظات', fullWidth: true },
      ],
    });
  };

  const handleAnswerInquiry = async (id: string, answer: string) => {
    const next = await answerSystemInquiry(id, answer);
    setInquiries(next);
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
    setCrmPayments(refreshed);
    setPayItem('');
    setPayAmount('0');
    setPayRef('');
    setPayNotes('');
    setShowPaymentForm(false);
  };

  const handleDeleteCrmPaymentConfirmed = async (id: string) => {
    await deleteTableRow('payments', id);
    const refreshed = await listTableRows('payments');
    setCrmPayments(refreshed);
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

  const b2bCalc = useMemo(() => {
    const budget = Math.max(0, b2bBudget);
    const coupons = Math.max(1, b2bCoupons);
    const couponValue = budget / coupons;
    const issuanceRevenue = budget * (b2bIssuancePct / 100);
    const discountSaving = budget * (b2bDiscountPct / 100);
    const unredeemedBreakage = budget * ((100 - b2bRedeemPct) / 100);
    const totalToClient = budget + issuanceRevenue;
    return { couponValue, issuanceRevenue, discountSaving, unredeemedBreakage, totalToClient };
  }, [b2bBudget, b2bCoupons, b2bIssuancePct, b2bDiscountPct, b2bRedeemPct]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (invoiceStatusFilter !== 'الكل' && inv.delivery_status !== invoiceStatusFilter) return false;
      if (!q) return true;
      return (
        inv.invoice_no.toLowerCase().includes(q) ||
        inv.title.toLowerCase().includes(q) ||
        (inv.notes || '').toLowerCase().includes(q)
      );
    });
  }, [invoices, invoiceStatusFilter, invoiceSearch]);

  const filteredLedger = useMemo(() => {
    return ledgerEntries.filter((gl) => {
      if (ledgerFilter === 'الكل') return true;
      if (ledgerFilter === 'الإيجارات') {
        return gl.accountName.includes('إيجار') || gl.description.includes('إيجار');
      }
      return gl.entryType === ledgerFilter;
    });
  }, [ledgerEntries, ledgerFilter]);

  const financeSummary = useMemo(() => {
    const confirmedTotal = invoices
      .filter((i) => i.delivery_status === 'مؤكد ومعتمد')
      .reduce((s, i) => s + Number(i.total || 0), 0);
    const pendingTotal = invoices
      .filter((i) => i.delivery_status !== 'مؤكد ومعتمد' && i.delivery_status !== 'مستبعد / خطأ')
      .reduce((s, i) => s + Number(i.total || 0), 0);
    const ledgerDebit = ledgerEntries.reduce((s, l) => s + Number(l.debitEgp || 0), 0);
    const ledgerCredit = ledgerEntries.reduce((s, l) => s + Number(l.creditEgp || 0), 0);
    return { confirmedTotal, pendingTotal, ledgerDebit, ledgerCredit };
  }, [invoices, ledgerEntries]);

  return (
    <div className="space-y-6">
      {/* OVERVIEW */}
      {sectionMode === 'overview' && (
        <div className="space-y-4">
          <div className="ui-tab-bar w-fit">
            {[
              { id: 'programs', label: `مشاريع الشركة (${companySettings.projects.length || apps.length})` },
              { id: 'tasks', label: `مهام المشاريع (${tasks.length})` },
              { id: 'inquiries', label: `الاستفسارات المفتوحة (${inquiries.length})` },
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

          {subTab === 'programs' && (
            <div className="card-2027 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[var(--app-accent)]" />
                  <h2 className="text-sm font-bold">
                    المشاريع والخدمات المعتمدة {companySettings.companyName ? `— ${companySettings.companyName}` : ''}
                  </h2>
                </div>
              </div>

              {companySettings.projects.length === 0 && apps.length === 0 ? (
                <p className="text-xs text-[var(--app-muted)] py-6 text-center">
                  لا توجد مشاريع أو منتجات مضافة بعد. أضف مشاريع الشركة من شاشة تعريف الشركة.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(companySettings.projects.length > 0
                    ? companySettings.projects.map((p, idx) => ({
                        id: typeof p === 'string' ? `proj-${idx}` : p.id || `proj-${idx}`,
                        code: typeof p === 'string' ? '' : p.code || '',
                        name: typeof p === 'string' ? p : p.name || p.code || `مشروع #${idx + 1}`,
                        description: typeof p === 'string' ? '' : p.description || '',
                        status: 'نشط',
                      }))
                    : apps.map((a) => ({
                        id: a.id,
                        code: '',
                        name: a.name,
                        description: a.description || '',
                        status: a.status || 'نشط',
                      }))
                  ).map((proj) => (
                    <div
                      key={proj.id}
                      className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          {proj.code && (
                            <span className="text-[10px] font-mono font-bold text-[var(--app-accent)] block">
                              {proj.code}
                            </span>
                          )}
                          <h3 className="text-sm font-bold truncate">{proj.name}</h3>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                          {proj.status}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--app-muted)]">
                        {proj.description || 'مشروع مسجل ضمن بيانات الشركة التشغيلية.'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {subTab === 'tasks' && (
            <div className="card-2027 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[var(--app-accent)]" />
                <h2 className="text-sm font-bold">مهام المشاريع ({tasks.length})</h2>
              </div>
              {tasks.length === 0 ? (
                <p className="text-xs text-[var(--app-muted)] py-6 text-center">
                  لا توجد مهام مشاريع مسجلة في جدول التشغيل بعد.
                </p>
              ) : (
                <div className="space-y-2">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold">{task.title}</p>
                        <p className="text-[var(--app-muted)]">
                          {task.category || 'عام'} · {task.assigned_to || 'غير محدد'}
                        </p>
                      </div>
                      <select
                        disabled={!canEdit}
                        value={normalizeUnifiedTaskStatus(task.status)}
                        onChange={(e) => handleTaskStatusChange(task.id, e.target.value)}
                        className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
                      >
                        {UNIFIED_TASK_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {subTab === 'inquiries' && (
            <div className="card-2027 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[var(--app-accent)]" />
                <h2 className="text-sm font-bold">الاستفسارات التشغيلية ({inquiries.length})</h2>
              </div>
              {inquiries.length === 0 ? (
                <p className="text-xs text-[var(--app-muted)] py-6 text-center">
                  لا توجد استفسارات معلقة حالياً.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {inquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-2 text-xs"
                    >
                      <p className="font-bold">{inq.question || inq.title}</p>
                      {canEdit && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            defaultValue={inq.answer || ''}
                            placeholder="أدخل الإجابة أو القرار..."
                            onBlur={(e) => {
                              if (e.target.value !== (inq.answer || '')) {
                                handleAnswerInquiry(inq.id, e.target.value);
                              }
                            }}
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PROJECTS & B2B / STAGES */}
      {(sectionMode === '4b' || sectionMode === '4b-b2b' || sectionMode === '4b-stages' || sectionMode === 'wikala-daro') && (
        <div className="space-y-4">
          {sectionMode === '4b' && (
            <div className="ui-tab-bar w-fit">
              {[
                { id: 'summary', label: 'ملخص المشاريع والمنتجات' },
                { id: 'delivery', label: `مراحل التسليم والاستلام (${deliverables.length || tasks.length})` },
                { id: 'b2b', label: 'حاسبة باقات الشركات B2B' },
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
          )}

          {subTab === 'b2b' ? (
            <div className="card-2027 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold">حاسبة ومحاكي باقات الشركات (B2B Prepaid Simulator)</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
                <div>
                  <label className="block text-[var(--app-muted)] mb-1">ميزانية العقد ({currency})</label>
                  <input
                    type="number"
                    value={b2bBudget}
                    onChange={(e) => setB2bBudget(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--app-muted)] mb-1">عدد القسائم / الأكواد</label>
                  <input
                    type="number"
                    value={b2bCoupons}
                    onChange={(e) => setB2bCoupons(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--app-muted)] mb-1">رسوم الإصدار (%)</label>
                  <input
                    type="number"
                    value={b2bIssuancePct}
                    onChange={(e) => setB2bIssuancePct(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--app-muted)] mb-1">خصم التعاقد (%)</label>
                  <input
                    type="number"
                    value={b2bDiscountPct}
                    onChange={(e) => setB2bDiscountPct(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--app-muted)] mb-1">معدل الاستخدام (%)</label>
                  <input
                    type="number"
                    value={b2bRedeemPct}
                    onChange={(e) => setB2bRedeemPct(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
                  <p className="text-[11px] text-[var(--app-muted)]">قيمة الكوبون الواحد</p>
                  <p className="text-lg font-bold font-mono mt-1">{b2bCalc.couponValue.toFixed(2)} {currency}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
                  <p className="text-[11px] text-[var(--app-muted)]">عائد رسوم الإصدار</p>
                  <p className="text-lg font-bold font-mono mt-1">{b2bCalc.issuanceRevenue.toLocaleString('en-US')} {currency}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
                  <p className="text-[11px] text-[var(--app-muted)]">الرصيد غير المستخدم (Breakage)</p>
                  <p className="text-lg font-bold font-mono mt-1">{b2bCalc.unredeemedBreakage.toLocaleString('en-US')} {currency}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
                  <p className="text-[11px] text-[var(--app-muted)]">إجمالي الفاتورة للعميل</p>
                  <p className="text-lg font-bold font-mono text-[var(--app-accent)] mt-1">{b2bCalc.totalToClient.toLocaleString('en-US')} {currency}</p>
                </div>
              </div>
            </div>
          ) : subTab === 'delivery' ? (
            <div className="space-y-4">
              <div className="card-2027 overflow-hidden">
                <FourBTimelineInfographic
                  appName={apps[0]?.name || 'تطبيق 4B الموحد'}
                  deliverables={deliverables}
                  onInspectDeliverable={openDeliverableInspector}
                  onQuickStatusChange={handleQuickDeliverableStatus}
                  canEdit={canEdit}
                  title="مراحل استلام وتشغيل تطبيق 4B"
                />
              </div>

              {tasks.length > 0 && (
                <div className="card-2027 p-5 space-y-3">
                  <h3 className="text-sm font-bold">مهام التشغيل الإضافية ({tasks.length})</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {tasks.map((t) => (
                      <div
                        key={t.id}
                        className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-bold">{t.title}</p>
                          <p className="text-[var(--app-muted)]">{t.category || 'مرحلة مشروع'}</p>
                        </div>
                        <span className="font-bold text-[var(--app-accent)]">
                          {normalizeUnifiedTaskStatus(t.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="card-2027 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">
                  {sectionMode === 'wikala-daro'
                    ? 'إدارة القطاعات والمشروعات التشغيلية'
                    : 'ملخص المشاريع والمنصات'}
                </h3>
                <span className="text-xs text-[var(--app-muted)] font-mono">
                  {companySettings.projects.length} مشاريع معرفة
                </span>
              </div>
              {companySettings.projects.length === 0 && apps.length === 0 && tasks.length === 0 ? (
                <p className="text-xs text-[var(--app-muted)] py-8 text-center">
                  لا توجد مشاريع أو مراحل مسجلة في مساحة العمل بعد. يمكن تعريفها من شاشة إعدادات الشركة أو مركز التسليمات.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {companySettings.projects.map((p, idx) => {
                    const projectName = typeof p === 'string' ? p : p.name;
                    const projectKey = typeof p === 'string' ? `${p}-${idx}` : p.id || `${p.name}-${idx}`;
                    const projectDesc = typeof p === 'string' ? 'مسار مشروع نشط' : (p.description || 'مسار مشروع نشط');
                    return (
                      <div
                        key={projectKey}
                        className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-1"
                      >
                        <h4 className="text-sm font-bold">{projectName}</h4>
                        <p className="text-xs text-[var(--app-muted)]">{projectDesc}</p>
                      </div>
                    );
                  })}
                  {tasks.map((t) => (
                    <div
                      key={t.id}
                      className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold">{t.title}</p>
                        <p className="text-[var(--app-muted)]">{t.category || 'مرحلة مشروع'}</p>
                      </div>
                      <span className="font-bold text-[var(--app-accent)]">
                        {normalizeUnifiedTaskStatus(t.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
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
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="card-2027 p-4">
                <p className="text-xs text-[var(--app-muted)]">الفواتير المعتمدة</p>
                <p className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                  {financeSummary.confirmedTotal.toLocaleString('en-US')} {currency}
                </p>
              </div>
              <div className="card-2027 p-4">
                <p className="text-xs text-[var(--app-muted)]">فواتير قيد المراجعة</p>
                <p className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">
                  {financeSummary.pendingTotal.toLocaleString('en-US')} {currency}
                </p>
              </div>
              <div className="card-2027 p-4">
                <p className="text-xs text-[var(--app-muted)]">إجمالي مدين الدفتر</p>
                <p className="text-xl font-bold font-mono mt-1">
                  {financeSummary.ledgerDebit.toLocaleString('en-US')} {currency}
                </p>
              </div>
              <div className="card-2027 p-4">
                <p className="text-xs text-[var(--app-muted)]">إجمالي دائن الدفتر</p>
                <p className="text-xl font-bold font-mono mt-1">
                  {financeSummary.ledgerCredit.toLocaleString('en-US')} {currency}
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
              <div className="card-2027 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={invoiceSearch}
                        onChange={(e) => setInvoiceSearch(e.target.value)}
                        placeholder="بحث برقم أو بيان الفاتورة..."
                        className="pr-9 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                      />
                    </div>
                    <select
                      value={invoiceStatusFilter}
                      onChange={(e) => setInvoiceStatusFilter(e.target.value as any)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                    >
                      <option value="الكل">كل الحالات</option>
                      <option value="قيد المراجعة">قيد المراجعة</option>
                      <option value="مؤكد ومعتمد">مؤكد ومعتمد</option>
                      <option value="يحتاج تصحيح">يحتاج تصحيح</option>
                      <option value="ملغى">ملغى</option>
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
                      <option value="مؤكد ومعتمد">مؤكد ومعتمد</option>
                      <option value="يحتاج تصحيح">يحتاج تصحيح</option>
                      <option value="ملغى">ملغى</option>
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

                {filteredInvoices.length === 0 ? (
                  <p className="text-xs text-[var(--app-muted)] py-8 text-center">
                    لا توجد فواتير مسجلة في السجل التشغيلي بعد.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full ui-table-compact border-collapse text-xs">
                      <thead>
                        <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                          <th className="text-right">المرجع</th>
                          <th className="text-right">البيان</th>
                          <th className="text-right">التاريخ</th>
                          <th className="text-right">الإجمالي</th>
                          <th className="text-right">الحالة</th>
                          {canEdit && <th className="text-right">إجراءات</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--app-border)]">
                        {filteredInvoices.map((inv) => (
                          <tr key={inv.id}>
                            <td className="font-mono font-bold">{inv.invoice_no}</td>
                            <td className="font-semibold">{inv.title}</td>
                            <td className="font-mono" dir="ltr">{inv.issue_date || '—'}</td>
                            <td className="font-mono font-bold">
                              {Number(inv.total || 0).toLocaleString('en-US')} {currency}
                            </td>
                            <td>
                              {canEdit ? (
                                <select
                                  value={inv.delivery_status}
                                  onChange={(e) =>
                                    handleQuickInvoiceStatus(inv, e.target.value as InvoiceDeliveryStatus)
                                  }
                                  className="px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                                >
                                  <option value="قيد المراجعة">قيد المراجعة</option>
                                  <option value="مؤكد ومعتمد">مؤكد ومعتمد</option>
                                  <option value="يحتاج تصحيح">يحتاج تصحيح</option>
                                  <option value="ملغى">ملغى</option>
                                </select>
                              ) : (
                                inv.delivery_status
                              )}
                            </td>
                            {canEdit && (
                              <td className="flex items-center gap-1.5">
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
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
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

                {filteredLedger.length === 0 ? (
                  <p className="text-xs text-[var(--app-muted)] py-8 text-center">لا توجد قيود مسجلة بعد.</p>
                ) : (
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
                          <th className="text-right">الحالة</th>
                          {canEdit && <th className="text-right">إجراءات</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--app-border)]">
                        {filteredLedger.map((gl) => (
                          <tr key={gl.id}>
                            <td className="font-mono font-bold">{gl.entryNo}</td>
                            <td className="font-mono" dir="ltr">{gl.entryDate}</td>
                            <td className="font-semibold">{gl.accountName}</td>
                            <td>{gl.description}</td>
                            <td className="font-mono">{Number(gl.debitEgp || 0).toLocaleString('en-US')}</td>
                            <td className="font-mono">{Number(gl.creditEgp || 0).toLocaleString('en-US')}</td>
                            <td>
                              {canEdit ? (
                                <button
                                  type="button"
                                  onClick={() => handleToggleLedgerStatus(gl)}
                                  className="px-2 py-0.5 rounded border border-[var(--app-border)] cursor-pointer"
                                >
                                  {gl.status}
                                </button>
                              ) : (
                                gl.status
                              )}
                            </td>
                            {canEdit && (
                              <td className="flex items-center gap-1.5">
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
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB: PAYMENTS */}
            {subTab === 'payments' && (
              <div className="card-2027 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">سجل المدفوعات والالتزامات المجدولة</h3>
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
                    {crmPayments.map((cp) => (
                      <div key={cp.id} className="p-3 rounded-xl border border-[var(--app-border)] flex items-center justify-between gap-3">
                        <div>
                          <p className="font-bold">{cp.item}</p>
                          <p className="text-[var(--app-muted)]">{cp.paid_on} · {cp.method}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold">
                            {Number(cp.amount || 0).toLocaleString('en-US')} {currency}
                          </span>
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
                    ))}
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

      {/* VERIFICATION */}
      {sectionMode === 'verification' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--app-accent)]" />
              <h2 className="text-sm font-bold">مصفوفة التحقق والتدقيق ({verificationItems.length})</h2>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث في بنود التحقق..."
              className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
            />
          </div>

          {verificationItems.length === 0 ? (
            <p className="text-xs text-[var(--app-muted)] py-8 text-center">
              لا توجد بنود تحقق مسجلة في قاعدة البيانات بعد.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {verificationItems
                .filter((item) => !search.trim() || String(item.title || '').toLowerCase().includes(search.toLowerCase()))
                .map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="font-bold">{item.title}</p>
                      <p className="text-[var(--app-muted)]">{item.category} · {item.contextNote}</p>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={noteDrafts[item.id] ?? ''}
                          onChange={(e) => setNoteDrafts((p) => ({ ...p, [item.id]: e.target.value }))}
                          placeholder="ملاحظة التحقق..."
                          className="px-2.5 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                        <select
                          value={item.status || 'يحتاج تحققاً'}
                          onChange={(e) => handleVerificationUpdate(item, e.target.value)}
                          className="px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                        >
                          <option value="مؤكد">مؤكد</option>
                          <option value="جاري">جاري</option>
                          <option value="مقترح">مقترح</option>
                          <option value="يحتاج تحققاً">يحتاج تحققاً</option>
                        </select>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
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
