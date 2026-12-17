import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Edit3,
  Eye,
  GitBranch,
  KeyRound,
  Link2,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { ADVERTISING_PARTNERS_SEED } from '../data/partnersSeedData';
import type {
  AppUserAccount,
  PartnerBranchRecord,
  PartnerInspectionChecklist,
  PartnerInspectionItem,
  PartnerInspectionPhoto,
  PartnerRecord,
  PartnerStaffMember,
  VehicleInspectionAdminStatus,
} from '../types/crm';
import {
  getPartnerInspectionsLocal,
  getPartnersRegistryLocal,
  loadPartnerInspections,
  loadPartnersRegistry,
  reviewPartnerInspection,
  savePartnerRecord,
} from '../lib/dataService';
import {
  getAppUsers,
  isSuperAdminAccount,
  loadAppUsersFromSupabase,
  quickAuthenticateUserAsync,
  fetchQuickLoginAccounts,
  ROLE_PRESET_TEMPLATES,
  resetUserPasswordToDefault,
  saveAppUser,
  toggleUserActiveStatus,
} from '../lib/authPermissions';

interface PartnersManagementViewProps {
  currentUser: AppUserAccount;
  canEdit?: boolean;
  sectionMode?: 'partners' | 'inspections' | 'accounts';
  refreshTick?: number;
  onSwitchAccount?: (user: AppUserAccount) => void;
}

type AdminTab = 'partners' | 'inspections' | 'accounts';

const CATEGORY_LABELS: Record<PartnerRecord['categoryId'], string> = {
  community: 'مغاسل وورش محلية',
  automotive: 'مراكز صيانة وإطارات',
  brand: 'علامات تجارية وأكشاك',
  enterprise: 'مؤسسات وأساطيل نقل',
};

const TIER_LABELS: Record<PartnerRecord['tierId'], { label: string; cls: string }> = {
  standard: { label: 'قياسي', cls: 'text-slate-600 dark:text-slate-300' },
  silver: { label: 'فضي', cls: 'text-blue-700 dark:text-blue-400' },
  gold: { label: 'ذهبي', cls: 'text-amber-700 dark:text-amber-400' },
  platinum: { label: 'بلاتيني', cls: 'text-purple-700 dark:text-purple-400' },
};

const STAFF_DEPTS: PartnerStaffMember['department'][] = [
  'إدارة عليا',
  'تشغيل وفحص',
  'استقبال',
  'مالية وحسابات',
  'فني ميداني',
];

const CHECKLIST_LABELS: Array<{ key: keyof PartnerInspectionChecklist; label: string }> = [
  { key: 'engineAndCooling', label: 'المحرك ودورة التبريد' },
  { key: 'brakesAndTires', label: 'المكابح والإطارات والعفشة' },
  { key: 'acAndLights', label: 'التكييف والكهرباء والإضاءة' },
  { key: 'bodyAndInterior', label: 'الهيكل والنظافة العامة' },
  { key: 'safetyKit', label: 'طفاية الحريق والمثلث والإستبن' },
];

function contractDaysRemaining(endDate?: string): number | null {
  if (!endDate) return null;
  const parsed = Date.parse(endDate);
  if (Number.isNaN(parsed)) return null;
  return Math.ceil((parsed - Date.now()) / (1000 * 60 * 60 * 24));
}

export const PartnersManagementView: React.FC<PartnersManagementViewProps> = ({
  currentUser,
  canEdit = true,
  sectionMode = 'partners',
  refreshTick = 0,
  onSwitchAccount,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(sectionMode);
  const [accountsSearch, setAccountsSearch] = useState('');
  const [accountsStatusFilter, setAccountsStatusFilter] = useState<'all' | 'active' | 'disabled' | 'none'>('all');
  const [partners, setPartners] = useState<PartnerRecord[]>(() => getPartnersRegistryLocal());
  const [inspections, setInspections] = useState<PartnerInspectionItem[]>(() =>
    getPartnerInspectionsLocal()
  );
  const [appUsers, setAppUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [quickLoginEnabled, setQuickLoginEnabled] = useState(false);
  const [switchingUserId, setSwitchingUserId] = useState<string | null>(null);

  const canManagePartnerAccounts =
    canEdit &&
    (isSuperAdminAccount(currentUser) ||
      Boolean(currentUser.canViewAdminDetails) ||
      currentUser.rolePreset === 'ops' ||
      currentUser.rolePreset === 'it');

  const internalEmployees = useMemo(
    () => appUsers.filter((u) => u.rolePreset !== 'field_partner' && u.accountType !== 'external_partner'),
    [appUsers]
  );

  useEffect(() => {
    setActiveTab(sectionMode);
    setActivePartnerDetail(null);
    setActiveInspection(null);
  }, [sectionMode]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      loadPartnersRegistry(),
      loadPartnerInspections(),
      loadAppUsersFromSupabase(),
    ]).then(([pList, iList, uList]) => {
      if (!mounted) return;
      setPartners(pList);
      setInspections(iList);
      setAppUsers(uList);
    });
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  useEffect(() => {
    let mounted = true;
    fetchQuickLoginAccounts().then((res) => {
      if (mounted) setQuickLoginEnabled(res.enabled);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // ---------- Partner Filters & Modals ----------
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedGovernorate, setSelectedGovernorate] = useState<string>('all');
  const [showPartnerModal, setShowPartnerModal] = useState(false);
  const [editingPartner, setEditingPartner] = useState<PartnerRecord | null>(null);
  const [activePartnerDetail, setActivePartnerDetail] = useState<PartnerRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Basic + Legal Partner Form State
  const [pCode, setPCode] = useState('');
  const [pNameAr, setPNameAr] = useState('');
  const [pNameEn, setPNameEn] = useState('');
  const [pCat, setPCat] = useState<PartnerRecord['categoryId']>('automotive');
  const [pTier, setPTier] = useState<PartnerRecord['tierId']>('standard');
  const [pStatus, setPStatus] = useState<PartnerRecord['status']>('active');
  const [pGov, setPGov] = useState('القاهرة');
  const [pAddress, setPAddress] = useState('');
  const [pHours, setPHours] = useState('');
  const [pServices, setPServices] = useState('');
  const [pCr, setPCr] = useState('');
  const [pTax, setPTax] = useState('');

  // Internal Ownership & Contract Lifecycle State
  const [pAcquiredBy, setPAcquiredBy] = useState('');
  const [pContractedBy, setPContractedBy] = useState('');
  const [pAccountManager, setPAccountManager] = useState('');
  const [pContractStart, setPContractStart] = useState('');
  const [pContractEnd, setPContractEnd] = useState('');
  const [pContractSummary, setPContractSummary] = useState('');

  // Partner Leadership & Multi-Role Contacts State
  const [pOwnerName, setPOwnerName] = useState('');
  const [pOwnerPhone, setPOwnerPhone] = useState('');
  const [pContact, setPContact] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pOpsName, setPOpsName] = useState('');
  const [pOpsPhone, setPOpsPhone] = useState('');
  const [pFinanceName, setPFinanceName] = useState('');
  const [pFinancePhone, setPFinancePhone] = useState('');

  // Single vs Multi-Branch & Partner Staff Liaison Mapping State
  const [pMultiBranch, setPMultiBranch] = useState(false);
  const [pBranches, setPBranches] = useState<PartnerBranchRecord[]>([]);
  const [pStaff, setPStaff] = useState<PartnerStaffMember[]>([]);

  // Partner Login Account Modal State
  const [accountModalPartner, setAccountModalPartner] = useState<PartnerRecord | null>(null);
  const [accUsername, setAccUsername] = useState('');
  const [accPassword, setAccPassword] = useState('');
  const [accActive, setAccActive] = useState(true);
  const [accSaving, setAccSaving] = useState(false);
  const [accError, setAccError] = useState<string | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Inspections Queue Filters & Modal
  const [inspSearch, setInspSearch] = useState('');
  const [inspVerdictFilter, setInspVerdictFilter] = useState<string>('all');
  const [inspStatusFilter, setInspStatusFilter] = useState<string>('all');
  const [activeInspection, setActiveInspection] = useState<PartnerInspectionItem | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<PartnerInspectionPhoto | null>(null);

  const showNotice = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const getLinkedAccount = (partner: PartnerRecord): AppUserAccount | undefined => {
    return appUsers.find(
      (u) =>
        u.rolePreset === 'field_partner' &&
        ((partner.linkedUserId && u.id === partner.linkedUserId) ||
          (partner.linkedUsername &&
            u.username.toLowerCase() === partner.linkedUsername.toLowerCase()) ||
          u.linkedPartnerId === partner.id ||
          u.linkedPartnerCode === partner.partnerCode)
    );
  };

  const openAddPartnerModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const nextCode = `PRT-AUT-${String(partners.length + 101).padStart(3, '0')}`;

    setEditingPartner(null);
    setFormError(null);
    setPCode(nextCode);
    setPNameAr('');
    setPNameEn('');
    setPCat('automotive');
    setPTier('standard');
    setPStatus('active');
    setPGov('القاهرة');
    setPAddress('');
    setPHours('يومياً 09:00 صباحاً — 10:00 مساءً');
    setPServices('');
    setPCr('');
    setPTax('');

    setPAcquiredBy(currentUser.displayLabel || '');
    setPContractedBy(currentUser.displayLabel || '');
    setPAccountManager('');
    setPContractStart(today);
    setPContractEnd(nextYear);
    setPContractSummary('');

    setPOwnerName('');
    setPOwnerPhone('');
    setPContact('');
    setPPhone('');
    setPEmail('');
    setPOpsName('');
    setPOpsPhone('');
    setPFinanceName('');
    setPFinancePhone('');

    setPMultiBranch(false);
    setPBranches([
      {
        id: `br-${Date.now()}`,
        branchCode: `BR-${nextCode.replace(/[^A-Z0-9]/g, '')}-01`,
        branchName: 'الفرع الرئيسي',
        governorate: 'القاهرة',
        district: '',
        address: '',
        workingHours: 'يومياً 09:00 صباحاً — 10:00 مساءً',
        branchManagerName: '',
        branchManagerPhone: '',
        dailyCapacityVehicles: 15,
        isMainBranch: true,
        active: true,
      },
    ]);
    setPStaff([]);
    setShowPartnerModal(true);
  };

  const openEditPartnerModal = (partner: PartnerRecord) => {
    setEditingPartner(partner);
    setFormError(null);
    setPCode(partner.partnerCode);
    setPNameAr(partner.nameAr);
    setPNameEn(partner.nameEn);
    setPCat(partner.categoryId);
    setPTier(partner.tierId);
    setPStatus(partner.status);
    setPGov(partner.governorate);
    setPAddress(partner.address);
    setPHours(partner.workingHours || '');
    setPServices(partner.servicesOffered || '');
    setPCr(partner.commercialRegister);
    setPTax(partner.taxCard);

    setPAcquiredBy(partner.acquiredByName || '');
    setPContractedBy(partner.contractedByName || '');
    setPAccountManager(partner.accountManagerName || '');
    setPContractStart(partner.contractStartDate || '');
    setPContractEnd(partner.contractEndDate || '');
    setPContractSummary(partner.contractSummary || '');

    setPOwnerName(partner.ownerName || '');
    setPOwnerPhone(partner.ownerPhone || '');
    setPContact(partner.contactPerson);
    setPPhone(partner.phone);
    setPEmail(partner.email);
    setPOpsName(partner.operationsContactName || '');
    setPOpsPhone(partner.operationsContactPhone || '');
    setPFinanceName(partner.financeContactName || '');
    setPFinancePhone(partner.financeContactPhone || '');

    const existingBranches = partner.branches ? [...partner.branches] : [];
    setPMultiBranch(Boolean(partner.hasMultipleBranches || existingBranches.length > 1));
    setPBranches(existingBranches);
    setPStaff(partner.partnerStaff ? [...partner.partnerStaff] : []);
    setShowPartnerModal(true);
  };

  const handleAddBranchRow = () => {
    const nextIdx = String(pBranches.length + 1).padStart(2, '0');
    const cleanCode = (pCode || 'PRT').replace(/[^A-Z0-9]/gi, '').toUpperCase();
    setPBranches((prev) => [
      ...prev,
      {
        id: `br-${Date.now()}-${prev.length}`,
        branchCode: `BR-${cleanCode}-${nextIdx}`,
        branchName: prev.length === 0 ? 'الفرع الرئيسي' : `فرع رقم ${prev.length + 1}`,
        governorate: pGov || 'القاهرة',
        district: '',
        address: '',
        workingHours: pHours || '09:00 صباحاً — 10:00 مساءً',
        branchManagerName: '',
        branchManagerPhone: '',
        dailyCapacityVehicles: 15,
        isMainBranch: prev.length === 0,
        active: true,
      },
    ]);
  };

  const handleUpdateBranchRow = (
    idx: number,
    patch: Partial<PartnerBranchRecord>
  ) => {
    setPBranches((prev) =>
      prev.map((br, i) => {
        if (patch.isMainBranch) {
          return i === idx ? { ...br, ...patch, isMainBranch: true } : { ...br, isMainBranch: false };
        }
        return i === idx ? { ...br, ...patch } : br;
      })
    );
  };

  const handleRemoveBranchRow = (idx: number) => {
    setPBranches((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddStaffRow = () => {
    setPStaff((prev) => [
      ...prev,
      {
        id: `st-${Date.now()}-${prev.length}`,
        name: '',
        roleTitle: '',
        department: 'تشغيل وفحص',
        phone: '',
        branchName: pBranches[0]?.branchName || 'الفرع الرئيسي',
        internalLiaisonName: pAccountManager || '',
        notes: '',
      },
    ]);
  };

  const handleUpdateStaffRow = (idx: number, patch: Partial<PartnerStaffMember>) => {
    setPStaff((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const handleRemoveStaffRow = (idx: number) => {
    setPStaff((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pNameAr.trim() || !pPhone.trim()) {
      setFormError('يرجى إدخال اسم الشريك ورقم الهاتف على الأقل.');
      return;
    }
    setFormError(null);

    const cleanedBranches = pBranches
      .filter((b) => b.branchName.trim() || b.address.trim())
      .map((b, idx) => ({
        ...b,
        branchCode: b.branchCode.trim() || `BR-${idx + 1}`,
        branchName: b.branchName.trim() || `فرع ${idx + 1}`,
        governorate: b.governorate.trim() || pGov.trim() || 'القاهرة',
      }));

    const cleanedStaff = pStaff
      .filter((s) => s.name.trim())
      .map((s) => ({
        ...s,
        name: s.name.trim(),
        roleTitle: s.roleTitle.trim() || 'مسؤول ميداني',
        phone: s.phone.trim(),
        internalLiaisonName: s.internalLiaisonName?.trim() || '',
      }));

    const record: PartnerRecord = {
      id: editingPartner?.id || `partner-${Date.now()}`,
      partnerCode: pCode.trim() || `PRT-AUT-${Date.now().toString().slice(-3)}`,
      nameAr: pNameAr.trim(),
      nameEn: pNameEn.trim() || pNameAr.trim(),
      categoryId: pCat,
      tierId: pTier,
      status: pStatus,
      acquiredByName: pAcquiredBy.trim(),
      contractedByName: pContractedBy.trim(),
      accountManagerName: pAccountManager.trim(),
      contractStartDate: pContractStart.trim(),
      contractEndDate: pContractEnd.trim(),
      contractSummary: pContractSummary.trim(),
      ownerName: pOwnerName.trim(),
      ownerPhone: pOwnerPhone.trim(),
      contactPerson: pContact.trim() || pOwnerName.trim() || 'غير محدد',
      phone: pPhone.trim(),
      email: pEmail.trim() || 'partner@company.example',
      operationsContactName: pOpsName.trim(),
      operationsContactPhone: pOpsPhone.trim(),
      financeContactName: pFinanceName.trim(),
      financeContactPhone: pFinancePhone.trim(),
      governorate: pGov.trim() || cleanedBranches[0]?.governorate || 'القاهرة',
      address: pAddress.trim() || cleanedBranches[0]?.address || 'العنوان الرئيسي',
      hasMultipleBranches: pMultiBranch || cleanedBranches.length > 1,
      branches: cleanedBranches,
      partnerStaff: cleanedStaff,
      workingHours: pHours.trim(),
      servicesOffered: pServices.trim(),
      commercialRegister: pCr.trim() || 'CR-00000',
      taxCard: pTax.trim() || 'TX-00000',
      inspectionsCount: editingPartner?.inspectionsCount ?? 0,
      linkedUserId: editingPartner?.linkedUserId,
      linkedUsername: editingPartner?.linkedUsername,
      createdAt: editingPartner?.createdAt || new Date().toISOString().slice(0, 10),
    };

    const next = await savePartnerRecord(record);
    setPartners(next);
    setShowPartnerModal(false);
    if (activePartnerDetail?.id === record.id) {
      setActivePartnerDetail(record);
    }
    showNotice(editingPartner ? 'تم تحديث ملف الشريك والفروع بنجاح.' : 'تمت إضافة الشريك واعتماد ملفه.');
  };

  const openPartnerAccountModal = (partner: PartnerRecord) => {
    const existing = getLinkedAccount(partner);
    setAccountModalPartner(partner);
    setAccError(null);
    setCopiedCreds(false);
    setAccPassword('');
    if (existing) {
      setAccUsername(existing.username);
      setAccActive(existing.active);
    } else {
      const slug = partner.partnerCode
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 12);
      setAccUsername(slug || `partner${Date.now().toString().slice(-4)}`);
      setAccActive(true);
    }
  };

  const handleSavePartnerAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountModalPartner) return;
    const uname = accUsername.trim().toLowerCase();
    const pwd = accPassword.trim();
    if (!uname || uname.length < 3 || !/^[a-z0-9_.-]+$/.test(uname)) {
      setAccError('اسم الدخول يجب أن يتكون من 3 أحرف إنجليزية/أرقام على الأقل بدون مسافات.');
      return;
    }

    const existing = getLinkedAccount(accountModalPartner);
    if (!existing && pwd.length < 8) {
      setAccError('كلمة المرور يجب أن لا تقل عن 8 أحرف أو أرقام للحساب الجديد.');
      return;
    }
    if (existing && pwd.length > 0 && pwd.length < 8) {
      setAccError('في حال تغيير كلمة المرور، يجب أن لا تقل عن 8 أحرف أو أرقام.');
      return;
    }

    const duplicate = appUsers.find(
      (u) => u.username.toLowerCase() === uname && u.id !== existing?.id
    );
    if (duplicate) {
      setAccError(`اسم الدخول "${uname}" مستخدم بالفعل لحساب آخر.`);
      return;
    }

    setAccSaving(true);
    setAccError(null);
    const tpl = ROLE_PRESET_TEMPLATES.field_partner;
    const userObj: AppUserAccount = existing
      ? {
          ...existing,
          username: uname,
          ...(pwd.length >= 8 ? { password: pwd } : {}),
          displayLabel: `${accountModalPartner.nameAr}`,
          phone: accountModalPartner.phone,
          active: accActive,
          rolePreset: 'field_partner',
          roleCategory: 'employee',
          isSuperAdmin: false,
          accountType: 'external_partner',
          department: 'شركاء الميدان',
          allowedViews: ['partner-portal'],
          canAdd: true,
          canEdit: true,
          canExport: false,
          canViewCosts: false,
          canViewAdminDetails: false,
          canApproveFinancials: false,
          linkedPartnerId: accountModalPartner.id,
          linkedPartnerCode: accountModalPartner.partnerCode,
          updated_at: new Date().toISOString(),
        }
      : {
          id: `acc-partner-${Date.now()}`,
          username: uname,
          password: pwd,
          mustChangePassword: false,
          displayLabel: accountModalPartner.nameAr,
          adminNote: `حساب شريك ميداني خارجي (شاشة واحدة فقط) ${accountModalPartner.partnerCode}`,
          jobTitle: 'شريك ميداني خارجي',
          department: 'شركاء الميدان',
          accountType: 'external_partner',
          phone: accountModalPartner.phone,
          rolePreset: 'field_partner',
          roleCategory: 'employee',
          isSuperAdmin: false,
          active: accActive,
          allowedViews: tpl.allowedViews,
          exportableViews: tpl.exportableViews,
          canAdd: tpl.canAdd,
          canEdit: tpl.canEdit,
          canExport: tpl.canExport,
          canViewCosts: tpl.canViewCosts,
          canViewAdminDetails: tpl.canViewAdminDetails,
          canApproveFinancials: false,
          granularActions: tpl.granularActions,
          linkedPartnerId: accountModalPartner.id,
          linkedPartnerCode: accountModalPartner.partnerCode,
          updated_at: new Date().toISOString(),
        };

    const nextUsers = await saveAppUser(userObj);
    setAppUsers(nextUsers);

    const nextPartners = await savePartnerRecord({
      ...accountModalPartner,
      linkedUserId: userObj.id,
      linkedUsername: userObj.username,
    });
    setPartners(nextPartners);

    setAccSaving(false);
    setAccountModalPartner(null);
    showNotice(`تم إصدار وتفعيل حساب الشريك الخارجي (${uname}) بصلاحية شاشة البوابة فقط.`);
  };

  const handleToggleAccountStatus = async (userId: string, nextActive: boolean) => {
    const nextUsers = await toggleUserActiveStatus(userId, nextActive);
    setAppUsers(nextUsers);
    setAccActive(nextActive);
    showNotice(nextActive ? 'تم تفعيل حساب الشريك.' : 'تم إيقاف حساب الشريك مؤقتاً.');
  };

  const handleResetAccountPassword = async (userId: string) => {
    const pwd = accPassword.trim();
    if (pwd.length < 8) {
      setAccError('أدخل كلمة المرور الجديدة (8 أحرف على الأقل) أولاً ثم اضغط تحديث كلمة المرور.');
      return;
    }
    const nextUsers = await resetUserPasswordToDefault(userId, pwd);
    setAppUsers(nextUsers);
    setAccError(null);
    showNotice('تم تحديث كلمة مرور حساب الشريك بنجاح.');
  };

  const handleCopyCredentials = async () => {
    if (!accountModalPartner) return;
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    const text = [
      `بوابة الشريك الميداني — ${accountModalPartner.nameAr}`,
      `الرابط: ${url}`,
      `اسم المستخدم: ${accUsername}`,
      accPassword ? `كلمة المرور: ${accPassword}` : 'كلمة المرور: (حسب المسجلة لدى الشريك)',
      `كود الشريك: ${accountModalPartner.partnerCode}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const handleReviewInspection = async (status: VehicleInspectionAdminStatus) => {
    if (!activeInspection) return;
    setReviewSaving(true);
    const next = await reviewPartnerInspection(
      activeInspection.id,
      status,
      reviewNote,
      currentUser.displayLabel
    );
    setInspections(next);
    setReviewSaving(false);
    setActiveInspection(null);
    setReviewNote('');
    showNotice(
      status === 'approved_for_4b'
        ? `تم اعتماد المركبة (${activeInspection.plateNumber}) للتشغيل في المنظومة.`
        : `تم تسجيل رفض/إرجاع الكشف (${activeInspection.inspectionCode}).`
    );
  };

  const handleOpenPartnerPortalSandbox = async (userId: string) => {
    if (!onSwitchAccount) return;
    setSwitchingUserId(userId);
    try {
      const res = await quickAuthenticateUserAsync(userId);
      if (res.ok) {
        onSwitchAccount(res.user);
      } else {
        showNotice(res.error);
      }
    } finally {
      setSwitchingUserId(null);
    }
  };

  // ---------- Computed Stats & Filters ----------
  const filteredPartners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return partners.filter((p) => {
      const matchesSearch =
        !q ||
        p.nameAr.toLowerCase().includes(q) ||
        p.partnerCode.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.governorate.toLowerCase().includes(q) ||
        (p.accountManagerName || '').toLowerCase().includes(q) ||
        (p.contractedByName || '').toLowerCase().includes(q) ||
        (p.acquiredByName || '').toLowerCase().includes(q);
      const matchesCat = selectedCategory === 'all' || p.categoryId === selectedCategory;
      const matchesGov =
        selectedGovernorate === 'all' ||
        p.governorate === selectedGovernorate ||
        Boolean(p.branches?.some((b) => b.governorate === selectedGovernorate));
      return matchesSearch && matchesCat && matchesGov;
    });
  }, [partners, searchQuery, selectedCategory, selectedGovernorate]);

  const filteredInspections = useMemo(() => {
    const q = inspSearch.trim().toLowerCase();
    return inspections.filter((item) => {
      const matchesQ =
        !q ||
        item.inspectionCode.toLowerCase().includes(q) ||
        item.captainName.toLowerCase().includes(q) ||
        item.captainPhone.includes(q) ||
        item.plateNumber.toLowerCase().includes(q) ||
        item.partnerName.toLowerCase().includes(q) ||
        (item.branchName || '').toLowerCase().includes(q) ||
        item.vehicleMake.toLowerCase().includes(q) ||
        item.vehicleModel.toLowerCase().includes(q);
      const matchesV = inspVerdictFilter === 'all' || item.verdict === inspVerdictFilter;
      const matchesS =
        inspStatusFilter === 'all' || item.adminReviewStatus === inspStatusFilter;
      return matchesQ && matchesV && matchesS;
    });
  }, [inspections, inspSearch, inspVerdictFilter, inspStatusFilter]);

  const pendingInspectionsCount = inspections.filter(
    (i) => i.adminReviewStatus === 'pending_review'
  ).length;
  const activePortalAccountsCount = partners.filter((p) => {
    const acc = getLinkedAccount(p);
    return acc && acc.active;
  }).length;
  const totalBranchesCount = partners.reduce(
    (sum, p) => sum + Math.max(1, p.branches?.length || 0),
    0
  );

  const filteredAccountPartners = useMemo(() => {
    const q = accountsSearch.trim().toLowerCase();
    return partners.filter((p) => {
      const acc = getLinkedAccount(p);
      if (accountsStatusFilter === 'active' && (!acc || !acc.active)) return false;
      if (accountsStatusFilter === 'disabled' && (!acc || acc.active)) return false;
      if (accountsStatusFilter === 'none' && acc) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.partnerCode.toLowerCase().includes(q) ||
        (acc?.username || '').toLowerCase().includes(q) ||
        p.phone.includes(q)
      );
    });
  }, [partners, appUsers, accountsSearch, accountsStatusFilter]);

  const headerTitle =
    activeTab === 'inspections'
      ? 'كشوفات وفحص المركبات الواردة'
      : activeTab === 'accounts'
        ? 'حسابات الشركاء الميدانيين'
        : 'دليل الشركاء والعقود والفروع';

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Shared Datalist of Internal Employees */}
      <datalist id="company-internal-staff">
        {internalEmployees.map((emp) => (
          <option key={emp.id} value={emp.displayLabel}>
            {emp.department ? `${emp.displayLabel} — ${emp.department}` : emp.displayLabel}
          </option>
        ))}
      </datalist>

      {/* Clean Single-Elevation Header */}
      <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {activeTab === 'inspections' ? (
              <ClipboardCheck className="w-5 h-5 text-[var(--app-accent)] shrink-0" />
            ) : activeTab === 'accounts' ? (
              <KeyRound className="w-5 h-5 text-[var(--app-accent)] shrink-0" />
            ) : (
              <Users className="w-5 h-5 text-[var(--app-accent)] shrink-0" />
            )}
            <h2 className="text-base font-bold text-[var(--app-text)]">{headerTitle}</h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'partners' && canEdit && (
            <button
              type="button"
              onClick={openAddPartnerModal}
              className="px-4 py-2 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة شريك ميداني جديد</span>
            </button>
          )}
        </div>
      </div>

      {toastMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Compact KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">إجمالي الشركاء</p>
          <p className="text-xl font-bold tabular-nums mt-0.5">{partners.length}</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">نقاط وفروع التشغيل</p>
          <p className="text-xl font-bold tabular-nums text-[var(--app-accent)] mt-0.5">
            {totalBranchesCount}
          </p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">حسابات البوابة المفعلة</p>
          <p className="text-xl font-bold tabular-nums text-sky-600 dark:text-sky-400 mt-0.5">
            {activePortalAccountsCount}
          </p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">كشوفات بانتظار المراجعة</p>
          <p className="text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
            {pendingInspectionsCount}
          </p>
        </div>
      </div>

      {/* ==================== TAB 1: PARTNERS & DOSSIERS ==================== */}
      {activeTab === 'partners' && (
        <div className="space-y-4">
          <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم، كود الشريك، الهاتف، مسؤول التواصل لدينا، أو المحافظة..."
                className="w-full bg-transparent text-xs text-[var(--app-text)] outline-none"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
              >
                <option value="all">جميع أنواع الشراكة</option>
                <option value="community">المغاسل والورش المحلية</option>
                <option value="automotive">مراكز الصيانة والإطارات</option>
                <option value="brand">العلامات التجارية</option>
                <option value="enterprise">المؤسسات والأساطيل</option>
              </select>

              <select
                value={selectedGovernorate}
                onChange={(e) => setSelectedGovernorate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
              >
                <option value="all">جميع المحافظات</option>
                <option value="القاهرة">القاهرة</option>
                <option value="الجيزة">الجيزة</option>
                <option value="الإسكندرية">الإسكندرية</option>
                <option value="القليوبية">القليوبية</option>
              </select>
            </div>
          </div>

          <div className="card-2027 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  الشركاء الميدانيون (فحص وتجهيز المركبات)
                </h3>
              </div>
              <span className="text-xs font-semibold text-[var(--app-muted)] tabular-nums">
                {filteredPartners.length} شريك ميداني
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="ui-table-compact">
                <thead>
                  <tr>
                    <th>كود الشريك</th>
                    <th>الشريك والنشاط</th>
                    <th>الفروع والنطاق</th>
                    <th>التعاقد والمتابعة (لدينا)</th>
                    <th>مسؤولو الشريك</th>
                    <th>حساب البوابة</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPartners.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-[var(--app-muted)] text-xs">
                        لا توجد نتائج مطابقة لبحثك في شبكة الشركاء.
                      </td>
                    </tr>
                  ) : (
                    filteredPartners.map((item) => {
                      const tierInfo = TIER_LABELS[item.tierId] || TIER_LABELS.standard;
                      const linkedAcc = getLinkedAccount(item);
                      const branchCount = item.branches?.length || 1;
                      const daysLeft = contractDaysRemaining(item.contractEndDate);
                      return (
                        <tr key={item.id}>
                          <td>
                            <div className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                              {item.partnerCode}
                            </div>
                            <div className="font-mono text-[10px] text-[var(--app-muted)] tabular-nums">
                              {item.inspectionsCount} فحص
                            </div>
                          </td>
                          <td>
                            <div className="font-bold text-[var(--app-text)]">{item.nameAr}</div>
                            <div className="text-[11px] text-[var(--app-muted)]">
                              {CATEGORY_LABELS[item.categoryId] || item.categoryId} ·{' '}
                              <span className={`font-bold ${tierInfo.cls}`}>{tierInfo.label}</span>
                            </div>
                          </td>
                          <td>
                            <div className="font-semibold flex items-center gap-1">
                              <GitBranch className="w-3.5 h-3.5 text-[var(--app-accent)] shrink-0" />
                              <span>
                                {item.hasMultipleBranches || branchCount > 1
                                  ? `متعدد الفروع (${branchCount})`
                                  : 'فرع واحد'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--app-muted)] truncate max-w-[170px]">
                              {item.governorate} — {item.address}
                            </div>
                          </td>
                          <td>
                            <div className="text-xs">
                              <span className="text-[var(--app-muted)]">المتابعة: </span>
                              <span className="font-bold">{item.accountManagerName || 'غير محدد'}</span>
                            </div>
                            <div className="text-[11px] text-[var(--app-muted)]">
                              تعاقد: {item.contractedByName || '—'} · جاب: {item.acquiredByName || '—'}
                            </div>
                            {item.contractEndDate && (
                              <div
                                className={`text-[10px] font-mono font-bold mt-0.5 ${
                                  daysLeft !== null && daysLeft <= 45
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-[var(--app-muted)]'
                                }`}
                                dir="ltr"
                              >
                                ينتهي: {item.contractEndDate}
                              </div>
                            )}
                          </td>
                          <td>
                            <div className="font-semibold">{item.contactPerson}</div>
                            <div className="font-mono text-[11px] text-[var(--app-muted)]" dir="ltr">
                              {item.phone}
                            </div>
                            {item.partnerStaff && item.partnerStaff.length > 0 && (
                              <div className="text-[10px] text-sky-700 dark:text-sky-400 font-semibold">
                                {item.partnerStaff.length} موظفين مربوطين
                              </div>
                            )}
                          </td>
                          <td>
                            {linkedAcc ? (
                              <div className="space-y-0.5">
                                <div className="font-mono text-xs font-bold" dir="ltr">
                                  {linkedAcc.username}
                                </div>
                                <div
                                  className={`text-[10px] font-bold ${
                                    linkedAcc.active
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-red-600 dark:text-red-400'
                                  }`}
                                >
                                  {linkedAcc.active ? 'شاشة واحدة مفعّلة' : 'معطل مؤقتاً'}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-[var(--app-muted)]">بدون حساب</span>
                            )}
                          </td>
                          <td>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {canManagePartnerAccounts && (
                                <button
                                  type="button"
                                  onClick={() => openPartnerAccountModal(item)}
                                  className="px-2.5 py-1 rounded bg-[var(--app-sidebar)] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-90"
                                >
                                  <KeyRound className="w-3 h-3 text-[var(--app-gold)]" />
                                  <span>{linkedAcc ? 'الحساب' : 'إصدار حساب'}</span>
                                </button>
                              )}
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEditPartnerModal(item)}
                                  className="px-2 py-1 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>تعديل</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setActivePartnerDetail(item)}
                                className="px-2.5 py-1 rounded bg-[var(--app-surface-2)] hover:opacity-80 text-[11px] font-semibold cursor-pointer border border-[var(--app-border)]"
                              >
                                الملف الكامل
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card-2027 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--app-border)]">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-[var(--app-text)]">
                    النوع الثاني: شركاء الإعلان والترويج المشترك (قيد التمهيد والفتح قريباً)
                  </h3>
                  <p className="text-[11px] text-[var(--app-muted)] mt-0.5">
                    شراكات تسويقية وترويجية لنشر تطبيق 4B عبر العلامات التجارية وسلاسل التجزئة الكبرى (مستقلة عن فحص المركبات)
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[var(--app-accent)] tabular-nums">
                {ADVERTISING_PARTNERS_SEED.length} شركاء إعلان
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ADVERTISING_PARTNERS_SEED.map((adv) => (
                <div
                  key={adv.id}
                  className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[var(--app-text)]">{adv.nameAr}</p>
                      <p className="text-[11px] font-semibold text-[var(--app-accent)] mt-0.5">
                        {adv.productOrScale}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 shrink-0">
                      {adv.statusLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                    {adv.proposalSummary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: INCOMING VEHICLE INSPECTIONS ==================== */}
      {activeTab === 'inspections' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="card-2027 p-3.5">
              <p className="text-[11px] font-semibold text-[var(--app-muted)]">إجمالي الكشوفات</p>
              <p className="text-lg font-bold tabular-nums mt-0.5">{inspections.length}</p>
            </div>
            <div className="card-2027 p-3.5">
              <p className="text-[11px] font-semibold text-[var(--app-muted)]">بانتظار الاعتماد</p>
              <p className="text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                {inspections.filter((i) => i.adminReviewStatus === 'pending_review').length}
              </p>
            </div>
            <div className="card-2027 p-3.5">
              <p className="text-[11px] font-semibold text-[var(--app-muted)]">معتمدة للتشغيل</p>
              <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                {inspections.filter((i) => i.adminReviewStatus === 'approved_for_4b').length}
              </p>
            </div>
            <div className="card-2027 p-3.5">
              <p className="text-[11px] font-semibold text-[var(--app-muted)]">مرفوضة / بعيوب</p>
              <p className="text-lg font-bold tabular-nums text-red-600 dark:text-red-400 mt-0.5">
                {inspections.filter((i) => i.adminReviewStatus === 'rejected').length}
              </p>
            </div>
          </div>

          <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
              <input
                type="text"
                value={inspSearch}
                onChange={(e) => setInspSearch(e.target.value)}
                placeholder="بحث برقم اللوحة، الكابتن، الموديل، اسم الشريك أو الفرع، أو كود الفحص..."
                className="w-full bg-transparent text-xs outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={inspVerdictFilter}
                onChange={(e) => setInspVerdictFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
              >
                <option value="all">كل نتائج الفحص الميداني</option>
                <option value="fit">تصلح للتشغيل</option>
                <option value="conditional">تصلح بشروط</option>
                <option value="unfit">لا تصلح</option>
              </select>

              <select
                value={inspStatusFilter}
                onChange={(e) => setInspStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
              >
                <option value="all">كل حالات الاعتماد</option>
                <option value="pending_review">بانتظار مراجعة الإدارة</option>
                <option value="approved_for_4b">معتمدة للتشغيل</option>
                <option value="rejected">مرفوضة / معادة</option>
              </select>
            </div>
          </div>

          <div className="card-2027 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">سجل كشوفات وصور المركبات الواردة من الشركاء</h3>
              <span className="text-xs font-semibold text-[var(--app-muted)] tabular-nums">
                {filteredInspections.length} كشف
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="ui-table-compact">
                <thead>
                  <tr>
                    <th>كود الكشف</th>
                    <th>المركبة واللوحة</th>
                    <th>الكابتن</th>
                    <th>الشريك والفرع</th>
                    <th>الفحص والتقييم</th>
                    <th>الصور</th>
                    <th>اعتماد الإدارة</th>
                    <th>الإجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInspections.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-10 text-xs text-[var(--app-muted)]">
                        لا توجد كشوفات مركبات مطابقة للبحث الحالي.
                      </td>
                    </tr>
                  ) : (
                    filteredInspections.map((item) => {
                      const verdictLabel =
                        item.verdict === 'fit'
                          ? { text: 'تصلح للتشغيل', cls: 'text-emerald-600 dark:text-emerald-400' }
                          : item.verdict === 'conditional'
                            ? { text: 'تصلح بشروط', cls: 'text-amber-600 dark:text-amber-400' }
                            : { text: 'لا تصلح', cls: 'text-red-600 dark:text-red-400' };

                      const statusLabel =
                        item.adminReviewStatus === 'approved_for_4b'
                          ? { text: 'معتمد للتشغيل ✓', cls: 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10' }
                          : item.adminReviewStatus === 'rejected'
                            ? { text: 'مرفوض للتعديل', cls: 'border-red-500/40 text-red-700 dark:text-red-300 bg-red-500/10' }
                            : { text: 'قيد المراجعة', cls: 'border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10' };

                      const failedChecks = CHECKLIST_LABELS.filter((c) => !item.checks[c.key]);
                      const thumbPhoto = item.photos[0];

                      return (
                        <tr key={item.id}>
                          <td>
                            <div className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                              {item.inspectionCode}
                            </div>
                            <div className="text-[10px] font-mono text-[var(--app-muted)]" dir="ltr">
                              {item.createdAt.slice(0, 10)}
                            </div>
                          </td>
                          <td>
                            <div className="flex items-center gap-2.5">
                              {thumbPhoto && (
                                <button
                                  type="button"
                                  onClick={() => setLightboxPhoto(thumbPhoto)}
                                  className="w-12 h-9 rounded-md overflow-hidden border border-[var(--app-border)] shrink-0 cursor-pointer bg-slate-900"
                                  title="تكبير صورة المركبة"
                                >
                                  <img
                                    src={thumbPhoto.dataUrl}
                                    alt={item.plateNumber}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              )}
                              <div className="min-w-0">
                                <div className="font-bold">
                                  {item.vehicleMake} {item.vehicleModel} ({item.vehicleYear})
                                </div>
                                <div className="text-[11px] text-[var(--app-muted)]">
                                  لوحة: <span className="font-bold text-[var(--app-text)]">{item.plateNumber}</span> · {item.vehicleClass}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="font-semibold">{item.captainName}</div>
                            <div className="font-mono text-[11px] text-[var(--app-muted)]" dir="ltr">
                              {item.captainPhone}
                            </div>
                          </td>
                          <td>
                            <div className="font-semibold">{item.partnerName}</div>
                            <div className="text-[10px] text-[var(--app-muted)]">
                              {item.branchName ? `${item.branchName} · ` : ''}
                              <span className="font-mono" dir="ltr">{item.partnerCode}</span>
                            </div>
                          </td>
                          <td>
                            <div className={`text-xs font-bold ${verdictLabel.cls}`}>
                              {verdictLabel.text}
                            </div>
                            <div className="text-[10px] text-[var(--app-muted)]">
                              {failedChecks.length === 0
                                ? '5/5 بنود سليمة'
                                : `ملاحظات: ${failedChecks.map((f) => f.label).join('، ')}`}
                            </div>
                          </td>
                          <td className="font-mono text-xs tabular-nums">
                            {item.photos.length} صور
                          </td>
                          <td>
                            <span className={`px-2 py-0.5 rounded border text-[11px] font-bold whitespace-nowrap ${statusLabel.cls}`}>
                              {statusLabel.text}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveInspection(item);
                                setReviewNote(item.adminReviewNote || '');
                              }}
                              className="px-2.5 py-1 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>معاينة</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: PARTNER SINGLE-SCREEN PORTAL ACCOUNTS ==================== */}
      {activeTab === 'accounts' && (
        <div className="space-y-4">
          <div className="card-2027 p-4 bg-sky-500/5 border-sky-500/25 flex flex-wrap items-start justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-[var(--app-text)]">
                  عزل تام لحسابات الشركاء الميدانيين (شاشة بوابة فحص واحدة فقط)
                </p>
                <p className="text-[11px] text-[var(--app-muted)]">
                  عند دخول الشريك باسم المستخدم الخاص به من الهاتف أو المكتب، يفتح له نموذج فحص المركبة ورفع الصور وتحديث بيانات فرعه فقط — ولا تظهر له القائمة الجانبية أو بيانات موظفي الشركة الداخلية.
                </p>
              </div>
            </div>
          </div>

          <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
              <input
                type="text"
                value={accountsSearch}
                onChange={(e) => setAccountsSearch(e.target.value)}
                placeholder="بحث باسم الشريك، كود الشريك، اسم الدخول، أو الهاتف..."
                className="w-full bg-transparent text-xs text-[var(--app-text)] outline-none"
              />
            </div>

            <select
              value={accountsStatusFilter}
              onChange={(e) =>
                setAccountsStatusFilter(
                  e.target.value as 'all' | 'active' | 'disabled' | 'none'
                )
              }
              className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
            >
              <option value="all">جميع حسابات الشركاء</option>
              <option value="active">حسابات مفعّلة</option>
              <option value="disabled">حسابات معطلة</option>
              <option value="none">شركاء بدون حساب بوابة</option>
            </select>
          </div>

          <div className="card-2027 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--app-text)]">
                سجل صلاحيات ودخول الشركاء الميدانيين
              </h3>
              <span className="text-xs font-semibold text-[var(--app-muted)] tabular-nums">
                {filteredAccountPartners.length} شريك
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="ui-table-compact">
                <thead>
                  <tr>
                    <th>الشريك وكود المنصة</th>
                    <th>اسم الدخول (البوابة)</th>
                    <th>نطاق الصلاحية</th>
                    <th>مسؤول المتابعة لدينا</th>
                    <th>الحالة</th>
                    <th>إدارة الحساب</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAccountPartners.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-10 text-xs text-[var(--app-muted)]">
                        لا توجد حسابات شركاء مطابقة للبحث الحالي.
                      </td>
                    </tr>
                  ) : (
                    filteredAccountPartners.map((partner) => {
                      const linkedAcc = getLinkedAccount(partner);
                      return (
                        <tr key={partner.id}>
                          <td>
                            <div className="font-bold text-[var(--app-text)]">{partner.nameAr}</div>
                            <div className="text-[11px] font-mono text-[var(--app-accent)]" dir="ltr">
                              {partner.partnerCode}
                            </div>
                          </td>
                          <td>
                            {linkedAcc ? (
                              <div className="space-y-0.5">
                                <div className="font-mono text-xs font-bold" dir="ltr">
                                  {linkedAcc.username}
                                </div>
                                <div className="text-[10px] text-[var(--app-muted)]">
                                  كلمة مرور مشفرة (scrypt)
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-[var(--app-muted)]">لم يُصدر حساب بعد</span>
                            )}
                          </td>
                          <td>
                            <span className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                              شاشة فحص المركبات فقط
                            </span>
                            <div className="text-[10px] text-[var(--app-muted)]">
                              معزول عن الموظفين والإدارات
                            </div>
                          </td>
                          <td>
                            <div className="text-xs font-semibold">
                              {partner.accountManagerName || 'غير محدد'}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--app-muted)]" dir="ltr">
                              {partner.phone}
                            </div>
                          </td>
                          <td>
                            {linkedAcc ? (
                              <span
                                className={`text-xs font-bold ${
                                  linkedAcc.active
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-red-600 dark:text-red-400'
                                }`}
                              >
                                {linkedAcc.active ? 'مفعّل' : 'موقوف مؤقتاً'}
                              </span>
                            ) : (
                              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                                بانتظار الإصدار
                              </span>
                            )}
                          </td>
                          <td>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {canManagePartnerAccounts && (
                                <button
                                  type="button"
                                  onClick={() => openPartnerAccountModal(partner)}
                                  className="px-2.5 py-1 rounded bg-[var(--app-sidebar)] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-90 whitespace-nowrap"
                                >
                                  <KeyRound className="w-3 h-3 text-[var(--app-gold)]" />
                                  <span>{linkedAcc ? 'بيانات الدخول' : 'إصدار حساب'}</span>
                                </button>
                              )}
                              {quickLoginEnabled && linkedAcc && linkedAcc.active && onSwitchAccount && (
                                <button
                                  type="button"
                                  disabled={switchingUserId === linkedAcc.id}
                                  onClick={() => handleOpenPartnerPortalSandbox(linkedAcc.id)}
                                  className="px-2.5 py-1 rounded border border-[var(--app-accent)] text-[var(--app-accent)] bg-[var(--app-surface)] text-[11px] font-bold cursor-pointer hover:bg-[var(--app-surface-2)] whitespace-nowrap"
                                >
                                  {switchingUserId === linkedAcc.id ? 'جاري الدخول...' : 'تجربة البوابة'}
                                </button>
                              )}
                              {canManagePartnerAccounts && linkedAcc && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleAccountStatus(linkedAcc.id, !linkedAcc.active)
                                  }
                                  className="px-2 py-1 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  {linkedAcc.active ? 'إيقاف' : 'تفعيل'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADD / EDIT COMPREHENSIVE PARTNER DOSSIER ==================== */}
      {showPartnerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-4xl card-2027 p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3 sticky top-0 bg-[var(--app-surface)] z-10">
              <div>
                <h3 className="text-sm sm:text-base font-bold">
                  {editingPartner
                    ? `تعديل ملف الشريك الشامل (${editingPartner.partnerCode})`
                    : 'تسجيل شريك ميداني جديد — الملف الشامل'}
                </h3>
                <p className="text-[11px] text-[var(--app-muted)]">
                  ملف تعاقدي وتشغيلي متكامل: من استقطب وتعاقد، الفروع، وربط فريق الشريك بموظفي الشركة
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPartnerModal(false)}
                className="min-h-[36px] px-3 rounded-lg border border-[var(--app-border)] text-xs font-bold cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>

            <form onSubmit={handleSavePartner} className="space-y-5 text-xs">
              {formError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 font-semibold">
                  {formError}
                </div>
              )}

              {/* Section 1: Core Identity & Multi-branch toggle */}
              <section className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <h4 className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[var(--app-accent)]" />
                  <span>1. البيانات الأساسية والكيان</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">كود الشريك:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={pCode}
                      onChange={(e) => setPCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">اسم الشريك (عربي) *:</label>
                    <input
                      type="text"
                      required
                      value={pNameAr}
                      onChange={(e) => setPNameAr(e.target.value)}
                      placeholder="مركز الصقور لصيانة السيارات"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">اسم الشريك (إنجليزي):</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={pNameEn}
                      onChange={(e) => setPNameEn(e.target.value)}
                      placeholder="Al-Sokoor Auto"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">نوع الشراكة:</label>
                    <select
                      value={pCat}
                      onChange={(e) => setPCat(e.target.value as PartnerRecord['categoryId'])}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                    >
                      <option value="community">مغاسل وورش محلية</option>
                      <option value="automotive">مراكز صيانة وإطارات</option>
                      <option value="brand">علامات تجارية وأكشاك</option>
                      <option value="enterprise">مؤسسات وأساطيل نقل</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">الدرجة:</label>
                    <select
                      value={pTier}
                      onChange={(e) => setPTier(e.target.value as PartnerRecord['tierId'])}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                    >
                      <option value="standard">قياسي</option>
                      <option value="silver">فضي</option>
                      <option value="gold">ذهبي</option>
                      <option value="platinum">بلاتيني</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">الحالة:</label>
                    <select
                      value={pStatus}
                      onChange={(e) => setPStatus(e.target.value as PartnerRecord['status'])}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                    >
                      <option value="active">نشط ومعتمد</option>
                      <option value="pending_review">قيد المراجعة</option>
                      <option value="suspended">موقوف</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">نطاق الفروع:</label>
                    <select
                      value={pMultiBranch ? 'multi' : 'single'}
                      onChange={(e) => setPMultiBranch(e.target.value === 'multi')}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                    >
                      <option value="single">فرع / نقطة واحدة</option>
                      <option value="multi">شريك متعدد الفروع</option>
                    </select>
                  </div>
                </div>
              </section>

              {/* Section 2: Internal Ownership & Contract Dates */}
              <section className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <h4 className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4 text-[var(--app-accent)]" />
                  <span>2. ملكية التعاقد والمتابعة من طرف الشركة</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">
                      من استقطب الشريك (الذي جلبه):
                    </label>
                    <input
                      type="text"
                      list="company-internal-staff"
                      value={pAcquiredBy}
                      onChange={(e) => setPAcquiredBy(e.target.value)}
                      placeholder="اختر أو اكتب اسم الموظف"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">
                      الموظف الذي أتم التعاقد معه:
                    </label>
                    <input
                      type="text"
                      list="company-internal-staff"
                      value={pContractedBy}
                      onChange={(e) => setPContractedBy(e.target.value)}
                      placeholder="من أبرم ووقع العقد"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">
                      المسؤول عن التواصل والمتابعة لدينا:
                    </label>
                    <input
                      type="text"
                      list="company-internal-staff"
                      value={pAccountManager}
                      onChange={(e) => setPAccountManager(e.target.value)}
                      placeholder="منسق التشغيل / مدير الحساب"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">تاريخ بداية التعاقد:</label>
                    <input
                      type="date"
                      value={pContractStart}
                      onChange={(e) => setPContractStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">تاريخ انتهاء التعاقد:</label>
                    <input
                      type="date"
                      value={pContractEnd}
                      onChange={(e) => setPContractEnd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">ملخص شروط التعاقد:</label>
                    <input
                      type="text"
                      value={pContractSummary}
                      onChange={(e) => setPContractSummary(e.target.value)}
                      placeholder="نسبة الخصم / شروط التسوية / SLA"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                </div>
              </section>

              {/* Section 3: Partner Multi-Role Leadership Contacts */}
              <section className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <h4 className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-[var(--app-accent)]" />
                  <span>3. مسؤولو التواصل والقيادة لدى الشريك</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">المسؤول الرئيسي للتواصل:</label>
                    <input
                      type="text"
                      value={pContact}
                      onChange={(e) => setPContact(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">الهاتف الرئيسي *:</label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={pPhone}
                      onChange={(e) => setPPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">البريد الإلكتروني:</label>
                    <input
                      type="email"
                      dir="ltr"
                      value={pEmail}
                      onChange={(e) => setPEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">المالك / المدير العام:</label>
                      <input
                        type="text"
                        value={pOwnerName}
                        onChange={(e) => setPOwnerName(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">هاتف المالك:</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={pOwnerPhone}
                        onChange={(e) => setPOwnerPhone(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">مسؤول التشغيل:</label>
                      <input
                        type="text"
                        value={pOpsName}
                        onChange={(e) => setPOpsName(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">هاتف التشغيل:</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={pOpsPhone}
                        onChange={(e) => setPOpsPhone(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">المسؤول المالي:</label>
                      <input
                        type="text"
                        value={pFinanceName}
                        onChange={(e) => setPFinanceName(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">هاتف المالية:</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={pFinancePhone}
                        onChange={(e) => setPFinancePhone(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 4: Branches Builder (Single or Multi-branch) */}
              <section className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                    <GitBranch className="w-4 h-4 text-[var(--app-accent)]" />
                    <span>4. الفروع ومواقع الاستقبال ({pBranches.length})</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddBranchRow}
                    className="px-3 py-1.5 rounded-lg bg-[var(--app-sidebar)] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--app-gold)]" />
                    <span>إضافة فرع</span>
                  </button>
                </div>

                {pBranches.length === 0 ? (
                  <p className="text-[11px] text-[var(--app-muted)]">
                    لم يتم إضافة فروع تفصيلية بعد — اضغط "إضافة فرع" لتعريف الفرع الرئيسي أو الفروع المتعددة.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {pBranches.map((br, idx) => (
                      <div
                        key={br.id}
                        className="p-3 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] space-y-2"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={br.branchCode}
                            onChange={(e) => handleUpdateBranchRow(idx, { branchCode: e.target.value })}
                            placeholder="BR-01"
                            className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] font-mono text-left"
                          />
                          <input
                            type="text"
                            value={br.branchName}
                            onChange={(e) => handleUpdateBranchRow(idx, { branchName: e.target.value })}
                            placeholder="اسم الفرع (مثال: فرع مدينة نصر)"
                            className="md:col-span-2 px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] font-semibold"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold">
                              <input
                                type="checkbox"
                                checked={br.isMainBranch}
                                onChange={(e) =>
                                  handleUpdateBranchRow(idx, { isMainBranch: e.target.checked })
                                }
                              />
                              <span>رئيسي</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => handleRemoveBranchRow(idx)}
                              aria-label="حذف الفرع"
                              className="p-1.5 rounded text-red-600 hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                          <input
                            type="text"
                            value={br.governorate}
                            onChange={(e) => handleUpdateBranchRow(idx, { governorate: e.target.value })}
                            placeholder="المحافظة"
                            className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                          />
                          <input
                            type="text"
                            value={br.district || ''}
                            onChange={(e) => handleUpdateBranchRow(idx, { district: e.target.value })}
                            placeholder="المنطقة / الحي"
                            className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                          />
                          <input
                            type="text"
                            value={br.address}
                            onChange={(e) => handleUpdateBranchRow(idx, { address: e.target.value })}
                            placeholder="العنوان التفصيلي للفرع"
                            className="md:col-span-2 px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                          />
                          <input
                            type="number"
                            min={1}
                            value={br.dailyCapacityVehicles ?? 15}
                            onChange={(e) =>
                              handleUpdateBranchRow(idx, {
                                dailyCapacityVehicles: Number(e.target.value) || 0,
                              })
                            }
                            placeholder="طاقة/يوم"
                            title="الطاقة الاستيعابية اليومية (مركبة/يوم)"
                            className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] font-mono"
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={br.branchManagerName}
                            onChange={(e) =>
                              handleUpdateBranchRow(idx, { branchManagerName: e.target.value })
                            }
                            placeholder="مدير الفرع"
                            className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={br.branchManagerPhone}
                            onChange={(e) =>
                              handleUpdateBranchRow(idx, { branchManagerPhone: e.target.value })
                            }
                            placeholder="هاتف مدير الفرع"
                            className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] font-mono text-left"
                          />
                          <input
                            type="text"
                            value={br.workingHours}
                            onChange={(e) =>
                              handleUpdateBranchRow(idx, { workingHours: e.target.value })
                            }
                            placeholder="مواعيد عمل الفرع"
                            className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 5: Partner Staff <-> Internal Liaison Matrix */}
              <section className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-[var(--app-text)] flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 text-[var(--app-accent)]" />
                    <span>5. ربط فريق عمل الشريك بموظفينا ({pStaff.length})</span>
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddStaffRow}
                    className="px-3 py-1.5 rounded-lg bg-[var(--app-sidebar)] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[var(--app-gold)]" />
                    <span>إضافة فرد من الشريك</span>
                  </button>
                </div>

                {pStaff.length === 0 ? (
                  <p className="text-[11px] text-[var(--app-muted)]">
                    يمكنك إضافة مسؤولي التشغيل والمالية والفنيين لدى الشريك وتحديد الموظف المقابل لهم داخل شركتنا لمتابعتهم.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {pStaff.map((st, idx) => (
                      <div
                        key={st.id}
                        className="p-2.5 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] grid grid-cols-1 md:grid-cols-6 gap-2 items-center"
                      >
                        <input
                          type="text"
                          value={st.name}
                          onChange={(e) => handleUpdateStaffRow(idx, { name: e.target.value })}
                          placeholder="اسم الموظف لدى الشريك"
                          className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] font-semibold"
                        />
                        <input
                          type="text"
                          value={st.roleTitle}
                          onChange={(e) => handleUpdateStaffRow(idx, { roleTitle: e.target.value })}
                          placeholder="الدور / الوظيفة"
                          className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        />
                        <select
                          value={st.department}
                          onChange={(e) =>
                            handleUpdateStaffRow(idx, {
                              department: e.target.value as PartnerStaffMember['department'],
                            })
                          }
                          className="px-2 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                        >
                          {STAFF_DEPTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          dir="ltr"
                          value={st.phone}
                          onChange={(e) => handleUpdateStaffRow(idx, { phone: e.target.value })}
                          placeholder="الهاتف"
                          className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] font-mono text-left"
                        />
                        <input
                          type="text"
                          list="company-internal-staff"
                          value={st.internalLiaisonName || ''}
                          onChange={(e) =>
                            handleUpdateStaffRow(idx, { internalLiaisonName: e.target.value })
                          }
                          placeholder="الموظف المقابل لدينا"
                          className="px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)] font-semibold"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={st.branchName || ''}
                            onChange={(e) =>
                              handleUpdateStaffRow(idx, { branchName: e.target.value })
                            }
                            placeholder="الفرع"
                            className="w-full px-2 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveStaffRow(idx)}
                            aria-label="حذف"
                            className="p-1.5 rounded text-red-600 hover:bg-red-500/10 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 6: Address, Services, Legal */}
              <section className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <h4 className="text-xs font-bold text-[var(--app-text)]">6. المقر الرئيسي والبيانات القانونية والخدمات</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">المحافظة الرئيسية:</label>
                    <input
                      type="text"
                      value={pGov}
                      onChange={(e) => setPGov(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">العنوان التفصيلي الرئيسي:</label>
                    <input
                      type="text"
                      value={pAddress}
                      onChange={(e) => setPAddress(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">مواعيد العمل العامة:</label>
                    <input
                      type="text"
                      value={pHours}
                      onChange={(e) => setPHours(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">الخدمات المقدمة للأسطول والشركة:</label>
                    <input
                      type="text"
                      value={pServices}
                      onChange={(e) => setPServices(e.target.value)}
                      placeholder="فحص إطارات · ميكانيكا · غسيل"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">رقم السجل التجاري:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={pCr}
                      onChange={(e) => setPCr(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">البطاقة الضريبية:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={pTax}
                      onChange={(e) => setPTax(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                </div>
              </section>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPartnerModal(false)}
                  className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                >
                  حفظ الملف الشامل للشريك
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: PARTNER PORTAL ACCOUNT CREDENTIALS ==================== */}
      {accountModalPartner && canManagePartnerAccounts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg card-2027 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div>
                <p className="font-mono text-[11px] font-bold text-[var(--app-accent)]" dir="ltr">
                  {accountModalPartner.partnerCode}
                </p>
                <h3 className="text-sm font-bold">حساب شريك ميداني خارجي (صلاحية شاشة واحدة فقط)</h3>
              </div>
              <button
                type="button"
                onClick={() => setAccountModalPartner(null)}
                className="text-xs font-bold text-[var(--app-muted)] cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] text-xs space-y-1">
              <p className="font-bold">{accountModalPartner.nameAr}</p>
              <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">
                هذا حساب شريك خارجي وليس موظفاً داخلياً؛ يدخل من الموبايل أو الكمبيوتر على شاشة واحدة معزولة (تسجيل فحص مركبة وصورها، متابعة ردود الإدارة، وتحديث بيانات فروعه) دون أي وصول لشاشات CRM أو الإدارة.
              </p>
            </div>

            <form onSubmit={handleSavePartnerAccount} className="space-y-3 text-xs">
              {accError && (
                <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 font-bold">
                  {accError}
                </div>
              )}

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  اسم المستخدم للدخول (Username) *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={accUsername}
                  onChange={(e) => setAccUsername(e.target.value)}
                  placeholder="partner.user"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  كلمة المرور {getLinkedAccount(accountModalPartner) ? '(اختياري — اتركها فارغة للإبقاء على الحالية)' : '* (8 أحرف على الأقل)'}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  required={!getLinkedAccount(accountModalPartner)}
                  value={accPassword}
                  onChange={(e) => setAccPassword(e.target.value)}
                  placeholder={getLinkedAccount(accountModalPartner) ? 'أدخل كلمة مرور جديدة (8+ أحرف) إذا أردت تغييرها' : '8 أحرف أو أرقام على الأقل'}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)]">
                <span className="font-bold">حالة الحساب في البوابة</span>
                <label className="inline-flex items-center gap-2 cursor-pointer font-bold">
                  <input
                    type="checkbox"
                    checked={accActive}
                    onChange={(e) => setAccActive(e.target.checked)}
                  />
                  <span>{accActive ? 'مفعّل (شاشة واحدة)' : 'معطل مؤقتاً'}</span>
                </label>
              </div>

              {(() => {
                const existingAcc = getLinkedAccount(accountModalPartner);
                if (!existingAcc) return null;
                return (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleResetAccountPassword(existingAcc.id)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>تحديث كلمة المرور الآن</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleAccountStatus(existingAcc.id, !existingAcc.active)}
                      className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-bold cursor-pointer"
                    >
                      {existingAcc.active ? 'تعطيل الحساب فوراً' : 'تفعيل الحساب فوراً'}
                    </button>
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--app-border)]">
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedCreds ? 'تم نسخ بيانات الدخول ✓' : 'نسخ الرابط والبيانات للشريك'}</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountModalPartner(null)}
                    className="px-3.5 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={accSaving}
                    className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                  >
                    {accSaving ? 'جاري الحفظ...' : 'حفظ وتفعيل الحساب'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: PARTNER FULL 360 DOSSIER ==================== */}
      {activePartnerDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-4xl card-2027 p-6 space-y-5 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] pb-3">
              <div>
                <span className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                  {activePartnerDetail.partnerCode} ·{' '}
                  {activePartnerDetail.hasMultipleBranches ||
                  (activePartnerDetail.branches?.length || 0) > 1
                    ? `متعدد الفروع (${activePartnerDetail.branches?.length || 1})`
                    : 'فرع واحد'}
                </span>
                <h3 className="text-base font-bold mt-0.5">{activePartnerDetail.nameAr}</h3>
                <p className="text-[11px] text-[var(--app-muted)]">{activePartnerDetail.nameEn}</p>
              </div>
              <div className="flex items-center gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activePartnerDetail;
                      setActivePartnerDetail(null);
                      openEditPartnerModal(target);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل الملف</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActivePartnerDetail(null)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] font-bold cursor-pointer"
                >
                  ✕ إغلاق
                </button>
              </div>
            </div>

            {/* Ownership & Contract Lifecycle vs Partner Leadership */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1.5">
                <p className="font-bold text-[var(--app-accent)] mb-1">
                  ملكية التعاقد والمتابعة (من طرف الشركة)
                </p>
                <p>
                  <span className="text-[var(--app-muted)]">من استقطب الشريك: </span>
                  <span className="font-bold">{activePartnerDetail.acquiredByName || 'غير مسجل'}</span>
                </p>
                <p>
                  <span className="text-[var(--app-muted)]">المتعاقد معه (أبرم العقد): </span>
                  <span className="font-bold">{activePartnerDetail.contractedByName || 'غير مسجل'}</span>
                </p>
                <p>
                  <span className="text-[var(--app-muted)]">مسؤول التواصل والمتابعة لدينا: </span>
                  <span className="font-bold">{activePartnerDetail.accountManagerName || 'غير محدد'}</span>
                </p>
                <div className="flex flex-wrap gap-4 pt-1 font-mono">
                  <span>
                    <strong className="font-sans text-[var(--app-muted)]">بداية العقد: </strong>
                    {activePartnerDetail.contractStartDate || '—'}
                  </span>
                  <span>
                    <strong className="font-sans text-[var(--app-muted)]">انتهاء العقد: </strong>
                    {activePartnerDetail.contractEndDate || '—'}
                  </span>
                </div>
                {activePartnerDetail.contractSummary && (
                  <p className="pt-1 text-[var(--app-muted)] leading-relaxed">
                    {activePartnerDetail.contractSummary}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1.5">
                <p className="font-bold text-[var(--app-accent)] mb-1">
                  هيكل القيادة والتواصل لدى الشريك
                </p>
                <p>
                  <span className="text-[var(--app-muted)]">المالك / المدير العام: </span>
                  <span className="font-bold">{activePartnerDetail.ownerName || '—'}</span>
                  {activePartnerDetail.ownerPhone ? ` (${activePartnerDetail.ownerPhone})` : ''}
                </p>
                <p>
                  <span className="text-[var(--app-muted)]">المسؤول الرئيسي: </span>
                  <span className="font-bold">{activePartnerDetail.contactPerson}</span> ({activePartnerDetail.phone})
                </p>
                <p>
                  <span className="text-[var(--app-muted)]">التشغيل والفحص: </span>
                  <span className="font-bold">{activePartnerDetail.operationsContactName || '—'}</span>
                  {activePartnerDetail.operationsContactPhone ? ` (${activePartnerDetail.operationsContactPhone})` : ''}
                </p>
                <p>
                  <span className="text-[var(--app-muted)]">المالية والحسابات: </span>
                  <span className="font-bold">{activePartnerDetail.financeContactName || '—'}</span>
                  {activePartnerDetail.financeContactPhone ? ` (${activePartnerDetail.financeContactPhone})` : ''}
                </p>
                <div className="pt-1 border-t border-[var(--app-border)]/70 flex flex-wrap gap-3 font-mono text-[11px]">
                  <span>سجل: {activePartnerDetail.commercialRegister}</span>
                  <span>ضريبية: {activePartnerDetail.taxCard}</span>
                  <span>الدخول: {activePartnerDetail.linkedUsername || 'غير مصدر'} (شاشة واحدة)</span>
                </div>
              </div>
            </div>

            {/* Multi-Branch Directory */}
            <div className="space-y-2">
              <h4 className="font-bold flex items-center gap-1.5">
                <GitBranch className="w-4 h-4 text-[var(--app-accent)]" />
                <span>الفروع ونقاط الاستقبال ({activePartnerDetail.branches?.length || 0})</span>
              </h4>
              {!activePartnerDetail.branches || activePartnerDetail.branches.length === 0 ? (
                <div className="p-3 rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)]">
                  <p className="font-semibold">نقطة واحدة: {activePartnerDetail.governorate} — {activePartnerDetail.address}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activePartnerDetail.branches.map((br) => (
                    <div
                      key={br.id}
                      className="p-3.5 rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)] space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[var(--app-text)]">{br.branchName}</span>
                        <span className="font-mono text-[10px] font-bold text-[var(--app-accent)]" dir="ltr">
                          {br.branchCode} {br.isMainBranch ? '· رئيسي' : ''}
                        </span>
                      </div>
                      <p className="text-[var(--app-muted)]">
                        {br.governorate}{br.district ? ` — ${br.district}` : ''}: {br.address}
                      </p>
                      <p>
                        <span className="text-[var(--app-muted)]">مدير الفرع: </span>
                        <span className="font-semibold">{br.branchManagerName || '—'}</span>
                        {br.branchManagerPhone ? ` · ${br.branchManagerPhone}` : ''}
                      </p>
                      <p className="text-[11px] text-[var(--app-muted)]">
                        {br.workingHours} · الطاقة اليومية: <span className="font-mono font-bold">{br.dailyCapacityVehicles || 0}</span> مركبة
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Partner Staff <-> Internal Liaison Matrix */}
            <div className="space-y-2">
              <h4 className="font-bold flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-[var(--app-accent)]" />
                <span>خريطة ربط موظفي الشريك بموظفي الشركة ({activePartnerDetail.partnerStaff?.length || 0})</span>
              </h4>
              {!activePartnerDetail.partnerStaff || activePartnerDetail.partnerStaff.length === 0 ? (
                <p className="text-[var(--app-muted)]">لا يوجد أفراد مضافون في مصفوفة الربط حتى الآن.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="ui-table-compact">
                    <thead>
                      <tr>
                        <th>موظف الشريك</th>
                        <th>الدور والقسم</th>
                        <th>الفرع</th>
                        <th>الهاتف</th>
                        <th>الموظف المسؤول لدينا</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activePartnerDetail.partnerStaff.map((st) => (
                        <tr key={st.id}>
                          <td className="font-bold">{st.name}</td>
                          <td>{st.roleTitle} ({st.department})</td>
                          <td>{st.branchName || 'الفرع الرئيسي'}</td>
                          <td className="font-mono" dir="ltr">{st.phone}</td>
                          <td className="font-bold text-[var(--app-accent)]">
                            {st.internalLiaisonName || activePartnerDetail.accountManagerName || 'غير محدد'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {activePartnerDetail.servicesOffered && (
              <div className="p-3 rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)]">
                <p className="font-bold mb-1">الخدمات المتاحة للأسطول والشركة:</p>
                <p className="text-[var(--app-muted)]">{activePartnerDetail.servicesOffered}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL: REVIEW VEHICLE INSPECTION + PHOTOS ==================== */}
      {activeInspection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-3xl card-2027 p-6 space-y-4 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div>
                <p className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                  {activeInspection.inspectionCode} · {activeInspection.partnerName}
                  {activeInspection.branchName ? ` — ${activeInspection.branchName}` : ''}
                </p>
                <h3 className="text-base font-bold">
                  {activeInspection.vehicleMake} {activeInspection.vehicleModel} ({activeInspection.vehicleYear}) — لوحة: {activeInspection.plateNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveInspection(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-[var(--app-border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1">
                <p className="font-bold text-[var(--app-muted)]">بيانات الكابتن والمركبة</p>
                <p><span className="font-bold">الكابتن:</span> {activeInspection.captainName}</p>
                <p className="font-mono" dir="ltr">Phone: {activeInspection.captainPhone}</p>
                {activeInspection.captainNationalId && (
                  <p className="font-mono" dir="ltr">ID: {activeInspection.captainNationalId}</p>
                )}
                {activeInspection.branchName && (
                  <p><span className="font-bold">الفرع المنفذ:</span> {activeInspection.branchName}</p>
                )}
                <p><span className="font-bold">الفئة:</span> {activeInspection.vehicleClass} · <span className="font-bold">اللون:</span> {activeInspection.vehicleColor}</p>
                <p className="font-mono"><span className="font-bold">العداد:</span> {activeInspection.odometerKm} km</p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1.5">
                <p className="font-bold text-[var(--app-muted)]">نتيجة الفحص الفني من الشريك</p>
                {CHECKLIST_LABELS.map((c) => {
                  const ok = activeInspection.checks[c.key];
                  return (
                    <div key={c.key} className="flex items-center justify-between">
                      <span>{c.label}</span>
                      <span className={ok ? 'text-emerald-600 font-bold' : 'text-red-600 font-bold'}>
                        {ok ? 'سليم ✓' : 'ملاحظة ✕'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {activeInspection.technicianNotes && (
              <div className="p-3 rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)]">
                <p className="font-bold mb-1">ملاحظات الورشة / الشريك:</p>
                <p className="text-[var(--app-muted)] leading-relaxed">{activeInspection.technicianNotes}</p>
              </div>
            )}

            <div className="space-y-2">
              <p className="font-bold">صور المركبة الملتقطة ({activeInspection.photos.length}):</p>
              {activeInspection.photos.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-[var(--app-border)] text-center text-[var(--app-muted)]">
                  لا توجد صور مرفقة في هذا الكشف المرجعي.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {activeInspection.photos.map((ph) => (
                    <button
                      key={ph.id}
                      type="button"
                      onClick={() => setLightboxPhoto(ph)}
                      className="rounded-xl overflow-hidden border border-[var(--app-border)] text-right cursor-pointer hover:opacity-90"
                    >
                      <img src={ph.dataUrl} alt={ph.label} className="w-full h-28 object-cover" />
                      <p className="p-1.5 text-[11px] font-semibold truncate">{ph.label}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {canEdit && (
              <div className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <label className="block font-bold">ملاحظة إدارة التشغيل للشريك والكابتن:</label>
                <input
                  type="text"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="مثال: معتمدة للتشغيل أو يرجى استكمال أدوات السلامة..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={reviewSaving}
                    onClick={() => handleReviewInspection('rejected')}
                    className="px-4 py-2 rounded-lg bg-red-600 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>رفض / إرجاع للشريك</span>
                  </button>
                  <button
                    type="button"
                    disabled={reviewSaving}
                    onClick={() => handleReviewInspection('approved_for_4b')}
                    className="px-5 py-2 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>اعتماد المركبة للتشغيل</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/85"
        >
          <div onClick={(e) => e.stopPropagation()} className="max-w-2xl w-full card-2027 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">{lightboxPhoto.label}</span>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-[var(--app-border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.label}
              className="w-full max-h-[75vh] object-contain rounded-lg bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};
