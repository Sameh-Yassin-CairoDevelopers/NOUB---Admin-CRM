export interface RackDriveBaySpec {
  bay: string;
  slotIndex: number;
  label: string;
  capacity: string;
  raidRole: string;
  interfaceType: string;
  tempC: number;
  status: 'online' | 'hot_spare' | 'standby';
  notes: string;
}

export interface RackSfpUplinkSpec {
  id: string;
  portLabel: string;
  transceiver: string;
  speed: string;
  destination: string;
  status: 'active' | 'standby';
  notes: string;
}

export interface RackFanSpec {
  id: string;
  label: string;
  rpm: number;
  airflowCfm: number;
  status: 'online';
  notes: string;
}

export interface DirectAdminLinkSpec {
  deviceId: string;
  label: string;
  url: string;
  username: string;
  protocolNote: string;
}

export const RACK_EXTRA_SPECS = {
  roofFans: [
    { id: 'fan-1', label: 'FAN-1 (سقف أمامي يمين)', rpm: 2850, airflowCfm: 95, status: 'online', notes: 'مروحة سقفية 120mm طرد هواء ساخن من أعلى كابينة Perla 27U' },
    { id: 'fan-2', label: 'FAN-2 (سقف أمامي يسار)', rpm: 2820, airflowCfm: 95, status: 'online', notes: 'مروحة سقفية 120mm متصلة بوحدة التوزيع PDU' },
    { id: 'fan-3', label: 'FAN-3 (سقف خلفي يمين)', rpm: 2910, airflowCfm: 95, status: 'online', notes: 'تسحب الحرارة الصاعدة من Dell R640 وCisco 3850' },
    { id: 'fan-4', label: 'FAN-4 (سقف خلفي يسار)', rpm: 2870, airflowCfm: 95, status: 'online', notes: 'مراقبة حرارية مستمرة داخل غرفة السيرفرات المصفحة' },
  ] as RackFanSpec[],
  sfpUplinks: [
    { id: 'sfp-1', portLabel: 'Te1/1/1 (S1)', transceiver: '10GBASE-SR / DAC Twinax', speed: '10 Gbps Full', destination: 'TP-Link ER8411 LAN SFP+ Trunk', status: 'active', notes: 'الوصلة المركزية بين الجدار الناري ER8411 وسويتش سيسكو 3850' },
    { id: 'sfp-2', portLabel: 'Te1/1/2 (S2)', transceiver: '10GBASE-LX Ready', speed: '10 Gbps Ready', destination: 'WE Fiber L3VPN 24Mbps Uplink', status: 'standby', notes: 'مجهز لربط خط الفايبر المركزي PO #6078927' },
    { id: 'sfp-3', portLabel: 'Te1/1/3 (S3)', transceiver: 'Empty SFP+ Cage', speed: '10G Slot', destination: 'توسعة ربط R640 10GbE', status: 'standby', notes: 'متاح لترقية ربط السيرفر بسرعة 10 جيجابت' },
    { id: 'sfp-4', portLabel: 'Te1/1/4 (S4)', transceiver: 'Empty SFP+ Cage', speed: '10G Slot', destination: 'توسعة Stack / DR', status: 'standby', notes: 'متاح للربط الاحتياطي أو سويتش إضافي' },
  ] as RackSfpUplinkSpec[],
  ciscoPsus: [
    {
      id: 'psu-1',
      label: 'PSU-A (PWR-C1-715WAC)',
      watts: 715,
      status: 'active',
      conflictNote: 'غير مؤكد — برجاء العودة لـ م/ سامح: فاتورة QTS #1172 تثبت Dual 715W (-48P-S) مقابل جدول أقدم ذكر 435W (-48P-L).',
    },
    {
      id: 'psu-2',
      label: 'PSU-B (Redundant 715W)',
      watts: 715,
      status: 'active',
      conflictNote: 'مصدر تغذية مزدوج احتياطي على وحدة PDU لضمان عدم انقطاع الـ PoE+ عن الكاميرات والهواتف.',
    },
  ],
  r640DriveBays: [
    { bay: 'D0', slotIndex: 0, label: 'Bay D0 · OS SSD 1', capacity: '256 GB Enterprise SSD', raidRole: 'RAID 1 (Mirror OS)', interfaceType: 'SATA/SAS 6Gbps', tempC: 31, status: 'online', notes: 'نظام التشغيل الأساسي والـ Hypervisor' },
    { bay: 'D1', slotIndex: 1, label: 'Bay D1 · OS SSD 2', capacity: '256 GB Enterprise SSD', raidRole: 'RAID 1 (Mirror OS)', interfaceType: 'SATA/SAS 6Gbps', tempC: 32, status: 'online', notes: 'نسخة مرآة تلقائية عبر PERC H730P' },
    { bay: 'D2', slotIndex: 2, label: 'Bay D2 · Data SAS 1', capacity: '1.2 TB 10K SAS', raidRole: 'RAID 5 (Storage Pool)', interfaceType: 'SAS 12Gbps', tempC: 34, status: 'online', notes: 'حاويات الإنتاج والنسخ الاحتياطي' },
    { bay: 'D3', slotIndex: 3, label: 'Bay D3 · Data SAS 2', capacity: '1.2 TB 10K SAS', raidRole: 'RAID 5 (Storage Pool)', interfaceType: 'SAS 12Gbps', tempC: 34, status: 'online', notes: 'بيانات النسخ الليلي 3:00 ص' },
    { bay: 'D4', slotIndex: 4, label: 'Bay D4 · Data SAS 3', capacity: '1.2 TB 10K SAS', raidRole: 'RAID 5 (Storage Pool)', interfaceType: 'SAS 12Gbps', tempC: 35, status: 'online', notes: 'تخزين السجلات وقواعد البيانات المحلية' },
    { bay: 'D5', slotIndex: 5, label: 'Bay D5 · المنشاوي SAS', capacity: '2.0 TB HP SAS', raidRole: 'Backup Volume (إذن #001096)', interfaceType: 'SAS 12Gbps', tempC: 33, status: 'online', notes: 'مورد بإذن المنشاوي المؤقت (8,510 ج.م — بانتظار الضريبية)' },
    { bay: 'D6', slotIndex: 6, label: 'Bay D6 · المنشاوي SAS', capacity: '1.2 TB HP SAS', raidRole: 'Archive / Staging', interfaceType: 'SAS 12Gbps', tempC: 33, status: 'online', notes: 'مورد بإذن المنشاوي البستان' },
    { bay: 'D7', slotIndex: 7, label: 'Bay D7 · Hot Spare', capacity: '1.2 TB SAS Spare', raidRole: 'Global Hot Spare', interfaceType: 'SAS 12Gbps', tempC: 29, status: 'hot_spare', notes: 'يعوض تلقائياً أي قرص يتعطل في مصفوفة RAID 5' },
  ] as RackDriveBaySpec[],
  grandstreamLcd: {
    resolution: '128×32 Monochrome Backlit LCD',
    displayLine1: 'UCM6304A · IP: 192.168.30.1',
    displayLine2: 'EXT: 100 | 300 | 400-401 | 700-701 | FXO-1: 0225177224',
    conflictNote: 'غير مؤكد — برجاء العودة لـ م/ سامح: تأكيد عنوان الإدارة النهائي (192.168.30.1 أم 192.168.10.50).',
  },
  directAdminLinks: [
    { deviceId: 'tplink-er8411-fw', label: 'دخول مباشر ER8411', url: 'https://192.168.10.1', username: 'admin', protocolNote: 'Omada / Standalone HTTPS' },
    { deviceId: 'cisco-switch-48', label: 'دخول مباشر Cisco 3850', url: 'https://192.168.10.2', username: 'admin', protocolNote: 'Web UI + SSH (Port 22)' },
    { deviceId: 'dell-r640', label: 'دخول مباشر iDRAC9', url: 'https://192.168.10.9', username: 'root', protocolNote: 'Dell iDRAC9 Enterprise + Proxmox (.20:8006)' },
    { deviceId: 'nvr-16-ch', label: 'دخول مباشر Hikvision NVR', url: 'http://192.168.20.100:8000', username: 'admin', protocolNote: 'Web / iVMS-4200 (16ch 4K)' },
    { deviceId: 'grandstream-pbx-604a', label: 'دخول مباشر Grandstream 604A', url: 'https://192.168.30.1:8089', username: 'admin', protocolNote: 'UCM6304A HTTPS :8089' },
  ] as DirectAdminLinkSpec[],
};

export interface FourBTechnicalBug {
  id: string;
  severity: 'حرجة' | 'عالية';
  title: string;
  detail: string;
  remediation: string;
}

export const FOURB_GORIDE_TECHNICAL_HANDOVER = {
  codename: 'GoRide (4B Passenger & Captain Ecosystem)',
  packageIds: ['com.qeema.go_ride_user', 'com.qeema.go_ride_captain'],
  brandHex: '#32639e',
  apkRelease: '4B_Passenger_App_v1.4.2_release.apk (34.8 MB) + Mashweer_Driver_4B.apk (42.5 MB)',
  stack: 'Node.js 22 LTS + NestJS 10→11 + Prisma ORM (22 Migrations) + PostgreSQL 16 + PostGIS 3.4 + Redis 7 (noeviction) + Socket.IO + BullMQ (21 Queues) + Next.js 14+ Admin (:3001)',
  processCommands: [
    'PROCESS_ROLE=api node dist/src/main  (منفذ 3000 — API & WebSockets)',
    'PROCESS_ROLE=worker node dist/src/worker  (معالجة طوابير BullMQ الـ 21)',
    'next start -p 3001  (لوحة التحكم الإدارية admin.4b.com.eg)',
  ],
  strictIsolationRule:
    'يعتمد 4B حصراً على PostgreSQL 16 + PostGIS + Redis + RS256 JWT + argon2id + Cloudinary + Fawry + BroadNet/Twilio + CompreFace، ولا يستخدم MongoDB ولا Paymob (تلك تخص WIKALA).',
  officialEmails: [
    'admin@4b-app.com',
    'support@4b-app.com',
    'team@4b-app.com',
    'operations@4b-app.com',
    'ceo@4b-app.com',
  ],
  criticalBugs5: [
    {
      id: 'bug-1',
      severity: 'حرجة',
      title: '1. عطل مصادقة FCM Push Adapter (OAuth2 + خطأ fawry.json)',
      detail: 'يرسل إلى FCM v1 دون توليد OAuth2 Bearer من Service Account JSON، كما أُرسل ملف اعتماد Firebase خطأً باسم fawry.json ومشروع 4B-App يظهر بـ 0 تطبيقات مسجلة.',
      remediation: 'إصلاح مولد OAuth2 Bearer وتصحيح google-services.json ورفع مفتاح APNs (.p8) لـ iOS.',
    },
    {
      id: 'bug-2',
      severity: 'حرجة',
      title: '2. خرائط لوحة الإدارة ما زالت Leaflet / OSM (~815 سطراً)',
      detail: 'لوحة تحكم الأدمن تعتمد على Leaflet وNominatim مع حجب CSP لبحث المدن في الإنتاج بدلاً من خرائط جوجل المعتمدة.',
      remediation: 'ترحيل ~815 سطر خرائط بالكامل إلى Google Maps JS API وتعديل سياسة CSP.',
    },
    {
      id: 'bug-3',
      severity: 'حرجة',
      title: '3. 20 طابور BullMQ من أصل 21 بدون Processors',
      detail: 'طابور واحد فقط (otp-send) يمتلك معالجاً نشطاً بينما الـ 20 طابوراً المتبقية للتسويات والإشعارات والرحلات معطلة.',
      remediation: 'تفعيل كافة المعالجات على PROCESS_ROLE=worker قبل الاختبار الميداني.',
    },
    {
      id: 'bug-4',
      severity: 'عالية',
      title: '4. ترقية NestJS 10 → 11 وثغرات npm audit (multer / exceljs)',
      detail: 'وجود ثغرات أمنية معروفة في حزم الرفع والتصدير مع إبقاء حزم الإنتاج قديمة.',
      remediation: 'ترقية NestJS إلى الإصدار 11 وتحديث multer وexceljs وتدوير المفاتيح المرسلة سابقاً.',
    },
    {
      id: 'bug-5',
      severity: 'حرجة',
      title: '5. الامتثال لقانون 151/2018 (CompreFace محلي + Cloudinary HMAC)',
      detail: 'عدم إرسال صور البطاقات والسيلفي للخارج، وعدم ترك روابط المستندات عامة بدون توقيع مؤقت.',
      remediation: 'تشغيل CompreFace Docker (~2GB RAM) داخل مصر على سحابة WE وتفعيل Cloudinary Authenticated Private Delivery بـ SHA-256 HMAC (?exp=&sig=).',
    },
  ] as FourBTechnicalBug[],
  auditPlaybook: [
    'منع Double Spending / Race Condition في المحفظة عبر Prisma $transaction والأقفال الذرية + حساب الأجرة من السيرفر فقط.',
    'التحقق الإجباري من توقيع HMAC/Hash على Fawry Webhook: /api/v1/webhooks/fawry مع الحفاظ على Raw JSON Body.',
    'فهرس مكاني GIST Index على إحداثيات الكباتن لضمان استعلام رادار أقرب كابتن في < 15ms + قيود ON DELETE RESTRICT مالياً + فحص IDOR على trip_id.',
  ],
  weF5WafSpec: {
    virtualServer: '4B-VS (WE F5 WAF)',
    ports: 'HTTPS 443 → Backend 3000 / Admin 3001',
    concurrency: '1,000 جلسة متزامنة',
    websocketRule: 'ترقية /socket.io مع proxy_read_timeout >= 600s وتمرير X-Forwarded-For (TRUST_PROXY_HOPS=1)',
    uploadLimit: 'حد الرفع 5 MiB + مسار فحص /health + إخفاء password وSEED_ADMIN_PASSWORD',
  },
};

export interface WePurchaseLineItem {
  id: string;
  poNumber: string;
  item: string;
  specs: string;
  annualEgp: number;
  quarterlyEgp: number;
  notes: string;
}

export const WE_CLOUD_AND_FIBER_BREAKDOWN: {
  poCloudRef: string;
  poCloudAnnualEgp: number;
  poCloudQuarterlyEgp: number;
  poFiberRef: string;
  poFiberAnnualEgp: number;
  poFiberQuarterlyEgp: number;
  maadiCircuits: Array<{ ref: string; provider: string; ip: string; port: string; role: string; monthlyEgp: number }>;
  items: WePurchaseLineItem[];
} = {
  poCloudRef: 'order#6078933',
  poCloudAnnualEgp: 807496,
  poCloudQuarterlyEgp: 201874,
  poFiberRef: 'order#6078927 (OID#6796982..994)',
  poFiberAnnualEgp: 360000,
  poFiberQuarterlyEgp: 90000,
  maadiCircuits: [
    { ref: 'TE-CAI-4B-PRI-4821', provider: 'WE Telecom Egypt', ip: '10.10.40.10', port: 'Gi1/0/45', role: 'دائرة 4B الأساسية بالمعادي', monthlyEgp: 0 },
    { ref: 'OR-CAI-4B-DR-4822', provider: 'Orange Microwave DR', ip: '10.10.40.11', port: 'Gi1/0/46', role: 'دائرة طوارئ 4B الاحتياطية (DR Failover)', monthlyEgp: 4200 },
  ],
  items: [
    { id: 'we-1', poNumber: '#6078933', item: '4B-App VM', specs: '4 vCPU / 8GB RAM / 40GB SSD', annualEgp: 93208, quarterlyEgp: 23302, notes: 'API :3000 + Admin :3001 + Worker' },
    { id: 'we-2', poNumber: '#6078933', item: '4B-DB VM', specs: '4 vCPU / 8GB RAM / 100–200GB SSD', annualEgp: 93208, quarterlyEgp: 23302, notes: 'PostgreSQL 16 + PostGIS 3.4' },
    { id: 'we-3', poNumber: '#6078933', item: '4B-Cache VM', specs: '2 vCPU / 2GB RAM / 20GB SSD', annualEgp: 46604, quarterlyEgp: 11651, notes: 'Redis 7 (noeviction) + Socket.IO' },
    { id: 'we-4', poNumber: '#6078933', item: 'خط إنترنت PVC 20 Mbps', specs: '20 Mbps Dedicated Cloud Link', annualEgp: 136000, quarterlyEgp: 34000, notes: 'ربط الخوادم السحابية' },
    { id: 'we-5', poNumber: '#6078933', item: 'جدار حماية F5 WAF (4B-VS)', specs: 'Managed WAF + 1,000 Concurrent', annualEgp: 220000, quarterlyEgp: 55000, notes: 'حماية تطبيقات الويب وSocket.IO' },
    { id: 'we-6', poNumber: '#6078933', item: '7 حسابات SSL VPN', specs: '5 جهات رقابية LTRA + م/ سامح + مطور', annualEgp: 62706, quarterlyEgp: 15676.5, notes: 'شهادات في ظرف مغلق داخل A4' },
    { id: 'we-7', poNumber: '#6078933', item: 'النسخ الاحتياطي اليومي والأسبوعي', specs: 'حفظ 3–6 أشهر (Backup Vault)', annualEgp: 155770, quarterlyEgp: 38942.5, notes: 'استعادة فورية لقواعد 4B' },
    { id: 'we-8', poNumber: '#6078927', item: 'فايبر 24Mbps + 6 فروع محافظات (4Mbps)', specs: 'L3VPN Hub (Smart Village ↔ Maadi HQ)', annualEgp: 360000, quarterlyEgp: 90000, notes: 'توريد 4–6 أسابيع (60,000 ج.م للفرع/سنة)' },
  ],
};

export interface DriveArchiveFolder {
  id: string;
  folderName: string;
  scope: string;
  files: string[];
  notes?: string;
}

export const GOOGLE_DRIVE_ARCHIVE_TREE: DriveArchiveFolder[] = [
  {
    id: 'drv-01',
    folderName: '01_MASHWEER_CORPORATE/',
    scope: 'المستندات المؤسسية والنطاقات والتفويضات',
    files: [
      'Mashweer_Commercial_Registry_and_Tax_Card.pdf',
      'Hostinger_Mashweer_Net_Domain_Agreement.pdf (وسجلات DNS القديمة)',
      'Mashweer_Staff_Official_Emails_Directory.xlsx (قائمة الـ 10 موظفين الأقدم)',
      'Technical_Work_Delegation_and_Handover_Order.docx (قرار التفويض ومفاتيح الوصول)',
      'مذكرة الشركة التابعة ذات الأهداف العشرة + ملخص الواتساب لـ أ/ أبو خالد',
    ],
  },
  {
    id: 'drv-02',
    folderName: '02_4B_PASSENGER_APP/',
    scope: 'تطبيق 4B وخطة قيمة تك وإصدارات الإطلاق',
    files: [
      'QemaTech_4B_Change_Implementation_Time_Plan_7Weeks.pdf (V1.0 August 2026)',
      '4B_Passenger_App_v1.4.2_release.apk (34.8 MB)',
      'قرار وعرض سعر سيرفر WE المبدئي (8,500 ج.م/شهر) + مواصفات Ubuntu/PostGIS/Redis',
      'كتالوج فيجما (node-id=221-63531) ولوحة dashboard.mashawer.com.eg',
    ],
  },
  {
    id: 'drv-03',
    folderName: '03_WEKALA_FLEET_AGENCIES/',
    scope: 'منصة وكالة (WIKALA Marketplace) — مؤجلة بعد 4B',
    files: [
      'WIKALA_Contract_Deliverables_Checklist.docx (استلام Flutter وKeystore)',
      'WIKALA_Agency_Commission_Structure_2026.docx (عمولات الوكلاء 0.15 ونسب الإعلانات)',
      'WIKALA_Vector_Logos_and_Assets_Pack.zip',
      'لوحة Vercel الحية: https://wikala-admin-panel.vercel.app/login (Figma node-id=0-1)',
    ],
  },
  {
    id: 'drv-04',
    folderName: '04_DARO_CARGO_LOGISTICS/',
    scope: 'منصة دارو (Daro) — مؤجلة بعد 4B',
    files: [
      'Daro_Cargo_Hubs_Operating_Agreement.pdf (أوزان الطرود والمحطات والتأمين)',
      'Daro_Barcode_Scanner_and_Hub_Architecture.md (Google ML Kit)',
      'Figma node-id=3214-2 / node-id=0-1 (تضم الملاحظات الـ 8 المفتوحة)',
    ],
  },
  {
    id: 'drv-05',
    folderName: '05_MASHWEER_CAPTAIN_DRIVER/ + 02..04_CENTRAL/',
    scope: 'تطبيق الكابتن + العقود المركزية والفواتير والمخطط',
    files: [
      'Mashweer_Captain_Terms_of_Service_Agreement.pdf',
      'Captain_Driver_App_Integration_Spec.md (بث GPS عبر WebSockets)',
      '02_CENTRAL_CONTRACTS/ + 03_CENTRAL_DECISIONS/ + 04_CENTRAL_QUOTATIONS/ (فواتير QTS/RedLine/EC/WE + مخطط 25.91م×20.94م)',
    ],
  },
];

export interface TeamSimulationRule {
  id: string;
  name: string;
  efficiencyPct: number;
  supervisionRole: string;
  whenToRoute: string;
  redLine: string;
}

export const TEAM_SIMULATION_ROUTING_10: TeamSimulationRule[] = [
  {
    id: 'sim-sameh',
    name: 'م/ سامح',
    efficiencyPct: 99,
    supervisionRole: 'مدير الفرع والمسؤول الأول ومدير قطاع التكنولوجيا والمشروعات الرقمية (CTO)؛ يشرف على م/ عماد وم/ أحمد عبيد وحاتم',
    whenToRoute: 'معمارية البرمجيات، سورس كود 4B/وكالة/دارو، Supabase/PostGIS، الاعتماد الفني، والتفاوض التقني واستلام الأكواد',
    redLine: 'الأعمال اليدوية الشاقة لسحب الكابلات في الأسقف بمفرده',
  },
  {
    id: 'sim-emad',
    name: 'م/ عماد',
    efficiencyPct: 98,
    supervisionRole: 'مهندس البنية التحتية والشبكات (مستلم مفاتيح الوصول والصلاحيات التشغيلية تحت إشراف م/ سامح)؛ يتابع حاتم وم/ أحمد عبيد',
    whenToRoute: 'السيرفرات المحلية (R640, Z440)، راك 27U، غرفة IT المعادي، Cisco 3850، الكاميرات، السنترال 604A، وخطوط WE/L3VPN',
    redLine: 'كتابة أكواد التطبيقات العميقة، تدقيق برمجيات Flutter/NestJS، أو تشغيل الكباتن اليومي',
  },
  {
    id: 'sim-obeid',
    name: 'م/ أحمد عبيد',
    efficiencyPct: 68,
    supervisionRole: 'المساعد التقني السريع (+5 سنوات خبرة) — يعمل بتكليفات م/ سامح وإشراف ميداني من م/ عماد',
    whenToRoute: 'المشتريات السريعة في وسط البلد/البستان، تجميع وفحص أجهزة Dell/شاشات HP، وصلات الصوتيات، والدعم الفني السريع بالمقر',
    redLine: 'قرارات معمارية برمجية معقدة بمفرده، أو بناء سيرفرات كاملة بدون مراجعة م/ عماد وم/ سامح',
  },
  {
    id: 'sim-hatem',
    name: 'حاتم الفني',
    efficiencyPct: 85,
    supervisionRole: 'فني تمديدات وشبكات حر بالأجرة — يعمل ميدانياً بتوجيه م/ عماد وم/ سامح',
    whenToRoute: 'سحب كابلات Cat6 في السقف المعلق والحوائط، تأريج Pass-Through RJ45، الفحص بجهاز I-Pook PK65H، وتثبيت الترانكات',
    redLine: 'إعدادات السيرفرات/السويتشات/الـ VLANs، البرمجة، أو أي قرارات إدارية',
  },
  {
    id: 'sim-ops',
    name: 'أ/ موفق و أ/ عمرو',
    efficiencyPct: 99,
    supervisionRole: 'قيادة التشغيل الميداني (خبرة +10 سنوات أوبر وكريم)؛ عمرو يتابع أيضاً التسويق الفني لـ 4B',
    whenToRoute: 'أي مشكلة ميدانية أو تشغيلية لـ 4B أو الكباتن أو إعلانات 4B وإدارة الكول سنتر في الشارع',
    redLine: 'مشاكل السيرفرات، العقود القانونية، أو برمجة التطبيقات',
  },
  {
    id: 'sim-callcenter',
    name: 'طاقم الكول سنتر (قطاع 7xx)',
    efficiencyPct: 92,
    supervisionRole: 'الخط الأمامي للاتصالات والشكاوى على السنترال 604A (قطاع العمليات 7xx — جاري استكمال إضافة التحويلات)',
    whenToRoute: 'استقبال شكاوى الركاب والكباتن، متابعة تنبيهات SOS، واستخراج إحصائيات المكالمات، والتصعيد لـ أ/ موفق صقر (701) وأ/ عمرو السيد (700)',
    redLine: 'تعديل البرمجيات أو قواعد البيانات أو السياسات المالية',
  },
  {
    id: 'sim-hany',
    name: 'أ/ هاني',
    efficiencyPct: 90,
    supervisionRole: 'المدير المالي (CFO) — مفصول تشغيلياً وتجارياً عن الاعتماد الفني',
    whenToRoute: 'مطابقة الفواتير الضريبية ETA، تسويات فوري، تجديد الاشتراكات والدومينات، متابعة صرف الدفعات، ومطعم العجوزة',
    redLine: 'تشغيل الكباتن في الشارع، السيرفرات، الشبكات، أو مراجعة الكود',
  },
  {
    id: 'sim-lawyer',
    name: 'أ/ محمد مصطفى',
    efficiencyPct: 95,
    supervisionRole: 'المستشار القانوني للشركة',
    whenToRoute: 'تراخيص LTRA، إيداع ITIDA، السجل التجاري والشهر العقاري، أوراق DNS، عقود الخطوط، وإنذارات قيمة تك',
    redLine: 'الأمور الهندسية، صيانة السيرفرات، أو تدقيق الكود',
  },
  {
    id: 'sim-abukhaled',
    name: 'أ/ أبو خالد',
    efficiencyPct: 95,
    supervisionRole: 'المالك والمستثمر الرئيسي — مقيم خارج القاهرة',
    whenToRoute: 'اعتماد الميزانيات الكبرى، القرارات السيادية، والتوسع وتأسيس الشركة التابعة',
    redLine: 'أعطال الشبكة اليومية أو تمديد الكابلات بمقر المعادي',
  },
  {
    id: 'sim-hiring',
    name: 'مهندسا البرمجيات وأمن المعلومات (2 تحت الاستقطاب)',
    efficiencyPct: 88,
    supervisionRole: 'كوادر قيد التعيين للعمل تحت قيادة م/ سامح',
    whenToRoute: 'صيانة Flutter والـ Backend وأمن WAF/OPNsense وقواعد PostGIS بعد إتمام التعيين الرسمي فقط',
    redLine: 'إسناد ملفات حرجة لهم قبل إتمام التعيين والتسليم الفعلي',
  },
];

export interface UnconfirmedConflictItem {
  id: string;
  num: number;
  title: string;
  sideA: string;
  sideB: string;
  statusTag: 'غير مؤكد — برجاء العودة لـ م/ سامح';
}

export const UNCONFIRMED_CONFLICTS_7: UnconfirmedConflictItem[] = [
  {
    id: 'conf-1',
    num: 1,
    title: 'موديل سويتش سيسكو 3850 وطاقة الباور سبلاي (PSU)',
    sideA: 'فاتورة QTS #1172 تثبت WS-C3850-48P-S بباور مزدوج Dual 715W (11,970 ج.م)',
    sideB: 'جدول موازنة مبدئي ذكر WS-C3850-48P-L بقدرة 435W',
    statusTag: 'غير مؤكد — برجاء العودة لـ م/ سامح',
  },
  {
    id: 'conf-2',
    num: 2,
    title: 'عدد كاميرات المراقبة الصوتية (Mic) داخل مقر المعادي',
    sideA: 'مذكرة شركة الأصدقاء (م/ علي) تذكر 4 كاميرات صوتية من أصل 16',
    sideB: 'المواضع البرتقالية على المخطط الهندسي تظهر 5 كاميرات (CAM-01, 04, 07, 10, 11)',
    statusTag: 'غير مؤكد — برجاء العودة لـ م/ سامح',
  },
  {
    id: 'conf-3',
    num: 3,
    title: 'دقة كاميرات الأصدقاء (2MP vs 5MP) وتسكين الغرف 1–7 وبورت 47',
    sideA: 'إشارة 5MP (عرض 55,050 ج.م) وغرف 1=أبو خالد / 5=م/ سامح وم/ عماد / 6=عمرو Backend / 7=QA',
    sideB: 'إشارة سابقة لـ 2MP وبورت 47 كـ MIST Feed وتداخل أسماء عمرو وعلي في الغرف',
    statusTag: 'غير مؤكد — برجاء العودة لـ م/ سامح',
  },
  {
    id: 'conf-4',
    num: 4,
    title: 'IP إدارة السنترال Grandstream 604A وموديل العِدد المكتبية',
    sideA: '192.168.30.1:8089 (VLAN 30) مع تطبيق Grandstream Wave وتوزيع القطاعات (100, 300, 400-401, 700-701)',
    sideB: 'إشارات أخرى لـ 192.168.10.50 وتوزيع عِدد مكتبية (GRP2614 / GXP1625) مستقبلاً',
    statusTag: 'غير مؤكد — برجاء العودة لـ م/ سامح',
  },
  {
    id: 'conf-5',
    num: 5,
    title: 'الجدار الناري ER8411 المستقل vs الإبقاء على OPNsense VM',
    sideA: 'TP-Link ER8411 (192.168.10.1) يعمل فعلياً كراوتر وجدار ناري Multi-WAN',
    sideB: 'هل بقي OPNsense VM على HP Z440 (.10.3) كجدار عزل داخلي أم أُلغي بالكامل؟',
    statusTag: 'غير مؤكد — برجاء العودة لـ م/ سامح',
  },
  {
    id: 'conf-6',
    num: 6,
    title: 'بريد الدومين الحي (Zoho vs cPanel) + OTP/WhatsApp (BroadNet vs Twilio) وعدد الشرائح',
    sideA: '5 حسابات Zoho Lite على @mashweer.com.eg + BroadNet لـ 4B + شريحة واحدة',
    sideB: '6 حسابات :2096 على @mashawer.com.eg + Twilio لوكالة/دارو + تضارب 1 أم 3 خطوط موبايل وMeta 2FA',
    statusTag: 'غير مؤكد — برجاء العودة لـ م/ سامح',
  },
  {
    id: 'conf-7',
    num: 7,
    title: 'سعة رامات Dell R640 الفعلية وموضع HP Z440 بالراك + هوية Daro',
    sideA: 'Dell R640 بذاكرة 64GB ECC الحالية (مع مقترح ترقية لـ 128GB) وZ440 داخل الرف المنزلق أم بجانب المكتب',
    sideB: 'هوية Daro كـ Super App للزوار والسياح vs أرشيف شحن الطرود والباركود vs دارو لندن بالإسترليني',
    statusTag: 'غير مؤكد — برجاء العودة لـ م/ سامح',
  },
];

export interface OpenProposalItem {
  id: string;
  num: number;
  title: string;
  option1: string;
  option2: string;
  statusTag: 'الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة';
}

export const OPEN_PROPOSALS_8: OpenProposalItem[] = [
  {
    id: 'open-1',
    num: 1,
    title: 'الجدول الزمني مع شركة قيمة تك والموقف التعاقدي',
    option1: 'الاقتراح 1: الالتزام بخطة الـ 7 أسابيع (5 مراحل M1–M5) كما هي.',
    option2: 'الاقتراح 2: ضغط M1+M2 إلى 5 أسابيع + ربط الصرف بمحاضر الاستلام أو توجيه إنذار على يد محضر عبر أ/ محمد مصطفى.',
    statusTag: 'الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة',
  },
  {
    id: 'open-2',
    num: 2,
    title: 'متاجر التطبيقات (Google Play / Apple) وإتمام رقم D-U-N-S',
    option1: 'الاقتراح 1: استكمال رقم DUNS وتوثيق حسابي الشركة رسمياً قبل الطرح.',
    option2: 'الاقتراح 2: الاعتماد المرحلي على توزيع APK داخلياً أثناء التجارب حتى اعتماد المتاجر.',
    statusTag: 'الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة',
  },
  {
    id: 'open-3',
    num: 3,
    title: 'نطاق المكالمة المقنّعة Agora (شاشة 802-20710) وبوابة الدفع لـ 4B',
    option1: 'الاقتراح 1: Fawry (للدفع) + تأجيل Agora VoIP لما بعد إطلاق 4B الأولي.',
    option2: 'الاقتراح 2: Paymob/NBE + تفعيل Agora Data Center ألمانيا قبل الإطلاق.',
    statusTag: 'الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة',
  },
  {
    id: 'open-4',
    num: 4,
    title: 'خرائط Google Maps المقيدة مقابل بديل GraphHopper المحلي',
    option1: 'الاقتراح 1: تفعيل 4 مفاتيح Google Maps مقيدة (Server IP / Web Domain / Android / iOS) + Budget Alert.',
    option2: 'الاقتراح 2: نشر محرك التوجيه المفتوح GraphHopper على Dell R640 لتقليل الفوترة الشهرية.',
    statusTag: 'الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة',
  },
  {
    id: 'open-5',
    num: 5,
    title: 'مصير خادم Dell R730 التاريخي + 20 CALs ونظام تشغيل R640',
    option1: 'الاقتراح 1: تثبيت Proxmox VE 8.x موحداً على R640 وZ440 #1 واستخدام Z440 #2 كمحطة NOC بـ 3 شاشات.',
    option2: 'الاقتراح 2: Ubuntu 24.04 LTS + Docker مباشر على R640 وفرز R730 كأرشيف مستقل أو بيعه.',
    statusTag: 'الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة',
  },
  {
    id: 'open-6',
    num: 6,
    title: 'ميزة كشف إساءة الرحلات بالذكاء (OpenAI) ومعدل بث GPS للكباتن',
    option1: 'الاقتراح 1: بث GPS كل 3 ثوانٍ وتأجيل فحص OpenAI للرحلات الوهمية للمرحلة الثانية.',
    option2: 'الاقتراح 2: بث ديناميكي (2s حركة / 10s توقف) وإدراج كشف الإساءة بـ OpenAI في الإطلاق.',
    statusTag: 'الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة',
  },
  {
    id: 'open-7',
    num: 7,
    title: 'فحص اختراق الـ APK بأداة MobSF + اختبار GPS Test 01 + تسليم WIKALA',
    option1: 'الاقتراح 1: إلزام فحص MobSF + GPS Test 01 على هاتف حقيقي قبل الميدان + استلام ودي لـ WIKALA.',
    option2: 'الاقتراح 2: التشغيل المتوازي أو محضر استلام قانوني ملزم لـ WIKALA وKeystore عبر المستشار القانوني.',
    statusTag: 'الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة',
  },
  {
    id: 'open-8',
    num: 8,
    title: 'حسم الشركة التابعة / المصرية الكويتية + تجهيزات المقر المتبقية',
    option1: 'الاقتراح 1: إبقاء الشركة التابعة مقترحاً مؤجلاً لما بعد إطلاق 4B، واستكمال Online UPS (~80k) وتكييف الغرفة 24/7 وفاتورة المنشاوي الضريبية الآن.',
    option2: 'الاقتراح 2: بدء تأسيس الكيان الموازي وإقرار فيزا الاشتراكات الـ 15 وتجديد الدومينات متعددة السنوات فوراً.',
    statusTag: 'الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة',
  },
];
