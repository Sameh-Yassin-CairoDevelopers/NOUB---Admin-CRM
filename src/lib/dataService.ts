import { daysLeft, getSupabaseConfig, getSupabaseClient } from './supabase';
import {
  MARKETING_PENDING_TOPICS_SEED,
  MESHAWIR_RACK_DEVICES,
  MESHAWIR_RACK_PORTS,
  MESHAWIR_TASKS,
  MESHAWIR_INQUIRIES,
  VERIFICATION_MATRIX_30,
  type KnowledgeStatus,
  type RackDevice,
  type RackPort,
  type ProjectTaskItem,
  type SystemInquiryItem,
  type VerificationMatrixItem,
} from '../data/meshawirMasterData';
import { INITIAL_MAADI_FLOORPLAN_STATE } from '../data/maadiFloorPlanData';
import { QUESTIONS_100_SEED } from '../data/questions100';
import { JOINT_TASKS_DATA, type JointTaskItem } from '../data/jointTasks';
import { getAppUsers, syncAllAppUsersToSupabase } from './authPermissions';
import type {
  AnyRecord,
  AppRecord,
  ApprovalRequestRecord,
  ApprovalStatus,
  DeliverableRecord,
  DueRow,
  FloorPlanRoom,
  FloorPlanState,
  MarketingTopicItem,
  MarketingAppProgressRecord,
  Question100Item,
  TableId,
  TaskAssignmentRecord,
} from '../types/crm';

export const APP_PASSCODE = '12345678';
export const SEED_SYNC_VERSION = '2026-11-29-v10';
const FLOORPLAN_CACHE_KEY = 'noub_maadi_floorplan_v1';
const QUESTIONS_100_CACHE_KEY = 'noub_questions_100_v1';
const TASK_ASSIGNMENTS_CACHE_KEY = 'noub_task_assignments_v1';
const APPROVAL_REQUESTS_CACHE_KEY = 'noub_approval_requests_v1';
const MARKETING_APP_PROGRESS_CACHE_KEY = 'noub_marketing_app_progress_v1';
const PASSCODE_UNLOCK_KEY = 'noub_crm_passcode_unlocked_v1';
const LOCAL_DB_KEY = 'noub_crm_local_db_v3';
const SEED_VERSION_KEY = 'noub_crm_seed_sync_version_v1';
const MESHAWIR_CACHE_PREFIX = 'noub_meshawir_cache_v1_';

let cachedSchemaTables: Set<string> | null = null;
let schemaProbePromise: Promise<Set<string> | null> | null = null;

export function resetSupabaseSchemaCache(): void {
  cachedSchemaTables = null;
  schemaProbePromise = null;
}

export async function getSupabaseAvailableTables(): Promise<Set<string> | null> {
  if (cachedSchemaTables) return cachedSchemaTables;
  if (schemaProbePromise) return schemaProbePromise;

  schemaProbePromise = (async () => {
    try {
      const { url, anonKey } = getSupabaseConfig();
      if (!url || !anonKey) return null;
      const res = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/`, {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          Accept: 'application/openapi+json',
        },
      });
      if (!res.ok) return null;
      const spec = (await res.json()) as { paths?: Record<string, unknown> };
      if (spec && spec.paths && typeof spec.paths === 'object') {
        const set = new Set(
          Object.keys(spec.paths)
            .map((p) => p.replace(/^\//, '').trim())
            .filter(Boolean)
        );
        cachedSchemaTables = set;
        return set;
      }
    } catch {
      // Ignore network/CORS errors and use fallback
    }
    return null;
  })();

  const result = await schemaProbePromise;
  if (!result) schemaProbePromise = null;
  return result;
}

async function isSupabaseTableReady(tableName: string): Promise<boolean> {
  const tables = await getSupabaseAvailableTables();
  if (tables === null) return true; // If schema discovery isn't available, allow normal attempt
  return tables.has(tableName);
}

export type ConnectionStatus = 'supabase-live' | 'hybrid-fallback';

const INITIAL_APPS: AppRecord[] = [
  {
    id: 'app-4b',
    name: '4B — برنامج النقل الذكي الموحد (العملاء + الكابتن)',
    description: 'البرنامج الرئيسي والأولوية القصوى للإطلاق بشقيه: تطبيق العملاء (فوري ومجدول، مزايدة حية، Add Stop، 4 فئات مركبات، B2B Prepaid) + تطبيق الكابتن (استقبال الطلبات، التحقق الحيوي CompreFace داخل مصر، GPS Integrity، المحفظة وربط LTRA)',
    platforms: 'أندرويد · iOS · لوحة إدارة (عميل + كابتن)',
    start_date: '2026-06-01',
    launch_date: '2026-11-30',
    status: 'في الفترة التجريبية',
  },
  {
    id: 'app-wikala',
    name: 'WIKALA (وكالة — السوق الإلكتروني · مؤجل)',
    description: 'سوق إلكتروني شامل (إعلانات مبوبة، بيع مباشر، مزادات، مقايضة، صفحات تجار موثقين) — مؤجل لحين تشغيل 4B وتحديد العمولات والضمان',
    platforms: 'أندرويد · iOS · صفحات تجار',
    start_date: '2026-06-15',
    launch_date: '2027-01-15',
    status: 'متوقف',
  },
  {
    id: 'app-daro',
    name: 'DARO (دارو — سوبر آب الزوار والسياح · مؤجل)',
    description: 'تطبيق شامل للزوار العرب والسياح بمصر (إقامة، سيارات، طيران داخلي بمصر فقط عبر Amadeus/EgyptAir، مطاعم، طب) — مؤجل لحين تشغيل 4B وحل عيوب Figma الـ 8',
    platforms: 'أندرويد · iOS · 6 قطاعات و5 أدوار',
    start_date: '2026-07-01',
    launch_date: '2027-02-01',
    status: 'متوقف',
  },
];

const DELIVERABLE_TEMPLATE: Array<[string, string]> = [
  ['التخطيط والمتطلبات', 'وثيقة متطلبات المنتج (PRD)'],
  ['التخطيط والمتطلبات', 'دراسة السوق المصري والمنافسين'],
  ['التخطيط والمتطلبات', 'خريطة رحلة المستخدم والميزات'],
  ['التصميم', 'تصميم تجربة المستخدم UX'],
  ['التصميم', 'نظام التصميم والهوية البصرية'],
  ['التصميم', 'تصميم واجهات المستخدم UI'],
  ['التصميم', 'النموذج التفاعلي Prototype'],
  ['التصميم', 'اعتماد التصميم النهائي'],
  ['التطوير', 'قاعدة البيانات والخلفية وواجهات API'],
  ['التطوير', 'تطبيق الأندرويد'],
  ['التطوير', 'تطبيق iOS / نسخة الويب'],
  ['التطوير', 'لوحة تحكم الإدارة'],
  ['التطوير', 'ربط الدفع الإلكتروني'],
  ['التطوير', 'الإشعارات والرسائل'],
  ['الاختبار والجودة', 'الاختبار الوظيفي'],
  ['الاختبار والجودة', 'اختبار الأداء والأمان'],
  ['الاختبار والجودة', 'اختبار قبول المستخدم UAT'],
  ['الاختبار والجودة', 'الفترة التجريبية Beta'],
  ['الإطلاق والتشغيل', 'سياسة الخصوصية والشروط'],
  ['الإطلاق والتشغيل', 'النشر على Google Play / App Store'],
  ['الإطلاق والتشغيل', 'الإطلاق التسويقي'],
  ['الإطلاق والتشغيل', 'خطة الدعم بعد الإطلاق'],
];

function buildInitialLocalDb(): Record<TableId, AnyRecord[]> {
  const now = new Date().toISOString();
  const deliverables: DeliverableRecord[] = [];
  INITIAL_APPS.forEach((app) => {
    DELIVERABLE_TEMPLATE.forEach(([stage, item], idx) => {
      const done4B = app.id === 'app-4b' && idx < 8;
      const inProg4B = app.id === 'app-4b' && idx >= 8 && idx < 15;
      deliverables.push({
        id: `dl-${app.id}-${idx + 1}`,
        created_at: now,
        app_id: app.id,
        stage,
        item,
        owner: done4B ? 'م/ سامح' : inProg4B ? 'قيمة تك + م/ علي QA' : null,
        start_date: null,
        end_date: null,
        received_on: done4B ? '2026-09-25' : null,
        status: done4B ? 'تم الاستلام' : inProg4B ? 'قيد التنفيذ' : 'لم يبدأ',
        acceptance: done4B ? 'اجتاز' : 'لم يُختبر',
        notes: app.id === 'app-4b' ? 'يشمل شقي 4B (العملاء + الكابتن)' : null,
      });
    });
  });

  return {
    hardware_assets: [
      { id: 'hw-1', created_at: now, asset_code: 'SRV-01', name: 'Dell PowerEdge R640 (Dual Xeon + iDRAC9)', category: 'سيرفر', serial_number: 'QTS-1169-R640', specs: '2× Xeon Platinum 8160 · 64GB ECC RAM · 2×256GB SSD + 3×1.2TB SAS · 4×1GbE LACP', ip_address: '192.168.10.10 / iDRAC 192.168.10.9', location_room: 'غرفة السيرفرات (Perla 27U U24)', assigned_to: 'م/ عماد + م/ سامح', assigned_email: 'emad@mashawer.com.eg', custody_date: '2026-09-26', purchase_cost: 96295.8, invoice_ref: 'ETA QTS #1169 + المنشاوي', status: 'يعمل بالموقع', notes: 'السيرفر الرئيسي لتطبيقات المعادي وخدمات الاختبار' },
      { id: 'hw-2', created_at: now, asset_code: 'WKS-01', name: 'HP Z440 Workstation #1 (Proxmox VE 8.x)', category: 'سيرفر', serial_number: 'QTS-1169-Z440-1', specs: 'Xeon E5-2697 v4 · 64GB ECC · 2×1TB NVMe + 4TB HDD', ip_address: '192.168.10.20', location_room: 'غرفة السيرفرات (Perla 27U U23-U24)', assigned_to: 'م/ عماد', assigned_email: 'emad@mashawer.com.eg', custody_date: '2026-09-26', invoice_ref: 'ETA QTS #1169', status: 'يعمل بالموقع', notes: 'يشغّل OPNsense المساند وخزنة النسخ الاحتياطي' },
      { id: 'hw-3', created_at: now, asset_code: 'WKS-02', name: 'HP Z440 Workstation #2', category: 'كمبيوتر PC / Workstation', serial_number: 'QTS-1169-Z440-2', specs: 'Xeon E5-2697 v4 · 16GB RAM · 3× HP 22" Monitors', ip_address: '192.168.10.21', location_room: 'مكتب 5 (غرفة التقنية)', assigned_to: 'م/ سامح + م/ أحمد عبيد', custody_date: '2026-09-26', invoice_ref: 'ETA QTS #1169', status: 'يعمل بالموقع', notes: 'محطة عمل هندسية ومراقبة بمكتب 5' },
      { id: 'hw-4', created_at: now, asset_code: 'NET-SW1', name: 'Cisco Catalyst 3850-48P PoE+ (Switch)', category: 'شبكة وسويتش / راوتر', serial_number: 'QTS-1172-C3850', specs: '48×1GbE PoE+ · Dual 715W PSU · 4×10G SFP+', ip_address: '192.168.10.2', location_room: 'Perla 27U (U26)', assigned_to: 'م/ عماد', assigned_email: 'emad@mashawer.com.eg', custody_date: '2026-09-28', purchase_cost: 11970, invoice_ref: 'ETA QTS #1172', status: 'يعمل بالموقع', notes: 'السويتش المركزي لـ VLAN 10/20/30/40/50' },
      { id: 'hw-5', created_at: now, asset_code: 'NET-GW1', name: 'TP-Link Omada ER8411 (Enterprise Router/VPN)', category: 'شبكة وسويتش / راوتر', specs: 'Dual WAN (WE ADSL 0227549801 + VF 5G) · WireGuard · SFP+ 10G', ip_address: '192.168.10.1', location_room: 'Perla 27U (U18)', assigned_to: 'م/ عماد', assigned_email: 'emad@mashawer.com.eg', status: 'يعمل بالموقع', notes: 'بوابة الإنترنت الرئيسية وWireGuard لـ 30 موظفاً عن بُعد' },
      { id: 'hw-6', created_at: now, asset_code: 'PBX-01', name: 'Grandstream UCM6304A (604A IP-PBX)', category: 'هاتف IP / سنترال', specs: '4 FXO (الخط 0225177224 على FXO-1) + 4 FXS · VLAN 30 VoIP · Wave Desktop/Mobile', ip_address: '192.168.30.1', location_room: 'Perla 27U (U19)', assigned_to: 'م/ سامح + م/ عماد', status: 'يعمل بالموقع', notes: 'تحويلات القطاعات النشطة حالياً: 100, 300, 400-401, 700-701 والخط الأرضي 0225177224' },
      { id: 'hw-7', created_at: now, asset_code: 'SEC-NVR', name: 'Hikvision DS-7616NI-I2/16P NVR 4K + 16 Cameras', category: 'كاميرا / NVR', specs: '16ch PoE (4 كاميرات صوت + 12 عادية 5MP · هارد 4TB WD Purple)', ip_address: '192.168.20.100', location_room: 'Perla 27U (U20) + المقر كاملاً', assigned_to: 'م/ سامح + م/ عماد', status: 'يعمل بالموقع', notes: 'VLAN 20 معزول بدون إنترنت مباشر' },
      { id: 'hw-8', created_at: now, asset_code: 'PC-D01', name: 'حزمة 3 أجهزة Dell + 3 شاشات HP (تكنو ستورز)', category: 'كمبيوتر PC / Workstation', specs: '3× Dell Desktop Core i5 Gen10 + 3× HP 22" Monitor', location_room: 'القاعة الكبرى / المكاتب', assigned_to: 'فريق التشغيل والكول سنتر', custody_date: '2026-06-09', purchase_cost: 39901.14, invoice_ref: 'ETA Techno Stores', status: 'عهدة موظف', notes: 'يُفصل كل جهاز لسجل مستقل عند حصر السيريالات النهائي' },
      { id: 'hw-9', created_at: now, asset_code: 'PRT-01', name: 'HP LaserJet Pro M404n Network Printer', category: 'طابعة / سكانر', specs: 'Monochrome Laser · 1GbE LAN (Gi1/0/7 · PP1-07)', ip_address: '192.168.10.45', location_room: 'مكتب 5 — م/ سامح وم/ عماد', assigned_to: 'إدارة المعادي', status: 'يعمل بالموقع', notes: 'طابعة المقر المركزية VLAN 10' },
      { id: 'hw-10', created_at: now, asset_code: 'SEC-BIO', name: 'جهاز الحضور والانصراف بالبصمة (ZKTeco)', category: 'بصمة / أمن', ip_address: '192.168.10.88:4370', location_room: 'مدخل مقر المعادي', assigned_to: 'أ/ سارة حسن (HR)', status: 'يعمل بالموقع', notes: 'مرتبط بملف الحضور اليومي للموظفين' },
    ],
    telecom_lines: [
      { id: 'tel-1', created_at: now, name: 'خط أرضي 1 (إنترنت WE ADSL على TP-Link ER8411 WAN1)', kind: 'أرضي', number: '0227549801 · 162911334@tedata.net.eg', service: 'مربوط فعلياً بـ TP-Link ER8411 WAN1 + Static Public IP معتمد (حساب WE E6248558)', provider: 'المصرية للاتصالات WE', cycle: 'شهري', amount: 500 },
      { id: 'tel-2', created_at: now, name: 'خط أرضي 2 (راكب على سنترال Grandstream 604A FXO-1)', kind: 'أرضي', number: '0225177224 · 162892788@tedata.net.eg', service: 'مربوط فعلياً بـ Grandstream 604A FXO-1 للعملاء والكباتن', provider: 'المصرية للاتصالات WE', cycle: 'شهري', amount: 250 },
      { id: 'tel-3', created_at: now, name: 'راوتر Vodafone 5G + H153-381 (WAN2 على TP-Link ER8411)', kind: 'محمول', number: 'فاتورة 748994 + باقة 5G', service: 'إنترنت عالي السرعة مدمج مع ER8411 فعلياً', provider: 'فودافون مصر', plan: 'Vodafone 5G + باقة 520', cycle: 'شهري', amount: 750 },
      { id: 'tel-4', created_at: now, name: 'خط تجميع فايبر WE L3VPN (24Mbps + 6 فروع 4Mbps)', kind: 'أرضي', number: 'TE-CAI-4B-PRI-4821', service: 'ربط مباشر مع القرية الذكية < 5ms (PO #6078927 · حساب E6248558)', provider: 'المصرية للاتصالات WE', cycle: 'ربع سنوي', amount: 90000 },
      { id: 'tel-5', created_at: now, name: 'شريحة أورنج 4G + شرائح OTP (BroadNet & Twilio)', kind: 'محمول', service: 'طوارئ الشبكة ورسائل التحقق OTP', provider: 'أورنج بيزنس / فودافون', cycle: 'شهري' },
    ],
    domains: [
      { id: 'dom-1', created_at: now, name: 'mashawer.com.eg', kind: 'دومين', provider: 'المصرية EC (م/ محمد الحلو)', start_date: '2026-08-09', cycle: 'سنوي', amount: 1254, due_date: '2027-08-09', auto_renew: false, notes: 'مطلوب التجديد لسنتين قادمتين' },
      { id: 'dom-2', created_at: now, name: 'استضافة الموقع الرئيسي Host1', kind: 'استضافة', provider: 'المصرية EC (م/ محمد الحلو)', start_date: '2026-08-11', cycle: 'سنوي', amount: 2508, due_date: '2027-08-11', auto_renew: false },
    ],
    wanted_domains: [
      { id: 'wd-1', created_at: now, name: 'mashweer.net', ext: '.net', provider: 'EC / مسجل خارجي', priority: 'عالية', status: 'محجوز', project: 'عدة تطبيقات', notes: 'مقترح تجديده مع mashawer.com.eg' },
      { id: 'wd-2', created_at: now, name: 'wikala.com.eg', ext: '.com.eg', provider: 'المصرية EC', priority: 'عالية', status: 'متاح', project: 'WIKALA', notes: 'بانتظار السجل التجاري وشهادة المنشأ (مؤجل)' },
      { id: 'wd-3', created_at: now, name: 'daro.eg', ext: '.eg', provider: 'المصرية EC', priority: 'عالية', status: 'متاح', project: 'DARO', notes: 'النطاق الرسمي لسوبر آب الزوار العرب والسياح (مؤجل)' },
    ],
    providers: [
      { id: 'prv-1', created_at: now, name: 'المصرية للاتصالات (WE Cloud & WAF)', category: 'سحابة / متاجر', site: '4B', login_url: 'https://cloud.te.eg/portal', username: 'mashweer_telecom_admin · حساب #E6248558', pwd_type: 'برايفت (الماستر)', funding: 'اشتراك ثابت', amount: 201874, cycle: 'ربع سنوي', owner: 'م/ عماد + م/ سامح', notes: 'PO #6078933 بإجمالي 807,496 ج.م/سنة + PO 1 SSL VPN (8,958 ج.م/سنة ex-VAT) + Ubuntu 19.37 Mbps (8/11)' },
      { id: 'prv-2', created_at: now, name: 'المصرية للاتصالات (WE Fiber 24Mbps + 6x4Mbps)', category: 'أخرى', site: 'عدة تطبيقات', login_url: 'https://cloud.te.eg/portal', pwd_type: 'برايفت (الماستر)', funding: 'اشتراك ثابت', amount: 90000, cycle: 'ربع سنوي', owner: 'م/ عماد + م/ أحمد محرم', notes: 'PO #6078927 بإجمالي 360,000 ج.م/سنة · حساب WE E6248558' },
      { id: 'prv-3', created_at: now, name: 'Google Cloud & Maps', category: 'خرائط', site: 'عدة تطبيقات', login_url: 'https://console.cloud.google.com', username: 'admin@mashweer.com.eg', pwd_type: 'جوجل لوجن', funding: 'حسب الاستخدام', cycle: 'حسب الاستخدام', owner: 'م/ سامح + أ/ هاني' },
      { id: 'prv-4', created_at: now, name: 'Cloudinary', category: 'وسائط', site: '4B', login_url: 'https://cloudinary.com', username: 'mashweer-cloud', pwd_type: 'برايفت (الماستر)', funding: 'رصيد مسبق', owner: 'م/ سامح' },
      { id: 'prv-5', created_at: now, name: 'BroadNet SMS', category: 'رسائل / إشعارات', site: '4B', login_url: 'https://gwe2s.broadnet.me:8443/websmpp/', username: 'mashawer (Client #219197 · SMPP 196.204.229.70:8899)', pwd_type: 'برايفت (الماستر)', funding: 'رصيد مسبق', amount: 5399.04, cycle: 'حسب الباقة', owner: 'م/ عماد + م/ سامح', notes: '20,000 SMS (10k OTP + 10k Bulk) · فاتورة ETA SA/2026/668 · InstaPay #901178292895 · Senders: 4B / Daro / Wikala / EPL / BROADNET' },
      { id: 'prv-6', created_at: now, name: 'Twilio', category: 'رسائل / إشعارات', site: 'WIKALA', login_url: 'https://console.twilio.com', pwd_type: 'برايفت (الماستر)', funding: 'رصيد مسبق', owner: 'م/ عماد + م/ سامح' },
      { id: 'prv-7', created_at: now, name: 'Fawry Enterprise', category: 'دفع', site: '4B', login_url: 'https://fawry.com', username: 'FAWRY_MERCHANT_CODE_MASHWEER', pwd_type: 'برايفت (الماستر)', funding: 'حسب الاستخدام', owner: 'أ/ هاني' },
      { id: 'prv-8', created_at: now, name: 'Supabase Cloud', category: 'قواعد بيانات', site: 'عدة تطبيقات', login_url: 'https://supabase.com/dashboard', username: 'salkyuytjvjxspxbawzg', pwd_type: 'برايفت (الماستر)', funding: 'اشتراك ثابت', owner: 'م/ سامح' },
      { id: 'prv-9', created_at: now, name: 'Zoho Mail Lite (5 حسابات)', category: 'أخرى', site: 'عدة تطبيقات', login_url: 'https://mail.zoho.com', username: 'admin@mashweer.com.eg', pwd_type: 'برايفت (الماستر)', funding: 'مجاني', owner: 'م/ عماد' },
    ],
    api_keys: [
      { id: 'api-1', created_at: now, provider: 'Google Maps', service: 'Maps / Places / Directions', site: '4B', env: 'Production', key_label: '4B_SERVER_MAPS_KEY', secret_location: 'خزنة الأسرار الإدارية / .env', billing: 'حسب الاستخدام' },
      { id: 'api-2', created_at: now, provider: 'BroadNet', service: 'OTP & Bulk SMS Gateway (20,000 SMS)', site: '4B', env: 'Production', key_label: 'BROADNET_API_KEY (Client #219197)', secret_location: 'خزنة الأسرار الإدارية', billing: 'رصيد مسبق' },
      { id: 'api-3', created_at: now, provider: 'Cloudinary', service: 'Signed Media Storage', site: '4B', env: 'Production', key_label: 'CLOUDINARY_API_SECRET', secret_location: 'خزنة الأسرار الإدارية', billing: 'رصيد مسبق' },
      { id: 'api-4', created_at: now, provider: 'Fawry', service: 'Payment & Wallet Webhook', site: '4B', env: 'Test', key_label: 'FAWRY_MERCHANT_CODE_MASHWEER', secret_location: 'خزنة الإدارة المالية', billing: 'حسب الاستخدام' },
    ],
    sites: [
      { id: 'site-1', created_at: now, name: 'راوتر وفايروول TP-Link ER8411 (رئيسي)', url: 'https://192.168.10.1', purpose: 'إدارة خط WE ADSL (0227549801) + Static Public IP + Vodafone 5G + WireGuard VPN', providers: 'مقر المعادي', pwd_type: 'برايفت (الماستر)', it_owner: 'م/ عماد' },
      { id: 'site-2', created_at: now, name: 'سنترال Grandstream UCM6304A (604A)', url: 'https://192.168.30.1:8089', purpose: 'نظام القطاعات (100 GM · 300 قانونية · 400-401 IT · 700-701 تشغيل) + Wave عبر WireGuard VLAN 30 + الخط 0225177224', providers: 'مقر المعادي', pwd_type: 'برايفت (الماستر)', it_owner: 'م/ عماد' },
      { id: 'site-3', created_at: now, name: 'بوابة WE Cloud & F5 WAF', url: 'https://cloud.te.eg/portal', purpose: 'إدارة خوادم 4B السحابية وجدار F5 WAF (حساب E6248558)', providers: 'المصرية للاتصالات WE', pwd_type: 'برايفت (الماستر)', it_owner: 'م/ عماد' },
      { id: 'site-4', created_at: now, name: 'لوحة EC للنطاقات والاستضافة', url: 'https://clients.ec.com.eg/clientarea.php', purpose: 'إدارة DNS وتجديد mashawer.com.eg', providers: 'EC Egypt', pwd_type: 'برايفت (الماستر)', it_owner: 'م/ عماد' },
      { id: 'site-5', created_at: now, name: 'لوحة Proxmox VE 8.x (Z440 #1)', url: 'https://192.168.10.20:8006', purpose: 'إدارة الأجهزة الافتراضية وOPNsense المساند وخزنة الباك أب', providers: 'مقر المعادي', pwd_type: 'برايفت (الماستر)', it_owner: 'م/ عماد' },
    ],
    payments: [
      { id: 'pay-1', created_at: now, paid_on: '2026-09-26', item: 'فاتورة QTS #1169 (سيرفر Dell R640 + جهازي HP Z440)', amount: 96295.8, method: 'تحويل بنكي', ref: 'ETA #1169' },
      { id: 'pay-2', created_at: now, paid_on: '2026-06-09', item: 'فاتورة تكنو ستورز الدقي (3 أجهزة Dell + 3 شاشات HP)', amount: 39901.14, method: 'تحويل بنكي', ref: 'ETA Techno' },
      { id: 'pay-3', created_at: now, paid_on: '2026-03-29', item: 'فاتورة رد لاين البستان (كابينة راك بيرلا 27U وأدوات الشبكة)', amount: 18550, method: 'نقدي', ref: 'ETA RedLine' },
      { id: 'pay-4', created_at: now, paid_on: '2026-09-28', item: 'فاتورة QTS #1172 (سويتش سيسكو Catalyst 3850 48P)', amount: 11970, method: 'تحويل بنكي', ref: 'ETA #1172' },
      { id: 'pay-5', created_at: now, paid_on: '2026-09-28', item: 'إذن المنشاوي البستان (هاردات SAS 1.2TB و 2TB) — بانتظار الضريبية', amount: 8510, method: 'نقدي', ref: 'إذن مؤقت #001096' },
      { id: 'pay-6', created_at: now, paid_on: '2026-09-28', item: 'فاتورة فودافون صقر قريش (راوتر H153-381 والشريحة والباقة)', amount: 3326.46, method: 'نقدي', ref: '748994' },
      { id: 'pay-7', created_at: now, paid_on: '2026-03-26', item: 'فاتورة طيبة رنين (سلم 6 درجات وكراسي وترابيزة)', amount: 2951, method: 'نقدي', ref: 'ETA Tiba' },
      { id: 'pay-8', created_at: now, paid_on: '2026-08-11', item: 'فاتورة EC (تجديد استضافة Host1 حتى أغسطس 2027)', amount: 2508, method: 'تحويل بنكي', ref: 'EC #1331' },
      { id: 'pay-9', created_at: now, paid_on: '2026-08-09', item: 'فاتورة EC (تجديد نطاق mashawer.com.eg حتى أغسطس 2027)', amount: 1254, method: 'تحويل بنكي', ref: 'EC #1325' },
      { id: 'pay-10', created_at: now, paid_on: '2026-11-27', item: 'عقد دعاية وتسويق سنوي (12 شهراً) — 4 أفراد', amount: 45000, method: 'تحويل بنكي', ref: 'عقد دعاية 12 شهر', notes: 'فريق الدعاية المكون من 4 أفراد (نشر 4B ثم WIKALA ثم DARO واستدامة عام كامل)' },
      { id: 'pay-11', created_at: now, paid_on: '2026-11-12', item: 'فاتورة BroadNet الضريبية SA/2026/668 (20,000 SMS: 10k OTP + 10k Bulk)', amount: 5399.04, method: 'InstaPay #901178292895 (5,400 ج.م في 2026-11-09 لـ CIB 100035518268)', ref: 'ETA SA/2026/668 · Client #219197', notes: 'UUID: 15XYS9GFWGF1964VCZ4ZH77M10 · Senders: 4B / Daro / Wikala / EPL / BROADNET' },
    ],
    apps: INITIAL_APPS.map((a) => ({ ...a, created_at: now })),
    deliverables,
    team: [
      { id: 'tm-1', created_at: now, app_id: 'app-4b', level: 'الإدارة العليا', title: 'مدير فرع المعادي والمسؤول الأول وCTO', person: 'م/ سامح', party: 'شركتنا', job_status: 'معيّن', reports_to: 'أ/ أبو خالد', duties: 'مدير الفرع والمسؤول الأول، الاعتماد الفني وإدارة المشروعات الرقمية والأمان والأصول التقنية' },
      { id: 'tm-2', created_at: now, app_id: 'app-4b', level: 'الإدارة العليا', title: 'مهندس البنية التحتية والشبكات (مستلم مفاتيح الوصول)', person: 'م/ عماد', party: 'استشاري', job_status: 'معيّن', reports_to: 'م/ سامح', duties: 'إدارة البنية التحتية بالمقر، TP-Link ER8411، السنترال 604A، WE، والربط الحكومي تحت إشراف م/ سامح' },
      { id: 'tm-3', created_at: now, app_id: 'app-4b', level: 'الإدارة العليا', title: 'المالك والمستثمر', person: 'أ/ أبو خالد', party: 'شركتنا', job_status: 'معيّن', duties: 'الاعتماد الاستثماري والتعاقدي والاستراتيجي العام' },
      { id: 'tm-4', created_at: now, app_id: 'app-4b', level: 'الإدارة العليا', title: 'الإدارة المالية', person: 'أ/ هاني', party: 'شركتنا', job_status: 'معيّن', reports_to: 'أ/ أبو خالد', duties: 'الإدارة المالية، فوري، الفواتير الضريبية ETA، ومطعم العجوزة' },
      { id: 'tm-5', created_at: now, app_id: 'app-4b', level: 'إدارة المنتج والمشروع', title: 'غرفة عمليات النقل', person: 'أ/ موفق و أ/ عمرو', party: 'شركتنا', job_status: 'معيّن', reports_to: 'م/ سامح', duties: 'تشغيل الأسطول، الكباتن، الكول سنتر، والتسعير' },
      { id: 'tm-6', created_at: now, app_id: 'app-4b', level: 'الهندسة والتطوير', title: 'شركة التطوير البرمجي', person: 'قيمة تك (ValueTech)', party: 'مقاول خارجي', job_status: 'معيّن', reports_to: 'م/ سامح', duties: 'تطوير تطبيقات 4B وكابتن مشاوير ووكالة ودارو ولوحات الإدارة' },
      { id: 'tm-7', created_at: now, app_id: 'app-4b', level: 'الهندسة والتطوير', title: 'مساعد تقني وبرمجيات', person: 'م/ أحمد عبيد', party: 'شركتنا', job_status: 'معيّن', reports_to: 'م/ سامح', duties: 'الدعم الهندسي المباشر وصيانة الأنظمة بالمقر تحت إشراف م/ سامح وم/ عماد' },
      { id: 'tm-8', created_at: now, app_id: 'app-4b', level: 'الجودة', title: 'ضمان الجودة (QA)', person: 'م/ علي (QA مكتب 7)', party: 'شركتنا', job_status: 'معيّن', reports_to: 'م/ سامح', duties: 'اختبار التطبيقات ومطابقة فيجما وتقارير الباجز على هواتف حقيقية' },
      { id: 'tm-9', created_at: now, app_id: 'app-4b', level: 'الأعمال والدعم', title: 'المستشار القانوني', person: 'أ/ محمد مصطفى', party: 'استشاري', job_status: 'معيّن', reports_to: 'أ/ أبو خالد', duties: 'تراخيص LTRA، حماية الملكية الفكرية، ومراجعة العقود الرسمية' },
      { id: 'tm-10', created_at: now, app_id: 'app-4b', level: 'الأعمال والدعم', title: 'الموارد البشرية (HR)', person: 'أ/ سارة حسن', party: 'شركتنا', job_status: 'معيّن', reports_to: 'م/ سامح', duties: 'شؤون الموظفين، جهاز البصمة، وعهدة الأجهزة' },
      { id: 'tm-11', created_at: now, app_id: 'app-4b', level: 'الهندسة والتطوير', title: 'قيادة مسار شق الكابتن (CompreFace & GPS LTRA)', person: 'م/ سامح', party: 'شركتنا', job_status: 'معيّن', reports_to: 'أ/ أبو خالد', duties: 'مراجعة CompreFace وGPS Integrity Test 01 وربط LTRA ضمن تطبيق 4B الموحد' },
      { id: 'tm-12', created_at: now, app_id: 'app-wikala', level: 'الإدارة العليا', title: 'إدارة المشروعات الرقمية', person: 'م/ سامح', party: 'شركتنا', job_status: 'معيّن', reports_to: 'أ/ أبو خالد', duties: 'استلام الكود والـ Keystore (التشغيل مؤجل لما بعد 4B)' },
      { id: 'tm-13', created_at: now, app_id: 'app-daro', level: 'الإدارة العليا', title: 'إدارة المشروعات الرقمية', person: 'م/ سامح', party: 'شركتنا', job_status: 'معيّن', reports_to: 'أ/ أبو خالد', duties: 'إدارة حصر عيوب Figma الـ 8 (التنفيذ مؤجل لما بعد 4B)' },
      { id: 'tm-14', created_at: now, app_id: 'app-4b', level: 'الدعاية والتسويق', title: 'مسؤول دعاية وتسويق', person: 'أ/ محمد محسن', party: 'فريق الدعاية (عقد سنوي)', job_status: 'معيّن', reports_to: 'الإدارة', duties: 'نشر أسماء التطبيقات الثلاثة (4B، WIKALA، DARO) واستدامة الدعاية لمدة عام' },
      { id: 'tm-15', created_at: now, app_id: 'app-4b', level: 'الدعاية والتسويق', title: 'مسؤول دعاية وتسويق', person: 'أ/ محمد شاكر', party: 'فريق الدعاية (عقد سنوي)', job_status: 'معيّن', reports_to: 'الإدارة', duties: 'نشر أسماء التطبيقات الثلاثة (4B، WIKALA، DARO) واستدامة الدعاية لمدة عام' },
      { id: 'tm-16', created_at: now, app_id: 'app-4b', level: 'الدعاية والتسويق', title: 'مساعد دعاية وتسويق', person: 'مساعد تسويق 1', party: 'فريق الدعاية (عقد سنوي)', job_status: 'معيّن', reports_to: 'أ/ محمد محسن', duties: 'تنفيذ ومتابعة خطط النشر الشهرية للتطبيقات الثلاثة' },
      { id: 'tm-17', created_at: now, app_id: 'app-4b', level: 'الدعاية والتسويق', title: 'مساعد دعاية وتسويق', person: 'مساعد تسويق 2', party: 'فريق الدعاية (عقد سنوي)', job_status: 'معيّن', reports_to: 'أ/ محمد شاكر', duties: 'تنفيذ ومتابعة خطط النشر الشهرية للتطبيقات الثلاثة' },
    ],
  };
}

function mergeSeedRowsById(existing: AnyRecord[], seedRows: AnyRecord[]): AnyRecord[] {
  const seedMap = new Map(seedRows.map((row) => [row.id, row]));
  const seen = new Set<string>();
  const merged = existing.map((row) => {
    seen.add(row.id);
    const canonical = seedMap.get(row.id);
    if (!canonical) return row;
    // Refresh canonical metadata while keeping user status/acceptance if modified
    return {
      ...canonical,
      ...row,
      name: canonical.name ?? row.name,
      description: canonical.description ?? row.description,
      platforms: canonical.platforms ?? row.platforms,
      specs: canonical.specs ?? row.specs,
      ip_address: canonical.ip_address ?? row.ip_address,
      location_room: canonical.location_room ?? row.location_room,
      number: canonical.number ?? row.number,
      service: canonical.service ?? row.service,
      purpose: canonical.purpose ?? row.purpose,
      notes: canonical.notes ?? row.notes,
      provider: canonical.provider ?? row.provider,
      invoice_ref: canonical.invoice_ref ?? row.invoice_ref,
      login_url: canonical.login_url ?? row.login_url,
      username: canonical.username ?? row.username,
      method: canonical.method ?? row.method,
      ref: canonical.ref ?? row.ref,
      assigned_to: canonical.assigned_to ?? row.assigned_to,
      due_date: canonical.due_date ?? row.due_date,
      amount: canonical.amount ?? row.amount,
    };
  });
  seedRows.forEach((seedRow) => {
    if (!seen.has(seedRow.id)) {
      merged.push(seedRow);
    }
  });
  return merged;
}

function ensureLatestSeedSync(): void {
  if (typeof window === 'undefined') return;
  const savedVersion = window.localStorage.getItem(SEED_VERSION_KEY);
  if (savedVersion === SEED_SYNC_VERSION) return;

  const fresh = buildInitialLocalDb();
  const rawDb = window.localStorage.getItem(LOCAL_DB_KEY);
  if (!rawDb) {
    window.localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(fresh));
  } else {
    try {
      const parsed = JSON.parse(rawDb) as Partial<Record<TableId, AnyRecord[]>>;
      const synced = {} as Record<TableId, AnyRecord[]>;
      (Object.keys(fresh) as TableId[]).forEach((tableId) => {
        let currentRows = Array.isArray(parsed[tableId]) ? parsed[tableId]! : [];
        // Consolidate legacy separate app-captain into unified app-4b (strictly 3 apps)
        if (tableId === 'apps') {
          currentRows = currentRows.filter((r) => r.id !== 'app-captain');
        } else if (tableId === 'deliverables') {
          currentRows = currentRows.filter((r) => !String(r.id || '').startsWith('dl-app-captain-'));
        } else if (tableId === 'team') {
          currentRows = currentRows.map((r) => (r.app_id === 'app-captain' ? { ...r, app_id: 'app-4b' } : r));
        }
        synced[tableId] = mergeSeedRowsById(currentRows, fresh[tableId]);
      });
      window.localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(synced));
    } catch {
      window.localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(fresh));
    }
  }

  // Sync Meshawir canonical caches (preserve user task/verification statuses while refreshing latest descriptions & due dates)
  const syncById = <T extends { id: string }>(
    key: string,
    seed: T[],
    preserveFields: Array<keyof T> = []
  ) => {
    const storageKey = MESHAWIR_CACHE_PREFIX + key;
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      window.localStorage.setItem(storageKey, JSON.stringify(seed));
      return;
    }
    try {
      const existing = JSON.parse(raw) as T[];
      if (!Array.isArray(existing) || existing.length === 0) {
        window.localStorage.setItem(storageKey, JSON.stringify(seed));
        return;
      }
      const existingMap = new Map(existing.map((item) => [item.id, item]));
      const seedIds = new Set(seed.map((s) => s.id));
      const updatedSeed = seed.map((seedItem) => {
        const prev = existingMap.get(seedItem.id);
        if (!prev) return seedItem;
        const next = { ...seedItem };
        preserveFields.forEach((field) => {
          if (prev[field] !== undefined && prev[field] !== null && prev[field] !== '') {
            next[field] = prev[field];
          }
        });
        return next;
      });
      const customRows = existing.filter((item) => !seedIds.has(item.id));
      window.localStorage.setItem(storageKey, JSON.stringify([...updatedSeed, ...customRows]));
    } catch {
      window.localStorage.setItem(storageKey, JSON.stringify(seed));
    }
  };

  syncById<RackDevice>('rack_devices', MESHAWIR_RACK_DEVICES);
  syncById<RackPort>('rack_ports', MESHAWIR_RACK_PORTS);
  syncById<ProjectTaskItem>('project_tasks', MESHAWIR_TASKS, ['status']);
  syncById<SystemInquiryItem>('system_inquiries', MESHAWIR_INQUIRIES, ['answered', 'answer']);
  syncById<VerificationMatrixItem>('verification_30', VERIFICATION_MATRIX_30, [
    'status',
    'verificationNote',
  ]);
  syncById<MarketingTopicItem>('marketing_topics', MARKETING_PENDING_TOPICS_SEED, ['status', 'notes']);
  seedJointTasksIntoTaskAssignments();

  // Refresh FloorPlan VoIP sector points & seed room phones/WAN line labels while preserving custom user rooms/devices
  try {
    const rawFloor = window.localStorage.getItem(FLOORPLAN_CACHE_KEY);
    if (rawFloor) {
      const parsedFloor = JSON.parse(rawFloor) as Partial<FloorPlanState>;
      const seedRoomById = new Map(INITIAL_MAADI_FLOORPLAN_STATE.rooms.map((r) => [r.id, r]));
      const seedDevById = new Map(INITIAL_MAADI_FLOORPLAN_STATE.devices.map((d) => [d.id, d]));
      const refreshedRooms = Array.isArray(parsedFloor.rooms)
        ? parsedFloor.rooms.map((r) => {
            const seedR = seedRoomById.get(r.id);
            if (!seedR) return r;
            return {
              ...r,
              equipment: seedR.equipment ?? r.equipment,
              occupants: seedR.occupants ?? r.occupants,
              deskPhones: seedR.deskPhones ?? r.deskPhones,
            };
          })
        : INITIAL_MAADI_FLOORPLAN_STATE.rooms;
      const refreshedDevices = Array.isArray(parsedFloor.devices)
        ? parsedFloor.devices.map((d) => (d.id === 'fp-wan-lines' && seedDevById.get(d.id) ? seedDevById.get(d.id)! : d))
        : INITIAL_MAADI_FLOORPLAN_STATE.devices;
      window.localStorage.setItem(
        FLOORPLAN_CACHE_KEY,
        JSON.stringify({
          rooms: refreshedRooms,
          cameras: Array.isArray(parsedFloor.cameras) ? parsedFloor.cameras : INITIAL_MAADI_FLOORPLAN_STATE.cameras,
          voipPoints: INITIAL_MAADI_FLOORPLAN_STATE.voipPoints,
          devices: refreshedDevices,
        })
      );
    }
  } catch {
    // Ignore malformed floorplan cache
  }

  window.localStorage.setItem(SEED_VERSION_KEY, SEED_SYNC_VERSION);
}

export function forceSyncCachesWithLatestSeed(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SEED_VERSION_KEY);
  ensureLatestSeedSync();
}

function getLocalDb(): Record<TableId, AnyRecord[]> {
  if (typeof window === 'undefined') return buildInitialLocalDb();
  ensureLatestSeedSync();
  const raw = window.localStorage.getItem(LOCAL_DB_KEY);
  if (!raw) {
    const fresh = buildInitialLocalDb();
    window.localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(fresh));
    return fresh;
  }
  try {
    const parsed = JSON.parse(raw) as Record<TableId, AnyRecord[]>;
    return parsed;
  } catch {
    const fresh = buildInitialLocalDb();
    window.localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(fresh));
    return fresh;
  }
}

export function getFullLocalSnapshot(): {
  crmDb: Record<TableId, AnyRecord[]>;
  meshawirTasks: ProjectTaskItem[];
  rackDevices: RackDevice[];
  rackPorts: RackPort[];
  verification30: VerificationMatrixItem[];
  marketingTopics: MarketingTopicItem[];
} {
  return {
    crmDb: getLocalDb(),
    meshawirTasks: readMeshawirCache<ProjectTaskItem>('project_tasks', MESHAWIR_TASKS),
    rackDevices: readMeshawirCache<RackDevice>('rack_devices', MESHAWIR_RACK_DEVICES),
    rackPorts: readMeshawirCache<RackPort>('rack_ports', MESHAWIR_RACK_PORTS),
    verification30: readMeshawirCache<VerificationMatrixItem>('verification_30', VERIFICATION_MATRIX_30),
    marketingTopics: readMeshawirCache<MarketingTopicItem>('marketing_topics', MARKETING_PENDING_TOPICS_SEED),
  };
}

function saveLocalDb(db: Record<TableId, AnyRecord[]>) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
}

export function isPasscodeUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(PASSCODE_UNLOCK_KEY) === '1';
}

export function unlockWithPasscode(code: string): boolean {
  if (code.trim() !== APP_PASSCODE) return false;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(PASSCODE_UNLOCK_KEY, '1');
  }
  return true;
}

export function lockWorkspace(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(PASSCODE_UNLOCK_KEY);
  }
}

export async function testDirectSupabaseConnection(): Promise<{
  connected: boolean;
  liveTablesCount: number;
  meshawirReady: boolean;
}> {
  try {
    const tables = await getSupabaseAvailableTables();
    if (tables) {
      const crmNames = ['telecom_lines', 'domains', 'wanted_domains', 'providers', 'api_keys', 'sites', 'payments', 'apps', 'deliverables', 'team'];
      const liveTablesCount = crmNames.filter((t) => tables.has(t)).length;
      const meshawirReady = tables.has('meshawir_rack_devices') && tables.has('project_tasks');
      return {
        connected: liveTablesCount > 0,
        liveTablesCount,
        meshawirReady,
      };
    }

    const sb = getSupabaseClient();
    const { error: crmErr } = await sb.from('apps').select('id').limit(1);
    return {
      connected: !crmErr,
      liveTablesCount: !crmErr ? 10 : 0,
      meshawirReady: false,
    };
  } catch {
    return { connected: false, liveTablesCount: 0, meshawirReady: false };
  }
}

export async function listTableRows(tableId: TableId): Promise<AnyRecord[]> {
  const localRows = getLocalDb()[tableId] || [];
  try {
    if (!(await isSupabaseTableReady(tableId))) return [...localRows];
    const sb = getSupabaseClient();
    const { data, error } = await sb.from(tableId).select('*').order('created_at');
    if (!error && Array.isArray(data) && data.length > 0) {
      const db = getLocalDb();
      db[tableId] = data as AnyRecord[];
      saveLocalDb(db);
      return data as AnyRecord[];
    }
  } catch {
    // Fallback cleanly to local seeded rows when table isn't created yet or RLS blocks anon
  }
  return [...localRows];
}

export async function listAppsRef(): Promise<Array<{ id: string; name: string }>> {
  const rows = await listTableRows('apps');
  return rows.map((a) => ({ id: a.id, name: a.name }));
}

export async function listDueRows(): Promise<DueRow[]> {
  try {
    if (await isSupabaseTableReady('v_due')) {
      const sb = getSupabaseClient();
      const { data, error } = await sb.from('v_due').select('*').order('due_date');
      if (!error && Array.isArray(data) && data.length > 0) {
        return data as DueRow[];
      }
    }
  } catch {
    // Fallback to computing due rows from local cache
  }
  const db = getLocalDb();
  const out: DueRow[] = [];
  const pushRows = (cat: string, rows: AnyRecord[]) => {
    rows.forEach((r) => {
      if (r.due_date) {
        out.push({
          cat,
          item: r.name,
          amount: r.amount ?? null,
          due_date: r.due_date,
          days_left: daysLeft(r.due_date) ?? 0,
        });
      }
    });
  };
  pushRows('الاتصالات', db.telecom_lines || []);
  pushRows('الدومينات والاستضافة', db.domains || []);
  pushRows('مزودو الخدمات', db.providers || []);
  return out.sort((a, b) => a.due_date.localeCompare(b.due_date));
}

export async function insertTableRow(tableId: TableId, payload: Record<string, any>): Promise<void> {
  const db = getLocalDb();
  const localId = `${tableId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const row = { id: localId, created_at: new Date().toISOString(), ...payload };
  db[tableId] = [...(db[tableId] || []), row];
  saveLocalDb(db);

  try {
    const sb = getSupabaseClient();
    await sb.from(tableId).insert(payload);
  } catch {
    // Saved locally even if Supabase table needs SQL unlock
  }
}

export async function updateTableRow(
  tableId: TableId,
  id: string,
  payload: Record<string, any>
): Promise<void> {
  const db = getLocalDb();
  db[tableId] = (db[tableId] || []).map((row) => (row.id === id ? { ...row, ...payload } : row));
  saveLocalDb(db);

  try {
    const sb = getSupabaseClient();
    await sb.from(tableId).update(payload).eq('id', id);
  } catch {
    // Local cache already updated
  }
}

export async function deleteTableRow(tableId: TableId, id: string): Promise<void> {
  const db = getLocalDb();
  db[tableId] = (db[tableId] || []).filter((row) => row.id !== id);
  if (tableId === 'apps') {
    db.deliverables = (db.deliverables || []).filter((d) => d.app_id !== id);
    db.team = (db.team || []).filter((t) => t.app_id !== id);
  }
  saveLocalDb(db);

  try {
    const sb = getSupabaseClient();
    await sb.from(tableId).delete().eq('id', id);
  } catch {
    // Local cache already updated
  }
}

// ---------- Meshawir Direct Supabase + Persistent Cache Helpers ----------

function readMeshawirCache<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback;
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(MESHAWIR_CACHE_PREFIX + key);
    if (!raw) {
      window.localStorage.setItem(MESHAWIR_CACHE_PREFIX + key, JSON.stringify(fallback));
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeMeshawirCache<T>(key: string, rows: T[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(MESHAWIR_CACHE_PREFIX + key, JSON.stringify(rows));
}

export async function loadRackDevices(): Promise<RackDevice[]> {
  const cached = readMeshawirCache<RackDevice>('rack_devices', MESHAWIR_RACK_DEVICES);
  try {
    if (!(await isSupabaseTableReady('meshawir_rack_devices'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('meshawir_rack_devices')
      .select('*')
      .order('u_position_start', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      writeMeshawirCache('rack_devices', data as RackDevice[]);
      return data as RackDevice[];
    }
  } catch {
    // fallback to pre-seeded Perla 27U devices
  }
  return cached;
}

export async function loadRackPorts(): Promise<RackPort[]> {
  const cached = readMeshawirCache<RackPort>('rack_ports', MESHAWIR_RACK_PORTS);
  try {
    if (!(await isSupabaseTableReady('meshawir_rack_ports'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('meshawir_rack_ports')
      .select('*')
      .order('port_number', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      writeMeshawirCache('rack_ports', data as RackPort[]);
      return data as RackPort[];
    }
  } catch {
    // fallback to pre-seeded ports
  }
  return cached;
}

export async function saveRackPortUpdate(port: RackPort): Promise<RackPort[]> {
  const current = readMeshawirCache<RackPort>('rack_ports', MESHAWIR_RACK_PORTS);
  const exists = current.some((p) => p.id === port.id);
  const next = exists ? current.map((p) => (p.id === port.id ? port : p)) : [...current, port];
  writeMeshawirCache('rack_ports', next);

  try {
    if (await isSupabaseTableReady('meshawir_rack_ports')) {
      const sb = getSupabaseClient();
      await sb.from('meshawir_rack_ports').upsert(port, { onConflict: 'id' });
    }
  } catch {
    // cached locally
  }
  return next;
}

export async function addRackDeviceItem(device: RackDevice): Promise<RackDevice[]> {
  const current = readMeshawirCache<RackDevice>('rack_devices', MESHAWIR_RACK_DEVICES);
  const next = [device, ...current].sort((a, b) => b.u_position_start - a.u_position_start);
  writeMeshawirCache('rack_devices', next);

  try {
    if (await isSupabaseTableReady('meshawir_rack_devices')) {
      const sb = getSupabaseClient();
      await sb.from('meshawir_rack_devices').upsert(device, { onConflict: 'id' });
    }
  } catch {
    // cached locally
  }
  return next;
}

export async function saveRackDeviceUpdate(device: RackDevice): Promise<RackDevice[]> {
  const current = readMeshawirCache<RackDevice>('rack_devices', MESHAWIR_RACK_DEVICES);
  const exists = current.some((d) => d.id === device.id);
  const next = (exists ? current.map((d) => (d.id === device.id ? device : d)) : [device, ...current]).sort(
    (a, b) => b.u_position_start - a.u_position_start
  );
  writeMeshawirCache('rack_devices', next);

  try {
    if (await isSupabaseTableReady('meshawir_rack_devices')) {
      const sb = getSupabaseClient();
      await sb.from('meshawir_rack_devices').upsert(device, { onConflict: 'id' });
    }
  } catch {
    // cached locally
  }
  return next;
}

function mergeTaskDueDates(rows: ProjectTaskItem[]): ProjectTaskItem[] {
  const seedDueById = new Map(MESHAWIR_TASKS.map((t) => [t.id, t.due_date]));
  return rows.map((t) => ({
    ...t,
    due_date: t.due_date || seedDueById.get(t.id),
  }));
}

export async function loadMeshawirTasks(): Promise<ProjectTaskItem[]> {
  const cached = mergeTaskDueDates(readMeshawirCache<ProjectTaskItem>('project_tasks', MESHAWIR_TASKS));
  try {
    if (!(await isSupabaseTableReady('project_tasks'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('project_tasks')
      .select('*')
      .order('task_number', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      const merged = mergeTaskDueDates(data as ProjectTaskItem[]);
      writeMeshawirCache('project_tasks', merged);
      return merged;
    }
  } catch {
    // fallback
  }
  return cached;
}

export async function updateMeshawirTaskStatus(id: string, status: string): Promise<ProjectTaskItem[]> {
  const current = readMeshawirCache<ProjectTaskItem>('project_tasks', MESHAWIR_TASKS);
  const next = current.map((t) => (t.id === id ? { ...t, status } : t));
  writeMeshawirCache('project_tasks', next);

  try {
    if (await isSupabaseTableReady('project_tasks')) {
      const sb = getSupabaseClient();
      await sb.from('project_tasks').update({ status }).eq('id', id);
    }
  } catch {
    // cached locally
  }
  return next;
}

export async function loadSystemInquiries(): Promise<SystemInquiryItem[]> {
  const cached = readMeshawirCache<SystemInquiryItem>('system_inquiries', MESHAWIR_INQUIRIES);
  try {
    if (!(await isSupabaseTableReady('system_inquiries'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb.from('system_inquiries').select('*').order('id');
    if (!error && Array.isArray(data) && data.length > 0) {
      writeMeshawirCache('system_inquiries', data as SystemInquiryItem[]);
      return data as SystemInquiryItem[];
    }
  } catch {
    // fallback
  }
  return cached;
}

export async function answerSystemInquiry(id: string, answer: string): Promise<SystemInquiryItem[]> {
  const current = readMeshawirCache<SystemInquiryItem>('system_inquiries', MESHAWIR_INQUIRIES);
  const next = current.map((q) => (q.id === id ? { ...q, answered: true, answer } : q));
  writeMeshawirCache('system_inquiries', next);

  try {
    if (await isSupabaseTableReady('system_inquiries')) {
      const sb = getSupabaseClient();
      await sb.from('system_inquiries').update({ answered: true, answer }).eq('id', id);
    }
  } catch {
    // cached locally
  }
  return next;
}

export async function loadVerificationMatrix(): Promise<VerificationMatrixItem[]> {
  const cached = readMeshawirCache<VerificationMatrixItem>('verification_30', VERIFICATION_MATRIX_30);
  try {
    if (!(await isSupabaseTableReady('meshawir_verification_checks'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('meshawir_verification_checks')
      .select('*')
      .order('num', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped: VerificationMatrixItem[] = data.map((row: any) => ({
        id: row.id,
        num: Number(row.num),
        category: row.category,
        title: row.title,
        status: row.status as KnowledgeStatus,
        contextNote: row.context_note ?? row.contextNote ?? '',
        verificationNote: row.verification_note ?? row.verificationNote ?? '',
      }));
      writeMeshawirCache('verification_30', mapped);
      return mapped;
    }
  } catch {
    // fallback to seeded 30-point verification matrix
  }
  return cached;
}

export async function updateVerificationItem(
  id: string,
  status: KnowledgeStatus,
  verificationNote?: string
): Promise<VerificationMatrixItem[]> {
  const current = readMeshawirCache<VerificationMatrixItem>('verification_30', VERIFICATION_MATRIX_30);
  const next = current.map((v) =>
    v.id === id
      ? {
          ...v,
          status,
          verificationNote: verificationNote !== undefined ? verificationNote : v.verificationNote,
        }
      : v
  );
  writeMeshawirCache('verification_30', next);

  const target = next.find((v) => v.id === id);
  if (target) {
    try {
      if (await isSupabaseTableReady('meshawir_verification_checks')) {
        const sb = getSupabaseClient();
        await sb.from('meshawir_verification_checks').upsert(
          {
            id: target.id,
            num: target.num,
            category: target.category,
            title: target.title,
            status: target.status,
            context_note: target.contextNote,
            verification_note: target.verificationNote,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      }
    } catch {
      // cached locally
    }
  }
  return next;
}

export async function loadMarketingTopics(): Promise<MarketingTopicItem[]> {
  const cached = readMeshawirCache<MarketingTopicItem>(
    'marketing_topics',
    MARKETING_PENDING_TOPICS_SEED
  ).filter((t) => !String(t.id || '').startsWith('mkt-prog-') && Number(t.topicNumber) >= 0);
  try {
    if (!(await isSupabaseTableReady('marketing_topics'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('marketing_topics')
      .select('*')
      .gte('topic_number', 0)
      .order('topic_number', { ascending: true });
    if (!error && Array.isArray(data)) {
      const mapped: MarketingTopicItem[] = data
        .filter((row: any) => !String(row.id || '').startsWith('mkt-prog-'))
        .map((row: any) => ({
          id: row.id,
          topicNumber: Number(row.topic_number),
          title: row.title,
          targetApp: row.target_app,
          rolloutMonth: row.rollout_month,
          owner: row.owner,
          status: row.status as MarketingTopicItem['status'],
          notes: row.notes || '',
        }));
      if (mapped.length > 0) {
        writeMeshawirCache('marketing_topics', mapped);
        return mapped;
      }
    }
  } catch {
    // fallback cleanly
  }
  return cached;
}

export async function saveMarketingTopic(topic: MarketingTopicItem): Promise<MarketingTopicItem[]> {
  const current = readMeshawirCache<MarketingTopicItem>(
    'marketing_topics',
    MARKETING_PENDING_TOPICS_SEED
  ).filter((t) => !String(t.id || '').startsWith('mkt-prog-'));
  const exists = current.some((t) => t.id === topic.id);
  const next = (exists ? current.map((t) => (t.id === topic.id ? topic : t)) : [...current, topic]).sort(
    (a, b) => a.topicNumber - b.topicNumber
  );
  writeMeshawirCache('marketing_topics', next);

  try {
    if (await isSupabaseTableReady('marketing_topics')) {
      const sb = getSupabaseClient();
      await sb.from('marketing_topics').upsert(
        {
          id: topic.id,
          topic_number: topic.topicNumber,
          title: topic.title,
          target_app: topic.targetApp,
          rollout_month: topic.rolloutMonth,
          owner: topic.owner,
          status: topic.status,
          notes: topic.notes,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    }
  } catch {
    // cached locally
  }
  return next;
}

export const MARKETING_APP_PROGRESS_SEED: MarketingAppProgressRecord[] = [
  {
    id: 'mkt-prog-4b',
    appCode: '4B',
    appName: '4B الموحد (العملاء + الكابتن)',
    currentStage: 'تجهيز حملة الإطلاق والهوية البصرية',
    progressPct: 35,
    publishedCount: 12,
    activeChannels: 'Facebook · Instagram · TikTok · Google Ads',
    leadsCount: 0,
    updatedBy: 'أ/ محمد محسن',
    notes: 'الأولوية الأولى في الإطلاق (ديسمبر): فيديوهات توعوية للعملاء وحملة استقطاب الكباتن.',
    updatedAt: '2026-11-28T09:00:00.000Z',
  },
  {
    id: 'mkt-prog-wikala',
    appCode: 'WIKALA',
    appName: 'WIKALA (وكالة — السوق الإلكتروني)',
    currentStage: 'تحضير المواد التعريفية قبل الإطلاق',
    progressPct: 15,
    publishedCount: 4,
    activeChannels: 'Facebook · Instagram · LinkedIn',
    leadsCount: 0,
    updatedBy: 'أ/ محمد محسن',
    notes: 'تهيئة الهوية الإعلامية وحملة استقطاب التجار الموثقين بالتوازي مع خطة يناير.',
    updatedAt: '2026-11-28T09:00:00.000Z',
  },
  {
    id: 'mkt-prog-daro',
    appCode: 'DARO',
    appName: 'DARO (دارو — سوبر آب الزوار والسياح)',
    currentStage: 'بناء الرسائل الترويجية للسياحة والسفر',
    progressPct: 10,
    publishedCount: 2,
    activeChannels: 'Instagram · YouTube · Snap · Google Search',
    leadsCount: 0,
    updatedBy: 'أ/ محمد محسن',
    notes: 'استهداف الزوار العرب والسياح بمحتوى متعدد اللغات وفق خطة فبراير.',
    updatedAt: '2026-11-28T09:00:00.000Z',
  },
];

function serializeMarketingProgressRow(record: MarketingAppProgressRecord) {
  const topicNum =
    record.id === 'mkt-prog-4b' ? -1 : record.id === 'mkt-prog-wikala' ? -2 : -3;
  return {
    id: record.id,
    topic_number: topicNum,
    title: `__PROGRESS__${record.appCode}`,
    target_app: record.appCode,
    rollout_month: 'تقرير مباشر',
    owner: record.updatedBy || 'أ/ محمد محسن',
    status: 'جاري التجهيز',
    notes: JSON.stringify(record),
    updated_at: record.updatedAt || new Date().toISOString(),
  };
}

export function getMarketingAppProgressLocal(): MarketingAppProgressRecord[] {
  if (typeof window === 'undefined') return MARKETING_APP_PROGRESS_SEED;
  try {
    const raw = window.localStorage.getItem(MARKETING_APP_PROGRESS_CACHE_KEY);
    if (!raw) {
      window.localStorage.setItem(
        MARKETING_APP_PROGRESS_CACHE_KEY,
        JSON.stringify(MARKETING_APP_PROGRESS_SEED)
      );
      return MARKETING_APP_PROGRESS_SEED;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as MarketingAppProgressRecord[])
      : MARKETING_APP_PROGRESS_SEED;
  } catch {
    return MARKETING_APP_PROGRESS_SEED;
  }
}

export async function loadMarketingAppProgress(): Promise<MarketingAppProgressRecord[]> {
  const local = getMarketingAppProgressLocal();
  try {
    if (!(await isSupabaseTableReady('marketing_topics'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('marketing_topics')
      .select('*')
      .like('id', 'mkt-prog-%');
    if (!error && Array.isArray(data) && data.length > 0) {
      const byId = new Map<string, MarketingAppProgressRecord>();
      local.forEach((item) => byId.set(item.id, item));
      data.forEach((row: any) => {
        try {
          const parsed = JSON.parse(String(row.notes || '{}')) as Partial<MarketingAppProgressRecord>;
          const seed = MARKETING_APP_PROGRESS_SEED.find((s) => s.id === row.id);
          if (parsed && parsed.appCode) {
            byId.set(row.id, {
              ...(seed || local[0]),
              ...parsed,
              id: row.id,
            } as MarketingAppProgressRecord);
          }
        } catch {
          // ignore malformed JSON row
        }
      });
      const ordered = MARKETING_APP_PROGRESS_SEED.map((seed) => byId.get(seed.id) || seed);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(MARKETING_APP_PROGRESS_CACHE_KEY, JSON.stringify(ordered));
      }
      return ordered;
    }
  } catch {
    // fallback cleanly to local cache
  }
  return local;
}

export async function saveMarketingAppProgress(
  record: MarketingAppProgressRecord
): Promise<MarketingAppProgressRecord[]> {
  const current = getMarketingAppProgressLocal();
  const now = new Date().toISOString();
  const nextRecord: MarketingAppProgressRecord = { ...record, updatedAt: now };
  const exists = current.some((r) => r.id === record.id);
  const next = exists
    ? current.map((r) => (r.id === record.id ? nextRecord : r))
    : [...current, nextRecord];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MARKETING_APP_PROGRESS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('marketing_topics')) {
      const sb = getSupabaseClient();
      await sb
        .from('marketing_topics')
        .upsert(serializeMarketingProgressRow(nextRecord), { onConflict: 'id' });
    }
  } catch {
    // Saved locally even if offline
  }
  return next;
}

function mergeRoomDefaults(rooms: FloorPlanRoom[]): FloorPlanRoom[] {
  const seedById = new Map(INITIAL_MAADI_FLOORPLAN_STATE.rooms.map((r) => [r.id, r]));
  return rooms.map((room) => {
    const seed = seedById.get(room.id);
    return {
      ...room,
      occupants: Array.isArray(room.occupants) ? room.occupants : seed?.occupants || [],
      wallJacks: Array.isArray(room.wallJacks) ? room.wallJacks : seed?.wallJacks || [],
      deskPhones: Array.isArray(room.deskPhones) ? room.deskPhones : seed?.deskPhones || [],
    };
  });
}

export async function loadFloorPlanState(): Promise<FloorPlanState> {
  let cached: FloorPlanState = INITIAL_MAADI_FLOORPLAN_STATE;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(FLOORPLAN_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FloorPlanState>;
        if (parsed && Array.isArray(parsed.rooms) && parsed.rooms.length > 0) {
          cached = {
            rooms: mergeRoomDefaults(parsed.rooms),
            cameras: Array.isArray(parsed.cameras) ? parsed.cameras : INITIAL_MAADI_FLOORPLAN_STATE.cameras,
            voipPoints: Array.isArray(parsed.voipPoints) ? parsed.voipPoints : INITIAL_MAADI_FLOORPLAN_STATE.voipPoints,
            devices: Array.isArray(parsed.devices) ? parsed.devices : INITIAL_MAADI_FLOORPLAN_STATE.devices,
          };
        }
      }
    } catch {
      cached = INITIAL_MAADI_FLOORPLAN_STATE;
    }
  }

  try {
    if (await isSupabaseTableReady('meshawir_floorplan_state')) {
      const sb = getSupabaseClient();
      const { data, error } = await sb
        .from('meshawir_floorplan_state')
        .select('state_json')
        .eq('id', 'maadi-hq')
        .maybeSingle();
      if (!error && data && (data as any).state_json) {
        const remote = (data as any).state_json as FloorPlanState;
        if (remote && Array.isArray(remote.rooms) && remote.rooms.length > 0) {
          const normalized = { ...remote, rooms: mergeRoomDefaults(remote.rooms) };
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(FLOORPLAN_CACHE_KEY, JSON.stringify(normalized));
          }
          return normalized;
        }
      }
    }
  } catch {
    // Use local cache cleanly when table is absent
  }

  return cached;
}

export async function saveFloorPlanState(state: FloorPlanState): Promise<FloorPlanState> {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FLOORPLAN_CACHE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  try {
    if (await isSupabaseTableReady('meshawir_floorplan_state')) {
      const sb = getSupabaseClient();
      await sb.from('meshawir_floorplan_state').upsert(
        {
          id: 'maadi-hq',
          state_json: state,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    }
  } catch {
    // Local cache already persisted
  }

  return state;
}

export function resetFloorPlanStateLocal(): FloorPlanState {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(FLOORPLAN_CACHE_KEY);
  }
  return INITIAL_MAADI_FLOORPLAN_STATE;
}

// ---------- 100 Discovery Questions Persistence ----------

function parseQuestionMetadata(
  selectedOption: string,
  customAnswer: string,
  saved?: Partial<Question100Item>
): Pick<Question100Item, 'selectedOptions' | 'resolutionStatus' | 'assignedTo' | 'answered'> {
  const selectedOptions = Array.isArray(saved?.selectedOptions)
    ? saved!.selectedOptions.filter(Boolean)
    : selectedOption
        .split(' | ')
        .map((s) => s.trim())
        .filter((s) => s && !s.startsWith('[قرار:'));

  let resolutionStatus: Question100Item['resolutionStatus'] = saved?.resolutionStatus;
  let assignedTo = saved?.assignedTo || '';

  if (!resolutionStatus) {
    if (selectedOption.includes('[قرار: تم الإلغاء / معلومة خاطئة]')) {
      resolutionStatus = 'cancelled';
    } else if (selectedOption.includes('[قرار: سوف يتم التأجيل]')) {
      resolutionStatus = 'postponed';
    } else if (selectedOption.includes('[قرار: السؤال خاطئ]')) {
      resolutionStatus = 'invalid_question';
    } else if (selectedOption.includes('[قرار: توجيه إلى:')) {
      resolutionStatus = 'assigned';
      const m = selectedOption.match(/\[قرار: توجيه إلى:\s*([^\]]+)\]/);
      if (m) assignedTo = m[1].trim();
    } else if (selectedOptions.length > 0 || customAnswer.trim()) {
      resolutionStatus = 'answered';
    } else {
      resolutionStatus = 'pending';
    }
  }

  const answered =
    resolutionStatus !== 'pending' ||
    selectedOptions.length > 0 ||
    Boolean(selectedOption.trim()) ||
    Boolean(customAnswer.trim());

  return { selectedOptions, resolutionStatus, assignedTo, answered };
}

function mergeQuestions100(stored: Partial<Question100Item>[]): Question100Item[] {
  const byId = new Map(stored.map((q) => [q.id, q]));
  return QUESTIONS_100_SEED.map((seed) => {
    const saved = byId.get(seed.id);
    if (!saved) return seed;
    const selectedOption = typeof saved.selectedOption === 'string' ? saved.selectedOption : '';
    const customAnswer = typeof saved.customAnswer === 'string' ? saved.customAnswer : '';
    const meta = parseQuestionMetadata(selectedOption, customAnswer, saved);
    return {
      ...seed,
      number: seed.num,
      selectedOption,
      customAnswer,
      ...meta,
      updated_at: saved.updated_at,
    };
  });
}

export function getQuestions100Local(): Question100Item[] {
  if (typeof window === 'undefined') return QUESTIONS_100_SEED;
  try {
    const raw = window.localStorage.getItem(QUESTIONS_100_CACHE_KEY);
    if (!raw) return QUESTIONS_100_SEED;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? mergeQuestions100(parsed) : QUESTIONS_100_SEED;
  } catch {
    return QUESTIONS_100_SEED;
  }
}

export async function loadQuestions100(): Promise<Question100Item[]> {
  const local = getQuestions100Local();
  try {
    if (!(await isSupabaseTableReady('dashboard_questions'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('dashboard_questions')
      .select('*')
      .order('question_number', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map((row: any) => ({
        id: row.id,
        selectedOption: row.selected_option || '',
        customAnswer: row.custom_answer || '',
        updated_at: row.updated_at,
      }));
      const merged = mergeQuestions100(mapped);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(QUESTIONS_100_CACHE_KEY, JSON.stringify(merged));
      }
      return merged;
    }
  } catch {
    // Fallback to local
  }
  return local;
}

export async function saveQuestion100Answer(
  id: string,
  selectedOption: string,
  customAnswer: string,
  opts?: {
    selectedOptions?: string[];
    resolutionStatus?: Question100Item['resolutionStatus'];
    assignedTo?: string;
  }
): Promise<Question100Item[]> {
  const current = getQuestions100Local();
  const now = new Date().toISOString();

  let finalSelectedOption = selectedOption;
  const multi = opts?.selectedOptions;
  if (opts?.resolutionStatus === 'cancelled') {
    finalSelectedOption = '[قرار: تم الإلغاء / معلومة خاطئة]';
  } else if (opts?.resolutionStatus === 'postponed') {
    finalSelectedOption = '[قرار: سوف يتم التأجيل]';
  } else if (opts?.resolutionStatus === 'invalid_question') {
    finalSelectedOption = '[قرار: السؤال خاطئ]';
  } else if (opts?.resolutionStatus === 'assigned' && opts.assignedTo) {
    finalSelectedOption = `[قرار: توجيه إلى: ${opts.assignedTo}]`;
  } else if (Array.isArray(multi)) {
    finalSelectedOption = multi.join(' | ');
  }

  const finalStatus: Question100Item['resolutionStatus'] =
    opts?.resolutionStatus ||
    (finalSelectedOption.trim() || customAnswer.trim() ? 'answered' : 'pending');

  const answered = finalStatus !== 'pending';
  const next = current.map((q) =>
    q.id === id
      ? {
          ...q,
          selectedOption: finalSelectedOption,
          selectedOptions: Array.isArray(multi)
            ? multi
            : finalStatus === 'answered'
              ? finalSelectedOption
                  .split(' | ')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [],
          customAnswer,
          resolutionStatus: finalStatus,
          assignedTo: opts?.assignedTo ?? (finalStatus === 'assigned' ? q.assignedTo : ''),
          answered,
          updated_at: now,
        }
      : q
  );
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(QUESTIONS_100_CACHE_KEY, JSON.stringify(next));
  }
  const target = next.find((q) => q.id === id);
  if (target) {
    try {
      if (await isSupabaseTableReady('dashboard_questions')) {
        const sb = getSupabaseClient();
        await sb.from('dashboard_questions').upsert(
          {
            id: target.id,
            question_number: target.num,
            category: target.category,
            question: target.question,
            options: target.options,
            suggested_option: target.suggestedOption,
            selected_option: target.selectedOption,
            custom_answer: target.customAnswer,
            answered: target.answered,
            updated_at: now,
          },
          { onConflict: 'id' }
        );
      }
    } catch {
      // Saved locally
    }
  }
  return next;
}

export async function applySuggestedAnswersForUnanswered(): Promise<Question100Item[]> {
  const current = getQuestions100Local();
  const now = new Date().toISOString();
  const next = current.map((q) =>
    q.selectedOption || q.customAnswer.trim()
      ? { ...q, answered: true }
      : { ...q, selectedOption: q.suggestedOption, answered: true, updated_at: now }
  );
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(QUESTIONS_100_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('dashboard_questions')) {
      const sb = getSupabaseClient();
      await sb.from('dashboard_questions').upsert(
        next.map((q) => ({
          id: q.id,
          question_number: q.num,
          category: q.category,
          question: q.question,
          options: q.options,
          suggested_option: q.suggestedOption,
          selected_option: q.selectedOption,
          custom_answer: q.customAnswer,
          answered: q.answered,
          updated_at: q.updated_at || now,
        })),
        { onConflict: 'id' }
      );
    }
  } catch {
    // Saved locally
  }
  return next;
}

export async function getQuestionsSyncStatus(): Promise<{
  tableReady: boolean;
  remoteCount: number;
  remoteAnsweredCount: number;
}> {
  try {
    resetSupabaseSchemaCache();
    const ready = await isSupabaseTableReady('dashboard_questions');
    if (!ready) {
      return { tableReady: false, remoteCount: 0, remoteAnsweredCount: 0 };
    }
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('dashboard_questions')
      .select('id, answered');
    if (error || !Array.isArray(data)) {
      return { tableReady: false, remoteCount: 0, remoteAnsweredCount: 0 };
    }
    return {
      tableReady: true,
      remoteCount: data.length,
      remoteAnsweredCount: data.filter((r: any) => Boolean(r.answered)).length,
    };
  } catch {
    return { tableReady: false, remoteCount: 0, remoteAnsweredCount: 0 };
  }
}

export async function syncAllQuestionsToSupabase(): Promise<{
  synced: boolean;
  remoteCount: number;
  remoteAnsweredCount: number;
  message: string;
}> {
  const local = getQuestions100Local();
  try {
    resetSupabaseSchemaCache();
    const ready = await isSupabaseTableReady('dashboard_questions');
    if (!ready) {
      return {
        synced: false,
        remoteCount: 0,
        remoteAnsweredCount: 0,
        message:
          'جدول dashboard_questions غير منشأ في Supabase بعد (HTTP 404). افتح الإعدادات ← انسخ SQL المحدث ونفذه في Supabase SQL Editor ثم أعد المحاولة.',
      };
    }
    const sb = getSupabaseClient();
    const now = new Date().toISOString();
    const payload = local.map((q) => ({
      id: q.id,
      question_number: q.num,
      category: q.category,
      question: q.question,
      options: q.options,
      suggested_option: q.suggestedOption,
      selected_option: q.selectedOption,
      custom_answer: q.customAnswer,
      answered: q.answered,
      updated_at: q.updated_at || now,
    }));
    const { error } = await sb
      .from('dashboard_questions')
      .upsert(payload, { onConflict: 'id' });
    if (error) {
      return {
        synced: false,
        remoteCount: 0,
        remoteAnsweredCount: 0,
        message: `تعذر الرفع إلى Supabase: ${error.message}`,
      };
    }
    const status = await getQuestionsSyncStatus();
    return {
      synced: true,
      remoteCount: status.remoteCount,
      remoteAnsweredCount: status.remoteAnsweredCount,
      message: `تمت مزامنة ${status.remoteAnsweredCount} إجابة من أصل ${status.remoteCount} سؤالاً في Supabase بنجاح.`,
    };
  } catch (err: any) {
    return {
      synced: false,
      remoteCount: 0,
      remoteAnsweredCount: 0,
      message: err?.message || 'حدث خطأ أثناء الاتصال بـ Supabase.',
    };
  }
}

// ---------- Task Assignment & Notifications Persistence ----------

function resolveJointTaskCollaborator(jt: JointTaskItem): {
  assigneeUserId: string;
  assigneeName: string;
} {
  const owner = jt.owner || '';
  if (owner.includes('أبو خالد')) {
    return { assigneeUserId: 'acc-user10', assigneeName: 'أ/ فهد (أبو خالد) — المالك والمستثمر' };
  }
  if (owner.includes('هاني')) {
    return { assigneeUserId: 'acc-user9', assigneeName: 'أ/ هاني — المدير المالي (CFO)' };
  }
  if (owner.includes('عماد')) {
    return { assigneeUserId: 'acc-user6', assigneeName: 'م/ عماد — البنية التحتية والـ IT' };
  }
  if (owner.includes('عبيد')) {
    return { assigneeUserId: 'acc-user7', assigneeName: 'م/ أحمد عبيد — الدعم الفني والـ IT' };
  }
  if (owner.includes('موفق')) {
    return { assigneeUserId: 'acc-user13', assigneeName: 'أ/ موفق — قيادة التشغيل والكول سنتر (4B)' };
  }
  if (owner.includes('عمرو')) {
    return { assigneeUserId: 'acc-user8', assigneeName: 'أ/ عمرو — التشغيل والأسطول (4B)' };
  }
  if (owner.includes('محمد مصطفى') || owner.includes('المحامي')) {
    return { assigneeUserId: 'acc-user18', assigneeName: 'أ/ محمد مصطفى — المستشار القانوني والتراخيص' };
  }
  if (owner.includes('علي QA')) {
    return { assigneeUserId: 'acc-user5', assigneeName: 'م/ علي QA — الجودة والاختبارات (مكتب 7)' };
  }
  if (owner.includes('أشرف')) {
    return { assigneeUserId: 'acc-user17', assigneeName: 'أ/ أشرف — المتابعة التنفيذية والعمليات' };
  }
  if (jt.id <= 46 || jt.id >= 104) {
    return { assigneeUserId: 'acc-user6', assigneeName: 'م/ عماد — البنية التحتية والـ IT' };
  }
  return { assigneeUserId: 'acc-admin', assigneeName: 'م/ سامح — مدير فرع المعادي وCTO' };
}

function mapJointStatusToAssignmentStatus(
  st: JointTaskItem['status']
): TaskAssignmentRecord['status'] {
  if (st === 'تم') return 'مكتمل';
  if (st === 'جاري التنفيذ') return 'قيد التنفيذ';
  return 'مُرسل';
}

export function seedJointTasksIntoTaskAssignments(): TaskAssignmentRecord[] {
  if (typeof window === 'undefined') return [];
  let existing: TaskAssignmentRecord[] = [];
  try {
    const raw = window.localStorage.getItem(TASK_ASSIGNMENTS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed as TaskAssignmentRecord[];
    }
  } catch {
    existing = [];
  }

  const byId = new Map(existing.map((t) => [t.id, t]));
  const baseDate = '2026-11-28T08:00:00.000Z';

  JOINT_TASKS_DATA.forEach((jt) => {
    const id = `joint-${jt.id}`;
    const prev = byId.get(id);
    const collaborator = resolveJointTaskCollaborator(jt);
    if (prev) {
      byId.set(id, {
        ...prev,
        assigneeUserId: collaborator.assigneeUserId,
        assigneeName: collaborator.assigneeName,
      });
    } else {
      byId.set(id, {
        id,
        sourceRegistryId: jt.id,
        taskTitle: jt.title,
        category: jt.section,
        assigneeUserId: collaborator.assigneeUserId,
        assigneeName: collaborator.assigneeName,
        assignedBy: 'م/ سامح — مدير فرع المعادي وCTO',
        priority: jt.status === 'لم يتم' ? 'عالية' : 'متوسطة',
        status: mapJointStatusToAssignmentStatus(jt.status),
        notificationNote: `مهمة مشتركة (${jt.section}) — المسؤول: ${jt.owner}`,
        createdAt: baseDate,
        updatedAt: baseDate,
      });
    }
  });

  const merged = Array.from(byId.values());
  try {
    window.localStorage.setItem(TASK_ASSIGNMENTS_CACHE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota issues
  }
  return merged;
}

export function getTaskAssignmentsLocal(): TaskAssignmentRecord[] {
  if (typeof window === 'undefined') return [];
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(TASK_ASSIGNMENTS_CACHE_KEY);
    if (!raw) return seedJointTasksIntoTaskAssignments();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.some((t: any) => String(t?.id || '').startsWith('joint-'))) {
      return seedJointTasksIntoTaskAssignments();
    }
    return parsed as TaskAssignmentRecord[];
  } catch {
    return seedJointTasksIntoTaskAssignments();
  }
}

export async function loadTaskAssignments(): Promise<TaskAssignmentRecord[]> {
  const local = getTaskAssignmentsLocal();
  try {
    if (!(await isSupabaseTableReady('task_assignments'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('task_assignments')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped: TaskAssignmentRecord[] = data.map((row: any) => ({
        id: row.id,
        sourceRegistryId: row.source_registry_id != null ? Number(row.source_registry_id) : undefined,
        taskTitle: row.task_title,
        category: row.category || '',
        assigneeUserId: row.assignee_user_id,
        assigneeName: row.assignee_name,
        assignedBy: row.assigned_by || 'م/ سامح',
        priority: row.priority || 'عالية',
        status: row.status || 'مُرسل',
        notificationNote: row.notification_note || '',
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
      const byId = new Map(local.map((t) => [t.id, t]));
      mapped.forEach((m) => byId.set(m.id, m));
      const combined = Array.from(byId.values());
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(TASK_ASSIGNMENTS_CACHE_KEY, JSON.stringify(combined));
      }
      return combined;
    }
  } catch {
    // Fallback cleanly
  }
  return local;
}

export async function saveTaskAssignmentsBatch(
  items: TaskAssignmentRecord[]
): Promise<TaskAssignmentRecord[]> {
  const current = getTaskAssignmentsLocal();
  const byId = new Map(current.map((t) => [t.id, t]));
  items.forEach((item) => byId.set(item.id, item));
  const next = Array.from(byId.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TASK_ASSIGNMENTS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('task_assignments')) {
      const sb = getSupabaseClient();
      await sb.from('task_assignments').upsert(
        items.map((item) => ({
          id: item.id,
          source_registry_id: item.sourceRegistryId ?? null,
          task_title: item.taskTitle,
          category: item.category,
          assignee_user_id: item.assigneeUserId,
          assignee_name: item.assigneeName,
          assigned_by: item.assignedBy,
          priority: item.priority,
          status: item.status,
          notification_note: item.notificationNote,
          created_at: item.createdAt,
          updated_at: item.updatedAt || new Date().toISOString(),
        })),
        { onConflict: 'id' }
      );
    }
  } catch {
    // Saved locally
  }
  return next;
}

export async function updateTaskAssignmentStatus(
  id: string,
  status: TaskAssignmentRecord['status']
): Promise<TaskAssignmentRecord[]> {
  const current = getTaskAssignmentsLocal();
  const now = new Date().toISOString();
  const next = current.map((t) => (t.id === id ? { ...t, status, updatedAt: now } : t));
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TASK_ASSIGNMENTS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('task_assignments')) {
      const sb = getSupabaseClient();
      await sb
        .from('task_assignments')
        .update({
          status,
          updated_at: now,
        })
        .eq('id', id);
    }
  } catch {
    // Saved locally
  }
  return next;
}

export async function deleteTaskAssignment(id: string): Promise<TaskAssignmentRecord[]> {
  const next = getTaskAssignmentsLocal().filter((t) => t.id !== id);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TASK_ASSIGNMENTS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('task_assignments')) {
      const sb = getSupabaseClient();
      await sb.from('task_assignments').delete().eq('id', id);
    }
  } catch {
    // Local delete succeeded
  }
  return next;
}

// ---------- Inter-Departmental Approvals Workflow (شركة جوه شركة) ----------

export const APPROVAL_REQUESTS_SEED: ApprovalRequestRecord[] = [
  {
    id: 'apr-001',
    requestCode: 'REQ-2026-001',
    businessUnit: 'الدعاية والتسويق',
    requestType: 'ميزانية / مصروف',
    title: 'اعتماد الدفعة الربع سنوية لحملة إطلاق 4B الموحد (Q1)',
    description: 'تمويل الحملة الإعلانية الممولة وتغطية أنشطة فريق الدعاية (4 أفراد) لإطلاق شق العملاء والكابتن لـ 4B في القاهرة والجيزة.',
    amountEgp: 11250,
    requesterUserId: 'acc-user1',
    requesterName: 'أ/ محمد محسن — رئيس الدعاية والتسويق',
    requesterDepartment: 'الدعاية والتسويق',
    targetApproverRole: 'cfo',
    status: 'في انتظار الموافقة',
    decisionNote: '',
    decidedBy: '',
    createdAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
  },
  {
    id: 'apr-002',
    requestCode: 'REQ-2026-002',
    businessUnit: 'البنية التحتية',
    requestType: 'أمر شراء / اشتراك',
    title: 'شراء وحدة UPS مساندة لغرفة راك المعادي (Perla 27U) وتثبيت خط التبريد',
    description: 'تأمين السيرفر Dell R640 وسويتش Cisco 3850 ضد انقطاع التيار أثناء تشغيل الاختبارات المباشرة على خوادم المعادي.',
    amountEgp: 18500,
    requesterUserId: 'acc-user6',
    requesterName: 'م/ عماد — البنية التحتية والـ IT',
    requesterDepartment: 'IT والبنية التحتية',
    targetApproverRole: 'cfo',
    status: 'في انتظار الموافقة',
    decisionNote: '',
    decidedBy: '',
    createdAt: '2026-11-27T09:30:00.000Z',
    updatedAt: '2026-11-27T09:30:00.000Z',
  },
  {
    id: 'apr-003',
    requestCode: 'REQ-2026-003',
    businessUnit: '4B الموحد',
    requestType: 'إطلاق / تغيير نطاق',
    title: 'اعتماد تشغيل اختبار GPS Integrity Test 01 وربط LTRA المبدئي لـ 4B',
    description: 'جاهزية مسار الكابتن والعملاء لإجراء اختبارات المسار الحية في المعادي قبل الرفع النهائي للقرية الذكية.',
    amountEgp: 0,
    requesterUserId: 'acc-user12',
    requesterName: 'مدير تطبيق 4B الموحد',
    requesterDepartment: 'وحدة تطبيق 4B',
    targetApproverRole: 'gm',
    status: 'معتمد نهائياً',
    decisionNote: 'موافق عليه بالتنسيق مع م/ سامح ومدير التشغيل، بشرط رفع تقرير الاختبار خلال 48 ساعة.',
    decidedBy: 'المدير العام / م/ سامح',
    decidedAt: '2026-11-27T14:20:00.000Z',
    createdAt: '2026-11-25T11:00:00.000Z',
    updatedAt: '2026-11-27T14:20:00.000Z',
  },
  {
    id: 'apr-004',
    requestCode: 'REQ-2026-004',
    businessUnit: 'WIKALA',
    requestType: 'موافقة تعاقدية',
    title: 'مراجعة واعتماد مصفوفة عمولات التجار ونماذج KYC لبوابة الدفع في WIKALA',
    description: 'طلب اعتماد الإطار المالي للضمان المالي (Escrow) قبل إعادة فتح تطوير وحدة سوق WIKALA بعد إطلاق 4B.',
    amountEgp: 0,
    requesterUserId: 'acc-user14',
    requesterName: 'مدير تطبيق WIKALA',
    requesterDepartment: 'وحدة سوق WIKALA',
    targetApproverRole: 'accounting',
    status: 'مُعاد للمراجعة',
    decisionNote: 'يُرجى إرفاق نسب العمولة المقترحة لكل فئة ومؤجل تفعيله لحين استقرار إطلاق 4B.',
    decidedBy: 'مدير الحسابات / CFO',
    decidedAt: '2026-11-26T16:40:00.000Z',
    createdAt: '2026-11-24T13:15:00.000Z',
    updatedAt: '2026-11-26T16:40:00.000Z',
  },
  {
    id: 'apr-005',
    requestCode: 'REQ-2026-005',
    businessUnit: 'الإدارة العامة',
    requestType: 'تعيين / عهدة',
    title: 'تجهيز 5 محطات عمل Dell + شاشات HP لفريق الكول سنتر والتشغيل بمقر المعادي',
    description: 'تغطية مكاتب فريق التشغيل والكابتن وربط كل محطة بجهاز Grandstream VoIP وتفعيل العُهد الرسمية للموظفين.',
    amountEgp: 66500,
    requesterUserId: 'acc-user16',
    requesterName: 'أ/ سارة حسن — الموارد البشرية (HR)',
    requesterDepartment: 'الموارد البشرية والمنشأة',
    targetApproverRole: 'cfo',
    status: 'معتمد مالياً',
    decisionNote: 'معتمد مالياً للصرف على دفعتين بالتنسيق مع فواتير تكنو ستورز ومراجعة السيريالات مع IT.',
    decidedBy: 'أ/ هاني — المدير المالي CFO',
    decidedAt: '2026-11-27T11:10:00.000Z',
    createdAt: '2026-11-23T09:00:00.000Z',
    updatedAt: '2026-11-27T11:10:00.000Z',
  },
];

function mapApprovalRow(row: any): ApprovalRequestRecord {
  return {
    id: row.id,
    requestCode: row.request_code || row.requestCode || 'REQ',
    businessUnit: row.business_unit || row.businessUnit || 'الإدارة العامة',
    requestType: row.request_type || row.requestType || 'ميزانية / مصروف',
    title: row.title || '',
    description: row.description || '',
    amountEgp: Number(row.amount_egp ?? row.amountEgp ?? 0),
    requesterUserId: row.requester_user_id || row.requesterUserId || '',
    requesterName: row.requester_name || row.requesterName || '',
    requesterDepartment: row.requester_department || row.requesterDepartment || '',
    targetApproverRole: row.target_approver_role || row.targetApproverRole || 'cfo',
    status: (row.status || 'في انتظار الموافقة') as ApprovalStatus,
    decisionNote: row.decision_note || row.decisionNote || '',
    decidedBy: row.decided_by || row.decidedBy || '',
    decidedAt: row.decided_at || row.decidedAt || undefined,
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt || undefined,
  };
}

export function getApprovalRequestsLocal(): ApprovalRequestRecord[] {
  if (typeof window === 'undefined') return APPROVAL_REQUESTS_SEED;
  try {
    const raw = window.localStorage.getItem(APPROVAL_REQUESTS_CACHE_KEY);
    if (!raw) {
      window.localStorage.setItem(APPROVAL_REQUESTS_CACHE_KEY, JSON.stringify(APPROVAL_REQUESTS_SEED));
      return APPROVAL_REQUESTS_SEED;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as ApprovalRequestRecord[])
      : APPROVAL_REQUESTS_SEED;
  } catch {
    return APPROVAL_REQUESTS_SEED;
  }
}

function writeApprovalRequestsLocal(rows: ApprovalRequestRecord[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(APPROVAL_REQUESTS_CACHE_KEY, JSON.stringify(rows));
}

export async function loadApprovalRequests(): Promise<ApprovalRequestRecord[]> {
  const local = getApprovalRequestsLocal();
  try {
    if (!(await isSupabaseTableReady('approval_requests'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('approval_requests')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map(mapApprovalRow);
      writeApprovalRequestsLocal(mapped);
      return mapped;
    }
  } catch {
    // Fallback cleanly to local cache
  }
  return local;
}

export async function saveApprovalRequest(
  req: ApprovalRequestRecord
): Promise<ApprovalRequestRecord[]> {
  const current = getApprovalRequestsLocal();
  const exists = current.some((r) => r.id === req.id);
  const now = new Date().toISOString();
  const normalized: ApprovalRequestRecord = {
    ...req,
    updatedAt: now,
    createdAt: req.createdAt || now,
  };
  const next = exists
    ? current.map((r) => (r.id === req.id ? normalized : r))
    : [normalized, ...current];
  writeApprovalRequestsLocal(next);

  try {
    if (await isSupabaseTableReady('approval_requests')) {
      const sb = getSupabaseClient();
      await sb.from('approval_requests').upsert(
        {
          id: normalized.id,
          request_code: normalized.requestCode,
          business_unit: normalized.businessUnit,
          request_type: normalized.requestType,
          title: normalized.title,
          description: normalized.description,
          amount_egp: normalized.amountEgp,
          requester_user_id: normalized.requesterUserId,
          requester_name: normalized.requesterName,
          requester_department: normalized.requesterDepartment,
          target_approver_role: normalized.targetApproverRole,
          status: normalized.status,
          decision_note: normalized.decisionNote,
          decided_by: normalized.decidedBy,
          decided_at: normalized.decidedAt || null,
          created_at: normalized.createdAt,
          updated_at: now,
        },
        { onConflict: 'id' }
      );
    }
  } catch {
    // Local cache already persisted
  }

  // Also send an instant notification to the target approver account if newly submitted
  if (!exists && normalized.status === 'في انتظار الموافقة') {
    const users = getAppUsers();
    const targets = users.filter(
      (u) => u.active && (u.rolePreset === normalized.targetApproverRole || u.id === 'acc-admin')
    );
    const notifBatch: TaskAssignmentRecord[] = targets.slice(0, 2).map((targetUser) => ({
      id: `apr-notif-${normalized.id}-${targetUser.id}`,
      taskTitle: `[طلب اعتماد ${normalized.requestCode}] ${normalized.title}`,
      category: normalized.businessUnit,
      assigneeUserId: targetUser.id,
      assigneeName: targetUser.displayLabel,
      assignedBy: normalized.requesterName,
      priority: normalized.amountEgp >= 10000 ? 'حرجة' : 'عالية',
      status: 'مُرسل',
      notificationNote: `${normalized.requestType}${normalized.amountEgp > 0 ? ` · ${normalized.amountEgp.toLocaleString('en-US')} ج.م` : ''}`,
      createdAt: now,
      updatedAt: now,
    }));
    if (notifBatch.length > 0) {
      await saveTaskAssignmentsBatch(notifBatch);
    }
  }

  return next;
}

export async function updateApprovalDecision(
  id: string,
  status: ApprovalStatus,
  decidedBy: string,
  decisionNote: string
): Promise<ApprovalRequestRecord[]> {
  const current = getApprovalRequestsLocal();
  const now = new Date().toISOString();
  const target = current.find((r) => r.id === id);
  const next = current.map((r) =>
    r.id === id
      ? {
          ...r,
          status,
          decidedBy,
          decisionNote,
          decidedAt: now,
          updatedAt: now,
        }
      : r
  );
  writeApprovalRequestsLocal(next);

  try {
    if (await isSupabaseTableReady('approval_requests')) {
      const sb = getSupabaseClient();
      await sb
        .from('approval_requests')
        .update({
          status,
          decided_by: decidedBy,
          decision_note: decisionNote,
          decided_at: now,
          updated_at: now,
        })
        .eq('id', id);
    }
  } catch {
    // Local cache already updated
  }

  if (target && target.requesterUserId) {
    await saveTaskAssignmentsBatch([
      {
        id: `apr-decision-${id}-${Date.now()}`,
        taskTitle: `[${status}] ${target.title}`,
        category: target.businessUnit,
        assigneeUserId: target.requesterUserId,
        assigneeName: target.requesterName,
        assignedBy: decidedBy,
        priority: 'عالية',
        status: 'مُرسل',
        notificationNote: decisionNote || `تم تحديث حالة الطلب ${target.requestCode} إلى ${status}`,
        createdAt: now,
        updatedAt: now,
      },
    ]);
  }

  return next;
}

// ---------- One-Click Global Browser → Supabase Migration & Live Realtime ----------

export interface GlobalSupabaseSyncResult {
  ok: boolean;
  syncedTables: string[];
  missingTables: string[];
  failedTables: Array<{ table: string; error: string }>;
  syncedRowsCount: number;
  schemaUpgradeRecommended?: boolean;
  message: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isMissingSupabaseTableError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const msg = String(error.message || '');
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    msg.includes('404') ||
    msg.includes('Could not find the table') ||
    msg.includes('does not exist')
  );
}

export async function pushAllBrowserDataToSupabase(): Promise<GlobalSupabaseSyncResult> {
  resetSupabaseSchemaCache();
  const tables = await getSupabaseAvailableTables();
  const sb = getSupabaseClient();
  const now = new Date().toISOString();

  const syncedTables: string[] = [];
  const missingTables: string[] = [];
  const failedTables: Array<{ table: string; error: string }> = [];
  let syncedRowsCount = 0;
  let schemaUpgradeRecommended = false;

  const isReady = (tableName: string) => tables === null || tables.has(tableName);
  const recordTableFailure = (table: string, error: { code?: string; message?: string }) => {
    if (isMissingSupabaseTableError(error)) {
      missingTables.push(table);
    } else {
      failedTables.push({ table, error: error.message || 'خطأ غير معروف' });
    }
  };

  // 1) app_users (19 role accounts; gracefully compatible with both 15-col and 22-col schemas)
  const usersRes = await syncAllAppUsersToSupabase();
  if (usersRes.ok) {
    syncedTables.push('app_users');
    syncedRowsCount += usersRes.count;
    if (usersRes.schemaUpgradeRecommended) {
      schemaUpgradeRecommended = true;
    }
  } else if (usersRes.missing) {
    missingTables.push('app_users');
  } else if (usersRes.error) {
    failedTables.push({ table: 'app_users', error: usersRes.error });
  }

  // 2) approval_requests
  if (!isReady('approval_requests')) {
    missingTables.push('approval_requests');
  } else {
    const approvals = getApprovalRequestsLocal();
    const { error } = await sb.from('approval_requests').upsert(
      approvals.map((r) => ({
        id: r.id,
        request_code: r.requestCode,
        business_unit: r.businessUnit,
        request_type: r.requestType,
        title: r.title,
        description: r.description,
        amount_egp: r.amountEgp,
        requester_user_id: r.requesterUserId,
        requester_name: r.requesterName,
        requester_department: r.requesterDepartment,
        target_approver_role: r.targetApproverRole,
        status: r.status,
        decision_note: r.decisionNote,
        decided_by: r.decidedBy,
        decided_at: r.decidedAt || null,
        created_at: r.createdAt || now,
        updated_at: r.updatedAt || now,
      })),
      { onConflict: 'id' }
    );
    if (error) {
      recordTableFailure('approval_requests', error);
    } else {
      syncedTables.push('approval_requests');
      syncedRowsCount += approvals.length;
    }
  }

  // 3) task_assignments
  if (!isReady('task_assignments')) {
    missingTables.push('task_assignments');
  } else {
    const assignments = getTaskAssignmentsLocal();
    if (assignments.length > 0) {
      const { error } = await sb.from('task_assignments').upsert(
        assignments.map((item) => ({
          id: item.id,
          source_registry_id: item.sourceRegistryId ?? null,
          task_title: item.taskTitle,
          category: item.category,
          assignee_user_id: item.assigneeUserId,
          assignee_name: item.assigneeName,
          assigned_by: item.assignedBy,
          priority: item.priority,
          status: item.status,
          notification_note: item.notificationNote,
          created_at: item.createdAt || now,
          updated_at: item.updatedAt || now,
        })),
        { onConflict: 'id' }
      );
      if (error) recordTableFailure('task_assignments', error);
      else {
        syncedTables.push('task_assignments');
        syncedRowsCount += assignments.length;
      }
    } else {
      syncedTables.push('task_assignments');
    }
  }

  // 4) marketing_topics (+ 3-app marketing progress tracker rows)
  if (!isReady('marketing_topics')) {
    missingTables.push('marketing_topics');
  } else {
    const topics = readMeshawirCache<MarketingTopicItem>(
      'marketing_topics',
      MARKETING_PENDING_TOPICS_SEED
    ).filter((t) => !String(t.id || '').startsWith('mkt-prog-'));
    const progressRows = getMarketingAppProgressLocal().map(serializeMarketingProgressRow);
    const allTopicPayloads = [
      ...topics.map((t) => ({
        id: t.id,
        topic_number: t.topicNumber,
        title: t.title,
        target_app: t.targetApp,
        rollout_month: t.rolloutMonth,
        owner: t.owner,
        status: t.status,
        notes: t.notes,
        updated_at: now,
      })),
      ...progressRows,
    ];
    const { error } = await sb
      .from('marketing_topics')
      .upsert(allTopicPayloads, { onConflict: 'id' });
    if (error) recordTableFailure('marketing_topics', error);
    else {
      syncedTables.push('marketing_topics');
      syncedRowsCount += allTopicPayloads.length;
    }
  }

  // 5) dashboard_questions (725 rows batched by 100)
  if (!isReady('dashboard_questions')) {
    missingTables.push('dashboard_questions');
  } else {
    const questions = getQuestions100Local();
    const payload = questions.map((q) => ({
      id: q.id,
      question_number: q.num,
      category: q.category,
      question: q.question,
      options: q.options,
      suggested_option: q.suggestedOption,
      selected_option: q.selectedOption,
      custom_answer: q.customAnswer,
      answered: q.answered,
      updated_at: q.updated_at || now,
    }));
    let qErr: { code?: string; message?: string } | null = null;
    for (let i = 0; i < payload.length; i += 100) {
      const chunk = payload.slice(i, i + 100);
      const { error } = await sb.from('dashboard_questions').upsert(chunk, { onConflict: 'id' });
      if (error) {
        qErr = error;
        break;
      }
    }
    if (qErr) recordTableFailure('dashboard_questions', qErr);
    else {
      syncedTables.push('dashboard_questions');
      syncedRowsCount += payload.length;
    }
  }

  // 6) project_tasks
  if (!isReady('project_tasks')) {
    missingTables.push('project_tasks');
  } else {
    const tasks = readMeshawirCache<ProjectTaskItem>('project_tasks', MESHAWIR_TASKS);
    const { error } = await sb.from('project_tasks').upsert(
      tasks.map((t) => ({
        id: t.id,
        task_number: t.task_number,
        project_id: t.project_id,
        category: t.category,
        title: t.title,
        description: t.description,
        priority: t.priority,
        status: t.status,
        due_date: t.due_date || null,
        assigned_to: t.assigned_to,
        updated_at: now,
      })),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('project_tasks', error);
    else {
      syncedTables.push('project_tasks');
      syncedRowsCount += tasks.length;
    }
  }

  // 7) system_inquiries
  if (!isReady('system_inquiries')) {
    missingTables.push('system_inquiries');
  } else {
    const inqs = readMeshawirCache<SystemInquiryItem>('system_inquiries', MESHAWIR_INQUIRIES);
    const { error } = await sb.from('system_inquiries').upsert(inqs, { onConflict: 'id' });
    if (error) recordTableFailure('system_inquiries', error);
    else {
      syncedTables.push('system_inquiries');
      syncedRowsCount += inqs.length;
    }
  }

  // 8) meshawir_verification_checks
  if (!isReady('meshawir_verification_checks')) {
    missingTables.push('meshawir_verification_checks');
  } else {
    const checks = readMeshawirCache<VerificationMatrixItem>('verification_30', VERIFICATION_MATRIX_30);
    const { error } = await sb.from('meshawir_verification_checks').upsert(
      checks.map((v) => ({
        id: v.id,
        num: v.num,
        category: v.category,
        title: v.title,
        status: v.status,
        context_note: v.contextNote,
        verification_note: v.verificationNote,
        updated_at: now,
      })),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('meshawir_verification_checks', error);
    else {
      syncedTables.push('meshawir_verification_checks');
      syncedRowsCount += checks.length;
    }
  }

  // 9) meshawir_rack_devices & meshawir_rack_ports
  if (!isReady('meshawir_rack_devices')) {
    missingTables.push('meshawir_rack_devices');
  } else {
    const devices = readMeshawirCache<RackDevice>('rack_devices', MESHAWIR_RACK_DEVICES);
    const { error } = await sb.from('meshawir_rack_devices').upsert(devices, { onConflict: 'id' });
    if (error) recordTableFailure('meshawir_rack_devices', error);
    else {
      syncedTables.push('meshawir_rack_devices');
      syncedRowsCount += devices.length;
    }
  }

  if (!isReady('meshawir_rack_ports')) {
    missingTables.push('meshawir_rack_ports');
  } else {
    const ports = readMeshawirCache<RackPort>('rack_ports', MESHAWIR_RACK_PORTS);
    const { error } = await sb.from('meshawir_rack_ports').upsert(ports, { onConflict: 'id' });
    if (error) recordTableFailure('meshawir_rack_ports', error);
    else {
      syncedTables.push('meshawir_rack_ports');
      syncedRowsCount += ports.length;
    }
  }

  // 10) meshawir_joint_tasks (from local joint tasks cache)
  if (!isReady('meshawir_joint_tasks')) {
    missingTables.push('meshawir_joint_tasks');
  } else {
    let jointTasks: JointTaskItem[] = JOINT_TASKS_DATA;
    if (typeof window !== 'undefined') {
      try {
        const rawJt = window.localStorage.getItem('noub_crm_joint_tasks_v1');
        if (rawJt) {
          const parsedJt = JSON.parse(rawJt);
          if (Array.isArray(parsedJt) && parsedJt.length > 0) jointTasks = parsedJt as JointTaskItem[];
        }
      } catch {
        // use seed
      }
    }
    const { error } = await sb.from('meshawir_joint_tasks').upsert(
      jointTasks.map((jt) => ({
        id: jt.id,
        section: jt.section,
        title: jt.title,
        status: jt.status,
        owner: jt.owner,
        updated_at: now,
      })),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('meshawir_joint_tasks', error);
    else {
      syncedTables.push('meshawir_joint_tasks');
      syncedRowsCount += jointTasks.length;
    }
  }

  // 11) UUID-based CRM tables (sync only valid UUID rows to prevent Postgres type errors)
  const localDb = getLocalDb();
  const uuidTables: TableId[] = [
    'hardware_assets',
    'telecom_lines',
    'domains',
    'wanted_domains',
    'providers',
    'api_keys',
    'sites',
    'payments',
    'apps',
  ];
  for (const tbl of uuidTables) {
    if (!isReady(tbl)) {
      if (tbl === 'hardware_assets') missingTables.push(tbl);
      continue;
    }
    const rows = (localDb[tbl] || []).filter((r) => UUID_REGEX.test(String(r.id || '')));
    if (rows.length > 0) {
      const { error } = await sb.from(tbl).upsert(rows, { onConflict: 'id' });
      if (error) recordTableFailure(tbl, error);
      else {
        syncedTables.push(tbl);
        syncedRowsCount += rows.length;
      }
    } else {
      syncedTables.push(tbl);
    }
  }

  const ok = failedTables.length === 0 && syncedTables.length > 0;
  let message = `تم ترحيل ومزامنة ${syncedTables.length} جدولاً (${syncedRowsCount.toLocaleString('en-US')} سجلاً) مع Supabase بنجاح.`;
  if (missingTables.length > 0) {
    message += ` · جداول تحتاج تشغيل كود SQL المحدث لإنشائها: ${missingTables.join(', ')}`;
  }
  if (schemaUpgradeRecommended) {
    message += ' · (تمت مزامنة app_users عبر الأعمدة الأساسية؛ شغّل كود SQL المحدث لإضافة الأعمدة الجديدة job_title وvoip_ext وغيرها)';
  }
  if (failedTables.length > 0) {
    message += ` · أخطاء جزئية في: ${failedTables.map((f) => `${f.table} (${f.error})`).join(', ')}`;
  }

  return {
    ok,
    syncedTables,
    missingTables,
    failedTables,
    syncedRowsCount,
    schemaUpgradeRecommended,
    message,
  };
}

export function subscribeToSupabaseRealtime(
  onTablesChanged: (changedTable: string) => void
): () => void {
  try {
    const sb = getSupabaseClient();
    const channel = sb
      .channel('noub-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'approval_requests' },
        () => {
          loadApprovalRequests().then(() => onTablesChanged('approval_requests'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'task_assignments' },
        () => {
          loadTaskAssignments().then(() => onTablesChanged('task_assignments'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'dashboard_questions' },
        () => {
          onTablesChanged('dashboard_questions');
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'project_tasks' },
        () => {
          loadMeshawirTasks().then(() => onTablesChanged('project_tasks'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'marketing_topics' },
        () => {
          Promise.all([loadMarketingTopics(), loadMarketingAppProgress()]).then(() =>
            onTablesChanged('marketing_topics')
          );
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_users' },
        () => {
          onTablesChanged('app_users');
        }
      )
      .subscribe();

    return () => {
      try {
        sb.removeChannel(channel);
      } catch {
        // Ignore cleanup errors
      }
    };
  } catch {
    return () => {};
  }
}





