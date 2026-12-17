import type { PartnerInspectionItem, PartnerRecord } from '../types/crm';

export interface PartnerPortalAccountSeedSpec {
  userId: string;
  username: string;
  displayLabel: string;
  partnerId: string;
  partnerCode: string;
  phone: string;
  governorate: string;
}

export const PARTNER_ACCOUNTS_SEED_SPECS: PartnerPortalAccountSeedSpec[] = [
  {
    userId: 'acc-partner-mokattam',
    username: 'prt_mokattam',
    displayLabel: 'ورشة المقطم لصيانة السيارات',
    partnerId: 'prt-mokattam-001',
    partnerCode: 'PRT-MKT-001',
    phone: '+20 100 412 8890',
    governorate: 'القاهرة',
  },
  {
    userId: 'acc-partner-perfect',
    username: 'prt_perfect',
    displayLabel: 'مغسلة بيرفكت لغسيل السيارات',
    partnerId: 'prt-perfect-002',
    partnerCode: 'PRT-PRF-002',
    phone: '+20 101 553 2040',
    governorate: 'القاهرة',
  },
];

export interface AdvertisingPartnerSpec {
  id: string;
  nameAr: string;
  productOrScale: string;
  channelType: string;
  proposalSummary: string;
  statusLabel: string;
}

export const ADVERTISING_PARTNERS_SEED: AdvertisingPartnerSpec[] = [
  {
    id: 'adv-ocean-foods-lambada',
    nameAr: 'شركة أوشن فودز (منتج «لمبادا»)',
    productOrScale: 'منتج لمبادا الشهير في السوق المصري',
    channelType: 'شريك إعلان وترويج مشترك ورحلات مسبقة الدفع',
    proposalSummary:
      'بيع رحلات مسبقة الدفع من تطبيق 4B عبر حملات وعروض منتج «لمبادا» لتحفيز الاستقطاب والمبيعات المشتركة.',
    statusLabel: 'قيد التمهيد والتفاوض لفتحه قريباً',
  },
  {
    id: 'adv-kazyon-markets',
    nameAr: 'مجموعة سوبر ماركت كازيون',
    productOrScale: 'أكثر من 400 فرع سوبر ماركت في القاهرة الكبرى',
    channelType: 'شريك إعلان ميداني ونقاط بيع (QR Code)',
    proposalSummary:
      'التمهيد لتعاقد تثبيت رمز الاستجابة السريع (QR Code) الخاص بتطبيق 4B على أبواب الفروع وبجوار الكاشير للترويج المباشر للعملاء.',
    statusLabel: 'قيد التمهيد والترتيب للتعاقد قريباً',
  },
];

export const PARTNERS_SEED_LIST: PartnerRecord[] = [
  {
    id: 'prt-mokattam-001',
    partnerCode: 'PRT-MKT-001',
    nameAr: 'ورشة المقطم لصيانة السيارات',
    nameEn: 'El-Mokattam Automotive Maintenance Workshop',
    categoryId: 'automotive',
    tierId: 'gold',
    status: 'active',
    acquiredByName: 'عمرو',
    contractedByName: 'محمد مصطفى',
    accountManagerName: 'عمرو',
    contractStartDate: '2026-09-01',
    contractEndDate: '2027-08-31',
    contractSummary:
      'اتفاقية فحص فني شامل لمركبات 4B قبل التفعيل + خصم 15% للكباتن على صيانة العفشة والفرامل وتغيير الزيوت.',
    ownerName: 'م. حازم محمود الشناوي',
    ownerPhone: '+20 100 412 8801',
    contactPerson: 'علاء عبد التواب (مدير التشغيل)',
    phone: '+20 100 412 8890',
    email: 'ops@mokattam-auto.example',
    operationsContactName: 'علاء عبد التواب',
    operationsContactPhone: '+20 100 412 8890',
    financeContactName: 'سامح فؤاد',
    financeContactPhone: '+20 100 412 8895',
    governorate: 'القاهرة',
    address: 'الهضبة الوسطى، محور ياسر رزق، قطعة 42، المقطم',
    hasMultipleBranches: true,
    branches: [
      {
        id: 'br-mkt-01',
        branchCode: 'BR-PRTMKT001-01',
        branchName: 'فرع المقطم الرئيسي (الهضبة الوسطى)',
        governorate: 'القاهرة',
        district: 'المقطم',
        address: 'الهضبة الوسطى، محور ياسر رزق، قطعة 42',
        workingHours: 'يومياً 09:00 صباحاً — 10:00 مساءً',
        branchManagerName: 'علاء عبد التواب',
        branchManagerPhone: '+20 100 412 8890',
        dailyCapacityVehicles: 28,
        isMainBranch: true,
        active: true,
      },
      {
        id: 'br-mkt-02',
        branchCode: 'BR-PRTMKT001-02',
        branchName: 'نقطة فحص المعادي — طريق الأتوستراد',
        governorate: 'القاهرة',
        district: 'المعادي',
        address: 'طريق الأتوستراد، بجانب بنزينة وطنية المعادي',
        workingHours: 'السبت إلى الخميس 10:00 صباحاً — 09:00 مساءً',
        branchManagerName: 'كريم شحاتة',
        branchManagerPhone: '+20 106 320 4412',
        dailyCapacityVehicles: 16,
        isMainBranch: false,
        active: true,
      },
    ],
    partnerStaff: [
      {
        id: 'st-mkt-1',
        name: 'علاء عبد التواب',
        roleTitle: 'رئيس فريق الفحص الفني',
        department: 'تشغيل وفحص',
        phone: '+20 100 412 8890',
        branchName: 'فرع المقطم الرئيسي (الهضبة الوسطى)',
        internalLiaisonName: 'عمرو',
      },
      {
        id: 'st-mkt-2',
        name: 'سامح فؤاد',
        roleTitle: 'محاسب التسويات والفواتير',
        department: 'مالية وحسابات',
        phone: '+20 100 412 8895',
        branchName: 'فرع المقطم الرئيسي (الهضبة الوسطى)',
        internalLiaisonName: 'هاني',
      },
    ],
    commercialRegister: 'CR-884210-CAI',
    taxCard: '412-908-771',
    workingHours: 'يومياً 09:00 صباحاً — 10:00 مساءً',
    servicesOffered: 'فحص أمان 4B · ميكانيكا وعفشة · كمبيوتر أعطال OBD2 · صيانة دورية',
    linkedUserId: 'acc-partner-mokattam',
    linkedUsername: 'prt_mokattam',
    inspectionsCount: 1,
    createdAt: '2026-09-01',
    updatedAt: '2026-12-01',
  },
  {
    id: 'prt-perfect-002',
    partnerCode: 'PRT-PRF-002',
    nameAr: 'مغسلة بيرفكت لغسيل السيارات',
    nameEn: 'Perfect Car Wash & Detailing Hub',
    categoryId: 'community',
    tierId: 'silver',
    status: 'active',
    acquiredByName: 'موفق',
    contractedByName: 'محمد مصطفى',
    accountManagerName: 'موفق',
    contractStartDate: '2026-10-01',
    contractEndDate: '2027-09-30',
    contractSummary:
      'محطة تجهيز ونظافة الكباتن (غسيل فوم + تعقيم صالون + فحص ظاهري وأدوات سلامة) بباقات اشتراك شهرية لأسطول 4B.',
    ownerName: 'أحمد جلال الديب',
    ownerPhone: '+20 101 553 2001',
    contactPerson: 'ياسر عبد الفتاح',
    phone: '+20 101 553 2040',
    email: 'care@perfect-wash.example',
    operationsContactName: 'ياسر عبد الفتاح',
    operationsContactPhone: '+20 101 553 2040',
    financeContactName: 'نهى عزت',
    financeContactPhone: '+20 101 553 2049',
    governorate: 'القاهرة',
    address: 'مدينة نصر، الحي العاشر، محور المشير طنطاوي',
    hasMultipleBranches: false,
    branches: [
      {
        id: 'br-prf-01',
        branchCode: 'BR-PRTPRF002-01',
        branchName: 'محطة بيرفكت الرئيسية — محور المشير',
        governorate: 'القاهرة',
        district: 'مدينة نصر',
        address: 'محور المشير طنطاوي، بجوار بوابة الخدمة الشرقية',
        workingHours: 'يومياً 08:00 صباحاً — 12:00 منتصف الليل',
        branchManagerName: 'ياسر عبد الفتاح',
        branchManagerPhone: '+20 101 553 2040',
        dailyCapacityVehicles: 45,
        isMainBranch: true,
        active: true,
      },
    ],
    partnerStaff: [
      {
        id: 'st-prf-1',
        name: 'ياسر عبد الفتاح',
        roleTitle: 'مشرف جودة الغسيل والفحص الظاهري',
        department: 'تشغيل وفحص',
        phone: '+20 101 553 2040',
        branchName: 'محطة بيرفكت الرئيسية — محور المشير',
        internalLiaisonName: 'موفق',
      },
    ],
    commercialRegister: 'CR-749102-CAI',
    taxCard: '318-660-924',
    workingHours: 'يومياً 08:00 صباحاً — 12:00 منتصف الليل',
    servicesOffered: 'غسيل بخار وفوم · تعقيم الصالون · تلميع · فحص نظافة وأدوات الطوارئ',
    linkedUserId: 'acc-partner-perfect',
    linkedUsername: 'prt_perfect',
    inspectionsCount: 1,
    createdAt: '2026-10-01',
    updatedAt: '2026-12-03',
  },
];

export const PARTNER_INSPECTIONS_SEED_LIST: PartnerInspectionItem[] = [
  {
    id: 'insp-seed-1041',
    inspectionCode: 'INSP-202612-1041',
    partnerId: 'prt-mokattam-001',
    partnerCode: 'PRT-MKT-001',
    partnerName: 'ورشة المقطم لصيانة السيارات',
    branchId: 'br-mkt-01',
    branchName: 'فرع المقطم الرئيسي (الهضبة الوسطى)',
    submittedByUserId: 'acc-partner-mokattam',
    submittedByName: 'ورشة المقطم لصيانة السيارات',
    captainName: 'كريم عبد العزيز منصور',
    captainPhone: '+20 100 842 1930',
    captainNationalId: '29405120102831',
    plateNumber: 'س ن د 4829',
    vehicleMake: 'نيسان',
    vehicleModel: 'صني',
    vehicleYear: '2024',
    vehicleColor: 'فضي ميتاليك',
    vehicleClass: 'سيدان اقتصادي',
    odometerKm: '48200',
    checks: {
      engineAndCooling: true,
      brakesAndTires: true,
      acAndLights: true,
      bodyAndInterior: true,
      safetyKit: true,
    },
    verdict: 'fit',
    photos: [
      {
        id: 'ph-1041-1',
        label: 'واجهة أمامية ولوحة',
        dataUrl: './assets/partners/nissan-sunny-bay.jpg',
        capturedAt: '2026-12-04T10:15:00.000Z',
      },
      {
        id: 'ph-1041-2',
        label: 'الصالون والعداد',
        dataUrl: './assets/partners/interior-odometer-check.jpg',
        capturedAt: '2026-12-04T10:16:00.000Z',
      },
    ],
    technicianNotes:
      'تم فحص المحرك، دورة التبريد، تيل الفرامل الأمامي، وكفاءة التكييف. السيارة بحالة ممتازة ومطابقة لشروط تشغيل 4B.',
    adminReviewStatus: 'approved_for_4b',
    adminReviewNote: 'معتمدة للتشغيل الفوري على فئة سيدان اقتصادي في تطبيق 4B.',
    reviewedBy: 'عمرو',
    reviewedAt: '2026-12-04T11:30:00.000Z',
    createdAt: '2026-12-04T10:18:00.000Z',
    updatedAt: '2026-12-04T11:30:00.000Z',
  },
  {
    id: 'insp-seed-1042',
    inspectionCode: 'INSP-202612-1042',
    partnerId: 'prt-perfect-002',
    partnerCode: 'PRT-PRF-002',
    partnerName: 'مغسلة بيرفكت لغسيل السيارات',
    branchId: 'br-prf-01',
    branchName: 'محطة بيرفكت الرئيسية — محور المشير',
    submittedByUserId: 'acc-partner-perfect',
    submittedByName: 'مغسلة بيرفكت لغسيل السيارات',
    captainName: 'أحمد سلامة عبد المقصود',
    captainPhone: '+20 112 390 7741',
    captainNationalId: '29108210104519',
    plateNumber: 'ط ق م 9134',
    vehicleMake: 'هيونداي',
    vehicleModel: 'إلنترا HD',
    vehicleYear: '2023',
    vehicleColor: 'أبيض لؤلؤي',
    vehicleClass: 'سيدان مميز (VIP)',
    odometerKm: '36400',
    checks: {
      engineAndCooling: true,
      brakesAndTires: true,
      acAndLights: true,
      bodyAndInterior: true,
      safetyKit: true,
    },
    verdict: 'fit',
    photos: [
      {
        id: 'ph-1042-1',
        label: 'واجهة أمامية ولوحة',
        dataUrl: './assets/partners/hyundai-elantra-wash.jpg',
        capturedAt: '2026-12-06T14:20:00.000Z',
      },
      {
        id: 'ph-1042-2',
        label: 'الصالون والعداد',
        dataUrl: './assets/partners/interior-odometer-check.jpg',
        capturedAt: '2026-12-06T14:22:00.000Z',
      },
    ],
    technicianNotes:
      'تم غسيل وتلميع الهيكل وتعقيم الصالون بالكامل. الطفاية والمثلث والإستبن متوفرة والسيارة جاهزة للاعتماد.',
    adminReviewStatus: 'pending_review',
    createdAt: '2026-12-06T14:25:00.000Z',
    updatedAt: '2026-12-06T14:25:00.000Z',
  },
];
