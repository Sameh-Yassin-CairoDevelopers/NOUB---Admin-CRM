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
import { ACTIVE_QUESTION_IDS as Q26_ACTIVE_IDS, ARCHIVED_QUESTIONS, QUESTIONS_100_SEED } from '../data/questions100';
import { JOINT_TASKS_DATA, type JointTaskItem } from '../data/jointTasks';
import { MASTER_REGISTRY, type MasterRegistryItem } from '../data/masterRegistry';
import {
  BACKUP_JOBS_SEED,
  DECISIONS_36_SEED,
  INVOICES_SEED,
  normalizeUnifiedTaskStatus,
  PAYMENT_SCHEDULE_SEED,
  SLA_AGREEMENTS_SEED,
  SUPPLIERS_SEED,
} from '../data/qbitOperationalSeeds';
import { EXTRACTED_DOCUMENT_BATCH } from '../data/documentExtractionBatch';
export { normalizeUnifiedTaskStatus };
import { getActiveUser, getAppUsers, PURGED_USER_IDS, syncMissingAppUsersOnlyToSupabase } from './authPermissions';
import type {
  AnyRecord,
  AppRecord,
  ApprovalRequestRecord,
  ApprovalStatus,
  AuditLogRecord,
  BackupJobRecord,
  DecisionLogRecord,
  DeliverableRecord,
  DocumentAccessLogEntry,
  DocumentItem,
  DueRow,
  FloorPlanRoom,
  FloorPlanState,
  InvoiceRecord,
  LedgerEntryItem,
  LegalRecordItem,
  MarketingTopicItem,
  MarketingAppProgressRecord,
  OperationsCaseItem,
  PartnerBranchRecord,
  PartnerInspectionItem,
  PartnerRecord,
  PartnerStaffMember,
  PaymentScheduleRecord,
  Question100Item,
  SlaAgreementRecord,
  SupplierRecord,
  TableId,
  TaskAssignmentRecord,
  TourismSupplierRecord,
  VehicleInspectionAdminStatus,
} from '../types/crm';

export const APP_PASSCODE = '12345678';
export const SEED_SYNC_VERSION = '2026-12-02-v18';
const ACTIVE_QUESTION_IDS = Q26_ACTIVE_IDS;
const FLOORPLAN_CACHE_KEY = 'noub_maadi_floorplan_v1';
const QUESTIONS_100_CACHE_KEY = 'noub_questions_100_v1';
const QUESTIONS_100_BACKUP_KEY = 'noub_questions_100_backup_v1';
const TASK_ASSIGNMENTS_CACHE_KEY = 'noub_task_assignments_v2';
const APPROVAL_REQUESTS_CACHE_KEY = 'noub_approval_requests_v2';
const MARKETING_APP_PROGRESS_CACHE_KEY = 'noub_marketing_app_progress_v1';
const DECISIONS_36_CACHE_KEY = 'noub_decisions_36_log_v1';
const SUPPLIERS_CACHE_KEY = 'noub_suppliers_v1';
const INVOICES_CACHE_KEY = 'noub_invoices_v1';
const PAYMENT_SCHEDULE_CACHE_KEY = 'noub_payment_schedule_v1';
const SLA_AGREEMENTS_CACHE_KEY = 'noub_sla_agreements_v1';
const BACKUP_JOBS_CACHE_KEY = 'noub_backup_jobs_v1';
const AUDIT_LOG_CACHE_KEY = 'noub_audit_log_v1';
const MASTER_REGISTRY_CACHE_KEY = 'noub_master_registry_v1';
const DOCUMENTS_CACHE_KEY = 'noub_documents_dms_v1';
const LEGAL_RECORDS_CACHE_KEY = 'noub_legal_records_v1';
const OPERATIONS_CASES_CACHE_KEY = 'noub_operations_cases_v1';
const LEDGER_ENTRIES_CACHE_KEY = 'noub_general_ledger_v1';
const PARTNERS_4B_CACHE_KEY = 'noub_4b_partners_registry_v2';
const PARTNER_INSPECTIONS_CACHE_KEY = 'noub_partner_inspections_v1';
const TOURISM_SUPPLIERS_CACHE_KEY = 'daro_tourism_suppliers_v2';
const PASSCODE_UNLOCK_KEY = 'noub_crm_passcode_unlocked_v1';
const LOCAL_DB_KEY = 'noub_crm_local_db_v3';
const SEED_VERSION_KEY = 'noub_crm_seed_sync_version_v1';
const PENDING_CRM_OPS_KEY = 'noub_pending_crm_ops_v1';
const CRM_SB_RECONCILE_KEY = 'noub_crm_sb_reconcile_v18';
const MESHAWIR_CACHE_PREFIX = 'noub_meshawir_cache_v1_';
const PURGED_QUESTIONS_CACHE_KEY = 'noub_purged_questions_v1';
const PURGED_REGISTRY_CACHE_KEY = 'noub_purged_registry_v1';
const MASTER_REGISTRY_META_KEY = 'noub_master_registry_triage_meta_v1';
const PURGED_ASSIGNMENT_IDS_KEY = 'noub_purged_task_assignments_v1';
const COMPANY_INFO_REGISTRY_KEY = 'noub_company_info_registry_v1';
const DOCUMENT_EXTRACTION_MIGRATION_KEY = 'noub_doc_extraction_migrated_v1';
const DOCUMENT_MIGRATION_DISMISSED_KEY = 'noub_doc_migration_dismissed_v1';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const val = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
}

export function notifyLocalDataChanged(tableName: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('noub:data-changed', { detail: { table: tableName } })
  );
}

export function subscribeLocalDataChanged(
  onChanged: (tableName: string) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<{ table?: string }>).detail;
    onChanged(detail?.table || '*');
  };
  window.addEventListener('noub:data-changed', handler);
  return () => window.removeEventListener('noub:data-changed', handler);
}

export interface CompanyInfoEntry {
  id: string;
  sourceType: 'question' | 'registry';
  sourceId: string;
  category: string;
  title: string;
  owners?: string;
  kind?: string;
  markedBy: string;
  markedAt: string;
}

function readStringSetFromStorage(key: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map((x) => String(x))) : new Set();
  } catch {
    return new Set();
  }
}

function addStringIdToStorageSet(key: string, id: string): void {
  if (typeof window === 'undefined') return;
  const set = readStringSetFromStorage(key);
  set.add(String(id));
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage errors
  }
}

function removeStringIdFromStorageSet(key: string, id: string): void {
  if (typeof window === 'undefined') return;
  const set = readStringSetFromStorage(key);
  if (!set.delete(String(id))) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage errors
  }
}

export function getPurgedQuestionIds(): Set<string> {
  return readStringSetFromStorage(PURGED_QUESTIONS_CACHE_KEY);
}

export function getPurgedRegistryIds(): Set<number> {
  const rawSet = readStringSetFromStorage(PURGED_REGISTRY_CACHE_KEY);
  const out = new Set<number>();
  rawSet.forEach((v) => {
    const num = Number(v);
    if (Number.isFinite(num)) out.add(num);
  });
  return out;
}

export function getPurgedAssignmentIds(): Set<string> {
  return readStringSetFromStorage(PURGED_ASSIGNMENT_IDS_KEY);
}

export function getCompanyInfoRegistryLocal(): CompanyInfoEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(COMPANY_INFO_REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CompanyInfoEntry[]) : [];
  } catch {
    return [];
  }
}

function recordCompanyInfoEntry(entry: CompanyInfoEntry): CompanyInfoEntry[] {
  const current = getCompanyInfoRegistryLocal().filter(
    (e) => !(e.sourceType === entry.sourceType && e.sourceId === entry.sourceId)
  );
  const next = [entry, ...current];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COMPANY_INFO_REGISTRY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  notifyLocalDataChanged('company_info_registry');
  return next;
}

export function deleteCompanyInfoEntry(entryId: string): CompanyInfoEntry[] {
  const next = getCompanyInfoRegistryLocal().filter((e) => e.id !== entryId);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COMPANY_INFO_REGISTRY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  notifyLocalDataChanged('company_info_registry');
  return next;
}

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
    name: 'WIKALA (سوق وكالة Marketplace — استُلم الداش بورد فقط)',
    description: 'سوق إلكتروني شامل (إعلانات مبوبة، بيع مباشر، مزادات، مقايضة، صفحات تجار موثقين) — تم استلام لوحة التحكم (الداش بورد) لمعاينة الصلاحيات والميزات فقط، وملفات التطبيق (APK) لم تصل بعد',
    platforms: 'أندرويد · iOS · لوحة إدارة (الداش بورد فقط)',
    start_date: '2026-06-15',
    launch_date: '2027-01-15',
    status: 'جاري',
  },
  {
    id: 'app-daro',
    name: 'DARO (سوبر آب دارو للزوار والسياح — استُلم الداش بورد فقط)',
    description: 'تطبيق شامل للزوار العرب والسياح بمصر (إقامة، سيارات، طيران داخلي بمصر فقط عبر Amadeus/EgyptAir، مطاعم، طب) — تم استلام لوحة التحكم (الداش بورد) لمعاينة الصلاحيات والميزات فقط، وملفات التطبيق (APK) لم تصل بعد',
    platforms: 'أندرويد · iOS · لوحة إدارة (الداش بورد فقط)',
    start_date: '2026-07-01',
    launch_date: '2027-02-01',
    status: 'جاري',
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

const DASHBOARD_ONLY_RECEIVED_NOTE =
  'تم استلام لوحة التحكم (الداش بورد) لمعاينة الصلاحيات والميزات فقط — ملفات التطبيق (APK) لم تصل بعد';
const APK_PENDING_NOTE =
  'لم يتم استلام ملف التطبيق (APK) حتى الآن — تم استلام الداش بورد فقط لمعاينة الصلاحيات';

function buildInitialLocalDb(): Record<TableId, AnyRecord[]> {
  const now = new Date().toISOString();
  const deliverables: DeliverableRecord[] = [];
  INITIAL_APPS.forEach((app) => {
    DELIVERABLE_TEMPLATE.forEach(([stage, item], idx) => {
      const done4B = app.id === 'app-4b' && idx < 8;
      const inProg4B = app.id === 'app-4b' && idx >= 8 && idx < 15;
      const isWikalaOrDaro = app.id === 'app-wikala' || app.id === 'app-daro';
      const isDashboardReceived = isWikalaOrDaro && item === 'لوحة تحكم الإدارة';
      const isApkPending =
        isWikalaOrDaro && (item === 'تطبيق الأندرويد' || item === 'تطبيق iOS / نسخة الويب');

      deliverables.push({
        id: `dl-${app.id}-${idx + 1}`,
        created_at: now,
        app_id: app.id,
        stage,
        item,
        owner: done4B
          ? 'سامح ياسين'
          : inProg4B
            ? 'قيمة تك + سامح ياسين'
            : isDashboardReceived
              ? 'سامح ياسين'
              : null,
        start_date: null,
        end_date: null,
        received_on: done4B ? '2026-09-25' : isDashboardReceived ? '2026-12-02' : null,
        status: done4B || isDashboardReceived ? 'تم الاستلام' : inProg4B ? 'جاري' : 'لم يبدأ',
        acceptance: done4B ? 'اجتاز' : 'لم يُختبر',
        notes:
          app.id === 'app-4b'
            ? 'يشمل شقي 4B (العملاء + الكابتن)'
            : isDashboardReceived
              ? DASHBOARD_ONLY_RECEIVED_NOTE
              : isApkPending
                ? APK_PENDING_NOTE
                : null,
      });
    });
  });

  return {
    hardware_assets: [
      { id: 'hw-1', created_at: now, asset_code: 'SRV-01', name: 'Dell PowerEdge R640 (Dual Xeon + iDRAC9)', category: 'سيرفر', serial_number: 'QTS-1169-R640', specs: '2× Xeon Platinum 8160 · 64GB ECC RAM · 2×256GB SSD + 3×1.2TB SAS · 4×1GbE LACP', ip_address: '192.168.10.10 / iDRAC 192.168.10.9', location_room: 'غرفة السيرفرات (Perla 27U U24)', assigned_to: 'عماد + سامح ياسين', assigned_email: 'emad@mashawer.com.eg', custody_date: '2026-09-26', purchase_cost: 96295.8, invoice_ref: 'ETA QTS #1169 + المنشاوي', status: 'يعمل بالموقع', notes: 'السيرفر الرئيسي لتطبيقات المعادي وخدمات الاختبار' },
      { id: 'hw-2', created_at: now, asset_code: 'WKS-01', name: 'HP Z440 Workstation #1 (Proxmox VE 8.x)', category: 'سيرفر', serial_number: 'QTS-1169-Z440-1', specs: 'Xeon E5-2697 v4 · 64GB ECC · 2×1TB NVMe + 4TB HDD', ip_address: '192.168.10.20', location_room: 'غرفة السيرفرات (Perla 27U U23-U24)', assigned_to: 'عماد', assigned_email: 'emad@mashawer.com.eg', custody_date: '2026-09-26', invoice_ref: 'ETA QTS #1169', status: 'يعمل بالموقع', notes: 'خزنة النسخ الاحتياطي وإدارة الأجهزة الافتراضية' },
      { id: 'hw-3', created_at: now, asset_code: 'WKS-02', name: 'HP Z440 Workstation #2', category: 'كمبيوتر PC / Workstation', serial_number: 'QTS-1169-Z440-2', specs: 'Xeon E5-2697 v4 · 16GB RAM · 3× HP 22" Monitors', ip_address: '192.168.10.21', location_room: 'مكتب 5 (غرفة التقنية)', assigned_to: 'سامح ياسين + أحمد عبيد', custody_date: '2026-09-26', invoice_ref: 'ETA QTS #1169', status: 'يعمل بالموقع', notes: 'محطة عمل هندسية ومراقبة بمكتب 5' },
      { id: 'hw-4', created_at: now, asset_code: 'NET-SW1', name: 'Cisco Catalyst 3850-48P PoE+ (Switch)', category: 'شبكة وسويتش / راوتر', serial_number: 'QTS-1172-C3850', specs: '48×1GbE PoE+ · Dual 715W PSU · 4×10G SFP+', ip_address: '192.168.10.2', location_room: 'Perla 27U (U26)', assigned_to: 'عماد', assigned_email: 'emad@mashawer.com.eg', custody_date: '2026-09-28', purchase_cost: 11970, invoice_ref: 'ETA QTS #1172', status: 'يعمل بالموقع', notes: 'السويتش المركزي لـ VLAN 10/20/30/40/50' },
      { id: 'hw-5', created_at: now, asset_code: 'NET-GW1', name: 'TP-Link Omada ER8411 (Enterprise Router/VPN)', category: 'شبكة وسويتش / راوتر', specs: 'Dual WAN (WE ADSL 0227549801 + VF 5G) · WireGuard · SFP+ 10G', ip_address: '192.168.10.1', location_room: 'Perla 27U (U18)', assigned_to: 'عماد', assigned_email: 'emad@mashawer.com.eg', status: 'يعمل بالموقع', notes: 'بوابة الإنترنت الرئيسية وWireGuard لـ 30 موظفاً عن بُعد' },
      { id: 'hw-6', created_at: now, asset_code: 'PBX-01', name: 'Grandstream UCM6304A (604A IP-PBX)', category: 'هاتف IP / سنترال', specs: '4 FXO (الخط 0225177224 على FXO-1) + 4 FXS · VLAN 30 VoIP · Wave Desktop/Mobile', ip_address: '192.168.30.1', location_room: 'Perla 27U (U19)', assigned_to: 'سامح ياسين + عماد', status: 'يعمل بالموقع', notes: 'تحويلات القطاعات النشطة حالياً: 100, 300, 400-401, 700-701 والخط الأرضي 0225177224' },
      { id: 'hw-7', created_at: now, asset_code: 'SEC-NVR', name: 'Hikvision DS-7616NI-I2/16P NVR 4K + 16 Cameras', category: 'كاميرا / NVR', specs: '16ch PoE (كاميرات 5MP · هارد 4TB WD Purple)', ip_address: '192.168.20.100', location_room: 'Perla 27U (U20) + المقر كاملاً', assigned_to: 'سامح ياسين + عماد', status: 'يعمل بالموقع', notes: 'VLAN 20 معزول بدون إنترنت مباشر' },
      { id: 'hw-8', created_at: now, asset_code: 'PC-D01', name: 'حزمة 3 أجهزة Dell + 3 شاشات HP (تكنو ستورز)', category: 'كمبيوتر PC / Workstation', specs: '3× Dell Desktop Core i5 Gen10 + 3× HP 22" Monitor', location_room: 'القاعة الكبرى / المكاتب', assigned_to: 'فريق التشغيل والكول سنتر', custody_date: '2026-06-09', purchase_cost: 39901.14, invoice_ref: 'ETA Techno Stores', status: 'عهدة موظف', notes: 'يُفصل كل جهاز لسجل مستقل عند حصر السيريالات النهائي' },
      { id: 'hw-9', created_at: now, asset_code: 'PRT-01', name: 'HP LaserJet Pro M404n Network Printer', category: 'طابعة / سكانر', specs: 'Monochrome Laser · 1GbE LAN (Gi1/0/7 · PP1-07)', ip_address: '192.168.10.45', location_room: 'مكتب 5 — سامح ياسين وعماد', assigned_to: 'إدارة المعادي', status: 'يعمل بالموقع', notes: 'طابعة المقر المركزية VLAN 10' },
      { id: 'hw-10', created_at: now, asset_code: 'SEC-BIO', name: 'جهاز الحضور والانصراف بالبصمة (ZKTeco)', category: 'بصمة / أمن', ip_address: '192.168.10.88:4370', location_room: 'مدخل مقر المعادي', assigned_to: 'سامح ياسين + إدارة المقر', status: 'يعمل بالموقع', notes: 'مرتبط بملف الحضور اليومي للموظفين' },
    ],
    telecom_lines: [
      { id: 'tel-1', created_at: now, name: 'خط أرضي 1 (إنترنت WE ADSL على TP-Link ER8411 WAN1)', kind: 'أرضي', number: '0227549801 · 162911334@tedata.net.eg', service: 'مربوط فعلياً بـ TP-Link ER8411 WAN1 + Static Public IP معتمد (حساب WE E6248558)', provider: 'المصرية للاتصالات WE', cycle: 'شهري', amount: 500 },
      { id: 'tel-2', created_at: now, name: 'خط أرضي 2 (راكب على سنترال Grandstream 604A FXO-1)', kind: 'أرضي', number: '0225177224 · 162892788@tedata.net.eg', service: 'مربوط فعلياً بـ Grandstream 604A FXO-1 للعملاء والكباتن', provider: 'المصرية للاتصالات WE', cycle: 'شهري', amount: 250 },
      { id: 'tel-3', created_at: now, name: 'راوتر Vodafone 5G + H153-381 (WAN2 على TP-Link ER8411)', kind: 'محمول', number: 'فاتورة 748994 + باقة 5G', service: 'إنترنت عالي السرعة مدمج مع ER8411 فعلياً', provider: 'فودافون مصر', plan: 'Vodafone 5G + باقة 520', cycle: 'شهري', amount: 750 },
      { id: 'tel-4', created_at: now, name: 'خط تجميع فايبر WE L3VPN (24Mbps + 6 فروع 4Mbps)', kind: 'أرضي', number: 'TE-CAI-4B-PRI-4821', service: 'ربط مباشر مع القرية الذكية < 5ms (PO #6078927 · حساب E6248558)', provider: 'المصرية للاتصالات WE', cycle: 'ربع سنوي', amount: 90000 },
      { id: 'tel-5', created_at: now, name: 'شريحة أورنج 4G + شرائح OTP (BroadNet & Twilio)', kind: 'محمول', service: 'طوارئ الشبكة ورسائل التحقق OTP', provider: 'أورنج بيزنس / فودافون', cycle: 'شهري' },
    ],
    domains: [
      { id: 'dom-1', created_at: now, name: 'mashawer.com.eg', kind: 'دومين', provider: 'المصرية EC (محمد الحلو)', start_date: '2026-08-09', cycle: 'سنوي', amount: 1254, due_date: '2027-08-09', auto_renew: false, notes: 'مطلوب التجديد لسنتين قادمتين' },
      { id: 'dom-2', created_at: now, name: 'استضافة الموقع الرئيسي Host1', kind: 'استضافة', provider: 'المصرية EC (محمد الحلو)', start_date: '2026-08-11', cycle: 'سنوي', amount: 2508, due_date: '2027-08-11', auto_renew: false },
    ],
    wanted_domains: [
      { id: 'wd-1', created_at: now, name: 'mashweer.net', ext: '.net', provider: 'EC / مسجل خارجي', priority: 'عالية', status: 'محجوز', project: 'عدة تطبيقات', notes: 'مقترح تجديده مع mashawer.com.eg' },
      { id: 'wd-2', created_at: now, name: 'wikala.com.eg', ext: '.com.eg', provider: 'المصرية EC', priority: 'عالية', status: 'متاح', project: 'WIKALA', notes: 'بانتظار السجل التجاري وشهادة المنشأ (مؤجل)' },
      { id: 'wd-3', created_at: now, name: 'daro.eg', ext: '.eg', provider: 'المصرية EC', priority: 'عالية', status: 'متاح', project: 'DARO', notes: 'النطاق الرسمي لسوبر آب الزوار العرب والسياح (مؤجل)' },
    ],
    providers: [
      { id: 'prv-1', created_at: now, name: 'المصرية للاتصالات (WE Cloud & WAF)', category: 'سحابة / متاجر', site: '4B', login_url: 'https://cloud.te.eg/portal', username: 'mashweer_telecom_admin · حساب #E6248558', pwd_type: 'برايفت (الماستر)', funding: 'اشتراك ثابت', amount: 201874, cycle: 'ربع سنوي', owner: 'عماد + سامح ياسين', notes: 'PO #6078933 بإجمالي 807,496 ج.م/سنة + PO 1 SSL VPN (8,958 ج.م/سنة ex-VAT) + Ubuntu 19.37 Mbps (8/11)' },
      { id: 'prv-2', created_at: now, name: 'المصرية للاتصالات (WE Fiber 24Mbps + 6x4Mbps)', category: 'أخرى', site: 'عدة تطبيقات', login_url: 'https://cloud.te.eg/portal', pwd_type: 'برايفت (الماستر)', funding: 'اشتراك ثابت', amount: 90000, cycle: 'ربع سنوي', owner: 'عماد + أحمد محرم', notes: 'PO #6078927 بإجمالي 360,000 ج.م/سنة · حساب WE E6248558' },
      { id: 'prv-3', created_at: now, name: 'Google Cloud & Maps', category: 'خرائط', site: 'عدة تطبيقات', login_url: 'https://console.cloud.google.com', username: 'admin@mashweer.com.eg', pwd_type: 'جوجل لوجن', funding: 'حسب الاستخدام', cycle: 'حسب الاستخدام', owner: 'سامح ياسين + هاني' },
      { id: 'prv-4', created_at: now, name: 'Cloudinary', category: 'وسائط', site: '4B', login_url: 'https://cloudinary.com', username: 'mashweer-cloud', pwd_type: 'برايفت (الماستر)', funding: 'رصيد مسبق', owner: 'سامح ياسين' },
      { id: 'prv-5', created_at: now, name: 'BroadNet SMS', category: 'رسائل / إشعارات', site: '4B', login_url: 'https://gwe2s.broadnet.me:8443/websmpp/', username: 'mashawer (Client #219197 · SMPP 196.204.229.70:8899)', pwd_type: 'برايفت (الماستر)', funding: 'رصيد مسبق', amount: 5399.04, cycle: 'حسب الباقة', owner: 'عماد + سامح ياسين', notes: '20,000 SMS (10k OTP + 10k Bulk) · فاتورة ETA SA/2026/668 · InstaPay #901178292895 · Senders: 4B / Daro / Wikala / EPL / BROADNET' },
      { id: 'prv-6', created_at: now, name: 'Twilio', category: 'رسائل / إشعارات', site: 'WIKALA', login_url: 'https://console.twilio.com', pwd_type: 'برايفت (الماستر)', funding: 'رصيد مسبق', owner: 'عماد + سامح ياسين' },
      { id: 'prv-7', created_at: now, name: 'Fawry Enterprise', category: 'دفع', site: '4B', login_url: 'https://fawry.com', username: 'FAWRY_MERCHANT_CODE_MASHWEER', pwd_type: 'برايفت (الماستر)', funding: 'حسب الاستخدام', owner: 'هاني' },
      { id: 'prv-8', created_at: now, name: 'Supabase Cloud', category: 'قواعد بيانات', site: 'عدة تطبيقات', login_url: 'https://supabase.com/dashboard', username: 'salkyuytjvjxspxbawzg', pwd_type: 'برايفت (الماستر)', funding: 'اشتراك ثابت', owner: 'سامح ياسين' },
      { id: 'prv-9', created_at: now, name: 'Zoho Mail Lite (5 حسابات)', category: 'أخرى', site: 'عدة تطبيقات', login_url: 'https://mail.zoho.com', username: 'admin@mashweer.com.eg', pwd_type: 'برايفت (الماستر)', funding: 'مجاني', owner: 'عماد' },
    ],
    api_keys: [
      { id: 'api-1', created_at: now, provider: 'Google Maps', service: 'Maps / Places / Directions', site: '4B', env: 'Production', key_label: '4B_SERVER_MAPS_KEY', secret_location: 'خزنة الأسرار الإدارية / .env', billing: 'حسب الاستخدام' },
      { id: 'api-2', created_at: now, provider: 'BroadNet', service: 'OTP & Bulk SMS Gateway (20,000 SMS)', site: '4B', env: 'Production', key_label: 'BROADNET_API_KEY (Client #219197)', secret_location: 'خزنة الأسرار الإدارية', billing: 'رصيد مسبق' },
      { id: 'api-3', created_at: now, provider: 'Cloudinary', service: 'Signed Media Storage', site: '4B', env: 'Production', key_label: 'CLOUDINARY_API_SECRET', secret_location: 'خزنة الأسرار الإدارية', billing: 'رصيد مسبق' },
      { id: 'api-4', created_at: now, provider: 'Fawry', service: 'Payment & Wallet Webhook', site: '4B', env: 'Test', key_label: 'FAWRY_MERCHANT_CODE_MASHWEER', secret_location: 'خزنة الإدارة المالية', billing: 'حسب الاستخدام' },
    ],
    sites: [
      { id: 'site-1', created_at: now, name: 'راوتر وفايروول TP-Link ER8411 (رئيسي)', url: 'https://192.168.10.1', purpose: 'إدارة خط WE ADSL (0227549801) + Static Public IP + Vodafone 5G + WireGuard VPN', providers: 'مقر المعادي', pwd_type: 'برايفت (الماستر)', it_owner: 'عماد' },
      { id: 'site-2', created_at: now, name: 'سنترال Grandstream UCM6304A (604A)', url: 'https://192.168.30.1:8089', purpose: 'نظام القطاعات (100 الإدارة · 300 القانونية · 400-401 IT · 700-703 العمليات) + Wave عبر WireGuard VLAN 30 + الخط 0225177224', providers: 'مقر المعادي', pwd_type: 'برايفت (الماستر)', it_owner: 'عماد' },
      { id: 'site-3', created_at: now, name: 'بوابة WE Cloud & F5 WAF', url: 'https://cloud.te.eg/portal', purpose: 'إدارة خوادم 4B السحابية وجدار F5 WAF (حساب E6248558)', providers: 'المصرية للاتصالات WE', pwd_type: 'برايفت (الماستر)', it_owner: 'عماد' },
      { id: 'site-4', created_at: now, name: 'لوحة EC للنطاقات والاستضافة', url: 'https://clients.ec.com.eg/clientarea.php', purpose: 'إدارة DNS وتجديد mashawer.com.eg', providers: 'EC Egypt', pwd_type: 'برايفت (الماستر)', it_owner: 'عماد' },
      { id: 'site-5', created_at: now, name: 'لوحة Proxmox VE 8.x (Z440 #1)', url: 'https://192.168.10.20:8006', purpose: 'إدارة الأجهزة الافتراضية وخزنة النسخ الاحتياطي', providers: 'مقر المعادي', pwd_type: 'برايفت (الماستر)', it_owner: 'عماد' },
    ],
    payments: [
      { id: 'pay-1', created_at: now, paid_on: '2026-09-26', item: 'فاتورة QTS #1169 (سيرفر Dell R640 + جهازي HP Z440)', amount: 96295.8, method: 'تحويل بنكي', ref: 'ETA #1169' },
      { id: 'pay-2', created_at: now, paid_on: '2026-06-09', item: 'فاتورة تكنو ستورز الدقي (3 أجهزة Dell + 3 شاشات HP)', amount: 39901.14, method: 'تحويل بنكي', ref: 'ETA Techno' },
      { id: 'pay-3', created_at: now, paid_on: '2026-03-29', item: 'فاتورة رد لاين البستان (كابينة راك بيرلا 27U وأدوات الشبكة)', amount: 18550, method: 'نقدي', ref: 'ETA RedLine' },
      { id: 'pay-4', created_at: now, paid_on: '2026-09-28', item: 'فاتورة QTS #1172 (سويتش سيسكو Catalyst 3850 48P)', amount: 11970, method: 'تحويل بنكي', ref: 'ETA #1172' },
      { id: 'pay-5', created_at: now, paid_on: '2026-09-28', item: 'إذن المنشاوي البستان (هاردات SAS 1.2TB و 2TB) — قيد المراجعة', amount: 8510, method: 'نقدي', ref: 'إذن مؤقت #001096' },
      { id: 'pay-6', created_at: now, paid_on: '2026-09-28', item: 'فاتورة فودافون صقر قريش (راوتر H153-381 والشريحة والباقة)', amount: 3326.46, method: 'نقدي', ref: '748994' },
      { id: 'pay-7', created_at: now, paid_on: '2026-03-26', item: 'فاتورة طيبة رنين (سلم 6 درجات وكراسي وترابيزة)', amount: 2951, method: 'نقدي', ref: 'ETA Tiba' },
      { id: 'pay-8', created_at: now, paid_on: '2026-08-11', item: 'فاتورة EC (تجديد استضافة Host1 حتى أغسطس 2027)', amount: 2508, method: 'تحويل بنكي', ref: 'EC #1331' },
      { id: 'pay-9', created_at: now, paid_on: '2026-08-09', item: 'فاتورة EC (تجديد نطاق mashawer.com.eg حتى أغسطس 2027)', amount: 1254, method: 'تحويل بنكي', ref: 'EC #1325' },
      { id: 'pay-10', created_at: now, paid_on: '2026-11-27', item: 'عقد دعاية وتسويق سنوي (12 شهراً) — 4 أفراد', amount: 45000, method: 'تحويل بنكي', ref: 'عقد دعاية 12 شهر', notes: 'فريق الدعاية (محمد محسن + 3 شواغر قيد التعيين لنشر 4B ثم WIKALA ثم DARO)' },
      { id: 'pay-11', created_at: now, paid_on: '2026-11-12', item: 'فاتورة BroadNet الضريبية SA/2026/668 (20,000 SMS: 10k OTP + 10k Bulk)', amount: 5399.04, method: 'InstaPay #901178292895 (5,400 ج.م في 2026-11-09 لـ CIB 100035518268)', ref: 'ETA SA/2026/668 · Client #219197', notes: 'UUID: 15XYS9GFWGF1964VCZ4ZH77M10 · Senders: 4B / Daro / Wikala / EPL / BROADNET' },
    ],
    apps: INITIAL_APPS.map((a) => ({ ...a, created_at: now })),
    deliverables,
    team: [
      { id: 'tm-1', created_at: now, app_id: 'app-4b', level: 'الإدارة التنفيذية', title: '', person: 'فهد', party: 'شركتنا' },
      { id: 'tm-2', created_at: now, app_id: 'app-4b', level: 'إدارة التكنولوجيا', title: '', person: 'سامح ياسين', party: 'شركتنا' },
      { id: 'tm-3', created_at: now, app_id: 'app-4b', level: 'إدارة التكنولوجيا', title: '', person: 'عماد', party: 'شركتنا' },
      { id: 'tm-4', created_at: now, app_id: 'app-4b', level: 'إدارة التكنولوجيا', title: '', person: 'أحمد عبيد', party: 'شركتنا' },
      { id: 'tm-5', created_at: now, app_id: 'app-4b', level: 'إدارة التكنولوجيا', title: '', person: 'مهند', party: 'شركتنا' },
      { id: 'tm-6', created_at: now, app_id: 'app-4b', level: 'الإدارة المالية', title: '', person: 'هاني', party: 'شركتنا' },
      { id: 'tm-7', created_at: now, app_id: 'app-4b', level: 'الإدارة المالية', title: '', person: 'أشرف', party: 'شركتنا' },
      { id: 'tm-8', created_at: now, app_id: 'app-4b', level: 'إدارة العمليات', title: '', person: 'عمرو', party: 'شركتنا' },
      { id: 'tm-9', created_at: now, app_id: 'app-4b', level: 'إدارة العمليات', title: '', person: 'موفق', party: 'شركتنا' },
      { id: 'tm-10', created_at: now, app_id: 'app-4b', level: 'إدارة العمليات', title: '', person: 'عمر', party: 'شركتنا' },
      { id: 'tm-11', created_at: now, app_id: 'app-4b', level: 'خدمة العملاء', title: '', person: 'بسام', party: 'شركتنا' },
      { id: 'tm-12', created_at: now, app_id: 'app-4b', level: 'الشؤون القانونية', title: '', person: 'محمد مصطفى', party: 'شركتنا' },
      { id: 'tm-13', created_at: now, app_id: 'app-4b', level: 'الشؤون القانونية', title: '', person: 'عبد الحليم', party: 'شركتنا' },
      { id: 'tm-14', created_at: now, app_id: 'app-4b', level: 'التسويق والدعاية', title: '', person: 'محمد محسن', party: 'شركتنا' },
      { id: 'tm-15', created_at: now, app_id: 'app-4b', level: 'جهات خارجية متعاقدة', title: '', person: 'مكتب محمد زيدان', party: 'جهة خارجية متعاقدة' },
      { id: 'tm-16', created_at: now, app_id: 'app-4b', level: 'جهات خارجية متعاقدة', title: '', person: 'شركة قيمة تك (ValueTech)', party: 'جهة خارجية متعاقدة' },
    ],
  };
}

function getAppCanonicalKey(appOrText: Record<string, any> | string | null | undefined): string {
  if (!appOrText) return '';
  if (typeof appOrText === 'string') {
    const raw = appOrText.trim().toLowerCase();
    if (
      raw === 'app-4b' ||
      raw === 'app-captain' ||
      raw === '4b' ||
      raw.startsWith('4b ') ||
      raw.startsWith('4b—') ||
      raw.startsWith('4b —') ||
      raw.includes('النقل الذكي') ||
      raw.includes('كابتن مشاوير')
    ) {
      return '4b';
    }
    if (
      raw === 'app-wikala' ||
      raw === 'app-wekala' ||
      raw === 'wikala' ||
      raw === 'wekala' ||
      raw.includes('wikala') ||
      raw.includes('wekala') ||
      raw.includes('سوق وكالة') ||
      raw.includes('وكالة —') ||
      raw.includes('وكالة -') ||
      raw.includes('تطبيق وكالة')
    ) {
      return 'wikala';
    }
    if (
      raw === 'app-daro' ||
      raw === 'daro' ||
      raw.includes('daro') ||
      raw.includes('دارو') ||
      raw.includes('داره')
    ) {
      return 'daro';
    }
    return raw;
  }
  const byId = getAppCanonicalKey(String(appOrText.id || ''));
  if (byId === '4b' || byId === 'wikala' || byId === 'daro') return byId;
  const byName = getAppCanonicalKey(String(appOrText.name || ''));
  if (byName === '4b' || byName === 'wikala' || byName === 'daro') return byName;
  return String(appOrText.id || appOrText.name || '').trim().toLowerCase();
}

function getCanonicalAppSeedByKey(key: string): AppRecord | undefined {
  if (key === '4b') return INITIAL_APPS[0];
  if (key === 'wikala') return INITIAL_APPS[1];
  if (key === 'daro') return INITIAL_APPS[2];
  return undefined;
}

function getNaturalKeyForRow(
  tableId: TableId,
  row: Record<string, any>,
  appKeyById?: Map<string, string>
): string {
  const norm = (val: unknown) => String(val ?? '').trim().toLowerCase();
  if (tableId === 'apps') return `app::${getAppCanonicalKey(row)}`;
  if (tableId === 'deliverables') {
    const appKey = appKeyById?.get(String(row.app_id || '')) || getAppCanonicalKey(String(row.app_id || ''));
    return `dl::${appKey}::${norm(row.item)}`;
  }
  if (tableId === 'team') {
    const appKey = appKeyById?.get(String(row.app_id || '')) || getAppCanonicalKey(String(row.app_id || ''));
    return `tm::${appKey}::${norm(row.person)}::${norm(row.level)}`;
  }
  if (tableId === 'hardware_assets') return `hw::${norm(row.asset_code || row.name)}`;
  if (tableId === 'api_keys') return `api::${norm(row.key_label || `${row.provider}:${row.service}`)}`;
  if (tableId === 'payments') return `pay::${norm(row.paid_on)}::${norm(row.item)}`;
  return `${tableId}::${norm(row.name || row.id)}`;
}

function normalizeDeliverableStatusText(status: unknown): string {
  const s = String(status || '').trim();
  if (s === 'قيد التنفيذ' || s === 'جاري التنفيذ') return 'جاري';
  return s || 'لم يبدأ';
}

function deliverablePriorityScore(d: AnyRecord): number {
  let score = 0;
  if (UUID_REGEX.test(String(d.id || ''))) score += 10;
  if (d.status && d.status !== 'لم يبدأ') score += 5;
  if (d.received_on) score += 2;
  if (d.owner) score += 1;
  if (d.notes) score += 1;
  return score;
}

function deduplicateCrmAppsBundle(
  rawApps: AnyRecord[],
  rawDeliverables: AnyRecord[],
  rawTeam: AnyRecord[]
): {
  apps: AnyRecord[];
  deliverables: AnyRecord[];
  team: AnyRecord[];
  duplicateAppIds: string[];
  appKeyById: Map<string, string>;
  appIdByKey: Map<string, string>;
} {
  const groups = new Map<string, AnyRecord[]>();
  rawApps.forEach((app) => {
    const key = getAppCanonicalKey(app) || String(app.id || '');
    const arr = groups.get(key) || [];
    arr.push(app);
    groups.set(key, arr);
  });

  const remap = new Map<string, string>();
  const duplicateAppIds: string[] = [];
  const dedupedApps: AnyRecord[] = [];
  const appKeyById = new Map<string, string>();
  const appIdByKey = new Map<string, string>();

  const scoreAppRow = (row: AnyRecord) => {
    let s = 0;
    if (UUID_REGEX.test(String(row.id || ''))) s += 100;
    const nameStr = String(row.name || '');
    if (/wikala/i.test(nameStr) && !/wekala/i.test(nameStr)) s += 20;
    if (/wekala/i.test(nameStr)) s -= 20;
    if (String(row.id || '') !== 'app-captain') s += 5;
    return s;
  };

  groups.forEach((candidates, key) => {
    const sorted = [...candidates].sort((a, b) => scoreAppRow(b) - scoreAppRow(a));
    const winnerRaw = sorted[0];
    const seedMeta = getCanonicalAppSeedByKey(key);
    let winner = { ...winnerRaw };

    if (seedMeta) {
      const hasOldWekalaSpelling = /wekala/i.test(String(winner.name || '')) || /wekala/i.test(String(winner.description || ''));
      const isWikalaOrDaroNeedingHandoverUpdate =
        (key === 'wikala' || key === 'daro') &&
        (hasOldWekalaSpelling ||
          !String(winner.description || '').includes('الداش بورد') ||
          !String(winner.name || '').includes('الداش بورد'));

      if (key === '4b' || isWikalaOrDaroNeedingHandoverUpdate) {
        winner = {
          ...seedMeta,
          ...winner,
          id: winnerRaw.id,
          name: seedMeta.name,
          description: seedMeta.description,
          platforms: seedMeta.platforms,
          status:
            key === 'wikala' || key === 'daro'
              ? winnerRaw.status === 'تم الإطلاق' || winnerRaw.status === 'مكتمل'
                ? winnerRaw.status
                : 'جاري'
              : winnerRaw.status || seedMeta.status,
        };
      }
    }

    sorted.forEach((c) => {
      remap.set(String(c.id), String(winner.id));
      if (String(c.id) !== String(winner.id)) {
        duplicateAppIds.push(String(c.id));
      }
    });

    appKeyById.set(String(winner.id), key);
    appIdByKey.set(key, String(winner.id));
    dedupedApps.push(winner);
  });

  // Sort canonical apps in clean order: 4B -> WIKALA -> DARO -> custom
  const orderRank = (row: AnyRecord) => {
    const k = getAppCanonicalKey(row);
    if (k === '4b') return 0;
    if (k === 'wikala') return 1;
    if (k === 'daro') return 2;
    return 3;
  };
  dedupedApps.sort((a, b) => orderRank(a) - orderRank(b));

  // Remap & deduplicate deliverables
  const dlMap = new Map<string, AnyRecord>();
  rawDeliverables.forEach((rawDl) => {
    const targetAppId = remap.get(String(rawDl.app_id || '')) || String(rawDl.app_id || '');
    const appKey = appKeyById.get(targetAppId) || getAppCanonicalKey(targetAppId);
    const normalizedStatus = normalizeDeliverableStatusText(rawDl.status);
    let nextDl: AnyRecord = {
      ...rawDl,
      app_id: targetAppId,
      status: normalizedStatus,
    };

    if (appKey === 'wikala' || appKey === 'daro') {
      if (nextDl.item === 'لوحة تحكم الإدارة' && nextDl.status === 'لم يبدأ') {
        nextDl = {
          ...nextDl,
          status: 'تم الاستلام',
          owner: nextDl.owner || 'سامح ياسين',
          received_on: nextDl.received_on || '2026-12-02',
          notes: DASHBOARD_ONLY_RECEIVED_NOTE,
        };
      } else if (
        (nextDl.item === 'تطبيق الأندرويد' || nextDl.item === 'تطبيق iOS / نسخة الويب') &&
        !String(nextDl.notes || '').trim()
      ) {
        nextDl = {
          ...nextDl,
          notes: APK_PENDING_NOTE,
        };
      }
    }

    const dlKey = `${targetAppId}::${String(nextDl.item || '').trim().toLowerCase()}`;
    const prev = dlMap.get(dlKey);
    if (!prev || deliverablePriorityScore(nextDl) > deliverablePriorityScore(prev)) {
      dlMap.set(dlKey, nextDl);
    }
  });

  // Remap & deduplicate team
  const tmMap = new Map<string, AnyRecord>();
  rawTeam.forEach((rawTm) => {
    const targetAppId = remap.get(String(rawTm.app_id || '')) || String(rawTm.app_id || '');
    const nextTm: AnyRecord = { ...rawTm, app_id: targetAppId };
    const tmKey = `${targetAppId}::${String(nextTm.person || '').trim().toLowerCase()}::${String(nextTm.level || '').trim().toLowerCase()}`;
    const prev = tmMap.get(tmKey);
    if (!prev || (UUID_REGEX.test(String(nextTm.id || '')) && !UUID_REGEX.test(String(prev.id || '')))) {
      tmMap.set(tmKey, nextTm);
    }
  });

  return {
    apps: dedupedApps,
    deliverables: Array.from(dlMap.values()),
    team: Array.from(tmMap.values()),
    duplicateAppIds,
    appKeyById,
    appIdByKey,
  };
}

function mergeSeedRowsById(
  existing: AnyRecord[],
  seedRows: AnyRecord[],
  tableId?: TableId,
  appKeyById?: Map<string, string>,
  appIdByKey?: Map<string, string>
): AnyRecord[] {
  const seedById = new Map(seedRows.map((row) => [String(row.id), row]));
  const seedByNatural = new Map(
    seedRows.map((row) => [
      tableId ? getNaturalKeyForRow(tableId, row) : String(row.id),
      row,
    ])
  );
  const seenIds = new Set<string>();
  const seenNaturals = new Set<string>();

  const merged = existing.map((row) => {
    const natKey = tableId ? getNaturalKeyForRow(tableId, row, appKeyById) : String(row.id);
    seenIds.add(String(row.id));
    seenNaturals.add(natKey);
    const canonical = seedById.get(String(row.id)) || seedByNatural.get(natKey);
    if (!canonical) return row;

    // For deliverables, NEVER overwrite user-edited status/received_on/acceptance/owner unless untouched default
    if (tableId === 'deliverables') {
      const nextStatus = normalizeDeliverableStatusText(row.status);
      const isWikalaOrDaroDashboard =
        (getAppCanonicalKey(String(canonical.app_id || '')) === 'wikala' ||
          getAppCanonicalKey(String(canonical.app_id || '')) === 'daro') &&
        canonical.item === 'لوحة تحكم الإدارة';
      const shouldUpgradeDashboard = isWikalaOrDaroDashboard && nextStatus === 'لم يبدأ';

      return {
        ...canonical,
        ...row,
        id: row.id,
        app_id: row.app_id,
        status: shouldUpgradeDashboard ? canonical.status : nextStatus,
        owner: shouldUpgradeDashboard ? canonical.owner : row.owner ?? canonical.owner,
        received_on: shouldUpgradeDashboard
          ? canonical.received_on
          : row.received_on ?? canonical.received_on,
        notes: row.notes || canonical.notes,
      };
    }

    // Refresh canonical metadata while keeping existing UUID id and user statuses if modified
    return {
      ...canonical,
      ...row,
      id: row.id,
      app_id: row.app_id ?? canonical.app_id,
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
    const natKey = tableId ? getNaturalKeyForRow(tableId, seedRow) : String(seedRow.id);
    if (!seenIds.has(String(seedRow.id)) && !seenNaturals.has(natKey)) {
      let rowToAdd = seedRow;
      if ((tableId === 'deliverables' || tableId === 'team') && appIdByKey) {
        const seedAppKey = getAppCanonicalKey(String(seedRow.app_id || ''));
        const mappedAppId = appIdByKey.get(seedAppKey);
        if (mappedAppId) {
          rowToAdd = { ...seedRow, app_id: mappedAppId };
        }
      }
      merged.push(rowToAdd);
      seenNaturals.add(natKey);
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

      const preApps = Array.isArray(parsed.apps) ? parsed.apps : [];
      const preDeliverables = Array.isArray(parsed.deliverables) ? parsed.deliverables : [];
      const preTeam = Array.isArray(parsed.team) ? parsed.team : [];

      const deduped = deduplicateCrmAppsBundle(preApps, preDeliverables, preTeam);
      const mergedApps = mergeSeedRowsById(deduped.apps, fresh.apps, 'apps');
      const finalBundle = deduplicateCrmAppsBundle(mergedApps, deduped.deliverables, deduped.team);

      synced.apps = finalBundle.apps;
      synced.deliverables = mergeSeedRowsById(
        finalBundle.deliverables,
        fresh.deliverables,
        'deliverables',
        finalBundle.appKeyById,
        finalBundle.appIdByKey
      );
      synced.team = mergeSeedRowsById(
        finalBundle.team,
        fresh.team,
        'team',
        finalBundle.appKeyById,
        finalBundle.appIdByKey
      );

      (Object.keys(fresh) as TableId[]).forEach((tableId) => {
        if (tableId === 'apps' || tableId === 'deliverables' || tableId === 'team') return;
        const currentRows = Array.isArray(parsed[tableId]) ? parsed[tableId]! : [];
        synced[tableId] = mergeSeedRowsById(currentRows, fresh[tableId], tableId);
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
    preserveFields: Array<keyof T> = [],
    purgedIds?: Set<string>
  ) => {
    const storageKey = MESHAWIR_CACHE_PREFIX + key;
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      window.localStorage.setItem(storageKey, JSON.stringify(seed));
      return;
    }
    try {
      const rawExisting = JSON.parse(raw) as T[];
      const existing = purgedIds ? rawExisting.filter((item) => !purgedIds.has(item.id)) : rawExisting;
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
  syncById<ProjectTaskItem>(
    'project_tasks',
    MESHAWIR_TASKS,
    ['status'],
    new Set(['t-12', 't-13'])
  );
  syncById<SystemInquiryItem>('system_inquiries', MESHAWIR_INQUIRIES, ['answered', 'answer']);
  syncById<VerificationMatrixItem>(
    'verification_30',
    VERIFICATION_MATRIX_30,
    ['status', 'verificationNote'],
    new Set(['v-29'])
  );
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

  // Reset V1.2 workspace local caches to clean seeds if no custom user items exist, or normalize honorifics cleanly
  const cleanWorkspaceTexts = (raw: string): string =>
    raw
      .replace(/\s*—\s*(?:مسؤول التكنولوجيا|مهندس البنية التحتية والشبكات|مالك الشركة|مدير المالية|محاسب مراجعة|مدير العمليات|مديرا العمليات|مساعد الدعم الفني|مستشار قانوني|مسؤول التسويق والدعاية|محلل بيانات العمليات|قائد فريق خدمة العملاء|محاسب قانوني خارجي|مطور واجهات ويب)/g, '')
      .replace(new RegExp('\\u0627\\u0644\\u0623\\u0633\\u062a\\u0627\\u0630\\s+', 'g'), '')
      .replace(new RegExp('\\u0623\\u0633\\u062a\\u0627\\u0630\\s+', 'g'), '')
      .replace(new RegExp('\\u0627\\u0644\\u0633\\u064a\\u0627\\u062f\\u064a\\u0629', 'g'), 'المباشرة')
      .replace(new RegExp('\\u0627\\u0644\\u0633\\u064a\\u0627\\u062f\\u064a', 'g'), 'المباشر')
      .replace(new RegExp('\\u0633\\u064a\\u0627\\u062f\\u064a\\u0629', 'g'), 'مباشرة')
      .replace(new RegExp('\\u0633\\u064a\\u0627\\u062f\\u064a', 'g'), 'مباشر')
      .replace(new RegExp('\\u0645/\\s+', 'g'), '')
      .replace(new RegExp('\\u0623/\\s+', 'g'), '');

  [
    DOCUMENTS_CACHE_KEY,
    LEGAL_RECORDS_CACHE_KEY,
    OPERATIONS_CASES_CACHE_KEY,
    LEDGER_ENTRIES_CACHE_KEY,
    APPROVAL_REQUESTS_CACHE_KEY,
    DECISIONS_36_CACHE_KEY,
    TASK_ASSIGNMENTS_CACHE_KEY,
  ].forEach((cacheKey) => {
    try {
      const val = window.localStorage.getItem(cacheKey);
      if (val) {
        window.localStorage.setItem(cacheKey, cleanWorkspaceTexts(val));
      }
    } catch {
      // ignore storage errors
    }
  });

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

interface PendingCrmOp {
  op: 'insert' | 'update' | 'delete';
  tableId: TableId;
  id: string;
  payload?: Record<string, any>;
  naturalHint?: AnyRecord | null;
  queuedAt: string;
}

function readPendingCrmOps(): PendingCrmOp[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PENDING_CRM_OPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingCrmOp[]) : [];
  } catch {
    return [];
  }
}

function writePendingCrmOps(ops: PendingCrmOp[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PENDING_CRM_OPS_KEY, JSON.stringify(ops));
  } catch {
    // ignore quota
  }
}

function enqueuePendingCrmOp(op: PendingCrmOp): void {
  const current = readPendingCrmOps().filter(
    (item) => !(item.tableId === op.tableId && item.id === op.id && op.op !== 'insert')
  );
  current.push(op);
  writePendingCrmOps(current);
}

function stripNonColumnFieldsForTable(tableId: TableId, payload: Record<string, any>): Record<string, any> {
  const copy = { ...payload };
  delete copy.id;
  delete copy.created_at;
  if (tableId !== 'deliverables' && tableId !== 'team') {
    // Keep as-is
  }
  return copy;
}

async function resolveRemoteAppId(
  sb: ReturnType<typeof getSupabaseClient>,
  candidateAppId: string | null | undefined,
  localApps?: AnyRecord[]
): Promise<string | null> {
  if (!candidateAppId) return null;
  const rawId = String(candidateAppId);
  if (UUID_REGEX.test(rawId)) return rawId;

  const matchedLocal = (localApps || getLocalDb().apps || []).find((a) => String(a.id) === rawId);
  const canonicalKey = getAppCanonicalKey(matchedLocal || rawId);

  const { data: remoteApps } = await sb.from('apps').select('id, name');
  if (Array.isArray(remoteApps) && remoteApps.length > 0) {
    const found = remoteApps.find((r: any) => getAppCanonicalKey(r) === canonicalKey);
    if (found?.id) return String(found.id);
  }

  const seed = getCanonicalAppSeedByKey(canonicalKey) || matchedLocal;
  if (seed) {
    const newAppId = generateUuidV4();
    const { data: inserted } = await sb
      .from('apps')
      .insert({
        id: newAppId,
        name: seed.name,
        description: seed.description || null,
        platforms: seed.platforms || null,
        start_date: seed.start_date || null,
        launch_date: seed.launch_date || null,
        status: seed.status || 'جاري',
      })
      .select('id')
      .single();
    if (inserted?.id) return String(inserted.id);
  }
  return null;
}

async function findRemoteCrmRowId(
  sb: ReturnType<typeof getSupabaseClient>,
  tableId: TableId,
  rowHint: Record<string, any> | null | undefined
): Promise<string | null> {
  if (!rowHint) return null;
  if (UUID_REGEX.test(String(rowHint.id || ''))) {
    return String(rowHint.id);
  }

  if (tableId === 'apps') {
    const key = getAppCanonicalKey(rowHint);
    const { data } = await sb.from('apps').select('id, name');
    const match = (data || []).find((r: any) => getAppCanonicalKey(r) === key);
    return match?.id ? String(match.id) : null;
  }

  if (tableId === 'deliverables') {
    const remoteAppId = await resolveRemoteAppId(sb, rowHint.app_id);
    if (!remoteAppId || !rowHint.item) return null;
    const { data } = await sb
      .from('deliverables')
      .select('id, item')
      .eq('app_id', remoteAppId)
      .eq('item', rowHint.item);
    return data && data[0]?.id ? String(data[0].id) : null;
  }

  if (tableId === 'team') {
    const remoteAppId = await resolveRemoteAppId(sb, rowHint.app_id);
    if (!remoteAppId || !rowHint.person) return null;
    const { data } = await sb
      .from('team')
      .select('id, person, level')
      .eq('app_id', remoteAppId)
      .eq('person', rowHint.person);
    const match = (data || []).find(
      (r: any) => !rowHint.level || String(r.level || '') === String(rowHint.level || '')
    );
    return match?.id ? String(match.id) : null;
  }

  if (rowHint.name) {
    const { data } = await sb.from(tableId).select('id, name').eq('name', rowHint.name);
    return data && data[0]?.id ? String(data[0].id) : null;
  }
  if (rowHint.asset_code) {
    const { data } = await sb.from(tableId).select('id, asset_code').eq('asset_code', rowHint.asset_code);
    return data && data[0]?.id ? String(data[0].id) : null;
  }
  return null;
}

function replaceLocalRowId(tableId: TableId, oldId: string, newId: string): void {
  if (!oldId || !newId || oldId === newId) return;
  const db = getLocalDb();
  db[tableId] = (db[tableId] || []).map((r) => (String(r.id) === oldId ? { ...r, id: newId } : r));
  if (tableId === 'apps') {
    db.deliverables = (db.deliverables || []).map((d) =>
      String(d.app_id) === oldId ? { ...d, app_id: newId } : d
    );
    db.team = (db.team || []).map((t) =>
      String(t.app_id) === oldId ? { ...t, app_id: newId } : t
    );
  }
  saveLocalDb(db);
}

let flushInFlightPromise: Promise<void> | null = null;
async function flushPendingCrmOps(): Promise<void> {
  if (flushInFlightPromise) return flushInFlightPromise;
  const ops = readPendingCrmOps();
  if (ops.length === 0) return;

  flushInFlightPromise = (async () => {
    const sb = getSupabaseClient();
    const remaining: PendingCrmOp[] = [];
    for (let idx = 0; idx < ops.length; idx++) {
      const item = ops[idx];
      try {
        if (!(await isSupabaseTableReady(item.tableId))) {
          remaining.push(item);
          continue;
        }
        if (item.op === 'insert' && item.payload) {
          const clean = stripNonColumnFieldsForTable(item.tableId, item.payload);
          if ((item.tableId === 'deliverables' || item.tableId === 'team') && clean.app_id) {
            clean.app_id = (await resolveRemoteAppId(sb, clean.app_id)) || clean.app_id;
          }
          const idToUse = UUID_REGEX.test(item.id) ? item.id : generateUuidV4();
          const { error } = await sb.from(item.tableId).upsert({ id: idToUse, ...clean }, { onConflict: 'id' });
          if (error) {
            remaining.push(item);
          } else if (idToUse !== item.id) {
            replaceLocalRowId(item.tableId, item.id, idToUse);
          }
        } else if (item.op === 'update' && item.payload) {
          const clean = stripNonColumnFieldsForTable(item.tableId, item.payload);
          if ((item.tableId === 'deliverables' || item.tableId === 'team') && clean.app_id) {
            clean.app_id = (await resolveRemoteAppId(sb, clean.app_id)) || clean.app_id;
          }
          let targetId = UUID_REGEX.test(item.id)
            ? item.id
            : await findRemoteCrmRowId(sb, item.tableId, item.naturalHint || item.payload);

          if (targetId) {
            const { data, error } = await sb
              .from(item.tableId)
              .update(clean)
              .eq('id', targetId)
              .select('id');
            if (error) {
              remaining.push(item);
            } else if (!data || data.length === 0) {
              const fallbackRemoteId = await findRemoteCrmRowId(
                sb,
                item.tableId,
                item.naturalHint || item.payload
              );
              if (fallbackRemoteId) {
                const { error: err2 } = await sb
                  .from(item.tableId)
                  .update(clean)
                  .eq('id', fallbackRemoteId);
                if (err2) remaining.push(item);
                else replaceLocalRowId(item.tableId, item.id, fallbackRemoteId);
              } else {
                const newId = UUID_REGEX.test(item.id) ? item.id : generateUuidV4();
                const { error: errIns } = await sb
                  .from(item.tableId)
                  .insert({ id: newId, ...clean });
                if (errIns) remaining.push(item);
                else replaceLocalRowId(item.tableId, item.id, newId);
              }
            } else if (targetId !== item.id) {
              replaceLocalRowId(item.tableId, item.id, targetId);
            }
          } else {
            const newId = generateUuidV4();
            const { error: errIns } = await sb.from(item.tableId).insert({ id: newId, ...clean });
            if (errIns) remaining.push(item);
            else replaceLocalRowId(item.tableId, item.id, newId);
          }
        } else if (item.op === 'delete') {
          const targetId = UUID_REGEX.test(item.id)
            ? item.id
            : await findRemoteCrmRowId(sb, item.tableId, item.naturalHint);
          if (targetId) {
            const { error } = await sb.from(item.tableId).delete().eq('id', targetId);
            if (error) remaining.push(item);
          }
        }
      } catch {
        remaining.push(item);
      }
    }
    writePendingCrmOps(remaining);
  })();

  try {
    await flushInFlightPromise;
  } finally {
    flushInFlightPromise = null;
  }
}

let reconcileCrmPromise: Promise<void> | null = null;
async function reconcileSupabaseCrmIfNeeded(force = false): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!force && window.localStorage.getItem(CRM_SB_RECONCILE_KEY) === SEED_SYNC_VERSION) {
    return;
  }
  if (reconcileCrmPromise) return reconcileCrmPromise;

  reconcileCrmPromise = (async () => {
    try {
      await flushPendingCrmOps();
      const readyApps = await isSupabaseTableReady('apps');
      const readyDeliv = await isSupabaseTableReady('deliverables');
      const readyTeam = await isSupabaseTableReady('team');
      if (!readyApps || !readyDeliv) return;

      const sb = getSupabaseClient();
      const [appsRes, dlRes, tmRes] = await Promise.all([
        sb.from('apps').select('*').order('created_at'),
        sb.from('deliverables').select('*').order('created_at'),
        readyTeam ? sb.from('team').select('*').order('created_at') : Promise.resolve({ data: [], error: null }),
      ]);
      if (appsRes.error || dlRes.error) return;

      const remoteApps = Array.isArray(appsRes.data) ? (appsRes.data as AnyRecord[]) : [];
      const remoteDls = Array.isArray(dlRes.data) ? (dlRes.data as AnyRecord[]) : [];
      const remoteTeam = Array.isArray(tmRes.data) ? (tmRes.data as AnyRecord[]) : [];

      const localDb = getLocalDb();

      // If Supabase apps table is empty, seed all canonical apps + deliverables + team with valid UUIDs
      if (remoteApps.length === 0) {
        const keyToUuid = new Map<string, string>();
        const appPayloads = INITIAL_APPS.map((a) => {
          const newId = generateUuidV4();
          keyToUuid.set(getAppCanonicalKey(a), newId);
          return {
            id: newId,
            name: a.name,
            description: a.description || null,
            platforms: a.platforms || null,
            start_date: a.start_date || null,
            launch_date: a.launch_date || null,
            status: a.status || 'جاري',
          };
        });
        const { error: insAppErr } = await sb.from('apps').upsert(appPayloads, { onConflict: 'id' });
        if (insAppErr) return;

        const dlPayloads = (localDb.deliverables || []).map((d) => {
          const appKey = getAppCanonicalKey(
            (localDb.apps || []).find((a) => String(a.id) === String(d.app_id)) || String(d.app_id)
          );
          const clean = stripNonColumnFieldsForTable('deliverables', d);
          return {
            id: UUID_REGEX.test(String(d.id || '')) ? String(d.id) : generateUuidV4(),
            ...clean,
            app_id: keyToUuid.get(appKey) || appPayloads[0].id,
          };
        });
        if (dlPayloads.length > 0) {
          await sb.from('deliverables').upsert(dlPayloads, { onConflict: 'id' });
        }

        if (readyTeam && (localDb.team || []).length > 0) {
          const tmPayloads = (localDb.team || []).map((t) => {
            const appKey = getAppCanonicalKey(
              (localDb.apps || []).find((a) => String(a.id) === String(t.app_id)) || String(t.app_id)
            );
            const clean = stripNonColumnFieldsForTable('team', t);
            return {
              id: UUID_REGEX.test(String(t.id || '')) ? String(t.id) : generateUuidV4(),
              ...clean,
              app_id: keyToUuid.get(appKey) || appPayloads[0].id,
            };
          });
          await sb.from('team').upsert(tmPayloads, { onConflict: 'id' });
        }

        window.localStorage.setItem(CRM_SB_RECONCILE_KEY, SEED_SYNC_VERSION);
        return;
      }

      // Deduplicate existing Supabase apps (e.g. WEKALA vs WIKALA) & reconcile WIKALA / DARO handover updates
      const bundle = deduplicateCrmAppsBundle(remoteApps, remoteDls, remoteTeam);

      // Ensure every canonical app exists in Supabase
      for (const seedApp of INITIAL_APPS) {
        const k = getAppCanonicalKey(seedApp);
        if (!bundle.appIdByKey.has(k)) {
          const newId = generateUuidV4();
          const created = {
            id: newId,
            name: seedApp.name,
            description: seedApp.description || null,
            platforms: seedApp.platforms || null,
            start_date: seedApp.start_date || null,
            launch_date: seedApp.launch_date || null,
            status: seedApp.status || 'جاري',
          };
          const { error } = await sb.from('apps').insert(created);
          if (!error) {
            bundle.apps.push(created);
            bundle.appIdByKey.set(k, newId);
            bundle.appKeyById.set(newId, k);
          }
        }
      }

      // Update any changed app metadata (e.g. removing WEKALA spelling or updating WIKALA/DARO dashboard status)
      const remoteAppById = new Map(remoteApps.map((r) => [String(r.id), r]));
      for (const app of bundle.apps) {
        const orig = remoteAppById.get(String(app.id));
        if (
          orig &&
          (orig.name !== app.name ||
            orig.description !== app.description ||
            orig.platforms !== app.platforms ||
            orig.status !== app.status)
        ) {
          await sb
            .from('apps')
            .update({
              name: app.name,
              description: app.description || null,
              platforms: app.platforms || null,
              status: app.status || null,
            })
            .eq('id', app.id);
        }
      }

      // Merge any non-default local deliverable edits into Supabase if local had edits that never reached Supabase
      const localDeliverables = localDb.deliverables || [];
      const localAppById = new Map((localDb.apps || []).map((a) => [String(a.id), a]));
      const localEditedByNat = new Map<string, AnyRecord>();
      localDeliverables.forEach((ld) => {
        const lApp = localAppById.get(String(ld.app_id || ''));
        const appKey = getAppCanonicalKey(lApp || String(ld.app_id || ''));
        const nat = `${appKey}::${String(ld.item || '').trim().toLowerCase()}`;
        if (ld.status && ld.status !== 'لم يبدأ' && !UUID_REGEX.test(String(ld.id || ''))) {
          localEditedByNat.set(nat, ld);
        }
      });

      // Upsert canonical/updated deliverables and add missing template items for any app
      const remoteDlById = new Map(remoteDls.map((r) => [String(r.id), r]));
      const keptDlIds = new Set<string>();
      const dlUpserts: AnyRecord[] = [];
      const dlKeysPresent = new Set<string>();

      for (const dl of bundle.deliverables) {
        const idStr = String(dl.id);
        keptDlIds.add(idStr);
        const appKey = bundle.appKeyById.get(String(dl.app_id)) || getAppCanonicalKey(String(dl.app_id));
        const nat = `${appKey}::${String(dl.item || '').trim().toLowerCase()}`;
        dlKeysPresent.add(nat);

        let effective = dl;
        const localUnsynced = localEditedByNat.get(nat);
        if (localUnsynced && effective.status === 'لم يبدأ') {
          effective = {
            ...effective,
            status: normalizeDeliverableStatusText(localUnsynced.status),
            received_on: localUnsynced.received_on ?? effective.received_on,
            owner: localUnsynced.owner ?? effective.owner,
            notes: localUnsynced.notes ?? effective.notes,
          };
        }

        const orig = remoteDlById.get(idStr);
        if (
          !orig ||
          orig.app_id !== effective.app_id ||
          orig.status !== effective.status ||
          orig.notes !== effective.notes ||
          orig.received_on !== effective.received_on ||
          orig.owner !== effective.owner
        ) {
          dlUpserts.push({
            id: UUID_REGEX.test(idStr) ? idStr : generateUuidV4(),
            app_id: effective.app_id,
            stage: effective.stage,
            item: effective.item,
            owner: effective.owner ?? null,
            start_date: effective.start_date ?? null,
            end_date: effective.end_date ?? null,
            received_on: effective.received_on ?? null,
            status: effective.status || 'لم يبدأ',
            acceptance: effective.acceptance || 'لم يُختبر',
            notes: effective.notes ?? null,
          });
        }
      }

      // Ensure all 22 template items exist for 4B, WIKALA, DARO in Supabase
      const freshDeliverables = buildInitialLocalDb().deliverables;
      freshDeliverables.forEach((seedDl) => {
        const seedAppKey = getAppCanonicalKey(String(seedDl.app_id || ''));
        const nat = `${seedAppKey}::${String(seedDl.item || '').trim().toLowerCase()}`;
        const targetAppId = bundle.appIdByKey.get(seedAppKey);
        if (targetAppId && !dlKeysPresent.has(nat)) {
          const clean = stripNonColumnFieldsForTable('deliverables', seedDl);
          dlUpserts.push({
            id: generateUuidV4(),
            ...clean,
            app_id: targetAppId,
          });
          dlKeysPresent.add(nat);
        }
      });

      if (dlUpserts.length > 0) {
        await sb.from('deliverables').upsert(dlUpserts, { onConflict: 'id' });
      }

      // Remove duplicate deliverables from Supabase (that collapsed during deduplication)
      const duplicateDlIds = remoteDls
        .map((r) => String(r.id))
        .filter((id) => !keptDlIds.has(id));
      if (duplicateDlIds.length > 0) {
        await sb.from('deliverables').delete().in('id', duplicateDlIds);
      }

      // Reassign/deduplicate team rows from any dropped duplicate app
      if (readyTeam && bundle.duplicateAppIds.length > 0) {
        const remoteTmById = new Map(remoteTeam.map((r) => [String(r.id), r]));
        const keptTmIds = new Set<string>();
        const tmUpdates: AnyRecord[] = [];
        for (const tm of bundle.team) {
          keptTmIds.add(String(tm.id));
          const orig = remoteTmById.get(String(tm.id));
          if (orig && orig.app_id !== tm.app_id) {
            tmUpdates.push({ id: tm.id, app_id: tm.app_id });
          }
        }
        for (const upd of tmUpdates) {
          await sb.from('team').update({ app_id: upd.app_id }).eq('id', upd.id);
        }
        const dupTmIds = remoteTeam
          .map((r) => String(r.id))
          .filter((id) => !keptTmIds.has(id));
        if (dupTmIds.length > 0) {
          await sb.from('team').delete().in('id', dupTmIds);
        }
      }

      // Finally delete duplicate apps (like redundant WEKALA row)
      if (bundle.duplicateAppIds.length > 0) {
        await sb.from('apps').delete().in('id', bundle.duplicateAppIds);
      }

      window.localStorage.setItem(CRM_SB_RECONCILE_KEY, SEED_SYNC_VERSION);
    } catch {
      // Non-fatal; will retry automatically next fetch
    }
  })();

  try {
    await reconcileCrmPromise;
  } finally {
    reconcileCrmPromise = null;
  }
}

export async function listTableRows(tableId: TableId): Promise<AnyRecord[]> {
  try {
    await flushPendingCrmOps();
    if (tableId === 'apps' || tableId === 'deliverables' || tableId === 'team') {
      await reconcileSupabaseCrmIfNeeded();
    }
  } catch {
    // proceed cleanly
  }

  const localRows = getLocalDb()[tableId] || [];
  try {
    if (!(await isSupabaseTableReady(tableId))) return [...localRows];
    const sb = getSupabaseClient();
    const { data, error } = await sb.from(tableId).select('*').order('created_at');
    if (!error && Array.isArray(data)) {
      if (data.length === 0 && localRows.length > 0) {
        // Auto-seed empty Supabase CRM table from local state using valid UUIDs
        const seededPayloads = await Promise.all(
          localRows.map(async (row) => {
            const clean = stripNonColumnFieldsForTable(tableId, row);
            if ((tableId === 'deliverables' || tableId === 'team') && clean.app_id) {
              clean.app_id = (await resolveRemoteAppId(sb, clean.app_id)) || clean.app_id;
            }
            return {
              id: UUID_REGEX.test(String(row.id || '')) ? String(row.id) : generateUuidV4(),
              ...clean,
            };
          })
        );
        const { error: seedErr } = await sb.from(tableId).upsert(seededPayloads, { onConflict: 'id' });
        if (!seedErr) {
          const db = getLocalDb();
          db[tableId] = seededPayloads as AnyRecord[];
          saveLocalDb(db);
          return seededPayloads;
        }
      } else if (data.length > 0) {
        let rowsToStore = data as AnyRecord[];
        if (tableId === 'apps') {
          const byKey = new Map<string, AnyRecord>();
          rowsToStore.forEach((app) => {
            const key = getAppCanonicalKey(app) || String(app.id);
            const prev = byKey.get(key);
            if (!prev || (/wekala/i.test(String(prev.name || '')) && !/wekala/i.test(String(app.name || '')))) {
              byKey.set(key, app);
            }
          });
          rowsToStore = Array.from(byKey.values());
        } else if (tableId === 'deliverables') {
          rowsToStore = rowsToStore.map((d) => ({
            ...d,
            status: normalizeDeliverableStatusText(d.status),
          }));
        }

        // Preserve any unsynced offline mutations on top of remote rows
        const pendingForTable = readPendingCrmOps().filter((op) => op.tableId === tableId);
        if (pendingForTable.length > 0) {
          pendingForTable.forEach((op) => {
            if (op.op === 'delete') {
              rowsToStore = rowsToStore.filter((r) => String(r.id) !== op.id);
            } else if (op.op === 'update' && op.payload) {
              const nat = getNaturalKeyForRow(tableId, op.payload);
              rowsToStore = rowsToStore.map((r) =>
                String(r.id) === op.id || getNaturalKeyForRow(tableId, r) === nat
                  ? { ...r, ...op.payload, id: r.id }
                  : r
              );
            } else if (op.op === 'insert' && op.payload) {
              if (!rowsToStore.some((r) => String(r.id) === op.id)) {
                rowsToStore.push({ id: op.id, ...op.payload });
              }
            }
          });
        }

        const db = getLocalDb();
        db[tableId] = rowsToStore;
        saveLocalDb(db);
        return rowsToStore;
      }
    }
  } catch {
    // Fallback cleanly to local seeded rows when offline or RLS blocks anon
  }
  return [...localRows];
}

export async function listAppsRef(): Promise<Array<{ id: string; name: string }>> {
  const rows = await listTableRows('apps');
  return rows.map((a) => ({ id: a.id, name: a.name }));
}

const SENSITIVE_AUDIT_KEY_REGEX = /(password|passwd|secret|token|api_?key|private_?key|credential)/i;

export function sanitizeAuditValues(
  obj: Record<string, any> | null | undefined
): Record<string, any> | null {
  if (!obj || typeof obj !== 'object') return null;
  const out: Record<string, any> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (
      k !== 'key_label' &&
      k !== 'secret_location' &&
      SENSITIVE_AUDIT_KEY_REGEX.test(k)
    ) {
      return;
    }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = sanitizeAuditValues(v);
    } else {
      out[k] = v;
    }
  });
  return out;
}

function getCurrentActorLabel(): string {
  try {
    const u = getActiveUser();
    if (u) return u.displayLabel;
  } catch {
    // ignore
  }
  return 'سامح ياسين';
}

export function getAuditLogsLocal(): AuditLogRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AUDIT_LOG_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AuditLogRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAuditLogsLocal(rows: AuditLogRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIT_LOG_CACHE_KEY, JSON.stringify(rows.slice(0, 300)));
  } catch {
    // ignore quota
  }
}

export async function loadAuditLogs(): Promise<AuditLogRecord[]> {
  const local = getAuditLogsLocal();
  try {
    if (!(await isSupabaseTableReady('audit_log'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('audit_log')
      .select('*')
      .order('changed_at', { ascending: false })
      .limit(200);
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped: AuditLogRecord[] = data.map((r: any) => ({
        id: r.id,
        table_name: r.table_name,
        record_id: r.record_id,
        action: r.action,
        old_values: sanitizeAuditValues(r.old_values),
        new_values: sanitizeAuditValues(r.new_values),
        changed_by: r.changed_by || 'النظام',
        changed_at: r.changed_at,
      }));
      writeAuditLogsLocal(mapped);
      return mapped;
    }
  } catch {
    // fallback cleanly
  }
  return local;
}

export async function recordAuditLog(params: {
  tableName: string;
  recordId: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  oldValues?: Record<string, any> | null;
  newValues?: Record<string, any> | null;
  changedBy?: string;
}): Promise<AuditLogRecord> {
  const entry: AuditLogRecord = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    table_name: params.tableName,
    record_id: String(params.recordId),
    action: params.action,
    old_values: sanitizeAuditValues(params.oldValues ?? null),
    new_values: sanitizeAuditValues(params.newValues ?? null),
    changed_by: params.changedBy || getCurrentActorLabel(),
    changed_at: new Date().toISOString(),
  };
  const next = [entry, ...getAuditLogsLocal()].slice(0, 300);
  writeAuditLogsLocal(next);

  try {
    if (await isSupabaseTableReady('audit_log')) {
      const sb = getSupabaseClient();
      await sb.from('audit_log').insert(entry);
    }
  } catch {
    // local audit log saved
  }
  try {
    if (await isSupabaseTableReady('audit_logs')) {
      const sb = getSupabaseClient();
      await sb.from('audit_logs').insert({
        id: entry.id,
        actor_name: entry.changed_by,
        action_type: entry.action,
        target_table: entry.table_name,
        target_id: entry.record_id,
        details: `${entry.action} on ${entry.table_name} (${entry.record_id})`,
        previous_state: entry.old_values,
        new_state: entry.new_values,
        created_at: entry.changed_at,
      });
    }
  } catch {
    // optional audit_logs sync
  }
  return entry;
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
          item: r.name || r.title,
          amount: r.amount ?? r.installment_amount ?? null,
          due_date: r.due_date,
          days_left: daysLeft(r.due_date) ?? 0,
        });
      }
    });
  };
  pushRows('الاتصالات', db.telecom_lines || []);
  pushRows('الدومينات والاستضافة', db.domains || []);
  pushRows('مزودو الخدمات', db.providers || []);
  pushRows('جدول الدفعات WE', getPaymentScheduleLocal());
  return out.sort((a, b) => a.due_date.localeCompare(b.due_date));
}

export async function insertTableRow(tableId: TableId, payload: Record<string, any>): Promise<void> {
  const db = getLocalDb();
  const newId = generateUuidV4();
  const now = new Date().toISOString();
  const row: AnyRecord = { id: newId, created_at: now, ...payload };
  db[tableId] = [...(db[tableId] || []), row];
  saveLocalDb(db);
  notifyLocalDataChanged(tableId);

  let synced = false;
  try {
    if (await isSupabaseTableReady(tableId)) {
      const sb = getSupabaseClient();
      const clean = stripNonColumnFieldsForTable(tableId, payload);
      if ((tableId === 'deliverables' || tableId === 'team') && clean.app_id) {
        clean.app_id = (await resolveRemoteAppId(sb, clean.app_id, db.apps)) || clean.app_id;
      }
      const { data, error } = await sb
        .from(tableId)
        .insert({ id: newId, ...clean })
        .select('*')
        .single();
      if (!error && data) {
        const nextDb = getLocalDb();
        nextDb[tableId] = (nextDb[tableId] || []).map((r) => (String(r.id) === newId ? data : r));
        saveLocalDb(nextDb);
        synced = true;
      }
    }
  } catch {
    // Will queue below
  }

  if (!synced) {
    enqueuePendingCrmOp({
      op: 'insert',
      tableId,
      id: newId,
      payload: row,
      naturalHint: row,
      queuedAt: now,
    });
  }

  await recordAuditLog({
    tableName: tableId,
    recordId: newId,
    action: 'INSERT',
    oldValues: null,
    newValues: row,
  });
}

export async function updateTableRow(
  tableId: TableId,
  id: string,
  payload: Record<string, any>
): Promise<void> {
  const db = getLocalDb();
  const oldRow = (db[tableId] || []).find((row) => String(row.id) === String(id)) || null;
  db[tableId] = (db[tableId] || []).map((row) =>
    String(row.id) === String(id) ? { ...row, ...payload } : row
  );
  const newRow: AnyRecord = (db[tableId] || []).find((row) => String(row.id) === String(id)) || {
    id: String(id),
    ...oldRow,
    ...payload,
  };
  saveLocalDb(db);
  notifyLocalDataChanged(tableId);

  let synced = false;
  let effectiveId = String(id);
  try {
    if (await isSupabaseTableReady(tableId)) {
      const sb = getSupabaseClient();
      const clean = stripNonColumnFieldsForTable(tableId, payload);
      if ((tableId === 'deliverables' || tableId === 'team') && clean.app_id) {
        clean.app_id = (await resolveRemoteAppId(sb, clean.app_id, db.apps)) || clean.app_id;
      }

      if (UUID_REGEX.test(effectiveId)) {
        const { data, error } = await sb
          .from(tableId)
          .update(clean)
          .eq('id', effectiveId)
          .select('id');
        if (!error && Array.isArray(data) && data.length > 0) {
          synced = true;
        } else if (!error) {
          const remoteId = await findRemoteCrmRowId(sb, tableId, newRow);
          if (remoteId) {
            const { error: err2 } = await sb.from(tableId).update(clean).eq('id', remoteId);
            if (!err2) {
              replaceLocalRowId(tableId, effectiveId, remoteId);
              effectiveId = remoteId;
              synced = true;
            }
          } else {
            const insertPayload = stripNonColumnFieldsForTable(tableId, newRow);
            if ((tableId === 'deliverables' || tableId === 'team') && insertPayload.app_id) {
              insertPayload.app_id =
                (await resolveRemoteAppId(sb, insertPayload.app_id, db.apps)) ||
                insertPayload.app_id;
            }
            const { error: errIns } = await sb
              .from(tableId)
              .upsert({ id: effectiveId, ...insertPayload }, { onConflict: 'id' });
            if (!errIns) synced = true;
          }
        }
      } else {
        // Legacy non-UUID local id: find or create matching Supabase UUID row automatically
        const remoteId = await findRemoteCrmRowId(sb, tableId, oldRow || newRow);
        if (remoteId) {
          const { error: err2 } = await sb.from(tableId).update(clean).eq('id', remoteId);
          if (!err2) {
            replaceLocalRowId(tableId, effectiveId, remoteId);
            effectiveId = remoteId;
            synced = true;
          }
        } else {
          const freshId = generateUuidV4();
          const insertPayload = stripNonColumnFieldsForTable(tableId, newRow);
          if ((tableId === 'deliverables' || tableId === 'team') && insertPayload.app_id) {
            insertPayload.app_id =
              (await resolveRemoteAppId(sb, insertPayload.app_id, db.apps)) || insertPayload.app_id;
          }
          const { error: errIns } = await sb.from(tableId).insert({ id: freshId, ...insertPayload });
          if (!errIns) {
            replaceLocalRowId(tableId, effectiveId, freshId);
            effectiveId = freshId;
            synced = true;
          }
        }
      }
    }
  } catch {
    // Queue below for auto-retry
  }

  if (!synced) {
    enqueuePendingCrmOp({
      op: 'update',
      tableId,
      id: effectiveId,
      payload: newRow,
      naturalHint: oldRow || newRow,
      queuedAt: new Date().toISOString(),
    });
  }

  await recordAuditLog({
    tableName: tableId,
    recordId: effectiveId,
    action: 'UPDATE',
    oldValues: oldRow,
    newValues: newRow,
  });
}

export async function deleteTableRow(tableId: TableId, id: string): Promise<void> {
  const db = getLocalDb();
  const oldRow = (db[tableId] || []).find((row) => String(row.id) === String(id)) || null;
  db[tableId] = (db[tableId] || []).filter((row) => String(row.id) !== String(id));
  if (tableId === 'apps') {
    db.deliverables = (db.deliverables || []).filter((d) => String(d.app_id) !== String(id));
    db.team = (db.team || []).filter((t) => String(t.app_id) !== String(id));
  }
  saveLocalDb(db);
  notifyLocalDataChanged(tableId);
  if (tableId === 'apps') {
    notifyLocalDataChanged('deliverables');
    notifyLocalDataChanged('team');
  }

  let synced = false;
  try {
    if (await isSupabaseTableReady(tableId)) {
      const sb = getSupabaseClient();
      const targetId = UUID_REGEX.test(String(id))
        ? String(id)
        : await findRemoteCrmRowId(sb, tableId, oldRow);
      if (targetId) {
        const { error } = await sb.from(tableId).delete().eq('id', targetId);
        if (!error) synced = true;
      } else {
        synced = true;
      }
    }
  } catch {
    // Queue below
  }

  if (!synced) {
    enqueuePendingCrmOp({
      op: 'delete',
      tableId,
      id: String(id),
      naturalHint: oldRow,
      queuedAt: new Date().toISOString(),
    });
  }

  await recordAuditLog({
    tableName: tableId,
    recordId: id,
    action: 'DELETE',
    oldValues: oldRow,
    newValues: null,
  });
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
  return rows
    .filter((t) => t.id !== 't-12' && t.id !== 't-13' && t.project_id !== 'proj-kaggle-ucp' && t.project_id !== 'proj-agouza-restaurant' && t.project_id !== 'proj-app4-future')
    .map((t) => ({
      ...t,
      status: normalizeUnifiedTaskStatus(t.status),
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
  const normalized = normalizeUnifiedTaskStatus(status);
  const current = readMeshawirCache<ProjectTaskItem>('project_tasks', MESHAWIR_TASKS);
  const oldRow = current.find((t) => t.id === id) || null;
  const next = current.map((t) => (t.id === id ? { ...t, status: normalized } : t));
  writeMeshawirCache('project_tasks', next);

  try {
    if (await isSupabaseTableReady('project_tasks')) {
      const sb = getSupabaseClient();
      await sb.from('project_tasks').update({ status: normalized, updated_at: new Date().toISOString() }).eq('id', id);
    }
  } catch {
    // cached locally
  }
  await recordAuditLog({
    tableName: 'project_tasks',
    recordId: id,
    action: 'UPDATE',
    oldValues: oldRow ? { status: oldRow.status } : null,
    newValues: { status: normalized },
  });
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
    updatedBy: 'محمد محسن',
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
    updatedBy: 'محمد محسن',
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
    updatedBy: 'محمد محسن',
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
    owner: record.updatedBy || 'محمد محسن',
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
    } else if (selectedOption.includes('[قرار: معلومة تخص الشركة فقط]')) {
      resolutionStatus = 'answered';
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

function isQuestionRowAnswered(q: Partial<Question100Item> | undefined | null): boolean {
  if (!q) return false;
  return Boolean(
    q.answered ||
      (q.resolutionStatus && q.resolutionStatus !== 'pending') ||
      String(q.selectedOption || '').trim() ||
      String(q.customAnswer || '').trim()
  );
}

function writeQuestions100Local(rows: Question100Item[]): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(rows);
    window.localStorage.setItem(QUESTIONS_100_CACHE_KEY, serialized);
    // Keep a monotonic high-water rolling backup so an accidental empty fetch/reset never wipes answers
    const newAnsweredCount = rows.filter((q) => isQuestionRowAnswered(q)).length;
    if (newAnsweredCount > 0) {
      let prevBackupCount = 0;
      const prevRaw = window.localStorage.getItem(QUESTIONS_100_BACKUP_KEY);
      if (prevRaw) {
        try {
          const prevParsed = JSON.parse(prevRaw) as Partial<Question100Item>[];
          if (Array.isArray(prevParsed)) {
            prevBackupCount = prevParsed.filter((q) => isQuestionRowAnswered(q)).length;
          }
        } catch {
          prevBackupCount = 0;
        }
      }
      if (newAnsweredCount >= prevBackupCount) {
        window.localStorage.setItem(QUESTIONS_100_BACKUP_KEY, serialized);
      }
    }
  } catch {
    // Ignore storage quota errors
  }
}

function smartMergeQuestionLists(
  localRows: Question100Item[],
  remoteStored: Partial<Question100Item>[]
): Question100Item[] {
  const purged = getPurgedQuestionIds();
  const normalizedLocal = mergeQuestions100(localRows);
  const normalizedRemote = mergeQuestions100(remoteStored);
  const localById = new Map(normalizedLocal.map((q) => [q.id, q]));
  const remoteById = new Map(normalizedRemote.map((q) => [q.id, q]));

  return QUESTIONS_100_SEED.filter((seed) => !purged.has(seed.id)).map((seed) => {
    const l = localById.get(seed.id) || seed;
    const r = remoteById.get(seed.id) || seed;
    const lAnswered = isQuestionRowAnswered(l);
    const rAnswered = isQuestionRowAnswered(r);

    if (lAnswered && !rAnswered) return l;
    if (!lAnswered && rAnswered) return r;
    if (lAnswered && rAnswered) {
      const lTime = l.updated_at ? Date.parse(l.updated_at) : 0;
      const rTime = r.updated_at ? Date.parse(r.updated_at) : 0;
      if (Number.isFinite(lTime) && Number.isFinite(rTime) && lTime !== rTime) {
        return lTime > rTime ? l : r;
      }
      return r;
    }
    return r.updated_at ? r : l;
  });
}

function mergeQuestions100(stored: Partial<Question100Item>[]): Question100Item[] {
  const purged = getPurgedQuestionIds();
  const byId = new Map(stored.map((q) => [q.id, q]));
  return QUESTIONS_100_SEED.filter((seed) => !purged.has(seed.id)).map((seed) => {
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
  const purged = getPurgedQuestionIds();
  if (typeof window === 'undefined') return QUESTIONS_100_SEED.filter((q) => !purged.has(q.id));
  try {
    const raw = window.localStorage.getItem(QUESTIONS_100_CACHE_KEY);
    const primary = raw
      ? mergeQuestions100(JSON.parse(raw))
      : QUESTIONS_100_SEED.filter((q) => !purged.has(q.id));
    const primaryAnswered = primary.filter((q) => isQuestionRowAnswered(q)).length;
    if (primaryAnswered === 0) {
      const backupRaw = window.localStorage.getItem(QUESTIONS_100_BACKUP_KEY);
      if (backupRaw) {
        const backup = mergeQuestions100(JSON.parse(backupRaw));
        const backupAnswered = backup.filter((q) => isQuestionRowAnswered(q)).length;
        if (backupAnswered > 0) {
          window.localStorage.setItem(QUESTIONS_100_CACHE_KEY, JSON.stringify(backup));
          return backup;
        }
      }
    }
    return primary;
  } catch {
    return QUESTIONS_100_SEED.filter((q) => !purged.has(q.id));
  }
}

export async function loadQuestions100(): Promise<Question100Item[]> {
  const local = getQuestions100Local();
  const purged = getPurgedQuestionIds();
  try {
    if (!(await isSupabaseTableReady('dashboard_questions'))) return local;
    const sb = getSupabaseClient();
    const purgedList = Array.from(purged);
    if (purgedList.length > 0) {
      await sb.from('dashboard_questions').delete().in('id', purgedList);
    }
    const { data, error } = await sb
      .from('dashboard_questions')
      .select('*')
      .order('question_number', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      const activeRemote = data.filter(
        (row: any) => ACTIVE_QUESTION_IDS.has(row.id) && !purged.has(row.id)
      );
      const mapped = activeRemote.map((row: any) => ({
        id: row.id,
        selectedOption: row.selected_option || '',
        customAnswer: row.custom_answer || '',
        answered: Boolean(row.answered),
        updated_at: row.updated_at,
      }));
      const merged = smartMergeQuestionLists(local, mapped);
      writeQuestions100Local(merged);

      // Push any locally-answered questions that were missing/unanswered on Supabase
      const remoteAnsweredIds = new Set(
        mapped.filter((r) => isQuestionRowAnswered(r)).map((r) => r.id)
      );
      const localOnlyAnswered = merged.filter(
        (q) => isQuestionRowAnswered(q) && !remoteAnsweredIds.has(q.id)
      );
      if (localOnlyAnswered.length > 0) {
        const now = new Date().toISOString();
        const pushRows = localOnlyAnswered.map((q) => ({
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
        for (let i = 0; i < pushRows.length; i += 100) {
          await sb.from('dashboard_questions').upsert(pushRows.slice(i, i + 100), { onConflict: 'id' });
        }
      }
      return merged;
    }
  } catch {
    // Fallback to local
  }
  return local;
}

export interface QuestionSaveResult {
  list: Question100Item[];
  savedRemote: boolean;
  error?: string;
}

export async function saveQuestion100AnswerWithStatus(
  id: string,
  selectedOption: string,
  customAnswer: string,
  opts?: {
    selectedOptions?: string[];
    resolutionStatus?: Question100Item['resolutionStatus'];
    assignedTo?: string;
  }
): Promise<QuestionSaveResult> {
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
                  .filter((s) => s && !s.startsWith('[قرار:'))
              : [],
          customAnswer,
          resolutionStatus: finalStatus,
          assignedTo: opts?.assignedTo ?? (finalStatus === 'assigned' ? q.assignedTo : ''),
          answered,
          updated_at: now,
        }
      : q
  );
  writeQuestions100Local(next);
  const target = next.find((q) => q.id === id);
  let savedRemote = false;
  let remoteError: string | undefined;
  if (target) {
    try {
      if (await isSupabaseTableReady('dashboard_questions')) {
        const sb = getSupabaseClient();
        const { error } = await sb.from('dashboard_questions').upsert(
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
        if (error) {
          remoteError = error.message;
        } else {
          savedRemote = true;
        }
      } else {
        remoteError = 'جدول dashboard_questions غير متاح على Supabase حالياً.';
      }
    } catch (err: any) {
      remoteError = err?.message || 'تعذر الاتصال بـ Supabase';
    }
  }
  return { list: next, savedRemote, error: remoteError };
}

export async function markQuestionAsCompanyInfo(
  questionId: string,
  actorName?: string
): Promise<Question100Item[]> {
  const current = getQuestions100Local();
  const target = current.find((q) => q.id === questionId);
  if (target) {
    recordCompanyInfoEntry({
      id: `cinfo-q-${questionId}`,
      sourceType: 'question',
      sourceId: questionId,
      category: target.category,
      title: target.question,
      markedBy: actorName || getCurrentActorLabel(),
      markedAt: new Date().toISOString(),
    });
  }
  const res = await saveQuestion100AnswerWithStatus(
    questionId,
    '[قرار: معلومة تخص الشركة فقط]',
    'معلومة مؤسسية تخص الشركة فقط — لا تمثل مهمة تنفيذية',
    { resolutionStatus: 'answered' }
  );
  return res.list;
}

export async function purgeQuestionPermanently(questionId: string): Promise<Question100Item[]> {
  const current = getQuestions100Local();
  const oldRow = current.find((q) => q.id === questionId) || null;
  addStringIdToStorageSet(PURGED_QUESTIONS_CACHE_KEY, questionId);

  const filtered = current.filter((q) => q.id !== questionId);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(QUESTIONS_100_CACHE_KEY, JSON.stringify(filtered));
      const backupRaw = window.localStorage.getItem(QUESTIONS_100_BACKUP_KEY);
      if (backupRaw) {
        const parsedBackup = JSON.parse(backupRaw) as Partial<Question100Item>[];
        if (Array.isArray(parsedBackup)) {
          window.localStorage.setItem(
            QUESTIONS_100_BACKUP_KEY,
            JSON.stringify(parsedBackup.filter((q) => q.id !== questionId))
          );
        }
      }
      // Remove any linked task assignments created from this question
      const assignCurrent = getTaskAssignmentsLocal();
      const linkedIds = assignCurrent
        .filter((a) => a.id.startsWith(`admin-q-${questionId}-`))
        .map((a) => a.id);
      if (linkedIds.length > 0) {
        linkedIds.forEach((aid) => addStringIdToStorageSet(PURGED_ASSIGNMENT_IDS_KEY, aid));
        window.localStorage.setItem(
          TASK_ASSIGNMENTS_CACHE_KEY,
          JSON.stringify(assignCurrent.filter((a) => !a.id.startsWith(`admin-q-${questionId}-`)))
        );
      }
    } catch {
      // ignore storage errors
    }
  }

  try {
    const sb = getSupabaseClient();
    if (await isSupabaseTableReady('dashboard_questions')) {
      await sb.from('dashboard_questions').delete().eq('id', questionId);
    }
    if (await isSupabaseTableReady('task_assignments')) {
      await sb.from('task_assignments').delete().like('id', `admin-q-${questionId}-%`);
    }
  } catch {
    // local deletion persisted cleanly
  }

  await recordAuditLog({
    tableName: 'dashboard_questions',
    recordId: questionId,
    action: 'DELETE',
    oldValues: oldRow ? { question: oldRow.question, category: oldRow.category } : null,
    newValues: null,
  });

  return filtered;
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
  const res = await saveQuestion100AnswerWithStatus(id, selectedOption, customAnswer, opts);
  return res.list;
}

export interface QuestionImportEntry {
  id?: string;
  num?: number;
  question?: string;
  selectedOption?: string;
  customAnswer?: string;
  answered?: boolean;
  updated_at?: string;
}

export async function importQuestionAnswersFromEntries(entries: QuestionImportEntry[]): Promise<{
  list: Question100Item[];
  matchedCount: number;
  importedAnsweredCount: number;
  syncedRemote: boolean;
  message: string;
}> {
  const current = getQuestions100Local();
  const now = new Date().toISOString();
  const seedById = new Map(QUESTIONS_100_SEED.map((s) => [s.id, s]));
  const seedByNum = new Map(QUESTIONS_100_SEED.map((s) => [s.num, s]));
  const seedByText = new Map(
    QUESTIONS_100_SEED.map((s) => [s.question.replace(/\s+/g, ' ').trim(), s])
  );

  const importedStored: Partial<Question100Item>[] = [];
  let matchedCount = 0;

  entries.forEach((entry) => {
    const rawId = String(entry.id || '').trim();
    const rawNum = Number(entry.num);
    const rawQ = String(entry.question || '')
      .replace(/\s+/g, ' ')
      .trim();

    const target =
      (rawId && seedById.get(rawId)) ||
      (Number.isFinite(rawNum) && rawNum > 0 ? seedByNum.get(rawNum) : undefined) ||
      (rawQ ? seedByText.get(rawQ) : undefined);

    if (!target) return;
    matchedCount += 1;

    const selectedOption = String(entry.selectedOption || '').trim();
    const customAnswer = String(entry.customAnswer || '').trim();
    const isAnswered = Boolean(entry.answered) || Boolean(selectedOption) || Boolean(customAnswer);
    if (!isAnswered) return;

    importedStored.push({
      id: target.id,
      selectedOption: selectedOption || (customAnswer ? '' : target.suggestedOption),
      customAnswer,
      answered: true,
      updated_at: entry.updated_at || now,
    });
  });

  if (importedStored.length === 0) {
    return {
      list: current,
      matchedCount,
      importedAnsweredCount: 0,
      syncedRemote: false,
      message:
        matchedCount > 0
          ? `تمت مطابقة ${matchedCount} سؤالاً في الملف لكن لم يتم العثور على إجابات مكتوبة فيها.`
          : 'لم يتم العثور على أسئلة مطابقة لرقم السؤال (1–36) أو المعرّف (q-001) داخل الملف.',
    };
  }

  const merged = smartMergeQuestionLists(current, importedStored);
  writeQuestions100Local(merged);

  const importedIds = new Set(importedStored.map((x) => x.id));
  const rowsToPush = merged
    .filter((q) => importedIds.has(q.id) && isQuestionRowAnswered(q))
    .map((q) => ({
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

  let syncedRemote = false;
  let syncErrMsg = '';
  try {
    if (await isSupabaseTableReady('dashboard_questions')) {
      const sb = getSupabaseClient();
      for (let i = 0; i < rowsToPush.length; i += 100) {
        const { error } = await sb
          .from('dashboard_questions')
          .upsert(rowsToPush.slice(i, i + 100), { onConflict: 'id' });
        if (error) {
          syncErrMsg = error.message;
          break;
        }
      }
      if (!syncErrMsg) syncedRemote = true;
    }
  } catch (err: any) {
    syncErrMsg = err?.message || 'تعذر الاتصال بـ Supabase';
  }

  return {
    list: merged,
    matchedCount,
    importedAnsweredCount: rowsToPush.length,
    syncedRemote,
    message: syncedRemote
      ? `تم استيراد ${rowsToPush.length} إجابة ودمجها وحفظها في المتصفح + Supabase بنجاح.`
      : `تم استيراد ${rowsToPush.length} إجابة محلياً في المتصفح${syncErrMsg ? ` (ملاحظة Supabase: ${syncErrMsg})` : ' — اضغط زر المزامنة لرفعها'}.`,
  };
}

export async function applySuggestedAnswersForUnanswered(): Promise<Question100Item[]> {
  const current = getQuestions100Local();
  const now = new Date().toISOString();
  const next = current.map((q) =>
    q.selectedOption || q.customAnswer.trim()
      ? { ...q, answered: true }
      : { ...q, selectedOption: q.suggestedOption, answered: true, updated_at: now }
  );
  writeQuestions100Local(next);
  try {
    if (await isSupabaseTableReady('dashboard_questions')) {
      const sb = getSupabaseClient();
      const rows = next.map((q) => ({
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
      for (let i = 0; i < rows.length; i += 100) {
        await sb.from('dashboard_questions').upsert(rows.slice(i, i + 100), { onConflict: 'id' });
      }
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
    const activeRows = data.filter((r: any) => ACTIVE_QUESTION_IDS.has(r.id));
    return {
      tableReady: true,
      remoteCount: activeRows.length,
      remoteAnsweredCount: activeRows.filter((r: any) => Boolean(r.answered)).length,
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

    // Pull existing remote rows first so empty local rows NEVER overwrite answered Supabase rows
    const { data: existingRemote, error: fetchErr } = await sb
      .from('dashboard_questions')
      .select('id, selected_option, custom_answer, answered, updated_at');
    if (fetchErr) {
      return {
        synced: false,
        remoteCount: 0,
        remoteAnsweredCount: 0,
        message: `تعذر قراءة جدول الأسئلة من Supabase: ${fetchErr.message}`,
      };
    }

    const remoteRowsAll = Array.isArray(existingRemote) ? existingRemote : [];
    const purgedQIds = getPurgedQuestionIds();
    const obsoleteUnansweredIds = remoteRowsAll
      .filter(
        (row: any) =>
          purgedQIds.has(String(row.id)) ||
          (!ACTIVE_QUESTION_IDS.has(row.id) &&
            !row.answered &&
            !String(row.selected_option || '').trim() &&
            !String(row.custom_answer || '').trim())
      )
      .map((row: any) => String(row.id));

    for (let i = 0; i < obsoleteUnansweredIds.length; i += 100) {
      await sb.from('dashboard_questions').delete().in('id', obsoleteUnansweredIds.slice(i, i + 100));
    }

    const remoteMapped = remoteRowsAll
      .filter((row: any) => ACTIVE_QUESTION_IDS.has(row.id) && !purgedQIds.has(String(row.id)))
      .map((row: any) => ({
        id: row.id,
        selectedOption: row.selected_option || '',
        customAnswer: row.custom_answer || '',
        answered: Boolean(row.answered),
        updated_at: row.updated_at,
      }));
    const remoteIds = new Set(remoteMapped.map((r) => r.id));
    const remoteAnsweredIds = new Set(
      remoteMapped.filter((r) => isQuestionRowAnswered(r)).map((r) => r.id)
    );
    const merged = smartMergeQuestionLists(local, remoteMapped);
    writeQuestions100Local(merged);

    // Push answered rows, missing rows, or unanswered active rows (to refresh clean 36-question text/options safely)
    const rowsToPush = merged
      .filter((q) => isQuestionRowAnswered(q) || !remoteIds.has(q.id) || !remoteAnsweredIds.has(q.id))
      .map((q) => ({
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

    for (let i = 0; i < rowsToPush.length; i += 100) {
      const { error } = await sb
        .from('dashboard_questions')
        .upsert(rowsToPush.slice(i, i + 100), { onConflict: 'id' });
      if (error) {
        return {
          synced: false,
          remoteCount: 0,
          remoteAnsweredCount: 0,
          message: `تعذر الرفع إلى Supabase: ${error.message}`,
        };
      }
    }
    const status = await getQuestionsSyncStatus();
    const cleanedNote =
      obsoleteUnansweredIds.length > 0
        ? ` وتم تنظيف ${obsoleteUnansweredIds.length} بنداً مكرراً غير مجاب عليه.`
        : '';
    return {
      synced: true,
      remoteCount: status.remoteCount,
      remoteAnsweredCount: status.remoteAnsweredCount,
      message: `تمت مزامنة ${status.remoteAnsweredCount} إجابة من أصل ${status.remoteCount} قراراً محورياً في Supabase بنجاح${cleanedNote}`,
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
  if (owner.includes('فهد')) {
    return { assigneeUserId: 'acc-user10', assigneeName: 'فهد' };
  }
  if (owner.includes('هاني')) {
    return { assigneeUserId: 'acc-user9', assigneeName: 'هاني' };
  }
  if (owner.includes('عماد')) {
    return { assigneeUserId: 'acc-user6', assigneeName: 'عماد' };
  }
  if (owner.includes('عبيد')) {
    return { assigneeUserId: 'acc-user7', assigneeName: 'أحمد عبيد' };
  }
  if (owner.includes('موفق')) {
    return { assigneeUserId: 'acc-user13', assigneeName: 'موفق' };
  }
  if (owner.includes('عمرو')) {
    return { assigneeUserId: 'acc-user8', assigneeName: 'عمرو' };
  }
  if (owner.includes('محمد محسن')) {
    return { assigneeUserId: 'acc-user1', assigneeName: 'محمد محسن' };
  }
  if (owner.includes('محمد مصطفى') || owner.includes('المحامي')) {
    return { assigneeUserId: 'acc-user18', assigneeName: 'محمد مصطفى' };
  }
  if (owner.includes('أشرف')) {
    return { assigneeUserId: 'acc-user17', assigneeName: 'أشرف' };
  }
  if (jt.id <= 46 || jt.id >= 104) {
    return { assigneeUserId: 'acc-user6', assigneeName: 'عماد' };
  }
  return { assigneeUserId: 'acc-sameh-tech', assigneeName: 'سامح ياسين' };
}

function mapJointStatusToAssignmentStatus(
  st: JointTaskItem['status'] | string
): TaskAssignmentRecord['status'] {
  return normalizeUnifiedTaskStatus(st);
}

export function seedJointTasksIntoTaskAssignments(): TaskAssignmentRecord[] {
  if (typeof window === 'undefined') return [];
  const purgedAssignments = getPurgedAssignmentIds();
  const purgedReg = getPurgedRegistryIds();
  let existing: TaskAssignmentRecord[] = [];
  try {
    const raw =
      window.localStorage.getItem(TASK_ASSIGNMENTS_CACHE_KEY) ||
      window.localStorage.getItem('noub_task_assignments_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed as TaskAssignmentRecord[];
    }
  } catch {
    existing = [];
  }

  const byId = new Map(
    existing
      .filter(
        (t) =>
          !PURGED_USER_IDS.has(t.assigneeUserId) &&
          !purgedAssignments.has(t.id) &&
          !(t.sourceRegistryId != null && purgedReg.has(Number(t.sourceRegistryId)))
      )
      .map((t) => [
        t.id,
        {
          ...t,
          status: normalizeUnifiedTaskStatus(t.status),
          assignedBy: t.assignedBy || 'المشرف العام',
        },
      ])
  );
  const baseDate = '2026-11-28T08:00:00.000Z';

  JOINT_TASKS_DATA.forEach((jt) => {
    const id = `joint-${jt.id}`;
    if (purgedAssignments.has(id) || purgedReg.has(jt.id)) return;
    const prev = byId.get(id);
    const collaborator = resolveJointTaskCollaborator(jt);
    if (prev) {
      byId.set(id, {
        ...prev,
        status: normalizeUnifiedTaskStatus(prev.status),
        assigneeUserId: collaborator.assigneeUserId,
        assigneeName: collaborator.assigneeName,
        assignedBy: prev.assignedBy || 'المشرف العام',
      });
    } else {
      byId.set(id, {
        id,
        sourceRegistryId: jt.id,
        taskTitle: jt.title,
        category: jt.section,
        assigneeUserId: collaborator.assigneeUserId,
        assigneeName: collaborator.assigneeName,
        assignedBy: 'المشرف العام',
        priority: jt.status === 'لم يبدأ' ? 'عالية' : 'متوسطة',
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
  const purgedAssignments = getPurgedAssignmentIds();
  const purgedReg = getPurgedRegistryIds();
  try {
    const raw = window.localStorage.getItem(TASK_ASSIGNMENTS_CACHE_KEY);
    if (!raw) return seedJointTasksIntoTaskAssignments();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return seedJointTasksIntoTaskAssignments();
    }
    return (parsed as TaskAssignmentRecord[])
      .filter(
        (t) =>
          !PURGED_USER_IDS.has(t.assigneeUserId) &&
          !purgedAssignments.has(t.id) &&
          !(t.sourceRegistryId != null && purgedReg.has(Number(t.sourceRegistryId)))
      )
      .map((t) => ({ ...t, status: normalizeUnifiedTaskStatus(t.status) }));
  } catch {
    return seedJointTasksIntoTaskAssignments();
  }
}

export async function loadTaskAssignments(): Promise<TaskAssignmentRecord[]> {
  const local = getTaskAssignmentsLocal();
  const purgedAssignments = getPurgedAssignmentIds();
  const purgedReg = getPurgedRegistryIds();
  try {
    if (!(await isSupabaseTableReady('task_assignments'))) return local;
    const sb = getSupabaseClient();
    const purgedArr = Array.from(purgedAssignments);
    if (purgedArr.length > 0) {
      await sb.from('task_assignments').delete().in('id', purgedArr);
    }
    const { data, error } = await sb
      .from('task_assignments')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped: TaskAssignmentRecord[] = data
        .filter((row: any) => {
          const idStr = String(row.id || '');
          const regId = row.source_registry_id != null ? Number(row.source_registry_id) : null;
          return (
            !PURGED_USER_IDS.has(String(row.assignee_user_id || '')) &&
            !purgedAssignments.has(idStr) &&
            !(regId != null && purgedReg.has(regId))
          );
        })
        .map((row: any) => ({
          id: row.id,
          sourceRegistryId: row.source_registry_id != null ? Number(row.source_registry_id) : undefined,
          taskTitle: row.task_title,
          category: row.category || '',
          assigneeUserId: row.assignee_user_id,
          assigneeName: row.assignee_name,
          assignedBy: row.assigned_by || 'سامح ياسين',
          priority: row.priority || 'عالية',
          status: normalizeUnifiedTaskStatus(row.status),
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
  notifyLocalDataChanged('task_assignments');
  return next;
}

export async function updateTaskAssignmentStatus(
  id: string,
  status: TaskAssignmentRecord['status']
): Promise<TaskAssignmentRecord[]> {
  // Any task marked as "ملغي" must be permanently purged from both local storage and Supabase with zero trace
  if (status === 'ملغي' || normalizeUnifiedTaskStatus(status) === 'ملغي') {
    return deleteTaskAssignment(id);
  }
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
  const current = getTaskAssignmentsLocal();
  const oldRow = current.find((t) => t.id === id) || null;
  addStringIdToStorageSet(PURGED_ASSIGNMENT_IDS_KEY, id);
  const next = current.filter((t) => t.id !== id);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TASK_ASSIGNMENTS_CACHE_KEY, JSON.stringify(next));
    if (id.startsWith('joint-')) {
      const jointNum = Number(id.replace('joint-', ''));
      try {
        const rawJt = window.localStorage.getItem('noub_crm_joint_tasks_v1');
        const listJt: JointTaskItem[] = rawJt ? JSON.parse(rawJt) : JOINT_TASKS_DATA;
        if (Array.isArray(listJt)) {
          window.localStorage.setItem(
            'noub_crm_joint_tasks_v1',
            JSON.stringify(listJt.filter((jt) => jt.id !== jointNum))
          );
        }
      } catch {
        // ignore
      }
    }
  }
  try {
    const sb = getSupabaseClient();
    if (await isSupabaseTableReady('task_assignments')) {
      await sb.from('task_assignments').delete().eq('id', id);
    }
    if (id.startsWith('joint-') && (await isSupabaseTableReady('meshawir_joint_tasks'))) {
      const jointNum = Number(id.replace('joint-', ''));
      if (Number.isFinite(jointNum)) {
        await sb.from('meshawir_joint_tasks').delete().eq('id', jointNum);
      }
    }
  } catch {
    // Local delete succeeded
  }
  if (oldRow) {
    await recordAuditLog({
      tableName: 'task_assignments',
      recordId: id,
      action: 'DELETE',
      oldValues: { taskTitle: oldRow.taskTitle, assigneeName: oldRow.assigneeName },
      newValues: null,
    });
  }
  return next;
}

// ---------- Inter-Departmental Approvals Workflow ----------

export const APPROVAL_REQUESTS_SEED: ApprovalRequestRecord[] = [
  {
    id: 'apr-001',
    requestCode: 'REQ-2026-001',
    businessUnit: 'الدعاية والتسويق',
    requestType: 'ميزانية / مصروف',
    title: 'اعتماد الدفعة الربع سنوية لحملة إطلاق 4B الموحد (Q1)',
    description: 'تمويل الحملة الإعلانية الممولة وتغطية أنشطة إدارة التسويق والدعاية لإطلاق شق العملاء والكابتن لـ 4B في القاهرة والجيزة.',
    amountEgp: 11250,
    requesterUserId: 'acc-user1',
    requesterName: 'محمد محسن',
    requesterDepartment: 'التسويق والدعاية',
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
    requesterName: 'عماد',
    requesterDepartment: 'إدارة التكنولوجيا',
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
    requesterUserId: 'acc-user8',
    requesterName: 'عمرو',
    requesterDepartment: 'إدارة العمليات',
    targetApproverRole: 'gm',
    status: 'معتمد نهائياً',
    decisionNote: 'موافق عليه بالتنسيق مع إدارة التكنولوجيا وإدارة العمليات، بشرط رفع تقرير الاختبار خلال 48 ساعة.',
    decidedBy: 'فهد',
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
    description: 'طلب اعتماد الإطار المالي للضمان المالي (Escrow) قبل إعادة فتح تطوير وحدة WIKALA بعد إطلاق 4B.',
    amountEgp: 0,
    requesterUserId: 'acc-sameh-tech',
    requesterName: 'سامح ياسين',
    requesterDepartment: 'إدارة التكنولوجيا',
    targetApproverRole: 'cfo',
    status: 'مُعاد للمراجعة',
    decisionNote: 'يُرجى إرفاق نسب العمولة المقترحة لكل فئة ومؤجل تفعيله لحين استقرار إطلاق 4B.',
    decidedBy: 'هاني',
    decidedAt: '2026-11-26T16:40:00.000Z',
    createdAt: '2026-11-24T13:15:00.000Z',
    updatedAt: '2026-11-26T16:40:00.000Z',
  },
  {
    id: 'apr-005',
    requestCode: 'REQ-2026-005',
    businessUnit: 'الإدارة العامة',
    requestType: 'تعيين / عهدة',
    title: 'تجهيز 5 محطات عمل Dell + شاشات HP لفريق خدمة العملاء والتشغيل بمقر المعادي',
    description: 'تغطية مكاتب فريق التشغيل وخدمة العملاء وربط كل محطة بجهاز Grandstream VoIP وتفعيل العُهد الرسمية للموظفين.',
    amountEgp: 66500,
    requesterUserId: 'acc-user17',
    requesterName: 'أشرف',
    requesterDepartment: 'الإدارة المالية',
    targetApproverRole: 'cfo',
    status: 'معتمد مالياً',
    decisionNote: 'معتمد مالياً للصرف على دفعتين بالتنسيق مع فواتير تكنو ستورز ومراجعة السيريالات مع إدارة التكنولوجيا.',
    decidedBy: 'هاني',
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
      status: 'لم يبدأ',
      notificationNote: `${normalized.requestType}${normalized.amountEgp > 0 ? ` · ${normalized.amountEgp.toLocaleString('en-US')} ج.م` : ''}`,
      createdAt: now,
      updatedAt: now,
    }));
    if (notifBatch.length > 0) {
      await saveTaskAssignmentsBatch(notifBatch);
    }
  }

  await recordAuditLog({
    tableName: 'approval_requests',
    recordId: normalized.id,
    action: exists ? 'UPDATE' : 'INSERT',
    oldValues: exists ? current.find((r) => r.id === req.id) || null : null,
    newValues: normalized,
  });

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

  await recordAuditLog({
    tableName: 'approval_requests',
    recordId: id,
    action: 'UPDATE',
    oldValues: target || null,
    newValues: next.find((r) => r.id === id) || null,
  });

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
        status: 'لم يبدأ',
        notificationNote: decisionNote || `تم تحديث حالة الطلب ${target.requestCode} إلى ${status}`,
        createdAt: now,
        updatedAt: now,
      },
    ]);
  }

  return next;
}

// ---------- Protected Operational Tables (36 Decisions, Suppliers, Invoices قيد التسليم, WE Schedule, SLA, Backups, Master Registry, Audit Rollback) ----------

export function getDecisionsLogLocal(): DecisionLogRecord[] {
  if (typeof window === 'undefined') return DECISIONS_36_SEED;
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(DECISIONS_36_CACHE_KEY);
    if (!raw) {
      window.localStorage.setItem(DECISIONS_36_CACHE_KEY, JSON.stringify(DECISIONS_36_SEED));
      return DECISIONS_36_SEED;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DECISIONS_36_SEED;
    const byId = new Map(parsed.map((d: any) => [d.id, d]));
    return DECISIONS_36_SEED.map((seed) => ({
      ...seed,
      ...(byId.get(seed.id) || {}),
      id: seed.id,
      question_num: seed.question_num,
    }));
  } catch {
    return DECISIONS_36_SEED;
  }
}

export async function loadDecisionsLog(): Promise<DecisionLogRecord[]> {
  const local = getDecisionsLogLocal();
  try {
    if (!(await isSupabaseTableReady('decisions_log'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('decisions_log')
      .select('*')
      .order('question_num', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      const remoteById = new Map(data.map((r: any) => [r.id, r]));
      const merged: DecisionLogRecord[] = DECISIONS_36_SEED.map((seed) => {
        const r: any = remoteById.get(seed.id);
        if (!r) return local.find((l) => l.id === seed.id) || seed;
        return {
          ...seed,
          selected_option: r.selected_option ?? seed.selected_option,
          selected_options: Array.isArray(r.selected_options) ? r.selected_options : seed.selected_options,
          custom_answer: r.custom_answer ?? seed.custom_answer,
          resolution_status: r.resolution_status ?? seed.resolution_status,
          assigned_to: r.assigned_to ?? seed.assigned_to,
          needs_review: typeof r.needs_review === 'boolean' ? r.needs_review : seed.needs_review,
          review_note: r.review_note ?? seed.review_note,
          decided_by: r.decided_by ?? seed.decided_by,
          decided_at: r.decided_at ?? seed.decided_at,
          updated_at: r.updated_at,
        };
      });
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(DECISIONS_36_CACHE_KEY, JSON.stringify(merged));
      }
      return merged;
    }
  } catch {
    // fallback cleanly
  }
  return local;
}

export async function updateDecisionLogReview(
  id: string,
  patch: Partial<
    Pick<
      DecisionLogRecord,
      'selected_option' | 'selected_options' | 'custom_answer' | 'resolution_status' | 'needs_review' | 'review_note'
    >
  >
): Promise<DecisionLogRecord[]> {
  const current = getDecisionsLogLocal();
  const oldRow = current.find((d) => d.id === id) || null;
  const now = new Date().toISOString();
  const next = current.map((d) =>
    d.id === id
      ? {
          ...d,
          ...patch,
          updated_at: now,
        }
      : d
  );
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DECISIONS_36_CACHE_KEY, JSON.stringify(next));
  }
  const target = next.find((d) => d.id === id);
  if (target) {
    try {
      if (await isSupabaseTableReady('decisions_log')) {
        const sb = getSupabaseClient();
        await sb.from('decisions_log').upsert(
          {
            id: target.id,
            legacy_question_id: target.legacy_question_id ?? null,
            question_num: target.question_num,
            category: target.category,
            question_text: target.question_text,
            options: target.options,
            suggested_option: target.suggested_option,
            selected_option: target.selected_option,
            selected_options: target.selected_options,
            custom_answer: target.custom_answer,
            resolution_status: target.resolution_status ?? 'answered',
            assigned_to: target.assigned_to ?? '',
            decided_by: target.decided_by,
            decided_at: target.decided_at,
            needs_review: target.needs_review,
            review_note: target.review_note,
            source_version: target.source_version,
            updated_at: now,
          },
          { onConflict: 'id' }
        );
      }
    } catch {
      // local cache updated
    }
    await recordAuditLog({
      tableName: 'decisions_log',
      recordId: id,
      action: 'UPDATE',
      oldValues: oldRow,
      newValues: target,
    });
  }
  return next;
}

export function getSuppliersLocal(): SupplierRecord[] {
  return readMeshawirCache<SupplierRecord>('suppliers', SUPPLIERS_SEED);
}

export async function loadSuppliers(): Promise<SupplierRecord[]> {
  const cached = getSuppliersLocal();
  try {
    if (!(await isSupabaseTableReady('suppliers'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb.from('suppliers').select('*').order('id');
    if (!error && Array.isArray(data) && data.length > 0) {
      writeMeshawirCache('suppliers', data as SupplierRecord[]);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SUPPLIERS_CACHE_KEY, JSON.stringify(data));
      }
      return data as SupplierRecord[];
    }
  } catch {
    // fallback
  }
  return cached;
}

export async function saveSupplier(supplier: SupplierRecord): Promise<SupplierRecord[]> {
  const current = getSuppliersLocal();
  const exists = current.some((s) => s.id === supplier.id);
  const oldRow = exists ? current.find((s) => s.id === supplier.id) || null : null;
  const next = exists
    ? current.map((s) => (s.id === supplier.id ? supplier : s))
    : [supplier, ...current];
  writeMeshawirCache('suppliers', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SUPPLIERS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('suppliers')) {
      const sb = getSupabaseClient();
      await sb.from('suppliers').upsert(supplier, { onConflict: 'id' });
    }
  } catch {
    // saved locally
  }
  await recordAuditLog({
    tableName: 'suppliers',
    recordId: supplier.id,
    action: exists ? 'UPDATE' : 'INSERT',
    oldValues: oldRow,
    newValues: supplier,
  });
  return next;
}

export function getInvoicesLocal(): InvoiceRecord[] {
  return readMeshawirCache<InvoiceRecord>('invoices', INVOICES_SEED).map((inv) => ({
    ...inv,
    delivery_status: 'قيد التسليم' as const,
  }));
}

export async function loadInvoices(): Promise<InvoiceRecord[]> {
  const cached = getInvoicesLocal();
  try {
    if (!(await isSupabaseTableReady('invoices'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb.from('invoices').select('*').order('issue_date', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const normalized = (data as InvoiceRecord[]).map((inv) => ({
        ...inv,
        subtotal: Number(inv.subtotal || 0),
        vat: Number(inv.vat || 0),
        total: Number(inv.total || 0),
        delivery_status: 'قيد التسليم' as const,
      }));
      writeMeshawirCache('invoices', normalized);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(INVOICES_CACHE_KEY, JSON.stringify(normalized));
      }
      return normalized;
    }
  } catch {
    // fallback
  }
  return cached;
}

export async function saveInvoice(invoice: InvoiceRecord): Promise<InvoiceRecord[]> {
  const locked: InvoiceRecord = { ...invoice, delivery_status: 'قيد التسليم' };
  const current = getInvoicesLocal();
  const exists = current.some((i) => i.id === locked.id);
  const oldRow = exists ? current.find((i) => i.id === locked.id) || null : null;
  const next = exists
    ? current.map((i) => (i.id === locked.id ? locked : i))
    : [locked, ...current];
  writeMeshawirCache('invoices', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(INVOICES_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('invoices')) {
      const sb = getSupabaseClient();
      await sb.from('invoices').upsert(locked, { onConflict: 'id' });
    }
  } catch {
    // saved locally
  }
  await recordAuditLog({
    tableName: 'invoices',
    recordId: locked.id,
    action: exists ? 'UPDATE' : 'INSERT',
    oldValues: oldRow,
    newValues: locked,
  });
  return next;
}

export function getPaymentScheduleLocal(): PaymentScheduleRecord[] {
  return readMeshawirCache<PaymentScheduleRecord>('payment_schedule', PAYMENT_SCHEDULE_SEED);
}

export async function loadPaymentSchedule(): Promise<PaymentScheduleRecord[]> {
  const cached = getPaymentScheduleLocal();
  try {
    if (!(await isSupabaseTableReady('payment_schedule'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb.from('payment_schedule').select('*').order('id');
    if (!error && Array.isArray(data) && data.length > 0) {
      const normalized = (data as PaymentScheduleRecord[]).map((p) => ({
        ...p,
        installment_amount: Number(p.installment_amount || 0),
      }));
      writeMeshawirCache('payment_schedule', normalized);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(PAYMENT_SCHEDULE_CACHE_KEY, JSON.stringify(normalized));
      }
      return normalized;
    }
  } catch {
    // fallback
  }
  return cached;
}

export async function savePaymentScheduleItem(
  item: PaymentScheduleRecord
): Promise<PaymentScheduleRecord[]> {
  const current = getPaymentScheduleLocal();
  const exists = current.some((p) => p.id === item.id);
  const oldRow = exists ? current.find((p) => p.id === item.id) || null : null;
  const next = exists
    ? current.map((p) => (p.id === item.id ? item : p))
    : [item, ...current];
  writeMeshawirCache('payment_schedule', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(PAYMENT_SCHEDULE_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('payment_schedule')) {
      const sb = getSupabaseClient();
      await sb.from('payment_schedule').upsert(item, { onConflict: 'id' });
    }
  } catch {
    // saved locally
  }
  await recordAuditLog({
    tableName: 'payment_schedule',
    recordId: item.id,
    action: exists ? 'UPDATE' : 'INSERT',
    oldValues: oldRow,
    newValues: item,
  });
  return next;
}

export function getSlaAgreementsLocal(): SlaAgreementRecord[] {
  return readMeshawirCache<SlaAgreementRecord>('sla_agreements', SLA_AGREEMENTS_SEED);
}

export async function loadSlaAgreements(): Promise<SlaAgreementRecord[]> {
  const cached = getSlaAgreementsLocal();
  try {
    if (!(await isSupabaseTableReady('sla_agreements'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb.from('sla_agreements').select('*').order('id');
    if (!error && Array.isArray(data) && data.length > 0) {
      writeMeshawirCache('sla_agreements', data as SlaAgreementRecord[]);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SLA_AGREEMENTS_CACHE_KEY, JSON.stringify(data));
      }
      return data as SlaAgreementRecord[];
    }
  } catch {
    // fallback
  }
  return cached;
}

export async function saveSlaAgreement(item: SlaAgreementRecord): Promise<SlaAgreementRecord[]> {
  const current = getSlaAgreementsLocal();
  const exists = current.some((s) => s.id === item.id);
  const oldRow = exists ? current.find((s) => s.id === item.id) || null : null;
  const next = exists ? current.map((s) => (s.id === item.id ? item : s)) : [item, ...current];
  writeMeshawirCache('sla_agreements', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SLA_AGREEMENTS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('sla_agreements')) {
      const sb = getSupabaseClient();
      await sb.from('sla_agreements').upsert(item, { onConflict: 'id' });
    }
  } catch {
    // saved locally
  }
  await recordAuditLog({
    tableName: 'sla_agreements',
    recordId: item.id,
    action: exists ? 'UPDATE' : 'INSERT',
    oldValues: oldRow,
    newValues: item,
  });
  return next;
}

export function getBackupJobsLocal(): BackupJobRecord[] {
  return readMeshawirCache<BackupJobRecord>('backup_jobs', BACKUP_JOBS_SEED);
}

export async function loadBackupJobs(): Promise<BackupJobRecord[]> {
  const cached = getBackupJobsLocal();
  try {
    if (!(await isSupabaseTableReady('backup_jobs'))) return cached;
    const sb = getSupabaseClient();
    const { data, error } = await sb.from('backup_jobs').select('*').order('id');
    if (!error && Array.isArray(data) && data.length > 0) {
      writeMeshawirCache('backup_jobs', data as BackupJobRecord[]);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(BACKUP_JOBS_CACHE_KEY, JSON.stringify(data));
      }
      return data as BackupJobRecord[];
    }
  } catch {
    // fallback
  }
  return cached;
}

export async function saveBackupJob(job: BackupJobRecord): Promise<BackupJobRecord[]> {
  const current = getBackupJobsLocal();
  const exists = current.some((b) => b.id === job.id);
  const oldRow = exists ? current.find((b) => b.id === job.id) || null : null;
  const next = exists ? current.map((b) => (b.id === job.id ? job : b)) : [job, ...current];
  writeMeshawirCache('backup_jobs', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(BACKUP_JOBS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('backup_jobs')) {
      const sb = getSupabaseClient();
      await sb.from('backup_jobs').upsert(
        {
          ...job,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    }
  } catch {
    // saved locally
  }
  await recordAuditLog({
    tableName: 'backup_jobs',
    recordId: job.id,
    action: exists ? 'UPDATE' : 'INSERT',
    oldValues: oldRow,
    newValues: job,
  });
  return next;
}

type MasterRegistryTriageMetaMap = Record<
  string,
  Pick<MasterRegistryItem, 'resolutionNote' | 'attachments'>
>;

function readMasterRegistryMetaMap(): MasterRegistryTriageMetaMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(MASTER_REGISTRY_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as MasterRegistryTriageMetaMap) : {};
  } catch {
    return {};
  }
}

function writeMasterRegistryMeta(
  id: number,
  meta: Pick<MasterRegistryItem, 'resolutionNote' | 'attachments'>
): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readMasterRegistryMetaMap();
    map[String(id)] = meta;
    window.localStorage.setItem(MASTER_REGISTRY_META_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function getDismissedCompanyRegistryIds(): Set<number> {
  const out = new Set<number>();
  getCompanyInfoRegistryLocal().forEach((e) => {
    if (e.sourceType === 'registry') {
      const n = Number(e.sourceId);
      if (Number.isFinite(n)) out.add(n);
    }
  });
  return out;
}

export function getMasterRegistryLocal(): MasterRegistryItem[] {
  const purged = getPurgedRegistryIds();
  const companyInfoIds = getDismissedCompanyRegistryIds();
  const metaMap = readMasterRegistryMetaMap();
  return readMeshawirCache<MasterRegistryItem>('master_registry', MASTER_REGISTRY)
    .filter(
      (item) =>
        !purged.has(item.id) &&
        !companyInfoIds.has(item.id) &&
        item.kind !== 'معلومة تخص الشركة فقط'
    )
    .map((item) => {
      const meta = metaMap[String(item.id)];
      if (!meta) return item;
      return {
        ...item,
        resolutionNote: meta.resolutionNote ?? item.resolutionNote,
        attachments: meta.attachments ?? item.attachments,
      };
    });
}

export async function loadMasterRegistryItems(): Promise<MasterRegistryItem[]> {
  const cached = getMasterRegistryLocal();
  const purged = getPurgedRegistryIds();
  const companyInfoIds = getDismissedCompanyRegistryIds();
  const metaMap = readMasterRegistryMetaMap();
  try {
    if (!(await isSupabaseTableReady('master_registry'))) return cached;
    const sb = getSupabaseClient();
    const excludeIds = Array.from(new Set([...purged, ...companyInfoIds]));
    if (excludeIds.length > 0) {
      await sb.from('master_registry').delete().in('id', excludeIds);
    }
    const { data, error } = await sb.from('master_registry').select('*').order('id');
    if (!error && Array.isArray(data) && data.length > 0) {
      const remoteById = new Map((data as MasterRegistryItem[]).map((r) => [Number(r.id), r]));
      const cachedById = new Map(cached.map((c) => [c.id, c]));
      const merged = MASTER_REGISTRY.filter(
        (seed) => !purged.has(seed.id) && !companyInfoIds.has(seed.id)
      ).map((seed) => {
        const r = remoteById.get(seed.id);
        const c = cachedById.get(seed.id);
        const meta = metaMap[String(seed.id)];
        return r
          ? {
              ...seed,
              category: r.category || c?.category || seed.category,
              title: r.title || c?.title || seed.title,
              kind: r.kind || c?.kind || seed.kind,
              owners: r.owners ?? c?.owners ?? seed.owners,
              status: r.status || c?.status || seed.status,
              verified: Boolean(r.verified ?? c?.verified),
              verified_by: r.verified_by || c?.verified_by || '',
              verified_at: r.verified_at || c?.verified_at || undefined,
              resolutionNote: meta?.resolutionNote ?? c?.resolutionNote,
              attachments: meta?.attachments ?? c?.attachments,
            }
          : c || {
              ...seed,
              resolutionNote: meta?.resolutionNote,
              attachments: meta?.attachments,
            };
      });
      writeMeshawirCache('master_registry', merged);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(MASTER_REGISTRY_CACHE_KEY, JSON.stringify(merged));
      }
      return merged;
    }
  } catch {
    // fallback
  }
  return cached;
}

export async function updateMasterRegistryItem(
  id: number,
  patch: Partial<
    Pick<
      MasterRegistryItem,
      'title' | 'category' | 'kind' | 'owners' | 'status' | 'resolutionNote' | 'attachments'
    >
  >,
  actorName?: string
): Promise<MasterRegistryItem[]> {
  const current = getMasterRegistryLocal();
  const oldRow = current.find((m) => m.id === id) || null;
  const now = new Date().toISOString();
  const actor = actorName || getCurrentActorLabel();

  const next = current.map((m) =>
    m.id === id
      ? {
          ...m,
          ...patch,
          verified_by: actor,
          verified_at: now,
        }
      : m
  );

  const target = next.find((m) => m.id === id);
  if (target) {
    writeMasterRegistryMeta(id, {
      resolutionNote: target.resolutionNote,
      attachments: target.attachments,
    });
  }

  writeMeshawirCache('master_registry', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MASTER_REGISTRY_CACHE_KEY, JSON.stringify(next));
  }

  if (target) {
    try {
      if (await isSupabaseTableReady('master_registry')) {
        const sb = getSupabaseClient();
        await sb.from('master_registry').upsert(
          {
            id: target.id,
            category: target.category,
            kind: target.kind,
            title: target.title,
            owners: target.owners,
            status: target.status,
            verified: Boolean(target.verified),
            verified_by: target.verified_by || actor,
            verified_at: target.verified_at || now,
            updated_at: now,
          },
          { onConflict: 'id' }
        );
      }
    } catch {
      // saved locally
    }
    await recordAuditLog({
      tableName: 'master_registry',
      recordId: String(id),
      action: 'UPDATE',
      oldValues: oldRow
        ? { title: oldRow.title, status: oldRow.status, owners: oldRow.owners }
        : null,
      newValues: { title: target.title, status: target.status, owners: target.owners },
      changedBy: actor,
    });
  }
  notifyLocalDataChanged('master_registry');
  return next;
}

export async function dismissRegistryItemFromQueue(
  registryId: number,
  options: {
    keepLinkedTasks: boolean;
    reason: 'converted_to_task' | 'modified_closed' | 'cancelled' | 'company_info';
    actorName?: string;
    note?: string;
  }
): Promise<MasterRegistryItem[]> {
  if (!options.keepLinkedTasks && options.reason === 'cancelled') {
    return purgeRegistryItemPermanently(registryId);
  }

  const current = getMasterRegistryLocal();
  const oldRow = current.find((m) => m.id === registryId) || null;
  const actor = options.actorName || getCurrentActorLabel();
  addStringIdToStorageSet(PURGED_REGISTRY_CACHE_KEY, String(registryId));
  const next = current.filter((m) => m.id !== registryId);
  writeMeshawirCache('master_registry', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MASTER_REGISTRY_CACHE_KEY, JSON.stringify(next));
  }

  try {
    if (await isSupabaseTableReady('master_registry')) {
      const sb = getSupabaseClient();
      await sb.from('master_registry').delete().eq('id', registryId);
    }
  } catch {
    // local removal persisted cleanly
  }

  await recordAuditLog({
    tableName: 'master_registry',
    recordId: String(registryId),
    action: 'DELETE',
    oldValues: oldRow ? { title: oldRow.title, category: oldRow.category } : null,
    newValues: { reason: options.reason, note: options.note || '' },
    changedBy: actor,
  });

  notifyLocalDataChanged('master_registry');
  return next;
}

export async function markRegistryItemAsCompanyInfo(
  item: MasterRegistryItem,
  actorName?: string
): Promise<MasterRegistryItem[]> {
  const now = new Date().toISOString();
  const actor = actorName || getCurrentActorLabel();
  recordCompanyInfoEntry({
    id: `cinfo-reg-${item.id}`,
    sourceType: 'registry',
    sourceId: String(item.id),
    category: item.category,
    title: item.title,
    owners: item.owners,
    kind: item.kind,
    markedBy: actor,
    markedAt: now,
  });

  return dismissRegistryItemFromQueue(item.id, {
    keepLinkedTasks: true,
    reason: 'company_info',
    actorName: actor,
    note: 'تم التأكيد وترحيل البند إلى ملف تعريف الشركة (Seeds)',
  });
}

export async function bulkMarkRegistryAsCompanyInfo(
  items: MasterRegistryItem[],
  actorName?: string
): Promise<MasterRegistryItem[]> {
  const now = new Date().toISOString();
  const actor = actorName || getCurrentActorLabel();
  const idSet = new Set<number>();

  items.forEach((item) => {
    idSet.add(item.id);
    addStringIdToStorageSet(PURGED_REGISTRY_CACHE_KEY, String(item.id));
    recordCompanyInfoEntry({
      id: `cinfo-reg-${item.id}`,
      sourceType: 'registry',
      sourceId: String(item.id),
      category: item.category,
      title: item.title,
      owners: item.owners,
      kind: item.kind,
      markedBy: actor,
      markedAt: now,
    });
  });

  const current = getMasterRegistryLocal();
  const next = current.filter((m) => !idSet.has(m.id));
  writeMeshawirCache('master_registry', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MASTER_REGISTRY_CACHE_KEY, JSON.stringify(next));
  }

  try {
    const ids = Array.from(idSet);
    if (ids.length > 0 && (await isSupabaseTableReady('master_registry'))) {
      const sb = getSupabaseClient();
      await sb.from('master_registry').delete().in('id', ids);
    }
  } catch {
    // local update persisted cleanly
  }

  notifyLocalDataChanged('master_registry');
  notifyLocalDataChanged('company_info_registry');
  return next;
}

export async function restoreCompanyInfoToRegistry(
  entry: CompanyInfoEntry
): Promise<{ registry: MasterRegistryItem[]; companyInfo: CompanyInfoEntry[] }> {
  const companyInfo = deleteCompanyInfoEntry(entry.id);
  const regId = Number(entry.sourceId);
  if (entry.sourceType === 'registry' && Number.isFinite(regId)) {
    removeStringIdFromStorageSet(PURGED_REGISTRY_CACHE_KEY, String(regId));
    const seed = MASTER_REGISTRY.find((m) => m.id === regId);
    const restoredItem: MasterRegistryItem = seed || {
      id: regId,
      category: entry.category,
      title: entry.title,
      kind: entry.kind || 'معلومة',
      owners: entry.owners || '',
      status: 'جاري المراجعة',
    };
    const current = getMasterRegistryLocal().filter((m) => m.id !== regId);
    const next = [restoredItem, ...current].sort((a, b) => a.id - b.id);
    writeMeshawirCache('master_registry', next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MASTER_REGISTRY_CACHE_KEY, JSON.stringify(next));
    }
    notifyLocalDataChanged('master_registry');
    return { registry: next, companyInfo };
  }
  return { registry: getMasterRegistryLocal(), companyInfo };
}

export async function purgeRegistryItemPermanently(
  registryId: number
): Promise<MasterRegistryItem[]> {
  const current = getMasterRegistryLocal();
  const oldRow = current.find((m) => m.id === registryId) || null;
  addStringIdToStorageSet(PURGED_REGISTRY_CACHE_KEY, String(registryId));
  const next = current.filter((m) => m.id !== registryId);
  writeMeshawirCache('master_registry', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MASTER_REGISTRY_CACHE_KEY, JSON.stringify(next));
    // Also clean any task assignments linked to this registry ID
    const assignCurrent = getTaskAssignmentsLocal();
    const linked = assignCurrent.filter((a) => a.sourceRegistryId === registryId);
    if (linked.length > 0) {
      linked.forEach((a) => addStringIdToStorageSet(PURGED_ASSIGNMENT_IDS_KEY, a.id));
      window.localStorage.setItem(
        TASK_ASSIGNMENTS_CACHE_KEY,
        JSON.stringify(assignCurrent.filter((a) => a.sourceRegistryId !== registryId))
      );
    }
    try {
      const rawJt = window.localStorage.getItem('noub_crm_joint_tasks_v1');
      if (rawJt) {
        const parsedJt = JSON.parse(rawJt) as JointTaskItem[];
        if (Array.isArray(parsedJt)) {
          window.localStorage.setItem(
            'noub_crm_joint_tasks_v1',
            JSON.stringify(parsedJt.filter((jt) => jt.id !== registryId))
          );
        }
      }
    } catch {
      // ignore
    }
  }

  try {
    const sb = getSupabaseClient();
    if (await isSupabaseTableReady('master_registry')) {
      await sb.from('master_registry').delete().eq('id', registryId);
    }
    if (await isSupabaseTableReady('task_assignments')) {
      await sb.from('task_assignments').delete().eq('source_registry_id', registryId);
    }
    if (await isSupabaseTableReady('meshawir_joint_tasks')) {
      await sb.from('meshawir_joint_tasks').delete().eq('id', registryId);
    }
  } catch {
    // local deletion persisted cleanly
  }

  await recordAuditLog({
    tableName: 'master_registry',
    recordId: String(registryId),
    action: 'DELETE',
    oldValues: oldRow ? { title: oldRow.title, category: oldRow.category } : null,
    newValues: null,
  });

  return next;
}

export async function updateMasterRegistryVerification(
  id: number,
  verified: boolean,
  actorName?: string
): Promise<MasterRegistryItem[]> {
  const current = getMasterRegistryLocal();
  const oldRow = current.find((m) => m.id === id) || null;
  const now = new Date().toISOString();
  const verifier = verified ? actorName || getCurrentActorLabel() : '';
  const next = current.map((m) =>
    m.id === id
      ? {
          ...m,
          verified,
          verified_by: verifier,
          verified_at: verified ? now : undefined,
        }
      : m
  );
  writeMeshawirCache('master_registry', next);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MASTER_REGISTRY_CACHE_KEY, JSON.stringify(next));
  }
  const target = next.find((m) => m.id === id);
  if (target) {
    try {
      if (await isSupabaseTableReady('master_registry')) {
        const sb = getSupabaseClient();
        await sb.from('master_registry').upsert(
          {
            id: target.id,
            category: target.category,
            kind: target.kind,
            title: target.title,
            owners: target.owners,
            status: target.status,
            verified: Boolean(target.verified),
            verified_by: target.verified_by || '',
            verified_at: target.verified_at || null,
            updated_at: now,
          },
          { onConflict: 'id' }
        );
      }
    } catch {
      // saved locally
    }
    await recordAuditLog({
      tableName: 'master_registry',
      recordId: String(id),
      action: 'UPDATE',
      oldValues: oldRow ? { verified: Boolean(oldRow.verified), verified_by: oldRow.verified_by || '' } : null,
      newValues: { verified, verified_by: verifier },
    });
  }
  return next;
}

export function getArchivedQuestionsLocal() {
  return ARCHIVED_QUESTIONS;
}

export async function rollbackAuditLog(entry: AuditLogRecord): Promise<{
  ok: boolean;
  message: string;
}> {
  const active = getActiveUser();
  if (!active || active.id !== 'acc-admin') {
    return { ok: false, message: 'صلاحية التراجع (Rollback) محصورة لإدارة التكنولوجيا (سامح ياسين) فقط.' };
  }

  const tbl = entry.table_name;
  const crmTables: TableId[] = [
    'hardware_assets',
    'telecom_lines',
    'domains',
    'wanted_domains',
    'providers',
    'api_keys',
    'sites',
    'payments',
    'apps',
    'deliverables',
    'team',
  ];

  try {
    if (crmTables.includes(tbl as TableId)) {
      const tableId = tbl as TableId;
      if (entry.action === 'INSERT') {
        await deleteTableRow(tableId, entry.record_id);
        return { ok: true, message: `تم التراجع عن إضافة السجل ${entry.record_id} في ${tbl}.` };
      }
      if (entry.action === 'DELETE' && entry.old_values) {
        await insertTableRow(tableId, entry.old_values);
        return { ok: true, message: `تمت استعادة السجل المحذوف ${entry.record_id} في ${tbl}.` };
      }
      if (entry.action === 'UPDATE' && entry.old_values) {
        await updateTableRow(tableId, entry.record_id, entry.old_values);
        return { ok: true, message: `تمت استعادة القيم السابقة للسجل ${entry.record_id} في ${tbl}.` };
      }
    } else if (tbl === 'project_tasks' && entry.old_values?.status) {
      await updateMeshawirTaskStatus(entry.record_id, String(entry.old_values.status));
      return { ok: true, message: `تمت استعادة حالة المهمة ${entry.record_id}.` };
    } else if (tbl === 'decisions_log' && entry.old_values) {
      await updateDecisionLogReview(entry.record_id, entry.old_values);
      return { ok: true, message: `تمت استعادة مراجعة القرار ${entry.record_id}.` };
    } else if (tbl === 'invoices' && entry.old_values) {
      await saveInvoice(entry.old_values as InvoiceRecord);
      return { ok: true, message: `تمت استعادة بيانات الفاتورة ${entry.record_id}.` };
    } else if (tbl === 'suppliers' && entry.old_values) {
      await saveSupplier(entry.old_values as SupplierRecord);
      return { ok: true, message: `تمت استعادة بيانات المورد ${entry.record_id}.` };
    } else if (tbl === 'payment_schedule' && entry.old_values) {
      await savePaymentScheduleItem(entry.old_values as PaymentScheduleRecord);
      return { ok: true, message: `تمت استعادة دفعة ${entry.record_id}.` };
    } else if (tbl === 'sla_agreements' && entry.old_values) {
      await saveSlaAgreement(entry.old_values as SlaAgreementRecord);
      return { ok: true, message: `تمت استعادة اتفاقية SLA ${entry.record_id}.` };
    } else if (tbl === 'backup_jobs' && entry.old_values) {
      await saveBackupJob(entry.old_values as BackupJobRecord);
      return { ok: true, message: `تمت استعادة خطة النسخ الاحتياطي ${entry.record_id}.` };
    } else if (tbl === 'master_registry' && entry.old_values) {
      await updateMasterRegistryVerification(
        Number(entry.record_id),
        Boolean(entry.old_values.verified),
        entry.old_values.verified_by || ''
      );
      return { ok: true, message: `تمت استعادة حالة التوثيق للبند #${entry.record_id}.` };
    } else if (tbl === 'approval_requests' && entry.old_values) {
      await saveApprovalRequest(entry.old_values as ApprovalRequestRecord);
      return { ok: true, message: `تمت استعادة طلب الاعتماد ${entry.record_id}.` };
    }
    return { ok: false, message: 'لا توجد قيم سابقة كافية لتنفيذ التراجع لهذا السجل.' };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'تعذر تنفيذ التراجع.' };
  }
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

  // 1) app_users (non-destructive sync: purges obsolete IDs and inserts only missing accounts)
  const usersRes = await syncMissingAppUsersOnlyToSupabase();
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
    const purgedIds = Array.from(PURGED_USER_IDS);
    if (purgedIds.length > 0) {
      await sb.from('task_assignments').delete().in('assignee_user_id', purgedIds);
    }
    const purgedAssignmentIds = Array.from(getPurgedAssignmentIds());
    for (let i = 0; i < purgedAssignmentIds.length; i += 100) {
      await sb.from('task_assignments').delete().in('id', purgedAssignmentIds.slice(i, i + 100));
    }
    const assignments = getTaskAssignmentsLocal().filter(
      (item) =>
        !PURGED_USER_IDS.has(item.assigneeUserId) &&
        !getPurgedAssignmentIds().has(item.id)
    );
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
          status: normalizeUnifiedTaskStatus(item.status),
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

  // 5) dashboard_questions (non-destructive merge: pull remote answers first, push ONLY answered or missing rows)
  if (!isReady('dashboard_questions')) {
    missingTables.push('dashboard_questions');
  } else {
    const localQuestions = getQuestions100Local();
    const { data: remoteRows, error: fetchQErr } = await sb
      .from('dashboard_questions')
      .select('id, selected_option, custom_answer, answered, updated_at');
    if (fetchQErr) {
      recordTableFailure('dashboard_questions', fetchQErr);
    } else {
      const remoteRowsAll = Array.isArray(remoteRows) ? remoteRows : [];
      const purgedQIds = getPurgedQuestionIds();
      const obsoleteUnansweredIds = remoteRowsAll
        .filter(
          (row: any) =>
            purgedQIds.has(String(row.id)) ||
            (!ACTIVE_QUESTION_IDS.has(row.id) &&
              !row.answered &&
              !String(row.selected_option || '').trim() &&
              !String(row.custom_answer || '').trim())
        )
        .map((row: any) => String(row.id));

      for (let i = 0; i < obsoleteUnansweredIds.length; i += 100) {
        await sb.from('dashboard_questions').delete().in('id', obsoleteUnansweredIds.slice(i, i + 100));
      }

      const mappedRemote = remoteRowsAll
        .filter((row: any) => ACTIVE_QUESTION_IDS.has(row.id) && !purgedQIds.has(String(row.id)))
        .map((row: any) => ({
          id: row.id,
          selectedOption: row.selected_option || '',
          customAnswer: row.custom_answer || '',
          answered: Boolean(row.answered),
          updated_at: row.updated_at,
        }));
      const remoteIds = new Set(mappedRemote.map((r) => r.id));
      const remoteAnsweredIds = new Set(
        mappedRemote.filter((r) => isQuestionRowAnswered(r)).map((r) => r.id)
      );
      const mergedQuestions = smartMergeQuestionLists(localQuestions, mappedRemote);
      writeQuestions100Local(mergedQuestions);

      const payload = mergedQuestions
        .filter((q) => isQuestionRowAnswered(q) || !remoteIds.has(q.id) || !remoteAnsweredIds.has(q.id))
        .map((q) => ({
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
  }

  // 6) project_tasks
  if (!isReady('project_tasks')) {
    missingTables.push('project_tasks');
  } else {
    await sb
      .from('project_tasks')
      .delete()
      .in('id', ['t-12', 't-13']);
    const tasks = mergeTaskDueDates(
      readMeshawirCache<ProjectTaskItem>('project_tasks', MESHAWIR_TASKS)
    );
    const { error } = await sb.from('project_tasks').upsert(
      tasks.map((t) => ({
        id: t.id,
        task_number: t.task_number,
        project_id: t.project_id,
        category: t.category,
        title: t.title,
        description: t.description,
        priority: t.priority,
        status: normalizeUnifiedTaskStatus(t.status),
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

  // 7) system_inquiries (preserve answered remote inquiries when syncing from a fresh browser)
  if (!isReady('system_inquiries')) {
    missingTables.push('system_inquiries');
  } else {
    const localInqs = readMeshawirCache<SystemInquiryItem>('system_inquiries', MESHAWIR_INQUIRIES);
    const { data: remoteInqs } = await sb
      .from('system_inquiries')
      .select('id, answered, answer');
    const remoteInqMap = new Map(
      ((remoteInqs as Array<{ id: string; answered?: boolean; answer?: string }>) || []).map((r) => [
        r.id,
        r,
      ])
    );
    const mergedInqs = localInqs.map((q) => {
      const r = remoteInqMap.get(q.id);
      if (!q.answered && r?.answered) {
        return { ...q, answered: true, answer: r.answer ?? q.answer };
      }
      return q;
    });
    writeMeshawirCache('system_inquiries', mergedInqs);
    const { error } = await sb.from('system_inquiries').upsert(mergedInqs, { onConflict: 'id' });
    if (error) recordTableFailure('system_inquiries', error);
    else {
      syncedTables.push('system_inquiries');
      syncedRowsCount += mergedInqs.length;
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

  // 10) meshawir_joint_tasks (from local joint tasks cache, excluding purged items)
  if (!isReady('meshawir_joint_tasks')) {
    missingTables.push('meshawir_joint_tasks');
  } else {
    const purgedReg = getPurgedRegistryIds();
    const purgedAssign = getPurgedAssignmentIds();
    const purgedJointIds: number[] = [];
    purgedReg.forEach((n) => purgedJointIds.push(n));
    purgedAssign.forEach((aid) => {
      if (aid.startsWith('joint-')) {
        const n = Number(aid.replace('joint-', ''));
        if (Number.isFinite(n)) purgedJointIds.push(n);
      }
    });
    if (purgedJointIds.length > 0) {
      await sb.from('meshawir_joint_tasks').delete().in('id', purgedJointIds);
    }

    let jointTasks: JointTaskItem[] = JOINT_TASKS_DATA;
    if (typeof window !== 'undefined') {
      try {
        const rawJt = window.localStorage.getItem('noub_crm_joint_tasks_v1');
        if (rawJt) {
          const parsedJt = JSON.parse(rawJt);
          if (Array.isArray(parsedJt)) jointTasks = parsedJt as JointTaskItem[];
        }
      } catch {
        // use seed
      }
    }
    const cleanJointTasks = jointTasks.filter(
      (jt) => !purgedReg.has(jt.id) && !purgedAssign.has(`joint-${jt.id}`)
    );
    const { error } = await sb.from('meshawir_joint_tasks').upsert(
      cleanJointTasks.map((jt) => ({
        id: jt.id,
        section: jt.section,
        title: jt.title,
        status: normalizeUnifiedTaskStatus(jt.status),
        owner: jt.owner,
        updated_at: now,
      })),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('meshawir_joint_tasks', error);
    else {
      syncedTables.push('meshawir_joint_tasks');
      syncedRowsCount += cleanJointTasks.length;
    }
  }

  // 11) All 11 UUID-based CRM tables (apps, deliverables, team, and infra/finance tables)
  await flushPendingCrmOps();
  await reconcileSupabaseCrmIfNeeded(true);
  const localDb = getLocalDb();
  const uuidTables: TableId[] = [
    'apps',
    'deliverables',
    'team',
    'hardware_assets',
    'telecom_lines',
    'domains',
    'wanted_domains',
    'providers',
    'api_keys',
    'sites',
    'payments',
  ];
  for (const tbl of uuidTables) {
    if (!isReady(tbl)) {
      if (tbl === 'hardware_assets' || tbl === 'apps' || tbl === 'deliverables') {
        missingTables.push(tbl);
      }
      continue;
    }
    const localRows = localDb[tbl] || [];
    if (localRows.length === 0) {
      syncedTables.push(tbl);
      continue;
    }

    const validRows: AnyRecord[] = [];
    for (const r of localRows) {
      let id = String(r.id || '');
      if (!UUID_REGEX.test(id)) {
        const remoteMatchId = await findRemoteCrmRowId(sb, tbl, r);
        id = remoteMatchId || generateUuidV4();
        replaceLocalRowId(tbl, String(r.id || ''), id);
      }
      const clean = stripNonColumnFieldsForTable(tbl, r);
      if ((tbl === 'deliverables' || tbl === 'team') && clean.app_id) {
        clean.app_id = (await resolveRemoteAppId(sb, clean.app_id, localDb.apps)) || clean.app_id;
      }
      validRows.push({ id, ...clean });
    }

    if (validRows.length > 0) {
      const { error } = await sb.from(tbl).upsert(validRows, { onConflict: 'id' });
      if (error) recordTableFailure(tbl, error);
      else {
        syncedTables.push(tbl);
        syncedRowsCount += validRows.length;
      }
    } else {
      syncedTables.push(tbl);
    }
  }

  // 12) Protected Operational Tables (decisions_log, suppliers, invoices قيد التسليم, payment_schedule, sla_agreements, backup_jobs, master_registry, archived_questions)
  if (!isReady('decisions_log')) {
    missingTables.push('decisions_log');
  } else {
    const decisions = getDecisionsLogLocal();
    const { data: existingDec } = await sb.from('decisions_log').select('id');
    const existingDecIds = new Set((existingDec || []).map((r: any) => String(r.id)));
    const missingDecisions = decisions.filter((d) => !existingDecIds.has(d.id));
    if (missingDecisions.length > 0) {
      const { error } = await sb.from('decisions_log').upsert(
        missingDecisions.map((d) => ({
          ...d,
          updated_at: d.updated_at || now,
        })),
        { onConflict: 'id', ignoreDuplicates: true }
      );
      if (error) recordTableFailure('decisions_log', error);
      else {
        syncedTables.push('decisions_log');
        syncedRowsCount += missingDecisions.length;
      }
    } else {
      syncedTables.push('decisions_log');
    }
  }

  if (!isReady('suppliers')) {
    missingTables.push('suppliers');
  } else {
    const suppliers = getSuppliersLocal();
    const { error } = await sb.from('suppliers').upsert(suppliers, { onConflict: 'id' });
    if (error) recordTableFailure('suppliers', error);
    else {
      syncedTables.push('suppliers');
      syncedRowsCount += suppliers.length;
    }
  }

  if (!isReady('invoices')) {
    missingTables.push('invoices');
  } else {
    const invoices = getInvoicesLocal().map((inv) => ({
      ...inv,
      delivery_status: 'قيد التسليم' as const,
    }));
    const { error } = await sb.from('invoices').upsert(invoices, { onConflict: 'id' });
    if (error) recordTableFailure('invoices', error);
    else {
      syncedTables.push('invoices');
      syncedRowsCount += invoices.length;
    }
  }

  if (!isReady('payment_schedule')) {
    missingTables.push('payment_schedule');
  } else {
    const schedule = getPaymentScheduleLocal();
    const { error } = await sb.from('payment_schedule').upsert(schedule, { onConflict: 'id' });
    if (error) recordTableFailure('payment_schedule', error);
    else {
      syncedTables.push('payment_schedule');
      syncedRowsCount += schedule.length;
    }
  }

  if (!isReady('sla_agreements')) {
    missingTables.push('sla_agreements');
  } else {
    const slas = getSlaAgreementsLocal();
    const { error } = await sb.from('sla_agreements').upsert(slas, { onConflict: 'id' });
    if (error) recordTableFailure('sla_agreements', error);
    else {
      syncedTables.push('sla_agreements');
      syncedRowsCount += slas.length;
    }
  }

  if (!isReady('backup_jobs')) {
    missingTables.push('backup_jobs');
  } else {
    const jobs = getBackupJobsLocal();
    const { error } = await sb.from('backup_jobs').upsert(
      jobs.map((j) => ({ ...j, updated_at: now })),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('backup_jobs', error);
    else {
      syncedTables.push('backup_jobs');
      syncedRowsCount += jobs.length;
    }
  }

  if (!isReady('master_registry')) {
    missingTables.push('master_registry');
  } else {
    const purgedReg = Array.from(getPurgedRegistryIds());
    if (purgedReg.length > 0) {
      await sb.from('master_registry').delete().in('id', purgedReg);
    }
    const localReg = getMasterRegistryLocal();
    const { data: remoteReg } = await sb
      .from('master_registry')
      .select('id, kind, status, verified, verified_by, verified_at');
    const remoteRegMap = new Map(
      ((remoteReg as Array<any>) || []).map((r) => [Number(r.id), r])
    );
    const mergedReg = localReg.map((item) => {
      const r = remoteRegMap.get(item.id);
      if (r && !item.verified && r.verified) {
        return {
          ...item,
          kind: item.kind === 'معلومة تخص الشركة فقط' ? item.kind : r.kind || item.kind,
          status: r.status || item.status,
          verified: true,
          verified_by: r.verified_by || '',
          verified_at: r.verified_at || undefined,
        };
      }
      return item;
    });
    writeMeshawirCache('master_registry', mergedReg);
    const regPayload = mergedReg.map((item) => ({
      id: item.id,
      category: item.category,
      kind: item.kind,
      title: item.title,
      owners: item.owners,
      status: item.status,
      verified: Boolean(item.verified),
      verified_by: item.verified_by || '',
      verified_at: item.verified_at || null,
      updated_at: now,
    }));
    let regErr: { code?: string; message?: string } | null = null;
    for (let i = 0; i < regPayload.length; i += 100) {
      const { error } = await sb
        .from('master_registry')
        .upsert(regPayload.slice(i, i + 100), { onConflict: 'id' });
      if (error) {
        regErr = error;
        break;
      }
    }
    if (regErr) recordTableFailure('master_registry', regErr);
    else {
      syncedTables.push('master_registry');
      syncedRowsCount += regPayload.length;
    }
  }

  if (!isReady('archived_questions')) {
    missingTables.push('archived_questions');
  } else {
    const archivedPayload = ARCHIVED_QUESTIONS.map((a) => ({
      id: a.id,
      original_id: a.original_id,
      category: a.category,
      question: a.question,
      archive_reason: a.archive_reason,
    }));
    const { error } = await sb
      .from('archived_questions')
      .upsert(archivedPayload, { onConflict: 'id' });
    if (error) recordTableFailure('archived_questions', error);
    else {
      syncedTables.push('archived_questions');
      syncedRowsCount += archivedPayload.length;
    }
  }

  // 13) V1.2 Workspaces: documents, legal_records, operations_cases, ledger_entries
  if (!isReady('documents')) {
    missingTables.push('documents');
  } else {
    const docs = getDocumentsLocal();
    const { error } = await sb.from('documents').upsert(
      docs.map(mapDocumentToRow),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('documents', error);
    else {
      syncedTables.push('documents');
      syncedRowsCount += docs.length;
    }
  }

  if (!isReady('legal_records')) {
    missingTables.push('legal_records');
  } else {
    const legals = getLegalRecordsLocal();
    const { error } = await sb.from('legal_records').upsert(
      legals.map(mapLegalToRow),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('legal_records', error);
    else {
      syncedTables.push('legal_records');
      syncedRowsCount += legals.length;
    }
  }

  if (!isReady('operations_cases')) {
    missingTables.push('operations_cases');
  } else {
    const ops = getOperationsCasesLocal();
    const { error } = await sb.from('operations_cases').upsert(
      ops.map(mapOpsCaseToRow),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('operations_cases', error);
    else {
      syncedTables.push('operations_cases');
      syncedRowsCount += ops.length;
    }
  }

  if (!isReady('ledger_entries')) {
    missingTables.push('ledger_entries');
  } else {
    const ledger = getLedgerEntriesLocal();
    const { error } = await sb.from('ledger_entries').upsert(
      ledger.map(mapLedgerToRow),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('ledger_entries', error);
    else {
      syncedTables.push('ledger_entries');
      syncedRowsCount += ledger.length;
    }
  }

  // 14) 4B Field Partners, Vehicle Inspections, and Daro Tourism/Car Rental Suppliers
  if (!isReady('partners_4b')) {
    missingTables.push('partners_4b');
  } else {
    const partners = getPartnersRegistryLocal();
    const { error } = await sb.from('partners_4b').upsert(
      partners.map(mapPartnerToRow),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('partners_4b', error);
    else {
      syncedTables.push('partners_4b');
      syncedRowsCount += partners.length;
    }
  }

  if (!isReady('partner_vehicle_inspections')) {
    missingTables.push('partner_vehicle_inspections');
  } else {
    const inspections = getPartnerInspectionsLocal();
    const { error } = await sb.from('partner_vehicle_inspections').upsert(
      inspections.map(mapPartnerInspectionToRow),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('partner_vehicle_inspections', error);
    else {
      syncedTables.push('partner_vehicle_inspections');
      syncedRowsCount += inspections.length;
    }
  }

  if (!isReady('tourism_suppliers')) {
    missingTables.push('tourism_suppliers');
  } else {
    const tourism = getTourismSuppliersLocal();
    const { error } = await sb.from('tourism_suppliers').upsert(
      tourism.map(mapTourismSupplierToRow),
      { onConflict: 'id' }
    );
    if (error) recordTableFailure('tourism_suppliers', error);
    else {
      syncedTables.push('tourism_suppliers');
      syncedRowsCount += tourism.length;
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
    const hasRlsError = failedTables.some((f) =>
      f.error.toLowerCase().includes('row-level security')
    );
    message += ` · أخطاء جزئية في: ${failedTables.map((f) => `${f.table} (${f.error})`).join(', ')}`;
    if (hasRlsError) {
      message += ' · لتفعيل الكتابة في هذه الجداول، شغّل كود SQL المحدث (بدون بيانات) في Supabase SQL Editor ثم أعد المزامنة.';
    }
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
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'decisions_log' },
        () => {
          loadDecisionsLog().then(() => onTablesChanged('decisions_log'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'invoices' },
        () => {
          loadInvoices().then(() => onTablesChanged('invoices'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payment_schedule' },
        () => {
          loadPaymentSchedule().then(() => onTablesChanged('payment_schedule'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'backup_jobs' },
        () => {
          loadBackupJobs().then(() => onTablesChanged('backup_jobs'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'master_registry' },
        () => {
          loadMasterRegistryItems().then(() => onTablesChanged('master_registry'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'documents' },
        () => {
          loadDocuments().then(() => onTablesChanged('documents'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'legal_records' },
        () => {
          loadLegalRecords().then(() => onTablesChanged('legal_records'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'operations_cases' },
        () => {
          loadOperationsCases().then(() => onTablesChanged('operations_cases'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ledger_entries' },
        () => {
          loadLedgerEntries().then(() => onTablesChanged('ledger_entries'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'partners_4b' },
        () => {
          loadPartnersRegistry().then(() => onTablesChanged('partners_4b'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'partner_vehicle_inspections' },
        () => {
          loadPartnerInspections().then(() => onTablesChanged('partner_vehicle_inspections'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tourism_suppliers' },
        () => {
          loadTourismSuppliers().then(() => onTablesChanged('tourism_suppliers'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'apps' },
        () => {
          listTableRows('apps').then(() => onTablesChanged('apps'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'deliverables' },
        () => {
          listTableRows('deliverables').then(() => onTablesChanged('deliverables'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team' },
        () => {
          listTableRows('team').then(() => onTablesChanged('team'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hardware_assets' },
        () => {
          listTableRows('hardware_assets').then(() => onTablesChanged('hardware_assets'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'telecom_lines' },
        () => {
          listTableRows('telecom_lines').then(() => onTablesChanged('telecom_lines'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'domains' },
        () => {
          listTableRows('domains').then(() => onTablesChanged('domains'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wanted_domains' },
        () => {
          listTableRows('wanted_domains').then(() => onTablesChanged('wanted_domains'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'providers' },
        () => {
          listTableRows('providers').then(() => onTablesChanged('providers'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'api_keys' },
        () => {
          listTableRows('api_keys').then(() => onTablesChanged('api_keys'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sites' },
        () => {
          listTableRows('sites').then(() => onTablesChanged('sites'));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payments' },
        () => {
          listTableRows('payments').then(() => onTablesChanged('payments'));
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

// ---------- V1.2 Workspaces: DMS Documents, Legal, Operations/CS, General Ledger ----------

const DOCUMENTS_SEED: DocumentItem[] = [
  {
    id: 'doc-001',
    docCode: 'DMS-2026-001',
    title: 'عقد السحابة وخط الفايبر مع المصرية للاتصالات WE (PO 6078927 / 6078933)',
    category: 'عقد',
    department: 'إدارة التكنولوجيا',
    linkedEntityType: 'contract',
    linkedEntityRef: 'WE-E6248558',
    confidentiality: 'سري إداري',
    version: 2,
    fileName: 'WE_Cloud_Fiber_Contract_E6248558.pdf',
    mimeType: 'application/pdf',
    fileSizeLabel: '1.8 MB',
    contentPreview: 'أوامر التوريد المعتمدة: 6078927 (الفايبر والربط) و 6078933 (الخوادم السحابية لـ 4B) + رخصة SSL VPN.',
    uploadedBy: 'عماد',
    uploadedAt: '2026-10-15T10:00:00.000Z',
    updatedAt: '2026-11-28T09:30:00.000Z',
    archived: false,
    accessLog: [
      { id: 'log-d1-1', actorName: 'عماد', action: 'رفع', at: '2026-10-15T10:00:00.000Z' },
      { id: 'log-d1-2', actorName: 'هاني', action: 'معاينة', at: '2026-11-20T14:15:00.000Z' },
    ],
  },
  {
    id: 'doc-002',
    docCode: 'DMS-2026-002',
    title: 'ملف تراخيص جهاز تنظيم النقل البري الداخلي والدولي (LTRA)',
    category: 'ترخيص',
    department: 'الشؤون القانونية',
    linkedEntityType: 'project',
    linkedEntityRef: '4B',
    confidentiality: 'سري للغاية',
    version: 3,
    fileName: 'LTRA_License_4B_Application_Pack.pdf',
    mimeType: 'application/pdf',
    fileSizeLabel: '2.4 MB',
    contentPreview: 'مستندات التوافق القانوني والتقني (GPS Integrity + تسجيل بيانات المركبات والسائقين) لتطبيق 4B.',
    uploadedBy: 'محمد مصطفى',
    uploadedAt: '2026-11-02T11:20:00.000Z',
    updatedAt: '2026-11-29T12:00:00.000Z',
    archived: false,
    accessLog: [
      { id: 'log-d2-1', actorName: 'محمد مصطفى', action: 'رفع', at: '2026-11-02T11:20:00.000Z' },
    ],
  },
  {
    id: 'doc-003',
    docCode: 'DMS-2026-003',
    title: 'حافظة فواتير العتاد والتوريدات الضريبية (قيد التسليم للمالية)',
    category: 'فاتورة',
    department: 'الإدارة المالية',
    linkedEntityType: 'invoice',
    linkedEntityRef: 'ETA-BATCH-2026',
    confidentiality: 'مقيد بالقسم',
    version: 1,
    fileName: 'ETA_Hardware_Invoices_Archive.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    fileSizeLabel: '640 KB',
    contentPreview: 'تشمل فواتير QTS #1169 و #1172، تكنو ستورز، رد لاين البستان، فودافون، وإذن المنشاوي — جميعها في وضع قيد التسليم.',
    uploadedBy: 'سامح ياسين',
    uploadedAt: '2026-11-27T16:10:00.000Z',
    updatedAt: '2026-11-27T16:10:00.000Z',
    archived: false,
    accessLog: [
      { id: 'log-d3-1', actorName: 'سامح ياسين', action: 'رفع', at: '2026-11-27T16:10:00.000Z' },
    ],
  },
  {
    id: 'doc-004',
    docCode: 'DMS-2026-004',
    title: 'خطة استلام وتسليم الكود المصدري 4B من شركة قيمة تك (M1–M5)',
    category: 'ملف فني',
    department: 'إدارة التكنولوجيا',
    linkedEntityType: 'project',
    linkedEntityRef: 'ValueTech-4B',
    confidentiality: 'سري إداري',
    version: 2,
    fileName: 'QemaTech_4B_Handover_Checklist_v2.docx',
    mimeType: 'application/msword',
    fileSizeLabel: '420 KB',
    contentPreview: 'اشتراطات استلام مستودعات GitHub النظيفة، ملفات Keystore، ومتطلبات مطابقة التصميم في Figma.',
    uploadedBy: 'سامح ياسين',
    uploadedAt: '2026-11-25T09:00:00.000Z',
    updatedAt: '2026-11-29T08:45:00.000Z',
    archived: false,
    accessLog: [
      { id: 'log-d4-1', actorName: 'سامح ياسين', action: 'رفع', at: '2026-11-25T09:00:00.000Z' },
    ],
  },
];

function mapDocumentRow(row: any): DocumentItem {
  return {
    id: row.id,
    docCode: row.doc_code || row.docCode || 'DMS',
    title: row.title || '',
    category: (row.category || 'مستند مالي') as DocumentItem['category'],
    department: row.department || 'الإدارة العامة',
    linkedEntityType: (row.linked_entity_type || row.linkedEntityType || 'none') as DocumentItem['linkedEntityType'],
    linkedEntityRef: row.linked_entity_ref || row.linkedEntityRef || undefined,
    confidentiality: (row.confidentiality || 'مقيد بالقسم') as DocumentItem['confidentiality'],
    version: Number(row.version ?? row.current_version ?? 1),
    fileName: row.file_name || row.fileName || '',
    mimeType: row.mime_type || row.mimeType || 'text/plain',
    fileSizeLabel: row.file_size_label || row.fileSizeLabel || '—',
    contentPreview: row.content_preview || row.contentPreview || '',
    dataUrl: row.data_url || row.dataUrl || undefined,
    uploadedBy: row.uploaded_by_name || row.uploadedBy || 'سامح ياسين',
    uploadedAt: row.created_at || row.uploadedAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
    archived: Boolean(row.archived ?? row.is_archived ?? false),
    accessLog: Array.isArray(row.access_log) ? row.access_log : Array.isArray(row.accessLog) ? row.accessLog : [],
  };
}

function mapDocumentToRow(doc: DocumentItem): Record<string, any> {
  return {
    id: doc.id,
    doc_code: doc.docCode,
    title: doc.title,
    category: doc.category,
    department: doc.department,
    linked_entity_type: doc.linkedEntityType || 'none',
    linked_entity_ref: doc.linkedEntityRef || null,
    confidentiality: doc.confidentiality,
    version: doc.version,
    current_version: doc.version,
    file_name: doc.fileName,
    file_path: doc.fileName || doc.docCode,
    mime_type: doc.mimeType,
    file_size_label: doc.fileSizeLabel,
    content_preview: doc.contentPreview,
    data_url: doc.dataUrl || null,
    uploaded_by_name: doc.uploadedBy,
    archived: Boolean(doc.archived),
    is_archived: Boolean(doc.archived),
    access_log: doc.accessLog || [],
    created_at: doc.uploadedAt,
    updated_at: doc.updatedAt || new Date().toISOString(),
  };
}

export function getDocumentsLocal(): DocumentItem[] {
  if (typeof window === 'undefined') return DOCUMENTS_SEED;
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(DOCUMENTS_CACHE_KEY);
    if (!raw) {
      window.localStorage.setItem(DOCUMENTS_CACHE_KEY, JSON.stringify(DOCUMENTS_SEED));
      return DOCUMENTS_SEED;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as DocumentItem[]) : DOCUMENTS_SEED;
  } catch {
    return DOCUMENTS_SEED;
  }
}

export async function loadDocuments(): Promise<DocumentItem[]> {
  const local = getDocumentsLocal();
  try {
    if (!(await isSupabaseTableReady('documents'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('documents')
      .select('*')
      .order('updated_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map(mapDocumentRow);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(DOCUMENTS_CACHE_KEY, JSON.stringify(mapped));
      }
      return mapped;
    }
  } catch {
    // Fallback cleanly to local cache
  }
  return local;
}

export async function saveDocument(doc: DocumentItem): Promise<DocumentItem[]> {
  const current = getDocumentsLocal();
  const exists = current.some((d) => d.id === doc.id);
  const next = exists ? current.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...current];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DOCUMENTS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('documents')) {
      const sb = getSupabaseClient();
      await sb.from('documents').upsert(mapDocumentToRow(doc), { onConflict: 'id' });
    }
  } catch {
    // Saved locally
  }
  await recordAuditLog({
    tableName: 'documents',
    recordId: doc.id,
    action: exists ? 'UPDATE' : 'INSERT',
    newValues: { docCode: doc.docCode, title: doc.title, version: doc.version },
  });
  return next;
}

export async function logDocumentAccess(
  docId: string,
  entry: Omit<DocumentAccessLogEntry, 'id' | 'at'>
): Promise<DocumentItem[]> {
  const current = getDocumentsLocal();
  const now = new Date().toISOString();
  let updatedDoc: DocumentItem | null = null;
  const next = current.map((d) => {
    if (d.id !== docId) return d;
    updatedDoc = {
      ...d,
      updatedAt: now,
      accessLog: [
        { id: `dlog-${Date.now()}`, actorName: entry.actorName, action: entry.action, at: now },
        ...(d.accessLog || []),
      ].slice(0, 50),
    };
    return updatedDoc;
  });
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DOCUMENTS_CACHE_KEY, JSON.stringify(next));
  }
  if (updatedDoc) {
    try {
      if (await isSupabaseTableReady('documents')) {
        const sb = getSupabaseClient();
        await sb.from('documents').upsert(mapDocumentToRow(updatedDoc), { onConflict: 'id' });
      }
    } catch {
      // Saved locally
    }
  }
  return next;
}

export async function toggleDocumentArchive(
  docId: string,
  archived: boolean,
  actorName: string
): Promise<DocumentItem[]> {
  const current = getDocumentsLocal();
  const now = new Date().toISOString();
  let updatedDoc: DocumentItem | null = null;
  const next = current.map((d) => {
    if (d.id !== docId) return d;
    updatedDoc = {
      ...d,
      archived,
      updatedAt: now,
      accessLog: [
        { id: `dlog-${Date.now()}`, actorName, action: archived ? ('أرشفة' as const) : ('استعادة' as const), at: now },
        ...(d.accessLog || []),
      ].slice(0, 50),
    };
    return updatedDoc;
  });
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DOCUMENTS_CACHE_KEY, JSON.stringify(next));
  }
  if (updatedDoc) {
    try {
      if (await isSupabaseTableReady('documents')) {
        const sb = getSupabaseClient();
        await sb.from('documents').upsert(mapDocumentToRow(updatedDoc), { onConflict: 'id' });
      }
    } catch {
      // Saved locally
    }
    await recordAuditLog({
      tableName: 'documents',
      recordId: docId,
      action: 'UPDATE',
      newValues: { archived },
      changedBy: actorName,
    });
  }
  return next;
}

const LEGAL_RECORDS_SEED: LegalRecordItem[] = [
  {
    id: 'leg-001',
    refCode: 'LGL-LTRA-2026-01',
    kind: 'ترخيص LTRA',
    title: 'ملف ترخيص مزاولة نشاط النقل الذكي عبر تطبيق 4B',
    counterparty: 'جهاز تنظيم النقل البري الداخلي والدولي (LTRA)',
    departmentScope: 'إدارة العمليات والتكنولوجيا',
    issueDate: '2026-10-01',
    expiryDate: '2027-10-01',
    status: 'قيد المراجعة',
    counselName: 'محمد مصطفى',
    summary: 'استيفاء الاشتراطات التنظيمية وربط بيانات الرحلات والسائقين مع المنظومة الحكومية.',
    bodyText:
      'تم تجميع السجل التجاري والبطاقة الضريبية وعقود السيرفرات السحابية داخل القرية الذكية مع المصرية للاتصالات WE، وجارٍ استكمال نماذج الربط الفني لـ 4B قبل الإصدار النهائي للترخيص.',
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    id: 'leg-002',
    refCode: 'LGL-CNT-2026-02',
    kind: 'عقد',
    title: 'عقد تطوير وتسليم المنصات البرمجية (4B / WIKALA / DARO)',
    counterparty: 'شركة قيمة تك للحلول البرمجية (ValueTech)',
    departmentScope: 'إدارة التكنولوجيا',
    issueDate: '2026-08-01',
    expiryDate: '2027-02-01',
    status: 'ساري',
    counselName: 'محمد مصطفى',
    summary: 'إلزام المطور بتسليم الكود المصدري النظيف وملفات التوقيع (Keystore) ومطابقة التصميم في المواعيد المحددة.',
    bodyText:
      'بموجب ملحق التنفيذ المعتمد، يلتزم الطرف الثاني بتسليم مراحل 4B كاملة مع تقارير الفحص الأمني والأداء قبل صرف الدفعات المربوطة بمحاضر الاستلام.',
    updatedAt: '2026-11-26T15:00:00.000Z',
  },
  {
    id: 'leg-003',
    refCode: 'LGL-MEMO-2026-03',
    kind: 'مذكرة قانونية',
    title: 'مذكرة ضوابط حفظ الحقوق والملكية الفكرية وإيداع ITIDA',
    counterparty: 'هيئة تنمية صناعة تكنولوجيا المعلومات (ITIDA)',
    departmentScope: 'الشؤون القانونية وإدارة التكنولوجيا',
    issueDate: '2026-11-18',
    expiryDate: '2027-11-18',
    status: 'بانتظار التوقيع',
    counselName: 'عبد الحليم',
    summary: 'توثيق ملكية شركة مشاوير للمنصات الرقمية ذ.م.م للكود المصدري والعلامة التجارية.',
    bodyText:
      'تُحفظ نسخة كاملة من الكود المصدري بعد اجتياز اختبارات القبول النهائية وتُودع باسم شركة مشاوير للمنصات الرقمية وخدمات النقل الذكي ذ.م.م لحماية حقوق الملكية الفكرية.',
    updatedAt: '2026-11-29T09:15:00.000Z',
  },
  {
    id: 'leg-004',
    refCode: 'LGL-LTR-2026-04',
    kind: 'خطاب رسمي',
    title: 'خطاب تفويض ومطابقة بيانات النطاق الرسمي mashawer.com.eg',
    counterparty: 'المصرية لنظم الشبكات EC / سجل النطاقات المصري',
    departmentScope: 'إدارة التكنولوجيا والشؤون القانونية',
    issueDate: '2026-08-09',
    expiryDate: '2027-08-09',
    status: 'ساري',
    counselName: 'عبد الحليم',
    summary: 'تثبيت ملكية النطاق والاستضافة حتى أغسطس 2027 وربط جهة الاتصال القانونية.',
    bodyText:
      'خطاب رسمي موجه لمزود الخدمة لتأكيد تبعية النطاق لشركة مشاوير للمنصات الرقمية ذ.م.م وتحديد المفوضين بإدارة إعدادات DNS.',
    updatedAt: '2026-11-22T11:30:00.000Z',
  },
];

function mapLegalRow(row: any): LegalRecordItem {
  return {
    id: row.id,
    refCode: row.ref_code || row.refCode || '',
    kind: (row.kind || 'مذكرة قانونية') as LegalRecordItem['kind'],
    title: row.title || '',
    counterparty: row.counterparty || '',
    departmentScope: row.department_scope || row.departmentScope || '',
    issueDate: row.issue_date || row.issueDate || '',
    expiryDate: row.expiry_date || row.expiryDate || undefined,
    status: (row.status || 'قيد المراجعة') as LegalRecordItem['status'],
    counselName: row.counsel_name || row.counselName || '',
    summary: row.summary || '',
    bodyText: row.body_text || row.bodyText || '',
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
  };
}

function mapLegalToRow(item: LegalRecordItem): Record<string, any> {
  return {
    id: item.id,
    ref_code: item.refCode,
    kind: item.kind,
    title: item.title,
    counterparty: item.counterparty,
    department_scope: item.departmentScope,
    issue_date: item.issueDate,
    expiry_date: item.expiryDate || null,
    status: item.status,
    counsel_name: item.counselName,
    summary: item.summary,
    body_text: item.bodyText,
    updated_at: item.updatedAt || new Date().toISOString(),
  };
}

export function getLegalRecordsLocal(): LegalRecordItem[] {
  if (typeof window === 'undefined') return LEGAL_RECORDS_SEED;
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(LEGAL_RECORDS_CACHE_KEY);
    if (!raw) {
      window.localStorage.setItem(LEGAL_RECORDS_CACHE_KEY, JSON.stringify(LEGAL_RECORDS_SEED));
      return LEGAL_RECORDS_SEED;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as LegalRecordItem[]) : LEGAL_RECORDS_SEED;
  } catch {
    return LEGAL_RECORDS_SEED;
  }
}

export async function loadLegalRecords(): Promise<LegalRecordItem[]> {
  const local = getLegalRecordsLocal();
  try {
    if (!(await isSupabaseTableReady('legal_records'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('legal_records')
      .select('*')
      .order('updated_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map(mapLegalRow);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LEGAL_RECORDS_CACHE_KEY, JSON.stringify(mapped));
      }
      return mapped;
    }
  } catch {
    // Fallback cleanly
  }
  return local;
}

export async function saveLegalRecord(item: LegalRecordItem): Promise<LegalRecordItem[]> {
  const current = getLegalRecordsLocal();
  const exists = current.some((r) => r.id === item.id);
  const next = exists ? current.map((r) => (r.id === item.id ? item : r)) : [item, ...current];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LEGAL_RECORDS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('legal_records')) {
      const sb = getSupabaseClient();
      await sb.from('legal_records').upsert(mapLegalToRow(item), { onConflict: 'id' });
    }
  } catch {
    // Saved locally
  }
  await recordAuditLog({
    tableName: 'legal_records',
    recordId: item.id,
    action: exists ? 'UPDATE' : 'INSERT',
    newValues: { refCode: item.refCode, title: item.title, status: item.status },
  });
  return next;
}

const OPERATIONS_CASES_SEED: OperationsCaseItem[] = [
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
    createdAt: '2026-11-28T08:00:00.000Z',
    updatedAt: '2026-11-29T10:00:00.000Z',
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
    createdAt: '2026-11-29T09:00:00.000Z',
    updatedAt: '2026-11-29T09:00:00.000Z',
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
    createdAt: '2026-11-28T13:30:00.000Z',
    updatedAt: '2026-11-29T11:00:00.000Z',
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
    createdAt: '2026-11-27T10:00:00.000Z',
    updatedAt: '2026-11-28T16:00:00.000Z',
  },
];

function mapOpsCaseRow(row: any): OperationsCaseItem {
  return {
    id: row.id,
    caseCode: row.case_code || row.caseCode || '',
    domain: (row.domain || 'operations') as OperationsCaseItem['domain'],
    category: row.category || '',
    title: row.title || '',
    description: row.description || '',
    priority: (row.priority || 'متوسطة') as OperationsCaseItem['priority'],
    status: (row.status || 'جديد') as OperationsCaseItem['status'],
    assigneeName: row.assignee_name || row.assigneeName || '',
    reporterOrClient: row.reporter_or_client || row.reporterOrClient || '',
    slaTargetHours: Number(row.sla_target_hours ?? row.slaTargetHours ?? 24),
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
  };
}

function mapOpsCaseToRow(item: OperationsCaseItem): Record<string, any> {
  return {
    id: item.id,
    case_code: item.caseCode,
    domain: item.domain,
    category: item.category,
    title: item.title,
    description: item.description,
    priority: item.priority,
    status: item.status,
    assignee_name: item.assigneeName,
    reporter_or_client: item.reporterOrClient,
    sla_target_hours: item.slaTargetHours,
    created_at: item.createdAt,
    updated_at: item.updatedAt || new Date().toISOString(),
  };
}

export function getOperationsCasesLocal(): OperationsCaseItem[] {
  if (typeof window === 'undefined') return OPERATIONS_CASES_SEED;
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(OPERATIONS_CASES_CACHE_KEY);
    if (!raw) {
      window.localStorage.setItem(OPERATIONS_CASES_CACHE_KEY, JSON.stringify(OPERATIONS_CASES_SEED));
      return OPERATIONS_CASES_SEED;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as OperationsCaseItem[]) : OPERATIONS_CASES_SEED;
  } catch {
    return OPERATIONS_CASES_SEED;
  }
}

export async function loadOperationsCases(): Promise<OperationsCaseItem[]> {
  const local = getOperationsCasesLocal();
  try {
    if (!(await isSupabaseTableReady('operations_cases'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('operations_cases')
      .select('*')
      .order('updated_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map(mapOpsCaseRow);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(OPERATIONS_CASES_CACHE_KEY, JSON.stringify(mapped));
      }
      return mapped;
    }
  } catch {
    // Fallback cleanly
  }
  return local;
}

export async function saveOperationsCase(item: OperationsCaseItem): Promise<OperationsCaseItem[]> {
  const current = getOperationsCasesLocal();
  const exists = current.some((c) => c.id === item.id);
  const next = exists ? current.map((c) => (c.id === item.id ? item : c)) : [item, ...current];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(OPERATIONS_CASES_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('operations_cases')) {
      const sb = getSupabaseClient();
      await sb.from('operations_cases').upsert(mapOpsCaseToRow(item), { onConflict: 'id' });
    }
  } catch {
    // Saved locally
  }
  await recordAuditLog({
    tableName: 'operations_cases',
    recordId: item.id,
    action: exists ? 'UPDATE' : 'INSERT',
    newValues: { caseCode: item.caseCode, domain: item.domain, status: item.status },
  });
  return next;
}

const LEDGER_ENTRIES_SEED: LedgerEntryItem[] = [
  {
    id: 'gl-001',
    entryNo: 'JV-2026-001',
    entryDate: '2026-09-26',
    entryType: 'أصل',
    accountName: 'الأصول الثابتة — خوادم وعتاد البنية التحتية',
    appScope: 'مشترك',
    description: 'توريد سيرفر Dell PowerEdge R640 وجهازي HP Z440 (فاتورة QTS #1169 — قيد التسليم)',
    debitEgp: 96295.8,
    creditEgp: 0,
    invoiceRef: 'ETA #1169',
    status: 'مراجعة',
    recordedBy: 'هاني',
  },
  {
    id: 'gl-002',
    entryNo: 'JV-2026-002',
    entryDate: '2026-09-28',
    entryType: 'أصل',
    accountName: 'الأصول الثابتة — شبكات ومفاتيح ربط',
    appScope: 'مشترك',
    description: 'توريد سويتش Cisco Catalyst 3850-48P (فاتورة QTS #1172 — قيد التسليم)',
    debitEgp: 11970,
    creditEgp: 0,
    invoiceRef: 'ETA #1172',
    status: 'مراجعة',
    recordedBy: 'أشرف',
  },
  {
    id: 'gl-003',
    entryNo: 'JV-2026-003',
    entryDate: '2026-11-12',
    entryType: 'مصروف',
    accountName: 'مصروفات التشغيل التقني — بوابات الرسائل OTP',
    appScope: '4B',
    description: 'شحن باقة BroadNet 20,000 SMS (فاتورة SA/2026/668 — قيد التسليم)',
    debitEgp: 5399.04,
    creditEgp: 0,
    invoiceRef: 'ETA SA/2026/668',
    status: 'مرحّل',
    recordedBy: 'هاني',
  },
  {
    id: 'gl-004',
    entryNo: 'JV-2026-004',
    entryDate: '2026-11-27',
    entryType: 'مصروف',
    accountName: 'مصروفات التسويق والدعاية',
    appScope: '4B',
    description: 'مخصص الدفعة الأولى من عقد الدعاية السنوي (الربع الأول لإطلاق 4B)',
    debitEgp: 11250,
    creditEgp: 0,
    invoiceRef: 'MKT-2026-Q1',
    status: 'مراجعة',
    recordedBy: 'أشرف',
  },
];

function mapLedgerRow(row: any): LedgerEntryItem {
  return {
    id: row.id,
    entryNo: row.entry_no || row.entryNo || '',
    entryDate: row.entry_date || row.entryDate || '',
    entryType: (row.entry_type || row.entryType || 'مصروف') as LedgerEntryItem['entryType'],
    accountName: row.account_name || row.accountName || '',
    appScope: (row.app_scope || row.appScope || '4B') as LedgerEntryItem['appScope'],
    description: row.description || '',
    debitEgp: Number(row.debit_egp ?? row.debitEgp ?? 0),
    creditEgp: Number(row.credit_egp ?? row.creditEgp ?? 0),
    invoiceRef: row.invoice_ref || row.invoiceRef || undefined,
    status: (row.status || 'مراجعة') as LedgerEntryItem['status'],
    recordedBy: row.recorded_by || row.recordedBy || '',
  };
}

function mapLedgerToRow(entry: LedgerEntryItem): Record<string, any> {
  return {
    id: entry.id,
    entry_no: entry.entryNo,
    entry_date: entry.entryDate,
    entry_type: entry.entryType,
    account_name: entry.accountName,
    app_scope: entry.appScope,
    description: entry.description,
    debit_egp: entry.debitEgp,
    credit_egp: entry.creditEgp,
    invoice_ref: entry.invoiceRef || '',
    status: entry.status,
    recorded_by: entry.recordedBy,
    updated_at: new Date().toISOString(),
  };
}

export function getLedgerEntriesLocal(): LedgerEntryItem[] {
  if (typeof window === 'undefined') return LEDGER_ENTRIES_SEED;
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(LEDGER_ENTRIES_CACHE_KEY);
    if (!raw) {
      window.localStorage.setItem(LEDGER_ENTRIES_CACHE_KEY, JSON.stringify(LEDGER_ENTRIES_SEED));
      return LEDGER_ENTRIES_SEED;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as LedgerEntryItem[]) : LEDGER_ENTRIES_SEED;
  } catch {
    return LEDGER_ENTRIES_SEED;
  }
}

export async function loadLedgerEntries(): Promise<LedgerEntryItem[]> {
  const local = getLedgerEntriesLocal();
  try {
    if (!(await isSupabaseTableReady('ledger_entries'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('ledger_entries')
      .select('*')
      .order('entry_date', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map(mapLedgerRow);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LEDGER_ENTRIES_CACHE_KEY, JSON.stringify(mapped));
      }
      return mapped;
    }
  } catch {
    // Fallback cleanly
  }
  return local;
}

export async function saveLedgerEntry(entry: LedgerEntryItem): Promise<LedgerEntryItem[]> {
  const current = getLedgerEntriesLocal();
  const exists = current.some((e) => e.id === entry.id);
  const next = exists ? current.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...current];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LEDGER_ENTRIES_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('ledger_entries')) {
      const sb = getSupabaseClient();
      await sb.from('ledger_entries').upsert(mapLedgerToRow(entry), { onConflict: 'id' });
    }
  } catch {
    // Saved locally
  }
  await recordAuditLog({
    tableName: 'ledger_entries',
    recordId: entry.id,
    action: exists ? 'UPDATE' : 'INSERT',
    newValues: { entryNo: entry.entryNo, accountName: entry.accountName, debitEgp: entry.debitEgp, creditEgp: entry.creditEgp },
  });
  return next;
}

// ---------- Staged Document Extraction Batch Migration (One-Click Settings Transfer) ----------

export function isDocumentBatchMigrated(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.localStorage.getItem(DOCUMENT_EXTRACTION_MIGRATION_KEY) ===
    EXTRACTED_DOCUMENT_BATCH.batchId
  );
}

export function isDocumentMigrationDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(DOCUMENT_MIGRATION_DISMISSED_KEY) === '1';
}

export function dismissDocumentMigrationPanel(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(DOCUMENT_MIGRATION_DISMISSED_KEY, '1');
}

function mergeArrayById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const incomingIds = new Set(incoming.map((x) => x.id));
  const kept = existing.filter((x) => !incomingIds.has(x.id));
  return [...incoming, ...kept];
}

export async function migrateExtractedDocumentData(): Promise<{
  ok: boolean;
  migratedCount: number;
  supabaseSyncedTables: string[];
  message: string;
}> {
  const batch = EXTRACTED_DOCUMENT_BATCH;
  let migratedCount = 0;

  // 1) Suppliers
  const nextSuppliers = mergeArrayById(getSuppliersLocal(), batch.suppliers);
  writeMeshawirCache('suppliers', nextSuppliers);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SUPPLIERS_CACHE_KEY, JSON.stringify(nextSuppliers));
  }
  migratedCount += batch.suppliers.length;

  // 2) Invoices (strictly preserving "قيد التسليم")
  const lockedInvoices: InvoiceRecord[] = batch.invoices.map((inv) => ({
    ...inv,
    delivery_status: 'قيد التسليم' as const,
  }));
  const nextInvoices = mergeArrayById(getInvoicesLocal(), lockedInvoices);
  writeMeshawirCache('invoices', nextInvoices);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(INVOICES_CACHE_KEY, JSON.stringify(nextInvoices));
  }
  migratedCount += lockedInvoices.length;

  // 3) Payment Schedule
  const nextSchedules = mergeArrayById(getPaymentScheduleLocal(), batch.paymentSchedules);
  writeMeshawirCache('payment_schedule', nextSchedules);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(PAYMENT_SCHEDULE_CACHE_KEY, JSON.stringify(nextSchedules));
  }
  migratedCount += batch.paymentSchedules.length;

  // 4) SLA Agreements
  const nextSla = mergeArrayById(getSlaAgreementsLocal(), batch.slaAgreements);
  writeMeshawirCache('sla_agreements', nextSla);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SLA_AGREEMENTS_CACHE_KEY, JSON.stringify(nextSla));
  }
  migratedCount += batch.slaAgreements.length;

  // 5) DMS Documents
  const nextDocs = mergeArrayById(getDocumentsLocal(), batch.documents);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DOCUMENTS_CACHE_KEY, JSON.stringify(nextDocs));
  }
  migratedCount += batch.documents.length;

  // 6) Legal Records
  const nextLegal = mergeArrayById(getLegalRecordsLocal(), batch.legalRecords);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LEGAL_RECORDS_CACHE_KEY, JSON.stringify(nextLegal));
  }
  migratedCount += batch.legalRecords.length;

  // 7) General Ledger Entries
  const nextLedger = mergeArrayById(getLedgerEntriesLocal(), batch.ledgerEntries);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LEDGER_ENTRIES_CACHE_KEY, JSON.stringify(nextLedger));
  }
  migratedCount += batch.ledgerEntries.length;

  // 8) Internal Team Table enrichment (e.g. tm-5 Mohand Hisham contact & qualifications without adding job titles to user cards)
  const localDb = getLocalDb();
  const teamRows = Array.isArray(localDb.team) ? localDb.team : [];
  const updateMap = new Map(batch.teamUpdates.map((u) => [u.id, u]));
  localDb.team = teamRows.map((row) => {
    const upd = updateMap.get(String(row.id));
    if (!upd) return row;
    return {
      ...row,
      person: upd.person,
      contact: upd.contact,
      duties: upd.duties,
    };
  });
  saveLocalDb(localDb);
  migratedCount += batch.teamUpdates.length;

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DOCUMENT_EXTRACTION_MIGRATION_KEY, batch.batchId);
  }

  const syncRes = await pushAllBrowserDataToSupabase();

  await recordAuditLog({
    tableName: 'document_extraction_batch',
    recordId: batch.batchId,
    action: 'INSERT',
    newValues: {
      migratedCount,
      files: batch.sourceFiles.map((f) => f.fileName),
    },
  });

  return {
    ok: true,
    migratedCount,
    supabaseSyncedTables: syncRes.syncedTables,
    message: syncRes.ok
      ? `تم ترحيل ${migratedCount} سجلاً مستخرجاً من الملفات إلى قاعدة البيانات المحلية ومزامنة ${syncRes.syncedTables.length} جدولاً مع Supabase بنجاح.`
      : `تم ترحيل ${migratedCount} سجلاً إلى قاعدة البيانات المحلية بنجاح (${syncRes.message}).`,
  };
}

// ---------- 4B Field Partners, Mobile Portal Vehicle Inspections & Daro Tourism Sectors ----------

export const PARTNERS_4B_SEED: PartnerRecord[] = [
  {
    id: 'partner-4bp-aut-001',
    partnerCode: '4BP-AUT-001',
    nameAr: 'مركز الصقور لصيانة الإطارات والسيارات',
    nameEn: 'Al-Sokoor Tire & Auto Service',
    categoryId: 'automotive',
    tierId: 'gold',
    status: 'active',
    acquiredByName: 'عمرو',
    contractedByName: 'هاني',
    accountManagerName: 'عمر',
    contractStartDate: '2026-01-15',
    contractEndDate: '2027-01-14',
    contractSummary:
      'اتفاقية فحص ميكانيكي واتزان وإطارات معتمدة لكباتن 4B مع خصم 15% على الصيانة الدورية وتسوية شهرية.',
    ownerName: 'م. محمود الصقر',
    ownerPhone: '01012345678',
    contactPerson: 'محمود الصقر',
    phone: '01012345678',
    email: 'alsokoor@4b-partners.com',
    operationsContactName: 'أيمن نبيل',
    operationsContactPhone: '01099881122',
    financeContactName: 'رشا فاروق',
    financeContactPhone: '01055442233',
    governorate: 'الجيزة',
    address: 'شارع الهرم الرئيسي، محطة التعاون، الجيزة',
    hasMultipleBranches: true,
    branches: [
      {
        id: 'br-sokoor-haram',
        branchCode: 'BR-4BP001-01',
        branchName: 'الفرع الرئيسي — الهرم التعاون',
        governorate: 'الجيزة',
        district: 'الهرم',
        address: 'شارع الهرم الرئيسي، محطة التعاون، الجيزة',
        workingHours: 'يومياً 09:00 صباحاً — 11:00 مساءً',
        branchManagerName: 'أيمن نبيل',
        branchManagerPhone: '01099881122',
        dailyCapacityVehicles: 22,
        isMainBranch: true,
        active: true,
      },
      {
        id: 'br-sokoor-nasr',
        branchCode: 'BR-4BP001-02',
        branchName: 'فرع مدينة نصر — محور شينزو آبي',
        governorate: 'القاهرة',
        district: 'مدينة نصر',
        address: 'المنطقة الثامنة، امتداد مصطفى النحاس، مدينة نصر',
        workingHours: 'يومياً 09:00 صباحاً — 10:00 مساءً',
        branchManagerName: 'خالد سليم',
        branchManagerPhone: '01077665544',
        dailyCapacityVehicles: 16,
        isMainBranch: false,
        active: true,
      },
    ],
    partnerStaff: [
      {
        id: 'st-sokoor-1',
        name: 'أيمن نبيل',
        roleTitle: 'مدير التشغيل والفحص',
        department: 'تشغيل وفحص',
        phone: '01099881122',
        branchName: 'الفرع الرئيسي — الهرم التعاون',
        internalLiaisonName: 'عمر',
        notes: 'مسؤول اعتماد الفحوصات اليومية ومراجعة صور الكباتن',
      },
      {
        id: 'st-sokoor-2',
        name: 'رشا فاروق',
        roleTitle: 'مسؤول التسويات والفواتير',
        department: 'مالية وحسابات',
        phone: '01055442233',
        branchName: 'الفرع الرئيسي — الهرم التعاون',
        internalLiaisonName: 'هاني',
        notes: 'تنسيق فواتير الخصومات الشهرية',
      },
      {
        id: 'st-sokoor-3',
        name: 'خالد سليم',
        roleTitle: 'مدير فرع مدينة نصر',
        department: 'تشغيل وفحص',
        phone: '01077665544',
        branchName: 'فرع مدينة نصر — محور شينزو آبي',
        internalLiaisonName: 'هشام السعدني',
      },
    ],
    workingHours: 'يومياً 09:00 صباحاً — 11:00 مساءً',
    servicesOffered: 'فحص العفشة والاتزان · فحص الإطارات والترصيص · فحص ميكانيكي شامل لكباتن 4B',
    commercialRegister: 'CR-984210',
    taxCard: 'TX-552140',
    inspectionsCount: 142,
    linkedUserId: 'acc-partner-sokoor',
    linkedUsername: 'alsokoor',
    createdAt: '2026-01-15',
    updatedAt: '2026-11-29T10:00:00.000Z',
  },
  {
    id: 'partner-4bp-com-002',
    partnerCode: '4BP-COM-002',
    nameAr: 'مغسلة النيل الحديثة لخدمات الكباتن',
    nameEn: 'Modern Nile Car Wash',
    categoryId: 'community',
    tierId: 'silver',
    status: 'active',
    acquiredByName: 'هشام السعدني',
    contractedByName: 'عمر',
    accountManagerName: 'مصطفى جمال',
    contractStartDate: '2026-02-01',
    contractEndDate: '2027-01-31',
    contractSummary:
      'نقطة فحص المظهر والنظافة واستلام أدوات السلامة لكباتن 4B في نطاق وسط الجيزة والمعادي.',
    ownerName: 'إبراهيم السيد',
    ownerPhone: '01198765432',
    contactPerson: 'إبراهيم السيد',
    phone: '01198765432',
    email: 'nilewash@4b-partners.com',
    operationsContactName: 'وليد صبري',
    operationsContactPhone: '01122334455',
    financeContactName: 'إبراهيم السيد',
    financeContactPhone: '01198765432',
    governorate: 'الجيزة',
    address: 'شارع البحر الأعظم، الجيزة',
    hasMultipleBranches: false,
    branches: [
      {
        id: 'br-nilewash-main',
        branchCode: 'BR-4BP002-01',
        branchName: 'محطة البحر الأعظم',
        governorate: 'الجيزة',
        district: 'البحر الأعظم',
        address: 'شارع البحر الأعظم، الجيزة',
        workingHours: 'يومياً 08:00 صباحاً — 12:00 منتصف الليل',
        branchManagerName: 'وليد صبري',
        branchManagerPhone: '01122334455',
        dailyCapacityVehicles: 30,
        isMainBranch: true,
        active: true,
      },
    ],
    partnerStaff: [
      {
        id: 'st-nile-1',
        name: 'وليد صبري',
        roleTitle: 'مشرف المعاينة والتجهيز',
        department: 'استقبال',
        phone: '01122334455',
        branchName: 'محطة البحر الأعظم',
        internalLiaisonName: 'مصطفى جمال',
      },
    ],
    workingHours: 'يومياً 08:00 صباحاً — 12:00 منتصف الليل',
    servicesOffered: 'غسيل وتلميع داخلي وخارجي · معاينة المظهر والهيكل · فحص أدوات السلامة',
    commercialRegister: 'CR-741258',
    taxCard: 'TX-369852',
    inspectionsCount: 88,
    linkedUserId: 'acc-partner-nilewash',
    linkedUsername: 'nilewash',
    createdAt: '2026-02-01',
    updatedAt: '2026-11-29T10:00:00.000Z',
  },
  {
    id: 'partner-4bp-ent-003',
    partnerCode: '4BP-ENT-003',
    nameAr: 'شركة الأسطول الذكي لنقل اللوجستيات',
    nameEn: 'Smart Fleet Logistics Co.',
    categoryId: 'enterprise',
    tierId: 'platinum',
    status: 'active',
    acquiredByName: 'سامح ياسين',
    contractedByName: 'عمرو',
    accountManagerName: 'عمرو',
    contractStartDate: '2025-11-20',
    contractEndDate: '2026-12-31',
    contractSummary:
      'اتفاقية توريد وفحص أسطول الفان 7 مقاعد والسيارات السياحية بالقاهرة والإسكندرية.',
    ownerName: 'د. أحمد عبد الله',
    ownerPhone: '01234567890',
    contactPerson: 'أحمد عبد الله',
    phone: '01234567890',
    email: 'fleet@4b-partners.com',
    operationsContactName: 'حسام الدين علي',
    operationsContactPhone: '01288990011',
    financeContactName: 'منى كامل',
    financeContactPhone: '01277660022',
    governorate: 'الإسكندرية',
    address: 'منطقة سموحة، الإسكندرية',
    hasMultipleBranches: true,
    branches: [
      {
        id: 'br-fleet-alex',
        branchCode: 'BR-4BP003-01',
        branchName: 'مركز الأسطول — سموحة الإسكندرية',
        governorate: 'الإسكندرية',
        district: 'سموحة',
        address: 'منطقة سموحة، بجوار محور المحمودية، الإسكندرية',
        workingHours: '09:00 صباحاً — 08:00 مساءً',
        branchManagerName: 'حسام الدين علي',
        branchManagerPhone: '01288990011',
        dailyCapacityVehicles: 35,
        isMainBranch: true,
        active: true,
      },
      {
        id: 'br-fleet-cairo',
        branchCode: 'BR-4BP003-02',
        branchName: 'جراج التجمع والقطامية',
        governorate: 'القاهرة',
        district: 'التجمع الخامس',
        address: 'منطقة الورش، القطامية، القاهرة الجديدة',
        workingHours: '08:00 صباحاً — 09:00 مساءً',
        branchManagerName: 'سيف الدين أشرف',
        branchManagerPhone: '01266554499',
        dailyCapacityVehicles: 25,
        isMainBranch: false,
        active: true,
      },
    ],
    partnerStaff: [
      {
        id: 'st-fleet-1',
        name: 'حسام الدين علي',
        roleTitle: 'مدير تشغيل الأسطول — الإسكندرية',
        department: 'تشغيل وفحص',
        phone: '01288990011',
        branchName: 'مركز الأسطول — سموحة الإسكندرية',
        internalLiaisonName: 'عمرو',
      },
      {
        id: 'st-fleet-2',
        name: 'منى كامل',
        roleTitle: 'المدير المالي للشريك',
        department: 'مالية وحسابات',
        phone: '01277660022',
        branchName: 'مركز الأسطول — سموحة الإسكندرية',
        internalLiaisonName: 'محمود',
      },
    ],
    workingHours: '09:00 صباحاً — 08:00 مساءً',
    servicesOffered: 'تجهيز أساطيل الفان 7 مقاعد · الفحص الدوري للأسطول',
    commercialRegister: 'CR-112233',
    taxCard: 'TX-445566',
    inspectionsCount: 310,
    createdAt: '2025-11-20',
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
];

function mapPartnerRow(row: any): PartnerRecord {
  const rawServices = row.services_offered ?? row.servicesOffered;
  const servicesText = Array.isArray(rawServices)
    ? rawServices.join(' · ')
    : typeof rawServices === 'string'
      ? rawServices
      : '';
  const meta =
    row.contacts_meta && typeof row.contacts_meta === 'object' ? row.contacts_meta : {};
  const branches = Array.isArray(row.branches) ? (row.branches as PartnerBranchRecord[]) : [];
  const staff = Array.isArray(row.partner_staff)
    ? (row.partner_staff as PartnerStaffMember[])
    : Array.isArray(row.partnerStaff)
      ? (row.partnerStaff as PartnerStaffMember[])
      : [];

  return {
    id: String(row.id),
    partnerCode: row.partner_code || row.partnerCode || '4BP-AUT-000',
    nameAr: row.name_ar || row.nameAr || '',
    nameEn: row.name_en || row.nameEn || '',
    categoryId: (row.category_id || row.categoryId || 'automotive') as PartnerRecord['categoryId'],
    tierId: (row.tier_id || row.tierId || 'standard') as PartnerRecord['tierId'],
    status: (row.status || 'active') as PartnerRecord['status'],
    acquiredByName: row.acquired_by_name ?? row.acquiredByName ?? '',
    contractedByName: row.contracted_by_name ?? row.contractedByName ?? '',
    accountManagerName: row.account_manager_name ?? row.accountManagerName ?? '',
    contractStartDate: row.contract_start_date ?? row.contractStartDate ?? '',
    contractEndDate: row.contract_end_date ?? row.contractEndDate ?? '',
    contractSummary: row.contract_summary ?? row.contractSummary ?? '',
    ownerName: meta.ownerName ?? row.ownerName ?? '',
    ownerPhone: meta.ownerPhone ?? row.ownerPhone ?? '',
    contactPerson: row.contact_person || row.contactPerson || '',
    phone: row.phone || '',
    email: row.email || '',
    operationsContactName: meta.operationsContactName ?? row.operationsContactName ?? '',
    operationsContactPhone: meta.operationsContactPhone ?? row.operationsContactPhone ?? '',
    financeContactName: meta.financeContactName ?? row.financeContactName ?? '',
    financeContactPhone: meta.financeContactPhone ?? row.financeContactPhone ?? '',
    governorate: row.governorate || 'القاهرة',
    address: row.address || '',
    hasMultipleBranches: Boolean(
      row.has_multiple_branches ?? row.hasMultipleBranches ?? branches.length > 1
    ),
    branches,
    partnerStaff: staff,
    workingHours: row.working_hours || row.workingHours || '',
    servicesOffered: servicesText,
    commercialRegister: row.commercial_register || row.commercialRegister || '',
    taxCard: row.tax_card || row.taxCard || '',
    inspectionsCount: Number(row.inspections_count ?? row.inspectionsCount ?? 0),
    linkedUserId: row.linked_user_id || row.linkedUserId || undefined,
    linkedUsername: row.linked_username || row.linkedUsername || undefined,
    createdAt: row.created_at || row.createdAt || new Date().toISOString().slice(0, 10),
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
  };
}

function mapPartnerToRow(p: PartnerRecord): Record<string, any> {
  return {
    id: p.id,
    partner_code: p.partnerCode,
    name_ar: p.nameAr,
    name_en: p.nameEn,
    category_id: p.categoryId,
    tier_id: p.tierId,
    status: p.status,
    acquired_by_name: p.acquiredByName || '',
    contracted_by_name: p.contractedByName || '',
    account_manager_name: p.accountManagerName || '',
    contract_start_date: p.contractStartDate || '',
    contract_end_date: p.contractEndDate || '',
    contract_summary: p.contractSummary || '',
    contacts_meta: {
      ownerName: p.ownerName || '',
      ownerPhone: p.ownerPhone || '',
      operationsContactName: p.operationsContactName || '',
      operationsContactPhone: p.operationsContactPhone || '',
      financeContactName: p.financeContactName || '',
      financeContactPhone: p.financeContactPhone || '',
    },
    contact_person: p.contactPerson,
    phone: p.phone,
    email: p.email,
    governorate: p.governorate,
    address: p.address,
    has_multiple_branches: Boolean(p.hasMultipleBranches || (p.branches && p.branches.length > 1)),
    branches: p.branches || [],
    partner_staff: p.partnerStaff || [],
    working_hours: p.workingHours || '',
    services_offered: p.servicesOffered ? [p.servicesOffered] : [],
    commercial_register: p.commercialRegister,
    tax_card: p.taxCard,
    inspections_count: p.inspectionsCount || 0,
    linked_user_id: p.linkedUserId || null,
    linked_username: p.linkedUsername || null,
    created_at: p.createdAt,
    updated_at: p.updatedAt || new Date().toISOString(),
  };
}

function normalizeLegacyPartner(raw: any): PartnerRecord {
  const code = String(raw.partnerCode || raw.partner_code || '');
  const matchedSeed = PARTNERS_4B_SEED.find((s) => s.partnerCode === code);
  const rawServices = raw.servicesOffered ?? raw.services_offered;
  const servicesText = Array.isArray(rawServices)
    ? rawServices.join(' · ')
    : typeof rawServices === 'string'
      ? rawServices
      : matchedSeed?.servicesOffered || '';
  const meta = raw.contacts_meta && typeof raw.contacts_meta === 'object' ? raw.contacts_meta : {};
  const branches: PartnerBranchRecord[] =
    Array.isArray(raw.branches) && raw.branches.length > 0
      ? raw.branches
      : matchedSeed?.branches || [];
  const staff: PartnerStaffMember[] =
    Array.isArray(raw.partnerStaff) && raw.partnerStaff.length > 0
      ? raw.partnerStaff
      : Array.isArray(raw.partner_staff) && raw.partner_staff.length > 0
        ? raw.partner_staff
        : matchedSeed?.partnerStaff || [];

  return {
    id:
      matchedSeed?.id ||
      (typeof raw.id === 'number' ? `partner-${raw.id}` : String(raw.id || `partner-${Date.now()}`)),
    partnerCode: code || matchedSeed?.partnerCode || '4BP-AUT-000',
    nameAr: String(raw.nameAr || raw.name_ar || ''),
    nameEn: String(raw.nameEn || raw.name_en || ''),
    categoryId: raw.categoryId || raw.category_id || 'automotive',
    tierId: raw.tierId || raw.tier_id || 'standard',
    status: raw.status || 'active',
    acquiredByName: raw.acquiredByName ?? raw.acquired_by_name ?? matchedSeed?.acquiredByName ?? '',
    contractedByName:
      raw.contractedByName ?? raw.contracted_by_name ?? matchedSeed?.contractedByName ?? '',
    accountManagerName:
      raw.accountManagerName ?? raw.account_manager_name ?? matchedSeed?.accountManagerName ?? '',
    contractStartDate:
      raw.contractStartDate ?? raw.contract_start_date ?? matchedSeed?.contractStartDate ?? '',
    contractEndDate:
      raw.contractEndDate ?? raw.contract_end_date ?? matchedSeed?.contractEndDate ?? '',
    contractSummary:
      raw.contractSummary ?? raw.contract_summary ?? matchedSeed?.contractSummary ?? '',
    ownerName: raw.ownerName ?? meta.ownerName ?? matchedSeed?.ownerName ?? '',
    ownerPhone: raw.ownerPhone ?? meta.ownerPhone ?? matchedSeed?.ownerPhone ?? '',
    contactPerson: String(raw.contactPerson || raw.contact_person || ''),
    phone: String(raw.phone || ''),
    email: String(raw.email || ''),
    operationsContactName:
      raw.operationsContactName ??
      meta.operationsContactName ??
      matchedSeed?.operationsContactName ??
      '',
    operationsContactPhone:
      raw.operationsContactPhone ??
      meta.operationsContactPhone ??
      matchedSeed?.operationsContactPhone ??
      '',
    financeContactName:
      raw.financeContactName ?? meta.financeContactName ?? matchedSeed?.financeContactName ?? '',
    financeContactPhone:
      raw.financeContactPhone ??
      meta.financeContactPhone ??
      matchedSeed?.financeContactPhone ??
      '',
    governorate: String(raw.governorate || 'القاهرة'),
    address: String(raw.address || ''),
    hasMultipleBranches: Boolean(
      raw.hasMultipleBranches ??
        raw.has_multiple_branches ??
        matchedSeed?.hasMultipleBranches ??
        branches.length > 1
    ),
    branches,
    partnerStaff: staff,
    workingHours: raw.workingHours || matchedSeed?.workingHours || '',
    servicesOffered: servicesText,
    commercialRegister: String(raw.commercialRegister || raw.commercial_register || ''),
    taxCard: String(raw.taxCard || raw.tax_card || ''),
    inspectionsCount: Number(raw.inspectionsCount ?? raw.inspections_count ?? 0),
    linkedUserId: raw.linkedUserId || matchedSeed?.linkedUserId,
    linkedUsername: raw.linkedUsername || matchedSeed?.linkedUsername,
    createdAt: String(raw.createdAt || raw.created_at || new Date().toISOString().slice(0, 10)),
    updatedAt: String(raw.updatedAt || raw.updated_at || new Date().toISOString()),
  };
}

export function getPartnersRegistryLocal(): PartnerRecord[] {
  if (typeof window === 'undefined') return PARTNERS_4B_SEED;
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(PARTNERS_4B_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(normalizeLegacyPartner);
      }
    }
    const legacy = window.localStorage.getItem('4b_partners_registry_v1');
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy);
      if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
        const normalized = parsedLegacy.map(normalizeLegacyPartner);
        window.localStorage.setItem(PARTNERS_4B_CACHE_KEY, JSON.stringify(normalized));
        return normalized;
      }
    }
    window.localStorage.setItem(PARTNERS_4B_CACHE_KEY, JSON.stringify(PARTNERS_4B_SEED));
    return PARTNERS_4B_SEED;
  } catch {
    return PARTNERS_4B_SEED;
  }
}

export async function loadPartnersRegistry(): Promise<PartnerRecord[]> {
  const local = getPartnersRegistryLocal();
  try {
    if (!(await isSupabaseTableReady('partners_4b'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('partners_4b')
      .select('*')
      .order('updated_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map(mapPartnerRow);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(PARTNERS_4B_CACHE_KEY, JSON.stringify(mapped));
      }
      return mapped;
    }
  } catch {
    // Fallback locally
  }
  return local;
}

export async function savePartnerRecord(partner: PartnerRecord): Promise<PartnerRecord[]> {
  const current = getPartnersRegistryLocal();
  const now = new Date().toISOString();
  const nextPartner: PartnerRecord = { ...partner, updatedAt: now };
  const exists = current.some((p) => p.id === nextPartner.id);
  const next = exists
    ? current.map((p) => (p.id === nextPartner.id ? nextPartner : p))
    : [nextPartner, ...current];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(PARTNERS_4B_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('partners_4b')) {
      const sb = getSupabaseClient();
      await sb.from('partners_4b').upsert(mapPartnerToRow(nextPartner), { onConflict: 'id' });
    }
  } catch {
    // Saved locally
  }
  notifyLocalDataChanged('partners_4b');
  await recordAuditLog({
    tableName: 'partners_4b',
    recordId: nextPartner.id,
    action: exists ? 'UPDATE' : 'INSERT',
    newValues: {
      partnerCode: nextPartner.partnerCode,
      nameAr: nextPartner.nameAr,
      status: nextPartner.status,
      branchesCount: nextPartner.branches?.length ?? 0,
    },
  });
  return next;
}

export const PARTNER_INSPECTIONS_SEED: PartnerInspectionItem[] = [
  {
    id: 'insp-4b-001',
    inspectionCode: 'INSP-2026-0001',
    partnerId: 'partner-4bp-aut-001',
    partnerCode: '4BP-AUT-001',
    partnerName: 'مركز الصقور لصيانة الإطارات والسيارات',
    branchId: 'br-sokoor-haram',
    branchName: 'الفرع الرئيسي — الهرم التعاون',
    submittedByUserId: 'acc-partner-sokoor',
    submittedByName: 'محمود الصقر (مركز الصقور)',
    captainName: 'كريم عبد العزيز منصور',
    captainPhone: '01094827163',
    captainNationalId: '29504120103418',
    plateNumber: 'س ن د 4829',
    vehicleMake: 'نيسان',
    vehicleModel: 'صني',
    vehicleYear: '2024',
    vehicleColor: 'فضي ميتاليك',
    vehicleClass: 'سيدان اقتصادي',
    odometerKm: '64200',
    checks: {
      engineAndCooling: true,
      brakesAndTires: true,
      acAndLights: true,
      bodyAndInterior: true,
      safetyKit: true,
    },
    verdict: 'fit',
    technicianNotes: 'تم فحص العفشة والإطارات والتكييف والحالة ممتازة ومطابقة لشروط تشغيل 4B.',
    photos: [],
    adminReviewStatus: 'pending_review',
    createdAt: '2026-11-29T09:15:00.000Z',
    updatedAt: '2026-11-29T09:15:00.000Z',
  },
  {
    id: 'insp-4b-002',
    inspectionCode: 'INSP-2026-0002',
    partnerId: 'partner-4bp-com-002',
    partnerCode: '4BP-COM-002',
    partnerName: 'مغسلة النيل الحديثة لخدمات الكباتن',
    branchId: 'br-nilewash-main',
    branchName: 'محطة البحر الأعظم',
    submittedByUserId: 'acc-partner-nilewash',
    submittedByName: 'إبراهيم السيد (مغسلة النيل)',
    captainName: 'طارق محمود فؤاد',
    captainPhone: '01122839405',
    plateNumber: 'ق و م 7193',
    vehicleMake: 'شيري',
    vehicleModel: 'تيجو 7',
    vehicleYear: '2025',
    vehicleColor: 'أبيض لؤلؤي',
    vehicleClass: 'SUV عائلي',
    odometerKm: '29500',
    checks: {
      engineAndCooling: true,
      brakesAndTires: true,
      acAndLights: true,
      bodyAndInterior: true,
      safetyKit: false,
    },
    verdict: 'conditional',
    technicianNotes: 'المظهر والنظافة والتكييف ممتازة؛ ينقص الكابتن طفاية حريق صالحة ومثلث عاكس قبل التفعيل.',
    photos: [],
    adminReviewStatus: 'pending_review',
    createdAt: '2026-11-28T16:40:00.000Z',
    updatedAt: '2026-11-28T16:40:00.000Z',
  },
];

function mapPartnerInspectionRow(row: any): PartnerInspectionItem {
  const rawChecks = row.checks || row.checklist;
  return {
    id: String(row.id),
    inspectionCode: row.inspection_code || row.inspectionCode || 'INSP-2026-0000',
    partnerId: String(row.partner_id || row.partnerId || ''),
    partnerCode: row.partner_code || row.partnerCode || '',
    partnerName: row.partner_name || row.partnerName || '',
    branchId: row.branch_id || row.branchId || undefined,
    branchName: row.branch_name || row.branchName || undefined,
    submittedByUserId: row.submitted_by_user_id || row.submittedByUserId || '',
    submittedByName: row.submitted_by_name || row.submittedByName || '',
    captainName: row.captain_name || row.captainName || '',
    captainPhone: row.captain_phone || row.captainPhone || '',
    captainNationalId: row.captain_national_id || row.captainNationalId || undefined,
    plateNumber: row.plate_number || row.plateNumber || '',
    vehicleMake: row.vehicle_make || row.vehicleMake || '',
    vehicleModel: row.vehicle_model || row.vehicleModel || '',
    vehicleYear: row.vehicle_year || row.vehicleYear || '',
    vehicleColor: row.vehicle_color || row.vehicleColor || '',
    vehicleClass: (row.vehicle_class || row.vehicleClass || 'سيدان اقتصادي') as PartnerInspectionItem['vehicleClass'],
    odometerKm: row.odometer_km || row.odometerKm || '',
    checks:
      rawChecks && typeof rawChecks === 'object'
        ? {
            engineAndCooling: Boolean(rawChecks.engineAndCooling ?? rawChecks.engineCoolingOk ?? true),
            brakesAndTires: Boolean(rawChecks.brakesAndTires ?? rawChecks.brakesTiresOk ?? true),
            acAndLights: Boolean(rawChecks.acAndLights ?? rawChecks.acLightingOk ?? true),
            bodyAndInterior: Boolean(rawChecks.bodyAndInterior ?? rawChecks.bodyInteriorClean ?? true),
            safetyKit: Boolean(rawChecks.safetyKit ?? rawChecks.safetyKitComplete ?? true),
          }
        : {
            engineAndCooling: true,
            brakesAndTires: true,
            acAndLights: true,
            bodyAndInterior: true,
            safetyKit: true,
          },
    verdict: (row.verdict || 'fit') as PartnerInspectionItem['verdict'],
    technicianNotes: row.technicianNotes || row.verdict_notes || row.verdictNotes || '',
    photos: Array.isArray(row.photos) ? row.photos : [],
    adminReviewStatus: (row.adminReviewStatus || row.admin_status || row.adminStatus || 'pending_review') as VehicleInspectionAdminStatus,
    adminReviewNote: row.admin_review_note || row.adminReviewNote || undefined,
    reviewedBy: row.reviewed_by || row.reviewedBy || undefined,
    reviewedAt: row.reviewed_at || row.reviewedAt || undefined,
    createdAt: row.created_at || row.createdAt || new Date().toISOString(),
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
  };
}

function mapPartnerInspectionToRow(item: PartnerInspectionItem): Record<string, any> {
  return {
    id: item.id,
    inspection_code: item.inspectionCode,
    partner_id: item.partnerId,
    partner_code: item.partnerCode,
    partner_name: item.partnerName,
    branch_id: item.branchId || null,
    branch_name: item.branchName || null,
    submitted_by_user_id: item.submittedByUserId,
    submitted_by_name: item.submittedByName,
    captain_name: item.captainName,
    captain_phone: item.captainPhone,
    captain_national_id: item.captainNationalId || null,
    plate_number: item.plateNumber,
    vehicle_make: item.vehicleMake,
    vehicle_model: item.vehicleModel,
    vehicle_year: item.vehicleYear,
    vehicle_color: item.vehicleColor,
    vehicle_class: item.vehicleClass,
    odometer_km: item.odometerKm,
    checklist: item.checks,
    verdict: item.verdict,
    verdict_notes: item.technicianNotes,
    photos: item.photos || [],
    admin_status: item.adminReviewStatus,
    admin_review_note: item.adminReviewNote || null,
    reviewed_by: item.reviewedBy || null,
    reviewed_at: item.reviewedAt || null,
    created_at: item.createdAt,
    updated_at: item.updatedAt || new Date().toISOString(),
  };
}

export function getPartnerInspectionsLocal(): PartnerInspectionItem[] {
  if (typeof window === 'undefined') return PARTNER_INSPECTIONS_SEED;
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(PARTNER_INSPECTIONS_CACHE_KEY);
    if (!raw) {
      window.localStorage.setItem(
        PARTNER_INSPECTIONS_CACHE_KEY,
        JSON.stringify(PARTNER_INSPECTIONS_SEED)
      );
      return PARTNER_INSPECTIONS_SEED;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed.map(mapPartnerInspectionRow)
      : PARTNER_INSPECTIONS_SEED;
  } catch {
    return PARTNER_INSPECTIONS_SEED;
  }
}

export async function loadPartnerInspections(): Promise<PartnerInspectionItem[]> {
  const local = getPartnerInspectionsLocal();
  try {
    if (!(await isSupabaseTableReady('partner_vehicle_inspections'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('partner_vehicle_inspections')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map(mapPartnerInspectionRow);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(PARTNER_INSPECTIONS_CACHE_KEY, JSON.stringify(mapped));
      }
      return mapped;
    }
  } catch {
    // Fallback locally
  }
  return local;
}

export async function savePartnerInspection(
  draft: Omit<PartnerInspectionItem, 'id' | 'inspectionCode' | 'createdAt' | 'updatedAt'> & {
    id?: string;
    inspectionCode?: string;
  }
): Promise<{ items: PartnerInspectionItem[]; saved: PartnerInspectionItem }> {
  const current = getPartnerInspectionsLocal();
  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  const nextNum = String(current.length + 1).padStart(4, '0');
  const item: PartnerInspectionItem = {
    ...draft,
    id: draft.id || `insp-${Date.now()}`,
    inspectionCode: draft.inspectionCode || `INSP-${year}-${nextNum}`,
    createdAt: now,
    updatedAt: now,
  };
  const exists = current.some((x) => x.id === item.id);
  const next = exists ? current.map((x) => (x.id === item.id ? item : x)) : [item, ...current];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(PARTNER_INSPECTIONS_CACHE_KEY, JSON.stringify(next));
  }

  // Update partner inspectionsCount automatically when inserting a new inspection
  if (!exists && item.partnerId) {
    const partners = getPartnersRegistryLocal();
    const targetPartner = partners.find((p) => p.id === item.partnerId || p.partnerCode === item.partnerCode);
    if (targetPartner) {
      await savePartnerRecord({
        ...targetPartner,
        inspectionsCount: (targetPartner.inspectionsCount || 0) + 1,
      });
    }
  }

  try {
    if (await isSupabaseTableReady('partner_vehicle_inspections')) {
      const sb = getSupabaseClient();
      await sb
        .from('partner_vehicle_inspections')
        .upsert(mapPartnerInspectionToRow(item), { onConflict: 'id' });
    }
  } catch {
    // Saved locally
  }

  notifyLocalDataChanged('partner_vehicle_inspections');
  await recordAuditLog({
    tableName: 'partner_vehicle_inspections',
    recordId: item.id,
    action: exists ? 'UPDATE' : 'INSERT',
    newValues: {
      inspectionCode: item.inspectionCode,
      partnerCode: item.partnerCode,
      plateNumber: item.plateNumber,
      verdict: item.verdict,
    },
    changedBy: item.submittedByName,
  });

  return { items: next, saved: item };
}

export async function reviewPartnerInspection(
  inspectionId: string,
  adminReviewStatus: VehicleInspectionAdminStatus,
  adminReviewNote: string,
  reviewerName: string
): Promise<PartnerInspectionItem[]> {
  const current = getPartnerInspectionsLocal();
  const now = new Date().toISOString();
  let updatedItem: PartnerInspectionItem | null = null;
  const next = current.map((item) => {
    if (item.id !== inspectionId) return item;
    updatedItem = {
      ...item,
      adminReviewStatus,
      adminReviewNote: adminReviewNote.trim(),
      reviewedBy: reviewerName,
      reviewedAt: now,
      updatedAt: now,
    };
    return updatedItem;
  });
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(PARTNER_INSPECTIONS_CACHE_KEY, JSON.stringify(next));
  }
  if (updatedItem) {
    try {
      if (await isSupabaseTableReady('partner_vehicle_inspections')) {
        const sb = getSupabaseClient();
        await sb
          .from('partner_vehicle_inspections')
          .upsert(mapPartnerInspectionToRow(updatedItem), { onConflict: 'id' });
      }
    } catch {
      // Saved locally
    }
    notifyLocalDataChanged('partner_vehicle_inspections');
    await recordAuditLog({
      tableName: 'partner_vehicle_inspections',
      recordId: inspectionId,
      action: 'UPDATE',
      newValues: { adminReviewStatus, adminReviewNote },
      changedBy: reviewerName,
    });
  }
  return next;
}

export const TOURISM_SUPPLIERS_SEED: TourismSupplierRecord[] = [
  {
    id: 'tsm-hotel-102',
    supplierCode: 'TSM-HOTEL-102',
    supplierType: 'hotel',
    relationshipType: 'hotel_direct',
    subServices: ['غرف وأجنحة', 'إفطار وعشاء', 'استقبال مطار'],
    nameAr: 'مجموعة فنادق النيل الكبرى (شرم الشيخ والغردقة)',
    nameEn: 'Nile Grand Hotels & Resorts',
    managerName: 'سامح الباز',
    managerTitle: 'مدير التعاقدات السياحية',
    phone: '0223456789',
    email: 'resort@nilegrand.com',
    governorate: 'جنوب سيناء',
    address: 'خليج نعمة، شرم الشيخ',
    licenseNumber: 'TUR-HOTEL-8842',
    licenseExpiryDate: '2028-12-31',
    status: 'active',
    bankAccountInfo: 'EG 43 0001 0002 0003 4455 6677 88 (البنك الأهلي)',
    commissionOrTerms: 'خصم تعاقدي 15% + Allotments مضمونة في المواسم',
    channels: {
      bookingContactName: 'هند عبد الرحمن (مسؤول الحجوزات)',
      bookingPhone: '01066554433',
      bookingEmail: 'reservations@nilegrand.com',
      whatsappBusiness: '+201066554433',
      contractsContactName: 'أ. سامح الباز',
      contractsPhone: '0223456789',
      contractsEmail: 'contracts@nilegrand.com',
      financePhone: '0223456795',
      financeEmail: 'ar@nilegrand.com',
      portalUrl: 'https://b2b.nilegrand.com',
      gdsOrSystemCode: 'NGH-DARO-2026',
    },
    createdAt: '2026-01-10',
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    id: 'tsm-car-401',
    supplierCode: 'TSM-CAR-401',
    supplierType: 'car_rental',
    relationshipType: 'car_rental_fleet',
    subServices: ['سيدان VIP', 'فان عائلي 7-11 راكب', 'توصيل مطار القاهرة', 'إيجار يومي وشهري'],
    nameAr: 'شركة الأمل لتأجير السيارات والليموزين السياحي',
    nameEn: 'Al-Amal Rent A Car & Limousine',
    managerName: 'شريف أبو العز',
    managerTitle: 'المدير التنفيذي للأسطول',
    phone: '01023456781',
    email: 'info@alamal-rent.eg',
    governorate: 'القاهرة',
    address: 'المهندسين — شارع جامعة الدول العربية، الجيزة',
    licenseNumber: 'TUR-CAR-4190',
    licenseExpiryDate: '2027-11-30',
    status: 'active',
    bankAccountInfo: 'EG 22 0010 0021 0032 8899 0011 22 (CIB)',
    commissionOrTerms: 'عمولة 12% لدارو — متاح بسائق وبدون سائق',
    channels: {
      bookingContactName: 'حازم مجدي (تشغيل الأسطول)',
      bookingPhone: '01023456782',
      bookingEmail: 'dispatch@alamal-rent.eg',
      whatsappBusiness: '+201023456782',
      contractsContactName: 'أ. شريف أبو العز',
      contractsPhone: '01023456781',
      contractsEmail: 'b2b@alamal-rent.eg',
      financePhone: '0233041122',
      financeEmail: 'billing@alamal-rent.eg',
      portalUrl: 'https://fleet.alamal-rent.eg',
      gdsOrSystemCode: 'AMAL-FLEET-CAI',
    },
    createdAt: '2026-02-12',
    updatedAt: '2026-11-29T08:00:00.000Z',
  },
  {
    id: 'tsm-car-402',
    supplierCode: 'TSM-CAR-402',
    supplierType: 'car_rental',
    relationshipType: 'car_rental_fleet',
    subServices: ['دفع رباعي Safari', 'سيدان حديث 2025', 'تسليم بالمطار والفندق'],
    nameAr: 'إيجي كار لتأجير السيارات والأساطيل (شرم والغردقة)',
    nameEn: 'EgyCar Tourism Rental Hubs',
    managerName: 'تامر السعيد',
    managerTitle: 'مدير تشغيل البحر الأحمر',
    phone: '01277889900',
    email: 'ops@egycar-rental.com',
    governorate: 'البحر الأحمر',
    address: 'الممشى السياحي، الغردقة',
    licenseNumber: 'TUR-CAR-5503',
    licenseExpiryDate: '2028-05-15',
    status: 'active',
    bankAccountInfo: 'EG 71 0004 0008 0012 3344 5566 77 (بنك الإسكندرية)',
    commissionOrTerms: 'توريد حصري لرحلات البحر الأحمر بدون تأمين نقدي لعملاء دارو الموثقين',
    channels: {
      bookingContactName: 'ياسمين طارق (الحجوزات الفورية)',
      bookingPhone: '01277889911',
      bookingEmail: 'booking@egycar-rental.com',
      whatsappBusiness: '+201277889911',
      contractsContactName: 'تامر السعيد',
      contractsPhone: '01277889900',
      contractsEmail: 'partners@egycar-rental.com',
      financePhone: '0653442211',
      financeEmail: 'accounts@egycar-rental.com',
      portalUrl: '',
      gdsOrSystemCode: 'EGYCAR-HRG-02',
    },
    createdAt: '2026-03-01',
    updatedAt: '2026-11-29T08:00:00.000Z',
  },
  {
    id: 'tsm-air-205',
    supplierCode: 'TSM-AIR-205',
    supplierType: 'airline',
    relationshipType: 'airline_iata',
    subServices: ['حجز فوري GDS', 'تعديل واسترداد التذاكر', 'طيران داخلي مصر'],
    nameAr: 'مكتب وخطوط السفر المعتمدة (طيران داخلي وإصدار IATA)',
    nameEn: 'Aero Travel & GDS Aviation Desk',
    managerName: 'شريف المنياوي',
    managerTitle: 'مدير مكتب الطيران والـ GDS',
    phone: '0229876543',
    email: 'gds@aerotravel.eg',
    governorate: 'القاهرة',
    address: 'مصر الجديدة، القاهرة',
    licenseNumber: 'ECAA-AIR-5510',
    licenseExpiryDate: '2027-06-30',
    status: 'active',
    bankAccountInfo: 'EG 15 0002 0004 0005 1122 3344 55 (بنك مصر)',
    commissionOrTerms: 'ربط Amadeus طيران داخلي بمصر (القاهرة/شرم/الغردقة/الأقصر/أسوان)',
    channels: {
      bookingContactName: 'سالي نبيل (مكتب الإصدار 24/7)',
      bookingPhone: '01001122334',
      bookingEmail: 'ticketing@aerotravel.eg',
      whatsappBusiness: '+201001122334',
      contractsContactName: 'شريف المنياوي',
      contractsPhone: '0229876543',
      contractsEmail: 'iata-contracts@aerotravel.eg',
      financePhone: '0229876550',
      financeEmail: 'bsp-settlement@aerotravel.eg',
      portalUrl: 'https://portal.aerotravel.eg',
      gdsOrSystemCode: '1A-AMADEUS-CAI90',
    },
    createdAt: '2026-01-20',
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    id: 'tsm-tour-310',
    supplierCode: 'TSM-TOUR-310',
    supplierType: 'tourism_agency',
    relationshipType: 'agency_b2b',
    subServices: ['رحلات نيلية', 'برامج أثرية بمرشد عربي/إنجليزي', 'مزارات اليوم الواحد'],
    nameAr: 'شركة الأقصر وأسوان للرحلات والبرامج السياحية',
    nameEn: 'Luxor & Aswan Excursions Co.',
    managerName: 'مصطفى كمال',
    managerTitle: 'رئيس قطاع البرامج السياحية',
    phone: '0952345678',
    email: 'tours@luxoraswan.com',
    governorate: 'الأقصر',
    address: 'كورنيش النيل، الأقصر',
    licenseNumber: 'TUR-OP-3310',
    licenseExpiryDate: '2027-10-15',
    status: 'active',
    bankAccountInfo: 'EG 88 0003 0005 0006 7788 9900 11 (CIB)',
    commissionOrTerms: 'برامج نيلية وبواخر 5 نجوم بعمولة 14% لتطبيق دارو',
    channels: {
      bookingContactName: 'نادر صبحي (تنسيق البرامج)',
      bookingPhone: '01055443322',
      bookingEmail: 'programs@luxoraswan.com',
      whatsappBusiness: '+201055443322',
      contractsContactName: 'مصطفى كمال',
      contractsPhone: '0952345678',
      contractsEmail: 'relations@luxoraswan.com',
      financePhone: '0952345690',
      financeEmail: 'finance@luxoraswan.com',
      portalUrl: '',
      gdsOrSystemCode: 'LXR-DARO-310',
    },
    createdAt: '2026-02-05',
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
  {
    id: 'tsm-trn-501',
    supplierCode: 'TSM-TRN-501',
    supplierType: 'tourist_transport',
    relationshipType: 'exclusive_allotment',
    subServices: ['ميني باص سياحي', 'انتقالات مؤتمرات وأفواج', 'رحلات بين المحافظات'],
    nameAr: 'رويال لاين للنقل السياحي والأتوبيسات المكيفة',
    nameEn: 'Royal Line Tourist Transport',
    managerName: 'عمرو الشاذلي',
    managerTitle: 'مدير الحركة والتشغيل',
    phone: '01144556677',
    email: 'fleet@royalline-eg.com',
    governorate: 'القاهرة',
    address: 'مدينة نصر — الحي العاشر، القاهرة',
    licenseNumber: 'TUR-TRN-7701',
    licenseExpiryDate: '2028-03-01',
    status: 'active',
    bankAccountInfo: 'EG 55 0005 0001 0002 9988 7766 55 (QNB)',
    commissionOrTerms: 'حافلات هاي إس وكوستر 33 راكب بتصاريح شرطة السياحة',
    channels: {
      bookingContactName: 'أحمد زكي (الحركة والتصاريح)',
      bookingPhone: '01144556688',
      bookingEmail: 'movement@royalline-eg.com',
      whatsappBusiness: '+201144556688',
      contractsContactName: 'عمرو الشاذلي',
      contractsPhone: '01144556677',
      contractsEmail: 'contracts@royalline-eg.com',
      financePhone: '0224710099',
      financeEmail: 'invoices@royalline-eg.com',
      portalUrl: '',
      gdsOrSystemCode: 'ROYAL-TRN-501',
    },
    createdAt: '2026-02-18',
    updatedAt: '2026-11-28T10:00:00.000Z',
  },
];

function mapLegacySector(t?: string): TourismSupplierRecord['supplierType'] {
  if (t === 'tour_operator') return 'tourism_agency';
  if (t === 'transport') return 'tourist_transport';
  if (
    t === 'tourism_agency' ||
    t === 'car_rental' ||
    t === 'airline' ||
    t === 'hotel' ||
    t === 'tourist_transport' ||
    t === 'concierge_other'
  ) {
    return t;
  }
  return 'hotel';
}

function defaultRelationshipForSector(
  sector: TourismSupplierRecord['supplierType']
): TourismSupplierRecord['relationshipType'] {
  switch (sector) {
    case 'hotel':
      return 'hotel_direct';
    case 'car_rental':
      return 'car_rental_fleet';
    case 'airline':
      return 'airline_iata';
    case 'tourism_agency':
      return 'agency_b2b';
    case 'tourist_transport':
      return 'exclusive_allotment';
    default:
      return 'broker_affiliate';
  }
}

function normalizeRelationshipType(
  raw: string | undefined,
  sector: TourismSupplierRecord['supplierType']
): TourismSupplierRecord['relationshipType'] {
  if (
    raw === 'hotel_direct' ||
    raw === 'agency_b2b' ||
    raw === 'airline_iata' ||
    raw === 'car_rental_fleet' ||
    raw === 'broker_affiliate' ||
    raw === 'exclusive_allotment'
  ) {
    return raw;
  }
  return defaultRelationshipForSector(sector);
}

function mapTourismSupplierRow(row: any): TourismSupplierRecord {
  const sector = mapLegacySector(row.supplier_type || row.supplierType);
  const rawChannels = row.channels && typeof row.channels === 'object' ? row.channels : {};
  return {
    id: String(row.id),
    supplierCode: row.supplier_code || row.supplierCode || 'TSM-000',
    supplierType: sector,
    relationshipType: normalizeRelationshipType(
      row.relationship_type || row.relationshipType,
      sector
    ),
    subServices: Array.isArray(row.subServices)
      ? row.subServices
      : Array.isArray(row.service_tags)
        ? row.service_tags
        : Array.isArray(row.serviceTags)
          ? row.serviceTags
          : [],
    nameAr: row.name_ar || row.nameAr || '',
    nameEn: row.name_en || row.nameEn || '',
    managerName: row.manager_name || row.managerName || '',
    managerTitle: row.manager_title || row.managerTitle || undefined,
    phone: row.phone || '',
    email: row.email || '',
    governorate: row.governorate || 'القاهرة',
    address: row.address || '',
    licenseNumber: row.license_number || row.licenseNumber || '',
    licenseExpiryDate: row.license_expiry_date || row.licenseExpiryDate || '',
    status: (row.status || 'active') as TourismSupplierRecord['status'],
    bankAccountInfo: row.bank_account_info || row.bankAccountInfo || '',
    commissionOrTerms:
      row.commissionOrTerms || row.commission_terms || row.commissionTerms || undefined,
    channels: {
      bookingContactName: rawChannels.bookingContactName || row.manager_name || row.managerName || '',
      bookingPhone: rawChannels.bookingPhone || row.phone || '',
      bookingEmail: rawChannels.bookingEmail || row.email || '',
      whatsappBusiness: rawChannels.whatsappBusiness || row.phone || '',
      contractsContactName: rawChannels.contractsContactName || row.manager_name || row.managerName || '',
      contractsPhone: rawChannels.contractsPhone || row.phone || '',
      contractsEmail: rawChannels.contractsEmail || row.email || '',
      financePhone: rawChannels.financePhone || '',
      financeEmail: rawChannels.financeEmail || '',
      portalUrl: rawChannels.portalUrl || '',
      gdsOrSystemCode: rawChannels.gdsOrSystemCode || '',
    },
    notes: row.notes || undefined,
    createdAt: row.created_at || row.createdAt || new Date().toISOString().slice(0, 10),
    updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
  };
}

function mapTourismSupplierToRow(item: TourismSupplierRecord): Record<string, any> {
  return {
    id: item.id,
    supplier_code: item.supplierCode,
    supplier_type: item.supplierType,
    relationship_type: item.relationshipType,
    name_ar: item.nameAr,
    name_en: item.nameEn,
    manager_name: item.managerName,
    phone: item.phone,
    email: item.email,
    governorate: item.governorate,
    address: item.address,
    license_number: item.licenseNumber,
    license_expiry_date: item.licenseExpiryDate,
    status: item.status,
    bank_account_info: item.bankAccountInfo,
    commission_terms: item.commissionOrTerms || '',
    service_tags: item.subServices || [],
    channels: item.channels,
    notes: item.notes || '',
    created_at: item.createdAt,
    updated_at: item.updatedAt || new Date().toISOString(),
  };
}

export function getTourismSuppliersLocal(): TourismSupplierRecord[] {
  if (typeof window === 'undefined') return TOURISM_SUPPLIERS_SEED;
  ensureLatestSeedSync();
  try {
    const raw = window.localStorage.getItem(TOURISM_SUPPLIERS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(mapTourismSupplierRow);
      }
    }
    const legacy = window.localStorage.getItem('daro_tourism_suppliers_v1');
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy);
      if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
        const mappedLegacy = parsedLegacy.map(mapTourismSupplierRow);
        const existingCodes = new Set(mappedLegacy.map((x) => x.supplierCode));
        const merged = [
          ...mappedLegacy,
          ...TOURISM_SUPPLIERS_SEED.filter((s) => !existingCodes.has(s.supplierCode)),
        ];
        window.localStorage.setItem(TOURISM_SUPPLIERS_CACHE_KEY, JSON.stringify(merged));
        return merged;
      }
    }
    window.localStorage.setItem(TOURISM_SUPPLIERS_CACHE_KEY, JSON.stringify(TOURISM_SUPPLIERS_SEED));
    return TOURISM_SUPPLIERS_SEED;
  } catch {
    return TOURISM_SUPPLIERS_SEED;
  }
}

export async function loadTourismSuppliers(): Promise<TourismSupplierRecord[]> {
  const local = getTourismSuppliersLocal();
  try {
    if (!(await isSupabaseTableReady('tourism_suppliers'))) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('tourism_suppliers')
      .select('*')
      .order('updated_at', { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped = data.map(mapTourismSupplierRow);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(TOURISM_SUPPLIERS_CACHE_KEY, JSON.stringify(mapped));
      }
      return mapped;
    }
  } catch {
    // Fallback locally
  }
  return local;
}

export async function saveTourismSupplier(
  supplier: TourismSupplierRecord
): Promise<TourismSupplierRecord[]> {
  const current = getTourismSuppliersLocal();
  const now = new Date().toISOString();
  const item: TourismSupplierRecord = { ...supplier, updatedAt: now };
  const exists = current.some((s) => s.id === item.id);
  const next = exists ? current.map((s) => (s.id === item.id ? item : s)) : [item, ...current];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TOURISM_SUPPLIERS_CACHE_KEY, JSON.stringify(next));
  }
  try {
    if (await isSupabaseTableReady('tourism_suppliers')) {
      const sb = getSupabaseClient();
      await sb.from('tourism_suppliers').upsert(mapTourismSupplierToRow(item), { onConflict: 'id' });
    }
  } catch {
    // Saved locally
  }
  notifyLocalDataChanged('tourism_suppliers');
  await recordAuditLog({
    tableName: 'tourism_suppliers',
    recordId: item.id,
    action: exists ? 'UPDATE' : 'INSERT',
    newValues: {
      supplierCode: item.supplierCode,
      supplierType: item.supplierType,
      nameAr: item.nameAr,
    },
  });
  return next;
}









