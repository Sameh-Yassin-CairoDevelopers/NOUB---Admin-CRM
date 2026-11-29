export interface PortalAccount {
  id: number;
  service: string;
  url: string;
  username: string;
  contact: string;
  handoverDetails: string;
}

export interface EmailAccountItem {
  id: number;
  email: string;
  role: string;
  quota: string;
  status: string;
}

export interface PbxExtension {
  ext: string;
  department: string;
  location: string;
  notes: string;
}

export interface RackAsset {
  device: string;
  location: string;
  ip: string;
  credentialsScope: string;
}

export interface HandoverChecklistStep {
  id: string;
  title: string;
  detail: string;
}

export const HANDOVER_PHASES = [
  {
    phase: 'المرحلة الأولى',
    title: 'تسليم مفاتيح الوصول والمصادقة الثنائية 2FA لـ م/ عماد (تحت إشراف م/ سامح)',
    detail:
      'إضافة رقم هاتف م/ عماد وبريده المؤسسي كصلاحية تشغيل ثانوية وتفعيل 2FA ومشاركة مفاتيح الوصول عبر خزنة مشفرة (Bitwarden / 1Password) مع بقاء الإشراف الأعلى لـ م/ سامح مدير الفرع.',
  },
  {
    phase: 'المرحلة الثانية',
    title: 'المراجعة الميدانية وتسليم مفاتيح الغرفة والراك بمقر المعادي',
    detail:
      'جولة فحص بالعين داخل غرفة السيرفرات، كابينة الراك 27U، مخارج السقف المعلق، السنترال الجراند ستريم، مسجل الكاميرات، وجهاز البصمة وتسليم نسخة المفاتيح التشغيلية.',
  },
  {
    phase: 'المرحلة الثالثة',
    title: 'تسليم صلاحيات الشبكة والسحابة مع WE والمزودين',
    detail:
      'تفعيل حساب SSL VPN الخاص بـ م/ عماد وتجربة الدخول الفعلي على سيرفرات السحابة وOPNsense وProxmox وiDRAC9 وإبلاغ جهات الاتصال الرسمية بالتنسيق مع م/ سامح.',
  },
  {
    phase: 'المرحلة الرابعة',
    title: 'اختبار التشغيل لمدة 48 ساعة + محضر استلام مفاتيح الوصول',
    detail:
      'متابعة تشغيل المقر والاتصالات والدعم والسنترال لمدة يومين كاملين تحت إشراف م/ سامح (مدير الفرع)، وإغلاق أي ثغرة صلاحيات قبل توقيع محضر استلام المفاتيح.',
  },
];

export const PORTAL_ACCOUNTS: PortalAccount[] = [
  {
    id: 1,
    service: 'لوحة تحكم النطاقات والاستضافة (EC Egypt)',
    url: 'https://clients.ec.com.eg/clientarea.php',
    username: 'mashawer_admin / بريد الإدارة',
    contact: 'م/ محمد الحلو (01551553434 / info@ec.com.eg)',
    handoverDetails: 'باسورد الكلاينت إيريا + صلاحية تعديل DNS وتجديد mashawer.com.eg واستضافة Host1',
  },
  {
    id: 2,
    service: 'لوحة استضافة الموقع (cPanel)',
    url: 'https://cpanel.mashawer.com.eg:2083',
    username: 'mashawer_admin',
    contact: 'م/ محمد الحلو (EC)',
    handoverDetails: 'باسورد cPanel الكامل + مفاتيح SSL + قواعد بيانات الموقع التعريفي',
  },
  {
    id: 3,
    service: 'إيميلات الشركة الرسمية (Zoho Mail / Webmail)',
    url: 'https://mail.zoho.com',
    username: 'الإيميلات الـ 5 المعتمدة (بديل: mashawer.com.eg:2096)',
    contact: 'م/ محمد الحلو (EC)',
    handoverDetails: 'باسورد Zoho Super Admin + كلمات مرور الـ 5 حسابات الفعالة',
  },
  {
    id: 4,
    service: 'بوابة سحابة المصرية للاتصالات (WE Cloud)',
    url: 'https://cloud.te.eg/portal',
    username: 'mashweer_telecom_admin · حساب WE #E6248558',
    contact: 'م/ أحمد غريب (01000000009 / cloud-sales@te.eg) وم/ أحمد محرم',
    handoverDetails: 'باسورد البورتال + صلاحيات الخوادم الـ 3 + F5 WAF + أوامر الشراء 6078927 و6078933 + أرضي 0227549801 و 0225177224',
  },
  {
    id: 5,
    service: 'نفق الوصول الآمن لـ WE (SSL VPN)',
    url: 'بوابة FortiClient / SSL VPN (حساب WE #E6248558)',
    username: '7 حسابات SSL VPN للمديرين والمطورين (PO 6078933)',
    contact: 'م/ أحمد محرم وم/ أحمد غريب (WE)',
    handoverDetails: 'ملف العميل + بيانات الـ 7 رخص (سعر الرخصة 8,958 ج.م/سنة ex-VAT وفق PO_Mashawer_1SSL_VPN) وتوثيق التوزيع',
  },
  {
    id: 6,
    service: 'بوابة الرسائل النصية المحلية (BroadNet SMS)',
    url: 'https://gwe2s.broadnet.me:8443/websmpp/',
    username: 'mashawer (Client #219197 · SMPP 196.204.229.70:8899)',
    contact: 'فريق دعم BroadNet + فاتورة ETA SA/2026/668',
    handoverDetails: 'ممول بـ 20,000 SMS (10k OTP + 10k Bulk) بمبلغ 5,399.04 ج.م · Sender IDs: 4B / Daro / Wikala / EPL / BROADNET',
  },
  {
    id: 7,
    service: 'بوابة الرسائل الاحتياطية والدولية (Twilio)',
    url: 'https://console.twilio.com',
    username: 'الحساب المسجل بشريحة تويليو (لوكالة ودارو)',
    contact: 'م/ سامح (مدير الفرع) وم/ عماد',
    handoverDetails: 'البريد والباسورد + تغيير رقم 2FA + Account SID وAuth Token',
  },
  {
    id: 8,
    service: 'بوابة الدفع الإلكتروني (Fawry Enterprise)',
    url: 'https://fawry.com',
    username: 'FAWRY_MERCHANT_CODE_MASHWEER',
    contact: 'أ/ هاني + مدير حساب فوري',
    handoverDetails: 'بيانات دخول التجار لمتابعة تحصيل الرحلات وصرف مستحقات الكباتن ومفاتيح الإنتاج',
  },
  {
    id: 9,
    service: 'منصة خرائط جوجل (Google Cloud & Maps)',
    url: 'https://console.cloud.google.com',
    username: 'admin@mashweer.com.eg',
    contact: 'الإدارة التقنية والمالية (فيزا الشركة)',
    handoverDetails: 'باسورد الحساب المؤسسي + إدارة الفوترة وتقييد Server/Web Keys وحدود الميزانية',
  },
  {
    id: 10,
    service: 'مخزن الصور والرخص المشفر (Cloudinary)',
    url: 'https://cloudinary.com',
    username: 'mashweer-cloud (admin@mashweer.com.eg)',
    contact: 'الإدارة التقنية',
    handoverDetails: 'باسورد الحساب + API Key وAPI Secret للروابط المؤقتة المشفرة لصور الرخص',
  },
  {
    id: 11,
    service: 'قاعدة البيانات السحابية (Supabase Cloud)',
    url: 'https://supabase.com/dashboard',
    username: 'mashweer-db.supabase.co',
    contact: 'الإدارة التقنية',
    handoverDetails: 'باسورد الحساب + Project URL وService Role / Anon Keys وسياسات الأمان RLS',
  },
  {
    id: 12,
    service: 'مستودعات الأكواد البرمجية والأصول الـ 12 (GitHub & Signing)',
    url: 'https://github.com/mashweer',
    username: 'منظمة mashweer (4B عملاء، كابتن مشاوير، Daro، WIKALA، Maadi Infra)',
    contact: 'المطورون وم/ سامح',
    handoverDetails: 'صلاحية تشغيل لـ م/ عماد تحت إشراف م/ سامح + التأكد من استلام الكود الفعلي ومفاتيح Android Keystore وiOS APNs .p8 (ممنوع رفع .p8 على GitHub)',
  },
  {
    id: 13,
    service: 'تصاميم واجهات التطبيقات (Figma)',
    url: 'https://figma.com (4B - كابتن مشاوير - Daro - WIKALA)',
    username: 'حساب المكتب الهندسي (Daro: node-id=3214-2)',
    contact: 'م/ سامح وشركة قيمة تك',
    handoverDetails: 'صلاحية Edit / Admin على ملفات فيجما؛ مع التمييز الصريح بأن اكتمال Figma لا يعني جاهزية كود الإنتاج الحي',
  },
  {
    id: 14,
    service: 'الشبكات وخطوط المقر (TP-Link ER8411: Static IP + WireGuard + 604A)',
    url: 'http://192.168.10.1',
    username: 'خط أرضي 1 WE ADSL (Static Public IP) + Vodafone 5G (WAN2) + WireGuard لـ Wave',
    contact: 'WE / فودافون صقر قريش / م/ سامح وم/ عماد',
    handoverDetails: 'باسورد ER8411 + تفعيل Static Public IP + تهيئة WireGuard VPN لربط 25–30 مستخدم Grandstream Wave على VLAN 30 فقط',
  },
];

export const ZOHO_EMAILS: EmailAccountItem[] = [
  {
    id: 1,
    email: 'admin@mashweer.com.eg',
    role: 'الإدارة العامة والتحكم بالأنظمة والخوادم والشبكات',
    quota: '10 GB',
    status: 'نشط — يستلمه م/ عماد لإدارة السحابة والموردين',
  },
  {
    id: 2,
    email: 'support@mashweer.com.eg',
    role: 'الدعم الفني وخدمة العملاء (بلاغات 4B ووكالة ودارو)',
    quota: '5 GB',
    status: 'نشط — لمشرفي الكول سنتر تحت إشراف م/ عماد وعمرو وموفق',
  },
  {
    id: 3,
    email: 'info@mashweer.com.eg',
    role: 'المعلومات والاستفسارات العامة والشركاء والموقع الرسمي',
    quota: '5 GB',
    status: 'نشط — لإدارة المقر والاستقبال',
  },
  {
    id: 4,
    email: 'operation@mashweer.com.eg',
    role: 'إدارة العمليات والتشغيل الميداني للرحلات والكباتن',
    quota: '5 GB',
    status: 'نشط — مخصص لقيادة العمليات (م/ موفق وم/ عمرو)',
  },
  {
    id: 5,
    email: 'finance@mashweer.com.eg',
    role: 'الإدارة المالية والفواتير وبوابات الدفع والتسويات',
    quota: '5 GB',
    status: 'نشط — مخصص للأستاذ هاني (CFO)',
  },
  {
    id: 6,
    email: 'hr@mashweer.com.eg',
    role: 'الموارد البشرية (أ/ سارة حسن)',
    quota: '—',
    status: 'ملغي ومستبعد للاكتفاء بالباقة المجانية (5 حسابات)',
  },
];

export const PBX_EXTENSIONS: PbxExtension[] = [
  { ext: '100', department: 'GM Fahed — الإدارة العليا (Enterprise Contacts | GM)', location: 'مكتب 1 — أ/ فهد (أبو خالد)', notes: 'قطاع 1xx · Grandstream Wave' },
  { ext: '300', department: 'Mohamed Mostafa — الشؤون القانونية (Enterprise Contacts | Layer)', location: 'مكتب 3/4 — أ/ محمد مصطفى', notes: 'قطاع 3xx · Grandstream Wave / UCM6304A' },
  { ext: '400', department: 'Sameh Yassin — إدارة الفرع وCTO (Enterprise Contacts | IT)', location: 'مكتب 5 — م/ سامح يس', notes: 'قطاع 4xx · Grandstream Wave Desktop/Mobile' },
  { ext: '401', department: 'Ahmed ebied — الدعم التقني IT2 (Enterprise Contacts | IT2)', location: 'مكتب 5 — م/ أحمد عبيد', notes: 'قطاع 4xx · Grandstream Wave / UCM6304A' },
  { ext: '700', department: 'Amr Elsayed — مدير التشغيل (Enterprise Contacts | operation manager)', location: 'مكتب 4 — أ/ عمرو السيد', notes: 'قطاع 7xx · Grandstream Wave / UCM6304A' },
  { ext: '701', department: 'Mowafak Sqr — العمليات الميدانية (Enterprise Contacts)', location: 'مكتب 4 — أ/ موفق صقر', notes: 'قطاع 7xx · Grandstream Wave / UCM6304A' },
  { ext: '2xx / 702+', department: 'قطاعات التوسعة المخططة (المالية 2xx · الكول سنتر 702+)', location: 'قيد الاستكمال على UCM6304A', notes: 'لم يتم إضافة سوى الـ 6 جهات اتصال الأولى حالياً' },
];

export const RACK_ASSETS: RackAsset[] = [
  { device: 'Dell PowerEdge R640', location: 'راك U24 (Gi1/0/25..28)', ip: '192.168.10.10', credentialsScope: 'باسورد Ubuntu / Root + مفتاح SSH' },
  { device: 'وحدة التحكم عن بعد iDRAC9', location: 'منفذ مستقل (Gi1/0/29)', ip: 'https://192.168.10.9:443', credentialsScope: 'root + باسورد iDRAC لإدارة الباور عن بعد' },
  { device: 'HP Z440 #1 (Proxmox VE)', location: 'رف U22 (Gi1/0/30..32)', ip: 'https://192.168.10.20:8006', credentialsScope: 'باسورد Proxmox + صلاحيات VMs وDocker' },
  { device: 'HP Z440 #2 (المراقبة والعمليات)', location: 'غرفة 5 (3 شاشات HP)', ip: 'وصول محلي مباشر', credentialsScope: 'حساب الدخول للويندوز/اللينكس وشاشات المراقبة' },
  { device: 'Cisco Catalyst 3850 (48P)', location: 'راك U26 (أعلى الراك)', ip: '192.168.10.2 (SSH:22)', credentialsScope: 'باسورد الدخول + enable secret + 8 VLANs' },
  { device: 'TP-Link ER8411 Router & Firewall (رئيسي)', location: 'راك U18 (مُشغّل)', ip: 'https://192.168.10.1:443', credentialsScope: 'يدير خط أرضي WE ADSL (WAN1) + Vodafone 5G (WAN2) + مساند بـ OPNsense VM على Z440' },
  { device: 'Grandstream UCM6304A ("604A") IP PBX', location: 'راك U19 (Gi1/0/13)', ip: 'https://192.168.30.1:8089', credentialsScope: 'admin + PIN الشاشة + الخط الأرضي الثاني راكب على FXO-1' },
  { device: 'Hikvision NVR 16ch (4TB)', location: 'راك U20 (Gi1/0/17)', ip: '192.168.20.100:8000', credentialsScope: 'باسورد admin + رمز Hik-Connect للموبايل' },
  { device: 'HP LaserJet M404n', location: 'مكتب 5 (PP1-07 · Gi1/0/7)', ip: '192.168.10.45', credentialsScope: 'باسورد الويب للطابعة وتعريفات الشبكة' },
  { device: 'Ubiquiti UniFi AP', location: 'سقف الصالة والاستقبال', ip: '192.168.10.150', credentialsScope: 'UniFi Controller + شبكة الموظفين والضيوف' },
  { device: 'ZKTeco Biometric (البصمة)', location: 'مدخل المقر بالمعادي', ip: '192.168.10.88:4370', credentialsScope: 'باسورد المدير + برنامج سحب الحضور مع HR' },
];

export const WE_CLOUD_SERVERS = [
  {
    name: '4B-App-Server',
    specs: '4 vCPU · 8 GB RAM · 40 GB SSD · Ubuntu LTS',
    role: 'API (3000) + لوحة الأدمن admin.4b.com.eg (3001) + Worker + CompreFace (قانون 151/2018)',
  },
  {
    name: '4B-DB-Server',
    specs: '4 vCPU · 8 GB RAM · 100 GB SSD · PostgreSQL 16 + PostGIS 3.4',
    role: 'قاعدة البيانات الجغرافية الحية لتوجيه الرحلات وحساب المسافات',
  },
  {
    name: '4B-Cache-Server',
    specs: '2 vCPU · 2 GB RAM · 20 GB SSD · Redis 7',
    role: 'إحداثيات الكباتن الحية وطوابير المهام اللحظية',
  },
  {
    name: 'F5 WAF (4B-VS) + SSL VPN',
    specs: 'PO #6078933 (807,496 ج.م/سنة) + PO #6078927 (360,000 ج.م/سنة)',
    role: 'HTTPS (443) فقط + 7 رخص SSL VPN + خط أساسي TE-CAI-4B-PRI-4821 (10.10.40.10) + احتياطي DR (10.10.40.11)',
  },
];

export const HANDOVER_CHECKLIST: HandoverChecklistStep[] = [
  {
    id: 'chk-1',
    title: 'تجربة الدخول من جهاز م/ عماد وتفعيل 2FA على رقمه',
    detail: 'الدخول على WE وEC/cPanel وZoho وGitHub وSupabase وProxmox وiDRAC9 وOPNsense وسيسكو وNVR والسنترال.',
  },
  {
    id: 'chk-2',
    title: 'اختبار ربط SSL VPN بالقرية الذكية',
    detail: 'الاتصال بنفق FortiClient / SSL VPN والتحقق من الوصول لخوادم 4B السحابية الثلاثة.',
  },
  {
    id: 'chk-3',
    title: 'مكالمة اختبار على السنترال Grandstream UCM',
    detail: 'اتصال خارجي على الخط الأرضي 0225177224 (FXO-1)، سماع IVR، التحويل عبر Grandstream Wave (100 / 300 / 400-401 / 700-701)، وتسجيل المكالمة والاستماع لها.',
  },
  {
    id: 'chk-4',
    title: 'تسليم العهدة المادية ومفاتيح الغرفة المصفحة',
    detail: 'مفاتيح غرفة السيرفرات + مفاتيح راك 27U + عقود WE وفواتير QTS/RedLine/Techno/الأصدقاء.',
  },
  {
    id: 'chk-5',
    title: 'إرسال إيميل انتقال الصلاحية الرسمي من admin@mashweer.com.eg',
    detail: 'إخطار أبو خالد، أ/ هاني، المحامي، موفق، عمرو، أحمد عبيد، سارة حسن، مهندسي WE، علي الأصدقاء، ومحمد الحلو EC.',
  },
];
