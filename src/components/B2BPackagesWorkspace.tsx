import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Copy,
  Edit3,
  Handshake,
  Layers,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteB2BPackage,
  fetchCompanySettings,
  getCompanySettingsLocal,
  getPartnersRegistryLocal,
  loadB2BPackages,
  loadPartnersRegistry,
  saveB2BPackage,
  saveTaskAssignmentsBatch,
  subscribeLocalDataChanged,
} from '../lib/dataService';
import {
  getAppUsers,
  loadAppUsersFromSupabase,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import type {
  AppUserAccount,
  B2BPackageRecord,
  B2BPackageStatus,
  CompanySettings,
  PartnerRecord,
  TaskAssignmentRecord,
} from '../types/crm';

interface B2BPackagesWorkspaceProps {
  currentUser: AppUserAccount;
  canEdit?: boolean;
  canViewCosts?: boolean;
}

const PACKAGE_TYPES: B2BPackageRecord['packageType'][] = [
  'كوبونات مسبقة الدفع',
  'اشتراك شهري للشركات',
  'نقل موظفين ومدارس',
  'أسطول ميداني',
];

const PACKAGE_STATUSES: B2BPackageStatus[] = [
  'مسودة',
  'عرض مرسل',
  'قيد التفاوض',
  'معتمد ومفعل',
  'مؤرشف',
];

const STATUS_BADGE: Record<B2BPackageStatus, string> = {
  مسودة: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  'عرض مرسل': 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  'قيد التفاوض': 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'معتمد ومفعل': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  مؤرشف: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30',
};

const STARTER_B2B_PACKAGES: B2BPackageRecord[] = [
  {
    id: 'b2b-pkg-1',
    packageCode: '4B-B2B-001',
    title: 'باقة كوبونات الشركات مسبقة الدفع (1,000 كوبون)',
    clientName: 'عميل مؤسسي — فئة A (نموذج لامبادا / شركات)',
    partnerId: null,
    partnerName: null,
    packageType: 'كوبونات مسبقة الدفع',
    budget: 100000,
    couponsCount: 1000,
    issuancePct: 5,
    discountPct: 3,
    redeemPct: 75,
    validityDays: 90,
    status: 'قيد التفاوض',
    ownerName: 'الإدارة التجارية والمبيعات',
    terms: 'حد أقصى 90 ج.م للرحلة الواحدة · صلاحية 90 يوماً · تسوية أسبوعية للفاتورة.',
    notes: 'جاهزة للإرسال للشركات والمصانع بمجرد تأكيد الاعتماد المالي النهائي.',
  },
  {
    id: 'b2b-pkg-2',
    packageCode: '4B-B2B-002',
    title: 'باقة تنقلات الموظفين والورديات (20 فان / ميكروباص)',
    clientName: 'قطاع الشركات والمناطق الصناعية',
    partnerId: 'prt-mokattam-001',
    partnerName: 'ورشة ومركز المقطم لصيانة السيارات',
    packageType: 'نقل موظفين ومدارس',
    budget: 180000,
    couponsCount: 600,
    issuancePct: 4,
    discountPct: 5,
    redeemPct: 90,
    validityDays: 30,
    status: 'معتمد ومفعل',
    ownerName: 'تشغيل الأساطيل والشركاء الميدانيون',
    terms: 'مركبات مفحوصة 60 نقطة ومعتمدة ميدانياً · سائقون ملتزمون بخطوط السير.',
    notes: 'مرتبطة بفحص الجاهزية الميداني للشركاء المعتمدين في التجمع والعاشر.',
  },
  {
    id: 'b2b-pkg-3',
    packageCode: '4B-B2B-003',
    title: 'اشتراك الأساطيل الميدانية والتجهيز الشهري',
    clientName: 'شركات التوصيل والتشغيل المتعاقدة',
    partnerId: null,
    partnerName: null,
    packageType: 'أسطول ميداني',
    budget: 65000,
    couponsCount: 250,
    issuancePct: 5,
    discountPct: 2,
    redeemPct: 85,
    validityDays: 30,
    status: 'عرض مرسل',
    ownerName: 'إدارة الشركاء الميدانيين',
    terms: 'يشمل باقات الغسيل والفحص الدوري بالتعاون مع الورش والمغاسل الشريكة.',
    notes: 'عرض قابل للتعديل والمشاركة مع مسؤولي الحسابات والعملاء.',
  },
];

export const B2BPackagesWorkspace: React.FC<B2BPackagesWorkspaceProps> = ({
  currentUser,
  canEdit = true,
}) => {
  const [companySettings, setCompanySettings] = useState<CompanySettings>(() =>
    getCompanySettingsLocal()
  );
  const [packages, setPackages] = useState<B2BPackageRecord[]>([]);
  const [partners, setPartners] = useState<PartnerRecord[]>(() => getPartnersRegistryLocal());
  const [teamUsers, setTeamUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'الكل' | B2BPackageStatus>('الكل');

  // Interactive B2B Prepaid Simulator
  const [b2bBudget, setB2bBudget] = useState<number>(100000);
  const [b2bCoupons, setB2bCoupons] = useState<number>(1000);
  const [b2bIssuancePct, setB2bIssuancePct] = useState<number>(5);
  const [b2bDiscountPct, setB2bDiscountPct] = useState<number>(3);
  const [b2bRedeemPct, setB2bRedeemPct] = useState<number>(75);

  // Add / Edit Popup Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fCode, setFCode] = useState('');
  const [fTitle, setFTitle] = useState('');
  const [fClient, setFClient] = useState('');
  const [fPartnerId, setFPartnerId] = useState('');
  const [fType, setFType] = useState<B2BPackageRecord['packageType']>('كوبونات مسبقة الدفع');
  const [fBudget, setFBudget] = useState('100000');
  const [fCoupons, setFCoupons] = useState('1000');
  const [fIssuance, setFIssuance] = useState('5');
  const [fDiscount, setFDiscount] = useState('3');
  const [fRedeem, setFRedeem] = useState('75');
  const [fValidity, setFValidity] = useState('90');
  const [fStatus, setFStatus] = useState<B2BPackageStatus>('عرض مرسل');
  const [fOwner, setFOwner] = useState(stripJobTitleSuffix(currentUser.displayLabel));
  const [fTerms, setFTerms] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete & Handoff Modals
  const [deleteTarget, setDeleteTarget] = useState<B2BPackageRecord | null>(null);
  const [handoffTarget, setHandoffTarget] = useState<B2BPackageRecord | null>(null);
  const [handoffAssigneeId, setHandoffAssigneeId] = useState('');
  const [handoffPriority, setHandoffPriority] = useState<'حرجة' | 'عالية' | 'متوسطة'>('عالية');
  const [handoffNote, setHandoffNote] = useState('');
  const [handoffDueDate, setHandoffDueDate] = useState(() =>
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [handoffBusy, setHandoffBusy] = useState(false);

  const currency = companySettings?.currencyCode || 'EGP';

  const notify = (text: string) => {
    setBanner(text);
    setTimeout(() => setBanner(null), 3500);
  };

  useEffect(() => {
    let mounted = true;
    const loadAll = async () => {
      try {
        const [cfg, pkgRows, prtRows, users] = await Promise.all([
          fetchCompanySettings(),
          loadB2BPackages(),
          loadPartnersRegistry(),
          loadAppUsersFromSupabase(),
        ]);
        if (!mounted) return;
        if (cfg) setCompanySettings(cfg);
        setPartners(prtRows);
        const activeInternal = users.filter(
          (u) => u.active && u.rolePreset !== 'field_partner'
        );
        setTeamUsers(activeInternal);
        if (activeInternal.length > 0 && !handoffAssigneeId) {
          setHandoffAssigneeId(activeInternal[0].id);
        }
        if (pkgRows.length === 0 && canEdit) {
          // Seed initial clean B2B packages once so the workspace starts rich and interactive
          let seeded: B2BPackageRecord[] = [];
          for (const starter of STARTER_B2B_PACKAGES) {
            seeded = await saveB2BPackage(starter);
          }
          if (mounted) setPackages(seeded);
        } else {
          setPackages(pkgRows.length > 0 ? pkgRows : STARTER_B2B_PACKAGES);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadAll();
    const unsub = subscribeLocalDataChanged((tbl) => {
      if (tbl === '*' || tbl === 'b2b_packages') {
        loadB2BPackages()
          .then((rows) => {
            if (mounted && rows.length > 0) setPackages(rows);
          })
          .catch(() => {});
      }
      if (tbl === '*' || tbl === 'company_settings') {
        fetchCompanySettings()
          .then((cfg) => {
            if (mounted && cfg) setCompanySettings(cfg);
          })
          .catch(() => {});
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const b2bCalc = useMemo(() => {
    const budget = Math.max(0, b2bBudget);
    const coupons = Math.max(1, b2bCoupons);
    const couponValue = budget / coupons;
    const issuanceRevenue = budget * (b2bIssuancePct / 100);
    const discountSaving = budget * (b2bDiscountPct / 100);
    const unredeemedBreakage = budget * ((100 - b2bRedeemPct) / 100);
    const totalToClient = budget + issuanceRevenue - discountSaving;
    return {
      couponValue,
      issuanceRevenue,
      discountSaving,
      unredeemedBreakage,
      totalToClient,
    };
  }, [b2bBudget, b2bCoupons, b2bIssuancePct, b2bDiscountPct, b2bRedeemPct]);

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((p) => {
      if (statusFilter !== 'الكل' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.packageCode.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        (p.partnerName || '').toLowerCase().includes(q) ||
        (p.terms || '').toLowerCase().includes(q)
      );
    });
  }, [packages, search, statusFilter]);

  const stats = useMemo(() => {
    const active = packages.filter((p) => p.status === 'معتمد ومفعل');
    const totalBudget = packages
      .filter((p) => p.status !== 'مؤرشف')
      .reduce((s, p) => s + Number(p.budget || 0), 0);
    const totalCoupons = packages
      .filter((p) => p.status !== 'مؤرشف')
      .reduce((s, p) => s + Number(p.couponsCount || 0), 0);
    return {
      total: packages.length,
      activeCount: active.length,
      totalBudget,
      totalCoupons,
    };
  }, [packages]);

  const openCreateFromSimulator = () => {
    const nextNum = String(packages.length + 1).padStart(3, '0');
    setEditingId(null);
    setFCode(`4B-B2B-${nextNum}`);
    setFTitle(`باقة شركات مخصصة (${b2bCoupons.toLocaleString('en-US')} كوبون)`);
    setFClient('');
    setFPartnerId('');
    setFType('كوبونات مسبقة الدفع');
    setFBudget(String(b2bBudget));
    setFCoupons(String(b2bCoupons));
    setFIssuance(String(b2bIssuancePct));
    setFDiscount(String(b2bDiscountPct));
    setFRedeem(String(b2bRedeemPct));
    setFValidity('90');
    setFStatus('عرض مرسل');
    setFOwner(stripJobTitleSuffix(currentUser.displayLabel));
    setFTerms(
      `قيمة الكوبون التقديرية ${b2bCalc.couponValue.toFixed(2)} ${currency} · رسوم إصدار ${b2bIssuancePct}% · خصم تعاقد ${b2bDiscountPct}%.`
    );
    setFNotes('');
    setFormOpen(true);
  };

  const openEditPackage = (pkg: B2BPackageRecord) => {
    setEditingId(pkg.id);
    setFCode(pkg.packageCode);
    setFTitle(pkg.title);
    setFClient(pkg.clientName);
    setFPartnerId(pkg.partnerId || '');
    setFType(pkg.packageType);
    setFBudget(String(pkg.budget));
    setFCoupons(String(pkg.couponsCount));
    setFIssuance(String(pkg.issuancePct));
    setFDiscount(String(pkg.discountPct));
    setFRedeem(String(pkg.redeemPct));
    setFValidity(String(pkg.validityDays || 90));
    setFStatus(pkg.status);
    setFOwner(pkg.ownerName || '');
    setFTerms(pkg.terms || '');
    setFNotes(pkg.notes || '');
    setFormOpen(true);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    setSaving(true);
    try {
      const partner = partners.find((p) => p.id === fPartnerId) || null;
      const record: B2BPackageRecord = {
        id: editingId || `b2b-pkg-${Date.now()}`,
        packageCode: fCode.trim() || `4B-B2B-${packages.length + 1}`,
        title: fTitle.trim(),
        clientName: fClient.trim() || 'شركة متعاقدة',
        partnerId: partner ? partner.id : null,
        partnerName: partner ? partner.nameAr : null,
        packageType: fType,
        budget: Math.max(0, Number(fBudget) || 0),
        couponsCount: Math.max(1, Number(fCoupons) || 1),
        issuancePct: Math.max(0, Number(fIssuance) || 0),
        discountPct: Math.max(0, Number(fDiscount) || 0),
        redeemPct: Math.max(0, Math.min(100, Number(fRedeem) || 0)),
        validityDays: Math.max(1, Number(fValidity) || 90),
        status: fStatus,
        ownerName: fOwner.trim() || stripJobTitleSuffix(currentUser.displayLabel),
        terms: fTerms.trim(),
        notes: fNotes.trim(),
        updated_at: new Date().toISOString(),
      };
      const updated = await saveB2BPackage(record);
      setPackages(updated);
      setFormOpen(false);
      notify(editingId ? 'تم تحديث باقة الشركات B2B بنجاح.' : 'تم إضافة باقة الشركات الجديدة بنجاح.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (pkg: B2BPackageRecord, nextStatus: B2BPackageStatus) => {
    if (!canEdit) return;
    const updated = await saveB2BPackage({
      ...pkg,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    });
    setPackages(updated);
    notify(`تم تحديث حالة "${pkg.title}" إلى (${nextStatus}).`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const updated = await deleteB2BPackage(deleteTarget.id);
    setPackages(updated);
    setDeleteTarget(null);
    notify('تم حذف الباقة من سجل B2B.');
  };

  const copyPackageOffer = (pkg: B2BPackageRecord) => {
    const unitVal = pkg.budget / Math.max(1, pkg.couponsCount);
    const totalClient =
      pkg.budget +
      pkg.budget * (pkg.issuancePct / 100) -
      pkg.budget * (pkg.discountPct / 100);
    const lines = [
      `📦 عرض باقة الشركات B2B — ${pkg.packageCode}`,
      `العنوان: ${pkg.title}`,
      `النوع: ${pkg.packageType} | الحالة: ${pkg.status}`,
      `الجهة / العميل: ${pkg.clientName}`,
      pkg.partnerName ? `الشريك الميداني المرتبط: ${pkg.partnerName}` : null,
      `الميزانية الأساسية: ${pkg.budget.toLocaleString('en-US')} ${currency}`,
      `عدد القسائم / الكوبونات: ${pkg.couponsCount.toLocaleString('en-US')} (متوسط القسيمة: ${unitVal.toFixed(2)} ${currency})`,
      `رسوم الإصدار: ${pkg.issuancePct}% | خصم التعاقد: ${pkg.discountPct}%`,
      `الصافي المستحق على العميل: ${totalClient.toLocaleString('en-US')} ${currency}`,
      `الصلاحية: ${pkg.validityDays} يوماً | المسؤول: ${pkg.ownerName}`,
      pkg.terms ? `الشروط: ${pkg.terms}` : null,
      pkg.notes ? `ملاحظات: ${pkg.notes}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(lines).catch(() => {});
    }
    notify('تم نسخ تفاصيل العرض بالكامل للحافظة — جاهز للإرسال أو المشاركة.');
  };

  const openHandoffModal = (pkg: B2BPackageRecord) => {
    setHandoffTarget(pkg);
    setHandoffNote(
      `متابعة عرض B2B (${pkg.packageCode}): ${pkg.title} — العميل: ${pkg.clientName} — الميزانية: ${pkg.budget.toLocaleString('en-US')} ${currency}.`
    );
  };

  const handleSendHandoffTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoffTarget) return;
    const assignee = teamUsers.find((u) => u.id === handoffAssigneeId);
    if (!assignee) return;
    setHandoffBusy(true);
    try {
      const now = new Date().toISOString();
      const newTask: TaskAssignmentRecord = {
        id: `task-b2b-${Date.now()}`,
        taskTitle: `[B2B] ${handoffTarget.title} — ${handoffTarget.clientName}`,
        category: 'باقات الشركات B2B والشركاء',
        priority: handoffPriority,
        assigneeUserId: assignee.id,
        assigneeUserIds: [assignee.id],
        assigneeName: assignee.displayLabel,
        assignedBy: stripJobTitleSuffix(currentUser.displayLabel),
        createdAt: now,
        startDate: now.slice(0, 10),
        dueDate: handoffDueDate || null,
        status: 'لم يبدأ',
        progressPct: 0,
        notificationNote: handoffNote.trim(),
        updatedAt: now,
        checklistItems: [
          {
            id: `chk-b2b-1-${Date.now()}`,
            text: `مراجعة بنود الباقة (${handoffTarget.packageCode}) بقيمة ${handoffTarget.budget.toLocaleString('en-US')} ${currency}`,
            done: false,
          },
          {
            id: `chk-b2b-2-${Date.now()}`,
            text: `التواصل مع العميل (${handoffTarget.clientName}) وتأكيد العرض والاعتماد المالي`,
            done: false,
          },
        ],
      };
      await saveTaskAssignmentsBatch([newTask]);
      setHandoffTarget(null);
      notify(`تم إسناد ملف الباقة كمهمة مباشرة إلى ${stripJobTitleSuffix(assignee.displayLabel)}.`);
    } finally {
      setHandoffBusy(false);
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {banner && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">إجمالي باقات وعروض B2B</p>
          <p className="text-xl font-bold tabular-nums mt-0.5">{stats.total}</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">باقات معتمدة ومفعلة</p>
          <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {stats.activeCount}
          </p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">إجمالي حجم المحفظة النشطة</p>
          <p className="text-xl font-bold font-mono tabular-nums text-[var(--app-accent)] mt-0.5">
            {stats.totalBudget.toLocaleString('en-US')} {currency}
          </p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">إجمالي الكوبونات / الحصص</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-0.5">
            {stats.totalCoupons.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      {/* Interactive Simulator */}
      <div className="card-2027 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--app-accent)]" />
            <div>
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                حاسبة ومحاكي باقات الشركات (B2B Prepaid Simulator)
              </h3>
              <p className="text-[11px] text-[var(--app-muted)]">
                صمّم هيكل الباقة واحسب قيمة الكوبون والعائد، ثم احفظها كعرض رسمي أو شاركها فوراً
              </p>
            </div>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={openCreateFromSimulator}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              <span>حفظ المحاكاة كباقة B2B</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block text-[var(--app-muted)] font-semibold mb-1">
              ميزانية العقد ({currency})
            </label>
            <input
              type="number"
              min={0}
              value={b2bBudget}
              onChange={(e) => setB2bBudget(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
            />
          </div>
          <div>
            <label className="block text-[var(--app-muted)] font-semibold mb-1">
              عدد القسائم / الأكواد
            </label>
            <input
              type="number"
              min={1}
              value={b2bCoupons}
              onChange={(e) => setB2bCoupons(Number(e.target.value) || 1)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
            />
          </div>
          <div>
            <label className="block text-[var(--app-muted)] font-semibold mb-1">
              رسوم الإصدار (%)
            </label>
            <input
              type="number"
              min={0}
              step="0.5"
              value={b2bIssuancePct}
              onChange={(e) => setB2bIssuancePct(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
            />
          </div>
          <div>
            <label className="block text-[var(--app-muted)] font-semibold mb-1">
              خصم التعاقد (%)
            </label>
            <input
              type="number"
              min={0}
              step="0.5"
              value={b2bDiscountPct}
              onChange={(e) => setB2bDiscountPct(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
            />
          </div>
          <div>
            <label className="block text-[var(--app-muted)] font-semibold mb-1">
              معدل الاستخدام (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={b2bRedeemPct}
              onChange={(e) => setB2bRedeemPct(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
            <p className="text-[11px] text-[var(--app-muted)]">قيمة الكوبون الواحد</p>
            <p className="text-lg font-bold font-mono mt-1">
              {b2bCalc.couponValue.toFixed(2)} {currency}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
            <p className="text-[11px] text-[var(--app-muted)]">عائد رسوم الإصدار</p>
            <p className="text-lg font-bold font-mono mt-1">
              {b2bCalc.issuanceRevenue.toLocaleString('en-US')} {currency}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
            <p className="text-[11px] text-[var(--app-muted)]">الرصيد غير المستخدم (Breakage)</p>
            <p className="text-lg font-bold font-mono mt-1">
              {b2bCalc.unredeemedBreakage.toLocaleString('en-US')} {currency}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
            <p className="text-[11px] text-[var(--app-muted)]">صافي الفاتورة للعميل</p>
            <p className="text-lg font-bold font-mono text-[var(--app-accent)] mt-1">
              {b2bCalc.totalToClient.toLocaleString('en-US')} {currency}
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Actions Bar */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الباقة، الكود، العميل المؤسسي، أو الشريك الميداني..."
            className="w-full bg-transparent text-xs text-[var(--app-text)] outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'الكل' | B2BPackageStatus)}
            className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
          >
            <option value="الكل">جميع الحالات ({packages.length})</option>
            {PACKAGE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          {canEdit && (
            <button
              type="button"
              onClick={openCreateFromSimulator}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة باقة جديدة</span>
            </button>
          )}
        </div>
      </div>

      {/* Packages Interactive Cards */}
      {loading ? (
        <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
          جاري تحميل باقات الشركات والعقود...
        </div>
      ) : filteredPackages.length === 0 ? (
        <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)] space-y-3">
          <p>لا توجد باقات شركات مطابقة للبحث الحالي.</p>
          {canEdit && (
            <button
              type="button"
              onClick={openCreateFromSimulator}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إنشاء أول باقة شركات B2B</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPackages.map((pkg) => {
            const unitVal = pkg.budget / Math.max(1, pkg.couponsCount);
            const netTotal =
              pkg.budget +
              pkg.budget * (pkg.issuancePct / 100) -
              pkg.budget * (pkg.discountPct / 100);
            return (
              <div
                key={pkg.id}
                className="card-2027 p-5 flex flex-col justify-between gap-4 border border-[var(--app-border)] hover:border-[var(--app-accent)]/50 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono font-bold text-[var(--app-accent)] block">
                        {pkg.packageCode} · {pkg.packageType}
                      </span>
                      <h4 className="text-sm font-bold text-[var(--app-heading)] mt-0.5 leading-snug">
                        {pkg.title}
                      </h4>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${
                        STATUS_BADGE[pkg.status]
                      }`}
                    >
                      {pkg.status}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 text-[var(--app-text)]">
                      <Briefcase className="w-3.5 h-3.5 text-[var(--app-muted)] shrink-0" />
                      <span className="font-semibold truncate">{pkg.clientName}</span>
                    </div>
                    {pkg.partnerName && (
                      <div className="flex items-center gap-1.5 text-[var(--app-accent)]">
                        <Handshake className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-semibold truncate">شريك ميداني: {pkg.partnerName}</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] p-3 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
                    <div>
                      <span className="text-[var(--app-muted)] block">الميزانية الأساسية</span>
                      <span className="font-mono font-bold">
                        {pkg.budget.toLocaleString('en-US')} {currency}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--app-muted)] block">صافي الفاتورة</span>
                      <span className="font-mono font-bold text-[var(--app-accent)]">
                        {netTotal.toLocaleString('en-US')} {currency}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--app-muted)] block">الكوبونات / الحصص</span>
                      <span className="font-mono font-bold">
                        {pkg.couponsCount.toLocaleString('en-US')} ({unitVal.toFixed(0)} {currency})
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--app-muted)] block">المدة / الصلاحية</span>
                      <span className="font-mono font-bold">{pkg.validityDays} يوماً</span>
                    </div>
                  </div>

                  {pkg.terms && (
                    <p className="text-xs text-[var(--app-muted)] leading-relaxed">{pkg.terms}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-[var(--app-border)] space-y-2">
                  {canEdit && (
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[var(--app-muted)]">تغيير الحالة:</span>
                      <select
                        value={pkg.status}
                        onChange={(e) =>
                          handleQuickStatus(pkg, e.target.value as B2BPackageStatus)
                        }
                        className="px-2 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px] font-semibold"
                      >
                        {PACKAGE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyPackageOffer(pkg)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] hover:bg-[var(--app-surface)] text-[11px] font-semibold cursor-pointer"
                      title="نسخ تفاصيل العرض لإرساله لأي عميل أو زميل"
                    >
                      <Copy className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                      <span>نسخ العرض</span>
                    </button>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openHandoffModal(pkg)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--app-accent)]/12 text-[var(--app-accent)] hover:bg-[var(--app-accent)]/20 text-[11px] font-bold cursor-pointer"
                        title="إسناد هذه الباقة كمهمة متابعة لموظف"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>إسناد لموظف</span>
                      </button>
                    )}

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditPackage(pkg)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>
                    )}

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(pkg)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-[11px] font-semibold cursor-pointer mr-auto"
                        title="حذف الباقة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Package Popup Modal */}
      {formOpen && canEdit && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormOpen(false);
          }}
        >
          <form
            onSubmit={handleSavePackage}
            className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                {editingId ? 'تعديل باقة الشركات B2B' : 'إنشاء باقة شركات وعقود جديدة (B2B)'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">كود الباقة</label>
                <input
                  type="text"
                  dir="ltr"
                  value={fCode}
                  onChange={(e) => setFCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">اسم الباقة / العرض *</label>
                <input
                  type="text"
                  required
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="مثال: باقة رحلات الموظفين — 500 كوبون شهرياً"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">النوع</label>
                <select
                  value={fType}
                  onChange={(e) => setFType(e.target.value as B2BPackageRecord['packageType'])}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {PACKAGE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">الشركة / العميل المستهدف</label>
                <input
                  type="text"
                  value={fClient}
                  onChange={(e) => setFClient(e.target.value)}
                  placeholder="اسم الشركة أو الفئة..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">ربط بشريك ميداني (اختياري)</label>
                <select
                  value={fPartnerId}
                  onChange={(e) => setFPartnerId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  <option value="">بدون ربط مباشر بشريك</option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr} ({p.partnerCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">الميزانية ({currency})</label>
                <input
                  type="number"
                  min={0}
                  value={fBudget}
                  onChange={(e) => setFBudget(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">عدد القسائم / الكوبونات</label>
                <input
                  type="number"
                  min={1}
                  value={fCoupons}
                  onChange={(e) => setFCoupons(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">مدة الصلاحية (يوم)</label>
                <input
                  type="number"
                  min={1}
                  value={fValidity}
                  onChange={(e) => setFValidity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">رسوم الإصدار (%)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={fIssuance}
                  onChange={(e) => setFIssuance(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">خصم التعاقد (%)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={fDiscount}
                  onChange={(e) => setFDiscount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">الحالة</label>
                <select
                  value={fStatus}
                  onChange={(e) => setFStatus(e.target.value as B2BPackageStatus)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                >
                  {PACKAGE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block font-semibold mb-1">الشروط ونطاق التشغيل</label>
                <textarea
                  rows={2}
                  value={fTerms}
                  onChange={(e) => setFTerms(e.target.value)}
                  placeholder="الحد الأقصى للرحلة، ضوابط الاستخدام، دورة الفوترة..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block font-semibold mb-1">ملاحظات للمشاركة والمتابعة</label>
                <input
                  type="text"
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة الباقة'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Handoff as Task Modal */}
      {handoffTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHandoffTarget(null);
          }}
        >
          <form
            onSubmit={handleSendHandoffTask}
            className="card-2027 w-full max-w-xl p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--app-border)]">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                تسليم وإسناد باقة B2B لموظف للمتابعة
              </h3>
              <button
                type="button"
                onClick={() => setHandoffTarget(null)}
                className="p-1.5 rounded-lg border border-[var(--app-border)] text-[var(--app-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[var(--app-surface-2)]/60 border border-[var(--app-border)]">
              <p className="font-bold">{handoffTarget.title}</p>
              <p className="text-[var(--app-muted)] mt-0.5">
                {handoffTarget.packageCode} · {handoffTarget.clientName} ·{' '}
                {handoffTarget.budget.toLocaleString('en-US')} {currency}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">الموظف المستلم للمعلومة والمهمة</label>
                <select
                  value={handoffAssigneeId}
                  onChange={(e) => setHandoffAssigneeId(e.target.value)}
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
                  value={handoffPriority}
                  onChange={(e) =>
                    setHandoffPriority(e.target.value as 'حرجة' | 'عالية' | 'متوسطة')
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  <option value="حرجة">حرجة</option>
                  <option value="عالية">عالية</option>
                  <option value="متوسطة">متوسطة</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">تاريخ الاستحقاق</label>
                <input
                  type="date"
                  value={handoffDueDate}
                  onChange={(e) => setHandoffDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">رسالة التوجيه والتفاصيل</label>
                <input
                  type="text"
                  value={handoffNote}
                  onChange={(e) => setHandoffNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
              <button
                type="button"
                onClick={() => setHandoffTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={handoffBusy || !handoffAssigneeId}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{handoffBusy ? 'جاري الإرسال...' : 'إسناد المهمة وإرسال المعلومة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="card-2027 w-full max-w-md p-5 bg-[var(--app-surface)] shadow-2xl space-y-4 text-xs">
            <h3 className="text-sm font-bold text-red-600 dark:text-red-400">
              تأكيد حذف باقة الشركات B2B
            </h3>
            <p className="text-[var(--app-text)]">
              هل تريد حذف الباقة <strong>{deleteTarget.title}</strong> ({deleteTarget.packageCode})؟
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
