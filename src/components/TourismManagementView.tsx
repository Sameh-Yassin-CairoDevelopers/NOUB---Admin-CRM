import React, { useState, useEffect } from 'react';
import { Building2, Plane, Hotel, Compass, Plus, Search, Filter, Phone, Mail, MapPin, CheckCircle2, AlertTriangle, FileText, ExternalLink } from 'lucide-react';
import type { AppUserAccount } from '../types/crm';

interface TourismManagementViewProps {
  currentUser: AppUserAccount;
  canEdit?: boolean;
}

interface TourismSupplierRecord {
  id: number;
  supplierCode: string;
  supplierType: 'airline' | 'hotel' | 'tour_operator' | 'transport';
  nameAr: string;
  nameEn: string;
  managerName: string;
  phone: string;
  email: string;
  governorate: string;
  address: string;
  licenseNumber: string;
  licenseExpiryDate: string;
  status: 'active' | 'suspended' | 'expired_license';
  bankAccountInfo: string;
  createdAt: string;
}

const TYPE_LABELS: Record<string, { label: string; icon: React.ReactNode; bg: string; color: string }> = {
  airline: { label: 'طيران وحجز مقاعد (Airline)', icon: <Plane className="w-3.5 h-3.5" />, bg: 'bg-sky-500/10', color: 'text-sky-700 dark:text-sky-400' },
  hotel: { label: 'فنادق وإقامات (Hotel)', icon: <Hotel className="w-3.5 h-3.5" />, bg: 'bg-amber-500/10', color: 'text-amber-700 dark:text-amber-400' },
  tour_operator: { label: 'رحلات وبرامج سياحية (Tour Operator)', icon: <Compass className="w-3.5 h-3.5" />, bg: 'bg-emerald-500/10', color: 'text-emerald-700 dark:text-emerald-400' },
  transport: { label: 'نقل سياحي (Transport)', icon: <Building2 className="w-3.5 h-3.5" />, bg: 'bg-purple-500/10', color: 'text-purple-700 dark:text-purple-400' }
};

const INITIAL_SUPPLIERS: TourismSupplierRecord[] = [
  {
    id: 1,
    supplierCode: 'TSM-HOTEL-102',
    supplierType: 'hotel',
    nameAr: 'مجموعة فنادق النيل الكبرى (شرم الشيخ والغردقة)',
    nameEn: 'Nile Grand Hotels & Resorts',
    managerName: 'سامح الباز',
    phone: '0223456789',
    email: 'resort@nilegrand.com',
    governorate: 'جنوب سيناء',
    address: 'خليج نعمة، شرم الشيخ',
    licenseNumber: 'TUR-HOTEL-8842',
    licenseExpiryDate: '2028-12-31',
    status: 'active',
    bankAccountInfo: 'EG 43 0001 0002 0003 4455 6677 88 (البنك الأهلي)',
    createdAt: '2026-01-10'
  },
  {
    id: 2,
    supplierCode: 'TSM-AIR-205',
    supplierType: 'airline',
    nameAr: 'الخطوط الجوية والسفر المعتمدة (GDS Hub)',
    nameEn: 'Aero Travel & GDS Supplier',
    managerName: 'شريف المنياوي',
    phone: '0229876543',
    email: 'gds@aerotravel.eg',
    governorate: 'القاهرة',
    address: 'مصر الجديدة، القاهرة',
    licenseNumber: 'ECAA-AIR-5510',
    licenseExpiryDate: '2027-06-30',
    status: 'active',
    bankAccountInfo: 'EG 15 0002 0004 0005 1122 3344 55 (بنك مصر)',
    createdAt: '2026-01-20'
  },
  {
    id: 3,
    supplierCode: 'TSM-TOUR-310',
    supplierType: 'tour_operator',
    nameAr: 'شركة الأقصر وأسوان للرحلات السياحية المتكاملة',
    nameEn: 'Luxor & Aswan Excursions Co.',
    managerName: 'مصطفى كمال',
    phone: '0952345678',
    email: 'tours@luxoraswan.com',
    governorate: 'الأقصر',
    address: 'كورنيش النيل، الأقصر',
    licenseNumber: 'TUR-OP-3310',
    licenseExpiryDate: '2027-10-15',
    status: 'active',
    bankAccountInfo: 'EG 88 0003 0005 0006 7788 9900 11 (CIB)',
    createdAt: '2026-02-05'
  }
];

export const TourismManagementView: React.FC<TourismManagementViewProps> = ({ currentUser, canEdit = true }) => {
  const [suppliers, setSuppliers] = useState<TourismSupplierRecord[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('daro_tourism_suppliers_v1');
      if (saved) {
        try { return JSON.parse(saved); } catch { /* fallback */ }
      }
    }
    return INITIAL_SUPPLIERS;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeSupplierDetail, setActiveSupplierDetail] = useState<TourismSupplierRecord | null>(null);

  // New supplier form state
  const [newCode, setNewCode] = useState('TSM-HOTEL-400');
  const [newType, setNewType] = useState<TourismSupplierRecord['supplierType']>('hotel');
  const [newNameAr, setNewNameAr] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newManager, setNewManager] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newGov, setNewGov] = useState('القاهرة');
  const [newAddress, setNewAddress] = useState('');
  const [newLicense, setNewLicense] = useState('');
  const [newExpiry, setNewExpiry] = useState('2028-12-31');
  const [newBank, setNewBank] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('daro_tourism_suppliers_v1', JSON.stringify(suppliers));
    }
  }, [suppliers]);

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameAr.trim() || !newPhone.trim()) {
      alert('يرجى إدخال اسم المزود ورقم الهاتف على الأقل.');
      return;
    }

    const record: TourismSupplierRecord = {
      id: Date.now(),
      supplierCode: newCode.trim() || `TSM-SUP-${Date.now().toString().slice(-3)}`,
      supplierType: newType,
      nameAr: newNameAr.trim(),
      nameEn: newNameEn.trim() || newNameAr.trim(),
      managerName: newManager.trim() || 'مدير المزود',
      phone: newPhone.trim(),
      email: newEmail.trim() || 'supplier@daro-tourism.com',
      governorate: newGov.trim(),
      address: newAddress.trim() || 'العنوان الرئيسي',
      licenseNumber: newLicense.trim() || 'TUR-LIC-0000',
      licenseExpiryDate: newExpiry.trim() || '2028-12-31',
      status: 'active',
      bankAccountInfo: newBank.trim() || 'EG 00 0000 0000 0000 0000',
      createdAt: new Date().toISOString().slice(0, 10)
    };

    setSuppliers([record, ...suppliers]);
    setShowAddModal(false);
    // Reset
    setNewNameAr('');
    setNewNameEn('');
    setNewManager('');
    setNewPhone('');
    setNewEmail('');
    setNewAddress('');
    setNewLicense('');
    setNewBank('');
  };

  const filteredSuppliers = suppliers.filter((s) => {
    const matchesSearch =
      s.nameAr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.supplierCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.managerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.governorate.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = selectedType === 'all' || s.supplierType === selectedType;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4 border-r-4 border-r-emerald-500">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-500" />
            <h2 className="text-base font-bold text-[var(--app-text)]">إدارة السياحة والفنادق والطيران (Tourism & Hospitality Division)</h2>
          </div>
          <p className="text-xs text-[var(--app-muted)]">
            الوحدة المتكاملة داخل تطبيق "دارو" لإدارة مزودي خدمات الطيران، الفنادق والإقامات، والرحلات والبرامج السياحية مع التراخيص والعقود الرسمية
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
              <span>إضافة مزود سياحي أو فندقي جديد</span>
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
            placeholder="بحث بالاسم، كود المزود، اسم المدير، أو المحافظة..."
            className="w-full bg-transparent text-xs text-[var(--app-text)] outline-none"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs text-[var(--app-text)] font-semibold"
          >
            <option value="all">جميع قطاعات السياحة والسفر</option>
            <option value="airline">طيران وحجز مقاعد (Airline)</option>
            <option value="hotel">فنادق وإقامات (Hotel)</option>
            <option value="tour_operator">رحلات وبرامج سياحية</option>
            <option value="transport">نقل سياحي</option>
          </select>
        </div>
      </div>

      {/* Suppliers Table */}
      <div className="card-2027 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--app-text)]">قائمة مزودي الخدمات السياحية والفندقية المعتمدين</h3>
          <span className="text-xs font-semibold text-[var(--app-muted)]">إجمالي المزودين: {filteredSuppliers.length}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="ui-table-compact">
            <thead>
              <tr>
                <th>كود المزود</th>
                <th>اسم المزود والقطاع</th>
                <th>نوع الخدمة</th>
                <th>المحافظة والعنوان</th>
                <th>المدير المسؤول والتواصل</th>
                <th>الترخيص الرسمي</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-[var(--app-muted)] text-xs">
                    لا توجد بيانات مطابقة لقطاع السياحة والفنادق.
                  </td>
                </tr>
              ) : (
                filteredSuppliers.map((item) => {
                  const typeInfo = TYPE_LABELS[item.supplierType] || TYPE_LABELS.hotel;
                  return (
                    <tr key={item.id}>
                      <td className="font-mono font-bold text-[var(--app-accent)]">{item.supplierCode}</td>
                      <td>
                        <div className="font-bold text-[var(--app-text)]">{item.nameAr}</div>
                        <div className="text-[11px] text-[var(--app-muted)]">{item.nameEn}</div>
                      </td>
                      <td>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${typeInfo.bg} ${typeInfo.color}`}>
                          {typeInfo.icon}
                          <span>{typeInfo.label}</span>
                        </span>
                      </td>
                      <td>
                        <div className="font-semibold">{item.governorate}</div>
                        <div className="text-[11px] text-[var(--app-muted)] truncate max-w-[180px]" title={item.address}>{item.address}</div>
                      </td>
                      <td>
                        <div className="font-semibold">{item.managerName}</div>
                        <div className="font-mono text-[11px] text-[var(--app-muted)]" dir="ltr">{item.phone}</div>
                      </td>
                      <td>
                        <div className="font-mono text-[11px] font-semibold">{item.licenseNumber}</div>
                        <div className="text-[10px] text-[var(--app-muted)]">ينتهي في: {item.licenseExpiryDate}</div>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => setActiveSupplierDetail(item)}
                          className="px-2.5 py-1 rounded bg-[var(--app-surface-2)] hover:opacity-80 text-xs font-semibold cursor-pointer border border-[var(--app-border)]"
                        >
                          الملف والعقود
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

      {/* Add Supplier Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-xl card-2027 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold text-[var(--app-text)]">إضافة مزود سياحي أو فندقي جديد</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] font-bold cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>

            <form onSubmit={handleAddSupplier} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">اسم المزود (عربي):</label>
                  <input
                    type="text"
                    required
                    value={newNameAr}
                    onChange={(e) => setNewNameAr(e.target.value)}
                    placeholder="مثال: فنادق المنتجعات الكبرى"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">اسم المزود (إنجليزي):</label>
                  <input
                    type="text"
                    value={newNameEn}
                    onChange={(e) => setNewNameEn(e.target.value)}
                    placeholder="Grand Resorts & Hotels"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">قطاع الخدمة:</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-semibold"
                  >
                    <option value="hotel">فنادق وإقامات (Hotel)</option>
                    <option value="airline">طيران وحجز مقاعد (Airline)</option>
                    <option value="tour_operator">رحلات وبرامج سياحية</option>
                    <option value="transport">نقل سياحي</option>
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
                    <option value="جنوب سيناء">جنوب سيناء</option>
                    <option value="البحر الأحمر">البحر الأحمر</option>
                    <option value="الأقصر">الأقصر</option>
                    <option value="أسوان">أسوان</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">المدير المسؤول:</label>
                  <input
                    type="text"
                    value={newManager}
                    onChange={(e) => setNewManager(e.target.value)}
                    placeholder="اسم مدير الحساب"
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
                    placeholder="0223456789"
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
                    placeholder="supplier@tourism.com"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono text-left"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">رقم الترخيص الرسمي:</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={newLicense}
                    onChange={(e) => setNewLicense(e.target.value)}
                    placeholder="TUR-HOTEL-1234"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">تاريخ انتهاء الترخيص:</label>
                  <input
                    type="date"
                    value={newExpiry}
                    onChange={(e) => setNewExpiry(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">العنوان التفصيلي:</label>
                <input
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="العنوان ومقر الشركة أو الفندق"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">بيانات الحساب البنكي (IBAN):</label>
                <input
                  type="text"
                  dir="ltr"
                  value={newBank}
                  onChange={(e) => setNewBank(e.target.value)}
                  placeholder="EG 00 0000 0000 0000 0000"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono text-left"
                />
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
                  حفظ واعتماد المزود
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Detail Modal */}
      {activeSupplierDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl card-2027 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div>
                <span className="font-mono text-xs font-bold text-[var(--app-accent)]">{activeSupplierDetail.supplierCode}</span>
                <h3 className="text-base font-bold text-[var(--app-text)]">{activeSupplierDetail.nameAr}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSupplierDetail(null)}
                className="text-xs text-[var(--app-muted)] hover:text-[var(--app-text)] font-bold cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1">
                <span className="text-[11px] font-semibold text-[var(--app-muted)]">معلومات الإدارة والتواصل</span>
                <p className="font-bold text-[var(--app-text)]">مدير الحساب: {activeSupplierDetail.managerName}</p>
                <p className="font-mono" dir="ltr">الهاتف: {activeSupplierDetail.phone}</p>
                <p className="font-mono" dir="ltr">البريد: {activeSupplierDetail.email}</p>
              </div>

              <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-1">
                <span className="text-[11px] font-semibold text-[var(--app-muted)]">التراخيص والبيانات البنكية</span>
                <p className="font-mono">رخصة وزارة السياحة: {activeSupplierDetail.licenseNumber}</p>
                <p className="font-mono">تاريخ الانتهاء: {activeSupplierDetail.licenseExpiryDate}</p>
                <p className="font-mono" dir="ltr">IBAN: {activeSupplierDetail.bankAccountInfo}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)] space-y-3">
              <h4 className="text-xs font-bold text-[var(--app-text)]">إدارة الغرف، تخصيص المقاعد، والعقود (Allotments & Offerings)</h4>
              <p className="text-xs text-[var(--app-muted)]">
                جميع المستندات والعقود الرسمية مؤمنة في الأرشيف المركزي ومطلوبة لعمليات المراجعة والتدقيق المالي لتطبيق "دارو".
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => alert('تم استعراض عقود التخصيص وبرامج الرحلات المعتمدة بنجاح.')}
                  className="px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  استعراض جدول الحصص والعقود
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
