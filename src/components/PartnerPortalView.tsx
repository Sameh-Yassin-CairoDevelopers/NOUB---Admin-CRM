import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  ImagePlus,
  KeyRound,
  LogOut,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  UserCheck,
  X,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import type {
  AppUserAccount,
  PartnerBranchRecord,
  PartnerInspectionChecklist,
  PartnerInspectionItem,
  PartnerInspectionPhoto,
  PartnerRecord,
  VehicleInspectionVerdict,
} from '../types/crm';
import {
  getPartnerInspectionsLocal,
  getPartnersRegistryLocal,
  loadPartnerInspections,
  loadPartnersRegistry,
  savePartnerInspection,
  savePartnerRecord,
} from '../lib/dataService';
import { changeOwnPassword } from '../lib/authPermissions';
import { NoubBrandLogo } from './NoubBrandLogo';

interface PartnerPortalViewProps {
  currentUser: AppUserAccount;
  onSignOut: () => void;
  onUserUpdated: (user: AppUserAccount) => void;
  refreshTick?: number;
}

type PartnerTab = 'inspect' | 'history' | 'profile';

const VEHICLE_CLASSES: PartnerInspectionItem['vehicleClass'][] = [
  'سيدان اقتصادي',
  'سيدان مميز (VIP)',
  'فان 7 مقاعد',
  'SUV عائلي',
  'نقل سياحي / ميكروباص',
];

const PHOTO_LABELS = [
  'واجهة أمامية ولوحة',
  'جانب المركبة',
  'الخلفية والمصابيح',
  'الصالون والعداد',
];

const CHECKLIST_ITEMS: Array<{
  key: keyof PartnerInspectionChecklist;
  title: string;
  hint: string;
}> = [
  {
    key: 'engineAndCooling',
    title: 'المحرك ودورة التبريد',
    hint: 'ثبات الحرارة، عدم وجود تسريبات أو أصوات غير طبيعية',
  },
  {
    key: 'brakesAndTires',
    title: 'المكابح والإطارات والعفشة',
    hint: 'سلامة النقشة، تيل الفرامل، واتزان العفشة',
  },
  {
    key: 'acAndLights',
    title: 'التكييف والكهرباء والإضاءة',
    hint: 'كفاءة التبريد، الأنوار الأمامية والخلفية والإشارات',
  },
  {
    key: 'bodyAndInterior',
    title: 'الهيكل والنظافة العامة',
    hint: 'خلو الصالون والهيكل من الصدمات المؤثرة أو الأتربة',
  },
  {
    key: 'safetyKit',
    title: 'طفاية الحريق والمثلث والإستبن',
    hint: 'توفر أدوات الطوارئ والإطار الاحتياطي جاهزاً',
  },
];

async function compressVehicleImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG / PNG / WebP).');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة من الجهاز.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('تنسيق الصورة غير مدعوم.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر ضغط الصورة على المتصفح.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const PartnerPortalView: React.FC<PartnerPortalViewProps> = ({
  currentUser,
  onSignOut,
  onUserUpdated,
  refreshTick = 0,
}) => {
  const [activeTab, setActiveTab] = useState<PartnerTab>('inspect');
  const [partners, setPartners] = useState<PartnerRecord[]>(() => getPartnersRegistryLocal());
  const [inspections, setInspections] = useState<PartnerInspectionItem[]>(() =>
    getPartnerInspectionsLocal()
  );

  // Locate partner record linked to this user
  const myPartner = useMemo<PartnerRecord | null>(() => {
    return (
      partners.find(
        (p) =>
          (currentUser.linkedPartnerId && p.id === currentUser.linkedPartnerId) ||
          (currentUser.linkedPartnerCode && p.partnerCode === currentUser.linkedPartnerCode) ||
          (p.linkedUserId && p.linkedUserId === currentUser.id) ||
          (p.linkedUsername && p.linkedUsername.toLowerCase() === currentUser.username.toLowerCase())
      ) || null
    );
  }, [partners, currentUser]);

  const effectivePartnerId = myPartner?.id || currentUser.linkedPartnerId || `partner-${currentUser.id}`;
  const effectivePartnerCode =
    myPartner?.partnerCode || currentUser.linkedPartnerCode || `PRT-${currentUser.username.toUpperCase()}`;
  const effectivePartnerName = myPartner?.nameAr || currentUser.displayLabel;

  useEffect(() => {
    let mounted = true;
    Promise.all([loadPartnersRegistry(), loadPartnerInspections()]).then(([pList, iList]) => {
      if (!mounted) return;
      setPartners(pList);
      setInspections(iList);
    });
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  // ---------- Tab 1: New Vehicle Inspection Form State ----------
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [captainName, setCaptainName] = useState('');
  const [captainPhone, setCaptainPhone] = useState('');
  const [captainNationalId, setCaptainNationalId] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleYear, setVehicleYear] = useState('2024');
  const [vehicleColor, setVehicleColor] = useState('');
  const [vehicleClass, setVehicleClass] =
    useState<PartnerInspectionItem['vehicleClass']>('سيدان اقتصادي');
  const [odometerKm, setOdometerKm] = useState('');
  const [checks, setChecks] = useState<PartnerInspectionChecklist>({
    engineAndCooling: true,
    brakesAndTires: true,
    acAndLights: true,
    bodyAndInterior: true,
    safetyKit: true,
  });
  const [verdict, setVerdict] = useState<VehicleInspectionVerdict>('fit');
  const [technicianNotes, setTechnicianNotes] = useState('');
  const [photos, setPhotos] = useState<PartnerInspectionPhoto[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingInspection, setSavingInspection] = useState(false);
  const [lastSubmittedCode, setLastSubmittedCode] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const handleToggleCheck = (key: keyof PartnerInspectionChecklist) => {
    setChecks((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setFormError(null);
    const remainingSlots = 4 - photos.length;
    if (remainingSlots <= 0) {
      setFormError('الحد الأقصى للصور لكل كشف مركبة هو 4 صور.');
      return;
    }
    setPhotoBusy(true);
    try {
      const files = Array.from(fileList).slice(0, remainingSlots);
      const added: PartnerInspectionPhoto[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const dataUrl = await compressVehicleImage(files[i]);
        const nextIndex = photos.length + i;
        added.push({
          id: `ph-${Date.now()}-${i}`,
          label: PHOTO_LABELS[nextIndex] || `صورة ${nextIndex + 1}`,
          dataUrl,
          capturedAt: new Date().toISOString(),
        });
      }
      setPhotos((prev) => [...prev, ...added]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر معالجة الصور المحددة.');
    } finally {
      setPhotoBusy(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = (photoId: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
  };

  const handleUpdatePhotoLabel = (photoId: string, label: string) => {
    setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, label } : p)));
  };

  const resetInspectionForm = () => {
    setCaptainName('');
    setCaptainPhone('');
    setCaptainNationalId('');
    setPlateNumber('');
    setVehicleMake('');
    setVehicleModel('');
    setVehicleYear('2024');
    setVehicleColor('');
    setVehicleClass('سيدان اقتصادي');
    setOdometerKm('');
    setChecks({
      engineAndCooling: true,
      brakesAndTires: true,
      acAndLights: true,
      bodyAndInterior: true,
      safetyKit: true,
    });
    setVerdict('fit');
    setTechnicianNotes('');
    setPhotos([]);
    setFormError(null);
  };

  const handleResubmitFromHistory = (item: PartnerInspectionItem) => {
    if (item.branchId) setSelectedBranchId(item.branchId);
    setCaptainName(item.captainName);
    setCaptainPhone(item.captainPhone);
    setCaptainNationalId(item.captainNationalId || '');
    setPlateNumber(item.plateNumber);
    setVehicleMake(item.vehicleMake);
    setVehicleModel(item.vehicleModel);
    setVehicleYear(item.vehicleYear);
    setVehicleColor(item.vehicleColor);
    setVehicleClass(item.vehicleClass);
    setOdometerKm(item.odometerKm);
    setChecks({
      engineAndCooling: true,
      brakesAndTires: true,
      acAndLights: true,
      bodyAndInterior: true,
      safetyKit: true,
    });
    setVerdict('fit');
    setTechnicianNotes(
      `إعادة فحص بعد معالجة ملاحظات الكشف السابق (${item.inspectionCode}): `
    );
    setPhotos(item.photos || []);
    setFormError(null);
    setLastSubmittedCode(null);
    setSelectedHistoryItem(null);
    setActiveTab('inspect');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setLastSubmittedCode(null);

    if (!captainName.trim() || !captainPhone.trim()) {
      setFormError('يرجى إدخال اسم الكابتن ورقم هاتفه.');
      return;
    }
    if (!plateNumber.trim() || !vehicleMake.trim() || !vehicleModel.trim()) {
      setFormError('يرجى إدخال رقم اللوحة، الماركة، والموديل للمركبة.');
      return;
    }
    if (photos.length < 2) {
      setFormError('يرجى التقاط أو إرفاق صورتين على الأقل للمركبة (بحد أقصى 4 صور).');
      return;
    }

    const activeBranch = (myPartner?.branches || []).find((b) => b.id === selectedBranchId) ||
      (myPartner?.branches || []).find((b) => b.isMainBranch) ||
      myPartner?.branches?.[0];

    setSavingInspection(true);
    try {
      const now = new Date();
      const code = `INSP-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
      const newInsp: PartnerInspectionItem = {
        id: `insp-${Date.now()}`,
        inspectionCode: code,
        partnerId: effectivePartnerId,
        partnerCode: effectivePartnerCode,
        partnerName: effectivePartnerName,
        branchId: activeBranch?.id,
        branchName: activeBranch?.branchName,
        submittedByUserId: currentUser.id,
        submittedByName: currentUser.displayLabel,
        captainName: captainName.trim(),
        captainPhone: captainPhone.trim(),
        captainNationalId: captainNationalId.trim() || undefined,
        plateNumber: plateNumber.trim(),
        vehicleMake: vehicleMake.trim(),
        vehicleModel: vehicleModel.trim(),
        vehicleYear: vehicleYear.trim() || '2024',
        vehicleColor: vehicleColor.trim() || 'غير محدد',
        vehicleClass,
        odometerKm: odometerKm.trim() || '0',
        checks,
        verdict,
        photos,
        technicianNotes: technicianNotes.trim(),
        adminReviewStatus: 'pending_review',
        createdAt: now.toISOString(),
      };
      const items = await savePartnerInspection(newInsp);
      setInspections(items);
      setPartners(getPartnersRegistryLocal());
      setLastSubmittedCode(newInsp.inspectionCode);
      resetInspectionForm();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setFormError('حدث خطأ أثناء حفظ الكشف، يرجى المحاولة مرة أخرى.');
    } finally {
      setSavingInspection(false);
    }
  };

  // ---------- Tab 2: My Submitted Inspections ----------
  const [historySearch, setHistorySearch] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState<PartnerInspectionPhoto | null>(null);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<PartnerInspectionItem | null>(null);

  const myInspections = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return inspections
      .filter(
        (item) =>
          item.partnerId === effectivePartnerId ||
          item.partnerCode === effectivePartnerCode ||
          item.submittedByUserId === currentUser.id
      )
      .filter((item) => {
        if (!q) return true;
        return (
          item.captainName.toLowerCase().includes(q) ||
          item.plateNumber.toLowerCase().includes(q) ||
          item.inspectionCode.toLowerCase().includes(q) ||
          item.vehicleMake.toLowerCase().includes(q) ||
          item.vehicleModel.toLowerCase().includes(q)
        );
      });
  }, [inspections, effectivePartnerId, effectivePartnerCode, currentUser.id, historySearch]);

  // ---------- Tab 3: Partner Self-Profile & Password ----------
  const [profNameAr, setProfNameAr] = useState(myPartner?.nameAr || currentUser.displayLabel);
  const [profNameEn, setProfNameEn] = useState(myPartner?.nameEn || '');
  const [profCat, setProfCat] = useState<PartnerRecord['categoryId']>(
    myPartner?.categoryId || 'automotive'
  );
  const [profContact, setProfContact] = useState(myPartner?.contactPerson || currentUser.displayLabel);
  const [profPhone, setProfPhone] = useState(myPartner?.phone || currentUser.phone || '');
  const [profEmail, setProfEmail] = useState(myPartner?.email || '');
  const [profGov, setProfGov] = useState(myPartner?.governorate || 'القاهرة');
  const [profAddress, setProfAddress] = useState(myPartner?.address || '');
  const [profHours, setProfHours] = useState(myPartner?.workingHours || '');
  const [profServices, setProfServices] = useState(myPartner?.servicesOffered || '');
  const [profCr, setProfCr] = useState(myPartner?.commercialRegister || '');
  const [profTax, setProfTax] = useState(myPartner?.taxCard || '');
  const [profOwnerName, setProfOwnerName] = useState(myPartner?.ownerName || '');
  const [profOwnerPhone, setProfOwnerPhone] = useState(myPartner?.ownerPhone || '');
  const [profOpsName, setProfOpsName] = useState(myPartner?.operationsContactName || '');
  const [profOpsPhone, setProfOpsPhone] = useState(myPartner?.operationsContactPhone || '');
  const [profFinanceName, setProfFinanceName] = useState(myPartner?.financeContactName || '');
  const [profFinancePhone, setProfFinancePhone] = useState(myPartner?.financeContactPhone || '');
  const [profMultiBranch, setProfMultiBranch] = useState(Boolean(myPartner?.hasMultipleBranches));
  const [profBranches, setProfBranches] = useState<PartnerBranchRecord[]>(myPartner?.branches || []);
  const [profSaving, setProfSaving] = useState(false);
  const [profMsg, setProfMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!myPartner) return;
    setProfNameAr(myPartner.nameAr);
    setProfNameEn(myPartner.nameEn);
    setProfCat(myPartner.categoryId);
    setProfContact(myPartner.contactPerson);
    setProfPhone(myPartner.phone);
    setProfEmail(myPartner.email);
    setProfGov(myPartner.governorate);
    setProfAddress(myPartner.address);
    setProfHours(myPartner.workingHours || '');
    setProfServices(myPartner.servicesOffered || '');
    setProfCr(myPartner.commercialRegister);
    setProfTax(myPartner.taxCard);
    setProfOwnerName(myPartner.ownerName || '');
    setProfOwnerPhone(myPartner.ownerPhone || '');
    setProfOpsName(myPartner.operationsContactName || '');
    setProfOpsPhone(myPartner.operationsContactPhone || '');
    setProfFinanceName(myPartner.financeContactName || '');
    setProfFinancePhone(myPartner.financeContactPhone || '');
    setProfMultiBranch(Boolean(myPartner.hasMultipleBranches));
    setProfBranches(myPartner.branches ? [...myPartner.branches] : []);
    if (!selectedBranchId && myPartner.branches && myPartner.branches.length > 0) {
      const mainBr = myPartner.branches.find((b) => b.isMainBranch) || myPartner.branches[0];
      setSelectedBranchId(mainBr.id);
    }
  }, [myPartner, selectedBranchId]);

  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [passSaving, setPassSaving] = useState(false);

  const handleAddPortalBranch = () => {
    setProfMultiBranch(true);
    setProfBranches((prev) => [
      ...prev,
      {
        id: `br-${Date.now()}-${prev.length}`,
        branchCode: `BR-${effectivePartnerCode.replace(/[^A-Z0-9]/gi, '')}-${String(prev.length + 1).padStart(2, '0')}`,
        branchName: prev.length === 0 ? 'الفرع الرئيسي' : `فرع ${prev.length + 1}`,
        governorate: profGov || 'القاهرة',
        district: '',
        address: '',
        workingHours: profHours || '09:00 صباحاً — 10:00 مساءً',
        branchManagerName: '',
        branchManagerPhone: '',
        dailyCapacityVehicles: 15,
        isMainBranch: prev.length === 0,
        active: true,
      },
    ]);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profNameAr.trim() || !profPhone.trim()) return;
    setProfSaving(true);
    setProfMsg(null);
    const cleanedBranches = profBranches.filter((b) => b.branchName.trim() || b.address.trim());
    const updatedRecord: PartnerRecord = {
      ...(myPartner || {}),
      id: effectivePartnerId,
      partnerCode: effectivePartnerCode,
      nameAr: profNameAr.trim(),
      nameEn: profNameEn.trim() || profNameAr.trim(),
      categoryId: profCat,
      tierId: myPartner?.tierId || 'standard',
      status: myPartner?.status || 'active',
      ownerName: profOwnerName.trim(),
      ownerPhone: profOwnerPhone.trim(),
      contactPerson: profContact.trim() || profNameAr.trim(),
      phone: profPhone.trim(),
      email: profEmail.trim(),
      operationsContactName: profOpsName.trim(),
      operationsContactPhone: profOpsPhone.trim(),
      financeContactName: profFinanceName.trim(),
      financeContactPhone: profFinancePhone.trim(),
      governorate: profGov.trim() || 'القاهرة',
      address: profAddress.trim(),
      hasMultipleBranches: profMultiBranch || cleanedBranches.length > 1,
      branches: cleanedBranches,
      workingHours: profHours.trim(),
      servicesOffered: profServices.trim(),
      commercialRegister: profCr.trim(),
      taxCard: profTax.trim(),
      inspectionsCount: myPartner?.inspectionsCount ?? myInspections.length,
      linkedUserId: currentUser.id,
      linkedUsername: currentUser.username,
      createdAt: myPartner?.createdAt || new Date().toISOString().slice(0, 10),
    };
    const nextList = await savePartnerRecord(updatedRecord);
    setPartners(nextList);
    setProfSaving(false);
    setProfMsg('تم حفظ وتحديث بيانات الشريك والفروع بنجاح.');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (newPass.trim().length < 8) {
      setPassMsg({ ok: false, text: 'كلمة المرور يجب أن لا تقل عن 8 أحرف أو أرقام.' });
      return;
    }
    if (newPass.trim() !== confirmPass.trim()) {
      setPassMsg({ ok: false, text: 'كلمتا المرور غير متطابقتين.' });
      return;
    }
    setPassSaving(true);
    try {
      const updatedList = await changeOwnPassword(currentUser.id, newPass.trim());
      const updatedUser = updatedList.find((u) => u.id === currentUser.id) || { ...currentUser, password: newPass.trim() };
      onUserUpdated(updatedUser);
      setNewPass('');
      setConfirmPass('');
      setPassMsg({ ok: true, text: 'تم تحديث كلمة المرور بنجاح.' });
    } catch (err: any) {
      setPassMsg({ ok: false, text: err?.message || 'تعذر تحديث كلمة المرور.' });
    } finally {
      setPassSaving(false);
    }
  };

  const partnerStatusLabel =
    myPartner?.status === 'suspended'
      ? 'موقوف مؤقتاً'
      : myPartner?.status === 'pending_review'
        ? 'قيد التوثيق'
        : 'شريك معتمد';

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] pb-24 md:pb-10"
    >
      {/* Top Partner Header — Royal Egyptian Navy Band (Isolated from CRM Admin) */}
      <header className="sticky top-0 z-30 bg-[var(--app-sidebar)] text-[var(--app-sidebar-text)] border-b border-[var(--app-gold)]/35 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-3">
            <NoubBrandLogo
              inverted
              compact
              companyName="مشاوير للمنصات الرقمية"
              logoUrl="/assets/aistudio/4B_2b153a4a.png"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold truncate text-white">
                  {effectivePartnerName}
                </h1>
              </div>
              <p className="text-[11px] text-slate-300 font-mono truncate" dir="ltr">
                {effectivePartnerCode} · {partnerStatusLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[44px] px-3 sm:px-4 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-[var(--app-gold)]" />
            <span>خروج</span>
          </button>
        </div>

        {/* Desktop / Tablet Segmented Navigation Bar */}
        <div className="hidden md:block border-t border-white/10 bg-[#03263B]/70">
          <div className="max-w-5xl mx-auto px-4 flex items-center gap-2 py-2">
            <button
              type="button"
              onClick={() => setActiveTab('inspect')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                activeTab === 'inspect'
                  ? 'bg-[var(--app-gold)] text-[#03263B]'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>كشف مركبة جديد</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                activeTab === 'history'
                  ? 'bg-[var(--app-gold)] text-[#03263B]'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <FileCheck2 className="w-4 h-4" />
              <span>سجل فحوصاتي ({myInspections.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                activeTab === 'profile'
                  ? 'bg-[var(--app-gold)] text-[#03263B]'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>بيانات الشريك والنقطة</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-5xl mx-auto px-3 sm:px-5 pt-4 sm:pt-6 space-y-4">
        {/* Compact Partner Summary Strip */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className="card-2027 p-3 sm:p-4">
            <p className="text-[11px] font-semibold text-[var(--app-muted)]">فحوصات مرسلة</p>
            <p className="text-lg sm:text-xl font-bold tabular-nums text-[var(--app-text)] mt-0.5">
              {myInspections.length}
            </p>
          </div>
          <div className="card-2027 p-3 sm:p-4">
            <p className="text-[11px] font-semibold text-[var(--app-muted)]">معتمدة للتشغيل</p>
            <p className="text-lg sm:text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
              {myInspections.filter((i) => i.adminReviewStatus === 'approved_for_4b').length}
            </p>
          </div>
          <div className="card-2027 p-3 sm:p-4">
            <p className="text-[11px] font-semibold text-[var(--app-muted)]">بانتظار الإدارة</p>
            <p className="text-lg sm:text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
              {myInspections.filter((i) => i.adminReviewStatus === 'pending_review').length}
            </p>
          </div>
        </div>

        {/* ==================== TAB 1: NEW VEHICLE INSPECTION ==================== */}
        {activeTab === 'inspect' && (
          <form onSubmit={handleSubmitInspection} className="space-y-4">
            {lastSubmittedCode && (
              <div className="card-2027 p-4 border-emerald-500/40 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                      تم إرسال بيان الكشف رقم <span className="font-mono" dir="ltr">{lastSubmittedCode}</span> بنجاح
                    </p>
                    <p className="text-xs text-[var(--app-muted)] mt-0.5">
                      وصل الفحص والصور فوراً إلى لوحة التشغيل للمراجعة واعتماد المركبة.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                >
                  عرض في سجل الفحوصات
                </button>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="card-2027 p-3.5 border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 text-xs font-bold flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Right Column on Desktop: Captain & Vehicle Details */}
              <div className="lg:col-span-6 space-y-4">
                <section className="card-2027 p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-[var(--app-border)] pb-2.5">
                    <UserCheck className="w-4 h-4 text-[var(--app-accent)]" />
                    <h2 className="text-sm font-bold">1. بيانات الكابتن المتقدم</h2>
                  </div>
                  <div className="space-y-3 text-xs">
                    {myPartner?.branches && myPartner.branches.length > 0 && (
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          الفرع الذي تم فيه الفحص
                        </label>
                        <select
                          value={selectedBranchId}
                          onChange={(e) => setSelectedBranchId(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-semibold"
                        >
                          {myPartner.branches.map((br) => (
                            <option key={br.id} value={br.id}>
                              {br.branchName} ({br.governorate})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">
                        اسم الكابتن ثلاثي / رباعي *
                      </label>
                      <input
                        type="text"
                        required
                        value={captainName}
                        onChange={(e) => setCaptainName(e.target.value)}
                        placeholder="مثال: كريم عبد العزيز منصور"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm text-[var(--app-text)]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          رقم موبايل الكابتن *
                        </label>
                        <input
                          type="tel"
                          dir="ltr"
                          required
                          value={captainPhone}
                          onChange={(e) => setCaptainPhone(e.target.value)}
                          placeholder="+20 1X XXXX XXXX"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          الرقم القومي أو الرخصة (اختياري)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={captainNationalId}
                          onChange={(e) => setCaptainNationalId(e.target.value)}
                          placeholder="الرقم القومي أو الرخصة"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                <section className="card-2027 p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-[var(--app-border)] pb-2.5">
                    <Car className="w-4 h-4 text-[var(--app-accent)]" />
                    <h2 className="text-sm font-bold">2. بيانات المركبة</h2>
                  </div>
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          رقم اللوحة المعدنية *
                        </label>
                        <input
                          type="text"
                          required
                          value={plateNumber}
                          onChange={(e) => setPlateNumber(e.target.value)}
                          placeholder="مثال: س ن د 4829"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-bold"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          فئة المركبة *
                        </label>
                        <select
                          value={vehicleClass}
                          onChange={(e) =>
                            setVehicleClass(e.target.value as PartnerInspectionItem['vehicleClass'])
                          }
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-semibold"
                        >
                          {VEHICLE_CLASSES.map((cls) => (
                            <option key={cls} value={cls}>
                              {cls}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          الماركة *
                        </label>
                        <input
                          type="text"
                          required
                          value={vehicleMake}
                          onChange={(e) => setVehicleMake(e.target.value)}
                          placeholder="نيسان / هيونداي / شيري"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          الموديل *
                        </label>
                        <input
                          type="text"
                          required
                          value={vehicleModel}
                          onChange={(e) => setVehicleModel(e.target.value)}
                          placeholder="صني / إلنترا / تيجو"
                          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          سنة الصنع
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={vehicleYear}
                          onChange={(e) => setVehicleYear(e.target.value)}
                          placeholder="2024"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          اللون
                        </label>
                        <input
                          type="text"
                          value={vehicleColor}
                          onChange={(e) => setVehicleColor(e.target.value)}
                          placeholder="فضي"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--app-muted)] mb-1">
                          العداد (كم)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={odometerKm}
                          onChange={(e) => setOdometerKm(e.target.value)}
                          placeholder="64000"
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                        />
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Left Column on Desktop: Checklist + Photos + Verdict */}
              <div className="lg:col-span-6 space-y-4">
                <section className="card-2027 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-2.5">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[var(--app-accent)]" />
                      <h2 className="text-sm font-bold">3. قائمة الفحص الميداني السريع</h2>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-[var(--app-muted)]">
                      {Object.values(checks).filter(Boolean).length}/5 سليم
                    </span>
                  </div>

                  <div className="space-y-2">
                    {CHECKLIST_ITEMS.map((item) => {
                      const ok = checks[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleToggleCheck(item.key)}
                          className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-xl border text-right flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            ok
                              ? 'border-emerald-500/40 bg-emerald-500/10'
                              : 'border-red-500/40 bg-red-500/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[var(--app-text)]">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[var(--app-muted)] leading-snug">
                              {item.hint}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                              ok
                                ? 'bg-emerald-600 text-white'
                                : 'bg-red-600 text-white'
                            }`}
                          >
                            {ok ? 'سليم ✓' : 'ملاحظة ✕'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Photo Capture Section */}
                <section className="card-2027 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-2.5">
                    <div className="flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[var(--app-accent)]" />
                      <h2 className="text-sm font-bold">4. صور المركبة (من 2 إلى 4 صور) *</h2>
                    </div>
                    <span className="text-xs font-mono font-bold text-[var(--app-accent)]">
                      {photos.length} / 4
                    </span>
                  </div>

                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                  />

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={photoBusy || photos.length >= 4}
                      onClick={() => cameraInputRef.current?.click()}
                      className="min-h-[48px] px-3 rounded-xl bg-[var(--app-sidebar)] text-white border border-[var(--app-gold)]/60 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="w-4 h-4 text-[var(--app-gold)]" />
                      <span>{photoBusy ? 'جاري الضغط...' : 'تصوير بالكاميرا'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={photoBusy || photos.length >= 4}
                      onClick={() => galleryInputRef.current?.click()}
                      className="min-h-[48px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <ImagePlus className="w-4 h-4 text-[var(--app-accent)]" />
                      <span>من معرض الهاتف</span>
                    </button>
                  </div>

                  {photos.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-[var(--app-border)] text-center text-xs text-[var(--app-muted)]">
                      التقط صوراً واضحة للأمام والخلف والجانبين والصالون ليتم إرفاقها بملف الكابتن.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {photos.map((ph) => (
                        <div
                          key={ph.id}
                          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] overflow-hidden"
                        >
                          <div className="relative aspect-[4/3] bg-slate-900">
                            <img
                              src={ph.dataUrl}
                              alt={ph.label}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(ph.id)}
                              aria-label="حذف الصورة"
                              className="absolute top-1.5 left-1.5 w-8 h-8 rounded-lg bg-red-600/90 text-white flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="p-1.5">
                            <select
                              value={ph.label}
                              onChange={(e) => handleUpdatePhotoLabel(ph.id, e.target.value)}
                              className="w-full text-[11px] font-semibold bg-[var(--app-surface-2)] border border-[var(--app-border)] rounded-lg px-2 py-1"
                            >
                              {PHOTO_LABELS.map((lbl) => (
                                <option key={lbl} value={lbl}>
                                  {lbl}
                                </option>
                              ))}
                              <option value="ملاحظة / كسر">ملاحظة / خدش</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Final Verdict + Notes + Submit */}
                <section className="card-2027 p-4 sm:p-5 space-y-3.5">
                  <h2 className="text-sm font-bold border-b border-[var(--app-border)] pb-2.5">
                    5. قرار الصلاحية الميداني وإرسال البيان
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setVerdict('fit')}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        verdict === 'fit'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-[var(--app-surface)] border-[var(--app-border)] text-[var(--app-text)]'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>تصلح للتشغيل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVerdict('conditional')}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        verdict === 'conditional'
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : 'bg-[var(--app-surface)] border-[var(--app-border)] text-[var(--app-text)]'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                      <span>تصلح بشروط</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVerdict('unfit')}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        verdict === 'unfit'
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-[var(--app-surface)] border-[var(--app-border)] text-[var(--app-text)]'
                      }`}
                    >
                      <XCircle className="w-4 h-4" />
                      <span>لا تصلح للتشغيل</span>
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                      ملاحظات الفني / الورشة لإدارة التشغيل
                    </label>
                    <textarea
                      rows={3}
                      value={technicianNotes}
                      onChange={(e) => setTechnicianNotes(e.target.value)}
                      placeholder="اكتب حالة الإطارات، التكييف، أو أي ملاحظات مطلوبة..."
                      className="w-full p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-xs sm:text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingInspection}
                    className="w-full min-h-[52px] px-5 rounded-xl bg-[var(--app-accent)] hover:opacity-95 text-white text-sm font-bold shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {savingInspection ? 'جاري إرسال بيان الكشف...' : 'إرسال بيان كشف المركبة إلى إدارة التشغيل'}
                  </button>
                </section>
              </div>
            </div>
          </form>
        )}

        {/* ==================== TAB 2: MY SUBMITTED INSPECTIONS ==================== */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className="card-2027 p-3.5 flex items-center gap-2.5">
              <Search className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="بحث برقم اللوحة، اسم الكابتن، الموديل، أو كود الكشف..."
                className="w-full min-h-[40px] bg-transparent text-xs sm:text-sm outline-none"
              />
            </div>

            {myInspections.length === 0 ? (
              <div className="card-2027 p-8 text-center space-y-3">
                <p className="text-sm font-bold text-[var(--app-text)]">لا توجد فحوصات مسجلة حتى الآن</p>
                <p className="text-xs text-[var(--app-muted)]">
                  ابدأ بتسجيل أول فحص مركبة مع إرفاق الصور وسيظهر هنا مع قرار إدارة التشغيل.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('inspect')}
                  className="min-h-[44px] px-4 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  تسجيل كشف مركبة الآن
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {myInspections.map((item) => {
                  const verdictMeta =
                    item.verdict === 'fit'
                      ? { label: 'تصلح للتشغيل', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' }
                      : item.verdict === 'conditional'
                        ? { label: 'تصلح بشروط', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' }
                        : { label: 'لا تصلح', cls: 'bg-red-500/15 text-red-700 dark:text-red-300' };

                  const reviewMeta =
                    item.adminReviewStatus === 'approved_for_4b'
                      ? { label: 'معتمد للتشغيل ✓', cls: 'text-emerald-700 dark:text-emerald-400' }
                      : item.adminReviewStatus === 'rejected'
                        ? { label: 'مرفوض من الإدارة', cls: 'text-red-600 dark:text-red-400' }
                        : { label: 'قيد مراجعة الإدارة', cls: 'text-amber-600 dark:text-amber-400' };

                  return (
                    <div key={item.id} className="card-2027 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2 border-b border-[var(--app-border)] pb-2.5">
                        <div className="min-w-0">
                          <p className="text-[11px] font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                            {item.inspectionCode} · {item.createdAt.slice(0, 10)}
                          </p>
                          <h3 className="text-sm font-bold text-[var(--app-text)] truncate mt-0.5">
                            {item.vehicleMake} {item.vehicleModel} ({item.vehicleYear})
                          </h3>
                          <p className="text-xs font-semibold text-[var(--app-muted)]">
                            اللوحة: <span className="text-[var(--app-text)] font-bold">{item.plateNumber}</span> · {item.vehicleClass}
                            {item.branchName ? ` · ${item.branchName}` : ''}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${verdictMeta.cls}`}>
                          {verdictMeta.label}
                        </span>
                      </div>

                      <div className="text-xs space-y-1">
                        <p>
                          <span className="text-[var(--app-muted)]">الكابتن: </span>
                          <span className="font-bold">{item.captainName}</span>
                          {' · '}
                          <span className="font-mono" dir="ltr">{item.captainPhone}</span>
                        </p>
                        <p className="text-[var(--app-muted)] line-clamp-2">
                          {item.technicianNotes || 'بدون ملاحظات إضافية'}
                        </p>
                      </div>

                      {item.photos.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {item.photos.map((ph) => (
                            <button
                              key={ph.id}
                              type="button"
                              onClick={() => setLightboxPhoto(ph)}
                              className="w-20 h-14 rounded-lg overflow-hidden border border-[var(--app-border)] shrink-0 cursor-pointer bg-slate-900"
                            >
                              <img
                                src={ph.dataUrl}
                                alt={ph.label}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Compact 3-Step Approval Pipeline */}
                      <div className="grid grid-cols-3 gap-1.5 text-[10px] font-semibold pt-1">
                        <div className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-center">
                          1. مسجل بالورشة ✓
                        </div>
                        <div
                          className={`px-2 py-1 rounded text-center ${
                            item.adminReviewStatus === 'pending_review'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold'
                              : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          2. مراجعة التشغيل
                        </div>
                        <div
                          className={`px-2 py-1 rounded text-center ${
                            item.adminReviewStatus === 'approved_for_4b'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold'
                              : item.adminReviewStatus === 'rejected'
                                ? 'bg-red-500/15 text-red-700 dark:text-red-300 font-bold'
                                : 'bg-[var(--app-surface-2)] text-[var(--app-muted)]'
                          }`}
                        >
                          {item.adminReviewStatus === 'approved_for_4b'
                            ? '3. معتمدة 4B ✓'
                            : item.adminReviewStatus === 'rejected'
                              ? '3. مرفوض للتعديل'
                              : '3. القرار النهائي'}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className={`font-bold ${reviewMeta.cls}`}>{reviewMeta.label}</span>
                        <div className="flex items-center gap-1.5">
                          {(item.adminReviewStatus === 'rejected' || item.verdict === 'conditional') && (
                            <button
                              type="button"
                              onClick={() => handleResubmitFromHistory(item)}
                              className="min-h-[38px] px-3 rounded-lg bg-[var(--app-accent)] text-white text-[11px] font-bold cursor-pointer"
                            >
                              إعادة إرسال بعد الإصلاح
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedHistoryItem(item)}
                            className="min-h-[38px] px-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[11px] font-bold cursor-pointer"
                          >
                            تفاصيل الكشف
                          </button>
                        </div>
                      </div>
                      {item.adminReviewNote && (
                        <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[11px] text-[var(--app-text)]">
                          <span className="font-bold">رد الإدارة{item.reviewedBy ? ` (${item.reviewedBy})` : ''}: </span>
                          {item.adminReviewNote}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: PARTNER SELF-PROFILE ==================== */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-8 card-2027 p-4 sm:p-5 space-y-3.5 text-xs"
            >
              <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-2.5">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-[var(--app-accent)]" />
                  <h2 className="text-sm font-bold">بيانات الشريك والورشة / المحطة الميدانية</h2>
                </div>
                <span className="font-mono text-[11px] font-bold text-[var(--app-accent)]" dir="ltr">
                  {effectivePartnerCode}
                </span>
              </div>

              {profMsg && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{profMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    الاسم التجاري للشريك (عربي) *
                  </label>
                  <input
                    type="text"
                    required
                    value={profNameAr}
                    onChange={(e) => setProfNameAr(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    الاسم بالإنجليزية
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={profNameEn}
                    onChange={(e) => setProfNameEn(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    نوع النشاط
                  </label>
                  <select
                    value={profCat}
                    onChange={(e) => setProfCat(e.target.value as PartnerRecord['categoryId'])}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-semibold"
                  >
                    <option value="automotive">مركز صيانة وإطارات</option>
                    <option value="community">مغسلة أو ورشة محلية</option>
                    <option value="brand">علامة تجارية / كشك</option>
                    <option value="enterprise">شركة أو أسطول</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    اسم المسؤول الميداني
                  </label>
                  <input
                    type="text"
                    value={profContact}
                    onChange={(e) => setProfContact(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    المحافظة
                  </label>
                  <input
                    type="text"
                    value={profGov}
                    onChange={(e) => setProfGov(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    رقم الهاتف / واتساب *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      value={profPhone}
                      onChange={(e) => setProfPhone(e.target.value)}
                      className="w-full min-h-[44px] pr-9 pl-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    البريد الإلكتروني
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={profEmail}
                    onChange={(e) => setProfEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  العنوان التفصيلي للمحطة / الورشة
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={profAddress}
                    onChange={(e) => setProfAddress(e.target.value)}
                    className="w-full min-h-[44px] pr-9 pl-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    مواعيد العمل
                  </label>
                  <input
                    type="text"
                    value={profHours}
                    onChange={(e) => setProfHours(e.target.value)}
                    placeholder="يومياً 09:00 صباحاً — 11:00 مساءً"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    الخدمات المقدمة للشريك والأسطول
                  </label>
                  <input
                    type="text"
                    value={profServices}
                    onChange={(e) => setProfServices(e.target.value)}
                    placeholder="فحص إطارات · ميكانيكا · غسيل وتلميع"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    السجل التجاري
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={profCr}
                    onChange={(e) => setProfCr(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    البطاقة الضريبية
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={profTax}
                    onChange={(e) => setProfTax(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)]">
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">المالك / المدير العام</label>
                  <input
                    type="text"
                    value={profOwnerName}
                    onChange={(e) => setProfOwnerName(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs mb-1.5"
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    value={profOwnerPhone}
                    onChange={(e) => setProfOwnerPhone(e.target.value)}
                    placeholder="هاتف المالك"
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">مسؤول التشغيل والفحص</label>
                  <input
                    type="text"
                    value={profOpsName}
                    onChange={(e) => setProfOpsName(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs mb-1.5"
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    value={profOpsPhone}
                    onChange={(e) => setProfOpsPhone(e.target.value)}
                    placeholder="هاتف التشغيل"
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">المسؤول المالي والفواتير</label>
                  <input
                    type="text"
                    value={profFinanceName}
                    onChange={(e) => setProfFinanceName(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs mb-1.5"
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    value={profFinancePhone}
                    onChange={(e) => setProfFinancePhone(e.target.value)}
                    placeholder="هاتف المالية"
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-xs">
                    فروعنا ونقاط الاستقبال ({profBranches.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddPortalBranch}
                    className="min-h-[38px] px-3 rounded-lg bg-[var(--app-sidebar)] text-white text-[11px] font-bold cursor-pointer"
                  >
                    + إضافة فرع
                  </button>
                </div>
                {profBranches.map((br, idx) => (
                  <div
                    key={br.id}
                    className="p-2.5 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] grid grid-cols-1 sm:grid-cols-2 gap-2"
                  >
                    <input
                      type="text"
                      value={br.branchName}
                      onChange={(e) =>
                        setProfBranches((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, branchName: e.target.value } : x))
                        )
                      }
                      placeholder="اسم الفرع"
                      className="min-h-[40px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] font-semibold"
                    />
                    <input
                      type="text"
                      value={br.address}
                      onChange={(e) =>
                        setProfBranches((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, address: e.target.value } : x))
                        )
                      }
                      placeholder="عنوان الفرع"
                      className="min-h-[40px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                    />
                    <input
                      type="text"
                      value={br.branchManagerName}
                      onChange={(e) =>
                        setProfBranches((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, branchManagerName: e.target.value } : x
                          )
                        )
                      }
                      placeholder="مدير الفرع"
                      className="min-h-[40px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="tel"
                        dir="ltr"
                        value={br.branchManagerPhone}
                        onChange={(e) =>
                          setProfBranches((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, branchManagerPhone: e.target.value } : x
                            )
                          )
                        }
                        placeholder="هاتف مدير الفرع"
                        className="w-full min-h-[40px] px-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] font-mono text-left"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setProfBranches((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="حذف الفرع"
                        className="min-h-[40px] min-w-[40px] rounded-lg border border-red-500/30 text-red-600 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={profSaving}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[var(--app-accent)] text-white text-sm font-bold cursor-pointer hover:opacity-95"
              >
                {profSaving ? 'جاري حفظ البيانات...' : 'حفظ وتحديث بيانات الشريك والفروع'}
              </button>
            </form>

            <div className="lg:col-span-4 space-y-4">
              {/* Contract & Coordinator Read-Only Card */}
              <div className="card-2027 p-4 sm:p-5 space-y-2 text-xs border-[var(--app-gold)]/40">
                <h3 className="text-sm font-bold">تعاقدكم ومنسق الشركة المسؤول</h3>
                <p>
                  <span className="text-[var(--app-muted)]">منسق التواصل لدينا: </span>
                  <span className="font-bold">{myPartner?.accountManagerName || 'إدارة التشغيل'}</span>
                </p>
                {myPartner?.contractedByName && (
                  <p>
                    <span className="text-[var(--app-muted)]">مسؤول التعاقد: </span>
                    <span className="font-semibold">{myPartner.contractedByName}</span>
                  </p>
                )}
                {(myPartner?.contractStartDate || myPartner?.contractEndDate) && (
                  <p className="font-mono text-[11px]" dir="ltr">
                    {myPartner?.contractStartDate || '—'} → {myPartner?.contractEndDate || '—'}
                  </p>
                )}
                {myPartner?.contractSummary && (
                  <p className="text-[11px] text-[var(--app-muted)] leading-relaxed pt-1">
                    {myPartner.contractSummary}
                  </p>
                )}
              </div>

              {/* Change Own Password Card */}
              <form
                onSubmit={handleChangePassword}
                className="card-2027 p-4 sm:p-5 space-y-3 text-xs"
              >
              <div className="flex items-center gap-2 border-b border-[var(--app-border)] pb-2.5">
                <KeyRound className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold">تغيير كلمة المرور</h3>
              </div>
              <p className="text-[11px] text-[var(--app-muted)]">
                اسم الدخول الخاص بك: <span className="font-mono font-bold text-[var(--app-text)]" dir="ltr">{currentUser.username}</span>
              </p>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  كلمة المرور الجديدة
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">
                  تأكيد كلمة المرور
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-sm font-mono text-left"
                />
              </div>
              {passMsg && (
                <p
                  className={`text-xs font-bold ${
                    passMsg.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {passMsg.text}
                </p>
              )}
              <button
                type="submit"
                disabled={passSaving}
                className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] font-bold cursor-pointer"
              >
                {passSaving ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
              </button>
            </form>
            </div>
          </div>
        )}
      </main>

      {/* Fixed Mobile Thumb-Zone Bottom Tab Bar (<15% viewport height, 44px+ targets) */}
      <nav
        aria-label="تنقل بوابة الشريك"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--app-surface)] border-t border-[var(--app-border)] shadow-lg"
      >
        <div className="grid grid-cols-3 gap-1 px-2 py-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('inspect')}
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              activeTab === 'inspect'
                ? 'bg-[var(--app-sidebar)] text-white'
                : 'text-[var(--app-muted)]'
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>كشف مركبة</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              activeTab === 'history'
                ? 'bg-[var(--app-sidebar)] text-white'
                : 'text-[var(--app-muted)]'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            <span>فحوصاتي ({myInspections.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-[var(--app-sidebar)] text-white'
                : 'text-[var(--app-muted)]'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>بياناتي</span>
          </button>
        </div>
      </nav>

      {/* History Detail Modal */}
      {selectedHistoryItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg card-2027 p-5 space-y-3.5 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-2.5">
              <div>
                <p className="font-mono font-bold text-[var(--app-accent)]" dir="ltr">
                  {selectedHistoryItem.inspectionCode}
                </p>
                <h3 className="text-sm font-bold">
                  {selectedHistoryItem.vehicleMake} {selectedHistoryItem.vehicleModel} — {selectedHistoryItem.plateNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHistoryItem(null)}
                className="min-h-[40px] min-w-[40px] rounded-lg border border-[var(--app-border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 bg-[var(--app-surface-2)] p-3 rounded-xl">
              <div>
                <span className="text-[var(--app-muted)]">الكابتن: </span>
                <p className="font-bold">{selectedHistoryItem.captainName}</p>
              </div>
              <div>
                <span className="text-[var(--app-muted)]">الهاتف: </span>
                <p className="font-mono font-bold" dir="ltr">{selectedHistoryItem.captainPhone}</p>
              </div>
              <div>
                <span className="text-[var(--app-muted)]">الفئة واللون: </span>
                <p className="font-bold">{selectedHistoryItem.vehicleClass} · {selectedHistoryItem.vehicleColor}</p>
              </div>
              <div>
                <span className="text-[var(--app-muted)]">العداد: </span>
                <p className="font-mono font-bold" dir="ltr">{selectedHistoryItem.odometerKm} km</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="font-bold">نتائج بنود الفحص:</p>
              {CHECKLIST_ITEMS.map((c) => {
                const ok = selectedHistoryItem.checks[c.key];
                return (
                  <div key={c.key} className="flex items-center justify-between py-1 border-b border-[var(--app-border)]/60">
                    <span>{c.title}</span>
                    <span className={ok ? 'text-emerald-600 font-bold' : 'text-red-600 font-bold'}>
                      {ok ? 'سليم ✓' : 'ملاحظة ✕'}
                    </span>
                  </div>
                );
              })}
            </div>

            {selectedHistoryItem.technicianNotes && (
              <div className="p-3 rounded-xl bg-[var(--app-surface-2)]">
                <p className="font-bold mb-1">ملاحظات الفحص:</p>
                <p>{selectedHistoryItem.technicianNotes}</p>
              </div>
            )}

            {selectedHistoryItem.photos.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {selectedHistoryItem.photos.map((ph) => (
                  <button
                    key={ph.id}
                    type="button"
                    onClick={() => setLightboxPhoto(ph)}
                    className="rounded-xl overflow-hidden border border-[var(--app-border)] text-right cursor-pointer"
                  >
                    <img src={ph.dataUrl} alt={ph.label} className="w-full h-28 object-cover" />
                    <p className="p-1.5 text-[11px] font-semibold truncate">{ph.label}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/85"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full card-2027 p-3 space-y-2"
          >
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
