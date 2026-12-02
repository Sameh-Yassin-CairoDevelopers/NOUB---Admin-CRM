import React, { useState, useEffect } from 'react';
import { Users, Building2, ShieldCheck, Plus, Search, Filter, Phone, Mail, MapPin, Award, CheckCircle2, AlertTriangle, FileText, Wrench } from 'lucide-react';
import type { AppUserAccount } from '../types/crm';

interface PartnersManagementViewProps {
  currentUser: AppUserAccount;
  canEdit?: boolean;
}

interface PartnerRecord {
  id: number;
  partnerCode: string;
  nameAr: string;
  nameEn: string;
  categoryId: 'community' | 'automotive' | 'brand' | 'enterprise';
  tierId: 'standard' | 'silver' | 'gold' | 'platinum';
  status: 'active' | 'pending_review' | 'suspended';
  contactPerson: string;
  phone: string;
  email: string;
  governorate: string;
  address: string;
  commercialRegister: string;
  taxCard: string;
  inspectionsCount: number;
  createdAt: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  community: 'مغاسل وورش محلية (Community)',
  automotive: 'مراكز صيانة وإطارات (Automotive)',
  brand: 'علامات تجارية وأكشاك (Brand)',
  enterprise: 'مؤسسات وأساطيل نقل (Enterprise)'
};

const TIER_LABELS: Record<string, { label: string; bg: string; color: string }> = {
  standard: { label: 'قياسي (Standard)', bg: 'bg-slate-500/10', color: 'text-slate-700 dark:text-slate-300' },
  silver: { label: 'فضي (Silver)', bg: 'bg-blue-500/10', color: 'text-blue-700 dark:text-blue-400' },
  gold: { label: 'ذهبي (Gold)', bg: 'bg-amber-500/10', color: 'text-amber-700 dark:text-amber-400' },
  platinum: { label: 'بلاتيني (Platinum)', bg: 'bg-purple-500/10', color: 'text-purple-700 dark:text-purple-400' }
};

const INITIAL_PARTNERS: PartnerRecord[] = [
  {
    id: 1,
    partnerCode: '4BP-AUT-001',
    nameAr: 'مركز الصقور لصيانة الإطارات والسيارات',
    nameEn: 'Al-Sokoor Tire & Auto Service',
    categoryId: 'automotive',
    tierId: 'gold',
    status: 'active',
    contactPerson: 'محمود الصقر',
    phone: '01012345678',
    email: 'alsokoor@4b-partners.com',
    governorate: 'القاهرة',
    address: 'شارع الهرم الرئيسي، الجيزة',
    commercialRegister: 'CR-984210',
    taxCard: 'TX-552140',
    inspectionsCount: 142,
    createdAt: '2026-01-15'
  },
  {
    id: 2,
    partnerCode: '4BP-COM-002',
    nameAr: 'مغسلة النيل الحديثة لخدمات الكباتن',
    nameEn: 'Modern Nile Car Wash',
    categoryId: 'community',
    tierId: 'silver',
    status: 'active',
    contactPerson: 'إبراهيم السيد',
    phone: '01198765432',
    email: 'nilewash@4b-partners.com',
    governorate: 'الجيزة',
    address: 'شارع البحر الأعظم، الجيزة',
    commercialRegister: 'CR-741258',
    taxCard: 'TX-369852',
    inspectionsCount: 88,
    createdAt: '2026-02-01'
  },
  {
    id: 3,
    partnerCode: '4BP-ENT-003',
    nameAr: 'شركة الأسطول الذكي لنقل اللوجستيات',
    nameEn: 'Smart Fleet Logistics Co.',
    categoryId: 'enterprise',
    tierId: 'platinum',
    status: 'active',
    contactPerson: 'أحمد عبد الله',
    phone: '01234567890',
    email: 'fleet@4b-partners.com',
    governorate: 'الإسكندرية',
    address: 'منطقة سموحة، الإسكندرية',
    commercialRegister: 'CR-112233',
    taxCard: 'TX-445566',
    inspectionsCount: 310,
    createdAt: '2025-11-20'
  }
];

export const PartnersManagementView: React.FC<PartnersManagementViewProps> = ({ currentUser, canEdit = true }) => {
  const [partners, setPartners] = useState<PartnerRecord[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('4b_partners_registry_v1');
      if (saved) {
        try { return JSON.parse(saved); } catch { /* fallback */ }
      }
    }
    return INITIAL_PARTNERS;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedGovernorate, setSelectedGovernorate] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [activePartnerDetail, setActivePartnerDetail] = useState<PartnerRecord | null>(null);

  // Form state for new partner
  const [newCode, setNewCode] = useState('4BP-AUT-105');
  const [newNameAr, setNewNameAr] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newCat, setNewCat] = useState<PartnerRecord['categoryId']>('automotive');
  const [newTier, setNewTier] = useState<PartnerRecord['tierId']>('standard');
  const [newContact, setNewContact] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newGov, setNewGov] = useState('القاهرة');
  const [newAddress, setNewAddress] = useState('');
  const [newCr, setNewCr] = useState('');
  const [newTax, setNewTax] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('4b_partners_registry_v1', JSON.stringify(partners));
    }
  }, [partners]);

  const handleAddPartner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameAr.trim() || !newPhone.trim()) {
      alert('يرجى إدخال اسم الشريك ورقم الهواتف على الأقل.');
      return;
    }
    const item: PartnerRecord = {
      id: Date.now(),
      partnerCode: newCode.trim() || `4BP-AUT-${Date.now().toString().slice(-3)}`,
      nameAr: newNameAr.trim(),
      nameEn: newNameEn.trim() || newNameAr.trim(),
      categoryId: newCat,
      tierId: newTier,
      status: 'active',
      contactPerson: newContact.trim() || 'غير محدد',
      phone: newPhone.trim(),
      email: newEmail.trim() || 'partner@4b.com',
      governorate: newGov.trim(),
      address: newAddress.trim() || 'العنوان الرئيسي',
      commercialRegister: newCr.trim() || 'CR-00000',
      taxCard: newTax.trim() || 'TX-00000',
      inspectionsCount: 0,
      createdAt: new Date().toISOString().slice(0, 10)
    };

    setPartners([item, ...partners]);
    setShowAddModal(false);
    // Reset form
    setNewNameAr('');
    setNewNameEn('');
    setNewContact('');
    setNewPhone('');
    setNewEmail('');
    setNewAddress('');
  };

  const filteredPartners = partners.filter((p) => {
    const matchesSearch =
      p.nameAr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.partnerCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.phone.includes(searchQuery) ||
      p.governorate.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = selectedCategory === 'all' || p.categoryId === selectedCategory;
    const matchesGov = selectedGovernorate === 'all' || p.governorate === selectedGovernorate;
    return matchesSearch && matchesCat && matchesGov;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4 border-r-4 border-r-sky-500">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-500" />
            <h2 className="text-base font-bold text-[var(--app-text)]">إدارة شبكة الشركاء الميدانيين والمحطات (4B Partner Platform)</h2>
          </div>
          <p className="text-xs text-[var(--app-muted)]">
            متابعة ومراجعة الشركاء المعتمدين (مغاسل، ورش، مراكز إطارات، وأساطيل) وفحص مركبات الكباتن مع سجل رقمي موحد (Vehicle Passport)
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm hover:opacity-90"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة شريك استراتيجي جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[260px]">
          <Search className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم، كود الشريك، رقم الهاتف، أو المحافظة..."
            className="w-full bg-transparent text-xs text-[var(--app-text)] outline-none"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs text-[var(--app-text)] font-semibold"
          >
            <option value="all">جميع أنواع الشراكة</option>
            <option value="community">المغاسل والورش الصغيرة</option>
            <option value="automotive">مراكز الصيانة والإطارات</option>
            <option value="brand">العلامات التجارية</option>
            <option value="enterprise">المؤسسات والأساطيل</option>
          </select>

          <select
            value={selectedGovernorate}
            onChange={(e) => setSelectedGovernorate(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs text-[var(--app-text)] font-semibold"
          >
            <option value="all">جميع المحافظات</option>
            <option value="القاهرة">القاهرة</option>
            <option value="الجيزة">الجيزة</option>
            <option value="الإسكندرية">الإسكندرية</option>
          </select>
        </div>
      </div>

      {/* Partners Table */}
      <div className="card-2027 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--app-text)]">دليل الشركاء المعتمدين والمحطات الميدانية</h3>
          <span className="text-xs font-semibold text-[var(--app-muted)]">إجمالي النتائج: {filteredPartners.length} شريك</span>
        </div>

        <div className="overflow-x-auto">
          <table className="ui-table-compact">
            <thead>
              <tr>
                <th>كود الشريك</th>
                <th>اسم الشريك والنشاط</th>
                <th>التصنيف والدرجة</th>
                <th>المحافظة والعنوان</th>
                <th>المسؤول والتواصل</th>
                <th>عمليات الفحص</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredPartners.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-[var(--app-muted)] text-xs">
                    لا توجد نتائج مطابقة لبحثك في شبكة الشركاء الميدانيين.
                  </td>
                </tr>
              ) : (
                filteredPartners.map((item) => {
                  const tierInfo = TIER_LABELS[item.tierId] || TIER_LABELS.standard;
                  return (
                    <tr key={item.id}>
                      <td className="font-mono font-bold text-[var(--app-accent)]">{item.partnerCode}</td>
                      <td>
                        <div className="font-bold text-[var(--app-text)]">{item.nameAr}</div>
                        <div className="text-[11px] text-[var(--app-muted)]">{item.nameEn}</div>
                      </td>
                      <td>
                        <div className="space-y-1">
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--app-surface-2)] border border-[var(--app-border)]">
                            {CATEGORY_LABELS[item.categoryId] || item.categoryId}
                          </span>
                          <div>
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${tierInfo.bg} ${tierInfo.color}`}>
                              {tierInfo.label}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="font-semibold">{item.governorate}</div>
                        <div className="text-[11px] text-[var(--app-muted)] truncate max-w-[200px]" title={item.address}>{item.address}</div>
                      </td>
                      <td>
                        <div className="font-semibold">{item.contactPerson}</div>
                        <div className="font-mono text-[11px] text-[var(--app-muted)]" dir="ltr">{item.phone}</div>
                      </td>
                      <td>
                        <span className="font-mono font-bold px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs">
                          {item.inspectionsCount} فحص
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActivePartnerDetail(item)}
                            className="px-2.5 py-1 rounded bg-[var(--app-surface-2)] hover:opacity-80 text-xs font-semibold cursor-pointer border border-[var(--app-border)]"
                          >
                            الملف والسجلات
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

      {/* Add Partner Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-xl card-2027 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold text-[var(--app-text)]">إضافة شريك استراتيجي ميداني جديد</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] font-bold cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>

            <form onSubmit={handleAddPartner} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">اسم الشريك (عربي):</label>
                  <input
                    type="text"
                    required
                    value={newNameAr}
                    onChange={(e) => setNewNameAr(e.target.value)}
                    placeholder="مثال: مركز الصقر لصيانة السيارات"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">اسم الشريك (إنجليزي):</label>
                  <input
                    type="text"
                    value={newNameEn}
                    onChange={(e) => setNewNameEn(e.target.value)}
                    placeholder="Al-Sokoor Auto Service"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">نوع الشراكة:</label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-semibold"
                  >
                    <option value="community">مغاسل وورش محلية</option>
                    <option value="automotive">مراكز صيانة وإطارات</option>
                    <option value="brand">علامات تجارية وأكشاك</option>
                    <option value="enterprise">مؤسسات وأساطيل نقل</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">درجة الشريك:</label>
                  <select
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-semibold"
                  >
                    <option value="standard">قياسي (Standard)</option>
                    <option value="silver">فضي (Silver)</option>
                    <option value="gold">ذهبي (Gold)</option>
                    <option value="platinum">بلاتيني (Platinum)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">المحافظة:</label>
                  <select
                    value={newGov}
                    onChange={(e) => setNewGov(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-semibold"
                  >
                    <option value="القاهرة">القاهرة</option>
                    <option value="الجيزة">الجيزة</option>
                    <option value="الإسكندرية">الإسكندرية</option>
                    <option value="القليوبية">القليوبية</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">اسم المسؤول:</label>
                  <input
                    type="text"
                    value={newContact}
                    onChange={(e) => setNewContact(e.target.value)}
                    placeholder="اسم المسؤول الميداني"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">رقم الهاتف:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="01012345678"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">البريد الإلكتروني:</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="partner@4b.com"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">العنوان التفصيلي:</label>
                <input
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="اسم الشارع، رقم الحارة، العلامة المميزة"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">رقم السجل التجاري:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newCr}
                    onChange={(e) => setNewCr(e.target.value)}
                    placeholder="CR-123456"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">البطاقة الضريبية:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newTax}
                    onChange={(e) => setNewTax(e.target.value)}
                    placeholder="TX-123456"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono text-left"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-[var(--app-text)] font-semibold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer hover:opacity-90 shadow-sm"
                >
                  حفظ واعتماد الشريك
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Partner Detail Modal */}
      {activePartnerDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl card-2027 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div>
                <span className="font-mono text-xs font-bold text-[var(--app-accent)]">{activePartnerDetail.partnerCode}</span>
                <h3 className="text-base font-bold text-[var(--app-text)]">{activePartnerDetail.nameAr}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePartnerDetail(null)}
                className="text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] font-bold cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1">
                <span className="text-[11px] font-semibold text-[var(--app-muted)]">معلومات الاتصال</span>
                <p className="font-bold text-[var(--app-text)]">المسؤول: {activePartnerDetail.contactPerson}</p>
                <p className="font-mono" dir="ltr">الهاتف: {activePartnerDetail.phone}</p>
                <p className="font-mono" dir="ltr">البريد: {activePartnerDetail.email}</p>
              </div>

              <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1">
                <span className="text-[11px] font-semibold text-[var(--app-muted)]">البيانات القانونية والضريبية</span>
                <p className="font-mono">السجل التجاري: {activePartnerDetail.commercialRegister}</p>
                <p className="font-mono">البطاقة الضريبية: {activePartnerDetail.taxCard}</p>
                <p>تاريخ الانضمام: {activePartnerDetail.createdAt}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)] space-y-3">
              <h4 className="text-xs font-bold text-[var(--app-text)]">السجل التاريخي وفحوصات مركبات الكباتن (Vehicle Passport)</h4>
              <p className="text-xs text-[var(--app-muted)]">
                تم إجراء {activePartnerDetail.inspectionsCount} عملية فحص معتمدة (تشمل قوائم الفحص الموحدة 20 بندًا لسيارات الفان 7 مقاعد والكباتن).
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => alert('تم توليد تقرير فحص الشريك ومطابقته مع معايير الأمان.')}
                  className="px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  طباعة تقرير الفحوصات المعتمدة
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
