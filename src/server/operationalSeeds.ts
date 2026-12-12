import type { CrmRuntimeDatabase } from './dbStore';

export function ensureAllOperationalSeeds(db: CrmRuntimeDatabase, companyId: string = 'default-company') {
  if (!db.tables) db.tables = {} as any;
  ensureInfraTimelineAndVodafoneSeeds(db, companyId);

  // 1. Domains & Hosting
  if (!Array.isArray(db.tables.domains) || db.tables.domains.length === 0) {
    db.tables.domains = [
      {
        id: 'dom-01',
        name: 'mashawer.com.eg',
        kind: 'دومين',
        provider: 'المصرية EC (محمد الحلو)',
        start_date: '2026-08-09',
        cycle: 'سنوي',
        amount: 1254,
        due_date: '2027-08-09',
        auto_renew: false,
        notes: 'النطاق الوطني الرسمي لشركة مشاوير للمنصات الرقمية — مسجل ومجدد لسنتين',
        company_id: companyId,
      },
      {
        id: 'dom-02',
        name: 'استضافة الموقع الرئيسي Host1',
        kind: 'استضافة',
        provider: 'المصرية EC (محمد الحلو)',
        start_date: '2026-08-11',
        cycle: 'سنوي',
        amount: 2508,
        due_date: '2027-08-11',
        auto_renew: false,
        notes: 'استضافة موقع مشاوير (cPanel Host1 · IP 144.76.103.15 · مساحة 50GB LiteSpeed)',
        company_id: companyId,
      },
    ];
  }

  // 2. Wanted Domains
  if (!Array.isArray(db.tables.wanted_domains) || db.tables.wanted_domains.length === 0) {
    db.tables.wanted_domains = [
      {
        id: 'wdom-01',
        name: 'mashweer.net',
        ext: '.net',
        provider: 'EC / مسجل خارجي',
        priority: 'عالية',
        status: 'محجوز',
        project: '4B الموحد',
        notes: 'نطاق بديل محجوز لتوجيهه للبوابة الرسمية mashawer.com.eg',
        company_id: companyId,
      },
    ];
  }

  // 3. API Keys
  if (!Array.isArray(db.tables.api_keys) || db.tables.api_keys.length === 0) {
    db.tables.api_keys = [
      {
        id: 'key-01',
        provider: 'Google Maps',
        service: 'Maps / Places / Directions API',
        site: '4B',
        env: 'Production',
        key_label: '4B_SERVER_MAPS_KEY',
        secret_location: 'خزنة الأسرار الإدارية / .env',
        billing: 'حسب الاستخدام',
        company_id: companyId,
      },
      {
        id: 'key-02',
        provider: 'BroadNet',
        service: 'OTP & Bulk SMS Gateway (20,000 SMS)',
        site: '4B',
        env: 'Production',
        key_label: 'BROADNET_API_KEY',
        secret_location: 'خزنة الأسرار الإدارية (حساب مشاوير #219197)',
        billing: 'رصيد مسبق',
        company_id: companyId,
      },
      {
        id: 'key-03',
        provider: 'Cloudinary',
        service: 'Signed Media Storage',
        site: '4B',
        env: 'Production',
        key_label: 'CLOUDINARY_API_SECRET',
        secret_location: 'خزنة الأسرار الإدارية (mashweer-cloud)',
        billing: 'رصيد مسبق',
        company_id: companyId,
      },
      {
        id: 'key-04',
        provider: 'Fawry Enterprise',
        service: 'Payment & Wallet Webhook',
        site: '4B',
        env: 'Production / Staging',
        key_label: 'FAWRY_MERCHANT_CODE_MASHWEER',
        secret_location: 'خزنة الإدارة المالية',
        billing: 'حسب الاستخدام',
        company_id: companyId,
      },
    ];
  }

  // 4. Management Sites & Panels
  if (!Array.isArray(db.tables.sites) || db.tables.sites.length === 0) {
    db.tables.sites = [
      {
        id: 'site-01',
        name: 'راوتر وفايروول TP-Link ER8411 (المقر الرئيسي)',
        url: 'https://192.168.10.1',
        purpose: 'إدارة خط WE ADSL (0227549801) + Static Public IP + Vodafone 5G + WireGuard VPN',
        providers: 'مقر المعادي',
        pwd_type: 'برايفت (الماستر)',
        it_owner: 'عماد',
        company_id: companyId,
      },
      {
        id: 'site-02',
        name: 'سنترال Grandstream UCM6304A (604A)',
        url: 'https://192.168.30.1:8089',
        purpose: 'نظام ترقيم القطاعات (1xx, 3xx, 4xx, 7xx) وتطبيق Wave وربط الخط الأرضي 0225177224',
        providers: 'مقر المعادي',
        pwd_type: 'برايفت (الماستر)',
        it_owner: 'عماد',
        company_id: companyId,
      },
      {
        id: 'site-03',
        name: 'بوابة WE Cloud & F5 WAF',
        url: 'https://cloud.te.eg/portal',
        purpose: 'إدارة خوادم 4B السحابية وجدار F5 WAF والـ SSL VPN (حساب E6248558)',
        providers: 'المصرية للاتصالات WE',
        pwd_type: 'برايفت (الماستر)',
        it_owner: 'عماد',
        company_id: companyId,
      },
      {
        id: 'site-04',
        name: 'لوحة المصرية EC للعملاء والـ DNS',
        url: 'https://clients.ec.com.eg/clientarea.php',
        purpose: 'إدارة DNS وتجديد نطاق mashawer.com.eg واستضافة Host1',
        providers: 'EC Egypt',
        pwd_type: 'برايفت (الماستر)',
        it_owner: 'عماد',
        company_id: companyId,
      },
      {
        id: 'site-05',
        name: 'لوحة Proxmox VE 8.x (محطة Z440 #1)',
        url: 'https://192.168.10.20:8006',
        purpose: 'إدارة خوادم التطوير الافتراضية والنسخ الاحتياطي المحلي',
        providers: 'مقر المعادي',
        pwd_type: 'برايفت (الماستر)',
        it_owner: 'عماد',
        company_id: companyId,
      },
    ];
  }

  // 5. Payments (12 Verified Payment Records)
  if (!Array.isArray(db.tables.payments) || db.tables.payments.length === 0) {
    db.tables.payments = [
      {
        id: 'pay-01',
        paid_on: '2026-09-26',
        item: 'فاتورة QTS #1169 (سيرفر Dell R640 + جهازي HP Z440)',
        amount: 96295.8,
        method: 'تحويل بنكي',
        ref: 'ETA #1169',
        notes: 'توريد خادم R640 ومحطتي Z440 لغرفة الخوادم المصفحة',
        company_id: companyId,
      },
      {
        id: 'pay-02',
        paid_on: '2026-06-09',
        item: 'فاتورة تكنو ستورز الدقي (3 أجهزة Dell + 3 شاشات HP)',
        amount: 39901.14,
        method: 'تحويل بنكي',
        ref: 'ETA Techno',
        notes: 'محطات عمل الإدارة والتشغيل بالمقر',
        company_id: companyId,
      },
      {
        id: 'pay-03',
        paid_on: '2026-03-29',
        item: 'فاتورة رد لاين البستان (كابينة راك بيرلا 27U وأدوات الشبكة)',
        amount: 18550.0,
        method: 'نقدي',
        ref: 'ETA RedLine',
        notes: 'كابينة الراك وتجهيزات غرفة الخوادم',
        company_id: companyId,
      },
      {
        id: 'pay-04',
        paid_on: '2026-09-28',
        item: 'فاتورة QTS #1172 (سويتش سيسكو Catalyst 3850 48P)',
        amount: 11970.0,
        method: 'تحويل بنكي',
        ref: 'ETA #1172',
        notes: 'السويتش الرئيسي 48 منفذ جيجابت PoE+',
        company_id: companyId,
      },
      {
        id: 'pay-05',
        paid_on: '2026-09-28',
        item: 'إذن المنشاوي البستان (هاردات SAS 1.2TB و 2TB)',
        amount: 8510.0,
        method: 'نقدي',
        ref: 'إذن مؤقت #001096',
        notes: 'هاردات تخزين إضافية لسيرفر R640 ومحطة Z440',
        company_id: companyId,
      },
      {
        id: 'pay-06',
        paid_on: '2026-09-28',
        item: 'فاتورة فودافون صقر قريش (راوتر H153-381 والشريحة والباقة)',
        amount: 3326.46,
        method: 'نقدي',
        ref: '748994',
        notes: 'راوتر 5G خط الطوارئ الاحتياطي للشبكة',
        company_id: companyId,
      },
      {
        id: 'pay-07',
        paid_on: '2026-03-26',
        item: 'فاتورة طيبة رنين (سلم 6 درجات وكراسي وترابيزة)',
        amount: 2951.0,
        method: 'نقدي',
        ref: 'ETA #40-0217871',
        notes: 'أثاث وأدوات صيانة لغرفة السيرفرات والمقر',
        company_id: companyId,
      },
      {
        id: 'pay-08',
        paid_on: '2026-08-11',
        item: 'فاتورة EC (تجديد استضافة Host1 حتى أغسطس 2027)',
        amount: 2508.0,
        method: 'تحويل بنكي',
        ref: 'EC #1331',
        notes: 'استضافة موقع مشاوير الرئيسي لمدة سنة',
        company_id: companyId,
      },
      {
        id: 'pay-09',
        paid_on: '2026-08-09',
        item: 'فاتورة EC (تجديد نطاق mashawer.com.eg حتى أغسطس 2027)',
        amount: 1254.0,
        method: 'تحويل بنكي',
        ref: 'EC #1325',
        notes: 'تجديد الدومين الرسمي mashawer.com.eg',
        company_id: companyId,
      },
      {
        id: 'pay-10',
        paid_on: '2026-11-27',
        item: 'عقد دعاية وتسويق سنوي (12 شهراً) — 4 أفراد',
        amount: 45000.0,
        method: 'تحويل بنكي',
        ref: 'عقد دعاية 12 شهر',
        notes: 'فريق الدعاية المكون من 4 أفراد لنشر تطبيق 4B والحملات',
        company_id: companyId,
      },
      {
        id: 'pay-11',
        paid_on: '2026-11-12',
        item: 'فاتورة BroadNet الضريبية SA/2026/668 (20,000 SMS)',
        amount: 5399.04,
        method: 'InstaPay #901178292895',
        ref: 'ETA SA/2026/668',
        notes: 'شحن رصيد 20,000 رسالة OTP وإشعارات لـ 4B',
        company_id: companyId,
      },
      {
        id: 'pay-12',
        paid_on: '2026-11-16',
        item: 'فاتورة ديجيتال دريمز الضريبية SO-4-4310 (سنترال UCM6304A + راوتر ER8411)',
        amount: 59625.0,
        method: 'تحويل / شيك',
        ref: 'ETA SO-4-4310',
        notes: 'توريد وتركيب السنترال الذكي والراوتر الموحد',
        company_id: companyId,
      },
    ];
  }

  // 6. Deliverables Across 4B, WIKALA, DARO (using exact STAGES + unified app_id 'app-4b-unified')
  const normalizeStage = (rawStage?: string | null): string => {
    const s = String(rawStage || '').trim();
    if (s === 'التصميم والواجهات' || s.includes('تصميم') || s.includes('فيجما') || s.includes('Figma')) return 'التصميم';
    if (s === 'التطوير البرمجي' || s.includes('تطوير') || s.includes('برمج')) return 'التطوير';
    if (s === 'التكامل والاختبار' || s.includes('اختبار') || s.includes('جودة')) return 'الاختبار والجودة';
    if (s.includes('إطلاق') || s.includes('تشغيل')) return 'الإطلاق والتشغيل';
    return 'التخطيط والمتطلبات';
  };

  if (!Array.isArray(db.tables.deliverables) || db.tables.deliverables.length === 0) {
    db.tables.deliverables = [
      {
        id: 'dlv-4b-1',
        app_id: 'app-4b-unified',
        stage: 'التخطيط والمتطلبات',
        item: 'وثيقة متطلبات المنتج (PRD) واعتماد دورة الرحلة',
        owner: 'عمرو وسامح ياسين',
        status: 'تم الاستلام',
        progress_pct: 100,
        acceptance: 'اجتاز',
        end_date: '2026-12-20',
        company_id: companyId,
      },
      {
        id: 'dlv-4b-2',
        app_id: 'app-4b-unified',
        stage: 'التخطيط والمتطلبات',
        item: 'دراسة السوق المصري ومقارنة تعرفة الشركات المنافسة',
        owner: 'عمرو وسامح ياسين',
        status: 'تم الاستلام',
        progress_pct: 100,
        acceptance: 'اجتاز',
        end_date: '2026-12-20',
        company_id: companyId,
      },
      {
        id: 'dlv-4b-3',
        app_id: 'app-4b-unified',
        stage: 'التصميم',
        item: 'نظام التصميم والهوية البصرية وشاشات العميل والكابتن',
        owner: 'عمرو وسامح ياسين',
        status: 'تم الاستلام',
        progress_pct: 100,
        acceptance: 'اجتاز',
        end_date: '2026-12-20',
        company_id: companyId,
      },
      {
        id: 'dlv-4b-4',
        app_id: 'app-4b-unified',
        stage: 'التصميم',
        item: 'النموذج التفاعلي Prototype واعتماد تجربة الاستخدام',
        owner: 'عمرو وسامح ياسين',
        status: 'تم الاستلام',
        progress_pct: 100,
        acceptance: 'اجتاز',
        end_date: '2026-12-20',
        company_id: companyId,
      },
      {
        id: 'dlv-4b-5',
        app_id: 'app-4b-unified',
        stage: 'التطوير',
        item: 'قاعدة البيانات وواجهات API وخدمة تحديد المواقع GPS',
        owner: 'عمرو وسامح ياسين',
        status: 'جاري',
        progress_pct: 65,
        acceptance: 'لم يُختبر',
        end_date: '2026-12-20',
        company_id: companyId,
      },
      {
        id: 'dlv-4b-6',
        app_id: 'app-4b-unified',
        stage: 'التطوير',
        item: 'تطبيق الأندرويد للكابتن وتطبيق الركاب',
        owner: 'عمرو وسامح ياسين',
        status: 'جاري',
        progress_pct: 70,
        acceptance: 'لم يُختبر',
        end_date: '2026-12-20',
        company_id: companyId,
      },
      {
        id: 'dlv-4b-7',
        app_id: 'app-4b-unified',
        stage: 'التطوير',
        item: 'لوحة تحكم الإدارة المركزية والربط مع بوابات الدفع فوري',
        owner: 'عمرو وسامح ياسين',
        status: 'جاري',
        progress_pct: 60,
        acceptance: 'لم يُختبر',
        end_date: '2026-12-20',
        company_id: companyId,
      },
      {
        id: 'dlv-4b-8',
        app_id: 'app-4b-unified',
        stage: 'الاختبار والجودة',
        item: 'اختبارات ضغط الخوادم والربط مع بوابة الرسائل BroadNet OTP',
        owner: 'عمرو وسامح ياسين',
        status: 'جاري',
        progress_pct: 45,
        acceptance: 'لم يُختبر',
        end_date: '2026-12-20',
        company_id: companyId,
      },
    ];
  }

  // 6b. App Team Roster (4B, DARO, WIKALA — including Karim & Mohanad from CV)
  if (!Array.isArray(db.tables.team) || db.tables.team.length === 0) {
    db.tables.team = [
      {
        id: 'tm-4b-fahd',
        app_id: 'app-4b-unified',
        level: 'الإدارة العليا',
        person: 'فهد',
        party: 'شركتنا',
        title: 'الشريك المؤسس والإدارة التنفيذية والاعتمادات',
        company_id: companyId,
      },
      {
        id: 'tm-4b-sameh',
        app_id: 'app-4b-unified',
        level: 'إدارة المنتج والمشروع',
        person: 'م/ سامح ياسين',
        party: 'شركتنا',
        title: 'الاستشاري الهندسي والمشرف التقني',
        company_id: companyId,
      },
      {
        id: 'tm-4b-amr',
        app_id: 'app-4b-unified',
        level: 'إدارة المنتج والمشروع',
        person: 'عمرو',
        party: 'شركتنا',
        title: 'قائد تشغيل الأسطول وتطبيق 4B',
        company_id: companyId,
      },
      {
        id: 'tm-4b-mowaffaq',
        app_id: 'app-4b-unified',
        level: 'الأعمال والدعم',
        person: 'موفق',
        party: 'شركتنا',
        title: 'إدارة العمليات والتنفيذ الميداني واستقطاب الكباتن',
        company_id: companyId,
      },
      {
        id: 'tm-4b-emad',
        app_id: 'app-4b-unified',
        level: 'الهندسة والتطوير',
        person: 'عماد',
        party: 'شركتنا',
        title: 'مهندس النظم والبنية التحتية والشبكات والسنترال',
        company_id: companyId,
      },
      {
        id: 'tm-4b-mohanad',
        app_id: 'app-4b-unified',
        level: 'الهندسة والتطوير',
        person: 'مهند هشام رشاد',
        party: 'شركتنا',
        title: 'مهندس برمجيات React.js / Next.js وتكنولوجيا المعلومات (01141842910 · mohandhisham4@gmail.com)',
        company_id: companyId,
      },
      {
        id: 'tm-4b-obeid',
        app_id: 'app-4b-unified',
        level: 'الجودة',
        person: 'أحمد عبيد',
        party: 'شركتنا',
        title: 'الدعم التقني وفحص النسخ والتجارب الميدانية',
        company_id: companyId,
      },
      {
        id: 'tm-4b-bassam',
        app_id: 'app-4b-unified',
        level: 'الأعمال والدعم',
        person: 'بسام',
        party: 'شركتنا',
        title: 'إدارة خدمة العملاء والكول سنتر (SLA)',
        company_id: companyId,
      },
    ];
  }

  // Normalize existing deliverables (legacy app-4b -> app-4b-unified, stage names -> STAGES, ensure numeric progress_pct)
  if (Array.isArray(db.tables.deliverables)) {
    db.tables.deliverables = db.tables.deliverables.map((d: any) => {
      const nextAppId = d.app_id === 'app-4b' ? 'app-4b-unified' : d.app_id;
      const nextStage = normalizeStage(d.stage);
      let nextPct = typeof d.progress_pct === 'number' && Number.isFinite(d.progress_pct)
        ? Math.max(0, Math.min(100, Math.round(d.progress_pct)))
        : d.status === 'تم الاستلام'
          ? 100
          : d.status === 'يحتاج تعديل'
            ? 30
            : d.status === 'جاري' || d.status === 'قيد التنفيذ' || d.status === 'جاري التنفيذ'
              ? 50
              : 0;
      if (d.status === 'تم الاستلام') nextPct = 100;
      return {
        ...d,
        app_id: nextAppId,
        stage: nextStage,
        progress_pct: nextPct,
      };
    });
  }

  // 7. Documents Archive (DocumentItem schema + auto-upgrade from legacy snake_case)
  const rawDocs = Array.isArray(db.tables.documents) ? db.tables.documents : [];
  const needsDocsUpgrade =
    rawDocs.length === 0 ||
    rawDocs.some((d: any) => !d.docCode || !d.fileName || !Array.isArray(d.accessLog));

  if (needsDocsUpgrade) {
    if (rawDocs.length === 0) {
      db.tables.documents = [
        {
          id: 'doc-001',
          docCode: 'DMS-2026-001',
          title: 'عقد السحابة وخط الفايبر مع المصرية للاتصالات WE (PO 6078927 / 6078933)',
          category: 'عقد',
          department: 'إدارة التكنولوجيا',
          linkedEntityType: 'contract',
          linkedEntityRef: 'PO 6078927 / 6078933',
          confidentiality: 'سري إداري',
          version: 1,
          fileName: 'WE_Cloud_Fiber_Contract_E6248558.pdf',
          mimeType: 'application/pdf',
          fileSizeLabel: '1.8 MB',
          contentPreview: 'أوامر التوريد المعتمدة: 6078927 (الفايبر والربط) و 6078933 (الخوادم السحابية لـ 4B) + رخصة SSL VPN.',
          uploadedBy: 'عماد',
          uploadedAt: '2026-10-15T10:00:00+00:00',
          updatedAt: '2026-10-15T10:00:00+00:00',
          archived: false,
          accessLog: [
            { id: 'dlog-001', actorName: 'عماد', action: 'رفع', at: '2026-10-15T10:00:00+00:00' },
          ],
          company_id: companyId,
        },
        {
          id: 'doc-broadnet-inv-668',
          docCode: 'DMS-2026-008',
          title: 'فاتورة BroadNet الضريبية والإلكترونية ETA رقم SA/2026/668 (20,000 SMS)',
          category: 'فاتورة',
          department: 'الإدارة المالية',
          linkedEntityType: 'invoice',
          linkedEntityRef: 'SA/2026/668',
          confidentiality: 'مقيد بالقسم',
          version: 1,
          fileName: 'مشاوير للمنصات الرقميه E-Inv.2026-668.pdf',
          mimeType: 'application/pdf',
          fileSizeLabel: '640 KB',
          contentPreview: 'شركة برودنت تكنولوجيز · UUID: 15XYS9GFWGF1964VCZ4ZH77M10 · تاريخ 2026-11-12 · 20,000 Bulk SMS بقيمة 5,399.04 ج.م.',
          uploadedBy: 'سامح ياسين',
          uploadedAt: '2026-11-12T12:00:00+00:00',
          updatedAt: '2026-11-12T12:00:00+00:00',
          archived: false,
          accessLog: [
            { id: 'dlog-008', actorName: 'سامح ياسين', action: 'رفع', at: '2026-11-12T12:00:00+00:00' },
          ],
          company_id: companyId,
        },
        {
          id: 'doc-lease-maadi',
          docCode: 'DMS-2026-002',
          title: 'عقد إيجار مقر الشركة بالمعادي (2026/02 - 2026/12)',
          category: 'عقد',
          department: 'الإدارة المالية',
          linkedEntityType: 'contract',
          linkedEntityRef: 'Maadi HQ Lease',
          confidentiality: 'سري إداري',
          version: 1,
          fileName: 'Maadi_HQ_Lease_Agreement_2026.pdf',
          mimeType: 'application/pdf',
          fileSizeLabel: '2.1 MB',
          contentPreview: 'عقد إيجار مقر المعادي بقيمة 50,000 ج.م شهرياً (إجمالي المسدد 550,000 ج.م خلال 2026).',
          uploadedBy: 'هاني',
          uploadedAt: '2026-02-01T10:00:00+00:00',
          updatedAt: '2026-02-01T10:00:00+00:00',
          archived: false,
          accessLog: [
            { id: 'dlog-002', actorName: 'هاني', action: 'رفع', at: '2026-02-01T10:00:00+00:00' },
          ],
          company_id: companyId,
        },
        {
          id: 'doc-cr-tax',
          docCode: 'DMS-2026-003',
          title: 'السجل التجاري والبطاقة الضريبية الرسمية لشركة مشاوير للمنصات الرقمية',
          category: 'ترخيص',
          department: 'الشؤون القانونية',
          linkedEntityType: 'none',
          linkedEntityRef: 'CR-219197',
          confidentiality: 'عام داخلي',
          version: 1,
          fileName: 'Commercial_Register_Tax_Card_Meshawir.pdf',
          mimeType: 'application/pdf',
          fileSizeLabel: '1.1 MB',
          contentPreview: 'سجل تجاري رقم 219197 · بطاقة ضريبية معتمدة · غرض نقل الركاب والمنصات التكنولوجية.',
          uploadedBy: 'محمد مصطفى',
          uploadedAt: '2026-01-10T10:00:00+00:00',
          updatedAt: '2026-01-10T10:00:00+00:00',
          archived: false,
          accessLog: [
            { id: 'dlog-003', actorName: 'محمد مصطفى', action: 'رفع', at: '2026-01-10T10:00:00+00:00' },
          ],
          company_id: companyId,
        },
        {
          id: 'doc-ltra-1422',
          docCode: 'DMS-2026-004',
          title: 'كتاب جهاز تنظيم النقل البري LTRA رقم 1422 بخصوص تراخيص النقل الذكي',
          category: 'خطاب رسمي',
          department: 'الشؤون القانونية',
          linkedEntityType: 'contract',
          linkedEntityRef: 'LTRA #1422',
          confidentiality: 'سري إداري',
          version: 1,
          fileName: 'LTRA_Official_Letter_1422.pdf',
          mimeType: 'application/pdf',
          fileSizeLabel: '950 KB',
          contentPreview: 'اشتراطات الربط مع سيرفرات الوزارة ومنظومة الأمان الرقمي وشهادات SSL VPN وفق قانون 87 لسنة 2018.',
          uploadedBy: 'محمد مصطفى',
          uploadedAt: '2026-05-06T10:00:00+00:00',
          updatedAt: '2026-05-06T10:00:00+00:00',
          archived: false,
          accessLog: [
            { id: 'dlog-004', actorName: 'محمد مصطفى', action: 'رفع', at: '2026-05-06T10:00:00+00:00' },
          ],
          company_id: companyId,
        },
        {
          id: 'doc-marketing-45k',
          docCode: 'DMS-2026-005',
          title: 'عقد تسويق وحملات سنوي مع فريق الدعاية (4 أفراد)',
          category: 'عقد',
          department: 'التسويق والدعاية',
          linkedEntityType: 'contract',
          linkedEntityRef: 'REQ-2026-001',
          confidentiality: 'مقيد بالقسم',
          version: 1,
          fileName: 'Marketing_Agency_Contract_12Months.pdf',
          mimeType: 'application/pdf',
          fileSizeLabel: '780 KB',
          contentPreview: 'عقد خدمات تسويقية بقيمة 45,000 ج.م لإطلاق تطبيق 4B وحملات جذب الكباتن والركاب.',
          uploadedBy: 'محمد محسن',
          uploadedAt: '2026-11-27T10:00:00+00:00',
          updatedAt: '2026-11-27T10:00:00+00:00',
          archived: false,
          accessLog: [
            { id: 'dlog-005', actorName: 'محمد محسن', action: 'رفع', at: '2026-11-27T10:00:00+00:00' },
          ],
          company_id: companyId,
        },
      ];
    } else {
      const mapCategory = (raw: string): string => {
        if (!raw) return 'مذكرة داخلية';
        if (raw.includes('فاتورة')) return 'فاتورة';
        if (raw.includes('عقد')) return 'عقد';
        if (raw.includes('خطاب') || raw.includes('مراسلة')) return 'خطاب رسمي';
        if (raw.includes('ترخيص') || raw.includes('سجل')) return 'ترخيص';
        if (raw.includes('مالي')) return 'مستند مالي';
        if (raw.includes('فني')) return 'ملف فني';
        return raw;
      };
      const mapConfidentiality = (raw: string): string => {
        if (raw === 'عام للشركة' || raw === 'عام داخلي') return 'عام داخلي';
        if (raw === 'سري للغاية') return 'سري للغاية';
        if (raw === 'سري إداري') return 'سري إداري';
        return 'مقيد بالقسم';
      };
      db.tables.documents = rawDocs.map((d: any, idx: number) => {
        const uploadedAt = d.uploadedAt || d.created_at || new Date().toISOString();
        const uploadedBy = d.uploadedBy || d.uploaded_by_name || 'إدارة النظام';
        return {
          id: d.id,
          docCode: d.docCode || d.doc_code || `DMS-2026-${String(idx + 1).padStart(3, '0')}`,
          title: d.title || 'مستند مؤرشف',
          category: mapCategory(String(d.category || '')),
          department: d.department || 'الإدارة التنفيذية',
          linkedEntityType: d.linkedEntityType || 'none',
          linkedEntityRef: d.linkedEntityRef || undefined,
          confidentiality: mapConfidentiality(String(d.confidentiality || '')),
          version: Number(d.version) || 1,
          fileName: d.fileName || d.file_name || `${d.id || 'document'}.pdf`,
          mimeType: d.mimeType || 'application/pdf',
          fileSizeLabel: d.fileSizeLabel || '1.0 MB',
          contentPreview: d.contentPreview || d.content_preview || '',
          dataUrl: d.dataUrl,
          uploadedBy,
          uploadedAt,
          updatedAt: d.updatedAt || uploadedAt,
          archived: Boolean(d.archived),
          accessLog:
            Array.isArray(d.accessLog) && d.accessLog.length > 0
              ? d.accessLog
              : [{ id: `dlog-${d.id || idx}`, actorName: uploadedBy, action: 'رفع', at: uploadedAt }],
          company_id: d.company_id || companyId,
        };
      });
    }
  }

  // 8. Operations Cases (OperationsCaseItem schema + auto-upgrade)
  const rawOps = Array.isArray(db.tables.operations_cases) ? db.tables.operations_cases : [];
  const needsOpsUpgrade =
    rawOps.length === 0 ||
    rawOps.some((c: any) => !c.caseCode || !c.assigneeName || !c.reporterOrClient);

  if (needsOpsUpgrade) {
    if (rawOps.length === 0) {
      db.tables.operations_cases = [
        {
          id: 'ops-001',
          caseCode: 'OPS-4B-101',
          domain: 'operations',
          category: 'جاهزية الأسطول والكباتن',
          title: 'تشغيل مجموعة الاختبار الميداني الأولى للكباتن في المعادي والمنيل (50 كابتن)',
          description: 'التحقق من استقرار استقبال الطلبات، تتبع المسار GPS على الخوادم، وإقفال الرحلة في قاعدة البيانات.',
          priority: 'حرجة',
          status: 'قيد المتابعة',
          assigneeName: 'عمرو وموفق',
          reporterOrClient: 'تشغيل 4B الميداني',
          slaTargetHours: 24,
          createdAt: '2026-11-28T08:00:00+00:00',
          updatedAt: '2026-11-28T08:00:00+00:00',
          company_id: companyId,
        },
        {
          id: 'cs-001',
          caseCode: 'CS-4B-201',
          domain: 'customer_service',
          category: 'شكاوى وتفعيل حسابات الكباتن',
          title: 'معالجة تأخر رسائل التحقق OTP لبعض خطوط الشبكات خلال ساعات الذروة',
          description: 'مراجعة سجلات BroadNet SMS وتحويل المسار الاحتياطي ومراقبة وصول الرسائل في أقل من 10 ثوانٍ.',
          priority: 'عالية',
          status: 'مصعّد',
          assigneeName: 'بسام',
          reporterOrClient: 'كباتن الاختبار التجريبي',
          slaTargetHours: 4,
          createdAt: '2026-11-28T13:30:00+00:00',
          updatedAt: '2026-11-28T13:30:00+00:00',
          company_id: companyId,
        },
        {
          id: 'ops-002',
          caseCode: 'OPS-4B-102',
          domain: 'operations',
          category: 'تحليل بيانات الرحلات',
          title: 'مراجعة دقة احتساب المسافة والتسعير الديناميكي مقارنة بخرائط Google Routes',
          description: 'مطابقة عينات من 100 مسار تجريبي واكتشاف الفروق قبل الإطلاق التجاري لتطبيق 4B.',
          priority: 'عالية',
          status: 'جديد',
          assigneeName: 'عمر',
          reporterOrClient: 'إدارة العمليات',
          slaTargetHours: 48,
          createdAt: '2026-11-29T09:00:00+00:00',
          updatedAt: '2026-11-29T09:00:00+00:00',
          company_id: companyId,
        },
        {
          id: 'cs-002',
          caseCode: 'CS-4B-202',
          domain: 'customer_service',
          category: 'ربط السنترال وقنوات الدعم',
          title: 'إعداد نصوص الرد الصوتي IVR وتحويلات خدمة العملاء (قطاع 7xx) على سنترال 604A',
          description: 'توجيه مكالمات الركاب والكباتن الطارئة إلى خدمة العملاء ورفع تقارير وقت الاستجابة.',
          priority: 'متوسطة',
          status: 'قيد المتابعة',
          assigneeName: 'بسام',
          reporterOrClient: 'مركز خدمة العملاء بالمقر',
          slaTargetHours: 24,
          createdAt: '2026-11-27T10:00:00+00:00',
          updatedAt: '2026-11-27T10:00:00+00:00',
          company_id: companyId,
        },
      ];
    } else {
      db.tables.operations_cases = rawOps.map((oc: any, idx: number) => {
        const createdAt = oc.createdAt || oc.created_at || new Date().toISOString();
        return {
          id: oc.id,
          caseCode: oc.caseCode || oc.case_code || `OPS-${101 + idx}`,
          domain: oc.domain === 'customer_service' ? 'customer_service' : 'operations',
          category: oc.category || 'متابعة تشغيلية',
          title: oc.title || '',
          description: oc.description || '',
          priority: oc.priority || 'عالية',
          status: oc.status || 'جديد',
          assigneeName: oc.assigneeName || oc.assignee_name || 'إدارة العمليات',
          reporterOrClient: oc.reporterOrClient || oc.reporter_or_client || 'غرفة العمليات',
          slaTargetHours: Number(oc.slaTargetHours ?? oc.sla_target_hours ?? 24),
          createdAt,
          updatedAt: oc.updatedAt || createdAt,
          company_id: oc.company_id || companyId,
        };
      });
    }
  }

  // 9. Approval Requests (ApprovalRequestRecord schema + auto-upgrade)
  const rawApprovals = Array.isArray(db.tables.approval_requests) ? db.tables.approval_requests : [];
  const needsApprovalsUpgrade =
    rawApprovals.length === 0 ||
    rawApprovals.some((a: any) => !a.requestCode || !a.businessUnit || !a.requesterName);

  if (needsApprovalsUpgrade) {
    if (rawApprovals.length === 0) {
      db.tables.approval_requests = [
        {
          id: 'appr-01',
          requestCode: 'REQ-2026-001',
          businessUnit: 'التسويق والحملات',
          requestType: 'موافقة تعاقدية',
          title: 'اعتماد عقد التسويق السنوي وفريق الحملات الميدانية (45,000 ج.م)',
          description: 'تعاقد فريق الدعاية الميداني (4 أفراد لمدة 12 شهراً) لدعم إطلاق تطبيق 4B وجذب الكباتن والركاب.',
          amountEgp: 45000,
          requesterUserId: 'usr_marketing_head',
          requesterName: 'محمد محسن',
          requesterDepartment: 'التسويق والدعاية',
          targetApproverRole: 'cfo',
          status: 'معتمد نهائياً',
          decisionNote: 'معتمد من فهد وهاني لمواكبة تشغيل أسطول 4B التجريبي',
          decidedBy: 'فهد وهاني',
          decidedAt: '2026-11-27T12:00:00+00:00',
          createdAt: '2026-11-27T10:00:00+00:00',
          updatedAt: '2026-11-27T12:00:00+00:00',
          company_id: companyId,
        },
        {
          id: 'appr-02',
          requestCode: 'REQ-2026-002',
          businessUnit: 'البنية التحتية والتقنية',
          requestType: 'أمر شراء / اشتراك',
          title: 'شراء UPS 1500VA Online وتكييف إضافي لغرفة الخوادم المصفحة',
          description: 'تأمين الطاقة الكهربائية والتبريد المستمر لخوادم R640 وZ440 وسنترال UCM6304A.',
          amountEgp: 35000,
          requesterUserId: 'usr_it_infra',
          requesterName: 'عماد',
          requesterDepartment: 'إدارة التكنولوجيا',
          targetApproverRole: 'cfo',
          status: 'في انتظار الموافقة',
          decisionNote: 'مطلوب لحماية خوادم R640 و Z440 وسنترال UCM6304A',
          decidedBy: '',
          createdAt: '2026-11-29T14:00:00+00:00',
          updatedAt: '2026-11-29T14:00:00+00:00',
          company_id: companyId,
        },
        {
          id: 'appr-03',
          requestCode: 'REQ-2026-003',
          businessUnit: 'البنية التحتية والتقنية',
          requestType: 'أمر شراء / اشتراك',
          title: 'تجديد الدومين الرسمي mashawer.com.eg واستضافة Host1 لسنتين',
          description: 'فواتير المصرية EC لتجديد النطاق الرسمي واستضافة الموقع الرئيسي حتى أغسطس 2027.',
          amountEgp: 7524,
          requesterUserId: 'usr_it_head',
          requesterName: 'سامح ياسين',
          requesterDepartment: 'إدارة التكنولوجيا والأنظمة',
          targetApproverRole: 'cfo',
          status: 'معتمد نهائياً',
          decisionNote: 'معتمد ومجدد مع المصرية EC حتى أغسطس 2027',
          decidedBy: 'هاني — الإدارة المالية',
          decidedAt: '2026-08-09T12:00:00+00:00',
          createdAt: '2026-08-09T10:00:00+00:00',
          updatedAt: '2026-08-09T12:00:00+00:00',
          company_id: companyId,
        },
      ];
    } else {
      const mapUnit = (dept: string): string => {
        if (dept.includes('تسويق') || dept.includes('دعاية')) return 'التسويق والحملات';
        if (dept.includes('تكنولوجيا') || dept.includes('تقنية')) return 'البنية التحتية والتقنية';
        if (dept.includes('عمليات')) return 'إدارة العمليات';
        if (dept.includes('قانون')) return 'الشؤون القانونية';
        if (dept.includes('مبيع')) return 'إدارة المبيعات';
        return 'الإدارة العامة';
      };
      const mapType = (cat: string): string => {
        if (cat.includes('تعاقد') || cat.includes('تسويق')) return 'موافقة تعاقدية';
        if (cat.includes('اشتراكات') || cat.includes('بنية') || cat.includes('شراء')) return 'أمر شراء / اشتراك';
        return 'ميزانية / مصروف';
      };
      const mapStatus = (st: string): string => {
        if (st === 'معتمد' || st === 'معتمد نهائياً') return 'معتمد نهائياً';
        if (st === 'معتمد مالياً') return 'معتمد مالياً';
        if (st === 'مرفوض') return 'مرفوض';
        if (st === 'مُعاد للمراجعة') return 'مُعاد للمراجعة';
        return 'في انتظار الموافقة';
      };
      db.tables.approval_requests = rawApprovals.map((ap: any, idx: number) => {
        const createdAt = ap.createdAt || ap.created_at || new Date().toISOString();
        const requesterName = ap.requesterName || ap.requested_by || 'موظف بالشركة';
        const dept = ap.requesterDepartment || ap.department || 'الإدارة العامة';
        const status = mapStatus(String(ap.status || ''));
        const decidedBy =
          ap.decidedBy || (status === 'معتمد نهائياً' ? 'الإدارة التنفيذية والمالية' : '');
        return {
          id: ap.id,
          requestCode: ap.requestCode || ap.request_code || `REQ-2026-${String(idx + 1).padStart(3, '0')}`,
          businessUnit: ap.businessUnit || mapUnit(dept),
          requestType: ap.requestType || mapType(String(ap.category || '')),
          title: ap.title || '',
          description: ap.description || ap.approval_notes || '',
          amountEgp: Number(ap.amountEgp ?? ap.amount_egp ?? 0),
          requesterUserId:
            ap.requesterUserId ||
            (requesterName.includes('محسن')
              ? 'usr_marketing_head'
              : requesterName.includes('عماد')
                ? 'usr_it_infra'
                : requesterName.includes('سامح')
                  ? 'usr_it_head'
                  : 'usr_gm'),
          requesterName,
          requesterDepartment: dept,
          targetApproverRole: ap.targetApproverRole || 'cfo',
          status,
          decisionNote: ap.decisionNote ?? ap.approval_notes ?? '',
          decidedBy,
          decidedAt: ap.decidedAt || (status === 'معتمد نهائياً' ? createdAt : undefined),
          createdAt,
          updatedAt: ap.updatedAt || createdAt,
          company_id: ap.company_id || companyId,
        };
      });
    }
  }

  // 10. Legal Records (LegalRecordItem schema + auto-upgrade from legacy MESHAWIR_LEGAL_DOSSIERS)
  const rawLegals = Array.isArray(db.tables.legal_records) ? db.tables.legal_records : [];
  if (rawLegals.length > 0 && rawLegals.some((l: any) => !l.refCode || !l.counselName)) {
    const inferKind = (id: string, title: string): string => {
      if (id.includes('ltra') || title.includes('LTRA') || title.includes('ترخيص')) return 'ترخيص LTRA';
      if (id.includes('valuetech') || title.includes('إنذار') || title.includes('تسوية')) return 'قضية / استشارة';
      if (id.includes('hr') || title.includes('عقود')) return 'عقد';
      return 'مذكرة قانونية';
    };
    const inferStatus = (st: string): string => {
      if (st.includes('نشط') || st.includes('ساري')) return 'ساري';
      if (st.includes('عاجل') || st.includes('مراجعة') || st.includes('تجهيز') || st.includes('جاري')) return 'قيد المراجعة';
      if (st.includes('توقيع')) return 'بانتظار التوقيع';
      if (st.includes('مغلق')) return 'مغلق';
      return 'قيد المراجعة';
    };
    db.tables.legal_records = rawLegals.map((lg: any, idx: number) => ({
      id: lg.id,
      refCode: lg.refCode || `LGL-2026-${String(idx + 1).padStart(2, '0')}`,
      kind: lg.kind || inferKind(String(lg.id || ''), String(lg.title || '')),
      title: lg.title || '',
      counterparty: lg.counterparty || lg.authority || 'داخلي — الشركة',
      departmentScope: lg.departmentScope || 'الشؤون القانونية والعمليات',
      issueDate: lg.issueDate || '2026-05-06',
      expiryDate: lg.expiryDate || undefined,
      status: lg.status && ['ساري', 'قيد المراجعة', 'بانتظار التوقيع', 'قريب الانتهاء', 'مغلق'].includes(lg.status)
        ? lg.status
        : inferStatus(String(lg.status || '')),
      counselName: lg.counselName || lg.owner || 'محمد مصطفى — الشؤون القانونية',
      summary: lg.summary || lg.reference || lg.title || '',
      bodyText: lg.bodyText || [lg.authority, lg.reference, lg.notes].filter(Boolean).join('\n'),
      updatedAt: lg.updatedAt || '2026-11-29T10:00:00+00:00',
      company_id: lg.company_id || companyId,
    }));
  }

  // 11. Tourism Suppliers (Skipped when workspace is isolated exclusively to 4B)
  const rawTourism = Array.isArray(db.tables.tourism_suppliers) ? db.tables.tourism_suppliers : [];
  const needsTourismUpgrade =
    !db.fourBOnlyIsolationVersion &&
    (rawTourism.length === 0 ||
      rawTourism.some(
        (t: any) =>
          !t.channels ||
          !t.nameAr ||
          !t.supplierCode ||
          (Array.isArray(t.subServices) && t.subServices.some((s: any) => typeof s === 'string' && s.trim().length <= 3))
      ));

  if (needsTourismUpgrade) {
    if (rawTourism.length === 0) {
      db.tables.tourism_suppliers = [
        {
          id: 'tour-01',
          supplierCode: 'TSM-TOUR-501',
          supplierType: 'tourism_agency',
          relationshipType: 'agency_b2b',
          subServices: ['حجوزات الفنادق', 'الجولات السياحية', 'تأجير الحافلات'],
          nameAr: 'شركة نايل ترافيل للسياحة والنقل',
          nameEn: 'Nile Travel & Tourism Transport',
          managerName: 'كريم المنشاوي',
          managerTitle: 'مسؤول التعاقدات والعمليات السياحية',
          phone: '01002345678',
          email: 'bookings@niletravel.example.eg',
          governorate: 'القاهرة / الجيزة',
          address: 'القاهرة / الجيزة — تنسيق مشاوير B2B',
          licenseNumber: 'TUR-EGY-501',
          licenseExpiryDate: '2028-12-31',
          status: 'active',
          bankAccountInfo: 'قيد استكمال بيانات الحساب البنكي (مذكرة تفاهم مبدئية)',
          commissionOrTerms: 'مذكرة تفاهم مبدئية — الربط مع تطبيق DARO',
          channels: {
            bookingContactName: 'كريم المنشاوي',
            bookingPhone: '01002345678',
            bookingEmail: 'bookings@niletravel.example.eg',
            whatsappBusiness: '+201002345678',
            contractsContactName: 'كريم المنشاوي',
            contractsPhone: '01002345678',
            contractsEmail: 'contracts@niletravel.example.eg',
            financePhone: '',
            financeEmail: '',
            portalUrl: '',
            gdsOrSystemCode: 'DARO-TOUR-01',
          },
          notes: 'نشط ومؤهل للربط مع DARO — حجوزات الفنادق والجولات السياحية وتأجير الحافلات',
          createdAt: '2026-11-29',
          updatedAt: '2026-11-29',
          company_id: companyId,
        },
        {
          id: 'tour-02',
          supplierCode: 'TSM-CAR-502',
          supplierType: 'car_rental',
          relationshipType: 'car_rental_fleet',
          subServices: ['تأجير سيارات بسائق', 'تأجير بدون سائق', 'توصيل مطار القاهرة الدولي'],
          nameAr: 'مجموعة الأهرام لتأجير السيارات الفارهة',
          nameEn: 'Pyramids Luxury Car Rental Group',
          managerName: 'محمود الصاوي',
          managerTitle: 'مدير الأسطول والتعاقدات',
          phone: '01223456789',
          email: 'fleet@pyramidsrental.example.eg',
          governorate: 'القاهرة / مطار القاهرة الدولي',
          address: 'القاهرة / مطار القاهرة الدولي',
          licenseNumber: 'TUR-CAR-502',
          licenseExpiryDate: '2028-12-31',
          status: 'active',
          bankAccountInfo: 'قيد الاتفاق المالي — التوريد لحسابات DARO و 4B VIP',
          commissionOrTerms: 'قيد الاتفاق المالي — نسبة العمولة وتخصيص سيارات الزوار',
          channels: {
            bookingContactName: 'محمود الصاوي',
            bookingPhone: '01223456789',
            bookingEmail: 'fleet@pyramidsrental.example.eg',
            whatsappBusiness: '+201223456789',
            contractsContactName: 'محمود الصاوي',
            contractsPhone: '01223456789',
            contractsEmail: 'contracts@pyramidsrental.example.eg',
            financePhone: '',
            financeEmail: '',
            portalUrl: '',
            gdsOrSystemCode: 'DARO-CAR-02',
          },
          notes: 'نشط ومؤهل للربط مع DARO — تأجير سيارات بسائق وبدون سائق للزوار والسياح',
          createdAt: '2026-11-29',
          updatedAt: '2026-11-29',
          company_id: companyId,
        },
        {
          id: 'tour-03',
          supplierCode: 'TSM-HOTEL-503',
          supplierType: 'hotel',
          relationshipType: 'hotel_direct',
          subServices: ['حزم الإقامة الفندقية', 'التنقلات من المطارات'],
          nameAr: 'فنادق ومنتجعات البحر الأحمر الذهبية',
          nameEn: 'Red Sea Golden Hotels & Resorts',
          managerName: 'إبراهيم توفيق',
          managerTitle: 'مدير المبيعات الفندقية',
          phone: '01112345678',
          email: 'reservations@redseagolden.example.eg',
          governorate: 'الغردقة / شرم الشيخ',
          address: 'الغردقة / شرم الشيخ — البحر الأحمر وجنوب سيناء',
          licenseNumber: 'TUR-HTL-503',
          licenseExpiryDate: '2028-12-31',
          status: 'suspended',
          bankAccountInfo: 'مؤجل لحين إطلاق DARO وتفعيل الحسابات',
          commissionOrTerms: 'عرض أسعار مبدئي — مؤجل لحين إطلاق DARO',
          channels: {
            bookingContactName: 'إبراهيم توفيق',
            bookingPhone: '01112345678',
            bookingEmail: 'reservations@redseagolden.example.eg',
            whatsappBusiness: '+201112345678',
            contractsContactName: 'إبراهيم توفيق',
            contractsPhone: '01112345678',
            contractsEmail: 'contracts@redseagolden.example.eg',
            financePhone: '',
            financeEmail: '',
            portalUrl: '',
            gdsOrSystemCode: 'DARO-HTL-03',
          },
          notes: 'مؤجل لحين إطلاق DARO — حزم الإقامة الفندقية والتنقلات من المطارات',
          createdAt: '2026-11-29',
          updatedAt: '2026-11-29',
          company_id: companyId,
        },
      ];
    } else {
      const mapSector = (cat: string): string => {
        if (cat.includes('تأجير')) return 'car_rental';
        if (cat.includes('طيران')) return 'airline';
        if (cat.includes('فنادق') || cat.includes('فندق')) return 'hotel';
        if (cat.includes('نقل سياحي')) return 'tourist_transport';
        if (cat.includes('كونسيرج')) return 'concierge_other';
        return 'tourism_agency';
      };
      const mapRel = (sector: string): string => {
        if (sector === 'car_rental') return 'car_rental_fleet';
        if (sector === 'airline') return 'airline_iata';
        if (sector === 'hotel') return 'hotel_direct';
        return 'agency_b2b';
      };
      db.tables.tourism_suppliers = rawTourism.map((t: any, idx: number) => {
        const sector = t.supplierType || mapSector(String(t.category || ''));
        const nameAr = t.nameAr || t.name || `شريك سياحة ${idx + 1}`;
        const managerName = t.managerName || t.contact_person || 'مدير التعاقدات';
        const phone = t.phone || '';
        const email = t.email || 'partner@tourism.example';
        const rawWa = t.channels?.whatsappBusiness || (phone ? (phone.startsWith('+') ? phone : `+2${phone}`) : '');
        const hasSplitCorruption =
          Array.isArray(t.subServices) && t.subServices.some((s: any) => typeof s === 'string' && s.trim().length <= 3);
        const sourceScope = String(t.service_scope || t.notes || '');
        const subServices =
          Array.isArray(t.subServices) && !hasSplitCorruption
            ? t.subServices
            : sourceScope
                .split(/\s+و\s+|[،,·/]+/)
                .map((x) => x.trim())
                .filter(Boolean);
        return {
          id: t.id,
          supplierCode: t.supplierCode || `TSM-${sector === 'car_rental' ? 'CAR' : sector === 'hotel' ? 'HOTEL' : 'TOUR'}-${501 + idx}`,
          supplierType: sector,
          relationshipType: t.relationshipType || mapRel(sector),
          subServices,
          nameAr,
          nameEn: t.nameEn || nameAr,
          managerName,
          managerTitle: t.managerTitle || 'مسؤول التعاقدات والتشغيل',
          phone,
          email,
          governorate: t.governorate || t.city || 'القاهرة',
          address: t.address || t.city || 'القاهرة',
          licenseNumber: t.licenseNumber || `TUR-EGY-${501 + idx}`,
          licenseExpiryDate: t.licenseExpiryDate || '2028-12-31',
          status:
            t.status === 'active' || t.status === 'suspended' || t.status === 'expired_license'
              ? t.status
              : String(t.status || '').includes('مؤجل')
                ? 'suspended'
                : 'active',
          bankAccountInfo: t.bankAccountInfo || t.contract_status || 'قيد استكمال التعاقد',
          commissionOrTerms: t.commissionOrTerms || t.contract_status || '',
          channels: {
            bookingContactName: t.channels?.bookingContactName || managerName,
            bookingPhone: t.channels?.bookingPhone || phone,
            bookingEmail: t.channels?.bookingEmail || email,
            whatsappBusiness: rawWa,
            contractsContactName: t.channels?.contractsContactName || managerName,
            contractsPhone: t.channels?.contractsPhone || phone,
            contractsEmail: t.channels?.contractsEmail || email,
            financePhone: t.channels?.financePhone || '',
            financeEmail: t.channels?.financeEmail || '',
            portalUrl: t.channels?.portalUrl || '',
            gdsOrSystemCode: t.channels?.gdsOrSystemCode || `DARO-${idx + 1}`,
          },
          notes: t.notes || t.service_scope || '',
          createdAt: t.createdAt || '2026-11-29',
          updatedAt: t.updatedAt || '2026-11-29',
          company_id: t.company_id || companyId,
        };
      });
    }
  }
}

function infer4BDeliverableStage(text: string): string {
  const t = text.toLowerCase();
  if (t.includes('figma') || t.includes('فيجما') || t.includes('تصميم') || t.includes('شاش') || t.includes('ui')) {
    return 'التصميم';
  }
  if (
    t.includes('اختبار') ||
    t.includes('فحص') ||
    t.includes('التحمل') ||
    t.includes('الضغط') ||
    t.includes('load test') ||
    t.includes('mobsf') ||
    t.includes('استهلاك البطارية') ||
    t.includes('الأنفاق') ||
    t.includes('gps integrity') ||
    t.includes('qa') ||
    t.includes('apk') ||
    t.includes('ميداني')
  ) {
    return 'الاختبار والجودة';
  }
  if (
    t.includes('إطلاق') ||
    t.includes('البيتا') ||
    t.includes('كباتن') ||
    t.includes('حوافز') ||
    t.includes('شرائح') ||
    t.includes('المتاجر') ||
    t.includes('d-u-n-s') ||
    t.includes('broadnet') ||
    t.includes('noc') ||
    t.includes('غرفة العمليات') ||
    t.includes('الرادار') ||
    t.includes('كول سنتر') ||
    t.includes('المكاتب الشاغرة') ||
    t.includes('خصائص محدودة')
  ) {
    return 'الإطلاق والتشغيل';
  }
  if (
    t.includes('prd') ||
    t.includes('خطة') ||
    t.includes('أمر الشراء') ||
    t.includes('عرض خادم') ||
    t.includes('فصل قواعد البيانات') ||
    t.includes('جرد') ||
    t.includes('حسم') ||
    t.includes('اعتماد') ||
    t.includes('نموذج') ||
    t.includes('سياسة') ||
    t.includes('سقف') ||
    t.includes('هيكل التعريفة') ||
    t.includes('دورة تحصيل') ||
    t.includes('مؤشرات')
  ) {
    return 'التخطيط والمتطلبات';
  }
  return 'التطوير';
}

const STANDALONE_4B_DELIVERABLE_TASK_IDS = new Set<string>([
  'tsk-reg-051',
  'tsk-reg-094',
  'tsk-reg-373',
  'tsk-reg-399',
  'tsk-jt-052',
  'tsk-jt-104',
  'tsk-q26-009',
  'tsk-q26-024',
  'tsk-q26-034',
  'tsk-q26-062',
  'tsk-q26-074',
  'tsk-dec-dec-009',
  'tsk-dec-dec-010',
  'tsk-dec-dec-013',
  'tsk-ver-04',
  'tsk-inq-09',
]);

export function migrate4BTasksAndFactualApps(db: CrmRuntimeDatabase): boolean {
  if ((db.deliverablesMigrated4BVersion || 0) >= 1) {
    return false;
  }
  const companyId = db.companySettings?.companyId || 'default-company';
  if (!db.tables) db.tables = {} as any;
  if (!Array.isArray(db.tables.deliverables)) db.tables.deliverables = [];
  if (!Array.isArray(db.tables.apps)) db.tables.apps = [];

  // 1. Keep deliverables focused on app-4b-unified
  const existingIds = new Set(db.tables.deliverables.map((d: any) => String(d.id)));
  const migratedDeliverables: Array<Record<string, any>> = [];
  const tasksToRemove = new Set<string>();

  // 3. Extract TASK-M1 & TASK-M2 checklists into app-4b-unified deliverables
  for (const masterId of ['TASK-M1', 'TASK-M2']) {
    const task = (db.taskAssignments || []).find((t) => t.id === masterId);
    if (!task) continue;
    const ownerDefault = masterId === 'TASK-M1' ? 'عماد وم/ سامح ومهند وعمرو' : 'موفق وعمرو وم/ سامح';
    const items = Array.isArray(task.checklistItems) ? task.checklistItems : [];
    items.forEach((chk, idx) => {
      // Skip WIKALA review item inside M2
      if (chk.id === 'chk-reg-404' || chk.text.includes('تطبيق وكالة')) {
        return;
      }
      const dlvId = `dlv-4b-${masterId.toLowerCase()}-${idx + 1}`;
      if (existingIds.has(dlvId)) return;
      const stage = infer4BDeliverableStage(chk.text);
      const isFigma95 = chk.id === 'chk-reg-047' || chk.text.includes('خمسة وتسعين في المائة');
      const status = chk.done
        ? 'تم الاستلام'
        : isFigma95
          ? 'جاري'
          : stage === 'التصميم' || stage === 'التطوير'
            ? 'جاري'
            : 'لم يبدأ';
      const progress_pct = chk.done
        ? 100
        : isFigma95
          ? 95
          : stage === 'التصميم'
            ? 85
            : stage === 'التطوير'
              ? 40
              : 0;
      migratedDeliverables.push({
        id: dlvId,
        app_id: 'app-4b-unified',
        stage,
        item: chk.text,
        owner: ownerDefault,
        status,
        progress_pct,
        acceptance: chk.done ? 'اجتاز' : 'لم يُختبر',
        end_date: task.dueDate || '2026-12-20',
        notes: `مستخلص من (${task.taskTitle})`,
        company_id: companyId,
      });
      existingIds.add(dlvId);
    });
    tasksToRemove.add(masterId);
  }

  // 4. Extract standalone pure 4B technical/ops tasks into deliverables (preserving Legal/Finance/Infra/DARO/WIKALA)
  for (const t of db.taskAssignments || []) {
    if (!STANDALONE_4B_DELIVERABLE_TASK_IDS.has(t.id)) continue;
    const dlvId = `dlv-4b-${t.id}`;
    if (!existingIds.has(dlvId)) {
      const stage = infer4BDeliverableStage(t.taskTitle);
      const pct =
        t.status === 'مكتمل'
          ? 100
          : typeof t.progressPct === 'number' && t.progressPct > 0
            ? t.progressPct
            : t.status === 'جاري'
              ? 25
              : 0;
      migratedDeliverables.push({
        id: dlvId,
        app_id: 'app-4b-unified',
        stage,
        item: t.taskTitle,
        owner: t.assigneeName || 'عمرو وموفق وم/ سامح',
        status: t.status === 'مكتمل' ? 'تم الاستلام' : pct > 0 ? 'جاري' : 'لم يبدأ',
        progress_pct: pct,
        acceptance: t.status === 'مكتمل' ? 'اجتاز' : 'لم يُختبر',
        end_date: t.dueDate || '2026-12-20',
        notes: t.notificationNote ? `منبثق من مسار 4B: ${t.notificationNote}` : 'تم التحويل من مهام 4B إلى مسار الاستلام',
        company_id: companyId,
      });
      existingIds.add(dlvId);
    }
    tasksToRemove.add(t.id);
  }

  if (migratedDeliverables.length > 0) {
    db.tables.deliverables = [...db.tables.deliverables, ...migratedDeliverables];
  }
  if (tasksToRemove.size > 0) {
    db.taskAssignments = (db.taskAssignments || []).filter((t) => !tasksToRemove.has(t.id));
  }

  db.deliverablesMigrated4BVersion = 1;
  return true;
}

export function ensureInfraTimelineAndVodafoneSeeds(
  db: CrmRuntimeDatabase,
  companyId: string = 'default-company'
): boolean {
  if ((db.infraTimelineSeedVersion || 0) >= 1) {
    return false;
  }
  if (!db.tables) db.tables = {} as any;
  if (!Array.isArray(db.tables.telecom_lines)) db.tables.telecom_lines = [];
  if (!Array.isArray(db.tables.infra_handover_timeline)) db.tables.infra_handover_timeline = [];

  // 1. Add the 3 Vodafone Mobile Lines purchased in October (placeholder 01040000000)
  const existingLineIds = new Set(db.tables.telecom_lines.map((ln: any) => String(ln.id)));
  const vodafoneOctoberLines = [
    {
      id: 'line-vf-oct-1',
      name: 'خط فودافون محمول #1 (شراء أكتوبر)',
      kind: 'محمول',
      number: '01040000000',
      service: 'صوت وبيانات محمول — التشغيل',
      provider: 'فودافون مصر (Vodafone Egypt)',
      plan: 'شراء أكتوبر 2026 — بانتظار تحديث الرقم النهائي',
      cycle: 'شهري',
      amount: 0,
      status: 'active',
      notes: 'تم الشراء من فودافون في شهر أكتوبر — رقم مؤقت 01040000000 لحين تعديله من الفاتورة.',
      company_id: companyId,
    },
    {
      id: 'line-vf-oct-2',
      name: 'خط فودافون محمول #2 (شراء أكتوبر)',
      kind: 'محمول',
      number: '01040000000',
      service: 'صوت وبيانات محمول — خدمة العملاء',
      provider: 'فودافون مصر (Vodafone Egypt)',
      plan: 'شراء أكتوبر 2026 — بانتظار تحديث الرقم النهائي',
      cycle: 'شهري',
      amount: 0,
      status: 'active',
      notes: 'تم الشراء من فودافون في شهر أكتوبر — رقم مؤقت 01040000000 لحين تعديله من الفاتورة.',
      company_id: companyId,
    },
    {
      id: 'line-vf-oct-3',
      name: 'خط فودافون محمول #3 (شراء أكتوبر)',
      kind: 'محمول',
      number: '01040000000',
      service: 'صوت وبيانات محمول — الإدارة والميداني',
      provider: 'فودافون مصر (Vodafone Egypt)',
      plan: 'شراء أكتوبر 2026 — بانتظار تحديث الرقم النهائي',
      cycle: 'شهري',
      amount: 0,
      status: 'active',
      notes: 'تم الشراء من فودافون في شهر أكتوبر — رقم مؤقت 01040000000 لحين تعديله من الفاتورة.',
      company_id: companyId,
    },
  ];
  for (const vf of vodafoneOctoberLines) {
    if (!existingLineIds.has(vf.id)) {
      db.tables.telecom_lines.push(vf);
      existingLineIds.add(vf.id);
    }
  }

  // 2. Seed chronological Maadi HQ & Infrastructure Handover Timeline
  if (db.tables.infra_handover_timeline.length === 0) {
    const now = new Date().toISOString();
    db.tables.infra_handover_timeline = [
      {
        id: 'infra-step-01',
        orderNum: 1,
        phaseTag: 'مارس 2026 · تأسيس المقر',
        title: 'استلام مقر المعادي وتجهيز غرفة السيرفرات وراك Perla 27U وتمديد 48 نقطة شبكة',
        details:
          'تجهيز الغرفة المستقلة وتركيب كابينة الراك الأرضية Perla 27U (عمق 1000 مم)، وتمديد 48 مخرج شبكة Cat6 بالسقف المعلق واختبارها بجهاز I-Pook PK65H وتأمين سلم وأثاث الصيانة.',
        category: 'تأسيس_وغرفة',
        owner: 'عماد والفني حاتم',
        status: 'مكتمل',
        progressPct: 100,
        targetDate: '2026-03-29',
        completedDate: '2026-03-29',
        relatedAsset: 'كابينة Perla 27U + 48 نقطة Cat6 (فاتورة رد لاين)',
        company_id: companyId,
        updated_at: now,
      },
      {
        id: 'infra-step-02',
        orderNum: 2,
        phaseTag: 'سبتمبر 2026 · الشبكة الأساسية',
        title: 'توريد وتشغيل السويتش الرئيسي Cisco Catalyst 3850 (48P PoE+) ومزود الطاقة المزدوج',
        details:
          'تركيب سويتش سيسكو 48 بورت جيجابت PoE+ مع باور سبلاي مزدوج 715W بأعلى الراك (U26) وتقسيم الشبكة إلى 8 VLANs معزولة للأجهزة والإدارة والسنترال والكاميرات.',
        category: 'شبكات_واتصالات',
        owner: 'عماد وم/ سامح ياسين',
        status: 'مكتمل',
        progressPct: 100,
        targetDate: '2026-09-28',
        completedDate: '2026-09-28',
        relatedAsset: 'Cisco Catalyst 3850 48P (فاتورة QTS #1172)',
        company_id: companyId,
        updated_at: now,
      },
      {
        id: 'infra-step-03',
        orderNum: 3,
        phaseTag: 'سبتمبر 2026 · الخوادم والأجهزة',
        title: 'توريد وتشغيل سيرفر Dell R640 وiDRAC9 ومحطات HP Z440 وأجهزة الموظفين',
        details:
          'تركيب خادم Dell PowerEdge R640 ووحدة التحكم عن بعد iDRAC9 ومحطتي العمل HP Z440 #1 (Proxmox VE) وZ440 #2 (المراقبة بـ 3 شاشات) مع 3 أجهزة Dell + 3 شاشات HP ولابتوب ZBook للإدارة الهندسية.',
        category: 'خوادم_وأجهزة',
        owner: 'عماد وم/ سامح ياسين',
        status: 'مكتمل',
        progressPct: 100,
        targetDate: '2026-09-26',
        completedDate: '2026-09-26',
        relatedAsset: 'Dell R640 + 2x HP Z440 (فاتورة QTS #1169 + تكنو ستورز)',
        company_id: companyId,
        updated_at: now,
      },
      {
        id: 'infra-step-04',
        orderNum: 4,
        phaseTag: 'سبتمبر - أكتوبر 2026 · الإنترنت والربط',
        title: 'تشغيل راوتر TP-Link ER8411 وخطوط WE ADSL وStatic IP وخط فودافون 5G (WAN2)',
        details:
          'تفعيل خط أرضي 1 WE ADSL (0227549801) مع Static Public IP + خط طوارئ وسرعة عالية فودافون 5G (راوتر H153-381) على ER8411 مع إعداد WireGuard VPN للربط الآمن عن بُعد.',
        category: 'شبكات_واتصالات',
        owner: 'عماد',
        status: 'مكتمل',
        progressPct: 100,
        targetDate: '2026-10-05',
        completedDate: '2026-10-05',
        relatedAsset: 'TP-Link ER8411 + Static IP + Vodafone 5G WAN2',
        company_id: companyId,
        updated_at: now,
      },
      {
        id: 'infra-step-05',
        orderNum: 5,
        phaseTag: 'أكتوبر 2026 · شرائح الاتصال',
        title: 'شراء خطوط فودافون المحمولة الثلاثة (01040000000) وتجهيزها للتشغيل',
        details:
          'تم شراء 3 خطوط موبايل فودافون في شهر أكتوبر لدعم التشغيل وخدمة العملاء والإدارة الميدانية، ومُسجلة مبدئياً برقم 01040000000 لحين تحديث الأرقام الفعلية وتوزيع العهد.',
        category: 'شبكات_واتصالات',
        owner: 'عماد والإدارة المالية',
        status: 'جاري',
        progressPct: 70,
        targetDate: '2026-10-30',
        relatedAsset: '3 خطوط فودافون (01040000000) في جدول الاتصالات',
        company_id: companyId,
        updated_at: now,
      },
      {
        id: 'infra-step-06',
        orderNum: 6,
        phaseTag: 'نوفمبر 2026 · السنترال والتحويلات',
        title: 'تركيب وتشغيل سنترال Grandstream UCM6304A (604A) والخط الأرضي 0225177224 والتحويلات',
        details:
          'تشغيل السنترال على U19 وربط الخط الأرضي الثاني 0225177224 على منفذ FXO-1 وتفعيل التحويلات الـ 6 الأساسية (100 فهد، 300 قانونية، 400/401 تقنية، 700/701 عمليات) وتطبيق Grandstream Wave.',
        category: 'سنترال_وأمان',
        owner: 'عماد ومهندس علي الأصدقاء',
        status: 'مكتمل',
        progressPct: 100,
        targetDate: '2026-11-16',
        completedDate: '2026-11-16',
        relatedAsset: 'Grandstream UCM6304A (فاتورة SO-4-4310)',
        company_id: companyId,
        updated_at: now,
      },
      {
        id: 'infra-step-07',
        orderNum: 7,
        phaseTag: 'نوفمبر 2026 · المراقبة والأمان',
        title: 'تشغيل كاميرات Hikvision NVR 16ch وجهاز البصمة ZKTeco والطابعة الشبكية والواي فاي UniFi',
        details:
          'تشغيل مسجل الكاميرات 16 قناة بمساحة 4TB مع Hik-Connect، وجهاز البصمة ZKTeco بمدخل المقر، والطابعة HP LaserJet M404n بمكتب التقنية، ونقطة Wi-Fi UniFi AP بالصالة والاستقبال.',
        category: 'سنترال_وأمان',
        owner: 'عماد وأحمد عبيد',
        status: 'مكتمل',
        progressPct: 100,
        targetDate: '2026-11-22',
        completedDate: '2026-11-22',
        relatedAsset: 'Hikvision NVR + ZKTeco + HP M404n + UniFi AP',
        company_id: companyId,
        updated_at: now,
      },
      {
        id: 'infra-step-08',
        orderNum: 8,
        phaseTag: 'أكتوبر - نوفمبر 2026 · السحابة والنطاقات',
        title: 'اعتماد بوابة WE Cloud (E6248558) وF5 WAF و7 رخص SSL VPN وإيميلات Zoho والنطاق الرسمي',
        details:
          'تجهيز الخوادم السحابية الثلاثة لتطبيق 4B (App / DB PostGIS / Redis Cache) خلف F5 WAF و7 حسابات SSL VPN، وتجديد نطاق mashawer.com.eg واستضافة Host1 وإيميلات Zoho الخمسة وبوابة BroadNet SMS.',
        category: 'سحابة_ونطاقات',
        owner: 'سامح ياسين وعماد',
        status: 'مكتمل',
        progressPct: 100,
        targetDate: '2026-11-15',
        completedDate: '2026-11-15',
        relatedAsset: 'WE Cloud PO 6078933 + mashawer.com.eg + BroadNet',
        company_id: companyId,
        updated_at: now,
      },
      {
        id: 'infra-step-09',
        orderNum: 9,
        phaseTag: 'ديسمبر 2026 · الاستكمال المتبقي',
        title: 'توريد سماعات الهيدفون للموظفين وتوسعة تحويلات الكول سنتر (2xx / 702+) واستلام الفايبر وUPS',
        details:
          'البنود المتبقية قيد التنفيذ: شراء وتوزيع سماعات الهيدفون لمقاعد الموظفين والكول سنتر، تفعيل تحويلات المالية (2xx) والدعم (702+)، تركيب UPS 1500VA Online للغرفة، واستلام خط الفايبر 24Mbps (PO 6078927).',
        category: 'خوادم_وأجهزة',
        owner: 'عماد وبسام وهاني',
        status: 'جاري',
        progressPct: 45,
        targetDate: '2026-12-20',
        relatedAsset: 'سماعات الهيدفون + UPS 1500VA + خط فايبر PO 6078927',
        company_id: companyId,
        updated_at: now,
      },
      {
        id: 'infra-step-10',
        orderNum: 10,
        phaseTag: 'المرحلة الختامية · محضر التسليم',
        title: 'اختبار الاستقرار 48 ساعة وتوقيع محضر التسليم النهائي لمفاتيح الغرفة وصلاحيات الوصول',
        details:
          'تنفيذ مكالمات وربط SSL VPN التجريبي لمدة 48 ساعة متواصلة دون انقطاع، وتحديث كلمات مرور Root/2FA على الخزنة المشفرة وتوقيع محضر الاستلام النهائي مع إدارة التكنولوجيا.',
        category: 'تسليم_وتشغيل',
        owner: 'سامح ياسين وعماد وفهد',
        status: 'لم يبدأ',
        progressPct: 0,
        targetDate: '2026-12-28',
        relatedAsset: 'محضر استلام المقر والصلاحيات + جرد العهدة الكامل',
        company_id: companyId,
        updated_at: now,
      },
    ];
  }

  db.infraTimelineSeedVersion = 1;
  return true;
}
