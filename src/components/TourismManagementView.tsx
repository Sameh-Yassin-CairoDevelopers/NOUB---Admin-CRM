import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Bus,
  Car,
  CheckCircle2,
  Compass,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  Hotel,
  Mail,
  MessageSquare,
  Phone,
  Plane,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AppUserAccount,
  TourismCommunicationChannels,
  TourismRelationshipType,
  TourismSectorType,
  TourismSupplierRecord,
} from '../types/crm';
import {
  getTourismSuppliersLocal,
  loadTourismSuppliers,
  saveTourismSupplier,
  subscribeLocalDataChanged,
} from '../lib/dataService';

interface TourismManagementViewProps {
  currentUser: AppUserAccount;
  canEdit?: boolean;
  sectorMode?: 'all' | TourismSectorType;
}

const SECTOR_META: Record<
  TourismSectorType,
  { label: string; short: string; icon: React.ReactNode; accent: string }
> = {
  tourism_agency: {
    label: 'شركات السياحة والبرامج',
    short: 'شركات السياحة',
    icon: <Compass className="w-3.5 h-3.5" />,
    accent: 'text-emerald-700 dark:text-emerald-400',
  },
  car_rental: {
    label: 'شركات تأجير السيارات',
    short: 'تأجير السيارات',
    icon: <Car className="w-3.5 h-3.5" />,
    accent: 'text-sky-700 dark:text-sky-400',
  },
  airline: {
    label: 'الطيران وحجز التذاكر',
    short: 'الطيران و IATA',
    icon: <Plane className="w-3.5 h-3.5" />,
    accent: 'text-indigo-700 dark:text-indigo-400',
  },
  hotel: {
    label: 'الفنادق والمنتجعات',
    short: 'الفنادق',
    icon: <Hotel className="w-3.5 h-3.5" />,
    accent: 'text-amber-700 dark:text-amber-400',
  },
  tourist_transport: {
    label: 'النقل السياحي والأفواج',
    short: 'النقل السياحي',
    icon: <Bus className="w-3.5 h-3.5" />,
    accent: 'text-purple-700 dark:text-purple-400',
  },
  concierge_other: {
    label: 'كونسيرج وخدمات مساندة',
    short: 'خدمات مساندة',
    icon: <Sparkles className="w-3.5 h-3.5" />,
    accent: 'text-teal-700 dark:text-teal-400',
  },
};

const RELATIONSHIP_LABELS: Record<TourismRelationshipType, string> = {
  hotel_direct: 'تعاقد فندقي مباشر',
  agency_b2b: 'شراكة وكالة سياحية (B2B)',
  airline_iata: 'وكيل طيران / GDS-IATA',
  car_rental_fleet: 'شراكة أسطول وتأجير سيارات',
  broker_affiliate: 'وسيط / عمولة تشغيلية',
  exclusive_allotment: 'تعاقد تخصيص حصري (Allotment)',
};

const EMPTY_CHANNELS: TourismCommunicationChannels = {
  bookingContactName: '',
  bookingPhone: '',
  bookingEmail: '',
  whatsappBusiness: '',
  contractsContactName: '',
  contractsPhone: '',
  contractsEmail: '',
  financePhone: '',
  financeEmail: '',
  portalUrl: '',
  gdsOrSystemCode: '',
};

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  return /^https?:\/\/[^\s]+$/i.test(raw.trim());
}

function normalizeSupplierRecord(raw: any, idx = 0): TourismSupplierRecord {
  const cat = String(raw?.category || '');
  const inferredSector: TourismSectorType =
    raw?.supplierType && SECTOR_META[raw.supplierType as TourismSectorType]
      ? raw.supplierType
      : cat.includes('تأجير')
        ? 'car_rental'
        : cat.includes('طيران')
          ? 'airline'
          : cat.includes('فنادق') || cat.includes('فندق')
            ? 'hotel'
            : cat.includes('نقل سياحي')
              ? 'tourist_transport'
              : cat.includes('كونسيرج')
                ? 'concierge_other'
                : 'tourism_agency';
  const inferredRel: TourismRelationshipType =
    raw?.relationshipType && RELATIONSHIP_LABELS[raw.relationshipType as TourismRelationshipType]
      ? raw.relationshipType
      : inferredSector === 'car_rental'
        ? 'car_rental_fleet'
        : inferredSector === 'airline'
          ? 'airline_iata'
          : inferredSector === 'hotel'
            ? 'hotel_direct'
            : 'agency_b2b';
  const nameAr = String(raw?.nameAr || raw?.name || `شريك سياحة ${idx + 1}`);
  const managerName = String(raw?.managerName || raw?.contact_person || 'مدير التعاقدات');
  const phone = String(raw?.phone || '');
  const email = String(raw?.email || '');
  const rawChannels = raw?.channels && typeof raw.channels === 'object' ? raw.channels : {};
  const waFallback = phone ? (phone.startsWith('+') ? phone : `+2${phone}`) : '';

  return {
    id: String(raw?.id || `tsm-${idx + 1}`),
    supplierCode: String(raw?.supplierCode || `TSM-SUP-${501 + idx}`),
    supplierType: inferredSector,
    relationshipType: inferredRel,
    subServices: Array.isArray(raw?.subServices)
      ? raw.subServices.map((x: any) => String(x))
      : String(raw?.service_scope || '')
          .split(/\s+و\s+|[،,·/]+/)
          .map((s) => s.trim())
          .filter(Boolean),
    nameAr,
    nameEn: String(raw?.nameEn || nameAr),
    managerName,
    managerTitle: raw?.managerTitle ? String(raw.managerTitle) : undefined,
    phone,
    email,
    governorate: String(raw?.governorate || raw?.city || 'القاهرة'),
    address: String(raw?.address || raw?.city || 'العنوان الرئيسي'),
    licenseNumber: String(raw?.licenseNumber || 'TUR-LIC-000'),
    licenseExpiryDate: String(raw?.licenseExpiryDate || '2028-12-31'),
    status:
      raw?.status === 'active' || raw?.status === 'suspended' || raw?.status === 'expired_license'
        ? raw.status
        : String(raw?.status || '').includes('مؤجل')
          ? 'suspended'
          : 'active',
    bankAccountInfo: String(raw?.bankAccountInfo || raw?.contract_status || ''),
    commissionOrTerms: raw?.commissionOrTerms ? String(raw.commissionOrTerms) : (raw?.contract_status ? String(raw.contract_status) : undefined),
    channels: {
      ...EMPTY_CHANNELS,
      bookingContactName: String(rawChannels.bookingContactName || managerName),
      bookingPhone: String(rawChannels.bookingPhone || phone),
      bookingEmail: String(rawChannels.bookingEmail || email),
      whatsappBusiness: String(rawChannels.whatsappBusiness || waFallback),
      contractsContactName: String(rawChannels.contractsContactName || managerName),
      contractsPhone: String(rawChannels.contractsPhone || phone),
      contractsEmail: String(rawChannels.contractsEmail || email),
      financePhone: String(rawChannels.financePhone || ''),
      financeEmail: String(rawChannels.financeEmail || ''),
      portalUrl: String(rawChannels.portalUrl || ''),
      gdsOrSystemCode: String(rawChannels.gdsOrSystemCode || ''),
    },
    notes: raw?.notes ? String(raw.notes) : (raw?.service_scope ? String(raw.service_scope) : undefined),
    createdAt: String(raw?.createdAt || '2026-11-29'),
    updatedAt: raw?.updatedAt ? String(raw.updatedAt) : undefined,
  };
}

export const TourismManagementView: React.FC<TourismManagementViewProps> = ({
  canEdit = true,
  sectorMode = 'all',
}) => {
  const [suppliers, setSuppliers] = useState<TourismSupplierRecord[]>(() =>
    getTourismSuppliersLocal().map((s, idx) => normalizeSupplierRecord(s, idx))
  );
  const [sectorTab, setSectorTab] = useState<'all' | TourismSectorType>(sectorMode);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [relationshipFilter, setRelationshipFilter] = useState<'all' | TourismRelationshipType>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<TourismSupplierRecord | null>(null);
  const [activeSupplierDetail, setActiveSupplierDetail] =
    useState<TourismSupplierRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add/Edit Supplier Form State
  const [fCode, setFCode] = useState('');
  const [fSector, setFSector] = useState<TourismSectorType>('car_rental');
  const [fRelationship, setFRelationship] =
    useState<TourismRelationshipType>('car_rental_fleet');
  const [fSubServices, setFSubServices] = useState('');
  const [fNameAr, setFNameAr] = useState('');
  const [fNameEn, setFNameEn] = useState('');
  const [fManagerName, setFManagerName] = useState('');
  const [fManagerTitle, setFManagerTitle] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fEmail, setFEmail] = useState('');
  const [fGov, setFGov] = useState('القاهرة');
  const [fAddress, setFAddress] = useState('');
  const [fLicense, setFLicense] = useState('');
  const [fExpiry, setFExpiry] = useState('2028-12-31');
  const [fStatus, setFStatus] = useState<TourismSupplierRecord['status']>('active');
  const [fBank, setFBank] = useState('');
  const [fTerms, setFTerms] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [fChannels, setFChannels] = useState<TourismCommunicationChannels>(EMPTY_CHANNELS);

  useEffect(() => {
    setSectorTab(sectorMode);
    setActiveSupplierDetail(null);
  }, [sectorMode]);

  useEffect(() => {
    let mounted = true;
    loadTourismSuppliers()
      .then((list) => {
        if (mounted) setSuppliers(list.map((s, idx) => normalizeSupplierRecord(s, idx)));
      })
      .catch(() => {});
    const unsub = subscribeLocalDataChanged(() => {
      if (mounted) {
        setSuppliers(getTourismSuppliersLocal().map((s, idx) => normalizeSupplierRecord(s, idx)));
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const showNotice = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleCopyText = async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const openAddModal = () => {
    const defaultSector = sectorTab === 'all' ? 'car_rental' : sectorTab;
    const prefix =
      defaultSector === 'car_rental'
        ? 'CAR'
        : defaultSector === 'airline'
          ? 'AIR'
          : defaultSector === 'hotel'
            ? 'HOTEL'
            : defaultSector === 'tourism_agency'
              ? 'TOUR'
              : defaultSector === 'tourist_transport'
                ? 'TRN'
                : 'CNG';

    setEditingSupplier(null);
    setFormError(null);
    setFCode(`TSM-${prefix}-${suppliers.length + 501}`);
    setFSector(defaultSector);
    setFRelationship(
      defaultSector === 'car_rental'
        ? 'car_rental_fleet'
        : defaultSector === 'airline'
          ? 'airline_iata'
          : defaultSector === 'hotel'
            ? 'hotel_direct'
            : defaultSector === 'tourism_agency'
              ? 'agency_b2b'
              : 'exclusive_allotment'
    );
    setFSubServices('');
    setFNameAr('');
    setFNameEn('');
    setFManagerName('');
    setFManagerTitle('');
    setFPhone('');
    setFEmail('');
    setFGov('القاهرة');
    setFAddress('');
    setFLicense('');
    setFExpiry('2028-12-31');
    setFStatus('active');
    setFBank('');
    setFTerms('');
    setFNotes('');
    setFChannels({ ...EMPTY_CHANNELS });
    setShowFormModal(true);
  };

  const openEditModal = (item: TourismSupplierRecord) => {
    setEditingSupplier(item);
    setFormError(null);
    setFCode(item.supplierCode);
    setFSector(item.supplierType);
    setFRelationship(item.relationshipType);
    setFSubServices((item.subServices || []).join('، '));
    setFNameAr(item.nameAr);
    setFNameEn(item.nameEn);
    setFManagerName(item.managerName);
    setFManagerTitle(item.managerTitle || '');
    setFPhone(item.phone);
    setFEmail(item.email);
    setFGov(item.governorate);
    setFAddress(item.address);
    setFLicense(item.licenseNumber);
    setFExpiry(item.licenseExpiryDate);
    setFStatus(item.status);
    setFBank(item.bankAccountInfo);
    setFTerms(item.commissionOrTerms || '');
    setFNotes(item.notes || '');
    setFChannels({ ...EMPTY_CHANNELS, ...item.channels });
    setShowFormModal(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fNameAr.trim() || !fPhone.trim()) {
      setFormError('يرجى إدخال اسم الشركة / المزود ورقم الهاتف الرئيسي على الأقل.');
      return;
    }
    if (fChannels.portalUrl.trim() && !isSafeHttpUrl(fChannels.portalUrl)) {
      setFormError('رابط البوابة الإلكترونية يجب أن يبدأ بـ https:// أو http:// فقط.');
      return;
    }
    setFormError(null);

    const parsedTags = fSubServices
      .split(/[،,·/]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const record: TourismSupplierRecord = {
      id: editingSupplier?.id || `tsm-${Date.now()}`,
      supplierCode: fCode.trim() || `TSM-SUP-${Date.now().toString().slice(-3)}`,
      supplierType: fSector,
      relationshipType: fRelationship,
      subServices: parsedTags,
      nameAr: fNameAr.trim(),
      nameEn: fNameEn.trim() || fNameAr.trim(),
      managerName: fManagerName.trim() || 'مدير التعاقدات',
      managerTitle: fManagerTitle.trim() || undefined,
      phone: fPhone.trim(),
      email: fEmail.trim() || 'partner@tourism.example',
      governorate: fGov.trim() || 'القاهرة',
      address: fAddress.trim() || 'العنوان الرئيسي',
      licenseNumber: fLicense.trim() || 'TUR-LIC-0000',
      licenseExpiryDate: fExpiry.trim() || '2028-12-31',
      status: fStatus,
      bankAccountInfo: fBank.trim() || 'EG 00 0000 0000 0000 0000',
      commissionOrTerms: fTerms.trim() || undefined,
      channels: {
        bookingContactName: fChannels.bookingContactName.trim() || fManagerName.trim(),
        bookingPhone: fChannels.bookingPhone.trim() || fPhone.trim(),
        bookingEmail: fChannels.bookingEmail.trim() || fEmail.trim(),
        whatsappBusiness: fChannels.whatsappBusiness.trim() || fPhone.trim(),
        contractsContactName: fChannels.contractsContactName.trim() || fManagerName.trim(),
        contractsPhone: fChannels.contractsPhone.trim() || fPhone.trim(),
        contractsEmail: fChannels.contractsEmail.trim() || fEmail.trim(),
        financePhone: fChannels.financePhone.trim(),
        financeEmail: fChannels.financeEmail.trim(),
        portalUrl: fChannels.portalUrl.trim(),
        gdsOrSystemCode: fChannels.gdsOrSystemCode.trim(),
      },
      notes: fNotes.trim() || undefined,
      createdAt: editingSupplier?.createdAt || new Date().toISOString().slice(0, 10),
    };

    const next = await saveTourismSupplier(record);
    const normalizedNext = next.map((s, idx) => normalizeSupplierRecord(s, idx));
    setSuppliers(normalizedNext);
    setShowFormModal(false);
    if (activeSupplierDetail?.id === record.id) {
      setActiveSupplierDetail(normalizeSupplierRecord(record));
    }
    showNotice(
      editingSupplier
        ? `تم تحديث بيانات وقنوات التواصل لـ (${record.nameAr}).`
        : `تمت إضافة (${record.nameAr}) واعتماده في شبكة شركاء السياحة.`
    );
  };

  const sectorCounts = useMemo(() => {
    const counts: Record<TourismSectorType, number> = {
      tourism_agency: 0,
      car_rental: 0,
      airline: 0,
      hotel: 0,
      tourist_transport: 0,
      concierge_other: 0,
    };
    suppliers.forEach((s) => {
      counts[s.supplierType] = (counts[s.supplierType] || 0) + 1;
    });
    return counts;
  }, [suppliers]);

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suppliers.filter((s) => {
      const ch = s.channels || EMPTY_CHANNELS;
      const subs = Array.isArray(s.subServices) ? s.subServices : [];
      const matchesSector = sectorTab === 'all' || s.supplierType === sectorTab;
      const matchesRel =
        relationshipFilter === 'all' || s.relationshipType === relationshipFilter;
      const matchesSearch =
        !q ||
        String(s.nameAr || '').toLowerCase().includes(q) ||
        String(s.nameEn || '').toLowerCase().includes(q) ||
        String(s.supplierCode || '').toLowerCase().includes(q) ||
        String(s.managerName || '').toLowerCase().includes(q) ||
        String(s.governorate || '').toLowerCase().includes(q) ||
        String(s.phone || '').includes(q) ||
        String(ch.bookingPhone || '').includes(q) ||
        String(ch.whatsappBusiness || '').includes(q) ||
        String(ch.gdsOrSystemCode || '').toLowerCase().includes(q) ||
        subs.some((tag) => String(tag).toLowerCase().includes(q));
      return matchesSector && matchesRel && matchesSearch;
    });
  }, [suppliers, sectorTab, relationshipFilter, searchQuery]);

  const activeMeta = sectorMode !== 'all' ? SECTOR_META[sectorMode] : null;
  const activeSectorCount = sectorMode === 'all' ? suppliers.length : sectorCounts[sectorMode] || 0;
  const addCtaLabel =
    sectorMode === 'car_rental'
      ? 'إضافة شركة تأجير سيارات'
      : sectorMode === 'tourism_agency'
        ? 'إضافة شركة سياحة'
        : sectorMode === 'airline'
          ? 'إضافة شركة طيران / IATA'
          : sectorMode === 'hotel'
            ? 'إضافة فندق أو منتجع'
            : sectorMode === 'tourist_transport'
              ? 'إضافة شركة نقل سياحي'
              : sectorMode === 'concierge_other'
                ? 'إضافة مزود خدمات مساندة'
                : 'إضافة شركة أو مزود جديد';

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Clean Single-Elevation Header */}
      <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {activeMeta ? (
              <span className="text-[var(--app-accent)]">{activeMeta.icon}</span>
            ) : (
              <Building2 className="w-5 h-5 text-[var(--app-accent)]" />
            )}
            <h2 className="text-base font-bold text-[var(--app-text)]">
              {activeMeta
                ? `${activeMeta.label} — قطاع السياحة والسفر`
                : 'منظومة شركاء السياحة والطيران وتأجير السيارات'}
            </h2>
          </div>
          <p className="text-xs text-[var(--app-muted)] max-w-3xl">
            {activeMeta
              ? `إدارة وتعديل بيانات ${activeMeta.label}، تصنيف التعاقد، وقنوات الحجز والواتساب والمالية والبوابات الإلكترونية.`
              : 'دليل شامل لشركات السياحة، تأجير السيارات، الطيران، الفنادق، والنقل السياحي مع تصنيف العلاقة وقنوات التواصل المفصلة لكل جهة.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              <span>{addCtaLabel}</span>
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

      {/* Compact Sector KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">
            {activeMeta ? `جهات ${activeMeta.short}` : 'إجمالي جهات السياحة والنقل'}
          </p>
          <p className="text-xl font-bold tabular-nums mt-0.5">{activeSectorCount}</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">تأجير السيارات</p>
          <p className="text-xl font-bold tabular-nums text-sky-600 dark:text-sky-400 mt-0.5">
            {sectorCounts.car_rental}
          </p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">الطيران والفنادق والسياحة</p>
          <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {sectorCounts.airline + sectorCounts.hotel + sectorCounts.tourism_agency}
          </p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-[11px] font-semibold text-[var(--app-muted)]">جهات مربوطة بواتساب تشغيل</p>
          <p className="text-xl font-bold tabular-nums text-[var(--app-text)] mt-0.5">
            {filteredSuppliers.filter((s) => Boolean(s?.channels?.whatsappBusiness)).length}
          </p>
        </div>
      </div>

      {/* Search, Relationship Filter & View Mode Switch */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[260px]">
          <Search className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث باسم الشركة، كود المزود، هاتف التشغيل/الواتساب، المحافظة، أو كود النظام (GDS)..."
            className="w-full bg-transparent text-xs text-[var(--app-text)] outline-none"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {sectorMode === 'all' && (
            <select
              value={sectorTab}
              onChange={(e) => setSectorTab(e.target.value as 'all' | TourismSectorType)}
              className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
            >
              <option value="all">جميع قطاعات السياحة والسفر ({suppliers.length})</option>
              {(Object.keys(SECTOR_META) as TourismSectorType[]).map((sec) => (
                <option key={sec} value={sec}>
                  {SECTOR_META[sec].label} ({sectorCounts[sec] || 0})
                </option>
              ))}
            </select>
          )}

          <select
            value={relationshipFilter}
            onChange={(e) =>
              setRelationshipFilter(e.target.value as 'all' | TourismRelationshipType)
            }
            className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold"
          >
            <option value="all">كل تصنيفات العلاقة والتعاقد</option>
            {(Object.keys(RELATIONSHIP_LABELS) as TourismRelationshipType[]).map((rel) => (
              <option key={rel} value={rel}>
                {RELATIONSHIP_LABELS[rel]}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-[var(--app-border)] overflow-hidden text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[var(--app-accent)] text-white'
                  : 'bg-[var(--app-surface)] text-[var(--app-muted)]'
              }`}
            >
              جدول
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1.5 cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-[var(--app-accent)] text-white'
                  : 'bg-[var(--app-surface)] text-[var(--app-muted)]'
              }`}
            >
              بطاقات
            </button>
          </div>
        </div>
      </div>

      {/* Suppliers View (Table or Cards) */}
      <div className="card-2027 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--app-text)]">
            {activeMeta
              ? `جهات ${activeMeta.label} وقنوات التواصل`
              : 'دليل الجهات المتعاقدة وقنوات التواصل المفصلة'}
          </h3>
          <span className="text-xs font-semibold text-[var(--app-muted)] tabular-nums">
            {filteredSuppliers.length} جهة
          </span>
        </div>

        {viewMode === 'cards' ? (
          filteredSuppliers.length === 0 ? (
            <div className="text-center py-10 text-[var(--app-muted)] text-xs">
              لا توجد جهات مطابقة للتصنيف أو البحث الحالي.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSuppliers.map((item) => {
                const secMeta = SECTOR_META[item.supplierType] || SECTOR_META.hotel;
                const ch = item.channels || EMPTY_CHANNELS;
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                          {item.supplierCode}
                        </span>
                        <span className={`font-bold inline-flex items-center gap-1 ${secMeta.accent}`}>
                          {secMeta.icon}
                          <span>{secMeta.short}</span>
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[var(--app-text)]">{item.nameAr}</h4>
                      <p className="text-[11px] text-[var(--app-muted)]">
                        {RELATIONSHIP_LABELS[item.relationshipType] || 'تعاقد سياحي'} · {item.governorate}
                      </p>
                      <div className="pt-2 border-t border-[var(--app-border)] space-y-1 text-[11px]">
                        <div>
                          <span className="text-[var(--app-muted)]">الحجوزات: </span>
                          <span className="font-semibold">
                            {ch.bookingContactName || item.managerName}
                          </span>
                          {' · '}
                          <span className="font-mono" dir="ltr">
                            {ch.bookingPhone || item.phone}
                          </span>
                        </div>
                        {ch.whatsappBusiness && (
                          <div>
                            <span className="text-[var(--app-muted)]">واتساب: </span>
                            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400" dir="ltr">
                              {ch.whatsappBusiness}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--app-border)]">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="px-2.5 py-1 rounded bg-[var(--app-surface)] border border-[var(--app-border)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>تعديل</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveSupplierDetail(item)}
                        className="px-3 py-1 rounded bg-[var(--app-sidebar)] text-white text-[11px] font-bold cursor-pointer mr-auto"
                      >
                        قنوات التواصل والملف
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
        <div className="overflow-x-auto">
          <table className="ui-table-compact">
            <thead>
              <tr>
                <th>الكود والقطاع</th>
                <th>الشركة وتصنيف العلاقة</th>
                <th>قناة الحجز والتشغيل (اليومي)</th>
                <th>واتساب التشغيل</th>
                <th>العقود والمالية</th>
                <th>النظام / الترخيص</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-[var(--app-muted)] text-xs">
                    لا توجد جهات مطابقة للتصنيف أو البحث الحالي.
                  </td>
                </tr>
              ) : (
                filteredSuppliers.map((item) => {
                  const secMeta = SECTOR_META[item.supplierType] || SECTOR_META.hotel;
                  const ch = item.channels || EMPTY_CHANNELS;
                  const subs = Array.isArray(item.subServices) ? item.subServices : [];
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                          {item.supplierCode}
                        </div>
                        <div className={`text-[11px] font-bold inline-flex items-center gap-1 mt-0.5 ${secMeta.accent}`}>
                          {secMeta.icon}
                          <span>{secMeta.short}</span>
                        </div>
                      </td>
                      <td>
                        <div className="font-bold text-[var(--app-text)]">{item.nameAr}</div>
                        <div className="text-[11px] text-[var(--app-muted)]">
                          {RELATIONSHIP_LABELS[item.relationshipType] || 'تعاقد سياحي'} · {item.governorate}
                        </div>
                        {subs.length > 0 && (
                          <div className="text-[10px] text-[var(--app-muted)] truncate max-w-[230px] mt-0.5">
                            {subs.slice(0, 3).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="font-semibold">
                          {ch.bookingContactName || item.managerName}
                        </div>
                        <div className="font-mono text-[11px] text-[var(--app-text)]" dir="ltr">
                          {ch.bookingPhone || item.phone}
                        </div>
                        <div className="font-mono text-[10px] text-[var(--app-muted)] truncate max-w-[170px]" dir="ltr">
                          {ch.bookingEmail || item.email}
                        </div>
                      </td>
                      <td>
                        <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400" dir="ltr">
                          {ch.whatsappBusiness || '—'}
                        </div>
                      </td>
                      <td>
                        <div className="text-[11px]">
                          <span className="text-[var(--app-muted)]">العقود: </span>
                          <span className="font-semibold">
                            {ch.contractsContactName || item.managerName}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-[var(--app-muted)]" dir="ltr">
                          مالية: {ch.financeEmail || ch.financePhone || '—'}
                        </div>
                      </td>
                      <td>
                        <div className="font-mono text-[11px] font-semibold" dir="ltr">
                          {ch.gdsOrSystemCode || item.licenseNumber}
                        </div>
                        <div className="text-[10px] text-[var(--app-muted)]">
                          رخصة حتى {item.licenseExpiryDate}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="px-2 py-1 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>تعديل</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveSupplierDetail(item)}
                            className="px-2.5 py-1 rounded bg-[var(--app-sidebar)] text-white text-[11px] font-bold cursor-pointer"
                          >
                            قنوات التواصل والملف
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
        )}
      </div>

      {/* ==================== MODAL: ADD / EDIT SUPPLIER + CHANNELS ==================== */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-4xl card-2027 p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3 sticky top-0 bg-[var(--app-surface)] z-10">
              <h3 className="text-sm sm:text-base font-bold text-[var(--app-text)]">
                {editingSupplier
                  ? `تعديل بيانات وقنوات (${editingSupplier.nameAr})`
                  : 'إضافة شركة سياحة / تأجير سيارات / طيران / فندق'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="min-h-[36px] px-3 rounded-lg border border-[var(--app-border)] text-xs font-bold cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="space-y-5 text-xs">
              {formError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 font-semibold">
                  {formError}
                </div>
              )}

              {/* Section 1: Identity, Sector & Relationship */}
              <section className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <h4 className="text-xs font-bold">1. القطاع وتصنيف العلاقة التجارية مع الشركة</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">كود الجهة:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fCode}
                      onChange={(e) => setFCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">القطاع السياحي:</label>
                    <select
                      value={fSector}
                      onChange={(e) => setFSector(e.target.value as TourismSectorType)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                    >
                      {(Object.keys(SECTOR_META) as TourismSectorType[]).map((sec) => (
                        <option key={sec} value={sec}>
                          {SECTOR_META[sec].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">تصنيف العلاقة:</label>
                    <select
                      value={fRelationship}
                      onChange={(e) =>
                        setFRelationship(e.target.value as TourismRelationshipType)
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                    >
                      {(Object.keys(RELATIONSHIP_LABELS) as TourismRelationshipType[]).map((rel) => (
                        <option key={rel} value={rel}>
                          {RELATIONSHIP_LABELS[rel]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">اسم الشركة / الفندق (عربي) *:</label>
                    <input
                      type="text"
                      required
                      value={fNameAr}
                      onChange={(e) => setFNameAr(e.target.value)}
                      placeholder="شركة الأمل لتأجير السيارات والليموزين"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">الاسم (إنجليزي):</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fNameEn}
                      onChange={(e) => setFNameEn(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">
                      الخدمات المقدمة (افصل بفاصلة):
                    </label>
                    <input
                      type="text"
                      value={fSubServices}
                      onChange={(e) => setFSubServices(e.target.value)}
                      placeholder="سيدان VIP، فان عائلي، توصيل مطار، دفع رباعي"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">
                      شروط التعاقد والعمولة:
                    </label>
                    <input
                      type="text"
                      value={fTerms}
                      onChange={(e) => setFTerms(e.target.value)}
                      placeholder="عمولة 12% أو خصم تعاقدي B2B"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                </div>
              </section>

              {/* Section 2: General Management & Geography */}
              <section className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <h4 className="text-xs font-bold">2. الإدارة العامة والموقع والتراخيص</h4>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">المدير المسؤول:</label>
                    <input
                      type="text"
                      value={fManagerName}
                      onChange={(e) => setFManagerName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">المسمى الوظيفي:</label>
                    <input
                      type="text"
                      value={fManagerTitle}
                      onChange={(e) => setFManagerTitle(e.target.value)}
                      placeholder="مدير الأسطول / التعاقدات"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">الهاتف الرئيسي *:</label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={fPhone}
                      onChange={(e) => setFPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">البريد الرئيسي:</label>
                    <input
                      type="email"
                      dir="ltr"
                      value={fEmail}
                      onChange={(e) => setFEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">المحافظة:</label>
                    <input
                      type="text"
                      value={fGov}
                      onChange={(e) => setFGov(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">العنوان التفصيلي:</label>
                    <input
                      type="text"
                      value={fAddress}
                      onChange={(e) => setFAddress(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">الحالة:</label>
                    <select
                      value={fStatus}
                      onChange={(e) =>
                        setFStatus(e.target.value as TourismSupplierRecord['status'])
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                    >
                      <option value="active">نشط ومعتمد</option>
                      <option value="suspended">موقوف</option>
                      <option value="expired_license">ترخيص منتهي</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">رقم الترخيص الرسمي:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fLicense}
                      onChange={(e) => setFLicense(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">انتهاء الترخيص:</label>
                    <input
                      type="date"
                      value={fExpiry}
                      onChange={(e) => setFExpiry(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">بيانات الحساب البنكي (IBAN):</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fBank}
                      onChange={(e) => setFBank(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                </div>
              </section>

              {/* Section 3: Disaggregated Communication Channels */}
              <section className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-3">
                <h4 className="text-xs font-bold">
                  3. قنوات التواصل المفصلة لكل جهة (حجوزات · واتساب · عقود · مالية · بوابة B2B)
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">مسؤول الحجوزات والتشغيل:</label>
                    <input
                      type="text"
                      value={fChannels.bookingContactName}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, bookingContactName: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">هاتف الحجز الفوري:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fChannels.bookingPhone}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, bookingPhone: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">بريد الحجوزات:</label>
                    <input
                      type="email"
                      dir="ltr"
                      value={fChannels.bookingEmail}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, bookingEmail: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">واتساب الأعمال / التشغيل:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fChannels.whatsappBusiness}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, whatsappBusiness: e.target.value })
                      }
                      placeholder="+2010..."
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">مسؤول العقود والعلاقات:</label>
                    <input
                      type="text"
                      value={fChannels.contractsContactName}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, contractsContactName: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">هاتف العقود:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fChannels.contractsPhone}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, contractsPhone: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">بريد العقود:</label>
                    <input
                      type="email"
                      dir="ltr"
                      value={fChannels.contractsEmail}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, contractsEmail: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">هاتف الحسابات والمالية:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fChannels.financePhone}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, financePhone: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">بريد الفواتير والمالية:</label>
                    <input
                      type="email"
                      dir="ltr"
                      value={fChannels.financeEmail}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, financeEmail: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">رابط بوابة المزود (URL):</label>
                    <input
                      type="url"
                      dir="ltr"
                      value={fChannels.portalUrl}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, portalUrl: e.target.value })
                      }
                      placeholder="https://b2b.partner.com"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--app-muted)] mb-1">كود الربط / GDS:</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fChannels.gdsOrSystemCode}
                      onChange={(e) =>
                        setFChannels({ ...fChannels, gdsOrSystemCode: e.target.value })
                      }
                      placeholder="1A-AMADEUS / FLEET-01"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                </div>
              </section>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer hover:opacity-90 shadow-sm"
                >
                  حفظ واعتماد الجهة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: SUPPLIER FULL DOSSIER & CHANNELS ==================== */}
      {activeSupplierDetail && (() => {
        const detailChannels = activeSupplierDetail.channels || EMPTY_CHANNELS;
        const detailSubServices = Array.isArray(activeSupplierDetail.subServices)
          ? activeSupplierDetail.subServices
          : [];
        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-4xl card-2027 p-6 space-y-5 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] pb-3">
              <div>
                <span className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                  {activeSupplierDetail.supplierCode} ·{' '}
                  {SECTOR_META[activeSupplierDetail.supplierType]?.label || 'قطاع السياحة'}
                </span>
                <h3 className="text-base font-bold text-[var(--app-text)] mt-0.5">
                  {activeSupplierDetail.nameAr}
                </h3>
                <p className="text-[11px] text-[var(--app-muted)]">
                  {activeSupplierDetail.nameEn} ·{' '}
                  {RELATIONSHIP_LABELS[activeSupplierDetail.relationshipType] || 'تعاقد سياحي'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeSupplierDetail;
                      setActiveSupplierDetail(null);
                      openEditModal(target);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveSupplierDetail(null)}
                  className="min-h-[36px] min-w-[36px] rounded-lg border border-[var(--app-border)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Disaggregated Channels Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Booking & Dispatch */}
              <div className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--app-accent)] inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    <span>قناة الحجز والتشغيل الفوري</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        'booking',
                        `${detailChannels.bookingContactName} | ${detailChannels.bookingPhone} | ${detailChannels.bookingEmail}`
                      )
                    }
                    className="text-[11px] text-[var(--app-accent)] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedKey === 'booking' ? 'تم النسخ ✓' : 'نسخ'}</span>
                  </button>
                </div>
                <p className="font-bold">{detailChannels.bookingContactName || activeSupplierDetail.managerName}</p>
                <p className="font-mono" dir="ltr">Phone: {detailChannels.bookingPhone || activeSupplierDetail.phone}</p>
                <p className="font-mono" dir="ltr">Email: {detailChannels.bookingEmail || activeSupplierDetail.email}</p>
              </div>

              {/* WhatsApp Ops */}
              <div className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>واتساب العمليات والربط الرقمي</span>
                  </span>
                  {detailChannels.whatsappBusiness && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText('wa', detailChannels.whatsappBusiness)
                      }
                      className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedKey === 'wa' ? 'تم النسخ ✓' : 'نسخ الرقم'}</span>
                    </button>
                  )}
                </div>
                <p className="font-mono text-sm font-bold" dir="ltr">
                  {detailChannels.whatsappBusiness || 'غير مسجل'}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span className="font-mono text-[11px]">
                    <strong className="font-sans text-[var(--app-muted)]">كود النظام/GDS: </strong>
                    {detailChannels.gdsOrSystemCode || '—'}
                  </span>
                  {isSafeHttpUrl(detailChannels.portalUrl) && (
                    <a
                      href={detailChannels.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[var(--app-accent)] hover:underline"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>فتح بوابة B2B</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Contracts & Relations */}
              <div className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1.5">
                <span className="font-bold text-[var(--app-text)] inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                  <span>قناة العقود والعلاقات</span>
                </span>
                <p className="font-bold">
                  {detailChannels.contractsContactName || activeSupplierDetail.managerName}
                  {activeSupplierDetail.managerTitle ? ` (${activeSupplierDetail.managerTitle})` : ''}
                </p>
                <p className="font-mono" dir="ltr">
                  {detailChannels.contractsPhone || activeSupplierDetail.phone}
                </p>
                <p className="font-mono" dir="ltr">
                  {detailChannels.contractsEmail || activeSupplierDetail.email}
                </p>
              </div>

              {/* Finance & Licensing */}
              <div className="p-4 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1.5">
                <span className="font-bold text-[var(--app-text)] inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                  <span>قناة المالية والفواتير والتراخيص</span>
                </span>
                <p className="font-mono" dir="ltr">
                  Finance Tel: {detailChannels.financePhone || '—'}
                </p>
                <p className="font-mono" dir="ltr">
                  Finance Email: {detailChannels.financeEmail || '—'}
                </p>
                <p className="font-mono">
                  رخصة: {activeSupplierDetail.licenseNumber} (حتى {activeSupplierDetail.licenseExpiryDate})
                </p>
                <p className="font-mono text-[11px]" dir="ltr">
                  IBAN: {activeSupplierDetail.bankAccountInfo}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)] space-y-2">
              <p className="font-bold">نطاق الخدمات وشروط التعاقد:</p>
              {activeSupplierDetail.commissionOrTerms && (
                <p className="text-[var(--app-text)] font-semibold">
                  {activeSupplierDetail.commissionOrTerms}
                </p>
              )}
              {detailSubServices.length > 0 && (
                <p className="text-[var(--app-muted)]">
                  الخدمات الفرعية: {detailSubServices.join(' · ')}
                </p>
              )}
              <p className="text-[var(--app-muted)]">
                العنوان: {activeSupplierDetail.governorate} — {activeSupplierDetail.address}
              </p>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
};
