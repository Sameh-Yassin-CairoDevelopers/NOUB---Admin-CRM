import type {
  DocumentItem,
  InvoiceRecord,
  LedgerEntryItem,
  LegalRecordItem,
  PaymentScheduleRecord,
  SlaAgreementRecord,
  SupplierRecord,
} from '../types/crm';

export interface DocumentMigrationSummary {
  batchId: string;
  sourceFiles: Array<{
    fileName: string;
    label: string;
    extractedSummary: string;
  }>;
  suppliers: SupplierRecord[];
  invoices: InvoiceRecord[];
  paymentSchedules: PaymentScheduleRecord[];
  slaAgreements: SlaAgreementRecord[];
  documents: DocumentItem[];
  legalRecords: LegalRecordItem[];
  ledgerEntries: LedgerEntryItem[];
  teamUpdates: Array<{
    id: string;
    person: string;
    contact: string;
    duties: string;
  }>;
}

const NOW_ISO = '2026-12-02T12:00:00.000Z';

export const EXTRACTED_DOCUMENT_BATCH: DocumentMigrationSummary = {
  batchId: '2026-12-02-docs-v1',
  sourceFiles: [
    {
      fileName: 'E6248558 - Mashawer (1).pdf',
      label: 'فاتورة WE Data الضريبية E-2359364',
      extractedSummary:
        'حساب E6248558 · فاتورة BA6020802 بتاريخ 2026-12-01 · إجمالي 151,004.974 ج.م (نوفمبر + ديسمبر 2026) · 4 أوامر خدمة + مدير الائتمان Abdelrahman Mahmoud',
    },
    {
      fileName: 'Contract - Mashawer - Acc . # E6248558.pdf',
      label: 'اتفاقية الحوسبة السحابية والبنية التحتية WE Data',
      extractedSummary:
        'تاريخ 2026-11-26 · إجمالي سنوي 924,421.44 ج.م (231,105.36 ج.م/ربع سنوي) · توافر SLA 99.8% · توكيل 2891ب/2026 الجيزة (محمد مصطفى)',
    },
    {
      fileName: 'WhatsApp Image 2026-11-29 at 00.40.37.jpeg',
      label: 'أمر شراء WE Data — رخصة SSL VPN إضافية',
      extractedSummary:
        'تاريخ 2026-11-29 · حساب E6248558 · رخصة SSL VPN (1 Account) بقيمة 8,958 ج.م/سنة غير شامل الضرائب · مدير الحساب Ahmed Gharib',
    },
    {
      fileName: 'مشاوير للمنصات الرقميه Inv.2026-668.pdf + E-Inv.2026-668.pdf',
      label: 'فاتورة BroadNet الضريبية والإلكترونية SA/2026/668',
      extractedSummary:
        'تاريخ 2026-11-12 · ETA UUID: 15XYS9GFWGF1964VCZ4ZH77M10 · 20,000 رسالة (4,736 + ض.ق.م 663.04 = 5,399.04 ج.م) · س.ت 152193 · ب.ض 557-967-759',
    },
    {
      fileName: 'Mohanad Hisham.pdf',
      label: 'ملف السيرة الذاتية — مهند هشام رشاد',
      extractedSummary:
        'React / Next.js · بكالوريوس حاسبات ومعلومات عين شمس 2025 · هاتف 01141842910 · البريد mohandhisham4@gmail.com',
    },
  ],
  suppliers: [
    {
      id: 'sup-we',
      name: 'المصرية للاتصالات WE (WE Data)',
      tax_id: '205-127-088',
      category: 'اتصالات وسحابة',
      contact_name:
        'Abdelrahman Mahmoud (الائتمان) · Ahmed Gharib (الحساب) · محمد أبو لبن وشريف سيد العربي (التعاقد)',
      phone: '19776 / +20 2 333 20 846',
      email: 'B.S@te.eg',
      notes:
        'س.ت 4087 · ب.ض 205-127-088 · 94 ش التحرير الدقي / A11-B90 القرية الذكية · حساب عميل E6248558 · حساب فوترة BA6020802 · عقد سحابة سنوي 924,421.44 ج.م + PO SSL VPN 8,958 ج.م',
    },
    {
      id: 'sup-broadnet',
      name: 'شركة برودنت تكنولوجيز ذ.م.م (BroadNet Technologies)',
      tax_id: '557-967-759',
      category: 'SMS/OTP',
      contact_name: 'BroadNet Support / Billing',
      phone: '+20 2 23067421',
      email: 'info@broadnetme.com',
      notes:
        'س.ت 152193 · نشاط 4791 · ب.ض 557-967-759 · Trivium Business Complex, North 90 St, New Cairo · عميل #219197 · فاتورة SA/2026/668',
    },
  ],
  invoices: [
    {
      id: 'inv-we-e2359364',
      supplier_id: 'sup-we',
      invoice_no: 'E-2359364',
      eta_uuid: null,
      issue_date: '2026-12-01',
      subtotal: 132460.5,
      vat: 18544.47,
      total: 151004.97,
      is_tax_invoice: true,
      delivery_status: 'قيد التسليم',
      title: 'فاتورة WE Data الضريبية #E-2359364 (السحابة + WAF + IP Transit · نوفمبر/ديسمبر 2026)',
      notes:
        'حساب العميل E6248558 · حساب الفوترة BA6020802 · مستحق السداد خلال 15 يوماً (2026-12-16) · الإجمالي الدقيق 151,004.974 ج.م (رصيد سابق 0.0064) · الأوامر: 6835363 (Backup 4,851.93 + Hosting 8,854.23)، 6835362 (Backup 24,742.61 + Hosting 17,708.47)، 6835316 (WAF 41,797.51 + SSL VPN x7 11,913.43 + Hosting 17,708.47)، 6835361 (IP Transit 20Mbps 23,428.33) · مدير الائتمان: Abdelrahman Mahmoud',
      last_verified_at: '2026-12-02',
    },
    {
      id: 'inv-broadnet-2026-668',
      supplier_id: 'sup-broadnet',
      invoice_no: 'SA/2026/668',
      eta_uuid: '15XYS9GFWGF1964VCZ4ZH77M10',
      issue_date: '2026-11-12',
      subtotal: 4736.0,
      vat: 663.04,
      total: 5399.04,
      is_tax_invoice: true,
      delivery_status: 'قيد التسليم',
      title: 'فاتورة BroadNet الضريبية الإلكترونية #SA/2026/668 (20,000 Bulk SMS)',
      notes:
        'فاتورة ضريبة إلكترونية معتمدة ETA (UUID: 15XYS9GFWGF1964VCZ4ZH77M10) بتاريخ 2026-11-12 · البند EG-557967759-1000: 20,000 رسالة × 0.2368 ج.م = 4,736.00 ج.م + ض.ق.م 14% (663.04 ج.م) = 5,399.04 ج.م · س.ت 152193 · ب.ض 557-967-759',
      last_verified_at: '2026-12-02',
    },
  ],
  paymentSchedules: [
    {
      id: 'ps-we-cloud',
      vendor: 'المصرية للاتصالات WE (WE Data)',
      reference: 'Contract E6248558 (Annex 2)',
      title: 'اتفاقية الحوسبة السحابية WE IaaS — قسط ربع سنوي مقدماً (إجمالي سنوي 924,421.44 ج.م)',
      installment_amount: 231105.36,
      cycle: 'ربع سنوي',
      due_date: '2026-12-16',
      status: 'مستحق',
      notes:
        'الملحق المالي 2 لاتفاقية 2026-11-26 (بديل تقدير 807,496 ج.م السابق): 6835316 (WAF 250,800 + SSL VPN 71,484.84 + Hosting 106,257.12) + 6835361 (IP Transit 158,916) + 6835362 (Backup 148,464.48 + Hosting 106,257.12) + 6835363 (Backup 29,113.32 + Hosting 53,128.56) · السداد خلال 15 يوماً من الفاتورة',
    },
    {
      id: 'ps-we-inv-e2359364',
      vendor: 'المصرية للاتصالات WE (WE Data)',
      reference: 'INV #E-2359364 · BA6020802',
      title: 'سداد فاتورة WE Data الضريبية #E-2359364 (شهري نوفمبر وديسمبر 2026)',
      installment_amount: 151004.97,
      cycle: 'دفعة فاتورة',
      due_date: '2026-12-16',
      status: 'مستحق',
      notes:
        'تاريخ الإصدار 2026-12-01 · استحقاق 15 يوماً (2026-12-16) · رصيد سابق 0.0064 ج.م · مدير الائتمان: Abdelrahman Mahmoud',
    },
    {
      id: 'ps-we-sslvpn-po',
      vendor: 'المصرية للاتصالات WE (WE Data)',
      reference: 'PO SSL VPN (2026-11-29)',
      title: 'أمر شراء رخصة SSL VPN إضافية (1 Account — 8,958 ج.م/سنة غير شامل الضرائب)',
      installment_amount: 2239.5,
      cycle: 'ربع سنوي',
      due_date: null,
      status: 'مجدول',
      notes:
        'موقّع من فهد برغش ومختوم بختم مشاوير س.ت 219197 بتاريخ 2026-11-29 · مدير الحساب Ahmed Gharib · السداد ربع سنوي مقدماً بعد التفعيل (4–6 أسابيع)',
    },
  ],
  slaAgreements: [
    {
      id: 'sla-we-cloud',
      provider_name: 'المصرية للاتصالات WE (WE Data)',
      service_name: 'الحوسبة السحابية والبنية التحتية كخدمة (IaaS + WAF + IP Transit + SSL VPN)',
      uptime_target_pct: 99.8,
      response_target_minutes: 15,
      penalty_clause:
        'توافر 99.8% كل 6 أشهر · استجابة P1 خلال 15 د (حل 4 س)، P2 30 د (8 س)، P3 45 د (12 س)، P4 ساعتان · خصومات تعثر: 2% / 3% / 5% / 10% / 20% · غرامة تأخير سداد 1.5% + سعر المركزي',
      contract_ref: 'اتفاقية 2026-11-26 · حساب E6248558',
      notes:
        'بوابة الدعم: https://servicedesk.te.eg · طوارئ: +20233320846 ex 1503 · البريد: B.S@te.eg · فاكس: +20233320852',
    },
  ],
  documents: [
    {
      id: 'doc-we-contract-2026',
      docCode: 'DMS-2026-005',
      title: 'اتفاقية الحوسبة السحابية والبنية التحتية كخدمة — WE Data (حساب E6248558)',
      category: 'عقد',
      department: 'الشؤون القانونية وإدارة التكنولوجيا',
      linkedEntityType: 'contract',
      linkedEntityRef: 'E6248558',
      confidentiality: 'سري للغاية',
      version: 1,
      fileName: 'Contract - Mashawer - Acc . # E6248558.pdf',
      mimeType: 'application/pdf',
      fileSizeLabel: 'PDF موثق',
      contentPreview:
        'اتفاقية بتاريخ 2026-11-26 لمدة سنة تتجدد تلقائياً (إخطار 3 أشهر) بإجمالي سنوي 924,421.44 ج.م ربع سنوياً مقدماً · الموكل: محمد مصطفى (توكيل 2891ب/2026 الجيزة) · نسبة التوافر SLA 99.8% · الممثلون عن WE: محمد أبو لبن وشريف سيد العربي.',
      uploadedBy: 'سامح ياسين',
      uploadedAt: NOW_ISO,
      updatedAt: NOW_ISO,
      archived: false,
      accessLog: [{ id: 'log-wec-1', actorName: 'سامح ياسين', action: 'رفع', at: NOW_ISO }],
    },
    {
      id: 'doc-we-inv-e2359364',
      docCode: 'DMS-2026-006',
      title: 'فاتورة WE Data الضريبية رقم E-2359364 (نوفمبر + ديسمبر 2026)',
      category: 'فاتورة',
      department: 'الإدارة المالية',
      linkedEntityType: 'invoice',
      linkedEntityRef: 'E-2359364',
      confidentiality: 'مقيد بالقسم',
      version: 1,
      fileName: 'E6248558 - Mashawer (1).pdf',
      mimeType: 'application/pdf',
      fileSizeLabel: 'PDF ضريبي',
      contentPreview:
        'حساب العميل E6248558 · حساب الفوترة BA6020802 · تاريخ 2026-12-01 · الإجمالي 151,004.974 ج.م (أوامر 6835316 و6835361 و6835362 و6835363) · مستحق خلال 15 يوماً · مدير الائتمان Abdelrahman Mahmoud.',
      uploadedBy: 'سامح ياسين',
      uploadedAt: NOW_ISO,
      updatedAt: NOW_ISO,
      archived: false,
      accessLog: [{ id: 'log-wei-1', actorName: 'سامح ياسين', action: 'رفع', at: NOW_ISO }],
    },
    {
      id: 'doc-we-po-sslvpn',
      docCode: 'DMS-2026-007',
      title: 'أمر شراء WE Data الموقّع والمختوم — رخصة SSL VPN إضافية (8,958 ج.م/سنة)',
      category: 'عقد',
      department: 'إدارة التكنولوجيا والإدارة المالية',
      linkedEntityType: 'contract',
      linkedEntityRef: 'E6248558-SSLVPN-PO',
      confidentiality: 'مقيد بالقسم',
      version: 1,
      fileName: 'WE_PO_SSLVPN_2026-11-29.jpg',
      mimeType: 'image/jpeg',
      fileSizeLabel: 'صورة موقعة ومختومة',
      contentPreview:
        'أمر شراء بتاريخ 2026-11-29 لحساب E6248558 (مدير الحساب Ahmed Gharib) لخدمة SSL VPN - 1 Account بقيمة 8,958 ج.م/سنة غير شامل الضرائب (ربع سنوي مقدماً، توريد 4–6 أسابيع) بتوقيع فهد برغش وختم مشاوير س.ت 219197.',
      dataUrl: '/assets/aistudio/WhatsApp_Image_2026-11-29_at_00.40.37_eb6a39be.jpeg',
      uploadedBy: 'سامح ياسين',
      uploadedAt: NOW_ISO,
      updatedAt: NOW_ISO,
      archived: false,
      accessLog: [{ id: 'log-wepo-1', actorName: 'سامح ياسين', action: 'رفع', at: NOW_ISO }],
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
      fileSizeLabel: 'PDF + ETA UUID',
      contentPreview:
        'شركة برودنت تكنولوجيز (س.ت 152193 · ب.ض 557-967-759) · UUID: 15XYS9GFWGF1964VCZ4ZH77M10 · تاريخ 2026-11-12 · 20,000 Bulk SMS × 0.2368 ج.م + ض.ق.م 14% (663.04 ج.م) = 5,399.04 ج.م.',
      uploadedBy: 'سامح ياسين',
      uploadedAt: NOW_ISO,
      updatedAt: NOW_ISO,
      archived: false,
      accessLog: [{ id: 'log-bn-1', actorName: 'سامح ياسين', action: 'رفع', at: NOW_ISO }],
    },
    {
      id: 'doc-hr-mohanad-cv',
      docCode: 'DMS-2026-009',
      title: 'السيرة الذاتية والبيانات الرسمية — مهند هشام رشاد (React / Next.js)',
      category: 'ملف فني',
      department: 'إدارة التكنولوجيا',
      linkedEntityType: 'user',
      linkedEntityRef: 'acc-user20',
      confidentiality: 'مقيد بالقسم',
      version: 1,
      fileName: 'Mohanad Hisham.pdf',
      mimeType: 'application/pdf',
      fileSizeLabel: 'CV PDF',
      contentPreview:
        'مهند هشام رشاد · القاهرة · الهاتف: 01141842910 · البريد: mohandhisham4@gmail.com · بكالوريوس علوم الحاسب جامعة عين شمس 2025 · مواليد 2002-06-29 · المهارات: React.js, Next.js, JavaScript ES6+, Tailwind CSS, Redux, Context API, REST APIs, Git/GitHub.',
      uploadedBy: 'سامح ياسين',
      uploadedAt: NOW_ISO,
      updatedAt: NOW_ISO,
      archived: false,
      accessLog: [{ id: 'log-cv-1', actorName: 'سامح ياسين', action: 'رفع', at: NOW_ISO }],
    },
  ],
  legalRecords: [
    {
      id: 'leg-we-iaas-2026',
      refCode: 'LGL-WE-IAAS-2026',
      kind: 'عقد',
      title: 'اتفاقية الحوسبة السحابية والبنية التحتية كخدمة — WE Data (E6248558)',
      counterparty: 'الشركة المصرية لنقل البيانات (WE Data) — س.ت 4087 · ب.ض 205-127-088',
      departmentScope: 'إدارة التكنولوجيا والشؤون القانونية والمالية',
      issueDate: '2026-11-26',
      expiryDate: '2027-11-25',
      status: 'ساري',
      counselName: 'محمد مصطفى',
      summary:
        'اتفاقية سحابية لمدة سنة تتجدد تلقائياً (إخطار 3 أشهر) بإجمالي سنوي 924,421.44 ج.م ربع سنوياً مقدماً + SLA 99.8%.',
      bodyText:
        'تم توقيع الاتفاقية بتاريخ 2026-11-26 بين شركة مشاوير للمنصات الرقمية (س.ت 219197 استثمار القاهرة · ب.ض 757-315-518 · الممثل القانوني فهد برغش خالد نايف برغش الجنفاوي · الموكل بالتوقيع محمد مصطفى محمد أحمد بتوكيل 2891 حرف ب لسنة 2026 توثيق الجيزة) وبين WE Data (يمثلها محمد أبو لبن وشريف سيد العربي). مدة السداد 15 يوماً من الفاتورة الإلكترونية (3 أيام مراجعة، غرامة تأخير 1.5% + سعر المركزي).',
      updatedAt: NOW_ISO,
    },
    {
      id: 'leg-we-sslvpn-po-2026',
      refCode: 'LGL-WE-PO-SSLVPN',
      kind: 'عقد',
      title: 'أمر شراء موقّع ومختوم — رخصة SSL VPN (1 Account) مع WE Data',
      counterparty: 'الشركة المصرية للاتصالات / WE Data (مدير الحساب Ahmed Gharib)',
      departmentScope: 'إدارة التكنولوجيا والشؤون القانونية',
      issueDate: '2026-11-29',
      expiryDate: '2027-11-28',
      status: 'ساري',
      counselName: 'محمد مصطفى',
      summary:
        'أمر شراء بقيمة 8,958 ج.م/سنة غير شامل الضرائب (دفع ربع سنوي مقدماً بعد التركيب خلال 4–6 أسابيع).',
      bodyText:
        'أمر شراء صادر ومختوم بختم مشاوير للمنصات الرقمية (س.ت 219197) وتوقيع فهد برغش بتاريخ 2026-11-29 لحساب E6248558 للاشتراك السنوي في حساب SSL VPN إضافي بتكلفة 8,958 ج.م سنوياً بدون الضرائب.',
      updatedAt: NOW_ISO,
    },
  ],
  ledgerEntries: [
    {
      id: 'gl-we-e2359364',
      entryNo: 'JV-2026-005',
      entryDate: '2026-12-01',
      entryType: 'مصروف',
      accountName: 'مصروفات الاستضافة السحابية والأمن السيبراني WE Data',
      appScope: '4B',
      description:
        'فاتورة WE Data #E-2359364 (حساب BA6020802) عن شهري نوفمبر وديسمبر 2026 (WAF + Backup + Hosting + SSL VPN + IP Transit)',
      debitEgp: 151004.97,
      creditEgp: 0,
      invoiceRef: 'WE E-2359364',
      status: 'مراجعة',
      recordedBy: 'هاني',
    },
  ],
  teamUpdates: [
    {
      id: 'tm-5',
      person: 'مهند هشام رشاد',
      contact: '01141842910 · mohandhisham4@gmail.com',
      duties: 'React.js / Next.js / Tailwind CSS (بكالوريوس حاسبات عين شمس 2025 · مواليد 2002-06-29)',
    },
  ],
};
