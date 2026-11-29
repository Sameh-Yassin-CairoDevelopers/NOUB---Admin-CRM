import { DEFAULT_APP_USERS } from '../lib/authPermissions';
import { ZOHO_EMAILS } from './handoverData';
import { JOINT_TASKS_DATA } from './jointTasks';
import {
  MARKETING_PENDING_TOPICS_SEED,
  MESHAWIR_CCTV_CAMERAS,
  MESHAWIR_ENTERPRISE,
  MESHAWIR_FACILITY_ZONES,
  MESHAWIR_HARDWARE,
  MESHAWIR_INQUIRIES,
  MESHAWIR_KAGGLE,
  MESHAWIR_LEASED_LINES,
  MESHAWIR_LEGAL_DOSSIERS,
  MESHAWIR_MILESTONES,
  MESHAWIR_PROJECTS,
  MESHAWIR_PROVIDERS,
  MESHAWIR_QUOTATIONS,
  MESHAWIR_RACK_DEVICES,
  MESHAWIR_RACK_META,
  MESHAWIR_RACK_PORTS,
  MESHAWIR_SUBSIDIARY,
  MESHAWIR_TASKS,
  MESHAWIR_TEAM_PROFILES,
  MESHAWIR_VOIP_EXTENSIONS,
  VERIFICATION_MATRIX_30,
} from './meshawirMasterData';

const sqlStr = (val: string | null | undefined): string => {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
};

const sqlJson = (val: unknown): string => `${sqlStr(JSON.stringify(val))}::jsonb`;

const sqlNum = (val: number | null | undefined): string =>
  val === null || val === undefined || Number.isNaN(Number(val)) ? 'NULL' : String(Number(val));

const sqlBool = (val: boolean | undefined): string => (val ? 'TRUE' : 'FALSE');

export function buildLatestUnifiedSupabaseSql(): string {
  const projectRows = MESHAWIR_PROJECTS.map(
    (p) =>
      `(${sqlStr(p.id)}, ${sqlStr(p.enterprise_id)}, ${sqlStr(p.name)}, ${sqlStr(p.code)}, ${sqlStr(p.category)}, ${sqlStr(p.status)}, ${sqlStr(p.knowledge_status)}, ${sqlStr(p.priority_tier)}, ${sqlNum(p.figma_completion_pct)}, ${sqlStr(p.description)}, ${sqlStr(p.repo_url)}, ${sqlStr(p.figma_url)}, ${sqlStr(p.live_url)}, ${sqlJson(p.apk_files)}, ${sqlJson(p.context_hints)}, ${sqlJson(p.db_info)})`
  ).join(',\n');

  const milestoneRows = MESHAWIR_MILESTONES.map(
    (m) =>
      `(${sqlStr(m.id)}, ${sqlStr(m.project_id)}, ${sqlStr(m.phase_code)}, ${sqlStr(m.title)}, ${sqlStr(m.target_date)}, ${sqlNum(m.completion_percentage)}, ${sqlStr(m.status)}, ${sqlStr(m.deliverables_summary)}, ${sqlStr(m.sign_off_by)})`
  ).join(',\n');

  const teamProfileRows = MESHAWIR_TEAM_PROFILES.map(
    (t) =>
      `(${sqlStr(t.id)}, ${sqlStr(t.full_name)}, ${sqlStr(t.short_name)}, ${sqlStr(t.title)}, ${sqlStr(t.category)}, ${sqlNum(t.efficiency_rate)}, ${sqlStr(t.email)}, ${sqlStr(t.phone)}, ${sqlStr(t.role_description)}, ${sqlStr(t.readiness_status)}, ${sqlNum(t.priority_order)})`
  ).join(',\n');

  const providerRows = MESHAWIR_PROVIDERS.map(
    (p) =>
      `(${sqlStr(p.id)}, ${sqlStr(p.name)}, ${sqlStr(p.category)}, ${sqlStr(p.portal_url)}, ${sqlStr(p.username)}, ${sqlStr(p.account_manager)}, ${sqlStr(p.contact_phone)}, ${sqlStr(p.contact_email)}, ${sqlStr(p.status)}, ${sqlStr(p.cost_or_plan)}, ${sqlStr(p.official_badge)}, ${sqlJson(p.active_services)})`
  ).join(',\n');

  const rackDeviceRows = MESHAWIR_RACK_DEVICES.map(
    (d) =>
      `(${sqlStr(d.id)}, ${sqlStr(d.rack_id)}, ${sqlStr(d.name)}, ${sqlStr(d.arabic_name)}, ${sqlStr(d.model)}, ${sqlStr(d.manufacturer)}, ${sqlNum(d.u_position_start)}, ${sqlNum(d.u_height)}, ${sqlStr(d.device_category)}, ${sqlStr(d.serial_number)}, ${sqlStr(d.ip_management)}, ${sqlStr(d.mac_address)}, ${sqlNum(d.power_watts)}, ${sqlNum(d.operating_temp_c)}, ${sqlStr(d.status)}, ${sqlStr(d.notes)})`
  ).join(',\n');

  const rackPortRows = MESHAWIR_RACK_PORTS.map(
    (p) =>
      `(${sqlStr(p.id)}, ${sqlStr(p.device_id)}, ${sqlNum(p.port_number)}, ${sqlStr(p.label)}, ${sqlStr(p.status)}, ${sqlStr(p.connected_device)}, ${sqlStr(p.device_type)}, ${sqlStr(p.user_endpoint)}, ${sqlStr(p.ip_address)}, ${sqlStr(p.mac_address)}, ${sqlStr(p.vlan_name)}, ${sqlNum(p.vlan_id)}, ${sqlStr(p.speed_duplex)}, ${sqlNum(p.poe_watts)}, ${sqlStr(p.cable_color)}, ${sqlNum(p.patch_panel_cross_port)}, ${sqlStr(p.notes)})`
  ).join(',\n');

  const leasedLineRows = MESHAWIR_LEASED_LINES.map(
    (l) =>
      `(${sqlStr(l.id)}, ${sqlStr(l.circuit_reference)}, ${sqlStr(l.provider_name)}, ${sqlStr(l.service_type)}, ${sqlNum(l.bandwidth_mbps)}, ${sqlStr(l.source_endpoint)}, ${sqlStr(l.destination_endpoint)}, ${sqlStr(l.primary_gateway_ip)}, ${sqlStr(l.backup_gateway_ip)}, ${sqlNum(l.monthly_cost_egp)}, ${sqlStr(l.contract_ref)}, ${sqlStr(l.status)}, ${sqlStr(l.notes)})`
  ).join(',\n');

  const cctvRows = MESHAWIR_CCTV_CAMERAS.map(
    (c) =>
      `(${sqlStr(c.id)}, ${sqlNum(c.camera_number)}, ${sqlStr(c.model)}, ${sqlStr(c.location_in_office)}, ${sqlNum(c.nvr_channel)}, ${sqlStr(c.ip_address)}, ${sqlNum(c.switch_port)}, ${sqlBool(c.has_audio_mic)}, ${sqlStr(c.status)})`
  ).join(',\n');

  const voipRows = MESHAWIR_VOIP_EXTENSIONS.map(
    (v) =>
      `(${sqlStr(v.id)}, ${sqlStr(v.extension_number)}, ${sqlStr(v.user_name)}, ${sqlStr(v.department)}, ${sqlStr(v.device_model)}, ${sqlStr(v.ip_address)}, ${sqlNum(v.switch_port)}, ${sqlNum(v.vlan_id)}, ${sqlStr(v.status)})`
  ).join(',\n');

  const emailRows = ZOHO_EMAILS.map(
    (e) =>
      `(${sqlStr(`email-${e.email.split('@')[0]}`)}, ${sqlStr(e.email)}, ${sqlStr(e.role)}, ${sqlStr(e.status.includes('ملغي') ? 'HR' : 'العمليات والإدارة')}, ${sqlStr(e.status)}, ${sqlStr(e.quota)}, ${sqlStr('فريق مشاوير المعادي')}, 'https://mail.zoho.com', ${sqlStr(e.status)})`
  ).join(',\n');

  const quotationRows = MESHAWIR_QUOTATIONS.map(
    (q) =>
      `(${sqlStr(q.id)}, ${sqlStr(q.provider_id)}, ${sqlStr(q.quote_number)}, ${sqlStr(q.title)}, ${sqlStr(q.submission_date)}, ${sqlNum(q.subtotal_egp)}, ${sqlNum(q.vat_egp)}, ${sqlNum(q.total_egp)}, ${sqlBool(q.is_tax_invoice)}, ${sqlStr(q.eta_uuid)}, ${sqlStr(q.status)})`
  ).join(',\n');

  const zoneRows = MESHAWIR_FACILITY_ZONES.map(
    (z) =>
      `(${sqlStr(z.id)}, ${sqlStr(z.zone_name)}, ${sqlStr(z.allocated_purpose)}, ${sqlStr(z.dimensions_text)}, ${sqlNum(z.capacity_people)}, ${sqlNum(z.workstation_ports_count)}, ${sqlNum(z.cctv_cameras_count)}, ${sqlStr(z.assigned_staff)}, ${sqlStr(z.notes)})`
  ).join(',\n');

  const hardwareRows = MESHAWIR_HARDWARE.map(
    (h) =>
      `(${sqlStr(h.id)}, ${sqlStr(h.name)}, ${sqlStr(h.role)}, ${sqlStr(h.specs)}, ${sqlStr(h.location)}, ${sqlStr(h.invoice_ref)}, ${sqlStr(h.vendor)}, ${sqlStr(h.status)})`
  ).join(',\n');

  const legalRows = MESHAWIR_LEGAL_DOSSIERS.map(
    (l) =>
      `(${sqlStr(l.id)}, ${sqlStr(l.dossier_title)}, ${sqlStr(l.authority_name)}, ${sqlStr(l.case_reference)}, ${sqlStr(l.lead_counsel)}, ${sqlStr(l.status)}, ${sqlStr(l.action_required)})`
  ).join(',\n');

  const taskRows = MESHAWIR_TASKS.map(
    (t) =>
      `(${sqlStr(t.id)}, ${sqlNum(t.task_number)}, ${sqlStr(t.project_id)}, ${sqlStr(t.category)}, ${sqlStr(t.title)}, ${sqlStr(t.description)}, ${sqlStr(t.priority)}, ${sqlStr(t.status)}, ${sqlStr(t.due_date || null)}, ${sqlStr(t.assigned_to)})`
  ).join(',\n');

  const inquiryRows = MESHAWIR_INQUIRIES.map(
    (q) =>
      `(${sqlStr(q.id)}, ${sqlStr(q.question)}, ${sqlStr(q.context)}, ${sqlStr(q.category)}, ${sqlStr(q.urgency)}, ${sqlJson(q.options)}, ${sqlBool(q.answered)}, ${sqlStr(q.answer)})`
  ).join(',\n');

  const verificationRows = VERIFICATION_MATRIX_30.map(
    (v) =>
      `(${sqlStr(v.id)}, ${sqlNum(v.num)}, ${sqlStr(v.category)}, ${sqlStr(v.title)}, ${sqlStr(v.status)}, ${sqlStr(v.contextNote)}, ${sqlStr(v.verificationNote)})`
  ).join(',\n');

  const jointTaskRows = JOINT_TASKS_DATA.map(
    (jt) =>
      `(${sqlNum(jt.id)}, ${sqlStr(jt.section)}, ${sqlStr(jt.title)}, ${sqlStr(jt.status)}, ${sqlStr(jt.owner)})`
  ).join(',\n');

  const resolveSqlJointCollaborator = (id: number, owner: string): [string, string] => {
    if (owner.includes('أبو خالد')) return ['acc-user10', 'أ/ فهد (أبو خالد) — المالك والمستثمر'];
    if (owner.includes('هاني')) return ['acc-user9', 'أ/ هاني — المدير المالي (CFO)'];
    if (owner.includes('عماد')) return ['acc-user6', 'م/ عماد — البنية التحتية والـ IT'];
    if (owner.includes('عبيد')) return ['acc-user7', 'م/ أحمد عبيد — الدعم الفني والـ IT'];
    if (owner.includes('موفق')) return ['acc-user13', 'أ/ موفق — قيادة التشغيل والكول سنتر (4B)'];
    if (owner.includes('عمرو')) return ['acc-user8', 'أ/ عمرو — التشغيل والأسطول (4B)'];
    if (owner.includes('محمد مصطفى') || owner.includes('المحامي')) {
      return ['acc-user18', 'أ/ محمد مصطفى — المستشار القانوني والتراخيص'];
    }
    if (owner.includes('علي QA')) return ['acc-user5', 'م/ علي QA — الجودة والاختبارات (مكتب 7)'];
    if (owner.includes('أشرف')) return ['acc-user17', 'أ/ أشرف — المتابعة التنفيذية والعمليات'];
    if (id <= 46 || id >= 104) return ['acc-user6', 'م/ عماد — البنية التحتية والـ IT'];
    return ['acc-admin', 'م/ سامح — مدير فرع المعادي وCTO'];
  };

  const taskAssignmentRows = JOINT_TASKS_DATA.map((jt) => {
    const [assigneeId, assigneeName] = resolveSqlJointCollaborator(jt.id, jt.owner || '');
    const mappedStatus =
      jt.status === 'تم' ? 'مكتمل' : jt.status === 'جاري التنفيذ' ? 'قيد التنفيذ' : 'مُرسل';
    const priority = jt.status === 'لم يتم' ? 'عالية' : 'متوسطة';
    const note = `مهمة مشتركة (${jt.section}) — المسؤول: ${jt.owner}`;
    return `(${sqlStr(`joint-${jt.id}`)}, ${sqlNum(jt.id)}, ${sqlStr(jt.title)}, ${sqlStr(jt.section)}, ${sqlStr(assigneeId)}, ${sqlStr(assigneeName)}, ${sqlStr('م/ سامح — مدير فرع المعادي وCTO')}, ${sqlStr(priority)}, ${sqlStr(mappedStatus)}, ${sqlStr(note)})`;
  }).join(',\n');

  const appUserRows = DEFAULT_APP_USERS.map((u) => {
    const encodedVp = {
      ...(u.viewPermissions || {}),
      __mustChangePassword: Boolean(u.mustChangePassword),
    };
    return `(${sqlStr(u.id)}, ${sqlStr(u.username)}, ${sqlStr(u.password)}, ${sqlStr(u.displayLabel)}, ${sqlStr(u.adminNote)}, ${sqlStr(u.jobTitle || '')}, ${sqlStr(u.department || '')}, ${sqlStr(u.zohoEmail || '')}, ${sqlStr(u.phone || '')}, ${sqlStr(u.voipExt || '')}, ${sqlStr(u.assignedDevice || '')}, ${sqlStr(u.rolePreset)}, ${sqlBool(u.active)}, ${sqlJson(u.allowedViews)}, ${sqlJson(u.exportableViews || [])}, ${sqlBool(u.canAdd)}, ${sqlBool(u.canEdit)}, ${sqlBool(u.canExport)}, ${sqlBool(u.canViewCosts)}, ${sqlBool(u.canViewAdminDetails)}, ${sqlJson(encodedVp)})`;
  }).join(',\n');

  const marketingTopicRows = MARKETING_PENDING_TOPICS_SEED.map(
    (t) =>
      `(${sqlStr(t.id)}, ${sqlNum(t.topicNumber)}, ${sqlStr(t.title)}, ${sqlStr(t.targetApp)}, ${sqlStr(t.rolloutMonth)}, ${sqlStr(t.owner)}, ${sqlStr(t.status)}, ${sqlStr(t.notes)})`
  ).join(',\n');

  return `-- ==============================================================================
-- NOUB CRM + MESHAWIR DIGITAL PLATFORMS — LATEST UNIFIED IDEMPOTENT SUPABASE SQL
-- Version: 2026-11-29 (Zero-Conflict Upsert for Existing & Fresh Databases)
-- Includes:
--   1. All 10 NOUB CRM tables (UUID safe upsert + Marketing 45,000 EGP Contract)
--   2. View public.v_due (upcoming/overdue financial & domain obligations)
--   3. RBAC Permissions table (public.app_users: 19 named accounts + mandatory password change)
--   4. task_assignments (105 Joint Tasks Notifications), approval_requests & Marketing Topics
--   5. All Meshawir tables (Projects, 4B/WIKALA/DARO, Rack 27U + 58 Ports,
--      Leased Lines, 16 CCTV, 6 Active Sector VoIP Contacts, Zoho Emails, 14 ETA Invoices/POs,
--      10 Facility Zones, Hardware, 4 Legal Dossiers, 15 Tasks + due_date, Verification 30, Joint Tasks 105)
-- Run directly in Supabase > SQL Editor > Run
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- PART 1: ORIGINAL 10 NOUB CRM TABLES (IDEMPOTENT + ZERO-CONFLICT)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.telecom_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  name text NOT NULL,
  kind text,
  number text,
  service text,
  provider text,
  plan text,
  cycle text,
  amount numeric CHECK (amount >= 0),
  due_date date,
  notes text
);

CREATE TABLE IF NOT EXISTS public.domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  name text NOT NULL,
  kind text,
  provider text,
  start_date date,
  cycle text,
  amount numeric CHECK (amount >= 0),
  due_date date,
  auto_renew boolean DEFAULT false,
  notes text
);

CREATE TABLE IF NOT EXISTS public.wanted_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  name text NOT NULL,
  ext text,
  provider text,
  price numeric CHECK (price >= 0),
  priority text,
  status text DEFAULT 'فكرة',
  project text,
  notes text
);

CREATE TABLE IF NOT EXISTS public.providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  name text NOT NULL,
  category text,
  site text,
  login_url text,
  username text,
  pwd_type text CHECK (pwd_type IN ('برايفت (الماستر)', 'بابليك', 'جوجل لوجن')),
  start_date date,
  funding text,
  amount numeric CHECK (amount >= 0),
  cycle text,
  due_date date,
  owner text,
  notes text
);

CREATE TABLE IF NOT EXISTS public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  provider text NOT NULL,
  service text,
  site text,
  env text,
  key_label text,
  secret_location text,
  created_on date,
  expires_on date,
  billing text,
  alert_limit numeric,
  notes text
);

CREATE TABLE IF NOT EXISTS public.sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  name text NOT NULL,
  url text,
  purpose text,
  providers text,
  pwd_type text CHECK (pwd_type IN ('برايفت (الماستر)', 'بابليك', 'جوجل لوجن')),
  it_owner text,
  handover_date date,
  notes text
);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  paid_on date NOT NULL,
  item text NOT NULL,
  amount numeric NOT NULL CHECK (amount >= 0),
  method text,
  ref text,
  notes text
);

CREATE TABLE IF NOT EXISTS public.apps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  name text NOT NULL,
  description text,
  platforms text,
  start_date date,
  launch_date date,
  status text DEFAULT 'لم يبدأ'
);

CREATE TABLE IF NOT EXISTS public.deliverables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  app_id uuid NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  stage text,
  item text NOT NULL,
  owner text,
  start_date date,
  end_date date,
  received_on date,
  status text DEFAULT 'لم يبدأ',
  acceptance text DEFAULT 'لم يُختبر',
  notes text
);

CREATE TABLE IF NOT EXISTS public.team (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  app_id uuid NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  level text,
  title text NOT NULL,
  person text,
  party text,
  job_status text DEFAULT 'شاغر',
  reports_to text,
  contact text,
  zoho_email text,
  assigned_device text,
  duties text
);
ALTER TABLE public.team ADD COLUMN IF NOT EXISTS zoho_email text;
ALTER TABLE public.team ADD COLUMN IF NOT EXISTS assigned_device text;

CREATE TABLE IF NOT EXISTS public.hardware_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  asset_code text NOT NULL,
  name text NOT NULL,
  category text,
  serial_number text,
  specs text,
  ip_address text,
  mac_address text,
  location_room text,
  assigned_to text,
  assigned_email text,
  custody_date date,
  warranty_until date,
  purchase_cost numeric CHECK (purchase_cost >= 0),
  invoice_ref text,
  status text DEFAULT 'يعمل بالموقع',
  notes text
);

-- Disable RLS & remove old restrictive policy on CRM tables (Passcode gated in app)
DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['hardware_assets','telecom_lines','domains','wanted_domains','providers','api_keys','sites','payments','apps','deliverables','team'] LOOP
    EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "auth_all" ON public.%I', t);
  END LOOP;
END $$;

CREATE OR REPLACE VIEW public.v_due WITH (security_invoker = true) AS
  SELECT 'الاتصالات' AS cat, name AS item, amount, due_date, (due_date - CURRENT_DATE) AS days_left
  FROM public.telecom_lines WHERE due_date IS NOT NULL
  UNION ALL
  SELECT 'الدومينات والاستضافة', name, amount, due_date, (due_date - CURRENT_DATE)
  FROM public.domains WHERE due_date IS NOT NULL
  UNION ALL
  SELECT 'مزودو الخدمات', name, amount, due_date, (due_date - CURRENT_DATE)
  FROM public.providers WHERE due_date IS NOT NULL;

-- Safe UUID-preserving Sync for the 10 NOUB CRM tables (Zero conflicts & zero duplicates)
DO $$
DECLARE
  v_app_4b uuid;
  v_app_cap uuid;
  v_app_daro uuid;
  v_app_wikala uuid;
  r_prv record;
  r_key record;
  r_site record;
BEGIN
  -- 1) Strictly 3 Unified Apps Only (4B unified [Passenger + Captain], WIKALA, DARO)
  UPDATE public.apps
  SET name = '4B — برنامج النقل الذكي الموحد (العملاء + الكابتن)',
      description = 'البرنامج الرئيسي الموحد (4B / Four Brothers) بشقيه تطبيق العملاء وتطبيق الكابتن + لوحة الإدارة: طلب فوري ومجدول، مزايدة حية، Add Stop متعدد المحطات، 4 فئات مركبات، التحقق الحيوي CompreFace، فحص GPS Integrity، محفظة فوري، وبوابة LTRA',
      platforms = 'أندرويد · iOS (العملاء + الكابتن) · لوحة إدارة · بوابة LTRA',
      start_date = COALESCE(start_date, '2026-06-01'),
      launch_date = COALESCE(launch_date, '2026-11-30'),
      status = 'في الفترة التجريبية'
  WHERE name IN ('4B (فوربي)', '4B — تطبيق العملاء (النقل الذكي)', '4B — برنامج النقل الذكي الموحد (العملاء + الكابتن)');
  IF NOT FOUND THEN
    INSERT INTO public.apps (name, description, platforms, start_date, launch_date, status)
    VALUES ('4B — برنامج النقل الذكي الموحد (العملاء + الكابتن)', 'البرنامج الرئيسي الموحد (4B / Four Brothers) بشقيه تطبيق العملاء وتطبيق الكابتن + لوحة الإدارة: طلب فوري ومجدول، مزايدة حية، Add Stop متعدد المحطات، 4 فئات مركبات، التحقق الحيوي CompreFace، فحص GPS Integrity، محفظة فوري، وبوابة LTRA', 'أندرويد · iOS (العملاء + الكابتن) · لوحة إدارة · بوابة LTRA', '2026-06-01', '2026-11-30', 'في الفترة التجريبية');
  END IF;
  SELECT id INTO v_app_4b FROM public.apps WHERE name = '4B — برنامج النقل الذكي الموحد (العملاء + الكابتن)' LIMIT 1;

  -- Merge any legacy separate Captain Mashawir row into unified v_app_4b without losing records
  SELECT id INTO v_app_cap FROM public.apps WHERE name = 'كابتن مشاوير (تطبيق السائقين المستقل)' LIMIT 1;
  IF v_app_cap IS NOT NULL AND v_app_4b IS NOT NULL AND v_app_cap <> v_app_4b THEN
    UPDATE public.team SET app_id = v_app_4b WHERE app_id = v_app_cap;
    DELETE FROM public.deliverables d
    WHERE d.app_id = v_app_cap
      AND EXISTS (SELECT 1 FROM public.deliverables d2 WHERE d2.app_id = v_app_4b AND d2.item = d.item);
    UPDATE public.deliverables SET app_id = v_app_4b WHERE app_id = v_app_cap;
    DELETE FROM public.apps WHERE id = v_app_cap;
  END IF;
  v_app_cap := v_app_4b;

  UPDATE public.apps
  SET name = 'DARO (دارو سوبر آب للزوار والسياح — مؤجل)',
      description = 'تطبيق شامل للزوار العرب والسياح بمصر (إقامة، سيارات، طيران داخلي بمصر فقط عبر Amadeus/EgyptAir، مطاعم، طب) — مؤجل لحين تشغيل 4B وحل عيوب Figma الـ 8',
      platforms = 'أندرويد · iOS · 6 قطاعات و5 أدوار',
      start_date = COALESCE(start_date, '2026-07-01'),
      launch_date = COALESCE(launch_date, '2027-02-01'),
      status = 'متوقف'
  WHERE name IN ('DARO (دارو)', 'DARO (دارو سوبر آب للزوار والسياح — مؤجل)');
  IF NOT FOUND THEN
    INSERT INTO public.apps (name, description, platforms, start_date, launch_date, status)
    VALUES ('DARO (دارو سوبر آب للزوار والسياح — مؤجل)', 'تطبيق شامل للزوار العرب والسياح بمصر (إقامة، سيارات، طيران داخلي بمصر فقط عبر Amadeus/EgyptAir، مطاعم، طب) — مؤجل لحين تشغيل 4B وحل عيوب Figma الـ 8', 'أندرويد · iOS · 6 قطاعات و5 أدوار', '2026-07-01', '2027-02-01', 'متوقف');
  END IF;
  SELECT id INTO v_app_daro FROM public.apps WHERE name = 'DARO (دارو سوبر آب للزوار والسياح — مؤجل)' LIMIT 1;

  UPDATE public.apps
  SET name = 'WIKALA (سوق وكالة Marketplace — مؤجل)',
      description = 'سوق إلكتروني شامل (إعلانات مبوبة، بيع مباشر، مزادات، مقايضة، صفحات تجار موثقين) — مؤجل لحين تشغيل 4B وتحديد العمولات والضمان',
      platforms = 'أندرويد · iOS · صفحات تجار',
      start_date = COALESCE(start_date, '2026-06-15'),
      launch_date = COALESCE(launch_date, '2027-01-15'),
      status = 'متوقف'
  WHERE name IN ('WIKALA (وكالة)', 'WIKALA (سوق وكالة Marketplace — مؤجل)');
  IF NOT FOUND THEN
    INSERT INTO public.apps (name, description, platforms, start_date, launch_date, status)
    VALUES ('WIKALA (سوق وكالة Marketplace — مؤجل)', 'سوق إلكتروني شامل (إعلانات مبوبة، بيع مباشر، مزادات، مقايضة، صفحات تجار موثقين) — مؤجل لحين تشغيل 4B وتحديد العمولات والضمان', 'أندرويد · iOS · صفحات تجار', '2026-06-15', '2027-01-15', 'متوقف');
  END IF;
  SELECT id INTO v_app_wikala FROM public.apps WHERE name = 'WIKALA (سوق وكالة Marketplace — مؤجل)' LIMIT 1;

  -- 2) Telecom Lines (update legacy names or insert missing)
  UPDATE public.telecom_lines
  SET name = 'خط أرضي 1 (إنترنت WE ADSL على TP-Link ER8411 WAN1)',
      number = '0227549801 · 162911334@tedata.net.eg',
      service = 'مربوط فعلياً بـ TP-Link ER8411 WAN1 + Static Public IP معتمد (حساب WE E6248558)',
      provider = 'المصرية للاتصالات WE',
      amount = 500
  WHERE name IN ('خط أرضي 1', 'خط أرضي 1 (إنترنت WE ADSL على TP-Link ER8411 WAN1)');
  IF NOT FOUND THEN
    INSERT INTO public.telecom_lines (name, kind, number, service, provider, cycle, amount)
    VALUES ('خط أرضي 1 (إنترنت WE ADSL على TP-Link ER8411 WAN1)', 'أرضي', '0227549801 · 162911334@tedata.net.eg', 'مربوط فعلياً بـ TP-Link ER8411 WAN1 + Static Public IP معتمد (حساب WE E6248558)', 'المصرية للاتصالات WE', 'شهري', 500);
  END IF;

  UPDATE public.telecom_lines
  SET name = 'خط أرضي 2 (راكب على سنترال Grandstream 604A FXO-1)',
      number = '0225177224 · 162892788@tedata.net.eg',
      service = 'مربوط فعلياً بـ Grandstream 604A FXO-1 للعملاء والكباتن',
      provider = 'المصرية للاتصالات WE',
      amount = 250
  WHERE name IN ('خط أرضي 2', 'خط أرضي 2 (راكب على سنترال Grandstream 604A FXO-1)');
  IF NOT FOUND THEN
    INSERT INTO public.telecom_lines (name, kind, number, service, provider, cycle, amount)
    VALUES ('خط أرضي 2 (راكب على سنترال Grandstream 604A FXO-1)', 'أرضي', '0225177224 · 162892788@tedata.net.eg', 'مربوط فعلياً بـ Grandstream 604A FXO-1 للعملاء والكباتن', 'المصرية للاتصالات WE', 'شهري', 250);
  END IF;

  INSERT INTO public.telecom_lines (name, kind, number, service, provider, plan, cycle, amount)
  SELECT v.name, v.kind, v.number, v.service, v.provider, v.plan, v.cycle, v.amount
  FROM (VALUES
    ('راوتر Vodafone 5G + H153-381 (WAN2 على TP-Link ER8411)', 'محمول', 'فاتورة 748994 + باقة 5G', 'إنترنت عالي السرعة مدمج مع ER8411 فعلياً', 'فودافون مصر', 'Vodafone 5G + باقة 520', 'شهري', 750::numeric),
    ('خط تجميع فايبر WE L3VPN (24Mbps + 6 فروع 4Mbps)', 'أرضي', 'TE-CAI-4B-PRI-4821', 'ربط مباشر مع القرية الذكية < 5ms (PO #6078927 · حساب E6248558)', 'المصرية للاتصالات WE', 'WE L3VPN 24Mbps', 'ربع سنوي', 90000::numeric),
    ('شريحة أورنج 4G + شرائح OTP (BroadNet & Twilio)', 'محمول', NULL, 'طوارئ الشبكة ورسائل التحقق OTP', 'أورنج بيزنس / فودافون', NULL, 'شهري', NULL::numeric)
  ) AS v(name, kind, number, service, provider, plan, cycle, amount)
  WHERE NOT EXISTS (SELECT 1 FROM public.telecom_lines t WHERE t.name = v.name);

  -- 3) Domains
  UPDATE public.domains
  SET provider = 'المصرية EC (م/ محمد الحلو)', start_date = '2026-08-09', cycle = 'سنوي', amount = 1254, due_date = '2027-08-09',
      notes = 'مطلوب التجديد لسنتين قادمتين'
  WHERE name = 'mashawer.com.eg';
  IF NOT FOUND THEN
    INSERT INTO public.domains (name, kind, provider, start_date, cycle, amount, due_date, auto_renew, notes)
    VALUES ('mashawer.com.eg', 'دومين', 'المصرية EC (م/ محمد الحلو)', '2026-08-09', 'سنوي', 1254, '2027-08-09', false, 'مطلوب التجديد لسنتين قادمتين');
  END IF;

  INSERT INTO public.domains (name, kind, provider, start_date, cycle, amount, due_date, auto_renew)
  SELECT 'استضافة الموقع الرئيسي Host1', 'استضافة', 'المصرية EC (م/ محمد الحلو)', '2026-08-11'::date, 'سنوي', 2508, '2027-08-11'::date, false
  WHERE NOT EXISTS (SELECT 1 FROM public.domains WHERE name = 'استضافة الموقع الرئيسي Host1');

  -- 4) Wanted Domains
  INSERT INTO public.wanted_domains (name, ext, provider, priority, status, project, notes)
  SELECT v.name, v.ext, v.provider, v.priority, v.status, v.project, v.notes
  FROM (VALUES
    ('mashweer.net', '.net', 'EC / مسجل خارجي', 'عالية', 'محجوز', 'عدة تطبيقات', 'مقترح تجديده مع mashawer.com.eg'),
    ('wikala.com.eg', '.com.eg', 'المصرية EC', 'عالية', 'متاح', 'WIKALA', 'بانتظار السجل التجاري وشهادة المنشأ (مؤجل)'),
    ('daro.eg', '.eg', 'المصرية EC', 'عالية', 'متاح', 'DARO', 'النطاق الرسمي لسوبر آب الزوار العرب والسياح (مؤجل)')
  ) AS v(name, ext, provider, priority, status, project, notes)
  WHERE NOT EXISTS (SELECT 1 FROM public.wanted_domains w WHERE w.name = v.name);

  -- 5) Providers (update legacy or matching rows, insert if missing)
  FOR r_prv IN
    SELECT * FROM (VALUES
      ('المصرية للاتصالات (WE Cloud & WAF)', ARRAY['المصرية للاتصالات (WE)','WE Cloud','WE Cloud & WAF'], 'سحابة / متاجر', '4B', 'https://cloud.te.eg/portal', 'mashweer_telecom_admin · #E6248558', 'برايفت (الماستر)', 'اشتراك ثابت', 201874::numeric, 'ربع سنوي', 'م/ عماد + م/ سامح', 'PO #6078933 بإجمالي 807,496 ج.م/سنة + PO 1 SSL VPN (8,958 ج.م ex-VAT) + Ubuntu 19.37 Mbps (8/11)'),
      ('المصرية للاتصالات (WE Fiber 24Mbps + 6x4Mbps)', ARRAY['WE Fiber','WE L3VPN'], 'أخرى', 'عدة تطبيقات', 'https://cloud.te.eg/portal', NULL, 'برايفت (الماستر)', 'اشتراك ثابت', 90000::numeric, 'ربع سنوي', 'م/ عماد + م/ أحمد محرم', 'PO #6078927 بإجمالي 360,000 ج.م/سنة · حساب E6248558'),
      ('Google Cloud & Maps', ARRAY['Google','Google Cloud','Google Maps'], 'خرائط', 'عدة تطبيقات', 'https://console.cloud.google.com', 'admin@mashweer.com.eg', 'جوجل لوجن', 'حسب الاستخدام', NULL::numeric, 'حسب الاستخدام', 'م/ سامح + أ/ هاني', NULL),
      ('Cloudinary', ARRAY['Cloudinary'], 'وسائط', '4B', 'https://cloudinary.com', 'mashweer-cloud', 'برايفت (الماستر)', 'رصيد مسبق', NULL::numeric, NULL, 'م/ سامح', NULL),
      ('BroadNet SMS', ARRAY['BroadNet','Broadnet'], 'رسائل / إشعارات', '4B', 'https://gwe2s.broadnet.me:8443/websmpp/', 'mashawer (Client #219197 · SMPP 196.204.229.70:8899)', 'برايفت (الماستر)', 'رصيد مسبق', 5399.04::numeric, 'حسب الباقة', 'م/ عماد + م/ سامح', '20,000 SMS (10k OTP + 10k Bulk) · ETA SA/2026/668 · InstaPay #901178292895 · Senders: 4B / Daro / Wikala / EPL / BROADNET'),
      ('Twilio', ARRAY['Twilio'], 'رسائل / إشعارات', 'WIKALA', 'https://console.twilio.com', NULL, 'برايفت (الماستر)', 'رصيد مسبق', NULL::numeric, NULL, 'م/ عماد + م/ سامح', NULL),
      ('Fawry Enterprise', ARRAY['Fawry','فوري'], 'دفع', '4B', 'https://fawry.com', 'FAWRY_MERCHANT_CODE_MASHWEER', 'برايفت (الماستر)', 'حسب الاستخدام', NULL::numeric, NULL, 'أ/ هاني', NULL),
      ('Supabase Cloud', ARRAY['Supabase'], 'قواعد بيانات', 'عدة تطبيقات', 'https://supabase.com/dashboard', 'salkyuytjvjxspxbawzg', 'برايفت (الماستر)', 'اشتراك ثابت', NULL::numeric, NULL, 'م/ سامح', NULL),
      ('Zoho Mail Lite (5 حسابات)', ARRAY['Zoho Mail','Zoho'], 'أخرى', 'عدة تطبيقات', 'https://mail.zoho.com', 'admin@mashweer.com.eg', 'برايفت (الماستر)', 'مجاني', NULL::numeric, NULL, 'م/ عماد', NULL)
    ) AS v(name, aliases, category, site, login_url, username, pwd_type, funding, amount, cycle, owner, notes)
  LOOP
    UPDATE public.providers
    SET name = r_prv.name,
        category = r_prv.category,
        site = r_prv.site,
        login_url = r_prv.login_url,
        username = COALESCE(r_prv.username, username),
        pwd_type = r_prv.pwd_type,
        funding = r_prv.funding,
        amount = COALESCE(r_prv.amount, amount),
        cycle = COALESCE(r_prv.cycle, cycle),
        owner = r_prv.owner,
        notes = COALESCE(r_prv.notes, notes)
    WHERE name = r_prv.name OR name = ANY(r_prv.aliases);
    IF NOT FOUND THEN
      INSERT INTO public.providers (name, category, site, login_url, username, pwd_type, funding, amount, cycle, owner, notes)
      VALUES (r_prv.name, r_prv.category, r_prv.site, r_prv.login_url, r_prv.username, r_prv.pwd_type, r_prv.funding, r_prv.amount, r_prv.cycle, r_prv.owner, r_prv.notes);
    END IF;
  END LOOP;

  -- 6) API Keys (upsert by key_label)
  FOR r_key IN
    SELECT * FROM (VALUES
      ('Google Maps', 'Maps / Places / Directions', '4B', 'Production', '4B_SERVER_MAPS_KEY', 'خزنة الأسرار الإدارية / .env', 'حسب الاستخدام'),
      ('BroadNet', 'OTP & Bulk SMS Gateway (20,000 SMS)', '4B', 'Production', 'BROADNET_API_KEY', 'خزنة الأسرار الإدارية', 'رصيد مسبق'),
      ('Cloudinary', 'Signed Media Storage', '4B', 'Production', 'CLOUDINARY_API_SECRET', 'خزنة الأسرار الإدارية', 'رصيد مسبق'),
      ('Fawry', 'Payment & Wallet Webhook', '4B', 'Test', 'FAWRY_MERCHANT_CODE_MASHWEER', 'خزنة الإدارة المالية', 'حسب الاستخدام')
    ) AS v(provider, service, site, env, key_label, secret_location, billing)
  LOOP
    UPDATE public.api_keys
    SET provider = r_key.provider, service = r_key.service, site = r_key.site, env = r_key.env,
        secret_location = r_key.secret_location, billing = r_key.billing
    WHERE key_label = r_key.key_label;
    IF NOT FOUND THEN
      INSERT INTO public.api_keys (provider, service, site, env, key_label, secret_location, billing)
      VALUES (r_key.provider, r_key.service, r_key.site, r_key.env, r_key.key_label, r_key.secret_location, r_key.billing);
    END IF;
  END LOOP;

  -- 7) Sites (upsert by name)
  FOR r_site IN
    SELECT * FROM (VALUES
      ('راوتر وفايروول TP-Link ER8411 (رئيسي)', 'https://192.168.10.1', 'إدارة خط WE ADSL (0227549801) + Static Public IP + Vodafone 5G + WireGuard VPN', 'مقر المعادي', 'برايفت (الماستر)', 'م/ عماد'),
      ('سنترال Grandstream UCM6304A (604A)', 'https://192.168.30.1:8089', 'نظام القطاعات (100 GM · 300 قانونية · 400-401 IT · 700-701 تشغيل) + Wave عبر WireGuard VLAN 30 + الخط 0225177224', 'مقر المعادي', 'برايفت (الماستر)', 'م/ عماد'),
      ('بوابة WE Cloud & F5 WAF', 'https://cloud.te.eg/portal', 'إدارة خوادم 4B السحابية وجدار F5 WAF (حساب E6248558)', 'المصرية للاتصالات WE', 'برايفت (الماستر)', 'م/ عماد'),
      ('لوحة EC للنطاقات والاستضافة', 'https://clients.ec.com.eg/clientarea.php', 'إدارة DNS وتجديد mashawer.com.eg', 'EC Egypt', 'برايفت (الماستر)', 'م/ عماد'),
      ('لوحة Proxmox VE 8.x (Z440 #1)', 'https://192.168.10.20:8006', 'إدارة الأجهزة الافتراضية وOPNsense المساند وخزنة الباك أب', 'مقر المعادي', 'برايفت (الماستر)', 'م/ عماد')
    ) AS v(name, url, purpose, providers, pwd_type, it_owner)
  LOOP
    UPDATE public.sites
    SET url = r_site.url, purpose = r_site.purpose, providers = r_site.providers, pwd_type = r_site.pwd_type, it_owner = r_site.it_owner
    WHERE name = r_site.name;
    IF NOT FOUND THEN
      INSERT INTO public.sites (name, url, purpose, providers, pwd_type, it_owner)
      VALUES (r_site.name, r_site.url, r_site.purpose, r_site.providers, r_site.pwd_type, r_site.it_owner);
    END IF;
  END LOOP;

  -- 8) Payments (Includes 45,000 EGP Marketing Contract & BroadNet ETA SA/2026/668)
  INSERT INTO public.payments (paid_on, item, amount, method, ref, notes)
  SELECT v.paid_on::date, v.item, v.amount, v.method, v.ref, v.notes
  FROM (VALUES
    ('2026-09-26', 'فاتورة QTS #1169 (سيرفر Dell R640 + جهازي HP Z440)', 96295.80::numeric, 'تحويل بنكي', 'ETA #1169', NULL),
    ('2026-06-09', 'فاتورة تكنو ستورز الدقي (3 أجهزة Dell + 3 شاشات HP)', 39901.14::numeric, 'تحويل بنكي', 'ETA Techno', NULL),
    ('2026-03-29', 'فاتورة رد لاين البستان (كابينة راك بيرلا 27U وأدوات الشبكة)', 18550.00::numeric, 'نقدي', 'ETA RedLine', NULL),
    ('2026-09-28', 'فاتورة QTS #1172 (سويتش سيسكو Catalyst 3850 48P)', 11970.00::numeric, 'تحويل بنكي', 'ETA #1172', NULL),
    ('2026-09-28', 'إذن المنشاوي البستان (هاردات SAS 1.2TB و 2TB) — بانتظار الضريبية', 8510.00::numeric, 'نقدي', 'إذن مؤقت #001096', NULL),
    ('2026-09-28', 'فاتورة فودافون صقر قريش (راوتر H153-381 والشريحة والباقة)', 3326.46::numeric, 'نقدي', '748994', NULL),
    ('2026-03-26', 'فاتورة طيبة رنين (سلم 6 درجات وكراسي وترابيزة)', 2951.00::numeric, 'نقدي', 'ETA Tiba', NULL),
    ('2026-08-11', 'فاتورة EC (تجديد استضافة Host1 حتى أغسطس 2027)', 2508.00::numeric, 'تحويل بنكي', 'EC #1331', NULL),
    ('2026-08-09', 'فاتورة EC (تجديد نطاق mashawer.com.eg حتى أغسطس 2027)', 1254.00::numeric, 'تحويل بنكي', 'EC #1325', NULL),
    ('2026-11-27', 'عقد دعاية وتسويق سنوي (12 شهراً) — 4 أفراد', 45000.00::numeric, 'تحويل بنكي', 'عقد دعاية 12 شهر', 'فريق الدعاية المكون من 4 أفراد (نشر 4B ثم WIKALA ثم DARO واستدامة عام كامل)'),
    ('2026-11-12', 'فاتورة BroadNet الضريبية SA/2026/668 (20,000 SMS: 10k OTP + 10k Bulk)', 5399.04::numeric, 'InstaPay #901178292895', 'ETA SA/2026/668 · Client #219197', 'UUID: 15XYS9GFWGF1964VCZ4ZH77M10 · Senders: 4B / Daro / Wikala / EPL / BROADNET')
  ) AS v(paid_on, item, amount, method, ref, notes)
  WHERE NOT EXISTS (SELECT 1 FROM public.payments p WHERE p.item = v.item AND p.paid_on = v.paid_on::date);

  -- 9) Deliverables (add missing template deliverables for any app including Captain Mashawir)
  INSERT INTO public.deliverables (app_id, stage, item)
  SELECT a.id, v.s, v.i
  FROM public.apps a
  CROSS JOIN (VALUES
    ('التخطيط والمتطلبات', 'وثيقة متطلبات المنتج (PRD)'),
    ('التخطيط والمتطلبات', 'دراسة السوق المصري والمنافسين'),
    ('التخطيط والمتطلبات', 'خريطة رحلة المستخدم والميزات'),
    ('التصميم', 'تصميم تجربة المستخدم UX'),
    ('التصميم', 'نظام التصميم والهوية البصرية'),
    ('التصميم', 'تصميم واجهات المستخدم UI'),
    ('التصميم', 'النموذج التفاعلي Prototype'),
    ('التصميم', 'اعتماد التصميم النهائي'),
    ('التطوير', 'قاعدة البيانات والخلفية وواجهات API'),
    ('التطوير', 'تطبيق الأندرويد'),
    ('التطوير', 'تطبيق iOS / نسخة الويب'),
    ('التطوير', 'لوحة تحكم الإدارة'),
    ('التطوير', 'ربط الدفع الإلكتروني'),
    ('التطوير', 'الإشعارات والرسائل'),
    ('الاختبار والجودة', 'الاختبار الوظيفي'),
    ('الاختبار والجودة', 'اختبار الأداء والأمان'),
    ('الاختبار والجودة', 'اختبار قبول المستخدم UAT'),
    ('الاختبار والجودة', 'الفترة التجريبية Beta'),
    ('الإطلاق والتشغيل', 'سياسة الخصوصية والشروط'),
    ('الإطلاق والتشغيل', 'النشر على Google Play / App Store'),
    ('الإطلاق والتشغيل', 'الإطلاق التسويقي'),
    ('الإطلاق والتشغيل', 'خطة الدعم بعد الإطلاق')
  ) AS v(s, i)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.deliverables d WHERE d.app_id = a.id AND d.item = v.i
  );

  -- Mark completed Planning/Design stages for 4B & Captain only when still untouched ('لم يبدأ')
  UPDATE public.deliverables
  SET status = 'تم الاستلام', acceptance = 'اجتاز', owner = COALESCE(owner, 'م/ سامح')
  WHERE app_id IN (v_app_4b, v_app_cap)
    AND stage IN ('التخطيط والمتطلبات', 'التصميم')
    AND status = 'لم يبدأ';

  -- 10) Team (NOUB CRM table — Includes 4 Marketing Team Members)
  INSERT INTO public.team (app_id, level, title, person, party, job_status, reports_to, duties)
  SELECT v.app_id, v.level, v.title, v.person, v.party, v.job_status, v.reports_to, v.duties
  FROM (VALUES
    (v_app_4b, 'الإدارة العليا', 'مدير فرع المعادي والمسؤول الأول وCTO', 'م/ سامح', 'شركتنا', 'معيّن', 'أ/ أبو خالد', 'مدير الفرع والمسؤول الأول، الاعتماد الفني وإدارة المشروعات الرقمية والأمان والأصول التقنية'),
    (v_app_4b, 'الإدارة العليا', 'مهندس البنية التحتية والشبكات (مستلم مفاتيح الوصول)', 'م/ عماد', 'استشاري', 'معيّن', 'م/ سامح', 'إدارة البنية التحتية بالمقر، TP-Link ER8411، السنترال 604A، WE، والربط الحكومي تحت إشراف م/ سامح'),
    (v_app_4b, 'الإدارة العليا', 'المالك والمستثمر', 'أ/ أبو خالد', 'شركتنا', 'معيّن', NULL, 'الاعتماد الاستثماري والتعاقدي والاستراتيجي العام'),
    (v_app_4b, 'الإدارة العليا', 'الإدارة المالية', 'أ/ هاني', 'شركتنا', 'معيّن', 'أ/ أبو خالد', 'الإدارة المالية، فوري، الفواتير الضريبية ETA، ومطعم العجوزة'),
    (v_app_4b, 'إدارة المنتج والمشروع', 'غرفة عمليات النقل', 'أ/ موفق و أ/ عمرو', 'شركتنا', 'معيّن', 'م/ سامح', 'تشغيل الأسطول، الكباتن، الكول سنتر، والتسعير'),
    (v_app_4b, 'الهندسة والتطوير', 'شركة التطوير البرمجي', 'قيمة تك (ValueTech)', 'مقاول خارجي', 'معيّن', 'م/ سامح', 'تطوير تطبيقات 4B وكابتن مشاوير ووكالة ودارو ولوحات الإدارة'),
    (v_app_4b, 'الهندسة والتطوير', 'مساعد تقني وبرمجيات', 'م/ أحمد عبيد', 'شركتنا', 'معيّن', 'م/ سامح', 'الدعم الهندسي المباشر وصيانة الأنظمة بالمقر تحت إشراف م/ سامح وم/ عماد'),
    (v_app_4b, 'الجودة', 'ضمان الجودة (QA)', 'م/ علي (QA مكتب 7)', 'شركتنا', 'معيّن', 'م/ سامح', 'اختبار التطبيقات ومطابقة فيجما وتقارير الباجز على هواتف حقيقية'),
    (v_app_4b, 'الأعمال والدعم', 'المستشار القانوني', 'أ/ محمد مصطفى', 'استشاري', 'معيّن', 'أ/ أبو خالد', 'تراخيص LTRA، حماية الملكية الفكرية، ومراجعة العقود الرسمية'),
    (v_app_4b, 'الأعمال والدعم', 'الموارد البشرية (HR)', 'أ/ سارة حسن', 'شركتنا', 'معيّن', 'م/ سامح', 'شؤون الموظفين، جهاز البصمة، وعهدة الأجهزة'),
    (v_app_cap, 'الإدارة العليا', 'إدارة المشروعات الرقمية', 'م/ سامح', 'شركتنا', 'معيّن', 'أ/ أبو خالد', 'مراجعة CompreFace وGPS Integrity Test 01 وربط LTRA'),
    (v_app_wikala, 'الإدارة العليا', 'إدارة المشروعات الرقمية', 'م/ سامح', 'شركتنا', 'معيّن', 'أ/ أبو خالد', 'استلام الكود والـ Keystore (التشغيل مؤجل لما بعد 4B)'),
    (v_app_daro, 'الإدارة العليا', 'إدارة المشروعات الرقمية', 'م/ سامح', 'شركتنا', 'معيّن', 'أ/ أبو خالد', 'إدارة حصر عيوب Figma الـ 8 (التنفيذ مؤجل لما بعد 4B)'),
    (v_app_4b, 'الدعاية والتسويق', 'مسؤول دعاية وتسويق', 'أ/ محمد محسن', 'فريق الدعاية (عقد سنوي)', 'معيّن', 'الإدارة', 'نشر أسماء التطبيقات الثلاثة (4B، WIKALA، DARO) واستدامة الدعاية لمدة عام'),
    (v_app_4b, 'الدعاية والتسويق', 'مسؤول دعاية وتسويق', 'أ/ محمد شاكر', 'فريق الدعاية (عقد سنوي)', 'معيّن', 'الإدارة', 'نشر أسماء التطبيقات الثلاثة (4B، WIKALA، DARO) واستدامة الدعاية لمدة عام'),
    (v_app_4b, 'الدعاية والتسويق', 'مساعد دعاية وتسويق', 'مساعد تسويق 1', 'فريق الدعاية (عقد سنوي)', 'معيّن', 'أ/ محمد محسن', 'تنفيذ ومتابعة خطط النشر الشهرية للتطبيقات الثلاثة'),
    (v_app_4b, 'الدعاية والتسويق', 'مساعد دعاية وتسويق', 'مساعد تسويق 2', 'فريق الدعاية (عقد سنوي)', 'معيّن', 'أ/ محمد شاكر', 'تنفيذ ومتابعة خطط النشر الشهرية للتطبيقات الثلاثة')
  ) AS v(app_id, level, title, person, party, job_status, reports_to, duties)
  WHERE v.app_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.team t
      WHERE t.app_id = v.app_id AND t.title = v.title AND COALESCE(t.person, '') = COALESCE(v.person, '')
    );
END $$;

-- ==============================================================================
-- PART 2: MESHAWIR, RBAC & MARKETING SCHEMA (IF NOT EXISTS + SAFE MIGRATIONS)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.app_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_key TEXT NOT NULL,
  display_label TEXT NOT NULL,
  admin_note TEXT DEFAULT '',
  job_title TEXT DEFAULT '',
  department TEXT DEFAULT '',
  zoho_email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  voip_ext TEXT DEFAULT '',
  assigned_device TEXT DEFAULT '',
  role_preset TEXT NOT NULL DEFAULT 'custom',
  active BOOLEAN DEFAULT TRUE,
  allowed_views JSONB DEFAULT '[]'::jsonb,
  exportable_views JSONB DEFAULT '[]'::jsonb,
  can_add BOOLEAN DEFAULT TRUE,
  can_edit BOOLEAN DEFAULT TRUE,
  can_export BOOLEAN DEFAULT FALSE,
  can_view_costs BOOLEAN DEFAULT TRUE,
  can_view_admin_details BOOLEAN DEFAULT FALSE,
  view_permissions JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Safe migrations for existing app_users table
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS can_add BOOLEAN DEFAULT TRUE;
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS can_view_costs BOOLEAN DEFAULT TRUE;
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS view_permissions JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS job_title TEXT DEFAULT '';
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS department TEXT DEFAULT '';
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS zoho_email TEXT DEFAULT '';
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '';
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS voip_ext TEXT DEFAULT '';
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS assigned_device TEXT DEFAULT '';
ALTER TABLE public.app_users ADD COLUMN IF NOT EXISTS exportable_views JSONB DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.task_assignments (
  id TEXT PRIMARY KEY,
  source_registry_id INT,
  task_title TEXT NOT NULL,
  category TEXT NOT NULL,
  assignee_user_id TEXT NOT NULL,
  assignee_name TEXT NOT NULL,
  assigned_by TEXT DEFAULT 'م/ سامح',
  priority TEXT NOT NULL DEFAULT 'عالية',
  status TEXT NOT NULL DEFAULT 'مُرسل',
  notification_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.approval_requests (
  id TEXT PRIMARY KEY,
  request_code TEXT NOT NULL,
  business_unit TEXT NOT NULL,
  request_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  amount_egp NUMERIC(12,2) DEFAULT 0,
  requester_user_id TEXT NOT NULL,
  requester_name TEXT NOT NULL,
  requester_department TEXT DEFAULT '',
  target_approver_role TEXT NOT NULL DEFAULT 'cfo',
  status TEXT NOT NULL DEFAULT 'في انتظار الموافقة',
  decision_note TEXT DEFAULT '',
  decided_by TEXT DEFAULT '',
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.dashboard_questions (
  id TEXT PRIMARY KEY,
  question_number INT NOT NULL,
  category TEXT NOT NULL,
  question TEXT NOT NULL,
  options JSONB DEFAULT '[]'::jsonb,
  suggested_option TEXT DEFAULT '',
  selected_option TEXT DEFAULT '',
  custom_answer TEXT DEFAULT '',
  answered BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.marketing_topics (
  id TEXT PRIMARY KEY,
  topic_number INT NOT NULL,
  title TEXT NOT NULL,
  target_app TEXT NOT NULL,
  rollout_month TEXT NOT NULL,
  owner TEXT,
  status TEXT NOT NULL DEFAULT 'معلق',
  notes TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_enterprises (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  legal_name TEXT NOT NULL,
  commercial_register TEXT,
  tax_number TEXT,
  duns_number_status TEXT DEFAULT 'قيد الاستخراج والتحديث (أكتوبر)',
  headquarters_address TEXT,
  city TEXT DEFAULT 'القاهرة',
  country TEXT DEFAULT 'مصر',
  established_date DATE,
  ceo_name TEXT,
  branch_manager_name TEXT DEFAULT 'م/ سامح',
  cto_name TEXT DEFAULT 'م/ سامح',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.meshawir_enterprises ADD COLUMN IF NOT EXISTS duns_number_status TEXT;

CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  enterprise_id TEXT REFERENCES public.meshawir_enterprises(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'مشاوير',
  status TEXT NOT NULL DEFAULT 'نشط',
  knowledge_status TEXT DEFAULT 'قيد التنفيذ',
  priority_tier TEXT DEFAULT 'عام',
  figma_completion_pct INT DEFAULT 0,
  description TEXT,
  repo_url TEXT,
  figma_url TEXT,
  live_url TEXT,
  apk_files JSONB DEFAULT '[]'::jsonb,
  drive_assets JSONB DEFAULT '[]'::jsonb,
  reference_chats JSONB DEFAULT '[]'::jsonb,
  context_hints JSONB DEFAULT '[]'::jsonb,
  db_info JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS knowledge_status TEXT DEFAULT 'قيد التنفيذ';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS priority_tier TEXT DEFAULT 'عام';

CREATE TABLE IF NOT EXISTS public.meshawir_project_milestones (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES public.projects(id) ON DELETE CASCADE,
  phase_code TEXT,
  title TEXT NOT NULL,
  target_date DATE,
  completion_percentage INT DEFAULT 0,
  status TEXT DEFAULT 'قيد التنفيذ',
  deliverables_summary TEXT,
  sign_off_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_team_profiles (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  efficiency_rate INT DEFAULT 95,
  email TEXT,
  phone TEXT,
  role_description TEXT,
  primary_strengths JSONB DEFAULT '[]'::jsonb,
  direct_responsibilities JSONB DEFAULT '[]'::jsonb,
  readiness_status TEXT DEFAULT 'جاهز وحاضر',
  priority_order INT DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.service_providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  portal_url TEXT,
  username TEXT,
  account_manager TEXT,
  contact_phone TEXT,
  contact_email TEXT,
  status TEXT NOT NULL DEFAULT 'نشط',
  notes TEXT,
  cost_or_plan TEXT,
  official_badge TEXT,
  active_services JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_quotations (
  id TEXT PRIMARY KEY,
  provider_id TEXT REFERENCES public.service_providers(id) ON DELETE SET NULL,
  quote_number TEXT NOT NULL,
  title TEXT NOT NULL,
  submission_date DATE,
  valid_until DATE,
  subtotal_egp NUMERIC(12,2),
  vat_egp NUMERIC(12,2),
  total_egp NUMERIC(12,2),
  is_tax_invoice BOOLEAN DEFAULT FALSE,
  eta_uuid TEXT,
  status TEXT DEFAULT 'معتمد ومسدد',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_server_racks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  total_units INT DEFAULT 27,
  depth_mm INT DEFAULT 1000,
  width_inches INT DEFAULT 19,
  location TEXT,
  cooling_type TEXT,
  power_backup TEXT,
  lock_status TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_rack_devices (
  id TEXT PRIMARY KEY,
  rack_id TEXT REFERENCES public.meshawir_server_racks(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  arabic_name TEXT NOT NULL,
  model TEXT NOT NULL,
  manufacturer TEXT NOT NULL,
  u_position_start INT NOT NULL,
  u_height INT NOT NULL,
  device_category TEXT NOT NULL,
  serial_number TEXT,
  ip_management TEXT,
  mac_address TEXT,
  power_watts NUMERIC(6,2),
  operating_temp_c NUMERIC(4,1) DEFAULT 22.0,
  status TEXT DEFAULT 'online',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_rack_ports (
  id TEXT PRIMARY KEY,
  device_id TEXT REFERENCES public.meshawir_rack_devices(id) ON DELETE CASCADE,
  port_number INT NOT NULL,
  label TEXT NOT NULL,
  status TEXT DEFAULT 'active',
  connected_device TEXT,
  device_type TEXT,
  user_endpoint TEXT,
  ip_address TEXT,
  mac_address TEXT,
  vlan_name TEXT,
  vlan_id INT,
  speed_duplex TEXT DEFAULT '1000 Mbps Full Duplex',
  poe_watts NUMERIC(5,2) DEFAULT 0,
  cable_color TEXT DEFAULT 'blue',
  patch_panel_cross_port INT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS public.meshawir_4b_leased_lines (
  id TEXT PRIMARY KEY,
  circuit_reference TEXT NOT NULL UNIQUE,
  provider_name TEXT NOT NULL,
  service_type TEXT NOT NULL,
  bandwidth_mbps INT NOT NULL,
  source_endpoint TEXT NOT NULL,
  destination_endpoint TEXT NOT NULL,
  primary_gateway_ip TEXT,
  backup_gateway_ip TEXT,
  monthly_cost_egp NUMERIC(10,2),
  contract_ref TEXT,
  status TEXT DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_cctv_cameras (
  id TEXT PRIMARY KEY,
  camera_number INT NOT NULL,
  model TEXT DEFAULT 'Hikvision 5MP IP Camera',
  resolution TEXT DEFAULT '5 Megapixel',
  location_in_office TEXT NOT NULL,
  nvr_channel INT NOT NULL,
  ip_address TEXT,
  switch_port INT,
  has_audio_mic BOOLEAN DEFAULT FALSE,
  status TEXT DEFAULT 'online',
  contractor_name TEXT DEFAULT 'شركة الأصدقاء للأنظمة الأمنية (بشمهندس علي)'
);

CREATE TABLE IF NOT EXISTS public.meshawir_voip_extensions (
  id TEXT PRIMARY KEY,
  extension_number TEXT NOT NULL UNIQUE,
  user_name TEXT NOT NULL,
  department TEXT NOT NULL,
  device_model TEXT DEFAULT 'Grandstream Wave / UCM6304A',
  ip_address TEXT,
  switch_port INT,
  vlan_id INT DEFAULT 30,
  status TEXT DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS public.mashweer_emails (
  id TEXT PRIMARY KEY,
  address TEXT NOT NULL UNIQUE,
  role_title TEXT NOT NULL,
  department TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'نشط ومعتمد',
  quota TEXT DEFAULT '5 GB',
  assigned_to TEXT,
  webmail_url TEXT DEFAULT 'https://mail.zoho.com',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_domains (
  id TEXT PRIMARY KEY,
  domain_name TEXT NOT NULL UNIQUE,
  registrar TEXT NOT NULL,
  expiry_date DATE,
  associated_project_id TEXT REFERENCES public.projects(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'active',
  notes TEXT
);

CREATE TABLE IF NOT EXISTS public.project_tasks (
  id TEXT PRIMARY KEY,
  task_number INT,
  project_id TEXT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  priority TEXT NOT NULL DEFAULT 'متوسطة',
  status TEXT NOT NULL DEFAULT 'قيد التنفيذ',
  risk_level TEXT DEFAULT 'safe',
  due_date TEXT,
  assigned_to TEXT,
  is_emad_key_task BOOLEAN DEFAULT FALSE,
  is_sameh_software_task BOOLEAN DEFAULT FALSE,
  is_mowaffaq_ops_task BOOLEAN DEFAULT FALSE,
  is_lawyer_task BOOLEAN DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.project_tasks ADD COLUMN IF NOT EXISTS due_date TEXT;
ALTER TABLE public.project_tasks ADD COLUMN IF NOT EXISTS risk_level TEXT DEFAULT 'safe';

CREATE TABLE IF NOT EXISTS public.meshawir_facility_zones (
  id TEXT PRIMARY KEY,
  zone_name TEXT NOT NULL,
  allocated_purpose TEXT NOT NULL,
  dimensions_text TEXT,
  capacity_people INT,
  workstation_ports_count INT,
  cctv_cameras_count INT,
  assigned_staff TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS public.hardware_inventory (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  specs TEXT,
  location TEXT,
  invoice_ref TEXT,
  vendor TEXT,
  status TEXT DEFAULT 'مورد ومعتمد',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_legal_dossiers (
  id TEXT PRIMARY KEY,
  dossier_title TEXT NOT NULL,
  authority_name TEXT NOT NULL,
  case_reference TEXT,
  lead_counsel TEXT DEFAULT 'أ/ محمد مصطفى (المحامي)',
  status TEXT DEFAULT 'قيد المتابعة',
  action_required TEXT
);

CREATE TABLE IF NOT EXISTS public.system_inquiries (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  context TEXT,
  category TEXT NOT NULL,
  urgency TEXT NOT NULL DEFAULT 'medium',
  options JSONB DEFAULT '[]'::jsonb,
  answered BOOLEAN DEFAULT FALSE,
  answer TEXT
);

CREATE TABLE IF NOT EXISTS public.meshawir_subsidiary_proposals (
  id TEXT PRIMARY KEY,
  proposal_title TEXT NOT NULL,
  recipient_investor TEXT DEFAULT 'أ/ أبو خالد',
  proposed_by TEXT DEFAULT 'م/ سامح',
  strategic_objectives JSONB DEFAULT '[]'::jsonb,
  corporate_structure JSONB DEFAULT '[]'::jsonb,
  status TEXT DEFAULT 'معروض للنقاش'
);

CREATE TABLE IF NOT EXISTS public.meshawir_general_ledger (
  id TEXT PRIMARY KEY,
  item_number INT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  amount_egp NUMERIC(12,2) DEFAULT 0,
  invoice_ref TEXT,
  status TEXT DEFAULT 'معتمد',
  date_recorded DATE
);

CREATE TABLE IF NOT EXISTS public.meshawir_kaggle_research (
  id TEXT PRIMARY KEY,
  paper_title TEXT NOT NULL,
  track_name TEXT DEFAULT 'Kaggle Paper Track ($100,000)',
  deadline_date DATE DEFAULT '2026-10-17',
  primary_author TEXT DEFAULT 'م/ سامح',
  abstract_text TEXT,
  framework_model TEXT DEFAULT 'UCP-LLM (25 Sections) + Gemma 4 LoRA/Unsloth + Eve v1.1.0',
  submission_status TEXT DEFAULT 'جاري التنفيذ حتى 17 أكتوبر'
);

CREATE TABLE IF NOT EXISTS public.meshawir_verification_checks (
  id TEXT PRIMARY KEY,
  num INT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'يحتاج تحققاً',
  context_note TEXT,
  verification_note TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meshawir_joint_tasks (
  id INT PRIMARY KEY,
  section TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'لم يتم',
  owner TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- PART 3: LATEST DATA UPSERTS (IDEMPOTENT ON CONFLICT DO UPDATE)
-- ==============================================================================

-- 1. Enterprise
INSERT INTO public.meshawir_enterprises (id, name, legal_name, commercial_register, tax_number, duns_number_status, headquarters_address, ceo_name, branch_manager_name, cto_name)
VALUES (
  ${sqlStr(MESHAWIR_ENTERPRISE.id)},
  ${sqlStr(MESHAWIR_ENTERPRISE.name)},
  ${sqlStr(MESHAWIR_ENTERPRISE.legal_name)},
  ${sqlStr(MESHAWIR_ENTERPRISE.commercial_register)},
  ${sqlStr(MESHAWIR_ENTERPRISE.tax_number)},
  ${sqlStr(MESHAWIR_ENTERPRISE.duns_number_status)},
  ${sqlStr(MESHAWIR_ENTERPRISE.headquarters_address)},
  ${sqlStr(MESHAWIR_ENTERPRISE.ceo_name)},
  ${sqlStr(MESHAWIR_ENTERPRISE.branch_manager_name)},
  ${sqlStr(MESHAWIR_ENTERPRISE.cto_name)}
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  legal_name = EXCLUDED.legal_name,
  commercial_register = EXCLUDED.commercial_register,
  tax_number = EXCLUDED.tax_number,
  duns_number_status = EXCLUDED.duns_number_status,
  headquarters_address = EXCLUDED.headquarters_address,
  ceo_name = EXCLUDED.ceo_name,
  branch_manager_name = EXCLUDED.branch_manager_name,
  cto_name = EXCLUDED.cto_name,
  updated_at = NOW();

-- 2. All 9 Projects (Including 4B, Captain Mashawir, Deferred Daro & WIKALA, Maadi HQ, NOC, Kaggle, Agouza, Subsidiary)
INSERT INTO public.projects (id, enterprise_id, name, code, category, status, knowledge_status, priority_tier, figma_completion_pct, description, repo_url, figma_url, live_url, apk_files, context_hints, db_info)
VALUES
${projectRows}
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  code = EXCLUDED.code,
  category = EXCLUDED.category,
  status = EXCLUDED.status,
  knowledge_status = EXCLUDED.knowledge_status,
  priority_tier = EXCLUDED.priority_tier,
  figma_completion_pct = EXCLUDED.figma_completion_pct,
  description = EXCLUDED.description,
  repo_url = EXCLUDED.repo_url,
  figma_url = EXCLUDED.figma_url,
  live_url = EXCLUDED.live_url,
  apk_files = EXCLUDED.apk_files,
  context_hints = EXCLUDED.context_hints,
  db_info = EXCLUDED.db_info,
  updated_at = NOW();

-- 3. Project Milestones (4B M1-M5)
INSERT INTO public.meshawir_project_milestones (id, project_id, phase_code, title, target_date, completion_percentage, status, deliverables_summary, sign_off_by)
VALUES
${milestoneRows}
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  target_date = EXCLUDED.target_date,
  completion_percentage = EXCLUDED.completion_percentage,
  status = EXCLUDED.status,
  deliverables_summary = EXCLUDED.deliverables_summary,
  sign_off_by = EXCLUDED.sign_off_by;

-- 4. Team Profiles (14+ Members — Eng. Sameh listed #1 as Branch Manager & CTO, Eng. Emad #2)
INSERT INTO public.meshawir_team_profiles (id, full_name, short_name, title, category, efficiency_rate, email, phone, role_description, readiness_status, priority_order)
VALUES
${teamProfileRows}
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  short_name = EXCLUDED.short_name,
  title = EXCLUDED.title,
  efficiency_rate = EXCLUDED.efficiency_rate,
  role_description = EXCLUDED.role_description,
  readiness_status = EXCLUDED.readiness_status,
  priority_order = EXCLUDED.priority_order;

-- 5. Service Providers (20 Official Partners & Portals)
INSERT INTO public.service_providers (id, name, category, portal_url, username, account_manager, contact_phone, contact_email, status, cost_or_plan, official_badge, active_services)
VALUES
${providerRows}
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  portal_url = EXCLUDED.portal_url,
  account_manager = EXCLUDED.account_manager,
  status = EXCLUDED.status,
  cost_or_plan = EXCLUDED.cost_or_plan,
  official_badge = EXCLUDED.official_badge,
  active_services = EXCLUDED.active_services,
  updated_at = NOW();

-- 6. Server Rack Meta + 8 Rack Devices + All 58 Rack Ports
INSERT INTO public.meshawir_server_racks (id, name, total_units, depth_mm, width_inches, location, cooling_type, power_backup, lock_status)
VALUES (
  ${sqlStr(MESHAWIR_RACK_META.id)},
  ${sqlStr(MESHAWIR_RACK_META.name)},
  ${sqlNum(MESHAWIR_RACK_META.total_units)},
  ${sqlNum(MESHAWIR_RACK_META.depth_mm)},
  ${sqlNum(MESHAWIR_RACK_META.width_inches)},
  ${sqlStr(MESHAWIR_RACK_META.location)},
  ${sqlStr(MESHAWIR_RACK_META.cooling_type)},
  ${sqlStr(MESHAWIR_RACK_META.power_backup)},
  ${sqlStr(MESHAWIR_RACK_META.lock_status)}
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  location = EXCLUDED.location,
  cooling_type = EXCLUDED.cooling_type,
  power_backup = EXCLUDED.power_backup,
  lock_status = EXCLUDED.lock_status;

INSERT INTO public.meshawir_rack_devices (id, rack_id, name, arabic_name, model, manufacturer, u_position_start, u_height, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes)
VALUES
${rackDeviceRows}
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  arabic_name = EXCLUDED.arabic_name,
  model = EXCLUDED.model,
  u_position_start = EXCLUDED.u_position_start,
  u_height = EXCLUDED.u_height,
  ip_management = EXCLUDED.ip_management,
  status = EXCLUDED.status,
  notes = EXCLUDED.notes;

INSERT INTO public.meshawir_rack_ports (id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes)
VALUES
${rackPortRows}
ON CONFLICT (id) DO UPDATE SET
  label = EXCLUDED.label,
  status = EXCLUDED.status,
  connected_device = EXCLUDED.connected_device,
  user_endpoint = EXCLUDED.user_endpoint,
  ip_address = EXCLUDED.ip_address,
  vlan_name = EXCLUDED.vlan_name,
  vlan_id = EXCLUDED.vlan_id,
  speed_duplex = EXCLUDED.speed_duplex,
  poe_watts = EXCLUDED.poe_watts,
  notes = EXCLUDED.notes;

-- 7. Leased Lines & Internet Circuits (WE ADSL + Vodafone 5G + Line 2 PSTN + WE L3VPN)
INSERT INTO public.meshawir_4b_leased_lines (id, circuit_reference, provider_name, service_type, bandwidth_mbps, source_endpoint, destination_endpoint, primary_gateway_ip, backup_gateway_ip, monthly_cost_egp, contract_ref, status, notes)
VALUES
${leasedLineRows}
ON CONFLICT (id) DO UPDATE SET
  service_type = EXCLUDED.service_type,
  bandwidth_mbps = EXCLUDED.bandwidth_mbps,
  destination_endpoint = EXCLUDED.destination_endpoint,
  monthly_cost_egp = EXCLUDED.monthly_cost_egp,
  status = EXCLUDED.status,
  notes = EXCLUDED.notes;

-- 8. All 16 CCTV Cameras
INSERT INTO public.meshawir_cctv_cameras (id, camera_number, model, location_in_office, nvr_channel, ip_address, switch_port, has_audio_mic, status)
VALUES
${cctvRows}
ON CONFLICT (id) DO UPDATE SET
  location_in_office = EXCLUDED.location_in_office,
  ip_address = EXCLUDED.ip_address,
  switch_port = EXCLUDED.switch_port,
  has_audio_mic = EXCLUDED.has_audio_mic,
  status = EXCLUDED.status;

-- 9. Grandstream 604A VoIP Sector Extensions (6 Active Contacts: 100, 300, 400-401, 700-701)
DELETE FROM public.meshawir_voip_extensions
WHERE id IN ('ext-101','ext-102','ext-103','ext-104','ext-105','ext-106','ext-107','ext-108','ext-109','ext-110','ext-111')
   OR (extension_number = '100' AND id <> 'ext-100');

INSERT INTO public.meshawir_voip_extensions (id, extension_number, user_name, department, device_model, ip_address, switch_port, vlan_id, status)
VALUES
${voipRows}
ON CONFLICT (id) DO UPDATE SET
  extension_number = EXCLUDED.extension_number,
  user_name = EXCLUDED.user_name,
  department = EXCLUDED.department,
  device_model = EXCLUDED.device_model,
  ip_address = EXCLUDED.ip_address,
  switch_port = EXCLUDED.switch_port,
  status = EXCLUDED.status;

-- 10. Official Emails (5 Active Zoho Lite + Cancelled HR) & Domains
INSERT INTO public.mashweer_emails (id, address, role_title, department, status, quota, assigned_to, webmail_url, notes)
VALUES
${emailRows}
ON CONFLICT (id) DO UPDATE SET
  role_title = EXCLUDED.role_title,
  status = EXCLUDED.status,
  notes = EXCLUDED.notes;

INSERT INTO public.meshawir_domains (id, domain_name, registrar, expiry_date, associated_project_id, status, notes)
VALUES
('dom-mashawer', 'mashawer.com.eg', 'المصرية لتكنولوجيا المعلومات EC (م/ محمد الحلو)', '2027-08-09', 'proj-maadi-hq', 'active', 'النطاق الرسمي المسجل والمستضاف على Host1 حتى 11/08/2027؛ مقترح تجديده لسنتين'),
('dom-4b', 'admin.4b.com.eg', 'نطاق تشغيل لوحة 4B', '2027-08-09', 'proj-4b', 'active', 'لوحة تحكم عمليات تطبيق 4B'),
('dom-wikala', 'wikala.com.eg', 'جاري التسجيل الرسمي بالملكية الفكرية', '2027-09-01', 'proj-wekala', 'pending_registration', 'مؤجل لحين إطلاق 4B وتوفر السجل التجاري وشهادة المنشأ'),
('dom-daro', 'daro.eg', 'نطاق تطبيق دارو للزوار والسياح', '2027-09-01', 'proj-daro', 'pending_registration', 'مؤجل لحين إطلاق 4B واستيفاء مستندات التسجيل')
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  notes = EXCLUDED.notes;

-- 11. Quotations & ETA Tax Invoices (14 Items)
INSERT INTO public.meshawir_quotations (id, provider_id, quote_number, title, submission_date, subtotal_egp, vat_egp, total_egp, is_tax_invoice, eta_uuid, status)
VALUES
${quotationRows}
ON CONFLICT (id) DO UPDATE SET
  subtotal_egp = EXCLUDED.subtotal_egp,
  vat_egp = EXCLUDED.vat_egp,
  total_egp = EXCLUDED.total_egp,
  eta_uuid = EXCLUDED.eta_uuid,
  status = EXCLUDED.status;

-- 12. Facility Zones (10 Maadi HQ Zones)
INSERT INTO public.meshawir_facility_zones (id, zone_name, allocated_purpose, dimensions_text, capacity_people, workstation_ports_count, cctv_cameras_count, assigned_staff, notes)
VALUES
${zoneRows}
ON CONFLICT (id) DO UPDATE SET
  allocated_purpose = EXCLUDED.allocated_purpose,
  assigned_staff = EXCLUDED.assigned_staff,
  notes = EXCLUDED.notes;

-- 13. Hardware Inventory (8 Core Assets)
INSERT INTO public.hardware_inventory (id, name, role, specs, location, invoice_ref, vendor, status)
VALUES
${hardwareRows}
ON CONFLICT (id) DO UPDATE SET
  role = EXCLUDED.role,
  specs = EXCLUDED.specs,
  status = EXCLUDED.status;

-- 14. Legal Dossiers, Subsidiary Proposal & Kaggle Research
INSERT INTO public.meshawir_legal_dossiers (id, dossier_title, authority_name, case_reference, lead_counsel, status, action_required)
VALUES
${legalRows}
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  action_required = EXCLUDED.action_required;

INSERT INTO public.meshawir_subsidiary_proposals (id, proposal_title, recipient_investor, proposed_by, strategic_objectives, corporate_structure, status)
VALUES (
  ${sqlStr(MESHAWIR_SUBSIDIARY.id)},
  ${sqlStr(MESHAWIR_SUBSIDIARY.proposal_title)},
  ${sqlStr(MESHAWIR_SUBSIDIARY.recipient_investor)},
  ${sqlStr(MESHAWIR_SUBSIDIARY.proposed_by)},
  ${sqlJson(MESHAWIR_SUBSIDIARY.strategic_objectives)},
  ${sqlJson({ summary: MESHAWIR_SUBSIDIARY.structure })},
  ${sqlStr(MESHAWIR_SUBSIDIARY.status)}
)
ON CONFLICT (id) DO UPDATE SET
  proposal_title = EXCLUDED.proposal_title,
  corporate_structure = EXCLUDED.corporate_structure,
  status = EXCLUDED.status,
  strategic_objectives = EXCLUDED.strategic_objectives;

INSERT INTO public.meshawir_kaggle_research (id, paper_title, track_name, deadline_date, primary_author, abstract_text, framework_model, submission_status)
VALUES (
  ${sqlStr(MESHAWIR_KAGGLE.id)},
  ${sqlStr(MESHAWIR_KAGGLE.paper_title)},
  ${sqlStr(MESHAWIR_KAGGLE.track_name)},
  ${sqlStr(MESHAWIR_KAGGLE.deadline_date)},
  ${sqlStr(MESHAWIR_KAGGLE.primary_author)},
  ${sqlStr(MESHAWIR_KAGGLE.abstract_text)},
  ${sqlStr(MESHAWIR_KAGGLE.framework_model)},
  ${sqlStr(MESHAWIR_KAGGLE.submission_status)}
)
ON CONFLICT (id) DO UPDATE SET
  paper_title = EXCLUDED.paper_title,
  submission_status = EXCLUDED.submission_status;

-- 15. Executive Project Tasks (15 Tasks with Due Dates + Personal 29/11 Priorities)
INSERT INTO public.project_tasks (id, task_number, project_id, category, title, description, priority, status, due_date, assigned_to)
VALUES
${taskRows}
ON CONFLICT (id) DO UPDATE SET
  category = EXCLUDED.category,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  due_date = EXCLUDED.due_date,
  assigned_to = EXCLUDED.assigned_to,
  updated_at = NOW();

-- 16. General Ledger Summary (12 Items including BroadNet ETA SA/2026/668)
INSERT INTO public.meshawir_general_ledger (id, item_number, category, title, detail, amount_egp, invoice_ref, status, date_recorded)
VALUES
('gl-01', 1, 'servers_hw', 'فاتورة QTS #1169 (R640 + 2x Z440)', 'سيرفر ديل بلاتينيوم + محطتا عمل HP Z440 شاملة الضريبة', 96295.80, '7ZYZDKGHRVSDN70R4SP81F3M10', 'مدفوعة', '2026-09-26'),
('gl-02', 2, 'network_hw', 'فاتورة QTS #1172 (Cisco 3850 48P)', 'سويتش سيسكو 48 منفذ PoE+ بباور مزدوج شاملة الضريبة', 11970.00, 'K1G9T4WV39B521M0EYV8EM3M10', 'مدفوعة', '2026-09-28'),
('gl-03', 3, 'workstations', 'فاتورة تكنو ستورز الدقي', '3 أجهزة Dell i5 الجيل 10 + 3 شاشات HP بكاميرا + ملحقات', 39901.14, '2YMG3N8EF4WVMEB3V67G7PTK10', 'مدفوعة', '2026-06-09'),
('gl-04', 4, 'rack_cabling', 'فاتورة رد لاين البستان #15947', 'راك بيرلا 27U عمق 1000 + I-Pook PK65H + أدوات كبس', 18550.00, '6T3HM2FA86TEDZEBQHYPFWMK10', 'مدفوعة', '2026-03-29'),
('gl-05', 5, 'storage_cables', 'إذن المنشاوي النقدي #001096 (مؤقت)', 'هاردات HP SAS 1.2TB/2TB وكابلات (بانتظار تحويله لفاتورة ضريبية)', 8510.00, '#001096', 'مدفوعة - مؤقتة', '2026-09-28'),
('gl-06', 6, 'telecom', 'فاتورة فودافون صقر قريش #748994', 'راوتر H153-381 + شريحة + باقة 520 ج.م', 3326.46, '#748994', 'مدفوعة', '2026-09-28'),
('gl-07', 7, 'furniture', 'فاتورة طيبة رنين الفسطاط', 'سلم 6 درجات + 4 كراسي راتان + طاولة', 2951.00, '34GAMWHCFDFNTGX5QWDGJ8PK10', 'مدفوعة', '2026-03-26'),
('gl-08', 8, 'domains_hosting', 'فواتير EC (#1331 و #1325)', 'استضافة Host1 (2,508 ج.م) + دومين mashawer.com.eg (1,254 ج.م)', 3762.00, 'TX-43672852285', 'مدفوعة حتى 2027', '2026-08-11'),
('gl-09', 9, 'cctv', 'عرض الأصدقاء (كاميرات المعادي)', '16 كاميرا Hikvision + NVR 4K + 4TB Purple + تمديدات', 55050.00, 'PO-FRIENDS-55050', 'معتمد وقيد التعديل', '2026-09-24'),
('gl-10', 10, 'we_telecom', 'أمر شراء WE L3VPN (order#6078927)', 'فايبر 24Mbps للمقر + 6 فروع محافظات 4Mbps (سنوي · E6248558)', 360000.00, 'order#6078927', 'معتمد وموقع', '2026-09-29'),
('gl-11', 11, 'we_cloud', 'أمر شراء WE Cloud & WAF (order#6078933)', '3 خوادم 4B + 20Mbps + F5 WAF + 7 SSL VPN + باك أب 30 يوم (سنوي · E6248558)', 807496.00, 'order#6078933', 'معتمد وموقع', '2026-09-29'),
('gl-12', 12, 'sms_gateway', 'فاتورة BroadNet الضريبية SA/2026/668', '20,000 SMS (10k OTP + 10k Bulk) · Client #219197 · InstaPay #901178292895', 5399.04, '15XYS9GFWGF1964VCZ4ZH77M10', 'مدفوعة ومعتمدة ETA', '2026-11-12')
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  detail = EXCLUDED.detail,
  amount_egp = EXCLUDED.amount_egp,
  invoice_ref = EXCLUDED.invoice_ref,
  status = EXCLUDED.status;

-- 17. Strategic Inquiries (11 Decisions including Unconfirmed Conflicts & Open Proposals)
INSERT INTO public.system_inquiries (id, question, context, category, urgency, options, answered, answer)
VALUES
${inquiryRows}
ON CONFLICT (id) DO UPDATE SET
  question = EXCLUDED.question,
  context = EXCLUDED.context,
  options = EXCLUDED.options,
  answered = EXCLUDED.answered,
  answer = EXCLUDED.answer;

-- 18. 30-Point Verification Matrix
INSERT INTO public.meshawir_verification_checks (id, num, category, title, status, context_note, verification_note)
VALUES
${verificationRows}
ON CONFLICT (id) DO UPDATE SET
  category = EXCLUDED.category,
  title = EXCLUDED.title,
  status = EXCLUDED.status,
  context_note = EXCLUDED.context_note,
  updated_at = NOW();

-- 19. All 105 Joint Work Items (Eng. Emad & Eng. Sameh)
INSERT INTO public.meshawir_joint_tasks (id, section, title, status, owner)
VALUES
${jointTaskRows}
ON CONFLICT (id) DO UPDATE SET
  section = EXCLUDED.section,
  title = EXCLUDED.title,
  status = EXCLUDED.status,
  owner = EXCLUDED.owner,
  updated_at = NOW();

-- 20. RBAC Accounts (19 Named Accounts with Zoho Mail, initial password 12345678, mandatory first-login change & granular permissions)
INSERT INTO public.app_users (id, username, password_key, display_label, admin_note, job_title, department, zoho_email, phone, voip_ext, assigned_device, role_preset, active, allowed_views, exportable_views, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, view_permissions)
VALUES
${appUserRows}
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  password_key = CASE
    WHEN COALESCE((public.app_users.view_permissions->>'__mustChangePassword')::boolean, true) = true
      AND (
        public.app_users.password_key IN ('2186', '123456')
        OR public.app_users.password_key LIKE 'Msh@%'
        OR public.app_users.password_key LIKE '4b@%'
        OR public.app_users.password_key LIKE 'Ops@%'
        OR public.app_users.password_key LIKE 'Fin@%'
        OR public.app_users.password_key LIKE 'Hr@%'
      )
    THEN EXCLUDED.password_key
    ELSE public.app_users.password_key
  END,
  display_label = EXCLUDED.display_label,
  admin_note = EXCLUDED.admin_note,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  zoho_email = EXCLUDED.zoho_email,
  phone = EXCLUDED.phone,
  voip_ext = EXCLUDED.voip_ext,
  assigned_device = EXCLUDED.assigned_device,
  role_preset = EXCLUDED.role_preset,
  allowed_views = EXCLUDED.allowed_views,
  exportable_views = EXCLUDED.exportable_views,
  can_add = EXCLUDED.can_add,
  can_edit = EXCLUDED.can_edit,
  can_export = EXCLUDED.can_export,
  can_view_costs = EXCLUDED.can_view_costs,
  can_view_admin_details = EXCLUDED.can_view_admin_details,
  view_permissions = CASE
    WHEN public.app_users.view_permissions ? '__mustChangePassword'
      AND (public.app_users.view_permissions->>'__mustChangePassword')::boolean = false
    THEN EXCLUDED.view_permissions || '{"__mustChangePassword": false}'::jsonb
    ELSE EXCLUDED.view_permissions
  END,
  updated_at = NOW();

-- 21. Joint Tasks Notification Routing Seed (105 Collaborative Items Preserving Any Existing Custom Status)
INSERT INTO public.task_assignments (id, source_registry_id, task_title, category, assignee_user_id, assignee_name, assigned_by, priority, status, notification_note)
VALUES
${taskAssignmentRows}
ON CONFLICT (id) DO NOTHING;

-- 22. Marketing Pending Topics (4 Phases across 12 Months)
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes)
VALUES
${marketingTopicRows}
ON CONFLICT (id) DO UPDATE SET
  topic_number = EXCLUDED.topic_number,
  title = EXCLUDED.title,
  target_app = EXCLUDED.target_app,
  rollout_month = EXCLUDED.rollout_month,
  owner = EXCLUDED.owner,
  notes = EXCLUDED.notes,
  updated_at = NOW();

-- Disable RLS across all Meshawir, RBAC, Task Assignments, Questions & Marketing tables
DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY[
    'app_users','marketing_topics','task_assignments','approval_requests','dashboard_questions',
    'meshawir_enterprises','projects','meshawir_project_milestones','meshawir_team_profiles',
    'service_providers','meshawir_quotations','meshawir_server_racks','meshawir_rack_devices',
    'meshawir_rack_ports','meshawir_4b_leased_lines','meshawir_cctv_cameras','meshawir_voip_extensions',
    'mashweer_emails','meshawir_domains','project_tasks','meshawir_facility_zones',
    'hardware_inventory','meshawir_legal_dossiers','system_inquiries','meshawir_subsidiary_proposals',
    'meshawir_general_ledger','meshawir_kaggle_research','meshawir_verification_checks','meshawir_joint_tasks'
  ] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=t) THEN
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
    END IF;
  END LOOP;
END $$;
`;
}

export const LATEST_UNIFIED_SUPABASE_SQL = buildLatestUnifiedSupabaseSql();
