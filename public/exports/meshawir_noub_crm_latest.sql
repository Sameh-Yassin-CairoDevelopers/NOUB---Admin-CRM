-- ==============================================================================
-- NOUB CRM + MESHAWIR DIGITAL PLATFORMS — LATEST UNIFIED IDEMPOTENT SUPABASE SQL
-- Version: 2026-11-30 (Zero-Conflict Upsert + Protected 36 Decisions + Clean Operational Tables)
-- Includes:
--   1. Core 10 NOUB CRM tables + Unified 3 Apps Only (4B, WIKALA, DARO)
--   2. Operational Tables: decisions_log (36 protected), suppliers (11), invoices (13 قيد التسليم),
--      payment_schedule (WE Fiber & Cloud), sla_agreements, backup_jobs, audit_log, master_registry, archived_questions
--   3. View public.v_due (telecom, domains, providers & scheduled payments)
--   4. RBAC Permissions table (public.app_users: 15 verified accounts + purge of fictitious users)
--   5. Unified Task Statuses ('لم يبدأ', 'جاري', 'مكتمل', 'متوقف', 'ملغي')
--   6. Clean Meshawir tables (6 Projects, Rack 27U, Leased Lines, 16 CCTV, 6 Active Sector VoIP Contacts)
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

-- v_due will be created after payment_schedule is declared in Part 2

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
  SET provider = 'المصرية EC (محمد الحلو)', start_date = '2026-08-09', cycle = 'سنوي', amount = 1254, due_date = '2027-08-09',
      notes = 'مطلوب التجديد لسنتين قادمتين'
  WHERE name = 'mashawer.com.eg';
  IF NOT FOUND THEN
    INSERT INTO public.domains (name, kind, provider, start_date, cycle, amount, due_date, auto_renew, notes)
    VALUES ('mashawer.com.eg', 'دومين', 'المصرية EC (محمد الحلو)', '2026-08-09', 'سنوي', 1254, '2027-08-09', false, 'مطلوب التجديد لسنتين قادمتين');
  END IF;

  INSERT INTO public.domains (name, kind, provider, start_date, cycle, amount, due_date, auto_renew)
  SELECT 'استضافة الموقع الرئيسي Host1', 'استضافة', 'المصرية EC (محمد الحلو)', '2026-08-11'::date, 'سنوي', 2508, '2027-08-11'::date, false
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
      ('المصرية للاتصالات (WE Cloud & WAF)', ARRAY['المصرية للاتصالات (WE)','WE Cloud','WE Cloud & WAF'], 'سحابة / متاجر', '4B', 'https://cloud.te.eg/portal', 'mashweer_telecom_admin · #E6248558', 'برايفت (الماستر)', 'اشتراك ثابت', 201874::numeric, 'ربع سنوي', 'عماد + سامح ياسين', 'PO #6078933 بإجمالي 807,496 ج.م/سنة + PO 1 SSL VPN (8,958 ج.م ex-VAT) + Ubuntu 19.37 Mbps (8/11)'),
      ('المصرية للاتصالات (WE Fiber 24Mbps + 6x4Mbps)', ARRAY['WE Fiber','WE L3VPN'], 'أخرى', 'عدة تطبيقات', 'https://cloud.te.eg/portal', NULL, 'برايفت (الماستر)', 'اشتراك ثابت', 90000::numeric, 'ربع سنوي', 'عماد + أحمد محرم', 'PO #6078927 بإجمالي 360,000 ج.م/سنة · حساب E6248558'),
      ('Google Cloud & Maps', ARRAY['Google','Google Cloud','Google Maps'], 'خرائط', 'عدة تطبيقات', 'https://console.cloud.google.com', 'admin@mashweer.com.eg', 'جوجل لوجن', 'حسب الاستخدام', NULL::numeric, 'حسب الاستخدام', 'سامح ياسين + هاني', NULL),
      ('Cloudinary', ARRAY['Cloudinary'], 'وسائط', '4B', 'https://cloudinary.com', 'mashweer-cloud', 'برايفت (الماستر)', 'رصيد مسبق', NULL::numeric, NULL, 'سامح ياسين', NULL),
      ('BroadNet SMS', ARRAY['BroadNet','Broadnet'], 'رسائل / إشعارات', '4B', 'https://gwe2s.broadnet.me:8443/websmpp/', 'mashawer (Client #219197 · SMPP 196.204.229.70:8899)', 'برايفت (الماستر)', 'رصيد مسبق', 5399.04::numeric, 'حسب الباقة', 'عماد + سامح ياسين', '20,000 SMS (10k OTP + 10k Bulk) · ETA SA/2026/668 · InstaPay #901178292895 · Senders: 4B / Daro / Wikala / EPL / BROADNET'),
      ('Twilio', ARRAY['Twilio'], 'رسائل / إشعارات', 'WIKALA', 'https://console.twilio.com', NULL, 'برايفت (الماستر)', 'رصيد مسبق', NULL::numeric, NULL, 'عماد + سامح ياسين', NULL),
      ('Fawry Enterprise', ARRAY['Fawry','فوري'], 'دفع', '4B', 'https://fawry.com', 'FAWRY_MERCHANT_CODE_MASHWEER', 'برايفت (الماستر)', 'حسب الاستخدام', NULL::numeric, NULL, 'هاني', NULL),
      ('Supabase Cloud', ARRAY['Supabase'], 'قواعد بيانات', 'عدة تطبيقات', 'https://supabase.com/dashboard', 'salkyuytjvjxspxbawzg', 'برايفت (الماستر)', 'اشتراك ثابت', NULL::numeric, NULL, 'سامح ياسين', NULL),
      ('Zoho Mail Lite (5 حسابات)', ARRAY['Zoho Mail','Zoho'], 'أخرى', 'عدة تطبيقات', 'https://mail.zoho.com', 'admin@mashweer.com.eg', 'برايفت (الماستر)', 'مجاني', NULL::numeric, NULL, 'عماد', NULL)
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
      ('راوتر وفايروول TP-Link ER8411 (رئيسي)', 'https://192.168.10.1', 'إدارة خط WE ADSL (0227549801) + Static Public IP + Vodafone 5G + WireGuard VPN', 'مقر المعادي', 'برايفت (الماستر)', 'عماد'),
      ('سنترال Grandstream UCM6304A (604A)', 'https://192.168.30.1:8089', 'نظام القطاعات (100 مالك الشركة · 300 قانونية · 400-401 التكنولوجيا · 700-701 تشغيل) + Wave عبر WireGuard VLAN 30 + الخط 0225177224', 'مقر المعادي', 'برايفت (الماستر)', 'عماد'),
      ('بوابة WE Cloud & F5 WAF', 'https://cloud.te.eg/portal', 'إدارة خوادم 4B السحابية وجدار F5 WAF (حساب E6248558)', 'المصرية للاتصالات WE', 'برايفت (الماستر)', 'عماد'),
      ('لوحة EC للنطاقات والاستضافة', 'https://clients.ec.com.eg/clientarea.php', 'إدارة DNS وتجديد mashawer.com.eg', 'EC Egypt', 'برايفت (الماستر)', 'عماد'),
      ('لوحة Proxmox VE 8.x (Z440 #1)', 'https://192.168.10.20:8006', 'إدارة الأجهزة الافتراضية وخزنة النسخ الاحتياطي', 'مقر المعادي', 'برايفت (الماستر)', 'عماد')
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

  -- Normalize any legacy deliverable statuses ('قيد التنفيذ' -> 'جاري')
  UPDATE public.deliverables
  SET status = 'جاري'
  WHERE status IN ('قيد التنفيذ', 'جاري التنفيذ');

  -- Mark completed Planning/Design stages for 4B only when still untouched ('لم يبدأ')
  UPDATE public.deliverables
  SET status = 'تم الاستلام', acceptance = 'اجتاز', owner = COALESCE(owner, 'سامح ياسين')
  WHERE app_id IN (v_app_4b, v_app_cap)
    AND stage IN ('التخطيط والمتطلبات', 'التصميم')
    AND status = 'لم يبدأ';

  -- Clean up fictitious / unconfirmed team records from public.team
  DELETE FROM public.team
  WHERE person ILIKE '%شاكر%'
     OR person ILIKE '%سارة حسن%'
     OR person ILIKE '%علي (QA%'
     OR person ILIKE '%علي QA%'
     OR person ILIKE '%مساعد تسويق%'
     OR person ILIKE '%حاتم%'
     OR person ILIKE '%عناد%'
     OR person ILIKE '%مهند هشام%';

  UPDATE public.team
  SET duties = 'الإدارة المالية، فوري، الفواتير الضريبية ETA، والرقابة المالية للمنظومة'
  WHERE person LIKE '%هاني%' AND duties ILIKE '%العجوزة%';

  -- 10) Team (NOUB CRM table — Verified Team Members Only + 3 Vacant Marketing Slots)
  INSERT INTO public.team (app_id, level, title, person, party, job_status, reports_to, duties)
  SELECT v.app_id, v.level, v.title, v.person, v.party, v.job_status, v.reports_to, v.duties
  FROM (VALUES
    (v_app_4b, 'الإدارة العليا', 'مسؤول التكنولوجيا', 'سامح ياسين', 'شركتنا', 'معيّن', 'فهد', 'مسؤول التكنولوجيا، الاعتماد الفني وإدارة المشروعات الرقمية والأمان والأصول التقنية'),
    (v_app_4b, 'الإدارة العليا', 'مهندس البنية التحتية والشبكات', 'عماد', 'استشاري', 'معيّن', 'سامح ياسين', 'إدارة البنية التحتية بالمقر، TP-Link ER8411، السنترال 604A، WE، والربط الحكومي تحت إشراف سامح ياسين'),
    (v_app_4b, 'الإدارة العليا', 'مالك الشركة', 'فهد', 'شركتنا', 'معيّن', NULL, 'الاعتماد الاستثماري والتعاقدي والاستراتيجي العام'),
    (v_app_4b, 'الإدارة العليا', 'مدير المالية', 'هاني', 'شركتنا', 'معيّن', 'فهد', 'الإدارة المالية، فوري، الفواتير الضريبية ETA، والرقابة المالية للمنظومة'),
    (v_app_4b, 'الإدارة العليا', 'محاسب مراجعة', 'أشرف', 'شركتنا', 'معيّن', 'هاني', 'مراجعة الفواتير والتسويات المحاسبية تحت إشراف هاني'),
    (v_app_4b, 'إدارة المنتج والمشروع', 'مدير العمليات', 'عمرو وموفق', 'شركتنا', 'معيّن', 'سامح ياسين', 'تشغيل الأسطول، الكباتن، الكول سنتر، والتسعير'),
    (v_app_4b, 'الهندسة والتطوير', 'شركة التطوير البرمجي', 'قيمة تك (ValueTech)', 'مقاول خارجي', 'معيّن', 'سامح ياسين', 'تطوير تطبيقات 4B ووكالة ودارو ولوحات الإدارة'),
    (v_app_4b, 'الهندسة والتطوير', 'مساعد الدعم الفني', 'أحمد عبيد', 'شركتنا', 'معيّن', 'سامح ياسين', 'الدعم الفني المباشر وصيانة الأنظمة بالمقر تحت إشراف سامح ياسين وعماد'),
    (v_app_4b, 'الجودة', 'ضمان الجودة (QA)', 'شاغر — قيد التعيين', 'شركتنا', 'شاغر', 'سامح ياسين', 'اختبار التطبيقات ومطابقة فيجما وتقارير الباجز'),
    (v_app_4b, 'الأعمال والدعم', 'مستشار قانوني', 'محمد مصطفى', 'استشاري', 'معيّن', 'فهد', 'تراخيص LTRA، حماية الملكية الفكرية، ومراجعة العقود الرسمية'),
    (v_app_wikala, 'الإدارة العليا', 'إدارة المشروعات الرقمية', 'سامح ياسين', 'شركتنا', 'معيّن', 'فهد', 'استلام الكود والـ Keystore وإدخال حساب المطور (التشغيل مؤجل لما بعد 4B)'),
    (v_app_daro, 'الإدارة العليا', 'إدارة المشروعات الرقمية', 'سامح ياسين', 'شركتنا', 'معيّن', 'فهد', 'إدارة حصر عيوب Figma الـ 8 والتنسيق مع كريم لشركات السياحة (التنفيذ مؤجل لما بعد 4B)'),
    (v_app_daro, 'الأعمال والدعم', 'تنسيق شركات السياحة والفنادق', 'كريم', 'شركتنا', 'معيّن', 'سامح ياسين', 'التعاقدات المبدئية مع شركات السياحة والفنادق لدارو'),
    (v_app_4b, 'الدعاية والتسويق', 'مسؤول التسويق والدعاية', 'محمد محسن', 'فريق الدعاية (عقد سنوي)', 'معيّن', 'الإدارة', 'نشر أسماء التطبيقات الثلاثة (4B، WIKALA، DARO) واستدامة الدعاية لمدة عام'),
    (v_app_4b, 'الدعاية والتسويق', 'عضو دعاية وتسويق (شاغر 1)', 'شاغر 1 (قيد التعيين)', 'فريق الدعاية (عقد سنوي)', 'شاغر', 'محمد محسن', 'استكمال فريق الدعاية المكون من 4 أفراد'),
    (v_app_4b, 'الدعاية والتسويق', 'مساعد دعاية وتسويق (شاغر 2)', 'شاغر 2 (قيد التعيين)', 'فريق الدعاية (عقد سنوي)', 'شاغر', 'محمد محسن', 'تنفيذ ومتابعة خطط النشر الشهرية للتطبيقات الثلاثة'),
    (v_app_4b, 'الدعاية والتسويق', 'مساعد دعاية وتسويق (شاغر 3)', 'شاغر 3 (قيد التعيين)', 'فريق الدعاية (عقد سنوي)', 'شاغر', 'محمد محسن', 'تنفيذ ومتابعة خطط النشر الشهرية للتطبيقات الثلاثة')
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
  assigned_by TEXT DEFAULT 'سامح ياسين',
  priority TEXT NOT NULL DEFAULT 'عالية',
  status TEXT NOT NULL DEFAULT 'لم يبدأ',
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
  branch_manager_name TEXT DEFAULT 'سامح ياسين',
  cto_name TEXT DEFAULT 'سامح ياسين',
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
  knowledge_status TEXT DEFAULT 'جاري',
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
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS knowledge_status TEXT DEFAULT 'جاري';
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS priority_tier TEXT DEFAULT 'عام';

CREATE TABLE IF NOT EXISTS public.meshawir_project_milestones (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES public.projects(id) ON DELETE CASCADE,
  phase_code TEXT,
  title TEXT NOT NULL,
  target_date DATE,
  completion_percentage INT DEFAULT 0,
  status TEXT DEFAULT 'جاري',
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
  status TEXT DEFAULT 'قيد التسليم',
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
  contractor_name TEXT DEFAULT 'شركة الأصدقاء للأنظمة الأمنية (علي)'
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
  status TEXT NOT NULL DEFAULT 'جاري',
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
  lead_counsel TEXT DEFAULT 'محمد مصطفى — مستشار قانوني',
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

DROP TABLE IF EXISTS public.meshawir_subsidiary_proposals;
DROP TABLE IF EXISTS public.meshawir_kaggle_research;

CREATE TABLE IF NOT EXISTS public.meshawir_general_ledger (
  id TEXT PRIMARY KEY,
  item_number INT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  amount_egp NUMERIC(12,2) DEFAULT 0,
  invoice_ref TEXT,
  status TEXT DEFAULT 'قيد التسليم',
  date_recorded DATE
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
  status TEXT NOT NULL DEFAULT 'لم يبدأ',
  owner TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Protected Operational Tables (36 Decisions, Suppliers, Invoices قيد التسليم, Payment Schedule, SLA, Backups, Audit, Master Registry)
CREATE TABLE IF NOT EXISTS public.decisions_log (
  id TEXT PRIMARY KEY,
  legacy_question_id TEXT,
  question_num INT NOT NULL,
  category TEXT NOT NULL,
  question_text TEXT NOT NULL,
  options JSONB DEFAULT '[]'::jsonb,
  suggested_option TEXT DEFAULT '',
  selected_option TEXT DEFAULT '',
  selected_options JSONB DEFAULT '[]'::jsonb,
  custom_answer TEXT DEFAULT '',
  resolution_status TEXT DEFAULT 'answered',
  assigned_to TEXT DEFAULT '',
  decided_by TEXT NOT NULL,
  decided_at TIMESTAMPTZ NOT NULL,
  needs_review BOOLEAN DEFAULT FALSE,
  review_note TEXT DEFAULT '',
  source_version TEXT DEFAULT 'v2026-11-29-json',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tax_id TEXT,
  category TEXT NOT NULL,
  contact_name TEXT,
  phone TEXT,
  email TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invoices (
  id TEXT PRIMARY KEY,
  supplier_id TEXT REFERENCES public.suppliers(id) ON DELETE SET NULL,
  invoice_no TEXT NOT NULL,
  eta_uuid TEXT,
  issue_date DATE,
  subtotal NUMERIC(12,2) DEFAULT 0,
  vat NUMERIC(12,2) DEFAULT 0,
  total NUMERIC(12,2) DEFAULT 0,
  is_tax_invoice BOOLEAN DEFAULT FALSE,
  delivery_status TEXT NOT NULL DEFAULT 'قيد التسليم',
  title TEXT NOT NULL,
  notes TEXT,
  last_verified_at DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_schedule (
  id TEXT PRIMARY KEY,
  vendor TEXT NOT NULL,
  reference TEXT NOT NULL,
  title TEXT NOT NULL,
  installment_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  cycle TEXT NOT NULL,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'مجدول',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sla_agreements (
  id TEXT PRIMARY KEY,
  provider_name TEXT NOT NULL,
  service_name TEXT NOT NULL,
  uptime_target_pct NUMERIC(5,2),
  response_target_minutes INT,
  penalty_clause TEXT,
  contract_ref TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.backup_jobs (
  id TEXT PRIMARY KEY,
  job_name TEXT NOT NULL,
  target_system TEXT NOT NULL,
  schedule_cron TEXT NOT NULL,
  retention_days INT NOT NULL DEFAULT 30,
  last_run_at TIMESTAMPTZ,
  last_status TEXT NOT NULL DEFAULT 'never_run',
  storage_location TEXT NOT NULL,
  notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_log (
  id TEXT PRIMARY KEY,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  action TEXT NOT NULL,
  old_values JSONB,
  new_values JSONB,
  changed_by TEXT NOT NULL,
  changed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.master_registry (
  id INT PRIMARY KEY,
  category TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  owners TEXT NOT NULL,
  status TEXT NOT NULL,
  verified BOOLEAN DEFAULT FALSE,
  verified_by TEXT DEFAULT '',
  verified_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.archived_questions (
  id TEXT PRIMARY KEY,
  original_id TEXT NOT NULL,
  category TEXT NOT NULL,
  question TEXT NOT NULL,
  archive_reason TEXT NOT NULL,
  archived_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE VIEW public.v_due WITH (security_invoker = true) AS
  SELECT 'الاتصالات' AS cat, name AS item, amount, due_date, (due_date - CURRENT_DATE) AS days_left
  FROM public.telecom_lines WHERE due_date IS NOT NULL
  UNION ALL
  SELECT 'الدومينات والاستضافة', name, amount, due_date, (due_date - CURRENT_DATE)
  FROM public.domains WHERE due_date IS NOT NULL
  UNION ALL
  SELECT 'مزودو الخدمات', name, amount, due_date, (due_date - CURRENT_DATE)
  FROM public.providers WHERE due_date IS NOT NULL
  UNION ALL
  SELECT 'جدول الدفعات WE', title, installment_amount, due_date,
    CASE WHEN due_date IS NOT NULL THEN (due_date - CURRENT_DATE) ELSE NULL END AS days_left
  FROM public.payment_schedule WHERE due_date IS NOT NULL OR status = 'مجدول';

-- ==============================================================================
-- PART 3: LATEST DATA UPSERTS & OUT-OF-SCOPE CLEANUP
-- ==============================================================================

-- 1. Enterprise
INSERT INTO public.meshawir_enterprises (id, name, legal_name, commercial_register, tax_number, duns_number_status, headquarters_address, ceo_name, branch_manager_name, cto_name)
VALUES (
  'ent-mashawer',
  'مشاوير للمنصات الرقمية',
  'شركة مشاوير للمنصات الرقمية وخدمات النقل الذكي ذ.م.م',
  '662709268 (يحتاج مطابقة أصل السجل التجاري مقابل البطاقة الضريبية 757315518)',
  '757315518',
  'قيد الاستخراج والتحديث (يحتاج تحققاً من الإتمام الفعلي)',
  '1، 6056 مدينة المعراج - بجوار كارفور زهراء المعادي - البساتين - القاهرة (المساحة التشغيلية 25.91م × 20.94م)',
  'فهد',
  'سامح ياسين',
  'سامح ياسين'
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

-- 2. Strictly Active Projects (6 Clean Projects: 4B Unified, WIKALA, DARO, Maadi HQ, NOC, Marketing)
DELETE FROM public.projects WHERE id IN ('proj-kaggle-ucp', 'proj-agouza-restaurant', 'proj-app4-future');

INSERT INTO public.projects (id, enterprise_id, name, code, category, status, knowledge_status, priority_tier, figma_completion_pct, description, repo_url, figma_url, live_url, apk_files, context_hints, db_info)
VALUES
('proj-4b', 'ent-mashawer', 'تطبيق 4B — منصة النقل الذكي واللوجستيات للعملاء (الاسم التاريخي: مشاوير / Veri / GA Ride / GoPlex)', '4B', 'الأولوية الأولى — نشط', 'نشط — الأولوية الأولى (قيد المراجعة والاختبار قبل الإطلاق)', 'جاري', 'الأولوية #1 (نشط)', 95, 'التطبيق التجاري المعتمد (4B / Four Brothers — الاسم الكودي السابق: GoRide / GoPlex / GA Ride / Veri). يشمل 4 فئات مركبات بحدود تشغيل صارمة (نصف النقل Pickup للطرود والبضائع فقط لا للركاب)، ميزة Add Stop متعددة المحطات، منظومة 4B Prepaid Trips للشركات (قيد التطوير)، وبنية NestJS 10 + Prisma + PostgreSQL 16 + PostGIS 3.4 + Redis 7 (BullMQ 21 queues + Socket.IO) + Next.js Admin + Ubuntu 22.04/24.04 على خوادم WE.', 'https://github.com/mashweer/4b-passenger-app', 'https://www.figma.com/design/ulWwUzLnKThS2cfJWDetX6/%D9%85%D8%B4%D8%A7%D9%88%D9%8A%D8%B1---backlog?node-id=221-63531', 'https://admin.4b.com.eg', '[{"id":"apk-4b-1","version":"v1.4.2-beta","buildNumber":142,"fileName":"4B_Passenger_v1.4.2_release.apk","fileSize":"34.8 MB","status":"جاهز للاختبار — مطلوب فحص MobSF قبل التجارب الحية"},{"id":"apk-4b-drv","version":"v2.4.1-rc","buildNumber":241,"fileName":"Mashweer_Driver_4B.apk","fileSize":"42.5 MB","status":"تطبيق كابتن مشاوير المستقل"}]'::jsonb, '["تأكيد مرجعي: GoRide هو الاسم الكودي لتطبيق 4B (Package IDs: com.qeema.go_ride_user & com.qeema.go_ride_captain، شعار #32639e) ويعمل على PostgreSQL 16 + PostGIS + Prisma + NestJS","التمييز الحاسم: تطبيق 4B للعملاء منفصل تماماً عن تطبيق كابتن مشاوير (Captain Mashawir)","حوكمة التحقق: وجود ميزة في Figma أو المحاكي Android Emulator API 37 لا يثبت تشغيلها الفعلي — مطلوب GPS Integrity Test 01 على هاتف حقيقي وفحص MobSF للـ APK","شاشات العميل والكابتن المؤكدة: Trip/Reserve/Intercity/Scooter/Comfort/XL + طرود To Building/To Door (Small–XL حتى 20 كجم) + مزايدة السعر ومستوى Bronze؛ وظهر خطأ Google Play Services على شاشة الكابتن أثناء اختبار أغسطس 2026","التوصيل متعدد المحطات موجود فعلياً باسم Add Stop داخل المنظومة وهو مدمج بالكامل ضمن نطاق 4B","نتائج تدقيق 5 نوفمبر 2026: (1) 1 من 21 BullMQ queue فقط له processor، (2) CSP تحجب بحث المدن بالإنتاج، (3) Next.js Admin خرائطه ما زالت Leaflet/OSM، (4) NestJS 10 يحتاج ترقية لـ 11، (5) Cloudinary غير مرسل ويوقف الإطلاق، (6) شاشة 802-20710 للمكالمات المقنّعة (Agora vs بدون VoIP) لم تُبنَ بعد، (7) تدوير المفاتيح المرسلة سابقاً بالمحادثات","ملخص SERVER-REQUIREMENTS.md ونموذج WE IaaS: hostname الموحّد admin.goride.eg (دومين goride.eg بانتظار الاعتماد)، منافذ :3000 للـ API و:3001 للوحة، فحص /health و/ready، دعم WebSocket /socket.io بـ timeout >= 600s، دمج API+Worker+Admin في VM Linux واحدة (بدون Windows VMs)، مع ترك Staging وتعارض OTP (WhatsApp vs Twilio) قيد الحسم"]'::jsonb, '{"engine":"PostgreSQL 16 + PostGIS 3.4 + Redis 7 (BullMQ 21 Queues) + NestJS 10/11 + Prisma (WE Cloud)","tables":["trips","passengers","captains","saved_addresses","ride_ratings","bidding_offers","wallets","fawry_transactions","coupons"]}'::jsonb),
('proj-captain-mashawir', 'ent-mashawer', 'تطبيق كابتن مشاوير (Captain Mashawir — واجهة مستقلة مرتبطة بـ 4B)', 'CAPTAIN-4B', 'الأولوية الأولى (ب) — نشط', 'نشط ومرتبط بـ 4B — مطلوب اختبار رحلة End-to-End على هاتف حقيقي', 'جاري', 'الأولوية #1B (نشط)', 95, 'تطبيق السائق/الكابتن المستقل المربوط بمنظومة 4B؛ يدعم تسجيل الكابتن والمركبة والمستندات، التحقق من الوجه/الشخصية (CompreFace Liveness داخل مصر)، Online/Offline، استقبال وقبول الطلبات عبر 4 فئات مركبات، التتبع اللحظي، المحفظة والتسويات، وتأكيد التسليم/SOS.', 'https://github.com/mashweer/4b-captain-app', 'https://www.figma.com/design/ulWwUzLnKThS2cfJWDetX6/%D9%85%D8%B4%D8%A7%D9%88%D9%8A%D8%B1---backlog', '', '[{"id":"apk-cap-1","version":"v2.4.1-rc","buildNumber":241,"fileName":"Mashweer_Driver_4B.apk","fileSize":"42.5 MB","status":"يحتاج اختبار حقيقي بعيداً عن المحاكي"}]'::jsonb, '["تجربة 23 نوفمبر 2026 تمت على محاكي Android API 37 ولا تصلح كدليل أمان GPS أو جاهزية إطلاق","متطلبات اختبار End-to-End الـ 5: حساب كابتن تجريبي + حساب عميل تجريبي + لوحة إدارة + هاتف أندرويد حقيقي + تجربة دورة كاملة من الإنشاء حتى الإغلاق","احتفاظ صور التحقق من الوجه 1–3 أسابيع على خوادم داخل مصر (WE / MIST) بدون Backup طويل الأمد ينتظر الاعتماد القانوني والأمني النهائي"]'::jsonb, '{"engine":"WE Cloud Isolated VM + Docker + Ubuntu + CompreFace + PostGIS","tables":["captains","captain_documents","vehicle_categories","trip_offers","captain_wallets","liveness_checks"]}'::jsonb),
('proj-daro', 'ent-mashawer', 'منصة دارو (Daro Super App — منصة خدمات متكاملة للزوار العرب والسياح ورجال الأعمال والطلاب في مصر)', 'DARO', 'مؤجل مؤقتاً حتى استلام 4B', 'مؤجل مؤقتاً — ملف فيجما يضم 9 صفحات وبها 8 ملاحظات ومشكلات مراجعة (24 نوفمبر 2026)', 'مؤجل', 'مؤجل #3 (بعد تشغيل 4B)', 70, 'سوبر آب مخصص للزوار العرب والسياح ورجال الأعمال والطلاب القادمين إلى مصر (لا يستهدف المصريين كشريحة تسويقية رئيسية) عبر حساب موحد يضم 5 أدوار منطقية. يشمل 6 قطاعات: (1) الإقامة والعقارات، (2) السيارات والنقل + 4B، (3) الطيران والفنادق (طيران داخلي داخل مصر فقط عبر Amadeus / EgyptAir NDC)، (4) المطاعم والأكل المنزلي، (5) الخدمات الطبية، (6) خدمات الترجمة والإرشاد والطلاب والتنظيف والصيانة.', 'https://github.com/mashweer/daro-cargo-system', 'https://www.figma.com/design/aR1aanpRzGL7aMoxROGgt5/Daro?node-id=3214-2', 'https://daro.eg', '[]'::jsonb, '["الهوية والأصول المؤكدة: ألوان دارو #284270 و#f26400، وإعلان VIP بمطار الكويت الدولي (~مايو 2026)؛ وبقرار ما بعد 21 أغسطس 2026 تم رفع دارو مؤقتاً من بوابة mashawer.com.eg لحين الجاهزية","قيد جغرافي صارم: حجز الطيران في دارو يقتصر على الطيران الداخلي داخل مصر فقط (Amadeus / EgyptAir NDC)","توقف التحليل الآلي في قيمة تك بعد ~44 دقيقة بسبب حد الـ Credit/Quota (إعادة الضبط 30 نوفمبر 2026)","8 عيوب موثقة في Figma بتاريخ 24 نوفمبر: تناقض الأرقام (25,000 / 3,200 / 1,000 / 40,000 / 15% / 10%)، تواريخ 2024–2028، 13 شيك، عدم وضوح حجز vs حجز مبدئي، وانقطاع مسار الدفع والتأكيد","مجدول للنشر الدعائي التدريجي في شهر 2 (فبراير) بعد إطلاق 4B في ديسمبر ووكالة في يناير","سياق تاريخي من التأسيس الأولي: وُصف دارو مبدئياً كفكرة شبيهة بـ Airbnb للعقارات والخدمات مع عبارة «ما سيتم لدارو سيتم لوكالة» ثم توسّع لسوبر آب السياح والزوار، ولم يصله مستند فني منفصل بعد"]'::jsonb, '{"engine":"قيد التأجيل حتى استلام وتشغيل 4B","tables":["users","property_owners","service_providers","medical_roles","domestic_flights","stays_bookings","restaurants_homefood"]}'::jsonb),
('proj-wekala', 'ent-mashawer', 'منصة وكالة (WIKALA — سوق النخبة الذكي: بيع، مزاد، ومقايضة Marketplace)', 'WEKALA', 'مؤجل مؤقتاً حتى استلام 4B', 'مؤجل مؤقتاً لحين استلام وتشغيل 4B (نموذج العمولات والرسوم غير محسوم نهائياً)', 'مؤجل', 'مؤجل #3 (بعد تشغيل 4B)', 80, 'منصة Marketplace إلكترونية ("وكالة – سوق النخبة الذكي: بيع، مزاد، ومقايضة") تستهدف الأفراد والتجار والمتاجر وأصحاب المنتجات. تتكون من 5 وحدات أساسية: الإعلانات المبوبة والبيع المباشر، Buy Now، المزادات (Auctions)، المقايضة (Barter)، وصفحات التجار الموثقين — دون ربطها حالياً بهيكل عمولات أو تشغيل نهائي معتمد.', 'https://github.com/mashweer/wekala-fleet-management', 'https://www.figma.com/design/oYxkmwZcGae674BRA5ZOen/Wikala', 'https://wekala.mashawer.com.eg', '[{"id":"apk-w-1","version":"v1.2.0","buildNumber":12,"fileName":"WIKALA_v1.2.apk","fileSize":"28.7 MB","status":"يحتاج تحققاً ومطابقة مع السورس الفعلي"}]'::jsonb, '["يُكتب بالإنجليزية WIKALA ويعمل بنموذج Marketplace (بيع، مزاد، مقاىضة) وليس تطبيق إدارة مناديب أو رحلات","البيئة التقنية المؤكدة من ملف المطور: MongoDB 7 + Redis 7 (نطاقات التطوير wikala.app و wikala-back.nodeteam.site)","حسابات الخدمات الحالية الحاملة لاسم وكالة (wikala-vision، Wikala OTP، مشروع Agora Wikala) مستخدمة مؤقتاً عبر حسابات مشاوير وتُفصل لاحقاً عند التشغيل","نسب العمولات، رسوم الإعلانات، سياسات الدفع والضمان، وهيكلة فريق التشغيل غير محسومة نهائياً وتحتاج تحققاً بعد إطلاق 4B","ثغرات كود THIRD-PARTY-PROVIDERS.md (مسار المطور A:\\qeema\\wikala\\* ومرسل no-reply@wikala.app): تعارض متغيرات الإشعارات (FIREBASE_* بالكود مقابل FCM_* بـ .env.example)، نقص مفاتيح Paymob/Stripe/Social Login، قناة SMS OTP وOCR/Liveness/Face-match ما زالت stub (غياب @google-cloud/vision ورمي خطأ LIVENESS_PROVIDER_URL بالإنتاج)، وضبط Cloudinary على SHA-256، واتفاقية Paymob تستلزم أسابيع مع أوراق الشركة والحساب البنكي"]'::jsonb, '{"engine":"MongoDB 7 + Redis 7 (تطوير على wikala-back.nodeteam.site — التشغيل مؤجل لبعد 4B)","tables":["listings","buy_now_orders","auctions","barter_offers","verified_merchants","escrow_ledger"]}'::jsonb),
('proj-maadi-hq', 'ent-mashawer', 'البنية التحتية وغرفة سيرفرات مقر المعادي (Maadi HQ IT)', 'MAADI-HQ-IT', 'بنية تحتية', 'في الإنتاج والتشغيل الفعلي', 'مؤكد', 'بنية مقر المعادي (مُفعّل)', 100, 'المقر الرئيسي بالمعراج المعادي بإشراف سامح ياسين (مسؤول التكنولوجيا) وتشغيل البنية التحتية لعماد (مهندس البنية التحتية والشبكات): راك Perla 27U، جدار الحماية والراوتر TP-Link ER8411، سنترال Grandstream 604A، سيسكو 3850 48P، سيرفر Dell R640، محطتي HP Z440، 16 كاميرا 5MP + NVR 4K، و3 أجهزة ديل مكتبية.', 'https://github.com/mashweer/maadi-infrastructure', '', 'https://mashawer.com.eg', '[]'::jsonb, '["بوابة mashawer.com.eg (أغسطس 2026): استضافة EC Host1 (cPanel 2083، IP 144.76.103.15، LiteSpeed) + WordPress 7.0.3 + Hello Elementor + Elementor 4.2.2 + ACF 6.8.8 + إضافة Mashawer Content Manager 1.0 (مسار REST: /wp-json/wp/v2/mw_offer) — الاسم الإنجليزي الرسمي Mashawer for digital platforms","البريدات المؤكدة على البوابة: mashawer.eg@gmail.com (أدمن WP) وsupport@mashawer.com.eg وoperations@mashawer.com.eg (مع ملاحظة خطأ مطبعي opration@ في مسودة V3.5)","القرار الأحدث (مؤكد): شراء Static Public IP من مزود الخدمة (يتجاوز الاعتماد على DDNS القديم)","حالة العمل عن بُعد (قيد التنفيذ/يحتاج تحققاً): دراسة WireGuard VPN على ER8411 لـ 25–30 موظفاً باستخدام Grandstream Wave مع عزل الوصول للسنترال فقط","أصل تاريخي موثق (يحتاج تحققاً من وضعه الحالي): ذكر خادم Dell PowerEdge R730 + Windows Server Standard + 20 CALs في مرحلة سابقة — لا يُخلط مع R640 الجديد"]'::jsonb, '{"engine":"Proxmox VE 8.x + TP-Link ER8411 (Static IP + WireGuard) + Cisco IOS-XE","tables":["vlans","firewall_rules","pbx_extensions","nvr_streams","dhcp_leases","rack_ports"]}'::jsonb),
('proj-4b-operations-noc', 'ent-mashawer', 'غرفة عمليات ومراقبة 4B (4B Operations NOC)', '4B-OPS-NOC', 'عمليات وتشغيل', 'في الإنتاج والتجهيز', 'جاري', 'تشغيل 4B بالمعادي', 100, 'غرفة العمليات المركزية بالمعادي بقيادة موفق وعمرو وفريق خدمة العملاء ومحلل بيانات العمليات: تتابع لحظياً خوادم WE السحابية الثلاثة (4B-App, 4B-DB, 4B-Cache)، جدار F5 WAF، دوائر الفايبر وLTRA، والرد على مكالمات العملاء والكباتن عبر سنترال Grandstream 604A وWave.', 'https://github.com/mashweer/4b-operations-noc', '', 'https://ops.mashawer.com.eg', '[]'::jsonb, '["مراقبة زمن التأخير < 5ms وتجربة محاكاة الفشل DR"]'::jsonb, '{"engine":"PostgreSQL / PostGIS","tables":["trips_stream","active_drivers","sos_alerts","latency_metrics","audit_logs"]}'::jsonb)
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
('ms-4b-m1', 'proj-4b', 'M1 (W1-W2)', 'المرحلة 1: التشغيل الأساسي وإدارة الكباتن والركاب وفحص الكود وقاعدة البيانات', '2026-12-07', 90, 'جاري', 'استلام المستودع، قاعدة PostGIS، تدفق الرحلة الكامل من السيرفر، ومطابقة فيجما', 'سامح ياسين'),
('ms-4b-m2', 'proj-4b', 'M2 (W3)', 'المرحلة 2: التسعير الديناميكي والمزايدة 15ث وإغلاق الثغرات وBroadNet + Maps', '2026-12-14', 45, 'جاري', 'مؤقت 60ث للـ OTP، حماية الأسعار من السيرفر، روابط Cloudinary الموقعة، وتكامل برودنت', 'سامح ياسين وعمرو وموفق'),
('ms-4b-m3', 'proj-4b', 'M3 (W4-W5)', 'المرحلة 3: النواة المالية وفوري وكشف حساب المحفظة والاختبارات الميدانية', '2026-12-21', 20, 'جاري', 'بوابة فوري وWebhook موثق، تسويات الكباتن والضرائب، والاختبار الميداني بـ 4B', 'هاني والمطور'),
('ms-4b-m4', 'proj-4b', 'M4 (W6)', 'المرحلة 4: الحوكمة وفصل الصلاحيات وتسليم وكالة (WIKALA) ولوحات المكاتب', '2026-12-28', 15, 'لم يبدأ', 'صلاحيات RBAC، لوحات الوكلاء، وإصلاح ملاحظات الاختبار', 'سامح ياسين وعماد'),
('ms-4b-m5', 'proj-4b', 'M5 (W7)', 'المرحلة 5: اختبارات القبول النهائية UAT وتطبيق دارو وشهادات المنشأ والإطلاق', '2027-01-05', 10, 'لم يبدأ', 'إطلاق تجاري لـ 4B، استكمال شاشات دارو وماسح الباركود، Keystore، وتسوية قيمة تك', 'فهد والمستشار القانوني وسامح ياسين')
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  target_date = EXCLUDED.target_date,
  completion_percentage = EXCLUDED.completion_percentage,
  status = EXCLUDED.status,
  deliverables_summary = EXCLUDED.deliverables_summary,
  sign_off_by = EXCLUDED.sign_off_by;

-- 4. Team Profiles (14+ Members — Sameh Yassin #1 Tech Lead, Emad #2 Infrastructure)
INSERT INTO public.meshawir_team_profiles (id, full_name, short_name, title, category, efficiency_rate, email, phone, role_description, readiness_status, priority_order)
VALUES
('eng-sameh', 'سامح ياسين', 'سامح ياسين', 'مسؤول التكنولوجيا', 'leadership', 99, 'sameh@mashawer.com.eg', '01007500500', 'مسؤول التكنولوجيا (تحويلة 400 — إدارة تكنولوجيا المعلومات)، متابعة التطبيقات الثلاثة (4B، وكالة، دارو)، الإشراف على البنية التحتية والتطوير، Supabase، والمراجعة الفنية.', 'معيّن', 1),
('eng-emad', 'عماد', 'عماد', 'مهندس البنية التحتية والشبكات', 'leadership', 98, 'emad@mashawer.com.eg', '', 'مهندس البنية التحتية والشبكات (تحت إشراف مسؤول التكنولوجيا): تشغيل وصيانة مقر المعادي، راك 27U، السنترال 604A، راوتر TP-Link ER8411، سيرفرات WE والـ SSL VPN، والتنسيق مع LTRA.', 'معيّن', 2),
('investor-abu-khaled', 'فهد', 'فهد', 'مالك الشركة', 'leadership', 95, 'ceo@mashawer.com.eg', '', 'مالك الشركة (تحويلة 100 — الإدارة التنفيذية): الاعتماد التعاقدي والاستثماري والمالي العام.', 'معيّن', 3),
('admin-hany', 'هاني', 'هاني', 'مدير المالية', 'finance', 90, 'finance@mashweer.com.eg', '', 'مدير المالية: الحسابات، الاعتماد المالي، الفواتير الضريبية ETA، بوابة فوري، واشتراكات الكباتن والأرصدة.', 'معيّن', 4),
('admin-ashraf', 'أشرف', 'أشرف', 'محاسب مراجعة', 'finance', 90, 'finance@mashweer.com.eg', '', 'محاسب مراجعة بالإدارة المالية والمحاسبية تحت إشراف هاني: مطابقة الفواتير الضريبية والتسويات المحاسبية.', 'معيّن', 5),
('lawyer-mostafa', 'محمد مصطفى', 'محمد مصطفى', 'مستشار قانوني', 'legal', 95, 'legal@mashawer.com.eg', '', 'مستشار قانوني (تحويلة 300 — الشؤون القانونية): ملفات قيمة تك، تراخيص LTRA، إيداعات ITIDA، والعقود.', 'معيّن', 6),
('ops-amr', 'عمرو', 'عمرو', 'مدير العمليات', 'operations', 99, 'operation@mashweer.com.eg', '', 'مدير العمليات (تحويلة 700 — إدارة العمليات): إدارة الكباتن والحوافز ومتابعة التنفيذ الميداني وإطلاق 4B.', 'معيّن', 7),
('ops-mowaffaq', 'موفق', 'موفق', 'مدير العمليات', 'operations', 99, 'operation@mashweer.com.eg', '', 'مدير العمليات (تحويلة 701 — إدارة العمليات): متابعة التشغيل، الشكاوى، SOS، وتنسيق غرفة العمليات على السنترال.', 'معيّن', 8),
('mkt-mohsen', 'محمد محسن', 'محمد محسن', 'مسؤول التسويق والدعاية', 'marketing', 90, 'marketing@mashawer.com.eg', '', 'مسؤول التسويق والدعاية: تخطيط وتنفيذ نشر التطبيقات الثلاثة (4B، WIKALA، DARO) واستدامة الدعاية لمدة عام.', 'معيّن ومثبت', 9),
('eng-obeid', 'أحمد عبيد', 'أحمد عبيد', 'مساعد الدعم الفني', 'technical', 68, 'support@mashweer.com.eg', '', 'مساعد الدعم الفني (تحويلة 401 — إدارة تكنولوجيا المعلومات)، المشتريات الفورية بالبستان، وتجميع أجهزة Dell وشاشات HP تحت إشراف عماد وسامح ياسين.', 'معيّن', 10),
('support-team-5', 'بسام وفريق خدمة العملاء', 'خدمة العملاء', 'قائد فريق خدمة العملاء', 'operations', 92, 'support.lead@mashawer.com.eg', '', 'استقبال مكالمات العملاء والكباتن ومعالجة الشكاوى والتصعيدات ضمن إدارة خدمة العملاء.', 'معيّن', 11)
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
('prov-we-telecom', 'المصرية للاتصالات (WE Cloud & Fiber)', 'سيرفرات سحابية وفايبر وADSL', 'https://cloud.te.eg/portal', 'mashweer_telecom_admin', 'أحمد محرم وأحمد غريب (حساب WE: E6248558)', '01555053555', 'cloud-sales@te.eg', 'معتمد وموقع (6078927 و 6078933 + PO 1 SSL VPN)', '1,167,496 ج.م/سنوياً + رخصة SSL VPN (8,958 ج.م/سنة ex-VAT) + أرضي 0227549801 و 0225177224', 'المشغل الوطني المعتمد · E6248558', '["3 خوادم سحابية 4B (اختبار سرعة Ubuntu 19.37 Mbps بتاريخ 8/11)","F5 WAF + 7 SSL VPN (حساب E6248558)","فايبر 24Mbps + 6 فروع 4Mbps + أرضي 0227549801 و 0225177224"]'::jsonb),
('prov-vodafone-5g', 'فودافون مصر (صقر قريش - Vodafone 5G)', 'إنترنت 5G وراوتر H153-381', 'http://192.168.8.1', 'vodafone_maadi_hq', 'فرع صقر قريش', '', '', 'نشط وشغال فعلياً بالمقر', 'فاتورة #748994 (3,326.46 ج.م) + باقة 5G', 'شغال على ER8411 WAN2', '["Vodafone 5G على ER8411 WAN2","راوتر H153-381"]'::jsonb),
('prov-ec-egypt', 'المصرية EC (لوحة العملاء والـ DNS)', 'نطاقات واستضافة', 'https://clients.ec.com.eg/clientarea.php', 'mashawer_admin', 'محمد الحلو', '01551553434', 'info@ec.com.eg', 'نشط ومجدد حتى أغسطس 2027', '3,762 ج.م/سنة (دومين + Host1)', 'مزود النطاقات الرسمي', '["mashawer.com.eg","تجديد DNS / SSL"]'::jsonb),
('prov-cpanel-host1', 'استضافة الموقع (cPanel :2083)', 'استضافة ولوحة خادم', 'https://cpanel.mashawer.com.eg:2083', 'mashawer_admin', 'محمد الحلو (EC Host1)', '01551553434', 'info@ec.com.eg', 'نشط حتى 11 أغسطس 2027', 'IP: 144.76.103.15 (50GB LiteSpeed)', 'cPanel مباشر', '["WordPress 7.0.3","قواعد البيانات والنسخ"]'::jsonb),
('prov-webmail-2096', 'بريد الاستضافة (Webmail :2096)', 'بريد إلكتروني', 'https://mashawer.com.eg:2096', 'admin@mashawer.com.eg', 'محمد الحلو / سامح ياسين', '', 'admin@mashawer.com.eg', 'مفعل كمسار ويب ميل بديل', 'مشمول باستضافة EC Host1', 'Webmail مباشر', '["admin@","support@","operations@","finance@"]'::jsonb),
('prov-zoho-mail', 'بريد زوهو (Zoho Mail Admin)', 'بريد إلكتروني مؤسسي', 'https://mailadmin.zoho.com', 'admin@mashweer.com.eg', 'عماد وسامح ياسين', '', 'admin@mashweer.com.eg', 'نشط (5 حسابات مجانية)', 'Zoho Workplace Lite Free (5GB-10GB)', 'Zoho Super Admin', '["admin@","support@","info@","operation@","finance@"]'::jsonb),
('prov-broadnet', 'برودنت (BroadNet A2P SMS)', 'رسائل OTP وبث محلي لتطبيقات 4B ودارو ووكالة', 'https://gwe2s.broadnet.me:8443/websmpp/', 'mashawer (Client Ref: 219197)', 'support@broadnetme.com', '', 'support@broadnetme.com', 'نشط وممول (20,000 SMS · ETA SA/2026/668)', '10k OTP + 10k Bulk = 5,399.04 ج.م (InstaPay #901178292895) · Senders: 4B / Daro / Wikala / EPL / BROADNET', 'بوابة SMS المعتمدة · SMPP 196.204.229.70:8899', '["10,000 رسالة OTP + 10,000 رسالة Bulk","Sender IDs: 4B / Daro / Wikala / EPL / BROADNET","WebSMPP :8443 & SMPP 196.204.229.70:8899"]'::jsonb),
('prov-twilio', 'تويليو (Twilio Console)', 'رسائل OTP لوكالة ودارو + احتياطي', 'https://console.twilio.com', 'twilio_mashweer_sim', 'عماد وسامح ياسين', '', '', 'رصيد Trial $13.17 — جاري الترقية', 'رقم +19895850209 (دفع بالاستخدام)', 'بوابة دولية واحتياطية', '["Twilio OTP لتطبيقات WIKALA و Daro"]'::jsonb),
('prov-fawry', 'شركة فوري (Fawry Enterprise)', 'بوابة الدفع الإلكتروني وصرف الكباتن', 'https://fawry.com', 'FAWRY_MERCHANT_CODE_MASHWEER', 'هاني + مدير حساب فوري', '', '', 'جاري استكمال التعاقد وSandbox', 'تحصيل وصرف محافظ الكباتن', 'بوابة الدفع الرسمية لـ 4B', '["Webhook /api/v1/webhooks/fawry","صرف الكباتن"]'::jsonb),
('prov-cloudinary', 'كلاوديناري (Cloudinary)', 'تخزين الوثائق ورخص الكباتن المشفر', 'https://cloudinary.com', 'mashweer-cloud', 'admin@mashweer.com.eg', '', '', 'نشط — مطلوب خطة Private Delivery', 'SHA-256 HMAC (?exp=&sig=)', 'خزنة الوثائق السحابية', '["تخزين رخص القيادة والبطاقات بروابط موقعة"]'::jsonb),
('prov-google-maps', 'خرائط جوجل (Google Cloud & Maps)', 'الخرائط والتوجيه وحساب المسافات', 'https://console.cloud.google.com', 'admin@mashweer.com.eg', 'سامح ياسين وهاني', '', '', 'نشط — مطلوب تقييد 4 مفاتيح وميزانية', 'فوترة GCP الشهرية', 'محرك الخرائط', '["Routes / Geocoding / Places New"]'::jsonb),
('prov-firebase-4b', 'فايربيس (Firebase Console — 4B-App)', 'إشعارات الدفع FCM V1 & APNs', 'https://console.firebase.google.com', '4B-App', 'سامح ياسين', '', '', 'يحتاج تصحيح OAuth2 وربط Android/iOS', 'Spark / Blaze Plan', 'Firebase FCM V1', '["Android FCM","iOS APNs .p8"]'::jsonb),
('prov-github-mashweer', 'جيت هب (GitHub — منظمة mashweer)', 'مستودعات الأكواد البرمجية', 'https://github.com/mashweer', 'mashweer', 'سامح ياسين وعماد', '', '', 'نشط — استلام سورس 4B ووكالة ودارو', 'GitHub Organization', 'Code Custody', '["4b-passenger-app","4b-captain-app","daro-cargo-system"]'::jsonb),
('prov-supabase', 'سوبابيز (Supabase Cloud Dashboard)', 'قاعدة بيانات نظام المتابعة والتحليل', 'https://supabase.com/dashboard', 'salkyuytjvjxspxbawzg', 'سامح ياسين', '', '', 'نشط ومربوط بـ NOUB CRM', 'Supabase Managed Postgres', 'CRM Database', '["26 جدول تشغيلي","حفظ الصلاحيات والتسليم"]'::jsonb),
('prov-vercel-wikala', 'فيرسل (Vercel — wikala-admin-panel)', 'استضافة لوحة تحكم وكالة التجريبية', 'https://wikala-admin-panel.vercel.app/login', 'wikala-admin-panel', 'سامح ياسين', '', '', 'لوحة حية تم فحصها (مؤجل التشغيل)', 'Vercel Deployment', 'Vercel Admin', '["WIKALA Admin Staging"]'::jsonb),
('prov-figma-design', 'فيجما (Figma — Backlog / Wikala / Daro)', 'نماذج التصميم والشاشات المعتمدة', 'https://www.figma.com', 'mashawer-design-office', 'سامح ياسين وشركة قيمة تك', '', '', '95% لـ 4B · 8 ملاحظات بـ Daro', 'Figma Design Workspace', 'UI/UX Source', '["مشاوير backlog (221-63531)","Wikala","Daro (3214-2)"]'::jsonb),
('prov-stores-play-apple', 'متاجر التطبيقات (Google Play & Apple Dev)', 'نشر التطبيقات ورقم DUNS', 'https://play.google.com/console', 'com.qeema.go_ride_user', 'سامح ياسين وفهد', '', '', 'قيد التوثيق واستكمال DUNS', '$25 Play + $99/yr Apple', 'App Distribution', '["4B Passenger","Captain Mashawir"]'::jsonb),
('prov-er8411-604a-local', 'بوابات مقر المعادي (ER8411 & 604A & iDRAC9)', 'إدارة الراك والسنترال والشبكة المحلية', 'https://192.168.10.1', 'admin', 'عماد وسامح ياسين', '', '', 'تشغيل حي بمقر المعادي', '192.168.10.1 | .10.2 | .10.9 | .30.1:8089', 'Maadi HQ Local Ops', '["ER8411 Multi-WAN","Grandstream 604A","iDRAC9 / Proxmox"]'::jsonb),
('prov-friends-cctv', 'شركة الأصدقاء للأنظمة الأمنية (علي)', 'كاميرات المراقبة لمقر المعادي', 'http://192.168.20.100:8000', 'admin', 'علي (مورد خارجي)', '', '', 'معتمد لمقر المعادي', 'عرض المعادي 55,050 ج.م', 'مورد الأنظمة الأمنية', '["16 كاميرا Hikvision 5MP","NVR 16ch 4K + 4TB"]'::jsonb),
('prov-qeema-qts-redline', 'قيمة تك + QTS + رد لاين (شركاء التطوير والعتاد)', 'شركاء البرمجة وتوريد السيرفرات', 'https://qeematech.com', 'mashweer_corp', 'حازم (شركة قيمة تك) + مبيعات QTS/RedLine', '', '', 'شركة قيمة تك تحت خطة M1–M5 · QTS/RedLine', 'QTS 108,265.80 + RedLine 18,550 ج.م', 'التطوير وتوريد العتاد', '["تطوير 4B/وكالة/دارو","Dell R640 / Z440 / Cisco 3850"]'::jsonb)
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
  'rack-maadi-27u',
  'PERLA 27U SERVER ENCLOSURE — غرفة السيرفرات المصفحة بالمعادي',
  27,
  1000,
  19,
  'مقر المعراج بالمعادي - غرفة IT المصفحة (5.74م × 1.96م)',
  '4x مراوح سقفية + تكييف مخصص 24/7',
  'وحدة PDU 8 منافذ + UPS 1500VA (قيد التوريد)',
  'باب زجاجي مؤمّن بمفتاح لدى سامح ياسين (مسؤول التكنولوجيا) وعماد (مهندس البنية التحتية والشبكات)'
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  location = EXCLUDED.location,
  cooling_type = EXCLUDED.cooling_type,
  power_backup = EXCLUDED.power_backup,
  lock_status = EXCLUDED.lock_status;

INSERT INTO public.meshawir_rack_devices (id, rack_id, name, arabic_name, model, manufacturer, u_position_start, u_height, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes)
VALUES
('patch-panel-1', 'rack-maadi-27u', 'Patch Panel 24 Port #1', 'لوحة التوزيع الأولى Cat6 (المكاتب والكول سنتر والطابعة والهواتف)', 'Cat6 24-Port 1U Patch Panel', 'Perla / RedLine', 27, 1, 'patch_panel', 'PP1-24P-01', 'Passive', 'Passive', 0, 22, 'online', 'المنفذ PP1-07 مخصص لطابعة HP LaserJet Pro M404n بمكتب 5'),
('cisco-switch-48', 'rack-maadi-27u', 'Cisco Catalyst 3850-48P PoE+', 'سويتش سيسكو المركزي 48 بورت PoE+ (Dual 715W PSU + 4x 10G SFP+)', 'WS-C3850-48P-S Dual 715W', 'Cisco Systems', 26, 1, 'switch', 'FCW2148L0P9', '192.168.10.2', 'F4:0F:1B:7A:48:00', 340, 31, 'online', 'يدير جميع الـ VLANs (10, 15, 20, 30, 40, 50, 90-92, 99) ويربط ER8411 و604A وR640'),
('patch-panel-2', 'rack-maadi-27u', 'Patch Panel 24 Port #2', 'لوحة التوزيع الثانية Cat6 (الكاميرات الـ 16 والسيرفرات والواي فاي)', 'Cat6 24-Port 1U Patch Panel', 'Perla / RedLine', 25, 1, 'patch_panel', 'PP2-24P-02', 'Passive', 'Passive', 0, 22, 'online', 'توصيلات الكاميرات والواي فاي والسيرفرات مفحوصة بـ I-Pook PK65H'),
('dell-r640', 'rack-maadi-27u', 'Dell PowerEdge R640 + HP Z440 Vault', 'سيرفر ديل بلاتينيوم R640 (8x SAS/NVMe + 4x LACP + iDRAC9) + رف Z440 Proxmox', 'PowerEdge R640 (2x Xeon 8160 48C, 64GB ECC) + Z440 #1', 'Dell / HP Enterprise', 24, 1, 'server', '7X9K4R2 / Z440-01', '192.168.10.10 (iDRAC: .9 | Z440: .20)', 'D8:9E:F3:11:42:01', 560, 35, 'online', '4 منافذ LACP + iDRAC9 + Proxmox VE 8.x + حاويات Docker + خزنة الباك أب 3:00 ص'),
('rack-spacer-empty', 'rack-maadi-27u', '3U Airflow & Expansion Bay', 'مسافة تهوية وفصل حراري فارغة واضحة (U23–U21 · 3U Airflow Bay)', 'Clear Airflow Separation Bay', 'Perla', 21, 3, 'spacer', 'EMPTY-3U-BAY', 'N/A', 'N/A', 0, 23, 'online', 'عزل حراري حقيقي بعرض الراك بين R640 وأجهزة الصوت والمراقبة مع إظهار قضبان الراك'),
('nvr-16-ch', 'rack-maadi-27u', 'Hikvision 16-Channel 4K NVR', 'مسجل كاميرات المراقبة هيكفيجن 16 قناة 4K (هارد 4TB WD Purple)', 'DS-7616NI-I2/16P', 'Hikvision', 20, 1, 'nvr', 'HK-NVR-16-01', '192.168.20.100', 'C4:2F:90:3A:55:12', 140, 29, 'online', '16 قناة بدقة 5MP (منها 4 صوتية) + مخرج HDMI/VGA لشاشات المراقبة على VLAN 20'),
('grandstream-pbx-604a', 'rack-maadi-27u', 'Grandstream UCM6304A ("604A") IP PBX', 'السنترال الذكي جراند ستريم 604A (شاشة LCD + FXO 1-4 + FXS 1-2) [مُشغّل]', 'Grandstream UCM6304A Enterprise IP PBX', 'Grandstream Networks', 19, 1, 'pbx', 'GS-604A-MAADI', 'https://192.168.30.1:8089', '00:0B:82:94:12:3C', 45, 26, 'online', 'جديد ومشترى ومفعّل: يظهر شاشة LCD + WAN + LAN (Gi1/0/13) + الخط الأرضي الثاني راكب على FXO-1 + استقبال 100 على FXS-1'),
('tplink-er8411-fw', 'rack-maadi-27u', 'TP-Link ER8411 Enterprise Router & Firewall', 'جدار الحماية والراوتر المركزي TP-Link ER8411 (Multi-WAN + VPN) [مُشغّل]', 'TP-Link Omada ER8411 10G Multi-WAN Router & Firewall', 'TP-Link Omada', 18, 1, 'firewall', 'TPL-ER8411-01', '192.168.10.1', '70:4C:A5:10:E2:80', 60, 28, 'online', 'جديد ومشترى ومفعّل: يربط WAN1 (خط أرضي 1 WE ADSL) + WAN2 (Vodafone 5G) + WAN3 (جاهز لفايبر WE L3VPN) + ترنك LAN إلى سيسكو 3850')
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
('er8411-p1', 'tplink-er8411-fw', 1, 'WAN1 (RJ45)', 'active', 'راوتر خط أرضي 1 — إنترنت WE ADSL', 'uplink', 'خط أرضي 1 بالمعادي (WE ADSL)', '192.168.1.1 / PPPoE', '70:4C:A5:10:E2:81', 'WAN1 - WE ADSL', 90, '1000 Mbps Full', 0, 'yellow', NULL, 'شغال فعلياً الآن كمصدر إنترنت أرضي أساسي داخل ER8411'),
('er8411-p2', 'tplink-er8411-fw', 2, 'WAN2 (RJ45)', 'active', 'راوتر Vodafone 5G (فودافون الجيل الخامس)', 'uplink', 'باقة إنترنت Vodafone 5G بالمقر', '192.168.8.1 (Gateway)', '70:4C:A5:10:E2:82', 'WAN2 - Vodafone 5G', 90, '1000 Mbps Full', 0, 'red', NULL, 'شغال فعلياً الآن على ER8411 لموازنة الأحمال والسرعة العالية والطوارئ'),
('er8411-p3', 'tplink-er8411-fw', 3, 'WAN3 (SFP+)', 'standby', 'مسار فايبر المصرية للاتصالات WE L3VPN 24Mbps', 'uplink', 'سنترال المعادي ↔ القرية الذكية (PO 6078927)', '10.240.18.2', '70:4C:A5:10:E2:83', 'VLAN 90 - WE L3VPN', 90, '10G SFP+ Ready', 0, 'cyan', NULL, 'منفذ جاهز لوصول خط الفايبر خلال 4–6 أسابيع'),
('er8411-p4', 'tplink-er8411-fw', 4, 'LAN1 Trunk (10G SFP+)', 'active', 'ترنك الشبكة الرئيسي ↔ سويتش سيسكو 3850 (Gi1/0/33)', 'switch', 'قلب الشبكة الداخلية وتوزيع جميع VLANs', '192.168.10.1', '70:4C:A5:10:E2:84', 'All VLANs 802.1Q Trunk', 10, '10G Full Duplex', 0, 'blue', NULL, 'يمرر قواعد الجدار الناري وعزل الشبكات لكل أجهزة المقر'),
('gs604a-p1', 'grandstream-pbx-604a', 1, 'LAN (Gigabit)', 'active', 'سويتش سيسكو 3850 منفذ Gi1/0/13', 'switch', 'جهات اتصال القطاعات (100 مالك الشركة · 300 قانونية · 400-401 التكنولوجيا · 700-701 تشغيل)', '192.168.30.1', '00:0B:82:94:12:3C', 'VLAN 30 - VoIP PBX', 30, '1000 Mbps Full', 0, 'green', 13, 'واجهة الإدارة https://192.168.30.1:8089 + Grandstream Wave'),
('gs604a-p2', 'grandstream-pbx-604a', 2, 'WAN (SIP)', 'active', 'واجهة VoIP عبر TP-Link ER8411', 'firewall', 'دعم خطوط SIP والمكالمات المشفرة', '192.168.30.2', '00:0B:82:94:12:3D', 'VLAN 30 - VoIP PBX', 30, '1000 Mbps Full', 0, 'green', NULL, 'جاهز لربط SIP Trunks'),
('gs604a-p3', 'grandstream-pbx-604a', 3, 'FXO-1 (PSTN)', 'active', 'الخط الأرضي الثاني بالمعادي (0225177224)', 'uplink', 'مكالمات الركاب والكباتن والاستقبال (IVR)', '0225177224 (FXO-1)', 'Analog FXO-1', 'VLAN 30 - VoIP PBX', 30, 'Analog PSTN', 0, 'amber', NULL, 'الخط الأرضي الثاني 0225177224 (162892788@tedata.net.eg) موصل وشغال الآن'),
('gs604a-p4', 'grandstream-pbx-604a', 4, 'FXO-2..4', 'standby', 'منافذ خطوط أرضية للتوسع المستقبلي', 'uplink', 'احتياطي 3 خطوط خارجية', 'PSTN Expansion', 'Analog FXO 2-4', 'VLAN 30 - VoIP PBX', 30, 'Analog PSTN', 0, 'slate', NULL, 'جاهزة لإضافة خطوط خدمة عملاء إضافية'),
('gs604a-p5', 'grandstream-pbx-604a', 5, 'FXS-1 (Analog Port)', 'standby', 'منفذ FXS-1 الأنالوج المباشر بالمقر', 'voip_phone', 'متاح لربط فاكس أو هاتف طوارئ أنالوج (تحويلة 100 محجوزة لمالك الشركة فهد)', 'Analog FXS-1', 'Analog FXS-1', 'VLAN 30 - VoIP PBX', 30, 'Analog FXS', 0, 'green', NULL, 'يعمل في الطوارئ عند انقطاع الشبكة — الخطة تبدأ برقم 100 لمالك الشركة فهد'),
('gs604a-p6', 'grandstream-pbx-604a', 6, 'FXS-2', 'free', 'متاح لهاتف طوارئ إضافي', 'voip_phone', 'غير مخصص', '', 'Analog FXS-2', 'VLAN 30 - VoIP PBX', 30, 'Analog FXS', 0, 'slate', NULL, 'تذكرة MSH-IT-2026-084 لاستكمال ترقيم القطاعات وIVR'),
('c3850-p1', 'cisco-switch-48', 1, 'Gi1/0/1', 'active', 'محطة عمل عماد (مهندس البنية التحتية والشبكات)', 'workstation', 'مكتب 5 — تكنولوجيا المعلومات (PP1-01)', '192.168.10.12', 'A4:BB:6D:10:01:01', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 1, 'نقطة مهندس البنية التحتية والشبكات'),
('c3850-p2', 'cisco-switch-48', 2, 'Gi1/0/2', 'active', 'محطة عمل سامح ياسين (مسؤول التكنولوجيا)', 'workstation', 'مكتب 5 — تكنولوجيا المعلومات (PP1-02)', '192.168.10.11', 'A4:BB:6D:10:01:02', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 2, 'نقطة مسؤول التكنولوجيا'),
('c3850-p3', 'cisco-switch-48', 3, 'Gi1/0/3', 'active', 'جهاز المستشار القانوني محمد مصطفى', 'workstation', 'مكتب 4/6 — الشؤون القانونية (PP1-03)', '192.168.10.13', 'A4:BB:6D:10:01:03', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 3, 'ملفات قيمة تك وLTRA وITIDA'),
('c3850-p4', 'cisco-switch-48', 4, 'Gi1/0/4', 'active', 'جهاز مدير المالية هاني', 'workstation', 'مكتب 2 — الإدارة المالية (PP1-04)', '192.168.10.14', 'A4:BB:6D:10:01:04', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 4, 'بوابة الضرائب ETA وبوابة فوري'),
('c3850-p5', 'cisco-switch-48', 5, 'Gi1/0/5', 'active', 'جهاز مدير العمليات موفق', 'workstation', 'مكتب 3 — غرفة عمليات 4B (PP1-05)', '192.168.10.15', 'A4:BB:6D:10:01:05', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 5, 'متابعة الرحلات وطوارئ SOS'),
('c3850-p6', 'cisco-switch-48', 6, 'Gi1/0/6', 'active', 'جهاز مدير العمليات عمرو', 'workstation', 'مكتب 3 — غرفة عمليات 4B (PP1-06)', '192.168.10.16', 'A4:BB:6D:10:01:06', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 6, 'إدارة الكباتن والحوافز'),
('c3850-p7', 'cisco-switch-48', 7, 'Gi1/0/7', 'active', 'طابعة ليزر شبكية HP LaserJet Pro M404n', 'printer', 'مكتب 5 — مخرج الغرفة Room Drop PP1-07', '192.168.10.45', '3C:2A:F4:88:40:07', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'orange', 7, 'المنفذ المرجعي لطابعة التقارير والعقود وبوالص الشحن'),
('c3850-p8', 'cisco-switch-48', 8, 'Gi1/0/8', 'active', 'جهاز كول سنتر #1 (Dell OptiPlex Core i5)', 'workstation', 'القاعة المفتوحة — مقعد 1 (PP1-08)', '192.168.15.21', 'B8:CA:3A:15:00:08', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Full', 0, 'indigo', 8, 'شاشة HP 22" بكاميرا مدمجة'),
('c3850-p9', 'cisco-switch-48', 9, 'Gi1/0/9', 'active', 'جهاز كول سنتر #2 (Dell OptiPlex Core i5)', 'workstation', 'القاعة المفتوحة — مقعد 2 (PP1-09)', '192.168.15.22', 'B8:CA:3A:15:00:09', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Full', 0, 'indigo', 9, 'شاشة HP 22" بكاميرا مدمجة'),
('c3850-p10', 'cisco-switch-48', 10, 'Gi1/0/10', 'active', 'جهاز كول سنتر #3 (Dell OptiPlex Core i5)', 'workstation', 'القاعة المفتوحة — مقعد 3 (PP1-10)', '192.168.15.23', 'B8:CA:3A:15:00:10', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Full', 0, 'indigo', 10, 'شاشة HP 22" بكاميرا مدمجة'),
('c3850-p11', 'cisco-switch-48', 11, 'Gi1/0/11', 'standby', 'مخرج كول سنتر #4 (توسعة +5 أجهزة Dell)', 'workstation', 'القاعة المفتوحة — مقعد 4 (PP1-11)', '192.168.15.24', '', 'VLAN 15 - كول سنتر', 15, 'Auto 1G Ready', 0, 'indigo', 11, 'ضمن خطة استكمال 8 مقاعد فورية'),
('c3850-p12', 'cisco-switch-48', 12, 'Gi1/0/12', 'standby', 'مخرج كول سنتر #5 / محلل بيانات العمليات', 'workstation', 'القاعة المفتوحة — مقعد 5 (PP1-12)', '192.168.15.25', '', 'VLAN 15 - كول سنتر', 15, 'Auto 1G Ready', 0, 'indigo', 12, 'خرائط حرارية وتقارير التشغيل'),
('c3850-p13', 'cisco-switch-48', 13, 'Gi1/0/13', 'active', 'سنترال جراند ستريم Grandstream 604A (LAN)', 'pbx', 'راك U19 — السنترال المركزي (PP1-13)', '192.168.30.1', '00:0B:82:94:12:3C', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps Full', 0, 'green', 13, 'شغال ومربوط بالخط الأرضي الثاني 0225177224'),
('c3850-p14', 'cisco-switch-48', 14, 'Gi1/0/14', 'active', 'إدارة تكنولوجيا المعلومات (400 سامح ياسين · 401 أحمد عبيد)', 'voip_phone', 'مكتب 5 — قطاع IT 4xx (PP1-14 · Wave + IP)', '192.168.30.11', '00:0B:82:AA:30:14', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps PoE+', 8.4, 'green', 14, 'تحويلات إدارة تكنولوجيا المعلومات (400 و401)'),
('c3850-p15', 'cisco-switch-48', 15, 'Gi1/0/15', 'active', 'الإدارة والقانونية والعمليات (100 فهد · 300 قانونية · 700-701 عمليات)', 'voip_phone', 'غرف 1–4 (PP1-15 · Wave + IP)', '192.168.30.13', '00:0B:82:AA:30:15', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps PoE+', 12.6, 'green', 15, 'أرقام القطاعات الفعالة (100 و300 و700 و701)'),
('c3850-p16', 'cisco-switch-48', 16, 'Gi1/0/16', 'standby', 'توسعة قطاع التشغيل والكول سنتر (702+ مستقبلاً)', 'voip_phone', 'القاعة الكبرى المفتوحة (PP1-16)', '192.168.30.17', '00:0B:82:AA:30:16', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps PoE+', 0, 'green', 16, 'جاهز لإضافة تحويلات الموظفين الجدد ضمن قطاع 7xx'),
('c3850-p17', 'cisco-switch-48', 17, 'Gi1/0/17', 'active', 'مسجل كاميرات Hikvision 16ch 4K NVR', 'nvr', 'راك U20 — غرفة السيرفرات (PP2-01)', '192.168.20.100', 'C4:2F:90:3A:55:12', 'VLAN 20 - كاميرات CCTV', 20, '1000 Mbps Full', 0, 'purple', 1, 'معزول بالكامل على VLAN 20'),
('c3850-p18', 'cisco-switch-48', 18, 'Gi1/0/18', 'active', 'كاميرات 1 و 2 (المدخل والاستقبال صوتية)', 'camera', 'المدخل والاستقبال (PP2-02)', '192.168.20.11', 'C4:2F:90:20:01:02', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11.2, 'purple', 2, 'كاميرا 2 مزودة بميكروفون صوتي'),
('c3850-p19', 'cisco-switch-48', 19, 'Gi1/0/19', 'active', 'كاميرات 3 و 4 (البصمة وغرفة السيرفرات صوتية)', 'camera', 'ممر السيرفرات (PP2-03)', '192.168.20.13', 'C4:2F:90:20:03:04', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11.4, 'purple', 3, 'كاميرا 4 صوتية على باب غرفة السيرفرات'),
('c3850-p20', 'cisco-switch-48', 20, 'Gi1/0/20', 'active', 'كاميرات 5 و 6 (داخل السيرفرات + القاعة ركن 1)', 'camera', 'غرفة السيرفرات والقاعة (PP2-04)', '192.168.20.15', 'C4:2F:90:20:05:06', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 10.8, 'purple', 4, 'مراقبة راك 27U من الداخل'),
('c3850-p21', 'cisco-switch-48', 21, 'Gi1/0/21', 'active', 'كاميرات 7 و 8 (القاعة المفتوحة أركان 2 و 3)', 'camera', 'القاعة الكبرى (PP2-05)', '192.168.20.17', 'C4:2F:90:20:07:08', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 10.5, 'purple', 5, 'تغطية شاملة للكول سنتر'),
('c3850-p22', 'cisco-switch-48', 22, 'Gi1/0/22', 'active', 'كاميرات 9 و 10 (القاعة ركن 4 + عمليات صوتية)', 'camera', 'القاعة والعمليات (PP2-06)', '192.168.20.19', 'C4:2F:90:20:09:10', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11.2, 'purple', 6, 'كاميرا 10 صوتية بغرفة العمليات'),
('c3850-p23', 'cisco-switch-48', 23, 'Gi1/0/23', 'active', 'كاميرات 11 و 12 (الممر + المالية ومكتب 5 صوتية)', 'camera', 'الممر ومكتب 5 (PP2-07)', '192.168.20.21', 'C4:2F:90:20:11:12', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11, 'purple', 7, 'كاميرا 12 صوتية'),
('c3850-p24', 'cisco-switch-48', 24, 'Gi1/0/24', 'active', 'كاميرات 13–16 (QA، المطبخ، الواجهة، الطابعة)', 'camera', 'باقي المقر (PP2-08)', '192.168.20.23', 'C4:2F:90:20:13:16', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 14.5, 'purple', 8, 'مكتمل بكاميرات الأصدقاء 5MP'),
('c3850-p25', 'cisco-switch-48', 25, 'Gi1/0/25', 'active', 'Dell PowerEdge R640 — LACP Link 1', 'server', 'راك U24 — سيرفر الإنتاج (PP2-17)', '192.168.10.10', 'D8:9E:F3:11:42:01', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', 17, 'عضو في تجميع 4Gbps LACP'),
('c3850-p26', 'cisco-switch-48', 26, 'Gi1/0/26', 'active', 'Dell PowerEdge R640 — LACP Link 2', 'server', 'راك U24 — سيرفر الإنتاج', '192.168.10.10', 'D8:9E:F3:11:42:02', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', NULL, 'عضو في تجميع 4Gbps LACP'),
('c3850-p27', 'cisco-switch-48', 27, 'Gi1/0/27', 'active', 'Dell PowerEdge R640 — LACP Link 3', 'server', 'راك U24 — سيرفر الإنتاج', '192.168.10.10', 'D8:9E:F3:11:42:03', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', NULL, 'عضو في تجميع 4Gbps LACP'),
('c3850-p28', 'cisco-switch-48', 28, 'Gi1/0/28', 'active', 'Dell PowerEdge R640 — LACP Link 4', 'server', 'راك U24 — سيرفر الإنتاج', '192.168.10.10', 'D8:9E:F3:11:42:04', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', NULL, 'عضو في تجميع 4Gbps LACP'),
('c3850-p29', 'cisco-switch-48', 29, 'Gi1/0/29', 'active', 'وحدة إدارة سيرفر ديل iDRAC9 Enterprise', 'server', 'راك U24 — إدارة خارج النطاق OOB', '192.168.10.9', 'D8:9E:F3:11:42:09', 'VLAN 99 - إدارة معزولة', 99, '1000 Mbps Full', 0, 'red', NULL, 'تحكم وإعادة تشغيل السيرفر عن بعد'),
('c3850-p30', 'cisco-switch-48', 30, 'Gi1/0/30', 'active', 'محطة/سيرفر HP Z440 #1 (Proxmox VE & Docker)', 'server', 'راك U24 — بيئة الحاويات وخزنة الباك أب (PP2-18)', '192.168.10.20', 'E4:11:5B:C9:88:10', 'VLAN 50 - سيرفرات', 50, '1000 Mbps Full', 0, 'cyan', 18, 'تشغيل Proxmox VE 8.x + Docker + النسخ الليلي 3:00 ص'),
('c3850-p31', 'cisco-switch-48', 31, 'Gi1/0/31', 'active', 'خزنة مراقبة HP Z440 #2 (مكتب 5 — 3 شاشات)', 'workstation', 'مكتب 5 — إدارة ومراقبة (PP1-19)', '192.168.10.22', 'E4:11:5B:C9:88:22', 'VLAN 50 - سيرفرات', 50, '1000 Mbps Full', 0, 'cyan', 19, 'محطة التطوير والمراقبة الثلاثية'),
('c3850-p32', 'cisco-switch-48', 32, 'Gi1/0/32', 'active', 'جهاز البصمة والحضور ZKTeco Biometric', 'workstation', 'مدخل المقر — الإدارة وشؤون المقر (PP1-20)', '192.168.10.88', '00:17:61:10:88:32', 'VLAN 10 - إدارة وموظفون', 10, '100 Mbps Full', 0, 'blue', 20, 'بورت 4370 لبرنامج الحضور تحت إشراف مسؤول التكنولوجيا والإدارة'),
('c3850-p33', 'cisco-switch-48', 33, 'Gi1/0/33', 'active', 'جدار الحماية والراوتر TP-Link ER8411 (LAN Trunk)', 'firewall', 'راك U18 — البوابة الأمنية المركزية', '192.168.10.1', '70:4C:A5:10:E2:80', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Trunk', 0, 'yellow', NULL, 'يربط ER8411 بالسويتش لتمرير إنترنت WE ADSL + Vodafone 5G'),
('c3850-p34', 'cisco-switch-48', 34, 'Gi1/0/34', 'standby', 'منفذ احتياطي لإدارة VLAN 99 / اختبار WireGuard', 'firewall', 'بيئة عزل واختبار داخلية', '192.168.10.3', '', 'VLAN 99 - إدارة معزولة', 99, '1000 Mbps Full', 0, 'red', NULL, 'منفذ إدارة واختبار معزول احتياطي'),
('c3850-p35', 'cisco-switch-48', 35, 'Gi1/0/35', 'standby', 'مكتب البرمجة وضمان الجودة (شاغر — غرفة 7)', 'workstation', 'غرفة 7 — QA & Dev (PP1-21)', '192.168.10.35', '', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 21, 'مجهز لاختبار تطبيقات 4B ووكالة ودارو'),
('c3850-p36', 'cisco-switch-48', 36, 'Gi1/0/36', 'standby', 'مكتب الشؤون الإدارية (شاغر — غرفة 6)', 'workstation', 'غرفة 6 — شؤون المقر (PP1-22)', '192.168.10.36', '', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 22, 'جاهز لتسكين الشؤون الإدارية'),
('c3850-p37', 'cisco-switch-48', 37, 'Gi1/0/37', 'active', 'أكسس بوينت واي فاي Ubiquiti UniFi AP #1', 'access_point', 'سقف الصالة والاستقبال (PP2-21)', '192.168.10.150', '74:83:C2:40:37:01', 'VLAN 40 - واي فاي', 40, '1000 Mbps PoE+', 15.4, 'white', 21, 'بث شبكة الموظفين وشبكة الضيوف المعزولة'),
('c3850-p38', 'cisco-switch-48', 38, 'Gi1/0/38', 'standby', 'أكسس بوينت واي فاي UniFi AP #2 (غرف الإدارة)', 'access_point', 'سقف الممر الإداري (PP2-22)', '192.168.10.151', '', 'VLAN 40 - واي فاي', 40, 'PoE+ Ready', 0, 'white', 22, 'جاهز للتوسع في التغطية اللاسلكية'),
('c3850-p45', 'cisco-switch-48', 45, 'Gi1/0/45', 'active', 'دائرة 4B المباشرة الأساسية (WE Fiber PRI-4821)', 'uplink', 'سنترال المعادي ↔ سحابة 4B', '10.10.40.10', '00:1A:A1:91:45:01', 'VLAN 90-92 خطوط WE و4B', 91, '1000 Mbps Full', 0, 'cyan', NULL, 'اختبار زمن التأخير < 5ms'),
('c3850-p46', 'cisco-switch-48', 46, 'Gi1/0/46', 'standby', 'دائرة طوارئ 4B الاحتياطية (DR-4822)', 'uplink', 'مسار التحويل الفوري DR', '10.10.40.11', '00:1A:A1:92:46:01', 'VLAN 90-92 خطوط WE و4B', 92, '1000 Mbps Full', 0, 'orange', NULL, 'Failover تلقائي عند انقطاع الخط الأساسي'),
('c3850-p47', 'cisco-switch-48', 47, 'Gi1/0/47', 'active', 'إدارة السويتش Console / OOB Port', 'switch', 'إدارة شبكة المعادي', '192.168.10.2', 'F4:0F:1B:7A:48:47', 'VLAN 99 - إدارة معزولة', 99, '1000 Mbps Full', 0, 'red', NULL, 'SSH Management لسامح ياسين وعماد — بانتظار تنظيف وتثبيت جدول 1–48'),
('c3850-p48', 'cisco-switch-48', 48, 'Gi1/0/48', 'active', 'خط تجميع فايبر WE (24Mbps L3VPN Hub - PO 6078927)', 'uplink', 'المعادي ↔ القرية الذكية و6 محافظات', '10.50.10.1', '00:1A:A1:90:48:01', 'VLAN 90-92 خطوط WE و4B', 90, '1000 Mbps Full', 0, 'cyan', NULL, 'توريد 4–6 أسابيع عبر أحمد محرم'),
('c3850-p39', 'cisco-switch-48', 39, 'Gi1/0/39', 'free', 'مخرج توسعة القاعة الكبرى #1', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.39', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'),
('c3850-p40', 'cisco-switch-48', 40, 'Gi1/0/40', 'free', 'مخرج توسعة القاعة الكبرى #2', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.40', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'),
('c3850-p41', 'cisco-switch-48', 41, 'Gi1/0/41', 'free', 'مخرج توسعة القاعة الكبرى #3', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.41', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'),
('c3850-p42', 'cisco-switch-48', 42, 'Gi1/0/42', 'free', 'مخرج توسعة القاعة الكبرى #4', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.42', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'),
('c3850-p43', 'cisco-switch-48', 43, 'Gi1/0/43', 'free', 'مخرج توسعة القاعة الكبرى #5', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.43', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'),
('c3850-p44', 'cisco-switch-48', 44, 'Gi1/0/44', 'free', 'مخرج توسعة القاعة الكبرى #6', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.44', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد')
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
('line-we-adsl-1', '0227549801 · 162911334@tedata.net.eg', 'المصرية للاتصالات WE', 'خط أرضي 1 — WE ADSL (ER8411 WAN1)', 30, 'الخط الأرضي 0227549801 بمقر المعادي', 'راوتر WE ADSL ← TP-Link ER8411 WAN1', '192.168.1.1', '192.168.10.1', 500, '0227549801 / 162911334@tedata.net.eg', 'active', 'تم تشغيله فعلياً وربطه على TP-Link ER8411 WAN1'),
('line-vf-5g-live', 'VF-5G-MAADI-WAN2', 'فودافون مصر (Vodafone 5G)', '5G Wireless High-Speed WAN', 100, 'راوتر Vodafone 5G بالمقر', 'TP-Link ER8411 WAN2', '192.168.8.1', '192.168.10.1', 750, 'فاتورة #748994 + باقة 5G', 'active', 'شغال فعلياً الآن مع TP-Link ER8411 لرفع السرعة والاستقرار'),
('line-we-pstn-2', '0225177224 · 162892788@tedata.net.eg', 'المصرية للاتصالات WE', 'خط أرضي 2 — صوت وADSL احتياطي (Grandstream 604A FXO-1)', 30, 'الخط الأرضي 0225177224 بمقر المعادي', 'منفذ FXO-1 بسنترال Grandstream 604A', 'FXO-1', 'FXS-1', 250, '0225177224 / 162892788@tedata.net.eg', 'active', 'تم تركيبه على سنترال Grandstream 604A FXO-1 فعلياً'),
('line-4b-we-fiber', 'TE-CAI-4B-PRI-4821', 'المصرية للاتصالات WE', 'L3VPN Fiber 24Mbps + 6 Governorates (4Mbps ea)', 24, 'سنترال المعادي ↔ القرية الذكية', 'سويتش سيسكو Port 45/48 وER8411 WAN3', '10.10.40.10', '10.10.40.11', 30000, 'order#6078927 (360,000/yr · حساب E6248558)', 'active', 'توريد 4–6 أسابيع، وزمن تأخير مستهدف < 5ms')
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
('cam-01', 1, 'Hikvision 5MP IP Camera', 'مدخل الشارع الرئيسي والباب الخارجي للمقر', 1, '192.168.20.11', 18, FALSE, 'online'),
('cam-02', 2, 'Hikvision 5MP Audio IP', 'منطقة الاستقبال والباب الداخلي الرئيسي (صوتية)', 2, '192.168.20.12', 18, TRUE, 'online'),
('cam-03', 3, 'Hikvision 5MP IP Camera', 'جهاز البصمة ZKTeco والممر الفاصل', 3, '192.168.20.13', 19, FALSE, 'online'),
('cam-04', 4, 'Hikvision 5MP Audio IP', 'مدخل ومحيط غرفة السيرفرات المصفحة (صوتية)', 4, '192.168.20.14', 19, TRUE, 'online'),
('cam-05', 5, 'Hikvision 5MP IP Camera', 'داخل غرفة السيرفرات مواجهة كابينة راك Perla 27U', 5, '192.168.20.15', 20, FALSE, 'online'),
('cam-06', 6, 'Hikvision 5MP IP Camera', 'القاعة المفتوحة للكول سنتر — الركن الأول', 6, '192.168.20.16', 20, FALSE, 'online'),
('cam-07', 7, 'Hikvision 5MP IP Camera', 'القاعة المفتوحة للكول سنتر — الركن الثاني', 7, '192.168.20.17', 21, FALSE, 'online'),
('cam-08', 8, 'Hikvision 5MP IP Camera', 'القاعة المفتوحة للكول سنتر — الركن الثالث', 8, '192.168.20.18', 21, FALSE, 'online'),
('cam-09', 9, 'Hikvision 5MP IP Camera', 'القاعة المفتوحة للكول سنتر — الركن الرابع', 9, '192.168.20.19', 22, FALSE, 'online'),
('cam-10', 10, 'Hikvision 5MP Audio IP', 'مكتب إدارة العمليات (موفق وعمرو — صوتية)', 10, '192.168.20.20', 22, TRUE, 'online'),
('cam-11', 11, 'Hikvision 5MP IP Camera', 'الممر الداخلي للغرف الإدارية والمالية', 11, '192.168.20.21', 23, FALSE, 'online'),
('cam-12', 12, 'Hikvision 5MP Audio IP', 'مكتب الإدارة المالية والحسابات ومكتب 5 (صوتية)', 12, '192.168.20.22', 23, TRUE, 'online'),
('cam-13', 13, 'Hikvision 5MP IP Camera', 'محيط مكتب البرمجة والجودة (غرفة 7)', 13, '192.168.20.23', 24, FALSE, 'online'),
('cam-14', 14, 'Hikvision 5MP IP Camera', 'منطقة الخدمات والمطبخ الصغير', 14, '192.168.20.24', 24, FALSE, 'online'),
('cam-15', 15, 'Hikvision 5MP IP Camera', 'محيط النوافذ والواجهة الرئيسية للمقر', 15, '192.168.20.25', 24, FALSE, 'online'),
('cam-16', 16, 'Hikvision 5MP IP Camera', 'نقطة الطابعة المركزية M404n والممر الخلفي', 16, '192.168.20.26', 24, FALSE, 'online')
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
('ext-100', '100', 'فهد — مالك الشركة', 'الإدارة التنفيذية (قطاع 1xx)', 'Grandstream Wave (Desktop/Mobile)', '192.168.30.100 (Wave / SIP)', 15, 30, 'active'),
('ext-300', '300', 'محمد مصطفى — مستشار قانوني', 'الشؤون القانونية (قطاع 3xx)', 'Grandstream Wave / UCM6304A', '192.168.30.30 (Wave / SIP)', 15, 30, 'active'),
('ext-400', '400', 'سامح ياسين — مسؤول التكنولوجيا', 'إدارة تكنولوجيا المعلومات (قطاع 4xx)', 'Grandstream Wave Desktop & Mobile', '192.168.30.40 (Wave / SIP)', 14, 30, 'active'),
('ext-401', '401', 'أحمد عبيد — مساعد الدعم الفني', 'إدارة تكنولوجيا المعلومات (قطاع 4xx)', 'Grandstream Wave / UCM6304A', '192.168.30.41 (Wave / SIP)', 14, 30, 'active'),
('ext-700', '700', 'عمرو — مدير العمليات', 'إدارة العمليات والتشغيل (قطاع 7xx)', 'Grandstream Wave / UCM6304A', '192.168.30.70 (Wave / SIP)', 15, 30, 'active'),
('ext-701', '701', 'موفق — مدير العمليات', 'إدارة العمليات والتشغيل (قطاع 7xx)', 'Grandstream Wave / UCM6304A', '192.168.30.71 (Wave / SIP)', 15, 30, 'active')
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
('email-admin', 'admin@mashweer.com.eg', 'الإدارة العامة والتحكم بالأنظمة والخوادم والشبكات', 'العمليات والإدارة', 'نشط — يستلمه عماد لإدارة السحابة والموردين', '10 GB', 'فريق مشاوير المعادي', 'https://mail.zoho.com', 'نشط — يستلمه عماد لإدارة السحابة والموردين'),
('email-support', 'support@mashweer.com.eg', 'الدعم الفني وخدمة العملاء (بلاغات 4B ووكالة ودارو)', 'العمليات والإدارة', 'نشط — لمشرفي الكول سنتر تحت إشراف عماد وعمرو وموفق', '5 GB', 'فريق مشاوير المعادي', 'https://mail.zoho.com', 'نشط — لمشرفي الكول سنتر تحت إشراف عماد وعمرو وموفق'),
('email-info', 'info@mashweer.com.eg', 'المعلومات والاستفسارات العامة والشركاء والموقع الرسمي', 'العمليات والإدارة', 'نشط — لإدارة المقر والاستقبال', '5 GB', 'فريق مشاوير المعادي', 'https://mail.zoho.com', 'نشط — لإدارة المقر والاستقبال'),
('email-operation', 'operation@mashweer.com.eg', 'إدارة العمليات والتشغيل الميداني للرحلات والكباتن', 'العمليات والإدارة', 'نشط — مخصص لإدارة العمليات (موفق وعمرو)', '5 GB', 'فريق مشاوير المعادي', 'https://mail.zoho.com', 'نشط — مخصص لإدارة العمليات (موفق وعمرو)'),
('email-finance', 'finance@mashweer.com.eg', 'الإدارة المالية والفواتير وبوابات الدفع والتسويات', 'العمليات والإدارة', 'نشط — مخصص لـ هاني (مدير المالية)', '5 GB', 'فريق مشاوير المعادي', 'https://mail.zoho.com', 'نشط — مخصص لـ هاني (مدير المالية)')
ON CONFLICT (id) DO UPDATE SET
  role_title = EXCLUDED.role_title,
  status = EXCLUDED.status,
  notes = EXCLUDED.notes;

INSERT INTO public.meshawir_domains (id, domain_name, registrar, expiry_date, associated_project_id, status, notes)
VALUES
('dom-mashawer', 'mashawer.com.eg', 'المصرية لتكنولوجيا المعلومات EC (محمد الحلو)', '2027-08-09', 'proj-maadi-hq', 'active', 'النطاق الرسمي المسجل والمستضاف على Host1 حتى 11/08/2027؛ مقترح تجديده لسنتين'),
('dom-4b', 'admin.4b.com.eg', 'نطاق تشغيل لوحة 4B', '2027-08-09', 'proj-4b', 'active', 'لوحة تحكم عمليات تطبيق 4B'),
('dom-wikala', 'wikala.com.eg', 'جاري التسجيل الرسمي بالملكية الفكرية', '2027-09-01', 'proj-wekala', 'pending_registration', 'مؤجل لحين إطلاق 4B وتوفر السجل التجاري وشهادة المنشأ'),
('dom-daro', 'daro.eg', 'نطاق تطبيق دارو للزوار والسياح', '2027-09-01', 'proj-daro', 'pending_registration', 'مؤجل لحين إطلاق 4B واستيفاء مستندات التسجيل')
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  notes = EXCLUDED.notes;

-- Clean obsolete team profiles & providers
DELETE FROM public.meshawir_team_profiles
WHERE id IN ('tm-ali-qa', 'tm-sara-hr', 'tm-shaker-mkt', 'tm-mkt-1', 'tm-mkt-2', 'tm-hatem', 'tm-enad', 'tm-mohanad');

DELETE FROM public.meshawir_rack_devices WHERE id ILIKE '%opnsense%' OR name ILIKE '%OPNsense%';

-- 11. Quotations & ETA Tax Invoices (Locked to 'قيد التسليم')
UPDATE public.meshawir_quotations SET status = 'قيد التسليم' WHERE status <> 'قيد التسليم';

INSERT INTO public.meshawir_quotations (id, provider_id, quote_number, title, submission_date, subtotal_egp, vat_egp, total_egp, is_tax_invoice, eta_uuid, status)
VALUES
('qt-qts-1169', 'prov-qts-servers', '#1169', 'فاتورة QTS الضريبية: سيرفر Dell R640 + محطتي HP Z440', '2026-09-26', 84470, 11825.8, 96295.8, TRUE, '7ZYZDKGHRVSDN70R4SP81F3M10', 'قيد التسليم'),
('qt-qts-1172', 'prov-qts-servers', '#1172', 'فاتورة QTS الضريبية: سويتش سيسكو Catalyst 3850-48P PoE+', '2026-09-28', 10500, 1470, 11970, TRUE, 'K1G9T4WV39B521M0EYV8EM3M10', 'قيد التسليم'),
('qt-techno-dokki', 'prov-qts-servers', '#1660751017094', 'فاتورة تكنو ستورز الدقي: 3x Dell i5 الجيل 10 + 3x شاشات HP 22" + ملحقات', '2026-06-09', 35001, 4900.14, 39901.14, TRUE, '2YMG3N8EF4WVMEB3V67G7PTK10', 'قيد التسليم'),
('qt-redline-15947', 'prov-redline', '#15947', 'فاتورة رد لاين البستان: راك Perla 27U + I-Pook PK65H + أدوات شبكة', '2026-03-29', 16271.93, 2278.07, 18550, TRUE, '6T3HM2FA86TEDZEBQHYPFWMK10', 'قيد التسليم'),
('qt-menshawy-1096', 'prov-redline', '#001096', 'إذن المنشاوي البستان المؤقت: هاردات HP SAS 1.2TB/2TB وكابلات (بانتظار فاتورة ETA)', '2026-09-28', 8510, 0, 8510, FALSE, NULL, 'قيد التسليم'),
('qt-vodafone-748994', 'prov-vodafone-5g', '#748994', 'فاتورة فودافون صقر قريش: راوتر H153-381 + شريحة + باقة 520', '2026-09-28', 2917.95, 408.51, 3326.46, TRUE, NULL, 'قيد التسليم'),
('qt-raneen-40', 'prov-redline', '#40-0217871', 'فاتورة طيبة رنين الفسطاط: سلم 6 درجات + 4 كراسي راتان + طاولة', '2026-03-26', 2588.6, 362.4, 2951, TRUE, '34GAMWHCFDFNTGX5QWDGJ8PK10', 'قيد التسليم'),
('qt-ec-host1', 'prov-ec-egypt', '#1331', 'فاتورة EC استضافة Host1 لموقع mashawer.com.eg حتى 10/08/2027', '2026-08-11', 2200, 308, 2508, TRUE, NULL, 'قيد التسليم'),
('qt-ec-domain', 'prov-ec-egypt', '#1325', 'فاتورة EC تسجيل دومين mashawer.com.eg حتى 08/08/2027', '2026-08-09', 1100, 154, 1254, TRUE, NULL, 'قيد التسليم'),
('qt-broadnet-668', 'prov-broadnet', 'SA/2026/668', 'فاتورة BroadNet الضريبية: 20,000 SMS (10k OTP + 10k Bulk) — Client #219197', '2026-11-12', 4736, 663.04, 5399.04, TRUE, '15XYS9GFWGF1964VCZ4ZH77M10', 'قيد التسليم'),
('qt-friends-cctv', 'prov-friends-cctv', 'PO-FRIENDS-55050', 'عرض الأصدقاء (المقاول علي) لكاميرات مقر المعادي + NVR 4K + 4TB Purple', '2026-09-24', 55050, 0, 55050, FALSE, NULL, 'قيد التسليم'),
('qt-we-l3vpn', 'prov-we-telecom', 'order#6078927', 'أمر شراء WE: فايبر 24Mbps للمقر + 6 خطوط محافظات 4Mbps (سنوي · E6248558)', '2026-09-29', 360000, 0, 360000, FALSE, NULL, 'قيد التسليم'),
('qt-we-cloud-waf', 'prov-we-telecom', 'order#6078933', 'أمر شراء WE: 3 خوادم 4B + 20Mbps + F5 WAF + 7 SSL VPN + باك أب 30 يوم (سنوي)', '2026-09-29', 807496, 0, 807496, FALSE, NULL, 'قيد التسليم'),
('qt-we-ssl-vpn-po', 'prov-we-telecom', 'PO_Mashawer_1SSL_VPN', 'عرض وسعر رخصة SSL VPN الفردية على حساب WE E6248558 (أحمد غريب)', '2026-11-08', 8958, 0, 8958, FALSE, NULL, 'قيد التسليم')
ON CONFLICT (id) DO UPDATE SET
  subtotal_egp = EXCLUDED.subtotal_egp,
  vat_egp = EXCLUDED.vat_egp,
  total_egp = EXCLUDED.total_egp,
  eta_uuid = EXCLUDED.eta_uuid,
  status = 'قيد التسليم';

-- 12. Facility Zones (10 Maadi HQ Zones)
INSERT INTO public.meshawir_facility_zones (id, zone_name, allocated_purpose, dimensions_text, capacity_people, workstation_ports_count, cctv_cameras_count, assigned_staff, notes)
VALUES
('zone-open-hall', 'القاعة الكبرى المفتوحة (Open Hall)', 'صالة الكول سنتر وخدمة العملاء والعمليات', '9.60م × 12.28م', 17, 17, 4, 'فريق خدمة العملاء (بسام وفريقه بقطاع 7xx) + محلل بيانات العمليات (عمر)', 'توصيل سلكي 100% Cat6 بدون الاعتماد على Wi-Fi'),
('zone-server-room', 'غرفة السيرفرات المصفحة (Server Room)', 'حاضنة راك Perla 27U والاتصالات والسنترال', '5.74م × 1.96م', 2, 4, 2, 'سامح ياسين (مسؤول التكنولوجيا) وعماد (مهندس البنية التحتية والشبكات)', 'باب مصفح + تكييف 24/7 + كاميرا داخلية وأخرى خارجية'),
('zone-room-1', 'الغرفة رقم 1', 'مكتب مالك الشركة والإدارة التنفيذية (1xx)', 'مكتب قياسي', 2, 2, 0, 'فهد — مالك الشركة (تحويلة 100)', 'مخارج شبكة مزدوجة'),
('zone-room-2', 'الغرفة رقم 2', 'مكتب الإدارة المالية (2xx)', 'مكتب قياسي', 2, 2, 1, 'هاني (مدير المالية) وأشرف (محاسب مراجعة)', 'توصيلات شبكة سلكية مستقلة'),
('zone-room-3', 'الغرفة رقم 3', 'غرفة عمليات 4B ومديري العمليات (7xx)', 'مكتب قياسي', 2, 2, 1, 'عمرو (مدير العمليات · 700) وموفق (مدير العمليات · 701)', 'متابعة الأسطول والحملات'),
('zone-room-4', 'الغرفة رقم 4', 'مكتب الشؤون القانونية أو الاجتماعات المغلقة (3xx)', 'مكتب قياسي', 4, 2, 0, 'محمد مصطفى وعبد الحليم — الشؤون القانونية (300) / اجتماعات', ''),
('zone-room-5', 'الغرفة رقم 5 (مكتب التكنولوجيا)', 'مكتب سامح ياسين (مسؤول التكنولوجيا · 400) وعماد وأحمد عبيد (401) + الطابعة M404n + محطة Z440 #2', 'مكتب قياسي', 2, 4, 1, 'سامح ياسين (400) وعماد وأحمد عبيد (401)', 'مربوطة بطابعة HP M404n على منفذ السيسكو Gi1/0/7'),
('zone-room-6', 'الغرفة رقم 6', 'مكتب الشؤون الإدارية والموارد البشرية', 'مكتب قياسي', 2, 2, 0, 'شاغر / منصب مخطط', 'حفظ ملفات الموظفين وعقودهم'),
('zone-room-7', 'الغرفة رقم 7', 'مكتب التطوير وضمان الجودة (QA)', 'مكتب قياسي', 3, 3, 1, 'مهند (مطور واجهات ويب — مخطط) + شاغر جودة', 'اختبار تطبيقات 4B ووكالة ودارو'),
('zone-reception-wc', 'الاستقبال والمدخل + دورتي المياه 1 و 2', 'الاستقبال وجهاز البصمة ZKTeco ومنفذ الطوارئ FXS-1', 'مدخل رئيسي + حمامان', 4, 2, 2, 'الاستقبال والأمن', 'كاميرا صوتية على المدخل والاستقبال')
ON CONFLICT (id) DO UPDATE SET
  allocated_purpose = EXCLUDED.allocated_purpose,
  assigned_staff = EXCLUDED.assigned_staff,
  notes = EXCLUDED.notes;

-- 13. Hardware Inventory (Core Assets)
INSERT INTO public.hardware_inventory (id, name, role, specs, location, invoice_ref, vendor, status)
VALUES
('hw-tplink-er8411', 'TP-Link ER8411 Router & Firewall', 'راوتر وجدار حماية رئيسي Multi-WAN', '10G SFP+ & Gigabit Multi-WAN (WE ADSL 0227549801 + Vodafone 5G) + VPN + VLAN Firewall', 'راك Perla 27U (U18)', 'مشتريات مباشرة جديدة', 'TP-Link', 'تم الشراء والتشغيل الفعلي الآن'),
('hw-grandstream-604a', 'Grandstream UCM6304A ("604A") IP PBX', 'سنترال المقر الذكي (ترقيم القطاعات 1xx–7xx + Wave)', '4 FXO (الخط 0225177224 على FXO-1) + 4 FXS + SIP + شاشة LCD + 6 جهات اتصال نشطة حالياً', 'راك Perla 27U (U19)', 'توريد السنترال وتطبيق Wave', 'Grandstream', 'تم الشراء والتركيب والتشغيل الفعلي'),
('hw-dell-r640', 'Dell PowerEdge R640 Platinum', 'خادم الإنتاج والنسخ الاحتياطي المحلي', '2x Xeon Platinum 8160 (48C/96T) • 64GB ECC • 2x256GB SSD + 3x1.2TB SAS', 'راك Perla 27U (U24)', 'ETA #1169 (54,000 ج.م)', 'QTS Servers', 'مورد ومثبت بالراك'),
('hw-z440-1', 'HP Workstation Z440 #1', 'خادم Proxmox وDocker وخزنة الباك أب', 'Xeon E5-2697 v4 (18C) • 64GB ECC • 2x1TB NVMe + 4TB HDD', 'راك Perla 27U (U24/U23)', 'ETA #1169 (15,235 ج.م)', 'QTS Servers', 'مورد ومثبت بالراك'),
('hw-z440-2', 'HP Workstation Z440 #2', 'محطة المراقبة والتطوير (3 شاشات HP)', 'Xeon E5-2697 v4 • 16GB RAM • 3x HP 22" Monitors', 'مكتب 5 (غرفة التقنية)', 'ETA #1169 (15,235 ج.م)', 'QTS Servers', 'جاهز وشغال بمكتب 5'),
('hw-cisco-3850', 'Cisco Catalyst 3850-48P PoE+', 'السويتش المركزي للمقر', '48x 1G PoE+ • Dual 715W PSU • 4x 10G SFP+', 'راك Perla 27U (U26)', 'ETA #1172 (11,970 ج.م)', 'QTS Servers', 'مورد ومثبت بالراك'),
('hw-dell-optiplex-3', '3x Dell OptiPlex Core i5 (Gen 10)', 'محطات عمل العمليات والتحليل (مبدئياً)', 'Core i5 10th Gen + 3x HP 22" Webcam Monitors', 'غرفة العمليات + مكتب المحلل', 'ETA #1660751017094 (39,901 ج.م)', 'تكنو ستورز الدقي', 'مشغلة وموزعة (ومطلوب +5 أجهزة الآن)'),
('hw-printer-m404n', 'HP LaserJet Pro M404n', 'طابعة الليزر الشبكية المركزية', 'شبكية على المنفذ Gi1/0/7 (192.168.10.45)', 'مكتب 5', 'أصول المقر', 'HP', 'نشطة على الشبكة')
ON CONFLICT (id) DO UPDATE SET
  role = EXCLUDED.role,
  specs = EXCLUDED.specs,
  status = EXCLUDED.status;

-- 14. Legal Dossiers
INSERT INTO public.meshawir_legal_dossiers (id, dossier_title, authority_name, case_reference, lead_counsel, status, action_required)
VALUES
('leg-1-valuetech', 'ملف تسوية/إنذار شركة قيمة تك وحماية السورس كود وKeystore', 'القضاء المدني / تسوية تعاقدية', 'خطة 7 أسابيع أو إنذار على يد محضر', 'محمد مصطفى — مستشار قانوني', 'عاجل وقيد الحسم', 'ربط كل دفعة بتسليم السورس كود الفعلي ومفاتيح التوقيع'),
('leg-2-ltra', 'ملف ترخيص النقل الذكي والربط المباشر + تسليم 7 شهادات SSL VPN (قانون 87/2018 وقرار 2180/2019)', 'جهاز تنظيم النقل البري (LTRA) — العاصمة الإدارية، مبنى وزارة النقل (+20224672610 / فاكس 24672611 / ltra@lhps.gov.eg)', 'طلب 12/12/2023 · كتاب #1422 (6/5/2026) · مواد 1009(9-10) و33-34 · توقيع ضياء الدين مصطفى يوسف', 'محمد مصطفى (مستشار قانوني) وسامح ياسين (مسؤول التكنولوجيا)', 'نشط ومستمر', 'استكمال الربط الإلكتروني عبر WE (أحمد محرم 01555053555)، وتحديد مواصفات «سيرفر التقارير» غير المذكور نصاً بالخطاب، وتسليم خطابات SSL VPN المرقمة باليد (IP السيرفر فقط في ظرف مغلق داخل A4)'),
('leg-3-ip-itida', 'حماية الملكية الفكرية وإيداع البرمجيات والعلامات التجارية', 'هيئة ITIDA والسجل التجاري والشهر العقاري', 'حماية تطبيقات 4B ووكالة ودارو', 'محمد مصطفى — مستشار قانوني', 'قيد التجهيز', 'استخراج شهادات الإيداع وإثبات التاريخ وإتمام رقم DUNS للمتاجر'),
('leg-4-hr-contracts', 'عقود الموظفين وإقرارات السرية NDA وعهدة الأجهزة والخطوط الرسمية', 'الشؤون القانونية والاتصالات', 'خطوط المحمول والأرضي للمقر', 'محمد مصطفى وعبد الحليم — الشؤون القانونية', 'جاري', 'توثيق عقود الكول سنتر وعهدة الأجهزة واستكمال ملفات المحمول والأرضي')
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  action_required = EXCLUDED.action_required;

-- 15. Executive Project Tasks (Purge obsolete t-12/t-13 + Normalize Unified Statuses)
DELETE FROM public.project_tasks WHERE id IN ('t-12', 't-13');

INSERT INTO public.project_tasks (id, task_number, project_id, category, title, description, priority, status, due_date, assigned_to)
VALUES
('t-01', 1, 'proj-maadi-hq', 'تسليم مفاتيح الوصول لـ عماد', 'استلام مفاتيح الوصول والصلاحيات التشغيلية لـ عماد تحت إشراف سامح ياسين (2FA، الباسوردات عبر الخزنة، ومفاتيح الغرفة والراك)', 'نقل صلاحيات WE وEC وZoho وGitHub وSupabase وTP-Link ER8411 وGrandstream 604A لـ عماد (مهندس البنية التحتية والشبكات) تحت إشراف سامح ياسين (مسؤول التكنولوجيا).', 'عاجلة جداً', 'جاري', '2026-11-28', 'عماد تحت إشراف سامح ياسين'),
('t-02', 2, 'proj-maadi-hq', 'الشبكات والفايروول الجديد', 'اعتماد توثيق وضبط سياسات TP-Link ER8411 المشتَرى فعلياً (خط أرضي 1 WE ADSL + Vodafone 5G + VLANs)', 'تأكيد قواعد التوجيه والـ Failover وتجهيز المنفذ الثالث لوصول خط فايبر WE L3VPN.', 'عاجلة جداً', 'مكتمل', '2026-11-20', 'سامح ياسين وعماد'),
('t-03', 3, 'proj-maadi-hq', 'السنترال الجراند ستريم 604A', 'استكمال ترقيم قطاعات السنترال (100 مالك الشركة · 300 قانونية · 400-401 التكنولوجيا · 700-701 تشغيل) + إضافة باقي الموظفين وIVR على 604A', 'تم تفعيل الـ 6 جهات اتصال الأولى وربط الخط الأرضي 0225177224 على FXO-1؛ مطلوب استكمال إضافة بقية الموظفين بالقطاعات وإغلاق MSH-IT-2026-084.', 'عاجلة جداً', 'جاري', '2026-11-29', 'عماد وموفق (إشراف سامح ياسين)'),
('t-04', 4, 'proj-maadi-hq', 'عتاد واستكمال غرفة السيرفرات', 'شراء UPS 1500VA وتكييف 24/7 لغرفة السيرفرات + طفاية حريق غازية + 5 أجهزة Dell إضافية للكول سنتر', 'استكمال أمان الغرفة وتشغيل 8 مقاعد فورية في القاعة الكبرى ثم التوسع إلى 17.', 'عاجلة جداً', 'لم يبدأ', '2026-12-05', 'سامح ياسين وعماد وهاني'),
('t-05', 5, 'proj-maadi-hq', 'تمديدات المقر والكاميرات', 'إنهاء تأريج نقاط القاعة الـ 17 وإنهاء تركيب 16 كاميرا 5MP (منها 4 صوتية) مع المقاول علي (شركة الأصدقاء)', 'ربط الكاميرات على VLAN 20 وتفعيل Hik-Connect للقيادات.', 'عاجلة جداً', 'جاري', '2026-12-01', 'عماد والمقاول علي (شركة الأصدقاء — إشراف سامح ياسين)'),
('t-06', 6, 'proj-maadi-hq', 'الشؤون المالية والفواتير', 'تحويل إذن المنشاوي النقدي المؤقت (8,510 ج.م) لفاتورة ضريبية ETA وتسليم حافظة الفواتير لمدير المالية هاني', 'إقفال العهدة ومراجعة فرق البنود وتجديد نطاق mashawer.com.eg لسنتين.', 'عالية', 'جاري', '2026-12-03', 'هاني وأشرف وسامح ياسين'),
('t-07', 7, 'proj-4b', 'استضافة WE والـ VPN والتراخيص', 'استلام الـ 3 خوادم السحابية + F5 WAF + 7 حسابات SSL VPN + فايبر 24Mbps + ربط LTRA وتجربة الفشل DR (< 5ms)', 'تنسيق مباشر مع أحمد محرم وأحمد غريب في WE والمستشار القانوني محمد مصطفى.', 'عاجلة جداً', 'جاري', '2026-12-04', 'سامح ياسين وعماد وأحمد محرم والمستشار القانوني'),
('t-08', 8, 'proj-4b', 'إغلاق الثغرات البرمجية لـ 4B', 'إلزام شركة قيمة تك بإدارة حالة الرحلة والسعر من السيرفر، مؤقت 60ث للـ OTP، انتهاء المزايدة 15ث، وتأمين Webhook فوري', 'وإصلاح FCM OAuth2 وخريطة Google Maps للأدمن وطوابير BullMQ ونشر CompreFace محلياً.', 'عاجلة جداً', 'جاري', '2026-12-06', 'سامح ياسين وشركة قيمة تك'),
('t-09', 9, 'proj-daro', 'دارو Daro (مؤجل مؤقتاً بعد 4B)', 'معالجة ملاحظات Figma الـ 8 في تطبيق دارو للزوار والسياح وطيران مصر الداخلي بعد استلام وتشغيل 4B', 'حل تناقض الأسعار والأدوار الـ 5 وضمان طيران داخلي فقط داخل مصر (Amadeus / EgyptAir NDC) وتفعيل تدقيق شركة قيمة تك بعد إعادة ضبط الـ Quota.', 'عالية', 'لم يبدأ', '2027-01-15', 'سامح ياسين وفهد وشركة قيمة تك'),
('t-10', 10, 'proj-wekala', 'وكالة WIKALA (مؤجل مؤقتاً بعد 4B)', 'استلام السورس كود وKeystore لسوق وكالة الإلكتروني (بيع/مزاد/مقايضة) وحسم العمولات والضمان بعد 4B', 'فصل نموذج Marketplace الكامل لـ WIKALA عن تطبيقات النقل واعتماد العمولات مالياً لاحقاً.', 'عالية', 'لم يبدأ', '2027-01-10', 'سامح ياسين وهاني والمستشار القانوني'),
('t-11', 11, 'proj-maadi-hq', 'خزنة النسخ الاحتياطي الليلي', 'برمجة سحب نسخة ليلية تلقائية الساعة 3:00 ص من سحابة WE وGitHub إلى R640 / Z440 محلياً بالمعادي', 'مع نسخة أسبوعية احتياطية إضافية وتوثيق نتائج backup_jobs في CRM.', 'عالية', 'لم يبدأ', '2026-12-05', 'سامح ياسين وعماد'),
('t-14', 14, 'proj-wekala', 'أولويات سامح ياسين اليوم (29/11)', 'إدخال حساب الإيميل بتاع المطور على بعض البلاتفورم اللي تخص وكالة أو دارو', 'أولوية شخصية عاجلة بتاريخ 29/11 لـ سامح ياسين لإدخال بريد المطور على المنصات والحسابات الخاصة بمنصتي WIKALA وDARO.', 'عاجلة جداً', 'لم يبدأ', '2026-11-29', 'سامح ياسين فقط'),
('t-15', 15, 'proj-4b', 'أولويات سامح ياسين اليوم (29/11)', 'التواصل مع كريم بخصوص شركات السياحة', 'أولوية شخصية عاجلة بتاريخ 29/11 لـ سامح ياسين للتنسيق الهاتفي/المباشر مع كريم بشأن ملف شركات السياحة.', 'عاجلة جداً', 'لم يبدأ', '2026-11-29', 'سامح ياسين فقط')
ON CONFLICT (id) DO UPDATE SET
  category = EXCLUDED.category,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  due_date = EXCLUDED.due_date,
  assigned_to = EXCLUDED.assigned_to,
  updated_at = NOW();

-- 16. General Ledger Summary (All Invoice/PO rows locked to 'قيد التسليم' until Finance handover)
INSERT INTO public.meshawir_general_ledger (id, item_number, category, title, detail, amount_egp, invoice_ref, status, date_recorded)
VALUES
('gl-01', 1, 'servers_hw', 'فاتورة QTS #1169 (R640 + 2x Z440)', 'سيرفر ديل بلاتينيوم + محطتا عمل HP Z440 شاملة الضريبة', 96295.80, '7ZYZDKGHRVSDN70R4SP81F3M10', 'قيد التسليم', '2026-09-26'),
('gl-02', 2, 'network_hw', 'فاتورة QTS #1172 (Cisco 3850 48P)', 'سويتش سيسكو 48 منفذ PoE+ بباور مزدوج شاملة الضريبة', 11970.00, 'K1G9T4WV39B521M0EYV8EM3M10', 'قيد التسليم', '2026-09-28'),
('gl-03', 3, 'workstations', 'فاتورة تكنو ستورز الدقي', '3 أجهزة Dell i5 الجيل 10 + 3 شاشات HP بكاميرا + ملحقات', 39901.14, '2YMG3N8EF4WVMEB3V67G7PTK10', 'قيد التسليم', '2026-06-09'),
('gl-04', 4, 'rack_cabling', 'فاتورة رد لاين البستان #15947', 'راك بيرلا 27U عمق 1000 + I-Pook PK65H + أدوات كبس', 18550.00, '6T3HM2FA86TEDZEBQHYPFWMK10', 'قيد التسليم', '2026-03-29'),
('gl-05', 5, 'storage_cables', 'إذن المنشاوي النقدي #001096 (قيد المراجعة)', 'هاردات HP SAS 1.2TB/2TB وكابلات (بانتظار مراجعة q-024)', 8510.00, '#001096', 'قيد التسليم', '2026-09-28'),
('gl-06', 6, 'telecom', 'فاتورة فودافون صقر قريش #748994', 'راوتر H153-381 + شريحة + باقة 520 ج.م', 3326.46, '#748994', 'قيد التسليم', '2026-09-28'),
('gl-07', 7, 'furniture', 'فاتورة طيبة رنين الفسطاط', 'سلم 6 درجات + 4 كراسي راتان + طاولة', 2951.00, '34GAMWHCFDFNTGX5QWDGJ8PK10', 'قيد التسليم', '2026-03-26'),
('gl-08', 8, 'domains_hosting', 'فواتير EC (#1331 و #1325)', 'استضافة Host1 (2,508 ج.م) + دومين mashawer.com.eg (1,254 ج.م)', 3762.00, 'TX-43672852285', 'قيد التسليم', '2026-08-11'),
('gl-09', 9, 'cctv', 'عرض الأصدقاء (كاميرات المعادي)', '16 كاميرا Hikvision + NVR 4K + 4TB Purple + تمديدات', 55050.00, 'PO-FRIENDS-55050', 'قيد التسليم', '2026-09-24'),
('gl-10', 10, 'we_telecom', 'أمر شراء WE L3VPN (order#6078927)', 'فايبر 24Mbps للمقر + 6 فروع محافظات 4Mbps (سنوي · E6248558)', 360000.00, 'order#6078927', 'قيد التسليم', '2026-09-29'),
('gl-11', 11, 'we_cloud', 'أمر شراء WE Cloud & WAF (order#6078933)', '3 خوادم 4B + 20Mbps + F5 WAF + 7 SSL VPN + باك أب 30 يوم (سنوي · E6248558)', 807496.00, 'order#6078933', 'قيد التسليم', '2026-09-29'),
('gl-12', 12, 'sms_gateway', 'فاتورة BroadNet الضريبية SA/2026/668', '20,000 SMS (10k OTP + 10k Bulk) · Client #219197 · InstaPay #901178292895', 5399.04, '15XYS9GFWGF1964VCZ4ZH77M10', 'قيد التسليم', '2026-11-12')
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  detail = EXCLUDED.detail,
  amount_egp = EXCLUDED.amount_egp,
  invoice_ref = EXCLUDED.invoice_ref,
  status = 'قيد التسليم';

-- 17. Strategic Inquiries (11 Decisions including Unconfirmed Conflicts & Open Proposals)
INSERT INTO public.system_inquiries (id, question, context, category, urgency, options, answered, answer)
VALUES
('inq-01', 'حسم عنوان الشبكة الخارجي للعمل عن بُعد (Static Public IP vs DDNS) لـ ER8411 وGrandstream Wave؟', 'الاتجاه الأحدث في 25 نوفمبر 2026: شراء Static Public IP من مزود الخدمة مع دراسة WireGuard VPN لـ 25–30 موظفاً عن بُعد على Wave', 'الشبكات والأمان والسنترال', 'critical', '["اعتماد Static Public IP + WireGuard VPN على ER8411 وعزل Wave للسنترال فقط","الاعتماد على DDNS / RemoteConnect دون Static IP"]'::jsonb, TRUE, 'القرار المعتمد: شراء Static Public IP ودراسة/تنفيذ WireGuard VPN على TP-Link ER8411 لـ 25–30 مستخدماً مع عزل SIP/RTP'),
('inq-02', 'كيف نغلق فجوات 4B قبل الإطلاق التجاري وتنفيذ GPS Integrity Test رقم 01؟', 'اختبار 23 نوفمبر تم على محاكي API 37 ولا يثبت أمان GPS الحقيقي ولا يعوّض تجربة كابتن + عميل على هاتف حقيقي', 'تطبيق 4B وكابتن مشاوير', 'critical', '["تنفيذ GPS Integrity Test 01 على هاتف حقيقي + اختبار رحلة كاملة + إغلاق FCM/Maps/Fawry/CompreFace","الاعتماد على نتائج المحاكي الحالية"]'::jsonb, FALSE, NULL),
('inq-03', 'نطاق إطلاق دارو (Daro Super App للزوار والسياح) ومشاكل Figma الـ 8', 'Daro موجه للزوار العرب والسياح وطيرانه داخلي داخل مصر فقط (Amadeus / EgyptAir NDC)، ومؤجل لحين استلام 4B', 'تطبيق دارو (مؤجل)', 'medium', '["إبقاء Daro مؤجلاً حتى تشغيل 4B ثم حل الـ 8 عيوب في Figma","تشغيل مسار تطوير موازٍ الآن"]'::jsonb, TRUE, 'مؤجل مؤقتاً حتى استلام وتشغيل 4B والتركيز الكامل بالمعادي على 4B'),
('inq-04', 'تحديد الإجراء القانوني والتقني مع شركة قيمة تك واستلام الأصول الـ 12', 'متابعة تسليم السورس كود الفعلي ومفاتيح Keystore وAPNs .p8 وأكواد Daro وWIKALA', 'قانوني وحوكمة الأصول', 'critical', '["ربط أي دفعات بتسليم الأصول الـ 12 والـ Keystore فعلياً أو إنذار محضر","ملحق جدولة جديد دون تسليم الكود الآن"]'::jsonb, FALSE, NULL),
('inq-05', 'تأكيد نطاق وحجم تمويل 4B Prepaid Trips وعرض لامبادا/Ocean Foods', 'السابقة التاريخية (100,000 ج.م / 1,000 كوبون بحد أقصى 90 ج.م) لا يثبت توقيع عقد نهائي حتى الآن', 'المسار التجاري B2B', 'high', '["حسم التعاقد الرسمي والفصل المحاسبي السبعي مع مدير المالية هاني","إبقاؤها قيد التطوير دون طرح تجاري"]'::jsonb, FALSE, NULL),
('inq-06', 'معالجة الفجوات الهندسية السبع بتقرير GoRide/4B (5 نوفمبر) وتثبيت خوادم WE؟', '1/21 BullMQ queues فقط، CSP تحجب بحث المدن، خرائط الأدمن Leaflet، NestJS 10→11، تعطل Fawry Staging، نقص Cloudinary، وخلاف تكلفة تجهيز 3 VMs (>350 ألف لدى المطور)', 'هندسة 4B وخوادم WE', 'critical', '["تجهيز بيئة Linux/PostGIS/Redis داخلياً وتسليمها للمطور وتدوير كل المفاتيح","إسناد التجهيز للمطور مقابل تكلفة إضافية"]'::jsonb, FALSE, NULL),
('inq-07', 'حسم تعارض الميزات والحسابات المشتركة بين 4B وWIKALA (Agora / OpenAI / Vision / Twilio)؟', 'تقرير 5 نوفمبر يذكر شاشة 802-20710 بـ Agora وكشف الإساءة بـ OpenAI بينما مستند 2 ينفي VoIP وOpenAI في 4B؛ كما تحمل حسابات Google/Twilio/Agora أسماء Wikala و4B-App فارغ', 'توافق المزايا والحسابات', 'high', '["اعتماد حسابات مخصصة لـ 4B وحسم إدراج Agora وOpenAI في النطاق الأول","الإبقاء على الحسابات المشتركة وتأجيل Agora/OpenAI لما بعد الإطلاق"]'::jsonb, FALSE, NULL),
('inq-08', 'حسم خطة WhatsApp Business API وعدد خطوط الموبايل وبطاقة فيزا الاشتراكات (12–15 موقعاً)؟', 'تعارض شراء خط واحد أم 3 خطوط، توقف حساب Meta الثاني (.com.eg) عند تحقق الروبوت، وتم شحن BroadNet فعلياً بـ 20,000 رسالة ETA SA/2026/668؛ إضافة لاعتماد مواقع الفيزا التلقائية الـ 6–15', 'الاتصالات والدفع والاشتراكات', 'high', '["استخدام رصيد BroadNet الممول (20k SMS) كمسار OTP رئيسي بمصر واستكمال توثيق Meta لاحقاً","اعتماد Meta Cloud API مباشرة أو Twilio بعد الترقية"]'::jsonb, FALSE, NULL),
('inq-09', 'اعتماد فحص اختراق APK بأداة MobSF قبل التجارب الحية وتحديد خط السنترال والطاقة؟', 'التحقق الأمني للنسختين قبل نزول الكباتن للشارع، وحسم ربط السنترال 604A (SIP Trunk أم خطوط أرضية بجانب 0225177224) + مشتريات Online UPS (APC ~80k) ومولد صامت (~35k) وطفاية بافاريا', 'الأمان والطاقة والسنترال', 'high', '["تشغيل MobSF على الـ APKs قبل الميدان + اعتماد SIP Trunk وOnline UPS للمقر","الاختبار الميداني بالتوازي مع تجهيز المقر"]'::jsonb, FALSE, NULL),
('inq-10', 'حسم البنود السبعة المتضاربة في السجلات (كاميرات 2MP/5MP، خط/3 خطوط، UPS، Cisco PSU، ربط Daro/4B، OpenAI، تكييف 24/7)؟', 'الوضع الرسمي: غير مؤكد — برجاء مراجعة مسؤول التكنولوجيا سامح ياسين لمطابقة الفواتير الفعلية والمخطط قبل التثبيت النهائي', 'تضاربات غير مؤكدة (7 بنود)', 'critical', '["فتح مراجعة ميدانية مع مسؤول التكنولوجيا سامح ياسين وتثبيت القرار النهائي","إبقاء علامة غير مؤكد — برجاء مراجعة مسؤول التكنولوجيا سامح ياسين"]'::jsonb, FALSE, NULL),
('inq-11', 'حسم المقترحات الثمانية المفتوحة (الاقتراح 1 vs الاقتراح 2 — لم تصلني الإجابة)؟', 'تشمل: بورتات السيسكو 1–48، خادم WE WAF vs ER8411، استكمال ترقيم قطاعات السنترال (1xx–7xx)، نوع UPS، مزود OTP، تخزين CompreFace، مزامنة Supabase، وجدولة الدعاية', 'مقترحات مفتوحة (8)', 'high', '["اعتماد الاقتراح 1 في اجتماع الإدارة التقنية","اعتماد الاقتراح 2 وتحديث خطة التنفيذ"]'::jsonb, FALSE, NULL),
('inq-12', 'حسم فجوات WIKALA التقنية (FIREBASE_* vs FCM_* وLiveness/OCR stub) ومواصفات سيرفر التقارير وStaging لـ 4B؟', 'مستند THIRD-PARTY-PROVIDERS.md يكشف تعارض متغيرات FCM وغياب @google-cloud/vision ورمي خطأ LIVENESS_PROVIDER_URL؛ وخطاب LTRA (#1422) لا يحدد مواصفات سيرفر التقارير المنسوب لـ WE/الوزارة، وبيئة Staging لـ 4B غير محسومة', 'فجوات الكود والربط الحكومي', 'high', '["تثبيت مواصفات سيرفر التقارير مع أحمد محرم + تأكيد Staging + فتح تذاكر إصلاح WIKALA بعد 4B","التركيز على 4B وإغلاق ملف LTRA أولاً وتأجيل تذاكر WIKALA للمرحلة الثانية"]'::jsonb, FALSE, NULL)
ON CONFLICT (id) DO UPDATE SET
  question = EXCLUDED.question,
  context = EXCLUDED.context,
  options = EXCLUDED.options,
  answered = EXCLUDED.answered,
  answer = EXCLUDED.answer;

-- 18. Verification Matrix (Purge v-29 & Update Active Checks)
DELETE FROM public.meshawir_verification_checks WHERE id = 'v-29';

INSERT INTO public.meshawir_verification_checks (id, num, category, title, status, context_note, verification_note)
VALUES
('v-01', 1, 'شركة التطوير والتنفيذ', 'وضع التعاقد الفعلي النهائي مع شركة التطوير (قيمة تك) ونسب السداد المتبقية', 'يحتاج تحققاً', 'خطة 7 أسابيع M1–M5 وإنذار قيد الحسم', ''),
('v-02', 2, 'كود تطبيق 4B', 'استلام ومراجعة كود 4B العملاء الفعلي كاملاً ومقارنته مع Figma', 'جاري', 'يُمنع الخلط بين اكتمال Figma (95%) وجاهزية الكود الحي', ''),
('v-03', 3, 'كود كابتن مشاوير', 'استلام ومراجعة كود تطبيق كابتن مشاوير الفعلي وفحص فجواته', 'جاري', 'تطبيق مستقل عن تطبيق العملاء', ''),
('v-04', 4, 'أصول 4B ودارو ووكالة', 'الجرد الفعلي للأصول الرقمية الـ 12 (GitHub، السيرفرات، النطاقات، المتاجر، Keystore)', 'يحتاج تحققاً', 'حاسم قبل سداد أي دفعة أخيرة للمطور الخارجي', ''),
('v-05', 5, 'تراخيص LTRA', 'الموقف التنفيذي الحالي لملف جهاز تنظيم النقل البري LTRA والربط الإلكتروني الفعلي', 'جاري', 'قانون 87/2018 وقرار 2180/2019 عبر خوادم WE', ''),
('v-06', 6, 'أمان GPS', 'نتائج اختبار GPS Integrity Test رقم 01 على هاتف Android حقيقي بعيداً عن المحاكي', 'يحتاج تحققاً', 'تجربة 23 نوفمبر على Emulator API 37 غير صالحة كإثبات أمان', ''),
('v-07', 7, 'اختبار الرحلة الكامل', 'تجربة رحلة حقيقية كاملة End-to-End بين كابتن وعميل ولوحة تحكم على أجهزة حقيقية', 'يحتاج تحققاً', 'من الطلب حتى القبول والتنفيذ والانتهاء والتسوية', ''),
('v-08', 8, 'التحقق من الوجه CompreFace', 'جاهزية CompreFace وLiveness محلياً على WE / MIST + اعتماد مدة الاحتفاظ 1–3 أسابيع قانونياً', 'جاري', 'Isolated VM + Docker + Ubuntu + Internal VPN + Firewall', ''),
('v-09', 9, 'إشعارات Firebase & APNs', 'تحقق عمل إشعارات الدفع على Android وiOS (مفتاح .p8 وعدم رفعه على GitHub + FCM OAuth2)', 'جاري', 'اختبار iPhone فعلي في وضع Background و Terminated', ''),
('v-10', 10, 'فئات المركبات والأسعار', 'حسم فروق التسعير بين الملاكي العادي و VIP والحد الأدنى لسنة صنع 7 راكب (2022/2023+)', 'يحتاج تحققاً', 'تأكيد منع ربط فئة Pickup برحلات الركاب داخل التطبيق', ''),
('v-11', 11, 'الاشتراكات والباقات', 'اعتماد باقات اشتراكات 4B الرسمية (الشرائح والأسعار والحدود)', 'يحتاج تحققاً', 'واردة في قائمة المزايا دون أسعار معتمدة نهائياً', ''),
('v-12', 12, 'بوابات الدفع الإلكتروني', 'حالة الربط الحي والإنتاجي لكل من Fawry وPaymob وVodafone Cash وInstaPay', 'يحتاج تحققاً', 'لم يثبت التشغيل الإنتاجي الكامل لأي منها حتى الآن', ''),
('v-13', 13, '4B Prepaid Trips', 'اعتماد الاسم الرسمي وشكل العقد والأسعار لمنظومة كوبونات الشركات B2B', 'جاري', 'عدم الخلط مع 4B Digital Trips ولا مع وكالة إعلانات', ''),
('v-14', 14, 'سابقة لامبادا / Ocean Foods', 'التحقق من موقف التعاقد النهائي مع لامبادا / أوشن فودز (100 ألف / 1,000 كوبون)', 'يحتاج تحققاً', 'لا يوجد حتى الآن إثبات لتوقيع عقد نهائي مكتمل', ''),
('v-15', 15, 'الفصل المحاسبي للكوبونات', 'تطبيق البنود المحاسبية السبعة في تقارير 4B Prepaid Trips بمراجعة مدير المالية', 'جاري', 'فصل Sold / خصم 4B / خصم المشتري / الكباتن / الإصدار / الإيراد / غير المستخدم', ''),
('v-16', 16, 'تغطية Add Stop للتوقفات المتعددة', 'مراجعة تغطية Add Stop لكل سيناريوهات التوصيل متعدد المحطات دون ازدواج', 'مؤكد', 'Add Stop قائمة فعلاً وتغني عن أي ميزة مكررة لإضافة المحطات', ''),
('v-17', 17, 'فريق الدعاية والتسويق الرسمي', 'فريق الدعاية بقيادة محمد محسن وخطة الـ 12 شهراً (ديسمبر 4B، يناير WIKALA، فبراير DARO)', 'مؤكد', 'تم تثبيت قيادة محمد محسن (مسؤول التسويق والدعاية) رسمياً بعقد لمدة عام مع استكمال بقية أعضاء الفريق عند الحاجة', ''),
('v-18', 18, 'قرار Static Public IP', 'تنفيذ شراء Static Public IP من مزود الخدمة وتفعيله على WAN1 في TP-Link ER8411', 'مؤكد', 'القرار الأحدث يغني عن الاعتماد الأساسي على DDNS', ''),
('v-19', 19, 'WireGuard + Grandstream Wave', 'اختبار ربط 25–30 مستخدماً عن بُعد عبر WireGuard على ER8411 نحو Grandstream 604A فقط', 'جاري', 'عزل VLAN 30 ومنع فتح SIP/RTP للإنترنت العام', ''),
('v-20', 20, 'جرد السيرفرات التاريخي Dell R730', 'التحقق من مصير ومكان Dell PowerEdge R730 + Windows Server + 20 CALs مقارنةً بـ R640', 'يحتاج تحققاً', 'مرجع قديم بالملف لا يُفترض دمجه بالراك دون فحص ميداني', ''),
('v-21', 21, 'الشبكة والـ FortiGate و ISO 27001', 'حسم خطة FortiGate / Grade A وتوضيح عدم حصول الشركة على ISO 27001 حتى الآن', 'يحتاج تحققاً', 'ISO 27001 هدف مستقبلي وليست شهادة قائمة', ''),
('v-22', 22, 'تجهيزات غرفة السيرفرات', 'إغلاق نواقص الغرفة: UPS 1500VA، تكييف 24/7، وطفاية الحريق الغازية', 'جاري', 'مؤمن بالكابينة بانتظار التوريد النهائي للـ UPS', ''),
('v-23', 23, 'فواتير إذن المنشاوي والأصدقاء', 'تحويل إذن المنشاوي (8,510 ج.م) لفاتورة ضريبية ETA وحسم فرق كاميرات 2MP/5MP', 'يحتاج تحققاً', 'متابعة مدير المالية هاني وسامح ياسين وعماد', ''),
('v-24', 24, 'استعادة تحليل Daro من قيمة تك', 'متابعة استئناف مراجعة Daro Figma (المتوقف عند 44 دقيقة) بعد تجديد Quota في 30 نوفمبر', 'مؤجل', 'مؤجل لما بعد تشغيل واستقرار 4B', ''),
('v-25', 25, 'عيوب Daro الثمانية والطيران الداخلي', 'تصحيح تناقض الأرقام الـ 8 في Figma وحصر تكامل Amadeus/EgyptAir على مصر داخلياً فقط', 'مؤجل', 'يستهدف الزوار العرب والسياح بمصر فقط', ''),
('v-26', 26, 'نموذج عمولات WIKALA', 'تحديد رسوم الإعلانات والمزادات والضمان والبيع والشراء في منصة وكالة Marketplace', 'مؤجل', 'مؤجل لما بعد تشغيل 4B بدون تشغيل فريق مستقل الآن', ''),
('v-27', 27, 'متاجر التطبيقات ورقم DUNS', 'تأكيد إتمام رقم D-U-N-S وحالة حسابات Apple Developer و Google Play لشركة مشاوير', 'يحتاج تحققاً', 'ذُكر قيد الاستخراج في أكتوبر ويحتاج توثيق الرقم', ''),
('v-30', 30, 'المسودات القانونية المؤقتة', 'تحويل كافة نماذج العقود المؤقتة وNDA لمراجعة المستشار القانوني محمد مصطفى للاعتماد النهائي', 'يحتاج تحققاً', 'النماذج المؤقتة للتجهيز الداخلي وليست مستنداً نهائياً', '')
ON CONFLICT (id) DO UPDATE SET
  category = EXCLUDED.category,
  title = EXCLUDED.title,
  status = EXCLUDED.status,
  context_note = EXCLUDED.context_note,
  updated_at = NOW();

-- 19. All Joint Work Items (Normalized Statuses)
INSERT INTO public.meshawir_joint_tasks (id, section, title, status, owner)
VALUES
(1, 'العتاد والراك', 'شراء واعتماد سيرفر ديل بلاتينيوم Dell PowerEdge R640', 'مكتمل', 'سامح + شركة QTS'),
(2, 'العتاد والراك', 'شراء وتوريد جهازي HP Workstation Z440 (معالج Xeon 18-Core)', 'مكتمل', 'سامح + شركة QTS'),
(3, 'العتاد والراك', 'شراء واعتماد سويتش سيسكو 48 بورت Cisco Catalyst 3850 PoE+', 'مكتمل', 'عماد + سامح'),
(4, 'العتاد والراك', 'توريد كابينة راك بيرلا 27U أرضي عمق 1000 مم للغرفة المستقلة', 'مكتمل', 'رد لاين البستان + سامح'),
(5, 'العتاد والراك', 'توريد جهاز فحص وتتبع الكابلات I-Pook PK65H وأراجة Root 2*1', 'مكتمل', 'رد لاين البستان'),
(7, 'العتاد والراك', 'شراء وتوريد 3 أجهزة كمبيوتر DELL Core i5 الجيل العاشر', 'مكتمل', 'تكنو ستورز الدقي'),
(8, 'العتاد والراك', 'شراء وتوريد 3 شاشات HP 22 بوصة بكاميرا مدمجة', 'مكتمل', 'تكنو ستورز الدقي'),
(9, 'العتاد والراك', 'تثبيت الباور سبلاي المزدوج 715W لسويتش سيسكو 3850', 'مكتمل', 'عماد + أحمد عبيد'),
(10, 'العتاد والراك', 'توريد وحدة PDU سيرفرية 8 منافذ لتنظيم كهرباء الراك', 'مكتمل', 'رد لاين'),
(11, 'العتاد والراك', 'شراء جهاز مزود طاقة غير منقطع UPS 1500VA لغرفة السيرفرات', 'لم يبدأ', 'سامح + هاني'),
(12, 'العتاد والراك', 'تركيب الباتش بانل 24 بورت وترتيب أسلاك الراك المنظم', 'جاري', 'عماد + فريق الشبكات'),
(13, 'العتاد والراك', 'توسيع ذاكرة سيرفر Dell R640 من 64GB إلى 128GB ECC', 'لم يبدأ', 'سامح'),
(14, 'العتاد والراك', 'تركيب شاشات المراقبة الـ 3 على جهاز الـ Z الثاني بمكتب الـ IT', 'جاري', 'سامح'),
(15, 'الأنظمة والخوادم المحلية', 'اعتماد تثبيت نظام Proxmox VE 8.x كنظام تشغيل أساسي لجهاز الـ Z', 'مكتمل', 'عماد + سامح'),
(17, 'الأنظمة والخوادم المحلية', 'تهيئة نظام تسجيل كاميرات المراقبة الداخلي NVR ومراجعة سعة 4TB', 'جاري', 'عماد + سامح'),
(18, 'الأنظمة والخوادم المحلية', 'بناء بيئة حاويات Docker & Portainer لاستضافة التطبيقات الداخلية', 'جاري', 'سامح'),
(19, 'الأنظمة والخوادم المحلية', 'دراسة جدوى تراخيص ميكروسوفت سيرفر لكل كور مقابل البرمجيات الحرة', 'مكتمل', 'سامح'),
(20, 'الأنظمة والخوادم المحلية', 'تثبيت نظام Ubuntu Server 24.04 LTS على سيرفر Dell R640', 'لم يبدأ', 'عماد + سامح'),
(21, 'الأنظمة والخوادم المحلية', 'ضبط خادم PostGIS 16 و Redis 7 لقواعد البيانات الجغرافية', 'جاري', 'سامح'),
(22, 'الأنظمة والخوادم المحلية', 'إعداد سكربت النسخ الاحتياطي التلقائي اليومي (Automated Backup)', 'لم يبدأ', 'سامح'),
(23, 'الشبكات والكابلات', 'اختبار تشغيل بورتات PoE الـ 48 بسويتش سيسكو 3850', 'مكتمل', 'عماد + أحمد عبيد'),
(24, 'الشبكات والكابلات', 'تقسيم شبكات الـ VLANs المعزولة (كاميرات، موظفين، سيرفرات، ضيوف)', 'جاري', 'عماد + سامح'),
(25, 'الشبكات والكابلات', 'سحب كابلات Cat6 داخل السقف المعلق لمكاتب المقر', 'جاري', 'عماد + فني الشبكات'),
(26, 'الشبكات والكابلات', 'تأريج وربط نقاط الإنترنت الـ 17 بالقاعة الكبرى للموظفين', 'لم يبدأ', 'عماد + فني الشبكات'),
(27, 'الشبكات والكابلات', 'تركيب مخرج شبكة مزدوج بغرفة السيرفرات ومكتب الإدارة', 'جاري', 'عماد + فني الشبكات'),
(28, 'الشبكات والكابلات', 'شراء سلم معدني 6 درجات مخصص لصيانة الكابلات بالأسقف (طيبة رنين)', 'مكتمل', 'سامح'),
(29, 'الشبكات والكابلات', 'اختبار مسارات الكابلات وتأكيد سلامتها بجهاز I-Pook Tracker', 'جاري', 'عماد + سامح'),
(30, 'الشبكات والكابلات', 'توريد وتركيب راوتر فودافون 5G وشريحة باقة المقر الاحتياطية', 'مكتمل', 'سامح'),
(31, 'المصرية للاتصالات WE', 'طلب واعتماد عرض خادم 4B السحابي بمركز بيانات القرية الذكية', 'مكتمل', 'سامح + أحمد غريب'),
(32, 'المصرية للاتصالات WE', 'توقيع أمر الشراء النهائي لخوادم 4B السحابية PO #6078933 (201,874 ج.م/ربع سنوي)', 'جاري', 'سامح + فهد'),
(33, 'المصرية للاتصالات WE', 'اعتماد تفعيل جدار الحماية F5 WAF للخادم السحابي', 'مكتمل', 'المصرية للاتصالات WE'),
(34, 'المصرية للاتصالات WE', 'دراسة خط التجميع الفايبر المركزي 24Mbps لمقر المعادي', 'مكتمل', 'عماد + سامح'),
(35, 'المصرية للاتصالات WE', 'توقيع وتفعيل تعاقد خط الفايبر المركزي 24Mbps بقيمة 360 ألف ج.م/سنة (PO #6078927)', 'لم يبدأ', 'فهد + سامح'),
(36, 'المصرية للاتصالات WE', 'تجهيز خطوط L3VPN الفرعية لـ 6 محافظات بسرعة 4Mbps', 'لم يبدأ', 'المصرية للاتصالات WE'),
(37, 'المصرية للاتصالات WE', 'فصل وتأجيل تكلفة الربط مع الجهات الخارجية لحساب مستقل', 'مكتمل', 'سامح'),
(38, 'المصرية للاتصالات WE', 'التنسيق التقني مع أحمد محرم لتجهيز بيئة الـ Production', 'جاري', 'سامح'),
(39, 'كاميرات المراقبة', 'اعتماد عرض توريد منظومة كاميرات المعادي (شركة الأصدقاء - 55,050 ج.م)', 'مكتمل', 'سامح + علي (شركة الأصدقاء)'),
(40, 'كاميرات المراقبة', 'توريد 16 كاميرا مراقبة Hikvision بدقة 5 ميجابكسل لمقر المعادي', 'مكتمل', 'علي (شركة الأصدقاء)'),
(41, 'كاميرات المراقبة', 'توريد جهاز تسجيل شبكي NVR 16 قناة 4K وهارد 4TB Purple ومراجعة مدة الحفظ', 'مكتمل', 'علي (شركة الأصدقاء)'),
(42, 'كاميرات المراقبة', 'تركيب الكاميرات الصوتية بالمقر (المدخل، السيرفرات، الإدارة، العمليات)', 'جاري', 'علي (شركة الأصدقاء) + عماد'),
(43, 'كاميرات المراقبة', 'تركيب باقي الكاميرات بالقاعة والممرات وبوابات الخروج بالمعادي', 'جاري', 'علي (شركة الأصدقاء)'),
(44, 'كاميرات المراقبة', 'ربط الكاميرات بسويتش سيسكو 3850 PoE وتخصيص VLAN 20 مستقل', 'لم يبدأ', 'عماد + سامح'),
(47, 'تطبيقات 4B ووكالة ودارو', 'استلام حزمة التطبيق التجريبية 4B APK v1.4.2 بحجم 34.8 MB', 'مكتمل', 'سامح'),
(48, 'تطبيقات 4B ووكالة ودارو', 'استلام وفحص شاشات تصاميم Figma الرسمية لـ 4B', 'مكتمل', 'سامح'),
(49, 'تطبيقات 4B ووكالة ودارو', 'فحص واجهات الـ UI وتدفق طلب الرحلات داخلياً (UI Bug Bash)', 'جاري', 'سامح + فريق الجودة'),
(50, 'تطبيقات 4B ووكالة ودارو', 'اعتماد واختبار بوابة الدفع الإلكتروني لـ 4B (Fawry Enterprise)', 'لم يبدأ', 'سامح + هاني + فهد'),
(51, 'تطبيقات 4B ووكالة ودارو', 'تحديد معدل بث إحداثيات GPS للكباتن (3 ثوانٍ أم ديناميكي)', 'لم يبدأ', 'عماد + سامح'),
(52, 'تطبيقات 4B ووكالة ودارو', 'مراجعة خوارزمية التسعير الديناميكي (Surge Pricing) والمسافات', 'جاري', 'سامح'),
(53, 'تطبيقات 4B ووكالة ودارو', 'اختبار حزمة الـ APK على هواتف كباتن تجريبية ميدانياً (GPS Integrity Test 01)', 'لم يبدأ', 'موفق (العمليات) + سامح'),
(54, 'تطبيقات 4B ووكالة ودارو', 'ربط واجهة التطبيق بخادم PostGIS بقاعدة بيانات مشاوير', 'جاري', 'سامح'),
(55, 'تطبيقات 4B ووكالة ودارو', 'استلام حزمة APK التجريبية لتطبيق وكالة WIKALA v1.2 وإدخال بريد المطور', 'مكتمل', 'سامح'),
(56, 'تطبيقات 4B ووكالة ودارو', 'فحص وتدقيق لوحة تحكم وكالة (WIKALA Admin Panel)', 'مكتمل', 'سامح'),
(57, 'تطبيقات 4B ووكالة ودارو', 'استلام سورس كود Flutter الأصلي ومستودع GitHub لتطبيق وكالة', 'لم يبدأ', 'قيمة تك + سامح'),
(58, 'تطبيقات 4B ووكالة ودارو', 'استلام وتأمين مفاتيح التوقيع الرقمي Keystore الخاصة بتطبيق وكالة', 'لم يبدأ', 'قيمة تك + محمد مصطفى'),
(59, 'تطبيقات 4B ووكالة ودارو', 'مراجعة شاشات فيجما وملاحظات الـ 8 الخاصة بتطبيق دارو للزوار والسياح', 'مكتمل', 'سامح'),
(60, 'تطبيقات 4B ووكالة ودارو', 'التنسيق مع كريم بشأن شركات السياحة ومواءمة متطلبات دارو', 'لم يبدأ', 'سامح + هاني'),
(61, 'تطبيقات 4B ووكالة ودارو', 'متابعة تكامل الربط السياحي وطيران مصر الداخلي مع تطبيق دارو (مؤجل بعد 4B)', 'جاري', 'سامح'),
(62, 'تطبيقات 4B ووكالة ودارو', 'توثيق سجلات عمولات المنصة والمحفظة مع الإدارة المالية في سوبابيز', 'مكتمل', 'سامح + هاني'),
(63, 'قيمة تك والقانونية', 'استلام وثيقة خطة الـ 7 أسابيع الرسمية من قيمة تك (5 محطات)', 'مكتمل', 'سامح'),
(64, 'قيمة تك والقانونية', 'تحليل بنود تسليم المرحلة الأولى M1 (التشغيل الأساسي)', 'مكتمل', 'سامح'),
(65, 'قيمة تك والقانونية', 'ربط صرف الدفعات المالية بمحاضر الاستلام الفني الصارمة', 'جاري', 'سامح + هاني + محمد مصطفى'),
(66, 'قيمة تك والقانونية', 'المطالبة بدمج مرحلتي التشغيل الأساسي والتجاري لضغط المدة إلى 5 أسابيع', 'لم يبدأ', 'سامح + قيمة تك'),
(67, 'قيمة تك والقانونية', 'استلام السورس كود الكامل لكل مرحلة ومطابقته برمجياً', 'جاري', 'سامح'),
(68, 'قيمة تك والقانونية', 'مراجعة صلاحيات لوحة تحكم إدارة الرحلات والأسطول', 'جاري', 'سامح'),
(69, 'قيمة تك والقانونية', 'عقد جلسة العمل القانونية مع المستشار محمد مصطفى', 'مكتمل', 'سامح + محمد مصطفى'),
(70, 'قيمة تك والقانونية', 'مراجعة الثغرات القانونية في عقود شركة قيمة تك', 'مكتمل', 'محمد مصطفى'),
(71, 'قيمة تك والقانونية', 'صياغة محضر تسليم فني رسمي للسورس كود والمفاتيح مع قيمة تك', 'جاري', 'محمد مصطفى + سامح'),
(72, 'قيمة تك والقانونية', 'استخراج شهادات إيداع الملكية الفكرية بهيئة ITIDA لتطبيقات 4B ووكالة ودارو', 'لم يبدأ', 'محمد مصطفى'),
(73, 'قيمة تك والقانونية', 'توثيق البرمجيات بالسجل التجاري والشهر العقاري كأصول للشركة', 'لم يبدأ', 'محمد مصطفى + فهد'),
(74, 'قيمة تك والقانونية', 'إعداد ملف شروط ترخيص النقل الذكي لدى وزارة النقل LTRA', 'جاري', 'سامح + محمد مصطفى'),
(80, 'قيمة تك والقانونية', 'اعتماد الميزانية الإجمالية لتجهيزات سيرفرات المقر وتطبيق 4B', 'مكتمل', 'فهد'),
(81, 'المالية والفواتير (قيد التسليم)', 'أرشفة الفاتورة الضريبية لشركة QTS #1169 (96,295.80 ج.م — قيد التسليم للمالية)', 'مكتمل', 'سامح + هاني'),
(82, 'المالية والفواتير (قيد التسليم)', 'أرشفة الفاتورة الضريبية لشركة رد لاين #15947 (18,550 ج.م — قيد التسليم للمالية)', 'مكتمل', 'سامح + هاني'),
(83, 'المالية والفواتير (قيد التسليم)', 'أرشفة فاتورة تكنو ستورز الدقي (39,901.14 ج.م — قيد التسليم للمالية)', 'مكتمل', 'سامح + هاني'),
(84, 'المالية والفواتير (قيد التسليم)', 'أرشفة فاتورة سيسكو 3850 #1172 مع شركة QTS (11,970 ج.م — قيد التسليم للمالية)', 'مكتمل', 'سامح + هاني'),
(86, 'المالية والفواتير (قيد التسليم)', 'تخصيص بطاقة فيزا تجارية رسمية لسداد اشتراكات السيرفرات السحابية', 'لم يبدأ', 'هاني'),
(87, 'المالية والفواتير (قيد التسليم)', 'تجديد دومين mashawer.com.eg و دومين mashweer.net لعدة سنوات وتوحيد الدومين', 'لم يبدأ', 'هاني + سامح'),
(88, 'النطاقات والبريد الإلكتروني', 'حجز وتوثيق النطاق الوطني الرسمي mashawer.com.eg', 'مكتمل', 'المصرية EC + سامح'),
(89, 'النطاقات والبريد الإلكتروني', 'تفعيل الـ 5 إيميلات المؤسسية الرسمية على Zoho Lite المجانية', 'مكتمل', 'المصرية EC + سامح'),
(90, 'النطاقات والبريد الإلكتروني', 'تخصيص حصص البريد (10GB للإدارة و 5GB للأقسام)', 'مكتمل', 'سامح'),
(91, 'النطاقات والبريد الإلكتروني', 'ربط سجلات الـ DNS والـ MX Records وتأمين الـ SPF / DKIM', 'مكتمل', 'سامح'),
(92, 'النطاقات والبريد الإلكتروني', 'تسليم بيانات الدخول للبريد الإلكتروني للمسؤولين (فهد، هاني، مصطفى، موفق)', 'جاري', 'سامح'),
(93, 'تجهيزات مقر المعادي', 'اعتماد الرسم الهندسي المعماري الدقيق للمقر (25.91م × 20.94م)', 'مكتمل', 'سامح'),
(94, 'تجهيزات مقر المعادي', 'تسكين المكاتب 1 حتى 7 والقاعة الكبرى طبقاً للاحتياجات', 'مكتمل', 'سامح + فهد'),
(95, 'تجهيزات مقر المعادي', 'تجهيز الباب المصفح وقفل الأمان لغرفة السيرفرات المستقلة', 'جاري', 'سامح'),
(96, 'تجهيزات مقر المعادي', 'شراء أثاث المقر وكراسي العمل والترابيزات (طيبة رنين)', 'مكتمل', 'سامح'),
(97, 'تجهيزات مقر المعادي', 'تركيب تكييف مخصص مستمر العمل لغرفة السيرفرات 24/7', 'لم يبدأ', 'هاني + سامح'),
(98, 'سوبابيز والاعتمادية', 'إنشاء مشروع سوبابيز الجديد المخصص لمنظومة مشاوير', 'مكتمل', 'سامح'),
(99, 'سوبابيز والاعتمادية', 'ربط حساب سوبابيز بحساب GitHub للنشر التلقائي', 'جاري', 'سامح'),
(100, 'سوبابيز والاعتمادية', 'تشغيل Schema SQL المحدّث وتفعيل Audit Log وProtect Trigger على سوبابيز', 'مكتمل', 'سامح'),
(101, 'سوبابيز والاعتمادية', 'تحديث بيانات المشاريع والسيرفرات والإيميلات والـ 36 قراراً في سوبابيز', 'مكتمل', 'سامح'),
(104, 'سوبابيز والاعتمادية', 'فحص خط الفايبر المباشر لبرنامج 4B والتأكد من زمن التأخير < 5ms', 'جاري', 'عماد + سامح'),
(105, 'سوبابيز والاعتمادية', 'اختبار محاكاة انقطاع خط 4B والتحويل التلقائي للمسار الاحتياطي DR', 'لم يبدأ', 'سامح + مهندسي WE')
ON CONFLICT (id) DO UPDATE SET
  section = EXCLUDED.section,
  title = EXCLUDED.title,
  status = EXCLUDED.status,
  owner = EXCLUDED.owner,
  updated_at = NOW();

-- 20. RBAC Accounts (Purge fictitious users & Upsert 15 Verified Accounts)
DELETE FROM public.app_users WHERE id IN ('acc-user2', 'acc-user3', 'acc-user4', 'acc-user5', 'acc-user11', 'acc-user12', 'acc-user14', 'acc-user15', 'acc-user16');

INSERT INTO public.app_users (id, username, password_key, display_label, admin_note, job_title, department, zoho_email, phone, voip_ext, assigned_device, role_preset, active, allowed_views, exportable_views, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, view_permissions)
VALUES
('acc-admin', 'sameh', '12345678', 'سامح ياسين — مسؤول التكنولوجيا', 'مسؤول التكنولوجيا وإدارة المنظومة الرقمية (تحويلة 400) — إدارة تقنية كاملة دون صلاحية الاعتماد المالي المباشر', 'مسؤول التكنولوجيا', 'إدارة تكنولوجيا المعلومات', 'sameh@mashawer.com.eg', '', '400', 'Dell Precision / MacBook Pro', 'admin', TRUE, '["dash","approvals","org-hub","task-routing","dash-alerts","dash-charts","documents","legal-workspace","ops-workspace","cs-workspace","floorplan","rack","hardware_assets","handover","eco-overview","eco-4b","eco-wikala-daro","eco-infra","app-workspace","marketing","marketing-budget","telecom_lines","domains","wanted_domains","providers","api_keys","sites","payments","eco-finance","master-registry","permissions","settings"]'::jsonb, '["dash","approvals","org-hub","task-routing","dash-alerts","dash-charts","documents","legal-workspace","ops-workspace","cs-workspace","floorplan","rack","hardware_assets","handover","eco-overview","eco-4b","eco-wikala-daro","eco-infra","app-workspace","marketing","marketing-budget","telecom_lines","domains","wanted_domains","providers","api_keys","sites","payments","eco-finance","master-registry","permissions","settings"]'::jsonb, TRUE, TRUE, TRUE, TRUE, TRUE, '{"__mustChangePassword":false}'::jsonb),
('acc-user10', 'fahd', '12345678', 'فهد — مالك الشركة', 'مالك الشركة (تحويلة 100) — الاعتماد التنفيذي والمالي العام ومتابعة تقارير القطاعات', 'مالك الشركة', 'الإدارة التنفيذية', '', '', '100', '', 'owner_exec', TRUE, '["dash","approvals","org-hub","task-routing","dash-alerts","dash-charts","documents","legal-workspace","ops-workspace","cs-workspace","marketing","marketing-budget","eco-overview","eco-4b","eco-wikala-daro","app-workspace","deliverables","team","floorplan","rack","hardware_assets","eco-infra","handover","payments","eco-finance","providers","domains","telecom_lines","settings"]'::jsonb, '["dash","approvals","documents","marketing","marketing-budget","payments","eco-finance","deliverables"]'::jsonb, TRUE, TRUE, TRUE, TRUE, TRUE, '{"__mustChangePassword":true}'::jsonb),
('acc-user9', 'hany', '12345678', 'هاني — مدير المالية', 'مدير المالية — الاعتماد المالي للطلبات والفواتير وعقود WE وبوابة فوري والدفتر العام', 'مدير المالية', 'الإدارة المالية والمحاسبية', 'finance@mashweer.com.eg', '', '200', '', 'cfo', TRUE, '["dash","approvals","org-hub","task-routing","dash-alerts","dash-charts","documents","payments","eco-finance","marketing-budget","domains","providers","telecom_lines","hardware_assets","settings"]'::jsonb, '["approvals","documents","payments","eco-finance","marketing-budget","domains","providers","telecom_lines"]'::jsonb, TRUE, TRUE, TRUE, TRUE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user17', 'ashraf', '12345678', 'أشرف — محاسب مراجعة', 'محاسب مراجعة بالإدارة المالية والمحاسبية تحت إشراف هاني', 'محاسب مراجعة', 'الإدارة المالية والمحاسبية', '', '', '201', '', 'accounting', TRUE, '["approvals","task-routing","dash-alerts","documents","payments","eco-finance","domains","telecom_lines","hardware_assets","settings"]'::jsonb, '["approvals","documents","payments","eco-finance"]'::jsonb, TRUE, TRUE, TRUE, TRUE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user8', 'amr', '12345678', 'عمرو — مدير العمليات', 'مدير العمليات لتشغيل 4B والأسطول والكول سنتر (تحويلة 700)', 'مدير العمليات', 'إدارة العمليات', 'operation@mashweer.com.eg', '', '700', '', 'ops', TRUE, '["dash","approvals","org-hub","task-routing","dash-alerts","documents","ops-workspace","cs-workspace","app-workspace","eco-overview","eco-4b","settings"]'::jsonb, '["ops-workspace","documents"]'::jsonb, TRUE, TRUE, TRUE, FALSE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user13', 'mowaffaq', '12345678', 'موفق — مدير العمليات', 'مدير العمليات — إدارة التشغيل الميداني والكباتن وغرفة العمليات (تحويلة 701)', 'مدير العمليات', 'إدارة العمليات', 'operation@mashweer.com.eg', '', '701', '', 'ops', TRUE, '["dash","approvals","org-hub","task-routing","dash-alerts","documents","ops-workspace","cs-workspace","app-workspace","eco-overview","eco-4b","settings"]'::jsonb, '["ops-workspace","documents"]'::jsonb, TRUE, TRUE, TRUE, FALSE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user6', 'emad', '12345678', 'عماد — مهندس البنية التحتية والشبكات', 'مهندس البنية التحتية والشبكات بمقر المعادي — الراك 27U والسنترال 604A وخطوط WE', 'مهندس البنية التحتية والشبكات', 'إدارة تكنولوجيا المعلومات', 'emad@mashawer.com.eg', '', '403', '', 'it', TRUE, '["approvals","org-hub","task-routing","documents","floorplan","rack","hardware_assets","handover","eco-infra","telecom_lines","domains","sites","providers","settings"]'::jsonb, '["hardware_assets","domains","sites","documents"]'::jsonb, TRUE, TRUE, TRUE, FALSE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user7', 'obeid', '12345678', 'أحمد عبيد — مساعد الدعم الفني', 'مساعد الدعم الفني وتجهيز المحطات والأجهزة بالمقر (تحويلة 401)', 'مساعد الدعم الفني', 'إدارة تكنولوجيا المعلومات', 'support@mashweer.com.eg', '', '401', '', 'it', TRUE, '["task-routing","documents","floorplan","rack","hardware_assets","handover","sites","settings"]'::jsonb, '[]'::jsonb, FALSE, TRUE, FALSE, FALSE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user20', 'mohanad', '12345678', 'مهند — مطور واجهات ويب', 'مطور واجهات ويب (React.js، خبرة سنتين — منصب مخطط ضمن إدارة تكنولوجيا المعلومات)', 'مطور واجهات ويب', 'إدارة تكنولوجيا المعلومات', 'mohanad@mashawer.com.eg', '', '402', '', 'apps', TRUE, '["task-routing","documents","app-workspace","eco-overview","eco-4b","eco-wikala-daro","settings"]'::jsonb, '[]'::jsonb, FALSE, TRUE, FALSE, FALSE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user21', 'omar', '12345678', 'عمر — محلل بيانات العمليات', 'تحليل ومراجعة البيانات التشغيلية للأسطول والرحلات (تحويلة 702)', 'محلل بيانات العمليات', 'إدارة العمليات', 'omar.ops@mashawer.com.eg', '', '702', '', 'ops', TRUE, '["dash","approvals","task-routing","dash-alerts","documents","ops-workspace","eco-4b","settings"]'::jsonb, '[]'::jsonb, TRUE, TRUE, TRUE, FALSE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user22', 'bassam', '12345678', 'بسام — قائد فريق خدمة العملاء', 'قائد فريق خدمة العملاء ومتابعة الشكاوى والتصعيدات ومستويات الخدمة SLA (تحويلة 703)', 'قائد فريق خدمة العملاء', 'خدمة العملاء', 'support.lead@mashawer.com.eg', '', '703', '', 'cs', TRUE, '["dash","approvals","task-routing","dash-alerts","documents","cs-workspace","eco-4b","settings"]'::jsonb, '["cs-workspace"]'::jsonb, TRUE, TRUE, TRUE, FALSE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user18', 'legal', '12345678', 'محمد مصطفى — مستشار قانوني', 'مستشار قانوني — ملفات تراخيص LTRA وحماية الملكية الفكرية والعقود (تحويلة 300)', 'مستشار قانوني', 'الشؤون القانونية', 'legal@mashawer.com.eg', '', '300', '', 'legal', TRUE, '["approvals","org-hub","task-routing","documents","legal-workspace","eco-overview","eco-4b","eco-wikala-daro","settings"]'::jsonb, '["approvals","documents","legal-workspace"]'::jsonb, TRUE, TRUE, TRUE, FALSE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user19', 'abdelhalim', '12345678', 'عبد الحليم — مستشار قانوني', 'مستشار قانوني — صياغة العقود والمذكرات والاستشارات القانونية (تحويلة 301)', 'مستشار قانوني', 'الشؤون القانونية', 'legal2@mashawer.com.eg', '', '301', '', 'legal', TRUE, '["approvals","org-hub","task-routing","documents","legal-workspace","eco-overview","eco-4b","eco-wikala-daro","settings"]'::jsonb, '["approvals","documents","legal-workspace"]'::jsonb, TRUE, TRUE, TRUE, FALSE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user1', 'mohsen', '12345678', 'محمد محسن — مسؤول التسويق والدعاية', 'مسؤول التسويق والدعاية — إدارة الحملات وخطة النشر للتطبيقات الثلاثة', 'مسؤول التسويق والدعاية', 'التسويق والدعاية والإعلان', 'marketing@mashawer.com.eg', '', '', '', 'marketing_head', TRUE, '["approvals","org-hub","task-routing","documents","marketing","marketing-budget","eco-overview","settings"]'::jsonb, '["approvals","documents","marketing","marketing-budget"]'::jsonb, TRUE, TRUE, TRUE, TRUE, FALSE, '{"__mustChangePassword":true}'::jsonb),
('acc-user23', 'zidan', '12345678', 'مكتب محمد زيدان — محاسب قانوني خارجي', 'جهة خارجية متعاقدة — مراجعة محاسبية وضريبية مستقلة بصلاحيات عرض وتصدير محدودة', 'محاسب قانوني خارجي', 'الإدارة المالية والمحاسبية', 'accounting.zidan@mashawer.com.eg', '', '', '', 'external_partner', TRUE, '["task-routing","documents","payments","eco-finance","settings"]'::jsonb, '["eco-finance","payments"]'::jsonb, FALSE, FALSE, TRUE, TRUE, FALSE, '{"__mustChangePassword":true}'::jsonb)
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

-- 21. Joint Tasks Notification Routing Seed + Unified Status Normalization
DELETE FROM public.task_assignments WHERE assignee_user_id IN ('acc-user2', 'acc-user3', 'acc-user4', 'acc-user5', 'acc-user11', 'acc-user12', 'acc-user14', 'acc-user15', 'acc-user16');

UPDATE public.task_assignments
SET status = CASE
  WHEN status IN ('مكتمل', 'تم') THEN 'مكتمل'
  WHEN status IN ('جاري', 'جاري التنفيذ', 'قيد التنفيذ', 'تم الاطلاع') THEN 'جاري'
  WHEN status IN ('متوقف', 'معلق') THEN 'متوقف'
  WHEN status IN ('ملغي') THEN 'ملغي'
  ELSE 'لم يبدأ'
END
WHERE status IN ('مُرسل', 'تم الاطلاع', 'قيد التنفيذ', 'جاري التنفيذ', 'تم', 'لم يتم', 'معلق');

INSERT INTO public.task_assignments (id, source_registry_id, task_title, category, assignee_user_id, assignee_name, assigned_by, priority, status, notification_note)
VALUES
('joint-1', 1, 'شراء واعتماد سيرفر ديل بلاتينيوم Dell PowerEdge R640', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (العتاد والراك) — المسؤول: سامح + شركة QTS'),
('joint-2', 2, 'شراء وتوريد جهازي HP Workstation Z440 (معالج Xeon 18-Core)', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (العتاد والراك) — المسؤول: سامح + شركة QTS'),
('joint-3', 3, 'شراء واعتماد سويتش سيسكو 48 بورت Cisco Catalyst 3850 PoE+', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (العتاد والراك) — المسؤول: عماد + سامح'),
('joint-4', 4, 'توريد كابينة راك بيرلا 27U أرضي عمق 1000 مم للغرفة المستقلة', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (العتاد والراك) — المسؤول: رد لاين البستان + سامح'),
('joint-5', 5, 'توريد جهاز فحص وتتبع الكابلات I-Pook PK65H وأراجة Root 2*1', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (العتاد والراك) — المسؤول: رد لاين البستان'),
('joint-7', 7, 'شراء وتوريد 3 أجهزة كمبيوتر DELL Core i5 الجيل العاشر', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (العتاد والراك) — المسؤول: تكنو ستورز الدقي'),
('joint-8', 8, 'شراء وتوريد 3 شاشات HP 22 بوصة بكاميرا مدمجة', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (العتاد والراك) — المسؤول: تكنو ستورز الدقي'),
('joint-9', 9, 'تثبيت الباور سبلاي المزدوج 715W لسويتش سيسكو 3850', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (العتاد والراك) — المسؤول: عماد + أحمد عبيد'),
('joint-10', 10, 'توريد وحدة PDU سيرفرية 8 منافذ لتنظيم كهرباء الراك', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (العتاد والراك) — المسؤول: رد لاين'),
('joint-11', 11, 'شراء جهاز مزود طاقة غير منقطع UPS 1500VA لغرفة السيرفرات', 'العتاد والراك', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (العتاد والراك) — المسؤول: سامح + هاني'),
('joint-12', 12, 'تركيب الباتش بانل 24 بورت وترتيب أسلاك الراك المنظم', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (العتاد والراك) — المسؤول: عماد + فريق الشبكات'),
('joint-13', 13, 'توسيع ذاكرة سيرفر Dell R640 من 64GB إلى 128GB ECC', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (العتاد والراك) — المسؤول: سامح'),
('joint-14', 14, 'تركيب شاشات المراقبة الـ 3 على جهاز الـ Z الثاني بمكتب الـ IT', 'العتاد والراك', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (العتاد والراك) — المسؤول: سامح'),
('joint-15', 15, 'اعتماد تثبيت نظام Proxmox VE 8.x كنظام تشغيل أساسي لجهاز الـ Z', 'الأنظمة والخوادم المحلية', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (الأنظمة والخوادم المحلية) — المسؤول: عماد + سامح'),
('joint-17', 17, 'تهيئة نظام تسجيل كاميرات المراقبة الداخلي NVR ومراجعة سعة 4TB', 'الأنظمة والخوادم المحلية', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (الأنظمة والخوادم المحلية) — المسؤول: عماد + سامح'),
('joint-18', 18, 'بناء بيئة حاويات Docker & Portainer لاستضافة التطبيقات الداخلية', 'الأنظمة والخوادم المحلية', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (الأنظمة والخوادم المحلية) — المسؤول: سامح'),
('joint-19', 19, 'دراسة جدوى تراخيص ميكروسوفت سيرفر لكل كور مقابل البرمجيات الحرة', 'الأنظمة والخوادم المحلية', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (الأنظمة والخوادم المحلية) — المسؤول: سامح'),
('joint-20', 20, 'تثبيت نظام Ubuntu Server 24.04 LTS على سيرفر Dell R640', 'الأنظمة والخوادم المحلية', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (الأنظمة والخوادم المحلية) — المسؤول: عماد + سامح'),
('joint-21', 21, 'ضبط خادم PostGIS 16 و Redis 7 لقواعد البيانات الجغرافية', 'الأنظمة والخوادم المحلية', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (الأنظمة والخوادم المحلية) — المسؤول: سامح'),
('joint-22', 22, 'إعداد سكربت النسخ الاحتياطي التلقائي اليومي (Automated Backup)', 'الأنظمة والخوادم المحلية', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (الأنظمة والخوادم المحلية) — المسؤول: سامح'),
('joint-23', 23, 'اختبار تشغيل بورتات PoE الـ 48 بسويتش سيسكو 3850', 'الشبكات والكابلات', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (الشبكات والكابلات) — المسؤول: عماد + أحمد عبيد'),
('joint-24', 24, 'تقسيم شبكات الـ VLANs المعزولة (كاميرات، موظفين، سيرفرات، ضيوف)', 'الشبكات والكابلات', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (الشبكات والكابلات) — المسؤول: عماد + سامح'),
('joint-25', 25, 'سحب كابلات Cat6 داخل السقف المعلق لمكاتب المقر', 'الشبكات والكابلات', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (الشبكات والكابلات) — المسؤول: عماد + فني الشبكات'),
('joint-26', 26, 'تأريج وربط نقاط الإنترنت الـ 17 بالقاعة الكبرى للموظفين', 'الشبكات والكابلات', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (الشبكات والكابلات) — المسؤول: عماد + فني الشبكات'),
('joint-27', 27, 'تركيب مخرج شبكة مزدوج بغرفة السيرفرات ومكتب الإدارة', 'الشبكات والكابلات', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (الشبكات والكابلات) — المسؤول: عماد + فني الشبكات'),
('joint-28', 28, 'شراء سلم معدني 6 درجات مخصص لصيانة الكابلات بالأسقف (طيبة رنين)', 'الشبكات والكابلات', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (الشبكات والكابلات) — المسؤول: سامح'),
('joint-29', 29, 'اختبار مسارات الكابلات وتأكيد سلامتها بجهاز I-Pook Tracker', 'الشبكات والكابلات', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (الشبكات والكابلات) — المسؤول: عماد + سامح'),
('joint-30', 30, 'توريد وتركيب راوتر فودافون 5G وشريحة باقة المقر الاحتياطية', 'الشبكات والكابلات', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (الشبكات والكابلات) — المسؤول: سامح'),
('joint-31', 31, 'طلب واعتماد عرض خادم 4B السحابي بمركز بيانات القرية الذكية', 'المصرية للاتصالات WE', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (المصرية للاتصالات WE) — المسؤول: سامح + أحمد غريب'),
('joint-32', 32, 'توقيع أمر الشراء النهائي لخوادم 4B السحابية PO #6078933 (201,874 ج.م/ربع سنوي)', 'المصرية للاتصالات WE', 'acc-user10', 'فهد — مالك الشركة', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (المصرية للاتصالات WE) — المسؤول: سامح + فهد'),
('joint-33', 33, 'اعتماد تفعيل جدار الحماية F5 WAF للخادم السحابي', 'المصرية للاتصالات WE', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (المصرية للاتصالات WE) — المسؤول: المصرية للاتصالات WE'),
('joint-34', 34, 'دراسة خط التجميع الفايبر المركزي 24Mbps لمقر المعادي', 'المصرية للاتصالات WE', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (المصرية للاتصالات WE) — المسؤول: عماد + سامح'),
('joint-35', 35, 'توقيع وتفعيل تعاقد خط الفايبر المركزي 24Mbps بقيمة 360 ألف ج.م/سنة (PO #6078927)', 'المصرية للاتصالات WE', 'acc-user10', 'فهد — مالك الشركة', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (المصرية للاتصالات WE) — المسؤول: فهد + سامح'),
('joint-36', 36, 'تجهيز خطوط L3VPN الفرعية لـ 6 محافظات بسرعة 4Mbps', 'المصرية للاتصالات WE', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (المصرية للاتصالات WE) — المسؤول: المصرية للاتصالات WE'),
('joint-37', 37, 'فصل وتأجيل تكلفة الربط مع الجهات الخارجية لحساب مستقل', 'المصرية للاتصالات WE', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (المصرية للاتصالات WE) — المسؤول: سامح'),
('joint-38', 38, 'التنسيق التقني مع أحمد محرم لتجهيز بيئة الـ Production', 'المصرية للاتصالات WE', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (المصرية للاتصالات WE) — المسؤول: سامح'),
('joint-39', 39, 'اعتماد عرض توريد منظومة كاميرات المعادي (شركة الأصدقاء - 55,050 ج.م)', 'كاميرات المراقبة', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (كاميرات المراقبة) — المسؤول: سامح + علي (شركة الأصدقاء)'),
('joint-40', 40, 'توريد 16 كاميرا مراقبة Hikvision بدقة 5 ميجابكسل لمقر المعادي', 'كاميرات المراقبة', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (كاميرات المراقبة) — المسؤول: علي (شركة الأصدقاء)'),
('joint-41', 41, 'توريد جهاز تسجيل شبكي NVR 16 قناة 4K وهارد 4TB Purple ومراجعة مدة الحفظ', 'كاميرات المراقبة', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (كاميرات المراقبة) — المسؤول: علي (شركة الأصدقاء)'),
('joint-42', 42, 'تركيب الكاميرات الصوتية بالمقر (المدخل، السيرفرات، الإدارة، العمليات)', 'كاميرات المراقبة', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (كاميرات المراقبة) — المسؤول: علي (شركة الأصدقاء) + عماد'),
('joint-43', 43, 'تركيب باقي الكاميرات بالقاعة والممرات وبوابات الخروج بالمعادي', 'كاميرات المراقبة', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (كاميرات المراقبة) — المسؤول: علي (شركة الأصدقاء)'),
('joint-44', 44, 'ربط الكاميرات بسويتش سيسكو 3850 PoE وتخصيص VLAN 20 مستقل', 'كاميرات المراقبة', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (كاميرات المراقبة) — المسؤول: عماد + سامح'),
('joint-47', 47, 'استلام حزمة التطبيق التجريبية 4B APK v1.4.2 بحجم 34.8 MB', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح'),
('joint-48', 48, 'استلام وفحص شاشات تصاميم Figma الرسمية لـ 4B', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح'),
('joint-49', 49, 'فحص واجهات الـ UI وتدفق طلب الرحلات داخلياً (UI Bug Bash)', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح + فريق الجودة'),
('joint-50', 50, 'اعتماد واختبار بوابة الدفع الإلكتروني لـ 4B (Fawry Enterprise)', 'تطبيقات 4B ووكالة ودارو', 'acc-user10', 'فهد — مالك الشركة', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح + هاني + فهد'),
('joint-51', 51, 'تحديد معدل بث إحداثيات GPS للكباتن (3 ثوانٍ أم ديناميكي)', 'تطبيقات 4B ووكالة ودارو', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: عماد + سامح'),
('joint-52', 52, 'مراجعة خوارزمية التسعير الديناميكي (Surge Pricing) والمسافات', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح'),
('joint-53', 53, 'اختبار حزمة الـ APK على هواتف كباتن تجريبية ميدانياً (GPS Integrity Test 01)', 'تطبيقات 4B ووكالة ودارو', 'acc-user13', 'موفق — مدير العمليات', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: موفق (العمليات) + سامح'),
('joint-54', 54, 'ربط واجهة التطبيق بخادم PostGIS بقاعدة بيانات مشاوير', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح'),
('joint-55', 55, 'استلام حزمة APK التجريبية لتطبيق وكالة WIKALA v1.2 وإدخال بريد المطور', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح'),
('joint-56', 56, 'فحص وتدقيق لوحة تحكم وكالة (WIKALA Admin Panel)', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح'),
('joint-57', 57, 'استلام سورس كود Flutter الأصلي ومستودع GitHub لتطبيق وكالة', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: قيمة تك + سامح'),
('joint-58', 58, 'استلام وتأمين مفاتيح التوقيع الرقمي Keystore الخاصة بتطبيق وكالة', 'تطبيقات 4B ووكالة ودارو', 'acc-user18', 'محمد مصطفى — مستشار قانوني', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: قيمة تك + محمد مصطفى'),
('joint-59', 59, 'مراجعة شاشات فيجما وملاحظات الـ 8 الخاصة بتطبيق دارو للزوار والسياح', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح'),
('joint-60', 60, 'التنسيق مع كريم بشأن شركات السياحة ومواءمة متطلبات دارو', 'تطبيقات 4B ووكالة ودارو', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح + هاني'),
('joint-61', 61, 'متابعة تكامل الربط السياحي وطيران مصر الداخلي مع تطبيق دارو (مؤجل بعد 4B)', 'تطبيقات 4B ووكالة ودارو', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح'),
('joint-62', 62, 'توثيق سجلات عمولات المنصة والمحفظة مع الإدارة المالية في سوبابيز', 'تطبيقات 4B ووكالة ودارو', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (تطبيقات 4B ووكالة ودارو) — المسؤول: سامح + هاني'),
('joint-63', 63, 'استلام وثيقة خطة الـ 7 أسابيع الرسمية من قيمة تك (5 محطات)', 'قيمة تك والقانونية', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: سامح'),
('joint-64', 64, 'تحليل بنود تسليم المرحلة الأولى M1 (التشغيل الأساسي)', 'قيمة تك والقانونية', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: سامح'),
('joint-65', 65, 'ربط صرف الدفعات المالية بمحاضر الاستلام الفني الصارمة', 'قيمة تك والقانونية', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: سامح + هاني + محمد مصطفى'),
('joint-66', 66, 'المطالبة بدمج مرحلتي التشغيل الأساسي والتجاري لضغط المدة إلى 5 أسابيع', 'قيمة تك والقانونية', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: سامح + قيمة تك'),
('joint-67', 67, 'استلام السورس كود الكامل لكل مرحلة ومطابقته برمجياً', 'قيمة تك والقانونية', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: سامح'),
('joint-68', 68, 'مراجعة صلاحيات لوحة تحكم إدارة الرحلات والأسطول', 'قيمة تك والقانونية', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: سامح'),
('joint-69', 69, 'عقد جلسة العمل القانونية مع المستشار محمد مصطفى', 'قيمة تك والقانونية', 'acc-user18', 'محمد مصطفى — مستشار قانوني', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: سامح + محمد مصطفى'),
('joint-70', 70, 'مراجعة الثغرات القانونية في عقود شركة قيمة تك', 'قيمة تك والقانونية', 'acc-user18', 'محمد مصطفى — مستشار قانوني', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: محمد مصطفى'),
('joint-71', 71, 'صياغة محضر تسليم فني رسمي للسورس كود والمفاتيح مع قيمة تك', 'قيمة تك والقانونية', 'acc-user18', 'محمد مصطفى — مستشار قانوني', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: محمد مصطفى + سامح'),
('joint-72', 72, 'استخراج شهادات إيداع الملكية الفكرية بهيئة ITIDA لتطبيقات 4B ووكالة ودارو', 'قيمة تك والقانونية', 'acc-user18', 'محمد مصطفى — مستشار قانوني', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: محمد مصطفى'),
('joint-73', 73, 'توثيق البرمجيات بالسجل التجاري والشهر العقاري كأصول للشركة', 'قيمة تك والقانونية', 'acc-user10', 'فهد — مالك الشركة', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: محمد مصطفى + فهد'),
('joint-74', 74, 'إعداد ملف شروط ترخيص النقل الذكي لدى وزارة النقل LTRA', 'قيمة تك والقانونية', 'acc-user18', 'محمد مصطفى — مستشار قانوني', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: سامح + محمد مصطفى'),
('joint-80', 80, 'اعتماد الميزانية الإجمالية لتجهيزات سيرفرات المقر وتطبيق 4B', 'قيمة تك والقانونية', 'acc-user10', 'فهد — مالك الشركة', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (قيمة تك والقانونية) — المسؤول: فهد'),
('joint-81', 81, 'أرشفة الفاتورة الضريبية لشركة QTS #1169 (96,295.80 ج.م — قيد التسليم للمالية)', 'المالية والفواتير (قيد التسليم)', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (المالية والفواتير (قيد التسليم)) — المسؤول: سامح + هاني'),
('joint-82', 82, 'أرشفة الفاتورة الضريبية لشركة رد لاين #15947 (18,550 ج.م — قيد التسليم للمالية)', 'المالية والفواتير (قيد التسليم)', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (المالية والفواتير (قيد التسليم)) — المسؤول: سامح + هاني'),
('joint-83', 83, 'أرشفة فاتورة تكنو ستورز الدقي (39,901.14 ج.م — قيد التسليم للمالية)', 'المالية والفواتير (قيد التسليم)', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (المالية والفواتير (قيد التسليم)) — المسؤول: سامح + هاني'),
('joint-84', 84, 'أرشفة فاتورة سيسكو 3850 #1172 مع شركة QTS (11,970 ج.م — قيد التسليم للمالية)', 'المالية والفواتير (قيد التسليم)', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (المالية والفواتير (قيد التسليم)) — المسؤول: سامح + هاني'),
('joint-86', 86, 'تخصيص بطاقة فيزا تجارية رسمية لسداد اشتراكات السيرفرات السحابية', 'المالية والفواتير (قيد التسليم)', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (المالية والفواتير (قيد التسليم)) — المسؤول: هاني'),
('joint-87', 87, 'تجديد دومين mashawer.com.eg و دومين mashweer.net لعدة سنوات وتوحيد الدومين', 'المالية والفواتير (قيد التسليم)', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (المالية والفواتير (قيد التسليم)) — المسؤول: هاني + سامح'),
('joint-88', 88, 'حجز وتوثيق النطاق الوطني الرسمي mashawer.com.eg', 'النطاقات والبريد الإلكتروني', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (النطاقات والبريد الإلكتروني) — المسؤول: المصرية EC + سامح'),
('joint-89', 89, 'تفعيل الـ 5 إيميلات المؤسسية الرسمية على Zoho Lite المجانية', 'النطاقات والبريد الإلكتروني', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (النطاقات والبريد الإلكتروني) — المسؤول: المصرية EC + سامح'),
('joint-90', 90, 'تخصيص حصص البريد (10GB للإدارة و 5GB للأقسام)', 'النطاقات والبريد الإلكتروني', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (النطاقات والبريد الإلكتروني) — المسؤول: سامح'),
('joint-91', 91, 'ربط سجلات الـ DNS والـ MX Records وتأمين الـ SPF / DKIM', 'النطاقات والبريد الإلكتروني', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (النطاقات والبريد الإلكتروني) — المسؤول: سامح'),
('joint-92', 92, 'تسليم بيانات الدخول للبريد الإلكتروني للمسؤولين (فهد، هاني، مصطفى، موفق)', 'النطاقات والبريد الإلكتروني', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (النطاقات والبريد الإلكتروني) — المسؤول: سامح'),
('joint-93', 93, 'اعتماد الرسم الهندسي المعماري الدقيق للمقر (25.91م × 20.94م)', 'تجهيزات مقر المعادي', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (تجهيزات مقر المعادي) — المسؤول: سامح'),
('joint-94', 94, 'تسكين المكاتب 1 حتى 7 والقاعة الكبرى طبقاً للاحتياجات', 'تجهيزات مقر المعادي', 'acc-user10', 'فهد — مالك الشركة', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (تجهيزات مقر المعادي) — المسؤول: سامح + فهد'),
('joint-95', 95, 'تجهيز الباب المصفح وقفل الأمان لغرفة السيرفرات المستقلة', 'تجهيزات مقر المعادي', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (تجهيزات مقر المعادي) — المسؤول: سامح'),
('joint-96', 96, 'شراء أثاث المقر وكراسي العمل والترابيزات (طيبة رنين)', 'تجهيزات مقر المعادي', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (تجهيزات مقر المعادي) — المسؤول: سامح'),
('joint-97', 97, 'تركيب تكييف مخصص مستمر العمل لغرفة السيرفرات 24/7', 'تجهيزات مقر المعادي', 'acc-user9', 'هاني — مدير المالية', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (تجهيزات مقر المعادي) — المسؤول: هاني + سامح'),
('joint-98', 98, 'إنشاء مشروع سوبابيز الجديد المخصص لمنظومة مشاوير', 'سوبابيز والاعتمادية', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (سوبابيز والاعتمادية) — المسؤول: سامح'),
('joint-99', 99, 'ربط حساب سوبابيز بحساب GitHub للنشر التلقائي', 'سوبابيز والاعتمادية', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (سوبابيز والاعتمادية) — المسؤول: سامح'),
('joint-100', 100, 'تشغيل Schema SQL المحدّث وتفعيل Audit Log وProtect Trigger على سوبابيز', 'سوبابيز والاعتمادية', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (سوبابيز والاعتمادية) — المسؤول: سامح'),
('joint-101', 101, 'تحديث بيانات المشاريع والسيرفرات والإيميلات والـ 36 قراراً في سوبابيز', 'سوبابيز والاعتمادية', 'acc-admin', 'سامح ياسين — مسؤول التكنولوجيا', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'مكتمل', 'مهمة مشتركة (سوبابيز والاعتمادية) — المسؤول: سامح'),
('joint-104', 104, 'فحص خط الفايبر المباشر لبرنامج 4B والتأكد من زمن التأخير < 5ms', 'سوبابيز والاعتمادية', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'متوسطة', 'جاري', 'مهمة مشتركة (سوبابيز والاعتمادية) — المسؤول: عماد + سامح'),
('joint-105', 105, 'اختبار محاكاة انقطاع خط 4B والتحويل التلقائي للمسار الاحتياطي DR', 'سوبابيز والاعتمادية', 'acc-user6', 'عماد — مهندس البنية التحتية والشبكات', 'سامح ياسين — مسؤول التكنولوجيا', 'عالية', 'لم يبدأ', 'مهمة مشتركة (سوبابيز والاعتمادية) — المسؤول: سامح + مهندسي WE')
ON CONFLICT (id) DO NOTHING;

-- 22. Marketing Pending Topics (4 Phases across 12 Months)
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes)
VALUES
('mkt-topic-1', 1, 'الموضوع 1: خطة تدشين ونشر تطبيق 4B بالكامل في شهر ديسمبر', '4B', 'ديسمبر (شهر 12)', 'محمد محسن + الفريق', 'معلق', 'تجهيز الرسائل والمواد البصرية وخطة النشر الميداني والرقمي لإطلاق 4B.'),
('mkt-topic-2', 2, 'الموضوع 2: خطة نشر تطبيق WIKALA بالكامل في شهر يناير واستدامة 4B', 'WIKALA', 'يناير (شهر 1)', 'محمد محسن + الفريق', 'معلق', 'تقديم منصة WIKALA بالتوازي مع استمرار الحملات الداعمة لتطبيق 4B.'),
('mkt-topic-3', 3, 'الموضوع 3: خطة نشر تطبيق DARO بالكامل في شهر فبراير واستدامة 4B وWIKALA', 'DARO', 'فبراير (شهر 2)', 'محمد محسن + الفريق', 'معلق', 'استكمال نشر التطبيق الثالث مع استمرار التغطية الدعائية للتطبيقات السابقة.'),
('mkt-topic-4', 4, 'الموضوع 4: جدول استدامة الدعاية السنوية لمدة عام كامل (12 شهراً) ومتابعة التنفيذ', 'التطبيقات الثلاثة (4B + WIKALA + DARO)', 'مارس – نوفمبر (باقي السنة)', 'محمد محسن + الفريق', 'معلق', 'تثبيت وتيرة النشر الشهري وتقارير الأداء الدورية طوال فترة التعاقد السنوي.')
ON CONFLICT (id) DO UPDATE SET
  topic_number = EXCLUDED.topic_number,
  title = EXCLUDED.title,
  target_app = EXCLUDED.target_app,
  rollout_month = EXCLUDED.rollout_month,
  owner = EXCLUDED.owner,
  notes = EXCLUDED.notes,
  updated_at = NOW();

-- 23. Focused Open Question Bank (Q26-001 .. Q26-086) — Prune Obsolete Unanswered Rows
DELETE FROM public.dashboard_questions
WHERE id NOT IN ('Q26-001', 'Q26-002', 'Q26-003', 'Q26-004', 'Q26-005', 'Q26-006', 'Q26-007', 'Q26-008', 'Q26-009', 'Q26-010', 'Q26-011', 'Q26-012', 'Q26-013', 'Q26-014', 'Q26-015', 'Q26-016', 'Q26-017', 'Q26-018', 'Q26-019', 'Q26-020', 'Q26-021', 'Q26-022', 'Q26-023', 'Q26-024', 'Q26-025', 'Q26-026', 'Q26-027', 'Q26-028', 'Q26-029', 'Q26-030', 'Q26-031', 'Q26-032', 'Q26-033', 'Q26-034', 'Q26-035', 'Q26-036', 'Q26-037', 'Q26-038', 'Q26-039', 'Q26-040', 'Q26-041', 'Q26-042', 'Q26-043', 'Q26-044', 'Q26-045', 'Q26-046', 'Q26-047', 'Q26-048', 'Q26-049', 'Q26-050', 'Q26-051', 'Q26-052', 'Q26-053', 'Q26-054', 'Q26-055', 'Q26-056', 'Q26-057', 'Q26-058', 'Q26-059', 'Q26-060', 'Q26-061', 'Q26-062', 'Q26-063', 'Q26-064', 'Q26-065', 'Q26-066', 'Q26-067', 'Q26-068', 'Q26-069', 'Q26-070', 'Q26-071', 'Q26-072', 'Q26-073', 'Q26-074', 'Q26-075', 'Q26-076', 'Q26-077', 'Q26-078', 'Q26-079', 'Q26-080', 'Q26-081', 'Q26-082', 'Q26-083', 'Q26-084', 'Q26-085', 'Q26-086')
  AND COALESCE(answered, false) = false
  AND COALESCE(trim(selected_option), '') = ''
  AND COALESCE(trim(custom_answer), '') = '';

INSERT INTO public.dashboard_questions (id, question_number, category, question, options, suggested_option, selected_option, custom_answer, answered)
VALUES
('Q26-001', 1, 'إطلاق 4B والمتاجر', 'متابعة القرار الملغى (q-001): ما التسمية التجارية النهائية المعتمدة لـ 4B على متجري Apple وGoogle؟', '["4B للركاب + 4B Captain للكباتن","4B مشاوير للعملاء + كابتن مشاوير","توحيد العلامة باسم 4B فقط مع وسم الكابتن","تأجيل التثبيت النهائي لاجتماع الهوية الأسبوع الحالي"]'::jsonb, '4B للركاب + 4B Captain للكباتن', '', '', FALSE),
('Q26-002', 2, 'إطلاق 4B والمتاجر', 'حسم تعارض القرار (q-004): هل يعتمد إطلاق 4B على BroadNet SMS فقط أم BroadNet + WhatsApp Cloud API معاً؟', '["BroadNet للـ SMS/OTP + WhatsApp Cloud API للإشعارات","BroadNet SMS فقط في الإطلاق الأول ثم إضافة واتساب لاحقاً","تجربة الاثنين مع مقارنة تكلفة الرسالة خلال البيتا","الاعتماد على WhatsApp OTP أولاً وBroadNet كاحتياطي"]'::jsonb, 'BroadNet للـ SMS/OTP + WhatsApp Cloud API للإشعارات', '', '', FALSE),
('Q26-003', 3, 'إطلاق 4B والمتاجر', 'ما هيكل التعريفة الافتراضية لرحلات 4B (فتح العداد، سعر الكيلومتر، دقيقة الانتظار، معامل الذروة) عند البيتا؟', '["اعتماد جدول تسعير تنافسي من عمرو وموفق قبل البيتا بـ 7 أيام","تثبيت تعريفة ثابتة بدون Surge أول 30 يوماً لجذب الركاب","ربط السعر الديناميكي بسقف أقصى 1.5x خلال التشغيل التجريبي","تشكيل لجنة تسعير (هاني + عمرو + مالك الشركة) هذا الأسبوع"]'::jsonb, 'اعتماد جدول تسعير تنافسي من عمرو وموفق قبل البيتا بـ 7 أيام', '', '', FALSE),
('Q26-004', 4, 'إطلاق 4B والمتاجر', 'نموذج احتساب نسبة الشركة من الكباتن (عمولة على كل رحلة vs باقات اشتراك أسبوعية/شهرية كما طلب المدير المالي):', '["نسبة عمولة متدرجة مع إتاحة باقة اشتراك اختيارية تتابع من شاشة هاني","0% عمولة أول شهر في البيتا ثم عمولة ثابتة تُحدَّد قبل الإطلاق العام","اشتراك شهري مقطوع للكباتن ذوي التقييم العالي فقط","دعم النموذجين تقنياً في لوحة 4B وتفعيلهما بقرار مالي"]'::jsonb, 'دعم النموذجين تقنياً في لوحة 4B وتفعيلهما بقرار مالي', '', '', FALSE),
('Q26-005', 5, 'إطلاق 4B والمتاجر', 'ما المناطق الجغرافية المفعّلة داخل القاهرة الكبرى في مرحلة التشغيل التجريبي المغلق منتصف ديسمبر 2026؟', '["المعادي والقاهرة الجديدة ومدينة نصر كمرحلة أولى مركزة","القاهرة الكبرى بالكامل دون تقييد جغرافي (Geofencing مفتوح)","تغطية المعادي والمطار والشيخ زايد بخطوط ثابتة أولاً","تحديد الخريطة الحرارية المسموحة مع عمرو قبل البيتا"]'::jsonb, 'المعادي والقاهرة الجديدة ومدينة نصر كمرحلة أولى مركزة', '', '', FALSE),
('Q26-006', 6, 'إطلاق 4B والمتاجر', 'ما هي سياسة رسوم إلغاء الرحلة (على الراكب والكابتن) وزمن السماح المجاني بعد قبول الطلب؟', '["إلغاء مجاني أول 3 دقائق ثم رسوم إلغاء تضاف للمحفظة","إلغاء مجاني بدون غرامات طوال فترة البيتا مع رصد المتكررين","تعويض الكابتن بنسبة من رسوم الإلغاء عند تحركه للموقع","اعتماد لائحة الإلغاء النهائية بين التشغيل والشؤون القانونية"]'::jsonb, 'إلغاء مجاني أول 3 دقائق ثم رسوم إلغاء تضاف للمحفظة', '', '', FALSE),
('Q26-007', 7, 'إطلاق 4B والمتاجر', 'دورة تحصيل وتسوية مستحقات الكباتن (التحويل الأسبوعي / إنستاباي / المحافظ الإلكترونية) وسقف المديونية المسموح للنقدي:', '["حد أقصى للمديونية النقدية (Credit Limit) يُوقف استقبال الطلبات تلقائياً عند تجاوزه","تسوية أسبوعية كل ثلاثاء عبر حسابات بنكية أو فوري/محفظة","تسوية مرتين أسبوعياً خلال التشغيل التجريبي لتشجيع الكباتن","مراجعة آلية التسوية والضرائب المستقطعة مع هاني قبل البيتا"]'::jsonb, 'حد أقصى للمديونية النقدية (Credit Limit) يُوقف استقبال الطلبات تلقائياً عند تجاوزه', '', '', FALSE),
('Q26-008', 8, 'إطلاق 4B والمتاجر', 'الإجراء التنفيذي مع شركة قيمة تك بعد تأكيد عدم تسليم السورس كود الكامل حتى الآن (قرار q-008):', '["مهلة إلزامية 5 أيام عمل لرفع كامل الـ Repos على GitHub الشركة كشرط لأي دفعة","فتح حساب منظمة GitHub مملوك لمشاوير وإلزام المطورين بالـ Push اليومي","ربط المراجعة البرمجية بتقرير تدقيق أمني (Clean Build) قبل البيتا","تطبيق جميع البنود السابقة في محضر رسمي يوقعه محمد مصطفى"]'::jsonb, 'تطبيق جميع البنود السابقة في محضر رسمي يوقعه محمد مصطفى', '', '', FALSE),
('Q26-009', 9, 'إطلاق 4B والمتاجر', 'هل يلتزم المطورون بفصل ثلاث بيئات مستقلة تماماً (Staging / Beta / Production) على سحابة WE قبل منتصف ديسمبر؟', '["نعم — فصل كامل لقواعد البيانات ومفاتيح Fawry وGoogle Maps لكل بيئة","بيئة Staging + Production فقط لتوفير الموارد","بدء البيتا على Production مع قاعدة تجريبية معزولة مؤقتاً","مراجعة الموارد المتاحة على الـ 3 سيرفرات مع عماد"]'::jsonb, 'نعم — فصل كامل لقواعد البيانات ومفاتيح Fawry وGoogle Maps لكل بيئة', '', '', FALSE),
('Q26-010', 10, 'إطلاق 4B والمتاجر', 'ما الحد الأدنى لموديل السيارة والمستندات المطلوبة لتفعيل حساب الكابتن (الفيش الجنائي، فحص المركبة، التأمين)؟', '["موديل 2018 فأحدث + رخصة قيادة وتسيير سارية + فيش موجه لمشاوير","قبول موديلات 2015 فأحدث في البيتا بعد فحص جودة ظاهري بالمقر","تأجيل تسليم الفيش 14 يوماً من التفعيل المبدئي لتسريع الضم","اعتماد لائحة اشتراطات الكباتن النهائية مع عمرو ومحمد مصطفى"]'::jsonb, 'موديل 2018 فأحدث + رخصة قيادة وتسيير سارية + فيش موجه لمشاوير', '', '', FALSE),
('Q26-011', 11, 'إطلاق 4B والمتاجر', 'آلية إرسال بيانات الرحلات الحية والسائقين لبوابة LTRA حال طلب الربط الفوري أثناء التفتيش القانوني:', '["تجهيز الـ API Endpoints وتجربتها على بيئة الاختبار مع قيمة تك الآن","الاعتماد على التقارير المصدرة لحين استلام مفاتيح ربط LTRA الرسمية","تحديد جلسة قانونية–تقنية أسبوعية لمتابعة الملف حتى الإصدار النهائي","تأكيد جاهزية توثيق السياسات داخل التطبيقين (الخصوصية والشروط)"]'::jsonb, 'تجهيز الـ API Endpoints وتجربتها على بيئة الاختبار مع قيمة تك الآن', '', '', FALSE),
('Q26-012', 12, 'إطلاق 4B والمتاجر', 'هل تم اعتماد الصياغة القانونية النهائية لاتفاقية الاستخدام وسياسة الخصوصية (بما فيها حفظ صور CompreFace 1–3 أسابيع) قبل رفع المتاجر؟', '["قيد المراجعة النهائية لدى محمد مصطفى لنشرها على mashawer.com.eg","تمت الموافقة المبدئية وتحتاج ترجمة إنجليزية دقيقة لمتجر Apple","تضمين موافقة صريحة على تتبع الموقع بالخلفية للكباتن لتجنب رفض Google Play","تنفيذ البندين معاً كشرط لمراجعة المتاجر"]'::jsonb, 'تنفيذ البندين معاً كشرط لمراجعة المتاجر', '', '', FALSE),
('Q26-013', 13, 'إطلاق 4B والمتاجر', 'تثبيت البريد الرسمي للمطورين الذي تُربط عليه حسابات النشر والخدمات السحابية لتطبيقات 4B وWIKALA وDARO:', '["بريد موحد مملوك للشركة (dev@mashawer.com.eg) تحت إدارة سامح ياسين فقط","بريد منفصل لكل تطبيق تحت مظلة Workspace الشركة لتسهيل فصل الصلاحيات","مراجعة ربط الحسابات الحالية على متجرَي Apple وGoogle والتأكد من 2FA مؤسسي","حصر جميع المنصات المطلوب ربطها هذا الأسبوع (أولوية سامح ياسين 29/11)"]'::jsonb, 'بريد موحد مملوك للشركة (dev@mashawer.com.eg) تحت إدارة سامح ياسين فقط', '', '', FALSE),
('Q26-014', 14, 'إطلاق 4B والمتاجر', 'هل يتضمن إطلاق 4B الأولي ميزة الرحلات المجدولة وحسابات الشركات (Corporate Accounts) أم تقتصر على الرحلات الفورية؟', '["تقتصر البيتا على الرحلات الفورية فقط لضمان استقرار التوجيه والدفع","تفعيل الرحلات المجدولة للمطار والرحلات الطويلة منذ اليوم الأول","إتاحة بوابة مبدئية للشركات لطلب تعاقدات أسطول مع عمرو","حسم النطاق مع قيمة تك لتجنب تأخير التسليم"]'::jsonb, 'تقتصر البيتا على الرحلات الفورية فقط لضمان استقرار التوجيه والدفع', '', '', FALSE),
('Q26-015', 15, 'إطلاق 4B والمتاجر', 'حسم حدود الباقة المجانية/المدفوعة لـ Agora مركز ألمانيا + ربط زر الطوارئ SOS في التطبيق بغرفة العمليات (NOC):', '["تحديد حد أقصى للدقائق لكل رحلة + تنبيه فوري بشاشة الـ NOC والاتصال بـ 0225177224","تفعيل المكالمة المقنعة داخل الرحلة النشطة فقط وإغلاقها بعد 15 دقيقة من الانتهاء","اختبار زمن الاستجابة الفعلي من شبكة 4G المصرية لمركز ألمانيا قبل البيتا","تطبيق الضوابط الثلاثة قبل فتح البيتا للعملاء"]'::jsonb, 'تطبيق الضوابط الثلاثة قبل فتح البيتا للعملاء', '', '', FALSE),
('Q26-016', 16, 'إطلاق 4B والمتاجر', 'تحديد سقف الإنفاق الشهري الدقيق لـ Google Maps API (قرار q-014 المحال لهاني) وخطة إيقاف الفائض:', '["سقف تنبيه 250$ وإيقاف تلقائي لمفاتيح الاختبار عند 400$ شهرياً","مراقبة استهلاك Autocomplete وDirections أسبوعياً وتقليل طلبات التحديث في الكود","تطبيق Cache على إحداثيات المعالم الثابتة لتخفيض الفاتورة 40%","توقيع الاعتماد الشهري من هاني ومالك الشركة قبل التجربة العامة"]'::jsonb, 'توقيع الاعتماد الشهري من هاني ومالك الشركة قبل التجربة العامة', '', '', FALSE),
('Q26-017', 17, 'إطلاق 4B والمتاجر', 'كيف سيتم توزيع نسخ البيتا المغلقة منتصف ديسمبر (TestFlight / Google Play Closed Testing) ومجموعة المختبرين الأولى؟', '["50 موظفاً وكابتن موثقين عبر TestFlight وPlay Internal Track لمدة 14 يوماً","توزيع رابط APK موقع داخلياً فقط قبل رفع المتاجر","فتح التسجيل برمز دعوة (Invite Code) بإشراف عمرو وموفق","الجمع بين TestFlight وPlay Closed Testing لمنع استخدام APK غير رسمي"]'::jsonb, 'الجمع بين TestFlight وPlay Closed Testing لمنع استخدام APK غير رسمي', '', '', FALSE),
('Q26-018', 18, 'إطلاق 4B والمتاجر', 'هل سيتم ربط تطبيقَي 4B ولوحة التحكم بأداة تتبع أعطال فورية (Sentry / Firebase Crashlytics) وبمراقبة Uptime Kuma على R640؟', '["نعم — إلزامي قبل البيتا مع تنبيهات فورية لفريق التطوير وسامح ياسين","Crashlytics للموبايل فقط ومراقبة الخوادم عبر Uptime Kuma","إدراج ذلك في محضر استلام مرحلة M4 من قيمة تك","تكليف سامح ياسين وأحمد عبيد بتجهيز لوحة المراقبة الموحدة"]'::jsonb, 'نعم — إلزامي قبل البيتا مع تنبيهات فورية لفريق التطوير وسامح ياسين', '', '', FALSE),
('Q26-019', 19, 'إطلاق 4B والمتاجر', 'موقف تفعيل حساب التاجر الفعلي (Production Merchant ID) مع Fawry Pay وإجراءات تسوية المرتجعات (Refunds):', '["استكمال الأوراق البنكية والسجل مع هاني لتفعيل Production قبل البيتا","تشغيل Sandbox في أول أسبوع للبيتا ثم التحويل للـ Production فوراً","تحديد آلية رد المبالغ تلقائياً لمحفظة الراكب أو البطاقة خلال 48 ساعة","مراجعة عمولات Fawry النهائية وتأثيرها على هامش الرحلة"]'::jsonb, 'استكمال الأوراق البنكية والسجل مع هاني لتفعيل Production قبل البيتا', '', '', FALSE),
('Q26-020', 20, 'إطلاق 4B والمتاجر', 'مع تأجيل تشغيل WIKALA لما بعد 4B، ما هو الترتيب المعتمد للاستلام الأولي للكود ومراجعة متطلبات هاني المالية (قرار q-034)؟', '["حفظ السورس الحالي وربط إيميل المطور فقط دون تكاليف تشغيلية الآن","عقد جلسة حصر متطلبات الدفع والشحن والعمولات مع هاني لترسيخها بالكود","تحديد اسم المنصة التجاري وحجز النطاق wikala.com.eg لحمايته","تجميد كل المراحل الجديدة لحين إغلاق إطلاق 4B العام في يناير 2027"]'::jsonb, 'حفظ السورس الحالي وربط إيميل المطور فقط دون تكاليف تشغيلية الآن', '', '', FALSE),
('Q26-021', 21, 'إطلاق 4B والمتاجر', 'نموذج الضمان المالي (Escrow) ونسب عمولة المنصة وفترة إرجاع الطلبات المزمع اعتمادها عند تفعيل WIKALA:', '["احتجاز المبلغ حتى تأكيد استلام العميل + 7 أيام ضمان بمتابعة هاني","تحويل مستحقات التجار أسبوعياً بعد خصم العمولة ومصاريف الشحن","تفويض هاني ومحمد مصطفى لصياغة عقد التاجر الموحد لاحقاً","تأجيل الحسم لحين بدء مرحلة تطوير WIKALA الفعلية بعد 4B"]'::jsonb, 'تفويض هاني ومحمد مصطفى لصياغة عقد التاجر الموحد لاحقاً', '', '', FALSE),
('Q26-022', 22, 'إطلاق 4B والمتاجر', 'آلية التعاقد المبدئي مع شركات السياحة والفنادق (أولوية متابعة سامح ياسين مع كريم — قرار q-035) وحصر ملاحظات Figma الـ 8:', '["تجهيز نموذج اتفاقية شراكة سياحية بواسطة محمد مصطفى بالتوازي مع تواصل كريم","البدء بـ 3–5 شركات سياحة وفنادق كشركاء إطلاق في القاهرة والبحر الأحمر","تسليم قائمة ملاحظات Figma الـ 8 لفريق التصميم بعد استقرار سبرنت 4B","دمج المسارات الثلاثة مع بقاء التشغيل الفعلي بعد إطلاق 4B"]'::jsonb, 'دمج المسارات الثلاثة مع بقاء التشغيل الفعلي بعد إطلاق 4B', '', '', FALSE),
('Q26-023', 23, 'إطلاق 4B والمتاجر', 'مزود الربط البرمجي لحجوزات الطيران الداخلي (GDS / API مثل Amadeus أو بديل محلي) ضمن نطاق DARO المعتمد:', '["التكامل مع مزود طيران داخلي مصري مرخص عبر شركات السياحة الشريكة","دراسة تكلفة ربط Amadeus / Sabre ومقارنتها بالعمولة المتوقعة مع هاني","إطلاق المرحلة الأولى في DARO بالفنادق والنقل السياحي أولاً ثم الطيران الداخلي","تكليف سامح ياسين وكريم بتقديم عرض فني بعد إطلاق 4B"]'::jsonb, 'التكامل مع مزود طيران داخلي مصري مرخص عبر شركات السياحة الشريكة', '', '', FALSE),
('Q26-024', 24, 'إطلاق 4B والمتاجر', 'إلزام المطورين بفصل قواعد البيانات ولوحات الإدارة ومستودعات Git بين التطبيقات الثلاثة (4B، WIKALA، DARO) مع وحدة هيكلة داخلية موحدة لتطبيق 4B:', '["مستودع وقواعد مستقلة لكل تطبيق مع تسجيل الدخول الموحد للموظفين في الـ CRM فقط","مشاركة بعض خدمات الـ OTP والخرائط المركزية لتقليل التكلفة","مراجعة البنية المعمارية الحالية مع قيمة تك والتأكد من عدم تداخل الجداول","إلزام المطورين بتوثيق مخطط العمارة (Architecture Diagram) قبل أي تسليم"]'::jsonb, 'مستودع وقواعد مستقلة لكل تطبيق مع تسجيل الدخول الموحد للموظفين في الـ CRM فقط', '', '', FALSE),
('Q26-025', 25, 'المقر والبنية التحتية', 'حسم التعارض (q-022): توحيد البريد على الدومين الرسمي المسجل mashawer.com.eg أم الإبقاء على mashweer.com.eg كـ Alias؟', '["توحيد كل الإيميلات الرسمية على @mashawer.com.eg وتحويل mashweer.com.eg (إن كان مملوكاً) كـ Alias فقط","التحقق فوراً من ملكية دومين mashweer.com.eg وحالة تجديد mashweer.net","نشر سجلات SPF وDKIM وDMARC على Zoho Mail فور الحسم مع عماد","إلزام الموظفين بإرسال الفواتير والعقود من الدومين الموحد فقط"]'::jsonb, 'توحيد كل الإيميلات الرسمية على @mashawer.com.eg وتحويل mashweer.com.eg (إن كان مملوكاً) كـ Alias فقط', '', '', FALSE),
('Q26-026', 26, 'المقر والبنية التحتية', 'فصل الحسابات البريدية المشتركة (مثل admin وsupport وoperation المسجلة حالياً لأكثر من شخص) لضمان المساءلة:', '["إنشاء صندوق بريد شخصي لكل موظف وتحويل العناوين العامة إلى Distribution Groups","تخصيص بريد الأقسام لمدير القسم فقط مع تفويض قراءة لفريقه","تطبيق المصادقة الثنائية (MFA) على كافة حسابات Zoho الـ 19","تنفيذ الخطة هذا الأسبوع بجدول حسابات معتمد من سامح ياسين وعماد"]'::jsonb, 'إنشاء صندوق بريد شخصي لكل موظف وتحويل العناوين العامة إلى Distribution Groups', '', '', FALSE),
('Q26-027', 27, 'المقر والبنية التحتية', 'حسم القرار الملغى (q-021): تأكيد إلغاء مسار Orange Microwave تماماً والاكتفاء ببوابة TP-Link ER8411 فقط أم هناك خط بديل مختلف قيد الدراسة؟', '["اعتماد ER8411 كبوابة وحيدة حالياً مع WE الفايبر/ADSL وVodafone 5G كـ Failover","توريد خط إنترنت ثابت ثانٍ من مزود آخر غير Orange بسعر اقتصادي","إزالة أي إشارة لمصروف 4,200 ج.م من الميزانية التشغيلية نهائياً","التأكيد الكتابي من سامح ياسين وعماد لإغلاق البند في decisions_log"]'::jsonb, 'اعتماد ER8411 كبوابة وحيدة حالياً مع WE الفايبر/ADSL وVodafone 5G كـ Failover', '', '', FALSE),
('Q26-028', 28, 'المقر والبنية التحتية', 'تحديد الموعد النهائي لتركيب Online UPS وتكييف غرفة السيرفرات وحساس الحرارة (قرار q-015) وحماية الـ R640:', '["تركيب UPS والتكييف قبل تشغيل أي أحمال إنتاجية على R640 في منتصف ديسمبر","تفعيل تنبيه إيميل/تيليجرام تلقائي عند ارتفاع الحرارة عن 26 درجة مئوية","استكمال إغلاق وتأمين باب غرفة السيرفرات بكالون دخول مراقب","اعتماد جدول التسليم النهائي مع المورد وعماد هذا الأسبوع"]'::jsonb, 'تركيب UPS والتكييف قبل تشغيل أي أحمال إنتاجية على R640 في منتصف ديسمبر', '', '', FALSE),
('Q26-029', 29, 'المقر والبنية التحتية', 'حسم تعارض القرار (q-016): أي الغرف في مقر المعادي تحتاج فحص التيستر وإعادة ترقيم على الباتش بانل قبل تسليمها للموظفين؟', '["فحص شامل لـ 100% من المخارج (العمليات، الدعاية، المالية، الكول سنتر) واعتماد المخطط النهائي","التركيز على غرف الموظفين النشطين أولاً ثم استكمال الغرف الشاغرة لاحقاً","تحديث أرقام منافذ السويتش Cisco 3850 وأرقام الـ VLAN مباشرة في المخطط التفاعلي","تكليف أحمد عبيد وعماد بإغلاق الفحص خلال 48 ساعة"]'::jsonb, 'فحص شامل لـ 100% من المخارج (العمليات، الدعاية، المالية، الكول سنتر) واعتماد المخطط النهائي', '', '', FALSE),
('Q26-030', 30, 'المقر والبنية التحتية', 'متابعة القرار (q-020) والملاحظة الهندسية: سعة هارد 4TB قد تكفي 6–8 أيام فقط بالتسجيل المستمر لـ 16 كاميرا؛ ما الإجراء المعتمد؟', '["ضبط التسجيل على الحركة (Motion Detection) ومعدل Bitrate محسّن لبلوغ 15–21 يوماً","شراء هارد إضافي 8TB WD Purple لضمان تسجيل مستمر 30 يوماً كاملة","تأكيد أماكن الكاميرات الصوتية الـ 4 في المخطط التفاعلي وحذف أي تضارب","مراجعة العرض الفني من علي (الأصدقاء) مع عماد وهاني"]'::jsonb, 'ضبط التسجيل على الحركة (Motion Detection) ومعدل Bitrate محسّن لبلوغ 15–21 يوماً', '', '', FALSE),
('Q26-031', 31, 'المقر والبنية التحتية', 'اعتماد المواصفات النهائية الموثقة للخادم Dell R640 (سعة الرام الفعلية/الأقراص) وطراز سويتش Cisco الموجود بالراك فعلياً:', '["مطابقة الفاتورة QTS #1219 مع الجرد الفعلي من النظام وتثبيت الرقم الصحيح بالـ CRM","توحيد إدارة الـ VLANs وتحديث Firmware السويتش والراوتر ER8411","تخصيص منفذ التوسعة الحر (Port 34) للخدمات الجديدة عند الحاجة فقط","تحديث بطاقة الأصول فور التحقق الميداني من عماد"]'::jsonb, 'مطابقة الفاتورة QTS #1219 مع الجرد الفعلي من النظام وتثبيت الرقم الصحيح بالـ CRM', '', '', FALSE),
('Q26-032', 32, 'المقر والبنية التحتية', 'اعتماد خطة ترقيم السنترال القطاعي لبقية الأقسام (قطاع 2xx للمالية، 5xx للدعاية، 6xx للقانونية، 702+ للكول سنتر):', '["تفعيل التحويلات بمجرد استلام الموظف جهازه الفعلي دون حجز أرقام وهمية مسبقاً","ربط تحويلات خدمة العملاء (700–709) بطابور انتظار (Call Queue) على الخط 0225177224","تفعيل تسجيل المكالمات الصادرة والواردة لقطاع العمليات والكول سنتر مع أرشفة 90 يوماً","مراجعة سعة تراخيص Grandstream Wave وتكوينات الأمان (SIP TLS/ACL)"]'::jsonb, 'تفعيل التحويلات بمجرد استلام الموظف جهازه الفعلي دون حجز أرقام وهمية مسبقاً', '', '', FALSE),
('Q26-033', 33, 'المقر والبنية التحتية', 'الميزانية المعتمدة ومواصفات دفعة الأجهزة الجديدة للكول سنتر وأجهزة اختبار الموبايل (Android/iOS) بدل استخدام الهواتف الشخصية (قرار q-017 & q-018):', '["توريد مبدئي لـ 4 محطات عمل + جهازين اختبار (iOS + Android) كعُهدة رسمية قبل البيتا","شراء دفعة كاملة حسب خطة التوظيف الربع الأول من 2027 فقط","توقيع استمارة عُهدة بالسيريال نمبر لأي جهاز مسلم لأي موظف","تقديم عرضي أسعار لمدير المالية هاني للاعتماد"]'::jsonb, 'توريد مبدئي لـ 4 محطات عمل + جهازين اختبار (iOS + Android) كعُهدة رسمية قبل البيتا', '', '', FALSE),
('Q26-034', 34, 'المقر والبنية التحتية', 'توثيق شرائح الموبايل الـ 3 وشريحة الـ OTP داخل جدول الاتصالات (المالك، المزود، الباقة، تاريخ التجديد) لمنع انقطاع التحقق الثنائي:', '["نقل جميع أرقام 2FA البنكية والحسابات الرسمية إلى شرائح مملوكة باسم الشركة فقط","إلزام استكمال بيانات الشرائح من فواتير WE/Vodafone في شاشة الاتصالات هذا الأسبوع","تعيين أمين عهدة للشرائح الاحتياطية (سامح ياسين أو عماد) مع حفظ أكواد PUK","تطبيق البنود الثلاثة لحماية الوصول لجميع المنصات"]'::jsonb, 'تطبيق البنود الثلاثة لحماية الوصول لجميع المنصات', '', '', FALSE),
('Q26-035', 35, 'المقر والبنية التحتية', 'أسلوب الربط الآمن بين مقر المعادي وخوادم 4B على سحابة WE (IPsec Site-to-Site VPN مقابل SSL VPN للموظفين):', '["نفق IPsec دائم بين ER8411 وF5 WAF/Cloud + 7 حسابات SSL VPN للمطورين والإدارة","السماح بالدخول الإداري للوحات السيرفرات عبر VPN المقر أو IP الثابت للمكتب فقط","إغلاق كافة منافذ SSH/DB العامة على الإنترنت تماماً","تنفيذ الخطة الأمنية مع فريق WE Cloud وعماد قبل البيتا"]'::jsonb, 'تنفيذ الخطة الأمنية مع فريق WE Cloud وعماد قبل البيتا', '', '', FALSE),
('Q26-036', 36, 'المقر والبنية التحتية', 'تحديد النسخة التشغيلية لأول اختبار استعادة فعلي (Restore Drill) لوظائف النسخ الاحتياطي الثلاث (4B-Cloud-DB / Proxmox / CRM):', '["اختبار استعادة أسبوعي لقاعدة 4B وشَهري للنسخ الكاملة بتسجيل النتيجة في شاشة النسخ الاحتياطي","حفظ نسخة مشفرة خارج السحابة الرئيسية (Off-site) في مقر المعادي أسبوعياً","تفعيل تنبيه أحمر آلي بالداشبورد عند تأخر أي نسخة عن 24 ساعة","اعتماد الجدول الزمني مع عماد فوراً"]'::jsonb, 'اختبار استعادة أسبوعي لقاعدة 4B وشَهري للنسخ الكاملة بتسجيل النتيجة في شاشة النسخ الاحتياطي', '', '', FALSE),
('Q26-037', 37, 'المقر والبنية التحتية', 'تقسيم شبكات المقر (VLAN Segmentation) لعزل شبكة الزوار والكاميرات والسنترال عن شبكة الإدارة والمالية:', '["4 VLANs منفصلة (الإدارة/المالية، التشغيل، الكاميرات/IoT، ضيوف) عبر Cisco Switch وER8411","حجب اتصال الضيوف بأي عنوان داخلي (LAN Isolation) مع تحديد سرعة مخصصة","تقييد وصول الكاميرات والـ NVR للإنترنت عبر بوابة موثقة فقط","توثيق جدول الـ VLANs ومراجعته مع عماد"]'::jsonb, '4 VLANs منفصلة (الإدارة/المالية، التشغيل، الكاميرات/IoT، ضيوف) عبر Cisco Switch وER8411', '', '', FALSE),
('Q26-038', 38, 'المقر والبنية التحتية', 'تفعيل ضوابط Endpoint Security ومنافذ USB وحسابات الإدارة المحلية على أجهزة الشركة (متابعة تكليف عماد q-019):', '["تقييد حساب Administrator بكلمة مرور مركزية وحظر تشغيل برامج غير موثقة","تحديد باقة Antivirus / EDR مؤسسية متوافقة مع الأجهزة الحالية وميزانية هاني","تفعيل BitLocker لتشفير أقراص أجهزة الإدارة والمالية والمطورين","اعتماد قائمة التراخيص المطلوبة وتقديم طلب شراء موحد"]'::jsonb, 'اعتماد قائمة التراخيص المطلوبة وتقديم طلب شراء موحد', '', '', FALSE),
('Q26-039', 39, 'المقر والبنية التحتية', 'خطة تجديد وحوكمة كافة نطاقات الشركة (mashawer.com.eg و4b.com.eg وwikala.com.eg وdaro.eg) وتحديد المسجل الرسمي (EC Egypt أو دولي):', '["ربط التجديد التلقائي (Auto-Renew) تحت حساب الشركة لدى EC Egypt مع قفل النقل Registrar Lock","جدولة سداد فاتورة تجديد mashawer.com.eg لسنتين مع إضافات DNSSEC/Cloudflare","حسم موقف نطاقي wikala.com.eg وdaro.eg حسب توقيت استكمال أوراق السجل التجاري","تضمين كافة النطاقات وتواريخ انتهائها الدقيقة في جدول النطاقات بالـ CRM"]'::jsonb, 'ربط التجديد التلقائي (Auto-Renew) تحت حساب الشركة لدى EC Egypt مع قفل النقل Registrar Lock', '', '', FALSE),
('Q26-040', 40, 'المقر والبنية التحتية', 'إعادة تخصيص المكاتب الشاغرة حالياً في مقر المعادي (الغرف المعدة للتطوير والاختبار والموارد البشرية) لاستيعاب فرق 4B والعمليات:', '["تخصيصها مبدئياً لقسم التسويق أو الكول سنتر الإضافي حسب أولوية التشغيل","الإبقاء عليها جاهزة مع مخارج الشبكة والكهرباء لحين التوسع في يناير 2027","تحديث مخطط الغرف التفاعلي فور انتقال أي فريق لموقعه الدائم","عرض التوزيع المقترح على فهد وعمرو لاعتماده"]'::jsonb, 'الإبقاء عليها جاهزة مع مخارج الشبكة والكهرباء لحين التوسع في يناير 2027', '', '', FALSE),
('Q26-041', 41, 'المقر والبنية التحتية', 'أوقات تشغيل شاشة المراقبة الرئيسية بغرفة الـ NOC والمناوبات المطلوبة عند بدء البيتا المغلقة لـ 4B:', '["متابعة من 9 صباحاً إلى 11 مساءً خلال البيتا ثم 24/7 عند الإطلاق العام","عرض لوحة Uptime Kuma + حالة خوادم WE + رحلات 4B الحية على شاشة الـ NOC","ربط تنبيهات التوقف الحرجة بهواتف سامح ياسين وعماد وعمرو","اعتماد جدول المناوبات والتجهيز النهائي قبل 10 ديسمبر"]'::jsonb, 'عرض لوحة Uptime Kuma + حالة خوادم WE + رحلات 4B الحية على شاشة الـ NOC', '', '', FALSE),
('Q26-042', 42, 'المقر والبنية التحتية', 'ربط جهاز البصمة والأبواب (ZKTeco) بملفات الدوام والرواتب للمالية مع الموظفين الميدانيين (الكباتن/المناديب):', '["اعتماد تقارير البصمة لموظفي المقر شهرياً وإرسالها لقطاع الحسابات أوتوماتيكياً","إتاحة صلاحيات الدخول الميداني من تطبيق داخلي أو متابعة المشرف فقط","فصل قاعدة بيانات البصمة على VLAN معزول مع أخذ نسخة احتياطية شهرية","تسليم صلاحية استخراج التقارير للمدير الإداري وأشرف"]'::jsonb, 'اعتماد تقارير البصمة لموظفي المقر شهرياً وإرسالها لقطاع الحسابات أوتوماتيكياً', '', '', FALSE),
('Q26-043', 43, 'المقر والبنية التحتية', 'آلية إدارة كلمات مرور شبكات Wi-Fi المؤسسية والمنافذ السلكية (802.1X أو WPA2-Enterprise vs WPA2 مع تغيير دوري):', '["تغيير كلمات المرور دورياً كل 90 يوماً وعند مغادرة أي موظف مع عزل شبكة الضيوف","اعتماد RADIUS/Portal مبسط للتحكم في الأجهزة المسموح بها في الشبكة الداخلية","تسجيل كافة عناوين MAC لأجهزة الشركة فقط في قائمة السماح (Allowlist)","تطبيق السياسة عبر نقاط الوصول (Access Points) وتحديث التوثيق بالراك"]'::jsonb, 'تغيير كلمات المرور دورياً كل 90 يوماً وعند مغادرة أي موظف مع عزل شبكة الضيوف', '', '', FALSE),
('Q26-044', 44, 'المقر والبنية التحتية', 'إجراء العمل البديل في المقر حال انقطاع الكهرباء لفترات تتجاوز سعة بطارية الـ UPS أثناء ساعات الذروة:', '["إتاحة العمل عن بُعد عبر اللابتوبات وVPN للسيرفرات السحابية على WE كخطة طوارئ","تزويد الراوتر والسنترال بـ Mini-UPS مستقل لضمان استمرار الخطوط الأرضية","بحث إمكانية مولد كهربائي مشترك مع إدارة المبنى في المعادي","تضمين خطة الطوارئ في دليل التشغيل الداخلي للفريق"]'::jsonb, 'تزويد الراوتر والسنترال بـ Mini-UPS مستقل لضمان استمرار الخطوط الأرضية', '', '', FALSE),
('Q26-045', 45, 'المقر والبنية التحتية', 'اعتماد خزنة كلمات سر مركزية للشركة (مثل Bitwarden / Vaultwarden على الخادم الداخلي) لحفظ مفاتيح الـ API والحسابات الحساسة:', '["استضافة Vaultwarden داخل شبكة الشركة لإدارة كلمات مرور المتاجر والسحابة والمطورين","منع تداول أي مفاتيح أو كلمات مرور عبر الواتساب نهائياً والاعتماد على الخزنة","تطبيق تدوير فوري للمفاتيح (Key Rotation) عند انتهاء تعاقد أي مطور أو موظف","بدء التفعيل التجريبي لإدارة IT والقيادات فوراً"]'::jsonb, 'استضافة Vaultwarden داخل شبكة الشركة لإدارة كلمات مرور المتاجر والسحابة والمطورين', '', '', FALSE),
('Q26-046', 46, 'المقر والبنية التحتية', 'حصر متطلبات الطباعة والمسح الضوئي (Scanner) لقسم الحسابات والشؤون القانونية وتحديد سياسة الأرشفة الرقمية للعقود:', '["تخصيص طابعة/سكانر شبكة واحدة لإدارتي الحسابات والقانونية مع مجلد مشاركة مشفر","مسح كافة العقود والفواتير الضريبية بصيغة PDF موحدة التسمية يومياً","تقييد صلاحيات المجلد المالي المشترك بهاني وأشرف والمالك فقط","تطبيق السياسة بالتنسيق مع عماد"]'::jsonb, 'مسح كافة العقود والفواتير الضريبية بصيغة PDF موحدة التسمية يومياً', '', '', FALSE),
('Q26-047', 47, 'المالية والعقود', 'موعد وآلية تسليم الـ 13 فاتورة الموجودة حالياً بحالة «قيد التسليم» إلى هاني وأشرف لمراجعتها واعتمادها دفترياً:', '["تسليم الحزمة كاملةً بمذكرة استلام موقعة خلال الأسبوع الأول من ديسمبر 2026","تسليم فواتير الضريبة الإلكترونية ETA أولاً ثم تسوية البنود غير الضريبية","رفع نسخ الـ PDF لكل فاتورة على شاشة الفواتير لتمكين هاني من المراجعة عن بُعد","تنسيق جلسة مطابقة شاملة بين سامح ياسين وهاني وأشرف"]'::jsonb, 'تنسيق جلسة مطابقة شاملة بين سامح ياسين وهاني وأشرف', '', '', FALSE),
('Q26-048', 48, 'المالية والعقود', 'حسم القرار الملغى (q-024): ما الوضع الدفتري الصحيح لإذن المنشاوي (#001096 بمبلغ 8,510 ج.م) — هل يُلغى البند نفسه أم يُستبدل بفاتورة مورد آخر؟', '["تأكيد إلغاء البند نهائياً وحذفه من سجل الفواتير بعد اعتماد هاني","استبدال البيان بالمورد الصحيح والمبلغ الفعلي وتعديل القيد","الإبقاء عليه قيد التسليم حتى مطابقة فواتير البستان الورقية","البت المباشر من سامح ياسين في شاشة المراجعة المالية"]'::jsonb, 'الإبقاء عليه قيد التسليم حتى مطابقة فواتير البستان الورقية', '', '', FALSE),
('Q26-049', 49, 'المالية والعقود', 'ما هو تاريخ التفعيل الفعلي المعتمد لكل من عقد WE الفايبر (90,000 ج.م/ربع) وعقد WE سحابة 4B (201,874 ج.م/ربع) لتحديد جدول الاستحقاق (قرار #25)؟', '["تثبيت تاريخ التفعيل من محضر الاستلام الفني مع WE وإدخال أول due_date بجدول الأقساط","ربط السداد بصدور الفاتورة الضريبية الدورية من حساب WE E6248558","تفويض هاني وعماد بمخاطبة مدير حساب WE لتأكيد تاريخ الفوترة الرسمي","إبقاء التنبيه في ويدجت «مستحقات بلا تاريخ» بالداشبورد حتى إغلاق التاريخين"]'::jsonb, 'تفويض هاني وعماد بمخاطبة مدير حساب WE لتأكيد تاريخ الفوترة الرسمي', '', '', FALSE),
('Q26-050', 50, 'المالية والعقود', 'ما التقارير والبنود المالية ذات الأولوية المطلوب إضافتها في شاشة المدير المالي (متابعة اشتراكات الكباتن، بنود الموازنة، اعتماد المصروفات)؟', '["تقرير الاشتراكات المتكررة للكباتن والعملاء + متابعة الميزانية الفعلية vs المعتمدة + سجل الفواتير","إتاحة نموذج طلب إضافة بند مالي أو مركز تكلفة جديد مرتبط بشاشة الموافقات","ربط كل عقد بمستنداته (Word/PDF/Excel) لمتابعة تواريخ التجديد والضرائب","تفعيل الحزمة الكاملة في لوحة هاني بعد مراجعة ملفاته على Google Drive"]'::jsonb, 'تفعيل الحزمة الكاملة في لوحة هاني بعد مراجعة ملفاته على Google Drive', '', '', FALSE),
('Q26-051', 51, 'المالية والعقود', 'مع الاعتماد المؤقت على بطاقة شخصية للاشتراكات الدولية (قرار q-027)، ما الإجراء الزمني لاستصدار بطاقة شركات بنكية وحد الصرف الشهري لها؟', '["فتح طلب بطاقة شركات بنكية عن طريق هاني والمدير العام قبل إطلاق يناير 2027","تحديد دورة تسوية شهرية ثابتة (يوم 28 من كل شهر) لفواتير Apple/Google/Supabase/Zoho","اعتماد سقف أقصى شهري بالدولار يتطلب موافقة مسبقة عند تجاوزه","الربط بين الثلاثة بنود لحماية استمرارية الخدمات السحابية"]'::jsonb, 'الربط بين الثلاثة بنود لحماية استمرارية الخدمات السحابية', '', '', FALSE),
('Q26-052', 52, 'المالية والعقود', 'فصل مراكز التكلفة المحاسبية بين (1) تطوير وتشغيل 4B، (2) تجهيز مقر المعادي، (3) المصروفات الإدارية والتسويقية:', '["إلزام وسم كل فاتورة وطلب موافقة بمركز التكلفة التابع له قبل الصرف","تقسيم مصروفات السحابة والخدمات المشتركة بنسب ثابتة يحددها هاني","تصدير تقرير شهري مفصل بالتكلفة لكل مشروع لمجلس الإدارة والمدير العام","تفعيل القاعدة على جميع القيود الجديدة بدءاً من 1 ديسمبر"]'::jsonb, 'إلزام وسم كل فاتورة وطلب موافقة بمركز التكلفة التابع له قبل الصرف', '', '', FALSE),
('Q26-053', 53, 'المالية والعقود', 'مصفوفة تفويض التوقيع والموافقات المالية (سقف أشرف، هاني، والمدير العام فهد) عبر شاشة الموافقات بالنظام:', '["حتى 5,000 ج.م بموافقة الإدارة المالية، وحتى 25,000 ج.م مع المدير المالي، وما زاد يعتمد من مالك الشركة","اعتماد كافة مصروفات العقود والـ IT من سامح ياسين فنياً + هاني مالياً أولاً","إلزام تدوين أثر التغيير وخطة التراجع في موافقات البنية التحتية والتطوير","تثبيت جدول الصلاحيات في شاشة الحوكمة والموافقات"]'::jsonb, 'حتى 5,000 ج.م بموافقة الإدارة المالية، وحتى 25,000 ج.م مع المدير المالي، وما زاد يعتمد من مالك الشركة', '', '', FALSE),
('Q26-054', 54, 'المالية والعقود', 'الحد الأقصى لميزانية الحملات الإعلانية الممولة لتطبيق 4B خلال ديسمبر 2026 ويناير 2027 (منفصلة عن عقد الـ 45,000 ج.م — قرار q-028):', '["ميزانية تجريبية محدودة في ديسمبر لاستقطاب 100 كابتن، ثم مضاعفتها في يناير للإطلاق العام","ربط صرف الميزانية بتقارير أسبوعية لتكلفة الاستحواذ (CAC) للكابتن والراكب","فتح حسابات إعلانات موثقة باسم الشركة وبطاقة دفع منفصلة لحفظ الضريبة المضافة","تقديم خطة الميزانية من محمد محسن لاعتماد هاني ومالك الشركة"]'::jsonb, 'ميزانية تجريبية محدودة في ديسمبر لاستقطاب 100 كابتن، ثم مضاعفتها في يناير للإطلاق العام', '', '', FALSE),
('Q26-055', 55, 'المالية والعقود', 'متابعة كشف الحساب النهائي لشركة قيمة تك ومبلغ الضمان المحتجز حتى استقرار تطبيق 4B بالمتاجر مدة 30–60 يوماً:', '["احتجاز 10%–15% من الدفعة الأخيرة كضمان استقرار بعد الإطلاق العام","إرفاق كشف حساب المبالغ المدفوعة سابقاً بمستندات المدير المالي للمطابقة","عدم صرف أي دفعة لاحقة قبل تسليم السورس كود الكامل وتقرير QA المعتمد","اعتماد آلية التسوية في ملحق محضر استلام مع هاني ومحمد مصطفى"]'::jsonb, 'احتجاز 10%–15% من الدفعة الأخيرة كضمان استقرار بعد الإطلاق العام', '', '', FALSE),
('Q26-056', 56, 'المالية والعقود', 'سقف العهدة النقدية الشهرية للمقر وآلية إغلاقها بالمستندات وإشعارات الاستلام الإلكترونية:', '["سقف عهدة محدد تُسوى كل 15 يوماً بمستندات مصورة في شاشة الطلبات","منع الصرف النقدي لأي مبلغ يتجاوز 2,000 ج.م بدون فاتورة ضريبية ETA أو أمر شراء","اعتماد تحويلات الموردين بنكياً من الحساب المؤسسي مباشرة قدر الإمكان","تفعيل الضوابط مع أشرف وهاني"]'::jsonb, 'منع الصرف النقدي لأي مبلغ يتجاوز 2,000 ج.م بدون فاتورة ضريبية ETA أو أمر شراء', '', '', FALSE),
('Q26-057', 57, 'المالية والعقود', 'موقف ربط بوابة الفاتورة الإلكترونية (ETA) لشركة مشاوير لإصدار فواتير عمولات 4B والشركات المتعاقدة مستقبلاً:', '["التجهيز المسبق للختم الإلكتروني (e-Token) والربط مع بوابة الضرائب قبل الإطلاق العام","مراجعة المعاملة الضريبية لعمولات الكباتن وضريبة القيمة المضافة مع المحاسب القانوني","تخصيص وحدة تصدير تقارير محاسبية شهرية من لوحة 4B لتسهيل الإقرارات","تكليف هاني وأشرف ومحمد مصطفى بإتمام الملف التنظيمي"]'::jsonb, 'تخصيص وحدة تصدير تقارير محاسبية شهرية من لوحة 4B لتسهيل الإقرارات', '', '', FALSE),
('Q26-058', 58, 'المالية والعقود', 'توثيق هيكل الرواتب والعمولات والمستهدف الشهري لفرق التشغيل والدعاية والمحاسبة قبل استلام النظام الفعلي أول الشهر:', '["حفظ العقود والبيانات المالية في ملف سري مقصور على مالك الشركة وهاني فقط (لا يُنشر للعامة)","تحديد دورة صرف الرواتب الثابتة وربط العمولات بتقييمات الأداء الشهرية","مطابقة قائمة الموظفين الفعليين مع التأمينات الاجتماعية والملفات القانونية","تكليف هاني ومحمد مصطفى وفهد بحسم الملف"]'::jsonb, 'حفظ العقود والبيانات المالية في ملف سري مقصور على مالك الشركة وهاني فقط (لا يُنشر للعامة)', '', '', FALSE),
('Q26-059', 59, 'المالية والعقود', 'البيانات الناقصة في جدول اتفاقيات مستوى الخدمة (sla_agreements) لعقدي WE Cloud والفايبر وعقد قيمة تك:', '["إدراج نسب الـ Uptime ومدة الاستجابة والغرامات فور استلام نسخ العقود النهائية","إلزام وجود بند SLA مكتوب في أي عقد برمجي أو توريد مستقبلي يتجاوز 50,000 ج.م","ربط تنبيه انتهاء الـ SLA قبل موعده بـ 60 يوماً في لوحة التنبيهات v_due","تكليف سامح ياسين وهاني بتحديث السجل من العقود الأصلية"]'::jsonb, 'إدراج نسب الـ Uptime ومدة الاستجابة والغرامات فور استلام نسخ العقود النهائية', '', '', FALSE),
('Q26-060', 60, 'المالية والعقود', 'الهيكل التعاقدي المالي المقترح عند تحصيل حجوزات السياح عبر DARO وتوريد حصة الفنادق وشركات السياحة:', '["حساب تسوية مستقل بعمولة متفق عليها مع خصم رسوم بوابة الدفع قبل التحويل","اعتماد تسوية نصف شهرية مع شركات السياحة المتعاقدة لضمان التدفق النقدي","توثيق آلية التعامل بالعملات الأجنبية والمحلية وفق القواعد المصرفية مع هاني","تأجيل التفعيل التشغيلي لحين جاهزية 4B مع إعداد مسودة العقد القانوني الآن"]'::jsonb, 'تأجيل التفعيل التشغيلي لحين جاهزية 4B مع إعداد مسودة العقد القانوني الآن', '', '', FALSE),
('Q26-061', 61, 'المالية والعقود', 'هل سيتم التأمين على تجهيزات غرفة السيرفرات وعتاد مقر المعادي (سيرفر R640، محطات Z440، الشاشات والكاميرات)؟', '["نعم — دراسة عرض تأمين ضد الحريق والسرقة وتقلبات التيار للأصول المسجلة","الاكتفاء بوسائل الإطفاء التلقائي والـ Online UPS والمراقبة الأمنية للمقر","ربط جرد الأصول بالسيريال نمبر وقيمتها الدفترية في الميزانية العمومية","عرض الأمر على هاني والمدير العام فهد"]'::jsonb, 'ربط جرد الأصول بالسيريال نمبر وقيمتها الدفترية في الميزانية العمومية', '', '', FALSE),
('Q26-062', 62, 'المالية والعقود', 'تحديد الباقة الابتدائية لرسائل الـ OTP مع BroadNet وآلية الشحن المسبق (Prepaid Credit) حتى لا يتوقف تسجيل العملاء:', '["شحن رصيد أولي يكفي 25,000 رسالة مع تنبيه مالي عند نزول الرصيد تحت 20%","اختبار التوصيل الفعلي على شبكات فودافون وأورنج واتصالات وWE قبل الدفع الكلي","توفير مسار إضافي عبر WhatsApp Cloud API لتخفيض استهلاك الـ SMS بنسبة 50%","تأكيد الباقة والسداد عبر هاني وسامح ياسين"]'::jsonb, 'اختبار التوصيل الفعلي على شبكات فودافون وأورنج واتصالات وWE قبل الدفع الكلي', '', '', FALSE),
('Q26-063', 63, 'المالية والعقود', 'استيفاء الفواتير الضريبية (ETA) أو مستندات الإثبات المعتمدة لفاتورة طيبة رنين (#0076) وتوريد فودافون صقر قريش (5G):', '["طلب فاتورة ضريبية أو مستند سداد معتمد من الموردين قبل إغلاق الشهر المالي","تسويتها كمصروف تأسيسي بمذكرة داخلية يعتمدها هاني ومالك الشركة","فحص مطابقة المبالغ (32,500 ج.م و12,800 ج.م) مع العُهد والأصول المستلمة","تحديث السجل فور استلام المستند من أشرف"]'::jsonb, 'فحص مطابقة المبالغ (32,500 ج.م و12,800 ج.م) مع العُهد والأصول المستلمة', '', '', FALSE),
('Q26-064', 64, 'المالية والعقود', 'تحديد سقف الإنفاق الشهري لكوبونات الركاب ومكافآت الترحيب بالكباتن الأوائل (قرار q-032) وتوزيع تكلفتها:', '["سقف تجريبي مقيد بـ 500 رحلة أولى أو ميزانية أسبوعية معتمدة من هاني ومالك الشركة","تحديد شروط منع التلاعب (Anti-Fraud) على الكوبونات (رقم هاتف فريد + جهاز فريد)","تفعيل الكوبونات عبر لوحة تحكم 4B بصلاحية محدودة ومؤرخة بـ audit_log","اعتماد الخطة المشتركة بين التشغيل والدعاية والمالية"]'::jsonb, 'تفعيل الكوبونات عبر لوحة تحكم 4B بصلاحية محدودة ومؤرخة بـ audit_log', '', '', FALSE),
('Q26-065', 65, 'المالية والعقود', 'الجدول الزمني لتثبيت تاريخ بدء العقد السنوي لفريق الدعاية (45,000 ج.م) ومؤشرات الأداء الشهرية (KPIs) مقابل الأتعاب:', '["تثبيت تاريخ البدء الفعلي وتوقيع الملحق مع محمد محسن وأعضاء الفريق المسجلين فقط","تحديد مخرجات شهرية إلزامية (تصاميم، ريلز، تقارير حملات، خطط محتوى)","مراجعة استمرارية التعاقد كل ربع سنة بناءً على تقارير عمرو والمدير العام","إغلاق البند وإدراج تاريخ التعاقد في السجل المالي"]'::jsonb, 'تثبيت تاريخ البدء الفعلي وتوقيع الملحق مع محمد محسن وأعضاء الفريق المسجلين فقط', '', '', FALSE),
('Q26-066', 66, 'المالية والعقود', 'تصنيف مستندات المدير المالي (ملفات Word/Excel/PDF المرفوعة) وربطها بمشاريع 4B وWIKALA وDARO في مكتبة المستندات:', '["إنشاء فهرس موحد يربط كل ملف بالمواصفة المالية أو شاشة الطلبات المستهدفة","تحديد حقوق الاطلاع بحيث لا يطلع على المستندات المالية إلا المخولون فقط","تحويل الخطط المالية الهامة من ملفات متفرقة إلى نماذج متابعة حية داخل شاشة المالية","مراجعة كل ملف على حدة بين سامح ياسين وهاني قبل برمجة أي شاشة إضافية"]'::jsonb, 'تحويل الخطط المالية الهامة من ملفات متفرقة إلى نماذج متابعة حية داخل شاشة المالية', '', '', FALSE),
('Q26-067', 67, 'التشغيل والحوكمة', 'الاعتماد النهائي لقائمة الحسابات الحقيقية للموظفين في الـ CRM وأرقام تحويلاتهم القطاعية بعد استبعاد كل الأسماء الوهمية:', '["تفعيل الحسابات الحقيقية المؤكدة فقط (فهد 100، مصطفى 300، سامح 400، عبيد 401، عمرو 700، موفق 701، هاني، أشرف، عماد، محسن، كريم)","تجميد أي خانات شاغرة لحين التعيين الفعلي وتخصيص رقم قطاعي جديد عند الاستلام","توحيد جدول people مع app_users بربط person_id واضح ومفعل","تطبيق القاعدة مع مراجعة صلاحيات كل مستخدم في شاشة الصلاحيات"]'::jsonb, 'تفعيل الحسابات الحقيقية المؤكدة فقط (فهد 100، مصطفى 300، سامح 400، عبيد 401، عمرو 700، موفق 701، هاني، أشرف، عماد، محسن، كريم)', '', '', FALSE),
('Q26-068', 68, 'التشغيل والحوكمة', 'متى سيتم الانتقال من كلمات المرور الافتراضية المؤقتة إلى تسجيل الدخول الرسمي عبر Supabase Auth وتفعيل RLS الكامل؟', '["فور انتهاء المرحلة الحالية من إدخال البيانات الحقيقية واستقرار الهيكل (المرحلة التالية مباشرة)","إلزام كل مستخدم بتغيير كلمة المرور فور تسجيل الدخول مع تسجيل كل تعديل في audit_log","عدم تسجيل أي بيانات دخول أو أسرار داخل audit_log بشكل دائم","تحديد يوم لتدشين النسخة النهائية وتوزيع حسابات الموظفين بحضور سامح ياسين"]'::jsonb, 'فور انتهاء المرحلة الحالية من إدخال البيانات الحقيقية واستقرار الهيكل (المرحلة التالية مباشرة)', '', '', FALSE),
('Q26-069', 69, 'التشغيل والحوكمة', 'قنوات وخطة ضم أول 50–100 كابتن قبل البيتا المغلقة بمنتصف ديسمبر وتوزيع المسؤوليات بين التشغيل والدعاية:', '["مقابلات وتفعيل ميداني بالمقر بإشراف عمرو وموفق + حملة دعائية مستهدفة من محمد محسن","استضافة جلسات تعريفية للكباتن لتدريبهم على التطبيق وإجراءات الـ KYC والـ Liveness","تعيين رقم دعم مخصص للكباتن ومجموعة تواصل منظمة بإشراف المشرفين","بدء خطة الاستقطاب الميداني قبل البيتا بـ 10 أيام على الأقل"]'::jsonb, 'تفعيل الثلاثة مسارات مع قياس أعداد المسجلين الموثقين يومياً', '', '', FALSE),
('Q26-070', 70, 'التشغيل والحوكمة', 'تخطيط ساعات عمل الدعم الهاتفي والدردشة خلال البيتا والإطلاق العام، وعدد موظفي الكول سنتر المطلوب تعيينهم:', '["نوبتان تغطيان من 8 ص حتى 12 منتصف الليل مبدئياً (2–4 موظفين)","التوسع إلى 24/7 عند الإطلاق العام بالتوازي مع تفعيل تحويلات 702–709","اعتماد نظام تذاكر موحد للشكاوى المرتبطة بالرحلات والمدفوعات","رفع احتياج التوظيف من عمرو لاعتماد فهد وهاني"]'::jsonb, 'نوبتان تغطيان من 8 ص حتى 12 منتصف الليل مبدئياً (2–4 موظفين)', '', '', FALSE),
('Q26-071', 71, 'التشغيل والحوكمة', 'مستويات تصعيد شكاوى الركاب والكباتن والحوادث الأمنية أو المخالفات الأخلاقية وزمن الاستجابة المستهدف (SLA الداخلي):', '["تصعيد فوري للحوادث الحرجة خلال 15 دقيقة إلى عمرو والشؤون القانونية","صلاحية إيقاف مؤقت لحساب الكابتن/الراكب من مشرف التشغيل مع توثيق السبب","تسوية فروق الأجرة البسيطة في المحفظة عبر سقف محدد لمشرف الكول سنتر","صياغة دليل التعامل مع الحوادث وتدريب الفريق قبل البيتا"]'::jsonb, 'صياغة دليل التعامل مع الحوادث وتدريب الفريق قبل البيتا', '', '', FALSE),
('Q26-072', 72, 'التشغيل والحوكمة', 'اعتماد متطلبات التخصيص المستقبلية لشاشات النظام لكل دور وظيفي (مالك الشركة، المدير المالي، مدير التشغيل، مدير IT، مدير الدعاية):', '["الالتزام بعرض مؤشرات التشغيل والرحلات للتشغيل، والميزانيات والفواتير للمالية، والبنية والنسخ لـ IT","منع ظهور الأرقام المالية والتكاليف لغير الأدمن والمدير العام والمالية ومدير الدعاية","مراجعة الشاشات الحالية مع كل مدير قسم قبل تفعيل حسابه","تأكيد الاعتماد النهائي لواجهات الأدوار بعد التعديلات الحالية"]'::jsonb, 'مراجعة الشاشات الحالية مع كل مدير قسم قبل تفعيل حسابه', '', '', FALSE),
('Q26-073', 73, 'التشغيل والحوكمة', 'تفعيل قاعدة طلب التغيير الإلزامية (أثر التغيير، مستوى الخطورة، خطة التراجع، زمن التوقف) قبل أي تعديل في السيرفرات أو قواعد البيانات الحية:', '["إلزامية على كل تعديل يؤثر على Production أو الشبكة عبر شاشة الموافقات","تقييد تنفيذ تغييرات البنية الحرجة بساعات انخفاض الأحمال (بعد 2 صباحاً)","حفظ سجل كل تغيير والموافقة عليه في audit_log وتقارير الصيانة","بدء التطبيق الفوري كنظام حوكمة ثابت لقسم الـ IT والتطوير"]'::jsonb, 'بدء التطبيق الفوري كنظام حوكمة ثابت لقسم الـ IT والتطوير', '', '', FALSE),
('Q26-074', 74, 'التشغيل والحوكمة', 'نظراً لعدم وجود موظف QA مخصص حالياً في المقر، من يتولى اختبار النسخ المسلمة من قيمة تك وتوقيع محاضر القبول (قرار q-036)؟', '["سامح ياسين (المراجعة التقنية والأمنية) + عمرو وموفق (اختبار التشغيل الميداني)","تعيين مختبر QA بعقد جزئي أو التعاقد مع جهة فحص مستقلة لنسخة الإطلاق فقط","إعداد قائمة اختبار (Test Checklist) لكل من الـ 93 بنداً في شاشة التطبيقات","اعتماد آلية الفحص المشترك قبل صرف دفعات M4/M5"]'::jsonb, 'سامح ياسين (المراجعة التقنية والأمنية) + عمرو وموفق (اختبار التشغيل الميداني)', '', '', FALSE),
('Q26-075', 75, 'التشغيل والحوكمة', 'تحديد الموعد النهائي لتوقيع اتفاقيات عدم الإفصاح (NDA) للموظفين الحاليين وفريق الدعاية والمطورين المتعاملين مع الكود وبيانات العملاء:', '["توقيع كل الأسماء النشطة بمقر المعادي قبل تفعيل حساباتهم في الـ CRM","تضمين شرط عدم الإفصاح وحقوق الملكية الفكرية في عقود قيمة تك والدعاية","حفظ النسخ الموقعة لدى الشؤون القانونية (محمد مصطفى)","ربط التفعيل البرمجي بتأكيد التوقيع في جدول الموظفين"]'::jsonb, 'ربط التفعيل البرمجي بتأكيد التوقيع في جدول الموظفين', '', '', FALSE),
('Q26-076', 76, 'التشغيل والحوكمة', 'الوضع النهائي لتحديث نشاط السجل التجاري ليشمل كافة أنشطة التطبيقات الثلاثة (النقل الذكي، التجارة الإلكترونية، والخدمات السياحية):', '["السجل الحالي يغطي 4B، ويُستكمل تعديل الأنشطة لـ WIKALA وDARO بالتوازي مع محمد مصطفى","مراجعة كافية الأنشطة الحالية لفتح حسابات التاجر وبوابات الدفع دون قيود","إرفاق نسخة حديثة من السجل التجاري والبطاقة الضريبية في أرشيف المستندات بالـ CRM","تكليف محمد مصطفى بإفادة كتابية خلال هذا الأسبوع"]'::jsonb, 'السجل الحالي يغطي 4B، ويُستكمل تعديل الأنشطة لـ WIKALA وDARO بالتوازي مع محمد مصطفى', '', '', FALSE),
('Q26-077', 77, 'التشغيل والحوكمة', 'اعتماد خطة تقسيم مراجعة البنود الموجودة في «السجل الشامل» باستخدام علامة «تمت المراجعة» مباشرة على كل صف:', '["سامح ياسين وعماد يراجعان بنود الـ IT والبنية، وهاني يراجع المالية، وعمرو يراجع التشغيل","إغلاق مراجعة البنود الحرجة ذات الأولوية خلال أسبوعين دون أسئلة منفصلة","استخدام فلتر «غير مراجع» في السجل الشامل لمتابعة الإنجاز الأسبوعي","بدء العمل الفعلي من شاشة السجل الشامل مباشرة"]'::jsonb, 'سامح ياسين وعماد يراجعان بنود الـ IT والبنية، وهاني يراجع المالية، وعمرو يراجع التشغيل', '', '', FALSE),
('Q26-078', 78, 'التشغيل والحوكمة', 'فحص سورس كود 4B قبل النشر للتأكد من خلوه من مفاتيح مسربة (Hardcoded Keys) وتطبيق Rate Limiting وحماية الـ API:', '["فحص يدوي وآلي لكل الـ Repositories بواسطة سامح ياسين قبل أي رفع على المتاجر","نقل جميع المفاتيح إلى متغيرات بيئة مؤمنة على سيرفرات WE فقط","اختبار ثغرات الصلاحيات (IDOR/Auth) على حسابات الركاب والكباتن واللوحة","إدراجه كبند فحص حاسم لا يتجاوز دونه التطبيق مرحلة البيتا"]'::jsonb, 'إدراجه كبند فحص حاسم لا يتجاوز دونه التطبيق مرحلة البيتا', '', '', FALSE),
('Q26-079', 79, 'التشغيل والحوكمة', 'جاهزية الأصول التسويقية النهائية لتطبيق 4B (لوجو المتاجر، لقطات الشاشات، فيديو تعريفي للكابتن والعميل، ومحتوى السوشيال ميديا):', '["تسليم الأصول المطلوبة للمتاجر من محمد محسن قبل 10 ديسمبر لتجهيز صفحات Apple وGoogle","إعداد دليل الهوية المعتمد لكل تطبيق على حدة دون دمج الألوان أو الشعارات","تجهيز منشورات ومواد مطبوعة للكباتن الأوائل عند التوقيع بالمقر","جدولة مراجعة أسبوعية بين محمد محسن وسامح ياسين وعمرو"]'::jsonb, 'تسليم الأصول المطلوبة للمتاجر من محمد محسن قبل 10 ديسمبر لتجهيز صفحات Apple وGoogle', '', '', FALSE),
('Q26-080', 80, 'التشغيل والحوكمة', 'اعتماد خطة إدخال البيانات الحقيقية المجمعة أول الشهر في الـ CRM (الهواتف، تواريخ الاستحقاق، الحسابات البنكية، العُهد):', '["الإدخال المباشر صفاً بصف من الواجهة في Supabase مع الاعتماد على audit_log للتتبع","منع أي رفع جماعي عشوائي من المتصفح واستخدام التصدير اليومي للنسخ الاحتياطي","إسناد مهام استكمال النواقص للمسؤولين مباشرة عبر شاشة التوجيه بالحالات الموحدة","تخصيص يوم عمل لمطابقة قاعدة البيانات الحية واعتمادها رسمياً"]'::jsonb, 'الإدخال المباشر صفاً بصف من الواجهة في Supabase مع الاعتماد على audit_log للتتبع', '', '', FALSE),
('Q26-081', 81, 'التشغيل والحوكمة', 'التوقيت المقترح لدمج الجداول المتداخلة تاريخياً في قاعدة البيانات (مثل hardware_inventory داخل hardware_assets وmeshawir_domains داخل domains):', '["في مرحلة تنظيف مجدولة بعد استقرار النسخة الحالية وإدخال البيانات الحقيقية","عدم تغيير أي أسماء جداول حالية دون تحديث الكود في نفس الإصدار لتجنب الأعطال","توحيد الإدخال الجديد من الآن في الجداول الأساسية الموحدة فقط","اعتماد الخطة الهندسية الموثقة بين سامح ياسين وفريق التطوير"]'::jsonb, 'في مرحلة تنظيف مجدولة بعد استقرار النسخة الحالية وإدخال البيانات الحقيقية', '', '', FALSE),
('Q26-082', 82, 'التشغيل والحوكمة', 'أهم مؤشرات الأداء اليومية (KPIs) الواجب متابعتها من اليوم الأول للبيتا لـ 4B في اجتماع الإدارة الأسبوعي:', '["عدد الكباتن النشطين يومياً، نسبة قبول الطلبات، زمن انتظار الكابتن، ومعدل الإلغاء","حجم المدفوعات الإلكترونية vs النقدية ونسبة أخطاء الخرائط أو الـ OTP","تقرير أسبوعي يرفع للمدير العام فهد كل أحد صباحاً","دمج المؤشرات في تقرير موحد بين التشغيل والمالية والـ IT"]'::jsonb, 'دمج المؤشرات في تقرير موحد بين التشغيل والمالية والـ IT', '', '', FALSE),
('Q26-083', 83, 'التشغيل والحوكمة', 'خطة التدريب السريع للفريق في مقر المعادي على استخدام الـ CRM الجديد، والسنترال، وإجراءات الموافقات المالية:', '["جلسة عملية لمدة ساعة لكل قطاع (المالية، التشغيل، الدعاية، IT) مع دليل مصور مختصر","إنشاء قناة دعم تقني داخلي سريعة برئاسة عماد وأحمد عبيد","تقييم سهولة الاستخدام بعد أسبوع واحد وتجميع ملاحظات المديرين","بدء التدريب فور تفعيل الحسابات الفعلية"]'::jsonb, 'جلسة عملية لمدة ساعة لكل قطاع (المالية، التشغيل، الدعاية، IT) مع دليل مصور مختصر', '', '', FALSE),
('Q26-084', 84, 'التشغيل والحوكمة', 'من يملك صلاحية استعادة القيم القديمة من سجل التغييرات (audit_log) وتأكيد حالات التصفير الصريح للبيانات؟', '["تقتصر صلاحية الاسترجاع المباشر على الأدمن (سامح ياسين) فقط مع رسالة تأكيد صريحة","المدير المالي والمدير العام يملكان صلاحية الاطلاع على سجل التغييرات للمراجعة فقط","الاحتفاظ بسجل audit_log لمدة لا تقل عن سنة كاملة دون حذف","تطبيق القاعدة تقنياً في واجهة الداشبورد"]'::jsonb, 'تقتصر صلاحية الاسترجاع المباشر على الأدمن (سامح ياسين) فقط مع رسالة تأكيد صريحة', '', '', FALSE),
('Q26-085', 85, 'التشغيل والحوكمة', 'اعتماد قاعدة 3 عروض أسعار لأي مشتريات أو تعاقدات جديدة تتجاوز 10,000 ج.م في التشغيل والبنية التحتية:', '["تطبيق القاعدة على كل مشتريات العتاد والتجهيزات باستثناء الوكلاء الحصريين (مثل WE)","إرفاق عروض الأسعار المقارنة داخل طلب الموافقة قبل العرض على هاني ومالك الشركة","تسجيل بيانات الموردين المعتمدين كاملة في جدول suppliers الموحد","اعتمادها كسياسة مشتريات رسمية اعتباراً من ديسمبر 2026"]'::jsonb, 'اعتمادها كسياسة مشتريات رسمية اعتباراً من ديسمبر 2026', '', '', FALSE),
('Q26-086', 86, 'التشغيل والحوكمة', 'موعد اعتماد خطة متابعة اشتراكات الكباتن والفواتير والعقود داخل CRM الإدارة بعد استعراض كافة مستندات هاني:', '["مراجعة مجلد مستندات المدير المالي وإضافة الحقول والتقارير في التحديث التالي مباشرة","التأكد من فصل إدارة العمل الداخلي (CRM) عن قواعد بيانات التطبيقات الجماهيرية تماماً","اختبار تصدير كافة تقارير Excel المحاسبية ومطابقتها مع متطلبات هاني وأشرف","تنفيذ الخطة على مرحلتين متزامنتين مع البيتا المغلقة"]'::jsonb, 'مراجعة مجلد مستندات المدير المالي وإضافة الحقول والتقارير في التحديث التالي مباشرة', '', '', FALSE)
ON CONFLICT (id) DO UPDATE SET
  question_number = EXCLUDED.question_number,
  category = EXCLUDED.category,
  question = EXCLUDED.question,
  options = EXCLUDED.options,
  suggested_option = EXCLUDED.suggested_option;

-- 24. Protected 36 Key Decisions (decisions_log — NEVER overwritten by reset/sync)
INSERT INTO public.decisions_log (id, legacy_question_id, question_num, category, question_text, options, suggested_option, selected_option, selected_options, custom_answer, resolution_status, assigned_to, decided_by, decided_at, needs_review, review_note, source_version)
VALUES
('dec-001', 'q-001', 1, 'إطلاق 4B والمتاجر', 'ما هو التسمية الرسمية المعتمدة لتطبيق 4B بشقيه أمام الجمهور؟', '["4B (العملاء) + كابتن مشاوير (السائقين)","4B Passenger & 4B Captain موحد","تطبيق مشاوير 4B","لم يُحسم نهائياً"]'::jsonb, '4B (العملاء) + كابتن مشاوير (السائقين)', '[قرار: تم الإلغاء / معلومة خاطئة]', '[]'::jsonb, '', 'cancelled', '', 'سامح ياسين', '2026-11-29T18:44:39.581+00:00', TRUE, 'ملغى بعبارة: معلومة خاطئة. لا تحذف بيانات مرتبطة قبل التأكيد', 'v2026-11-29-json'),
('dec-002', 'q-002', 2, 'إطلاق 4B والمتاجر', 'ما الموقف النهائي للجدول الزمني مع شركة قيمة تك (7 أسابيع M1–M5)؟', '["الالتزام بخطة الـ 7 أسابيع كما هي","ضغط M1+M2 إلى 5 أسابيع فقط","ربط كل دفعة بمحضر استلام فني","توجيه إنذار قانوني عبر محمد مصطفى"]'::jsonb, 'ربط كل دفعة بمحضر استلام فني', 'الالتزام بخطة الـ 7 أسابيع كما هي', '["الالتزام بخطة الـ 7 أسابيع كما هي"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T18:44:48.488+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-003', 'q-003', 3, 'إطلاق 4B والمتاجر', 'بوابة الدفع الإلكتروني الأساسية عند إطلاق 4B الموحد:', '["Fawry Pay فقط مع Webhook HMAC","Paymob / NBE كبديل إضافي","كاش ومحفظة داخلية في الإطلاق الأول فقط","Fawry + كاش مع تأجيل البطاقات للمرحلة 2"]'::jsonb, 'Fawry Pay فقط مع Webhook HMAC', 'Fawry Pay فقط مع Webhook HMAC', '["Fawry Pay فقط مع Webhook HMAC"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T18:44:54.802+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-004', 'q-004', 4, 'إطلاق 4B والمتاجر', 'مزود رسائل OTP وإشعارات الواتساب الرسمي لـ 4B:', '["BroadNet للـ SMS/OTP فقط","Twilio للواتساب وOTP معاً","BroadNet داخل مصر + WhatsApp Cloud API","بانتظار مقارنة الأسعار النهائية"]'::jsonb, 'BroadNet داخل مصر + WhatsApp Cloud API', 'BroadNet للـ SMS/OTP فقط | BroadNet داخل مصر + WhatsApp Cloud API', '["BroadNet للـ SMS/OTP فقط","BroadNet داخل مصر + WhatsApp Cloud API"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T18:45:15.09+00:00', TRUE, 'اختياران متعارضان: راجع مع صاحب المشروع', 'v2026-11-29-json'),
('dec-005', 'q-005', 5, 'إطلاق 4B والمتاجر', 'سياسة الخرائط والتوجيه في لوحة تحكم 4B وتطبيقَي العملاء والكباتن:', '["Google Maps API بالكامل (4 مفاتيح مقيدة)","استبدال Leaflet الـ 815 سطراً بـ Google Maps","محرك GraphHopper محلي على R640 مع Google للمدن","الإبقاء مؤقتاً على OSM في لوحة الإدارة"]'::jsonb, 'استبدال Leaflet الـ 815 سطراً بـ Google Maps', 'Google Maps API بالكامل (4 مفاتيح مقيدة)', '["Google Maps API بالكامل (4 مفاتيح مقيدة)"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T18:45:03.204+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-006', 'q-006', 6, 'إطلاق 4B والمتاجر', 'نطاق المكالمة المقنّعة Agora VoIP (شاشة 802-20710):', '["تأجيل Agora لما بعد إطلاق 4B الأولي","تفعيل Agora مركز بيانات ألمانيا قبل الإطلاق","الاعتماد على إخفاء الرقم عبر السنترال 604A","تفعيلها للرحلات المجدولة فقط"]'::jsonb, 'تأجيل Agora لما بعد إطلاق 4B الأولي', 'تفعيل Agora مركز بيانات ألمانيا قبل الإطلاق', '["تفعيل Agora مركز بيانات ألمانيا قبل الإطلاق"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T18:45:25.087+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-007', 'q-007', 7, 'إطلاق 4B والمتاجر', 'التاريخ المستهدف للتشغيل التجريبي المغلق (Closed Beta) والإطلاق العام لتطبيق 4B:', '["بيتا مغلقة منتصف ديسمبر 2026 وإطلاق عام يناير 2027","بيتا مغلقة يناير 2027 وإطلاق عام فبراير 2027","مربوط باجتياز QA وربط LTRA بدون تاريخ ثابت","إطلاق فوري تجريبي على 50 كابتن فور استلام النسخة"]'::jsonb, 'بيتا مغلقة منتصف ديسمبر 2026 وإطلاق عام يناير 2027', 'بيتا مغلقة منتصف ديسمبر 2026 وإطلاق عام يناير 2027', '["بيتا مغلقة منتصف ديسمبر 2026 وإطلاق عام يناير 2027"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:08:04.836+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-008', 'q-008', 8, 'إطلاق 4B والمتاجر', 'موقف استلام السورس كود النهائي وملفات APK/AAB من شركة قيمة تك على GitHub الشركة:', '["مستلم بالكامل على GitHub الشركة تحت سيطرتنا","موجود جزئياً ويحتاج آخر Commit + اختبار Clean Build","بانتظار إغلاق مرحلة M4/M5 ومحضر استلام فني","لم يُسلّم السورس كود الكامل بعد"]'::jsonb, 'موجود جزئياً ويحتاج آخر Commit + اختبار Clean Build', 'لم يُسلّم السورس كود الكامل بعد', '["لم يُسلّم السورس كود الكامل بعد"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:08:15.065+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-009', 'q-009', 9, 'إطلاق 4B والمتاجر', 'حالة حسابات المتاجر (Apple Developer / Google Play) واستخراج رقم D-U-N-S:', '["مفعّلان بالكامل وجاهزان للنشر","حساب واحد نشط والآخر بانتظار D-U-N-S وتوثيق السجل","بانتظار ربط إيميل المطور والفيزا المؤسسية","جاري التأسيس بواسطة سامح ياسين ومحمد مصطفى"]'::jsonb, 'حساب واحد نشط والآخر بانتظار D-U-N-S وتوثيق السجل', 'مفعّلان بالكامل وجاهزان للنشر', '["مفعّلان بالكامل وجاهزان للنشر"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:08:21.013+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-010', 'q-010', 10, 'إطلاق 4B والمتاجر', 'الموافقات التنظيمية والربط التقني مع بوابة LTRA للنقل البري الذكي:', '["الربط التقني جاهز وبانتظار بيانات الاعتماد الحكومية","الملف قيد الاستكمال القانوني مع محمد مصطفى بالتوازي مع البيتا","مكتمل ومعتمد رسمياً","تحديد جلسة حاسمة مع الشؤون القانونية هذا الأسبوع"]'::jsonb, 'الملف قيد الاستكمال القانوني مع محمد مصطفى بالتوازي مع البيتا', 'الملف قيد الاستكمال القانوني مع محمد مصطفى بالتوازي مع البيتا', '["الملف قيد الاستكمال القانوني مع محمد مصطفى بالتوازي مع البيتا"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:08:31.453+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-011', 'q-011', 11, 'إطلاق 4B والمتاجر', 'تخزين الصور ومستندات الكباتن (البطاقة والرخصة والفيش) في الإنتاج:', '["تخزين محلي مشفّر MinIO / S3 على سيرفرات WE داخل مصر","Cloudinary Authenticated Private برابط مؤقت موقّع","البدء بـ Cloudinary ثم الترحيل إلى WE S3 قبل التوسع","حسمها مع قيمة تك هذا الأسبوع"]'::jsonb, 'Cloudinary Authenticated Private برابط مؤقت موقّع', 'Cloudinary Authenticated Private برابط مؤقت موقّع', '["Cloudinary Authenticated Private برابط مؤقت موقّع"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:08:37.491+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-012', 'q-012', 12, 'إطلاق 4B والمتاجر', 'خدمة التحقق الحيوي للكباتن CompreFace Liveness وسياسة الاحتفاظ بالصور:', '["تعمل على سحابة WE داخل مصر مع حفظ مؤقت 1–3 أسابيع ثم الحذف التلقائي","تحتاج اختبار سرعة استجابة وتدقيق أمان قبل البيتا","مراجعة الموافقة القانونية لسياسة الخصوصية مع محمد مصطفى","كل ما سبق مطلوب قبل فتح التسجيل العام"]'::jsonb, 'تعمل على سحابة WE داخل مصر مع حفظ مؤقت 1–3 أسابيع ثم الحذف التلقائي', 'تحتاج اختبار سرعة استجابة وتدقيق أمان قبل البيتا | تعمل على سحابة WE داخل مصر مع حفظ مؤقت 1–3 أسابيع ثم الحذف التلقائي | مراجعة الموافقة القانونية لسياسة الخصوصية مع محمد مصطفى | كل ما سبق مطلوب قبل فتح التسجيل العام', '["تحتاج اختبار سرعة استجابة وتدقيق أمان قبل البيتا","تعمل على سحابة WE داخل مصر مع حفظ مؤقت 1–3 أسابيع ثم الحذف التلقائي","مراجعة الموافقة القانونية لسياسة الخصوصية مع محمد مصطفى","كل ما سبق مطلوب قبل فتح التسجيل العام"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:08:49.603+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-013', 'q-013', 13, 'إطلاق 4B والمتاجر', 'اختبار الضغط (Load Testing) والنسخ الاحتياطي لقاعدة PostgreSQL + PostGIS لتطبيق 4B:', '["اختبار k6 لـ 500–1000 طلب متزامن + نسخة احتياطية يومية وتجربة استعادة","الاعتماد على فحص يدوي لـ 100 رحلة تجريبية أولاً","تكليف عماد وسامح ياسين بإعداد خطة DR كاملة قبل الإطلاق","مطلوب اعتماد الخطة في محضر استلام قيمة تك"]'::jsonb, 'اختبار k6 لـ 500–1000 طلب متزامن + نسخة احتياطية يومية وتجربة استعادة', 'تكليف عماد وسامح ياسين بإعداد خطة DR كاملة قبل الإطلاق | اختبار k6 لـ 500–1000 طلب متزامن + نسخة احتياطية يومية وتجربة استعادة', '["تكليف عماد وسامح ياسين بإعداد خطة DR كاملة قبل الإطلاق","اختبار k6 لـ 500–1000 طلب متزامن + نسخة احتياطية يومية وتجربة استعادة"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:09:04.273+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-014', 'q-014', 14, 'إطلاق 4B والمتاجر', 'سقف الميزانية الشهري لخرائط Google Maps Platform في التجارب والإطلاق:', '["تقييد الطلبات عبر Backend Proxy + سقف تنبيه 200$ – 300$ شهرياً","الاستفادة من الرصيد المجاني الشهري في البيتا فقط","تحديد السقف مع الإدارة المالية (هاني)","تفعيل Key Restrictions على السيرفرات والتطبيقات فوراً"]'::jsonb, 'تقييد الطلبات عبر Backend Proxy + سقف تنبيه 200$ – 300$ شهرياً', 'تحديد السقف مع الإدارة المالية (هاني)', '["تحديد السقف مع الإدارة المالية (هاني)"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:09:14.885+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-015', 'q-015', 15, 'المقر والبنية التحتية', 'الحالة الفعلية لجهاز Online UPS وتكييف غرفة السيرفرات وحساس الحرارة بالمقر:', '["تم التركيب والاختبار ويعملان 24/7","قيد التوريد/التجهيز مع وجود موعد استلام محدد","يعملان جزئياً ويحتاجان UPS احتياطي أو حساس تنبيه","تحت مراجعة عماد وهاني للموافقة المالية"]'::jsonb, 'قيد التوريد/التجهيز مع وجود موعد استلام محدد', 'قيد التوريد/التجهيز مع وجود موعد استلام محدد', '["قيد التوريد/التجهيز مع وجود موعد استلام محدد"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:09:24.65+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-016', 'q-016', 16, 'المقر والبنية التحتية', 'ترقيم واختبار مخارج الشبكة بالحوائط (Wall Jacks) وكابلات Cat6 على الباتش بانل:', '["مكتملة ومطابقة تماماً للمخطط التفاعلي","جزئية — يتبقى فحص بعض الغرف بالتيستر وتحديث المخطط","جاري استكمالها بواسطة عماد وأحمد عبيد","بانتظار انتهاء تعديلات غرفة الدعاية"]'::jsonb, 'جزئية — يتبقى فحص بعض الغرف بالتيستر وتحديث المخطط', 'مكتملة ومطابقة تماماً للمخطط التفاعلي | جزئية — يتبقى فحص بعض الغرف بالتيستر وتحديث المخطط', '["مكتملة ومطابقة تماماً للمخطط التفاعلي","جزئية — يتبقى فحص بعض الغرف بالتيستر وتحديث المخطط"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:09:33.875+00:00', TRUE, 'اختياران متعارضان: راجع مع صاحب المشروع', 'v2026-11-29-json'),
('dec-017', 'q-017', 17, 'المقر والبنية التحتية', 'الجرد الفعلي لأجهزة الكمبيوتر واللابتوب والشاشات (المقر + المخزن إن وجد):', '["الأجهزة المسجلة (Dell R640 + 2× Z440 + 3× Dell) هي كل المتاح حالياً","يوجد دفعة أجهزة إضافية بالمخزن أو جاري توريدها للكول سنتر","مطلوب جرد بالسيريال نمبر لكل موظف لتوقيع استمارة العُهدة","تكليف أحمد عبيد وإدارة تكنولوجيا المعلومات بإغلاق الجرد هذا الأسبوع"]'::jsonb, 'مطلوب جرد بالسيريال نمبر لكل موظف لتوقيع استمارة العُهدة', 'يوجد دفعة أجهزة إضافية بالمخزن أو جاري توريدها للكول سنتر | مطلوب جرد بالسيريال نمبر لكل موظف لتوقيع استمارة العُهدة', '["يوجد دفعة أجهزة إضافية بالمخزن أو جاري توريدها للكول سنتر","مطلوب جرد بالسيريال نمبر لكل موظف لتوقيع استمارة العُهدة"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:09:51.665+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-018', 'q-018', 18, 'المقر والبنية التحتية', 'هواتف الاختبار الذكية (Android / iOS) وشرائح التحقق 2FA/OTP المسجلة كعهدة:', '["مسلمة لقسم الجودة والاختبار وموثقة في جدول العهد والاتصالات","تستخدم أجهزة شخصية مؤقتاً ويحتاج الفريق أجهزة اختبار رسمية","تم شراء الشرائح وهي في عهدة سامح ياسين وعماد","تُدرج في جدول العهد مع تحديد أرقام الشرائح المالكة"]'::jsonb, 'تُدرج في جدول العهد مع تحديد أرقام الشرائح المالكة', 'تستخدم أجهزة شخصية مؤقتاً ويحتاج الفريق أجهزة اختبار رسمية', '["تستخدم أجهزة شخصية مؤقتاً ويحتاج الفريق أجهزة اختبار رسمية"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:10:03.815+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-019', 'q-019', 19, 'المقر والبنية التحتية', 'تراخيص أنظمة التشغيل وبرامج العمل والحماية (Windows / Office / Antivirus) على أجهزة المقر:', '["مفعّلة بتراخيص أصلية رسمية","جزئية — وتحتاج حصر الأجهزة غير المرخصة للشراء","تأمين حماية موحدة (Endpoint Security) قبل انضمام كامل الموظفين","تُراجع مع عماد لتقدير التكلفة السنوية"]'::jsonb, 'تأمين حماية موحدة (Endpoint Security) قبل انضمام كامل الموظفين', '[قرار: توجيه إلى: عماد (IT والشبكات)]', '[]'::jsonb, '', 'assigned', 'عماد (IT والشبكات)', 'سامح ياسين', '2026-11-29T20:10:17.525+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-020', 'q-020', 20, 'المقر والبنية التحتية', 'تسجيلات كاميرات Hikvision الـ 16: مدة الاحتفاظ المعتمدة وتوزيع الكاميرات الصوتية:', '["30 يوماً متواصلة + 4 كاميرات صوتية بالأدوار الحساسة (مؤكد)","15 يوماً فقط لتكفي مساحة الهارد الحالي","تحديث توزيع الكاميرات الصوتية لـ 6 كاميرات بالمخطط","مراجعة سعة الـ NVR (4TB WD Purple) مع عماد"]'::jsonb, '30 يوماً متواصلة + 4 كاميرات صوتية بالأدوار الحساسة (مؤكد)', '15 يوماً فقط لتكفي مساحة الهارد الحالي | مراجعة سعة الـ NVR (4TB WD Purple) مع عماد', '["15 يوماً فقط لتكفي مساحة الهارد الحالي","مراجعة سعة الـ NVR (4TB WD Purple) مع عماد"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:10:30.185+00:00', FALSE, 'ملاحظة هندسية: 4TB قد تمتلئ في 6–8 أيام بالتسجيل المستمر على 16 كاميرا؛ يلزم ضبط Motion/Bitrate مع عماد', 'v2026-11-29-json'),
('dec-021', 'q-021', 21, 'المقر والبنية التحتية', 'وضع دائرة Orange Microwave DR (4,200 ج.م/شهر) والعمل بـ OPNsense VM بجانب ER8411:', '["دائرة Orange غير مفعلة حالياً ونكتفي بـ WE ADSL + Vodafone 5G","مطلوب تفعيل Orange DR قبل الإطلاق التجاري للربط الثابت","الإبقاء على ER8411 كبوابة رئيسية وOPNsense VM كمساند ومراقب","مراجعة جدوى التكلفة مع هاني وعماد"]'::jsonb, 'دائرة Orange غير مفعلة حالياً ونكتفي بـ WE ADSL + Vodafone 5G', '[قرار: تم الإلغاء / معلومة خاطئة]', '[]'::jsonb, '', 'cancelled', '', 'سامح ياسين', '2026-11-29T20:10:36.5+00:00', TRUE, 'ملغى بعبارة: معلومة خاطئة. لا تحذف بيانات مرتبطة قبل التأكيد', 'v2026-11-29-json'),
('dec-022', 'q-022', 22, 'المقر والبنية التحتية', 'توحيد نطاق البريد المؤسسي على Zoho Mail (`mashawer.com.eg` أم `mashweer.com.eg`) وتأمين SPF/DKIM/DMARC:', '["توحيد الجميع على mashawer.com.eg وتفعيل DNS Records فوراً","توحيد الجميع على mashweer.com.eg كما في بعض الإيميلات الحالية","الإبقاء على النطاقين كـ Alias موحد مع إغلاق ثغرات السبام","مراجعة الإيميلات الـ 19 المسجلة بالنظام مع عماد"]'::jsonb, 'الإبقاء على النطاقين كـ Alias موحد مع إغلاق ثغرات السبام', 'توحيد الجميع على mashawer.com.eg وتفعيل DNS Records فوراً | توحيد الجميع على mashweer.com.eg كما في بعض الإيميلات الحالية', '["توحيد الجميع على mashawer.com.eg وتفعيل DNS Records فوراً","توحيد الجميع على mashweer.com.eg كما في بعض الإيميلات الحالية"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:10:49.992+00:00', TRUE, 'اختياران متعارضان: راجع مع صاحب المشروع', 'v2026-11-29-json'),
('dec-023', 'q-023', 23, 'المالية والعقود', 'مطابقة أصل السجل التجاري مقابل البطاقة الضريبية (757315518): هل الرقم 662709268 دقيق أم يحتاج تصحيحاً من الأصل؟', '["سيتم إحضار صورة أصل السجل التجاري وتحديث الرقم الصحيح هذا الأسبوع","الرقم 662709268 مؤكد من الأوراق الرسمية","تكليف هاني ومحمد مصطفى بمطابقة الأوراق وإرفاقها","بانتظار إصدار مستخرج رسمي حديث من السجل التجاري"]'::jsonb, 'سيتم إحضار صورة أصل السجل التجاري وتحديث الرقم الصحيح هذا الأسبوع', 'الرقم 662709268 مؤكد من الأوراق الرسمية', '["الرقم 662709268 مؤكد من الأوراق الرسمية"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:11:02.99+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-024', 'q-024', 24, 'المالية والعقود', 'موقف الفاتورة الضريبية لإذن المنشاوي المؤقت (#001096 بـ 8,510 ج.م) وأي فواتير صيانة أخرى:', '["مطلوب تسويتها وإصدار الفواتير الضريبية ETA هذا الأسبوع","تمت تسوية الفواتير وتبقى إذن المنشاوي فقط","تظل كمصروف مؤقت معتمد من الإدارة المالية لحين التسوية","تُحال إلى هاني للمتابعة وإغلاق البند"]'::jsonb, 'مطلوب تسويتها وإصدار الفواتير الضريبية ETA هذا الأسبوع', '[قرار: تم الإلغاء / معلومة خاطئة]', '[]'::jsonb, '', 'cancelled', '', 'سامح ياسين', '2026-11-29T20:11:11.6+00:00', TRUE, 'ملغى بعبارة: معلومة خاطئة. لا تحذف بيانات مرتبطة قبل التأكيد', 'v2026-11-29-json'),
('dec-025', 'q-025', 25, 'المالية والعقود', 'تثبيت تواريخ سداد الأقساط ربع السنوية القادمة لعقود WE Cloud (PO #6078933) والفايبر (PO #6078927):', '["إدراج تواريخ الاستحقاق الدقيقة في جدول المدفوعات لتفعيل التنبيه التلقائي","السداد مرتبط بتاريخ التفعيل الفعلي ومراجعته مع هاني","تم سداد الدفعة الأولى والتاريخ القادم قيد التأكيد من فاتورة WE","مراجعة حساب WE E6248558 وتحديث الدفعات مع عماد"]'::jsonb, 'إدراج تواريخ الاستحقاق الدقيقة في جدول المدفوعات لتفعيل التنبيه التلقائي', 'السداد مرتبط بتاريخ التفعيل الفعلي ومراجعته مع هاني | إدراج تواريخ الاستحقاق الدقيقة في جدول المدفوعات لتفعيل التنبيه التلقائي', '["السداد مرتبط بتاريخ التفعيل الفعلي ومراجعته مع هاني","إدراج تواريخ الاستحقاق الدقيقة في جدول المدفوعات لتفعيل التنبيه التلقائي"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:11:23.067+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-026', 'q-026', 26, 'المالية والعقود', 'أي دفعات أو مستحقات مالية متبقية لشركة قيمة تك أو موردين آخرين وموعد استحقاقها:', '["لا توجد دفعات فورية — القادم مرتبط بمحاضر استلام مراحل 4B","توجد دفعة مستحقة قريباً وسيتم إدراجها في طلبات الاعتماد المالية","يتم حصر كشف الحساب النهائي بين هاني وشركة قيمة تك","الإبقاء على الدفعات مقيدة بمراجعة سامح ياسين الفنية أولاً"]'::jsonb, 'لا توجد دفعات فورية — القادم مرتبط بمحاضر استلام مراحل 4B', 'لا توجد دفعات فورية — القادم مرتبط بمحاضر استلام مراحل 4B', '["لا توجد دفعات فورية — القادم مرتبط بمحاضر استلام مراحل 4B"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:14:30.672+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-027', 'q-027', 27, 'المالية والعقود', 'وسيلة الدفع المعتمدة للاشتراكات الدولية (Apple / Google / Supabase / BroadNet / Zoho):', '["فيزا مؤسسية مخصصة للشركة تحت إدارة هاني وإشراف سامح ياسين","بطاقة مسبقة الدفع بسقف شهري محدد لكل خدمة","مؤقتاً ببطاقة شخصية مع تسوية فواتير شهرية","استصدار بطاقة شركات من البنك قبل إطلاق 4B"]'::jsonb, 'فيزا مؤسسية مخصصة للشركة تحت إدارة هاني وإشراف سامح ياسين', 'مؤقتاً ببطاقة شخصية مع تسوية فواتير شهرية', '["مؤقتاً ببطاقة شخصية مع تسوية فواتير شهرية"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:14:43.219+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-028', 'q-028', 28, 'المالية والعقود', 'عقد فريق الدعاية السنوي (45,000 ج.م — 4 أفراد): تثبيت تاريخ البدء وفصل ميزانية الإعلانات المدفوعة (Ads Spend):', '["المبلغ لأتعاب الفريق فقط، وميزانية الإعلانات تُعتمد بطلب منفصل شهرياً","تثبيت تاريخ بدء العقد الرسمي والأسماء الأربعة النهائية بالنظام","الربط بتقييم شهري (KPIs) بواسطة محمد محسن وعمرو","كل ما سبق معتمد"]'::jsonb, 'كل ما سبق معتمد', 'المبلغ لأتعاب الفريق فقط، وميزانية الإعلانات تُعتمد بطلب منفصل شهرياً | تثبيت تاريخ بدء العقد الرسمي والأسماء الأربعة النهائية بالنظام | الربط بتقييم شهري (KPIs) بواسطة محمد محسن وعمرو | كل ما سبق معتمد', '["المبلغ لأتعاب الفريق فقط، وميزانية الإعلانات تُعتمد بطلب منفصل شهرياً","تثبيت تاريخ بدء العقد الرسمي والأسماء الأربعة النهائية بالنظام","الربط بتقييم شهري (KPIs) بواسطة محمد محسن وعمرو","كل ما سبق معتمد"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:11:53.524+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-029', 'q-029', 29, 'المالية والعقود', 'موعد تجديد وتأمين النطاقات الرسمية للتطبيقات الثلاثة (`mashawer.com.eg` / `wikala.com.eg` / `daro.eg`):', '["تجديد mashawer.com.eg لسنتين وتثبيت نطاقات 4B وWIKALA وDARO فقط في النظام","حجز نطاقات WIKALA وDARO فور استكمال أوراق السجل التجاري","تأجيل حجز wikala.com.eg و daro.eg لحين إطلاق 4B الموحد","تكليف مدير المالية والمستشار القانوني بحسم التجديد والتوثيق"]'::jsonb, 'تجديد mashawer.com.eg لسنتين وتثبيت نطاقات 4B وWIKALA وDARO فقط في النظام', 'تجديد mashawer.com.eg لسنتين وتثبيت نطاقات 4B وWIKALA وDARO فقط في النظام', '["تجديد mashawer.com.eg لسنتين وتثبيت نطاقات 4B وWIKALA وDARO فقط في النظام"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:12:07.054+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-030', 'q-030', 30, 'التشغيل والحوكمة', 'توقيت تسليم وتفعيل حسابات الموظفين الـ 19 داخل الـ CRM وتوقيع اتفاقيات عدم الإفصاح (NDA):', '["تفعيل تدريجي: القيادات والإدارة المالية وIT أولاً، ثم باقي الفريق بعد توقيع NDA","إلزام كل موظف بتغيير كلمة المرور الافتراضية (12345678) من أول دخول","ربط التفعيل بمراجعة سريعة لصلاحيات كل دور في شاشة الصلاحيات","البدء بتفعيل الحسابات الرئيسية هذا الأسبوع"]'::jsonb, 'تفعيل تدريجي: القيادات والإدارة المالية وIT أولاً، ثم باقي الفريق بعد توقيع NDA', 'تفعيل تدريجي: القيادات والإدارة المالية وIT أولاً، ثم باقي الفريق بعد توقيع NDA | إلزام كل موظف بتغيير كلمة المرور الافتراضية (12345678) من أول دخول | ربط التفعيل بمراجعة سريعة لصلاحيات كل دور في شاشة الصلاحيات | البدء بتفعيل الحسابات الرئيسية هذا الأسبوع', '["تفعيل تدريجي: القيادات والإدارة المالية وIT أولاً، ثم باقي الفريق بعد توقيع NDA","إلزام كل موظف بتغيير كلمة المرور الافتراضية (12345678) من أول دخول","ربط التفعيل بمراجعة سريعة لصلاحيات كل دور في شاشة الصلاحيات","البدء بتفعيل الحسابات الرئيسية هذا الأسبوع"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:12:27.012+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-031', 'q-031', 31, 'التشغيل والحوكمة', 'خطة تجهيز محطات الكول سنتر وتوسعة تحويلات السنترال القطاعي (بعد التحويلات الـ 6 الحالية 100/300/400-401/700-701):', '["إضافة تحويلات قطاع التشغيل والخدمة (702–709) تدريجياً عند انضمام أفراد الكول سنتر","الاعتماد على Grandstream Wave على أجهزة الكمبيوتر والموبايل بدون عِدد مكتبية حالياً","شراء عِدد مكتبية IP محددة للمكاتب الإدارية لاحقاً","توحيد رقم الدعم الرئيسي على الخط 0225177224 (FXO-1)"]'::jsonb, 'إضافة تحويلات قطاع التشغيل والخدمة (702–709) تدريجياً عند انضمام أفراد الكول سنتر', 'إضافة تحويلات قطاع التشغيل والخدمة (702–709) تدريجياً عند انضمام أفراد الكول سنتر | الاعتماد على Grandstream Wave على أجهزة الكمبيوتر والموبايل بدون عِدد مكتبية حالياً | شراء عِدد مكتبية IP محددة للمكاتب الإدارية لاحقاً | توحيد رقم الدعم الرئيسي على الخط 0225177224 (FXO-1)', '["إضافة تحويلات قطاع التشغيل والخدمة (702–709) تدريجياً عند انضمام أفراد الكول سنتر","الاعتماد على Grandstream Wave على أجهزة الكمبيوتر والموبايل بدون عِدد مكتبية حالياً","شراء عِدد مكتبية IP محددة للمكاتب الإدارية لاحقاً","توحيد رقم الدعم الرئيسي على الخط 0225177224 (FXO-1)"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:12:51.154+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-032', 'q-032', 32, 'التشغيل والحوكمة', 'حوافز الكباتن الأوائل والعدد المستهدف في التشغيل التجريبي لـ 4B بالقاهرة:', '["إطلاق تجريبي بـ 50–100 كابتن موثق مع عمولة مخفضة أو 0% أول شهر","تخصيص ميزانية كوبونات ترويجية للركاب تعتمد من هاني ومالك الشركة","تنفيذ الخطة بالتنسيق بين عمرو وموفق وفريق الدعاية","مراجعة العرض التسويقي قبل التشغيل التجريبي بأسبوع"]'::jsonb, 'إطلاق تجريبي بـ 50–100 كابتن موثق مع عمولة مخفضة أو 0% أول شهر', 'تخصيص ميزانية كوبونات ترويجية للركاب تعتمد من هاني ومالك الشركة | إطلاق تجريبي بـ 50–100 كابتن موثق مع عمولة مخفضة أو 0% أول شهر | تنفيذ الخطة بالتنسيق بين عمرو وموفق وفريق الدعاية | مراجعة العرض التسويقي قبل التشغيل التجريبي بأسبوع', '["تخصيص ميزانية كوبونات ترويجية للركاب تعتمد من هاني ومالك الشركة","إطلاق تجريبي بـ 50–100 كابتن موثق مع عمولة مخفضة أو 0% أول شهر","تنفيذ الخطة بالتنسيق بين عمرو وموفق وفريق الدعاية","مراجعة العرض التسويقي قبل التشغيل التجريبي بأسبوع"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:13:54.656+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-033', 'q-033', 33, 'التشغيل والحوكمة', 'إدارة ملفات ومستندات المدير المالي (Word/Excel/PDF) وأرشيف عقود الشركة في الـ CRM:', '["إضافة روابط/مستندات في جدول العقود والاعتمادات + تصدير مهام هاني في شاشته","توفير لوحة متابعة مخصصة للمدير المالي (الاشتراكات، الموافقات، الفواتير، الموازنة)","قصر إظهار التكاليف المالية على الأدمن والمدير العام والإدارة المالية ومدير الدعاية فقط","تنفيذ الثلاث نقاط معاً بعد مراجعة ملفات هاني"]'::jsonb, 'تنفيذ الثلاث نقاط معاً بعد مراجعة ملفات هاني', 'إضافة روابط/مستندات في جدول العقود والاعتمادات + تصدير مهام هاني في شاشته | توفير لوحة متابعة مخصصة للمدير المالي (الاشتراكات، الموافقات، الفواتير، الموازنة) | تنفيذ الثلاث نقاط معاً بعد مراجعة ملفات هاني', '["إضافة روابط/مستندات في جدول العقود والاعتمادات + تصدير مهام هاني في شاشته","توفير لوحة متابعة مخصصة للمدير المالي (الاشتراكات، الموافقات، الفواتير، الموازنة)","تنفيذ الثلاث نقاط معاً بعد مراجعة ملفات هاني"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:14:16.136+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-034', 'q-034', 34, 'التشغيل والحوكمة', 'نطاق الحسم المستقبلي لتطبيق WIKALA (وكالة — المؤجل لما بعد استقرار 4B):', '["تحديد نسب العمولة ونظام الضمان/العربون قبل استلام أي شاشات جديدة","ربط بوابات الدفع والشحن وتوثيق التجار بمتطلبات هاني المالية","إدخال حساب المطور على المنصات المطلوبة ومراجعة الكود المستلم","يظل مؤجلاً تشغيلياً حتى استقرار 4B بالكامل"]'::jsonb, 'يظل مؤجلاً تشغيلياً حتى استقرار 4B بالكامل', 'ربط بوابات الدفع والشحن وتوثيق التجار بمتطلبات هاني المالية', '["ربط بوابات الدفع والشحن وتوثيق التجار بمتطلبات هاني المالية"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:13:34.632+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-035', 'q-035', 35, 'التشغيل والحوكمة', 'نطاق الحسم المستقبلي لتطبيق DARO (دارو — سوبر آب الزوار والسياح المؤجل):', '["الالتزام بالطيران الداخلي داخل مصر فقط + حل ملاحظات Figma الـ 8 قبل التفعيل","تحديد آلية التعاقد مع شركات السياحة والفنادق (بالتنسيق مع كريم)","إدخال حساب المطور على المنصات المرتبطة وحفظ مفاتيحها في الخزنة","يظل مؤجلاً تشغيلياً لما بعد 4B مع تحضير الشراكات المبدئية"]'::jsonb, 'يظل مؤجلاً تشغيلياً لما بعد 4B مع تحضير الشراكات المبدئية', 'تحديد آلية التعاقد مع شركات السياحة والفنادق (بالتنسيق مع كريم) | الالتزام بالطيران الداخلي داخل مصر فقط + حل ملاحظات Figma الـ 8 قبل التفعيل', '["تحديد آلية التعاقد مع شركات السياحة والفنادق (بالتنسيق مع كريم)","الالتزام بالطيران الداخلي داخل مصر فقط + حل ملاحظات Figma الـ 8 قبل التفعيل"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:13:44.862+00:00', FALSE, '', 'v2026-11-29-json'),
('dec-036', 'q-036', 36, 'التشغيل والحوكمة', 'شروط اعتماد الاستلام البرمجي (Acceptance SLA) مع المطورين قبل صرف أي مستحقات:', '["تسليم Git Commit واضح + Clean Build + تقرير QA من علي + توقيع سامح ياسين وهاني","اختبار أمني وفحص مفاتيح API وعدم وجود Hardcoded Secrets","ربط كل مرحلة تطويرية بمحضر استلام موثق داخل جدول التسليمات","تطبيق الشروط الثلاثة معاً كقاعدة إلزامية"]'::jsonb, 'تطبيق الشروط الثلاثة معاً كقاعدة إلزامية', 'تسليم Git Commit واضح + Clean Build + تقرير QA من علي + توقيع سامح ياسين وهاني | اختبار أمني وفحص مفاتيح API وعدم وجود Hardcoded Secrets | ربط كل مرحلة تطويرية بمحضر استلام موثق داخل جدول التسليمات | تطبيق الشروط الثلاثة معاً كقاعدة إلزامية', '["تسليم Git Commit واضح + Clean Build + تقرير QA من علي + توقيع سامح ياسين وهاني","اختبار أمني وفحص مفاتيح API وعدم وجود Hardcoded Secrets","ربط كل مرحلة تطويرية بمحضر استلام موثق داخل جدول التسليمات","تطبيق الشروط الثلاثة معاً كقاعدة إلزامية"]'::jsonb, '', 'answered', '', 'سامح ياسين', '2026-11-29T20:13:11.284+00:00', FALSE, '', 'v2026-11-29-json')
ON CONFLICT (id) DO NOTHING;

-- 25. Suppliers (11 Verified Suppliers)
INSERT INTO public.suppliers (id, name, tax_id, category, contact_name, phone, email, notes)
VALUES
('sup-qts', 'QTS', NULL, 'مورد عتاد', NULL, NULL, NULL, 'مورد السيرفرات وعتاد الشبكة والبنية التحتية (R640 / Cisco / Fortinet / Hikvision)'),
('sup-redline', 'رد لاين البستان', NULL, 'مورد عتاد', NULL, NULL, NULL, 'مورد محطات العمل HP Z440 والكابلات والملحقات'),
('sup-techno', 'تكنو ستورز الدقي', NULL, 'مورد عتاد', NULL, NULL, NULL, 'مورد أجهزة اللابتوب والمكاتب'),
('sup-tiba', 'طيبة رنين الفسطاط', NULL, 'تجهيزات', NULL, NULL, NULL, 'توريد أجهزة كهربائية وتجهيزات المقر'),
('sup-menshawy', 'المنشاوي البستان', NULL, 'مورد عتاد (غير ضريبي)', NULL, NULL, NULL, 'قيد المراجعة مع صاحب المشروع طبقاً للقرار الملغى q-024'),
('sup-vodafone', 'فودافون صقر قريش', NULL, 'اتصالات', NULL, NULL, NULL, 'راوتر Vodafone 5G الاحتياطي وشرائح الاتصال'),
('sup-ec', 'EC Egypt', NULL, 'دومين واستضافة', NULL, '01551553434', NULL, 'مسجل نطاقات mashawer.com.eg و4b.com.eg والاستضافة المرتبطة'),
('sup-broadnet', 'BroadNet', NULL, 'SMS/OTP', NULL, NULL, NULL, 'بوابة رسائل SMS وOTP المعتمدة لتطبيق 4B داخل مصر'),
('sup-friends', 'شركة الأصدقاء (علي)', NULL, 'كاميرات وتجهيزات', 'علي', NULL, NULL, 'منظومة كاميرات Hikvision الـ 16 والأدوار الصوتية بالمقر (مستقل تماماً عن هيكل الموظفين)'),
('sup-we', 'المصرية للاتصالات WE', NULL, 'اتصالات وسحابة', 'حساب مؤسسي E6248558', '01555053555', NULL, 'عقود الفايبر (PO 6078927) وسحابة 4B (PO 6078933) والخطوط الأرضية'),
('sup-qeema', 'قيمة تك', NULL, 'تطوير برمجيات', NULL, NULL, NULL, 'شركة تطوير تطبيق 4B الموحد ولوحة التحكم')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  contact_name = EXCLUDED.contact_name,
  phone = EXCLUDED.phone,
  notes = EXCLUDED.notes;

-- 26. Invoices (13 Records — Locked strictly to 'قيد التسليم' until Finance handover)
UPDATE public.invoices SET delivery_status = 'قيد التسليم' WHERE delivery_status <> 'قيد التسليم';

INSERT INTO public.invoices (id, supplier_id, invoice_no, eta_uuid, issue_date, subtotal, vat, total, is_tax_invoice, delivery_status, title, notes, last_verified_at)
VALUES
('inv-qts-1169', 'sup-qts', 'QTS-INV-1169', '4G2G2H6W...36V6', '2026-06-21', 29489.47, 4128.53, 33618, TRUE, 'قيد التسليم', 'فاتورة QTS #1169 (تجهيز شبكة المقر)', 'فاتورة ضريبية ETA — محتفظ بها بأرشيف سامح ولم تُسلّم للإدارة المالية بعد', '2026-11-30'),
('inv-qts-1219', 'sup-qts', 'QTS-INV-1219', 'Z854X17K...911B', '2026-07-13', 300000, 42000, 342000, TRUE, 'قيد التسليم', 'فاتورة QTS #1219 (سيرفر Dell R640 وسويتشات)', 'فاتورة ضريبية ETA — قيد التسليم للمراجعة المالية', '2026-11-30'),
('inv-qts-1226', 'sup-qts', 'QTS-INV-1226', 'H8B542E3...011J', '2026-07-15', 18592.98, 2603.02, 21196, TRUE, 'قيد التسليم', 'فاتورة QTS #1226 (ملحقات الراك وكابلات)', 'فاتورة ضريبية ETA — قيد التسليم للمراجعة المالية', '2026-11-30'),
('inv-qts-1227', 'sup-qts', 'QTS-INV-1227', '34C3E31X...2P5G', '2026-07-15', 112627.19, 15767.81, 128395, TRUE, 'قيد التسليم', 'فاتورة QTS #1227 (بوابة أمان وتجهيزات الشبكة)', 'فاتورة ضريبية ETA — قيد التسليم للمراجعة المالية', '2026-11-30'),
('inv-redline-126', 'sup-redline', 'RL-INV-126', 'W5P6G9Y3...S2N0', '2026-07-17', 29489.47, 4128.53, 33618, TRUE, 'قيد التسليم', 'فاتورة رد لاين #126 (محطات عمل HP Z440)', 'فاتورة ضريبية ETA — قيد التسليم للمراجعة المالية', '2026-11-30'),
('inv-redline-134', 'sup-redline', 'RL-INV-134', 'R3C1M5S1...74M2', '2026-07-23', 32491.23, 4548.77, 37040, TRUE, 'قيد التسليم', 'فاتورة رد لاين #134 (ترقية ذاكرة وأقراص Z440)', 'فاتورة ضريبية ETA — قيد التسليم للمراجعة المالية', '2026-11-30'),
('inv-redline-140', 'sup-redline', 'RL-INV-140', 'S779R1P0...23C8', '2026-08-05', 25491.23, 3568.77, 29060, TRUE, 'قيد التسليم', 'فاتورة رد لاين #140 (شاشات وإكسسوارات)', 'فاتورة ضريبية ETA — قيد التسليم للمراجعة المالية', '2026-11-30'),
('inv-techno-5355', 'sup-techno', 'TECHNO-5355', 'M2R9D1H5...9A3N', '2026-08-19', 19385.96, 2714.04, 22100, TRUE, 'قيد التسليم', 'فاتورة تكنو ستورز الدقي #5355 (لابتوب Dell)', 'فاتورة ضريبية ETA — قيد التسليم للمراجعة المالية', '2026-11-30'),
('inv-tiba-0076', 'sup-tiba', 'TIBA-0076', NULL, '2026-09-02', 32500, 0, 32500, FALSE, 'قيد التسليم', 'فاتورة طيبة رنين الفسطاط #0076 (تجهيزات المقر)', 'قيد التسليم للمراجعة المالية والتحقق من المرفق الضريبي', '2026-11-30'),
('inv-menshawy-1096', 'sup-menshawy', 'MNS-001096', NULL, '2026-09-14', 8510, 0, 8510, FALSE, 'قيد التسليم', 'إذن المنشاوي #001096 (قيد المراجعة — القرار الملغى q-024)', 'قرار q-024 ملغى بعبارة معلومة خاطئة — يُترك قيد التسليم ولا يُحذف إلا بتأكيد صاحب المشروع', '2026-11-30'),
('inv-vodafone-5g', 'sup-vodafone', 'VF-SAQR-5G', NULL, '2026-09-18', 12800, 0, 12800, FALSE, 'قيد التسليم', 'توريد راوتر فودافون 5G صقر قريش', 'قيد التسليم للمراجعة المالية', '2026-11-30'),
('inv-we-l3vpn', 'sup-we', 'WE-PO-6078927', NULL, '2026-09-29', 315789.47, 44210.53, 360000, TRUE, 'قيد التسليم', 'أمر شراء WE الفايبر وربط L3VPN (#6078927)', 'عقد فايبر سنوي بأقساط ربع سنوية (90,000 ج.م/ربع) — الاستحقاق الفعلي مرتبط بالتفعيل (#25) — قيد التسليم للمالية', '2026-11-30'),
('inv-we-cloud-waf', 'sup-we', 'WE-PO-6078933', NULL, '2026-09-29', 708329.82, 99166.18, 807496, TRUE, 'قيد التسليم', 'أمر شراء WE سحابة 4B + F5 WAF (#6078933)', 'عقد سحابي سنوي بأقساط ربع سنوية (201,874 ج.م/ربع) — الاستحقاق الفعلي مرتبط بالتفعيل (#25) — قيد التسليم للمالية', '2026-11-30')
ON CONFLICT (id) DO UPDATE SET
  supplier_id = EXCLUDED.supplier_id,
  invoice_no = EXCLUDED.invoice_no,
  eta_uuid = EXCLUDED.eta_uuid,
  issue_date = EXCLUDED.issue_date,
  subtotal = EXCLUDED.subtotal,
  vat = EXCLUDED.vat,
  total = EXCLUDED.total,
  is_tax_invoice = EXCLUDED.is_tax_invoice,
  delivery_status = 'قيد التسليم',
  title = EXCLUDED.title,
  notes = EXCLUDED.notes,
  last_verified_at = EXCLUDED.last_verified_at;

-- 27. Payment Schedule (WE Fiber & Cloud — Unscheduled activation dates)
INSERT INTO public.payment_schedule (id, vendor, reference, title, installment_amount, cycle, due_date, status, notes)
VALUES
('ps-we-fiber', 'المصرية للاتصالات WE', 'PO #6078927', 'عقد WE: فايبر المقر + 6 فروع (قسط ربع سنوي)', 90000, 'ربع سنوي', NULL, 'مجدول', 'أمر شراء 29/9/2026 — تاريخ الاستحقاق يُحسب من التفعيل الفعلي بعد مراجعة هاني (قرار #25)'),
('ps-we-cloud', 'المصرية للاتصالات WE', 'PO #6078933', 'عقد WE: سحابة 4B (3 خوادم + F5 WAF + 7 SSL VPN) (قسط ربع سنوي)', 201874, 'ربع سنوي', NULL, 'مجدول', 'أمر شراء 29/9/2026 — تاريخ الاستحقاق يُحسب من التفعيل الفعلي بعد مراجعة هاني (قرار #25)')
ON CONFLICT (id) DO UPDATE SET
  vendor = EXCLUDED.vendor,
  reference = EXCLUDED.reference,
  title = EXCLUDED.title,
  installment_amount = EXCLUDED.installment_amount,
  cycle = EXCLUDED.cycle,
  status = EXCLUDED.status,
  notes = EXCLUDED.notes;

-- 28. SLA Agreements
INSERT INTO public.sla_agreements (id, provider_name, service_name, uptime_target_pct, response_target_minutes, penalty_clause, contract_ref, notes)
VALUES
('sla-we-cloud', 'المصرية للاتصالات WE', 'سحابة 4B الإنتاجية + ربط الفايبر', NULL, NULL, NULL, 'PO #6078933 / #6078927', 'تُملأ نسب التوفر والاستجابة بعد استلام ملحق SLA الرسمي من WE ومراجعة هاني'),
('sla-qeema-dev', 'قيمة تك', 'استلام ودعم الكود البرمجي لتطبيق 4B (Acceptance SLA)', NULL, NULL, 'مربوط بقرار #36: Git Commit + Clean Build + فحص أمان + محضر استلام فني', 'عقد 4B الموحد (M1–M5)', 'شروط الاستلام معتمدة؛ مدة الاستجابة للأخطاء الحرجة تُثبت في ملحق الصيانة قبل الإطلاق')
ON CONFLICT (id) DO UPDATE SET
  provider_name = EXCLUDED.provider_name,
  service_name = EXCLUDED.service_name,
  penalty_clause = EXCLUDED.penalty_clause,
  contract_ref = EXCLUDED.contract_ref,
  notes = EXCLUDED.notes;

-- 29. Backup Jobs (Preserve last_run_at & last_status if updated in production)
INSERT INTO public.backup_jobs (id, job_name, target_system, schedule_cron, retention_days, last_run_at, last_status, storage_location, notes)
VALUES
('bkp-4b-pg', '4B-Cloud-DB (PostgreSQL + PostGIS)', 'سحابة WE — قاعدة بيانات 4B الإنتاجية', 'يومي 03:00 ص', 30, NULL, 'never_run', 'سيرفر النسخ المحلي / S3 مشفر', 'قرار #13: نسخة يومية إلزامية + تجربة استعادة دورية قبل البيتا'),
('bkp-proxmox-z440', 'Proxmox-Z440 Snapshots', 'عقدة Proxmox / أجهزة المقر VM', 'ليلي + أسبوعي إضافي', 14, NULL, 'never_run', 'خزنة النسخ الاحتياطي الليلي Z440', 'لقطات استعادة كاملة للبيئات والخدمات الداخلية'),
('bkp-supabase-crm', 'Supabase NOUB CRM Export', 'قاعدة بيانات NOUB CRM وdecisions_log', 'يومي', 90, NULL, 'never_run', 'أرشيف الإدارة الهندسية (Excel + CSV)', 'نسخة يومية من الجداول الحيوية وسجل القرارات والأسئلة')
ON CONFLICT (id) DO NOTHING;

-- 30. Master Registry (450 items — Preserving verified / verified_by / verified_at)
INSERT INTO public.master_registry (id, category, kind, title, owners, status, verified, verified_by, verified_at)
VALUES
(1, 'القيادة العليا', 'معلومة تأسيسية', 'فهد هو المالك الاستراتيجي وصاحب الشركة كلها والمستثمر الرئيسي لكافة مشروعات المنظومة', 'فهد', 'معتمد ومستمر', FALSE, '', NULL),
(2, 'القيادة العليا', 'معلومة قيادية', 'عماد يشغل دور المستشار التقني الأول والخبير الاستراتيجي لمدة ثلاثة أشهر لتأسيس المقر والربط الحكومي والسحابي', 'عماد', 'ساري ومستمر', FALSE, '', NULL),
(3, 'القيادة العليا', 'معلومة قيادية', 'سامح ياسين يتولى رئاسة قطاع التكنولوجيا والاتصالات والقيادة الهندسية والميدانية اليومية لكافة المحاور', 'سامح ياسين', 'ساري ومستمر', FALSE, '', NULL),
(4, 'القيادة العليا', 'مهمة مشتركة', 'اتفاق الشراكة الاستشارية لتأسيس مقر المعادي وربط البنية التحتية بالجهات الحكومية والسحابية خلال خطة الثلاثة أشهر', 'عماد وسامح ياسين', 'جاري', FALSE, '', NULL),
(5, 'القيادة العليا', 'معلومة قيادية', 'هاني يتولى الإدارة المالية وحسابات البنوك وبوابة فوري وتسويات الكباتن واشتراكات الشركات والمقر', 'هاني', 'ساري ومستمر', FALSE, '', NULL),
(7, 'القيادة العليا', 'معلومة قيادية', 'قيادة غرفة عمليات النقل الذكي لتطبيق فور بي بواسطة عمرو وموفق بخبرة تتجاوز عشر سنوات من شركات أوبر وكريم', 'عمرو وموفق', 'ساري ومستمر', FALSE, '', NULL),
(11, 'القيادة العليا', 'معلومة فريق', 'أحمد عبيد يعمل كمساعد تقني ومهندس برمجيات بخبرة خمس سنوات للمتابعة الفنية والدعم الهندسي المباشر', 'أحمد عبيد وسامح ياسين', 'ساري', FALSE, '', NULL),
(12, 'القيادة العليا', 'معلومة قانونية', 'محمد مصطفى المستشار القانوني والمستشار القانوني المسؤول عن ملفات التراخيص والنزاعات والعقود والشركات', 'محمد مصطفى', 'ساري ومستمر', FALSE, '', NULL),
(13, 'القيادة العليا', 'مهمة مستقبلية', 'خطة توظيف مهندسين اثنين جديدين في تخصصات هندسة البرمجيات وأمن المعلومات لرفع كفاءة التشغيل الداخلي', 'عماد وسامح ياسين وفهد', 'تحت التوظيف', FALSE, '', NULL),
(14, 'القيادة العليا', 'معلومة فريق', 'فريق خدمة العملاء والكول سنتر المكون من خمسة موظفين للرد على الركاب والكباتن ومتابعة الرحلات', 'عمرو وموفق وفريق الكول سنتر الخماسي', 'جاري التسكين', FALSE, '', NULL),
(15, 'القيادة العليا', 'معلومة فريق', 'تعيين محلل بيانات وتقارير متخصص لاستخراج الخرائط الحرارية ومعدلات الإكمال والقبول يومياً', 'عمرو وموفق ومحلل البيانات', 'جاري التسكين', FALSE, '', NULL),
(17, 'القيادة العليا', 'فكرة ومعلومة', 'تقييم القدرات التشغيلية والإنتاجية للقيادات والفرق بالنسب المئوية داخل محاكاة القوى العاملة بالمقر', 'عماد وسامح ياسين والفريق', 'مكتمل التوثيق', FALSE, '', NULL),
(18, 'القيادة العليا', 'مهمة مشتركة', 'مرافقة ومراجعة القرارات الاستثمارية الكبرى والمشتريات التقنية بين المالك والإدارة التقنية والمالية', 'فهد وهاني وعماد وسامح ياسين', 'مستمر', FALSE, '', NULL),
(33, 'تطبيق فور بي للركاب', 'معلومة مشروع', 'تطبيق فور بي للركاب يمثل البرنامج الأول الرئيسي والمستهدف للإطلاق التجريبي السريع في مصر', 'سامح ياسين وعمرو وموفق', 'نشط بالتشغيل', FALSE, '', NULL),
(34, 'تطبيق فور بي للركاب', 'مهمة فردية', 'التحقق من النسخة التجريبية رقم واحد فاصلة أربعة فاصلة اثنان بحجم أربعة وثلاثين فاصلة ثمانية ميجابايت', 'سامح ياسين', 'تم الفحص', FALSE, '', NULL),
(35, 'تطبيق فور بي للركاب', 'مهمة فردية', 'تسجيل رقم الحزمة البرمجية الرسمي لتطبيق فور بي للركاب لضمان توافقه مع المتاجر وشهادات التوقيع', 'سامح ياسين', 'موثق', FALSE, '', NULL),
(36, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'مراجعة نموذج تسجيل الدخول عبر رقم الهاتف مع كود الدولة المصري الافتراضي والتحقق عبر الرسائل القصيرة', 'سامح ياسين والمطور البرمجي', 'جاري', FALSE, '', NULL),
(37, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'إلزام المطور بوضع مؤقت انتظار ستين ثانية قبل إعادة إرسال رسالة التحقق لمنع استنزاف رصيد برودنت', 'سامح ياسين والمطور البرمجي', 'مطلوب تنفيذ', FALSE, '', NULL),
(38, 'تطبيق فور بي للركاب', 'معلومة منتج', 'تفعيل رادار الخريطة المركزي لعرض الكباتن المتحركين حسب الفئات من سيارات عادية وسكوتر وفئة كبار الشخصيات', 'عمرو وموفق والمطور البرمجي', 'قيد الاختبار', FALSE, '', NULL),
(39, 'تطبيق فور بي للركاب', 'معلومة منتج', 'نظام المزايدة الحية الذي يتيح للراكب اقتراح أجرة مبدئية واستقبال عروض مضادة من الكباتن القريبين', 'عمرو وموفق والمطور البرمجي', 'قيد الاختبار', FALSE, '', NULL),
(40, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'معالجة ثغرة انقطاع إنترنت الكابتن أثناء المزايدة بانتهاء صلاحية العرض تلقائياً خلال خمس عشرة ثانية لمنع تعليق الطلب', 'سامح ياسين والمطور البرمجي', 'مطلوب إصلاح', FALSE, '', NULL),
(41, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'ضبط دورة حالات الرحلة الست من البحث ثم القبول ثم في الطريق ثم الوصول ثم بدء الرحلة ثم الانتهاء والسداد', 'سامح ياسين وعمرو وموفق والمطور', 'قيد المراجعة', FALSE, '', NULL),
(42, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'إلزام إدارة آلة حالات الرحلة بالكامل من خلال الخادم المركزي وليس التطبيق لمنع التلاعب بالوصول أو الإلغاء', 'سامح ياسين والمطور البرمجي', 'ثغرة حرجة', FALSE, '', NULL),
(43, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'التحقق من حساب الأجرة الأساسية والكيلومترات ورسوم الانتظار والخصومات الترويجية داخل فاتورة الرحلة بدقة', 'هاني وعمرو وموفق والمطور', 'مطلوب اختبار', FALSE, '', NULL),
(44, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'تفعيل زر الطوارئ السريع داخل التطبيق مع مشاركة مسار الرحلة المشفر حياً مع غرفة العمليات وجهات الاتصال', 'موفق وفريق الكول سنتر والمطور', 'مطلوب تفعيل', FALSE, '', NULL),
(45, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'مراجعة سلوك التطبيق عند تأخر خدمة تحويل الإحداثيات لعناوين وحفظ الإحداثيات الخام كبديل مؤقت دون تعطل الطلب', 'سامح ياسين والمطور البرمجي', 'سؤال للمطور', FALSE, '', NULL),
(46, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'ضبط اتجاه أرقام الهواتف ولوحات السيارات من اليسار لليمين داخل الواجهات العربية حتى لا تنعكس الأرقام', 'سامح ياسين والمطور البرمجي', 'مطلوب تعديل', FALSE, '', NULL),
(47, 'تطبيق فور بي للركاب', 'مهمة فردية', 'مراجعة تصميمات فيجما الخاصة بتطبيق فور بي للركاب والمكتملة بنسبة خمسة وتسعين في المائة', 'سامح ياسين', 'تم التدقيق', FALSE, '', NULL),
(48, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'ربط لوحة التحكم الإدارية لتطبيق فور بي بالعمليات اليومية في مقر المعادي لمتابعة الطلبات والكباتن', 'سامح ياسين وعمرو وموفق ومحلل البيانات', 'قيد التجهيز', FALSE, '', NULL),
(49, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'استيراد وبناء قاعدة البيانات الجغرافية لتسريع حساب المسافات وأقرب الكباتن حول نقطة الراكب', 'عماد وسامح ياسين والمطور', 'جاري المراجعة', FALSE, '', NULL),
(50, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'اختبار سيناريوهات الرحلات الميدانية الكاملة عبر فريق التشغيل ومطابقة الحجز والقبول والخصم النقدي والإلكتروني', 'عمرو وموفق وفريق الكول سنتر', 'جاري', FALSE, '', NULL),
(51, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'إدارة حوافز الكباتن ومعدلات الإلغاء والتسعير الديناميكي في ساعات الذروة داخل القاهرة والمحافظات', 'عمرو وموفق وهاني', 'مستمر', FALSE, '', NULL),
(52, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'حل النزاعات الحرجة بين الركاب والكباتن ومراجعة بلاغات المفقودات والفواتير اليومية', 'موفق وفريق خدمة العملاء', 'مستمر', FALSE, '', NULL),
(53, 'تطبيق فور بي للركاب', 'مهمة مشتركة', 'استخراج الخرائط الحرارية لمناطق الطلب المرتفع والعرض الضعيف وتوجيه الكباتن نحوها يومياً', 'محلل البيانات وعمرو وموفق', 'قيد التأسيس', FALSE, '', NULL),
(54, 'تطبيق فور بي للركاب', 'قرار هندسي', 'ضبط وتيرة إرسال الموقع الجغرافي الحي من هاتف الكابتن كل ثلاث إلى خمس ثوانٍ أو ديناميكياً حسب الحركة', 'سامح ياسين وعمرو وموفق', 'مقترح تقني', FALSE, '', NULL),
(55, 'تطبيق كابتن مشاوير', 'مهمة مشتركة', 'متابعة بناء وتطوير تطبيق كابتن مشاوير الخاص بالسائقين والمنفصل عن تطبيق الركاب', 'سامح ياسين وعمرو وموفق والمطور', 'قيد التطوير', FALSE, '', NULL),
(56, 'تطبيق كابتن مشاوير', 'مهمة مشتركة', 'معالجة مشكلات تحميل المستندات والصور الشخصية والمركبة لدى الكابتن وتوفير مسار رفع آمن ومستقر', 'سامح ياسين والمطور البرمجي', 'قيد الإصلاح', FALSE, '', NULL),
(57, 'تطبيق كابتن مشاوير', 'مهمة مشتركة', 'مراجعة محفظة الكابتن ودورة سحب الأرباح إلكترونياً وتسويتها مع الإدارة المالية وبوابة فوري', 'هاني وعمرو وموفق', 'قيد التجهيز', FALSE, '', NULL),
(58, 'تطبيق كابتن مشاوير', 'فكرة ومهمة', 'إتاحة الاتصال الهاتفي أو الصوتي مع الكابتن دون كشف الأرقام الشخصية إلا في نطاق الخصوصية المعتمد', 'عمرو وموفق والمطور', 'مقترح', FALSE, '', NULL),
(59, 'تطبيق كابتن مشاوير', 'فكرة ومهمة', 'إضافة التحقق المحلي من مطابقة وجه الكابتن قبل بدء الوردية لمنع تبادل الحسابات والاحتيال', 'سامح ياسين وعمرو وموفق', 'فكرة تقنية', FALSE, '', NULL),
(60, 'تطبيق كابتن مشاوير', 'مهمة مشتركة', 'توثيق آلية استقبال بلاغات الكباتن من خلال قسم الكول سنتر المخصص على أجهزة المكتب بالمعادي', 'موفق وعمرو وفريق خدمة العملاء', 'قيد الإعداد', FALSE, '', NULL),
(61, 'شركة قيمة تك وخطة التنفيذ', 'معلومة تعاقدية', 'وجود تعاقد تطوير برمجي رئيسي مع شركة قيمة تك أو فاليوتيك لبناء وتطوير التطبيقات واللوحات الإدارية', 'فهد وسامح ياسين وشركة قيمة تك', 'قيد المراجعة والضبط', FALSE, '', NULL),
(62, 'شركة قيمة تك وخطة التنفيذ', 'معلومة أزمة', 'نشوب خلافات تأخير في التسليم وعدم استلام الشفرة المصدرية الكاملة في مواعيدها مما استدعى تدخل الحوكمة القانونية', 'سامح ياسين وفهد والمحامي', 'جاري المعالجة', FALSE, '', NULL),
(63, 'شركة قيمة تك وخطة التنفيذ', 'مهمة مشتركة', 'إعداد خطة تنفيذ صارمة مدتها سبعة أسابيع مقسمة إلى خمس مراحل لضبط استلام الأعمال من قيمة تك', 'سامح ياسين وشركة قيمة تك', 'معتمدة كخطة عمل', FALSE, '', NULL),
(64, 'شركة قيمة تك وخطة التنفيذ', 'مهمة مشتركة', 'المرحلة الأولى الأسبوع الأول وتشمل فحص الشفرة المصدرية وتسليم المستودعات وهيكل قاعدة البيانات بالكامل', 'سامح ياسين وشركة قيمة تك', 'مرحلة ١', FALSE, '', NULL),
(65, 'شركة قيمة تك وخطة التنفيذ', 'مهمة مشتركة', 'المرحلة الثانية الأسبوع الثاني وتشمل إغلاق الثغرات القاتلة وربط بوابة الرسائل المحلية والخرائط والتخزين المشفر', 'سامح ياسين وشركة قيمة تك', 'مرحلة ٢', FALSE, '', NULL),
(66, 'شركة قيمة تك وخطة التنفيذ', 'مهمة مشتركة', 'المرحلة الثالثة الأسبوع الثالث والرابع وتشمل تسليم تطبيق فور بي والاختبارات الميدانية وبوابة الدفع فوري', 'سامح ياسين وعمرو وموفق وقيمة تك', 'مرحلة ٣', FALSE, '', NULL),
(67, 'شركة قيمة تك وخطة التنفيذ', 'مهمة مشتركة', 'المرحلة الرابعة الأسبوع الخامس والسادس وتشمل تسليم منظومة وكالة ولوحات المكاتب وإصلاح ملاحظات الاختبار', 'سامح ياسين وقيمة تك', 'مرحلة ٤', FALSE, '', NULL),
(68, 'شركة قيمة تك وخطة التنفيذ', 'مهمة مشتركة', 'المرحلة الخامسة الأسبوع السابع وتشمل الإطلاق التجاري واستكمال تطبيق داره وشهادات المنشأ وتسوية المستحقات', 'سامح ياسين وهاني وقيمة تك', 'مرحلة ٥', FALSE, '', NULL),
(69, 'شركة قيمة تك وخطة التنفيذ', 'قرار وتساؤل', 'مناقشة بديل تقليص الخطة من سبعة أسابيع إلى خمسة أسابيع مع تقييم مخاطر الضغط على الجودة والأمان', 'عماد وسامح ياسين', 'قيد التقييم', FALSE, '', NULL),
(70, 'شركة قيمة تك وخطة التنفيذ', 'قرار حوكمة', 'ربط صرف أي دفعة مالية جديدة لشركة قيمة تك باستلام الشفرة المصدرية القابلة للتشغيل محلياً بالكامل', 'فهد وهاني وسامح ياسين', 'معتمد', FALSE, '', NULL),
(71, 'شركة قيمة تك وخطة التنفيذ', 'مهمة مشتركة', 'متابعة قائمة العشرين مهمة برمجية المفتوحة مع المطور وتقسيمها لأولويات أسبوعية ويومية واضحة', 'سامح ياسين والمطور البرمجي', 'جاري المتابعة', FALSE, '', NULL),
(72, 'شركة قيمة تك وخطة التنفيذ', 'مهمة مشتركة', 'طلب تسليم شهادات المنشأ والملكية البرمجية المختومة من قيمة تك لإتمام تسجيل النطاقات المصرية الرسمية', 'سامح ياسين وشركة قيمة تك', 'مطلوب تسليم', FALSE, '', NULL),
(73, 'شركة قيمة تك وخطة التنفيذ', 'قرار قانوني', 'دراسة الخيار القانوني بين توجيه إنذار رسمي على يد محضر لشركة قيمة تك أو توقيع ملحق تسوية وجدولة', 'محمد مصطفى وفهد وسامح ياسين', 'قيد الحسم', FALSE, '', NULL),
(74, 'منظومة وكالة', 'معلومة مشروع', 'تطبيق ومنصة وكالة لإدارة المكاتب الفرعية وشركات الشحن والأسطول الإقليمي بالمحافظات', 'سامح ياسين والمطور', 'قيد الاستكمال', FALSE, '', NULL),
(75, 'منظومة وكالة', 'مهمة فردية', 'استلام حزمة تثبيت تطبيق وكالة التجريبية ومراجعتها مع تصميمات فيجما المكتملة بنسبة ثمانين في المائة', 'سامح ياسين', 'تم الاستلام المبدئي', FALSE, '', NULL),
(76, 'منظومة وكالة', 'مهمة فردية', 'مراجعة سامح ياسين لتدقيق لوحة تحكم وكالة وأرشفتها وتطبيق التوصيات الأمنية عليها', 'سامح ياسين', 'جاري الأرشفة والتنفيذ', FALSE, '', NULL),
(77, 'منظومة وكالة', 'مهمة مشتركة', 'مراجعة شاشات تسجيل الوكلاء المحليين ورفع السجلات التجارية وبطاقة هوية مدير المكتب داخل وكالة', 'سامح ياسين والمطور', 'قيد المراجعة', FALSE, '', NULL),
(78, 'منظومة وكالة', 'مهمة مشتركة', 'ضبط آلية ربط الكباتن بالمكتب الفرعي عبر كود ترويجي أو كود وكالة فريد لتوزيع العمولات تلقائياً', 'هاني وعمرو وموفق والمطور', 'مطلوب التحقق', FALSE, '', NULL),
(79, 'منظومة وكالة', 'مهمة مشتركة', 'مراجعة دفتر القيود العام ومحفظة الوكيل وكشف الحساب اليومي والأسبوعي لصافي أرباح المكتب', 'هاني والمطور', 'قيد الفحص', FALSE, '', NULL),
(80, 'منظومة وكالة', 'مهمة مشتركة', 'تأمين واستلام ملفات ومفاتيح التوقيع الرقمية لتطبيق وكالة لحماية إمكانية رفع التحديثات للمتاجر مستقبلاً', 'سامح ياسين وشركة قيمة تك', 'أولوية قصوى', FALSE, '', NULL),
(81, 'منظومة وكالة', 'مهمة فردية', 'تأسيس مسار رسائل التحقق الدولي لتطبيق وكالة عبر قناة تويليو بشكل مستقل عن بوابة تطبيق فور بي', 'سامح ياسين', 'جاري التجهيز', FALSE, '', NULL),
(82, 'منظومة وكالة', 'مهمة مشتركة', 'ربط وحماية مسار تسجيل النطاق الرسمي الخاص بـ وكالة تحت نطاقات مصر الرسمية عبر السجل التجاري', 'سامح ياسين ومحمد الحلو', 'قيد التجهيز', FALSE, '', NULL),
(83, 'تطبيق داره والسوبر آب', 'معلومة مشروع', 'تطبيق داره الشامل السوبر آب الخاص بالخدمات المتعددة وتوصيل الطرود والشحن التجاري', 'سامح ياسين وفهد', 'مرحلة تطوير', FALSE, '', NULL),
(84, 'تطبيق داره والسوبر آب', 'مهمة فردية', 'مراجعة تصميمات فيجما لتطبيق داره والتي وصلت إلى نسبة سبعين في المائة من الاكتمال', 'سامح ياسين', 'تم التدقيق', FALSE, '', NULL),
(85, 'تطبيق داره والسوبر آب', 'معلومة منتج', 'تغطية المسارات الثلاثة داخل داره وهي الطرود السريعة بنفس اليوم والشحن بين المحافظات وتوصيل المتاجر الإلكترونية', 'سامح ياسين والمطور', 'مخطط بالتصميم', FALSE, '', NULL),
(86, 'تطبيق داره والسوبر آب', 'مهمة مشتركة', 'تطوير منظومة البوليصة الرقمية والباركود الفريد لكل شحنة ومراحل المسح الثلاث عند الاستلام والفرز والتسليم', 'سامح ياسين والمطور', 'قيد البناء', FALSE, '', NULL),
(87, 'تطبيق داره والسوبر آب', 'قرار تشغيلي', 'حسم التساؤل التقني حول الاعتماد على مسح الباركود بكاميرا الهاتف مجاناً أم شراء أجهزة مسح ليزرية لمندوبي داره', 'سامح ياسين وفهد', 'قيد الدراسة', FALSE, '', NULL),
(88, 'تطبيق داره والسوبر آب', 'مهمة مشتركة', 'بناء محفظة التحصيل مقابل الاستلام النقدي داخل تطبيق داره لضمان توريد مبالغ التجار بدقة', 'هاني والمطور', 'مطلوب تطوير', FALSE, '', NULL),
(89, 'تطبيق داره والسوبر آب', 'فكرة مستقبلية', 'مشروع داره لندن كفكرة توسعية مستقبلية لإطلاق نموذج الخدمات السوبر آب في المملكة المتحدة وأوروبا', 'فهد وسامح ياسين', 'فكرة مستقبلية مؤجلة', FALSE, '', NULL),
(91, 'التدقيق الأمني والبرمجي', 'مهمة تدقيق', 'اكتشاف ثغرة قاتلة تتعلق بتحديد الأسعار والخصومات أو تغير حالة الرحلة من جانب التطبيق دون تحقق الخادم', 'سامح ياسين', 'مرصودة ومطلوب إغلاقها', FALSE, '', NULL),
(92, 'التدقيق الأمني والبرمجي', 'مهمة تدقيق', 'اكتشاف غياب أو ضعف الحماية المزدوجة على إشعارات الدفع الفورية من بوابات السداد مما قد يسمح بتزوير الشحن', 'سامح ياسين والمطور', 'مطلوب تأمين فوري', FALSE, '', NULL),
(93, 'التدقيق الأمني والبرمجي', 'مهمة مشتركة', 'إلزام المطور بإغلاق الروابط المكشوفة لصور رخص الكباتن وبطاقات الرقم القومي واستبدالها بروابط مؤقتة مشفرة', 'سامح ياسين والمطور', 'ثغرة حرجة', FALSE, '', NULL),
(94, 'التدقيق الأمني والبرمجي', 'مهمة مشتركة', 'مراجعة حماية بوابات الإدخال ومحاولات استنزاف رسائل التحقق ومنع الهجمات الآلية وتكرار الإرسال', 'عماد وسامح ياسين والمطور', 'مطلوب فحص', FALSE, '', NULL),
(95, 'التدقيق الأمني والبرمجي', 'مهمة مشتركة', 'وضع خطة اختبارات التحمل والضغط لمحاكاة آلاف الطلبات المتزامنة قبل الإطلاق الرسمي', 'عماد وسامح ياسين والمطور', 'مخططة', FALSE, '', NULL),
(97, 'التراخيص والحوكمة الحكومية', 'مهمة منفذة', 'تقديم خطاب رسمي لجهاز تنظيم النقل البري الداخلي والدولي برئاسة ضياء الدين مصطفى يوسف بتاريخ أربعة وعشرين مايو ألفين وستة وعشرين', 'عماد وسامح ياسين والمحامي', 'تم التقديم', FALSE, '', NULL),
(98, 'التراخيص والحوكمة الحكومية', 'مهمة مشتركة', 'استكمال إجراءات الامتثال لقانون النقل الذكي رقم سبعة وثمانين لسنة ألفين وثمانية عشر وقرار رئيس الوزراء ألفين ومائة وثمانين لسنة ألفين وتسعة عشر', 'عماد وسامح ياسين والمحامي', 'جاري الاستكمال', FALSE, '', NULL),
(99, 'التراخيص والحوكمة الحكومية', 'مهمة مشتركة', 'تأسيس الربط الإلكتروني المشفر المباشر بين خوادم الشركة ومنصة جهاز تنظيم النقل البري للمراقبة والتتبع القانوني', 'عماد وسامح ياسين وفريق المصرية للاتصالات', 'مخطط مع الاستضافة', FALSE, '', NULL),
(100, 'التراخيص والحوكمة الحكومية', 'مهمة مشتركة', 'تفعيل ملف تسجيل التطبيقات والشفرة المصدرية في هيئة تنمية صناعة تكنولوجيا المعلومات لحماية الملكية الفكرية', 'محمد مصطفى وسامح ياسين', 'قيد التجهيز', FALSE, '', NULL),
(101, 'التراخيص والحوكمة الحكومية', 'مهمة مشتركة', 'استغلال إثبات تاريخ الشهر العقاري أو توثيق العقود والأصول البرمجية ضمن الحزمة القانونية الواقية للشركة', 'محمد مصطفى وسامح ياسين', 'ضمن خطة المحامي', FALSE, '', NULL),
(102, 'التراخيص والحوكمة الحكومية', 'مهمة مشتركة', 'متابعة استخراج وتحديث رقم الترقيم التجاري الدولي دانس المطلوب لإطلاق حسابات الشركة على متجري أبل وجوجل', 'سامح ياسين والشؤون القانونية وإدارة الحسابات', 'جاري المتابعة حتى أكتوبر', FALSE, '', NULL),
(103, 'التراخيص والحوكمة الحكومية', 'مهمة فردية', 'متابعة الطعن وإعادة تقديم طلبات القبول في متجري جوجل بلاي وأبل آب ستور بعد استيفاء الهوية المؤسسية', 'سامح ياسين', 'قيد المتابعة', FALSE, '', NULL),
(104, 'التراخيص والحوكمة الحكومية', 'مهمة مشتركة', 'تفعيل التوافق التنظيمي مع الجهاز القومي لتنظيم الاتصالات بشأن تسجيل النطاقات الرسمية وإثبات النشاط', 'عماد وسامح ياسين', 'مستمر', FALSE, '', NULL),
(105, 'المصرية للاتصالات والاستضافة', 'معلومة تاريخية', 'بدء المفاوضات والتقدير المبدئي لاستضافة المصرية للاتصالات بسعر تقديري ثمانية آلاف وخمسمائة جنيه شهرياً قبل العرض التفصيلي', 'عماد وسامح ياسين', 'مرحلة أولى سابقة', FALSE, '', NULL),
(106, 'المصرية للاتصالات والاستضافة', 'قرار وتعديل', 'طلب ومراجعة مسودة الاحتفاظ بالنسخ الاحتياطية لمدة مائة وثمانين يوماً ثم تعديلها ومواءمتها على ثلاثين يوماً لتخفيض التكلفة', 'عماد وسامح ياسين وفريق وي', 'تم التعديل', FALSE, '', NULL),
(107, 'المصرية للاتصالات والاستضافة', 'مهمة مشتركة', 'استلام ومراجعة العرض المالي النهائي لاستضافة تطبيق فور بي السحابية وتأمينها بقيمة ثمانمائة وسبعة آلاف وأربعمائة وستة وتسعين جنيهاً سنوياً', 'عماد وسامح ياسين ومهندسو وي', 'تم التوافق والتوقيع المبدئي', FALSE, '', NULL),
(108, 'المصرية للاتصالات والاستضافة', 'معلومة مالية', 'تفصيل سداد الاستضافة السحابية بقيمة ربع سنوية تبلغ مائتين وواحداً ألفاً وثمانمائة وأربعة وسبعين جنيهاً كل ثلاثة أشهر', 'هاني وسامح ياسين', 'معتمد بالعرض', FALSE, '', NULL),
(109, 'المصرية للاتصالات والاستضافة', 'معلومة أصل', 'البند الأول بالاستضافة السحابية وهو خادم افتراضي للتطبيقات بتكلفة سنوية ثلاثة وتسعين ألفاً ومائتين وثمانية جنيهات', 'عماد وسامح ياسين وفريق وي', 'مشمول بالعقد', FALSE, '', NULL),
(110, 'المصرية للاتصالات والاستضافة', 'معلومة أصل', 'البند الثاني بالاستضافة السحابية وهو خادم افتراضي لقواعد البيانات بتكلفة سنوية ثلاثة وتسعين ألفاً ومائتين وثمانية جنيهات', 'عماد وسامح ياسين وفريق وي', 'مشمول بالعقد', FALSE, '', NULL),
(111, 'المصرية للاتصالات والاستضافة', 'معلومة أصل', 'البند الثالث بالاستضافة السحابية وهو خادم افتراضي للذاكرة السريعة الكاش بتكلفة ستة وأربعين ألفاً وستمائة وأربعة جنيهات سنوياً', 'عماد وسامح ياسين وفريق وي', 'مشمول بالعقد', FALSE, '', NULL),
(112, 'المصرية للاتصالات والاستضافة', 'معلومة أصل', 'البند الرابع بالاستضافة السحابية وهو باقة إنترنت بسعة عشرين ميجابايت بتكلفة مائة وستة وثلاثين ألف جنيه سنوياً', 'عماد وسامح ياسين وفريق وي', 'مشمول بالعقد', FALSE, '', NULL),
(113, 'المصرية للاتصالات والاستضافة', 'معلومة أصل', 'البند الخامس بالاستضافة السحابية وهو جدار حماية التطبيقات المتقدم بتكلفة مائتين وعشرين ألف جنيه سنوياً', 'عماد وسامح ياسين وفريق وي', 'مشمول بالعقد', FALSE, '', NULL),
(114, 'المصرية للاتصالات والاستضافة', 'معلومة أصل', 'البند السادس بالاستضافة السحابية وهو سبع رخص اتصال آمن للموظفين بتكلفة اثنين وستين ألفاً وسبعمائة وستة جنيهات سنوياً', 'عماد وسامح ياسين وفريق وي', 'مشمول بالعقد', FALSE, '', NULL),
(115, 'المصرية للاتصالات والاستضافة', 'معلومة أصل', 'البند السابع بالاستضافة السحابية وهو النسخ الاحتياطي لخادم الذاكرة وخادم قاعدة البيانات بإجمالي مائة وخمسة وخمسين ألفاً وسبعمائة وسبعين جنيهاً سنوياً', 'عماد وسامح ياسين وفريق وي', 'مشمول بالعقد', FALSE, '', NULL),
(116, 'المصرية للاتصالات والاستضافة', 'مهمة مشتركة', 'توقيع أمر الشراء الخاص بربط شبكة الألياف الضوئية والربط الخاص للشبكة المعزولة بقيمة ثلاثمائة وستين ألف جنيه سنوياً', 'فهد وهاني وعماد وسامح ياسين', 'تم توقيع الطلب', FALSE, '', NULL),
(117, 'المصرية للاتصالات والاستضافة', 'معلومة مالية', 'تفصيل شبكة الربط بقيمة تسعين ألف جنيه كل ربع سنة تشمل خطاً رئيسياً أربعة وعشرين ميجا للمقر وستة خطوط بالمحافظات', 'هاني وفريق وي', 'جاري التركيب', FALSE, '', NULL),
(118, 'المصرية للاتصالات والاستضافة', 'معلومة توسعية', 'تخصيص ستة خطوط ربط للمحافظات بسعة أربعة ميجابايت لكل فرع بتكلفة ستين ألف جنيه سنوياً للفرع الواحد', 'عماد وسامح ياسين وفهد', 'مشمول بالأمر', FALSE, '', NULL),
(119, 'المصرية للاتصالات والاستضافة', 'معلومة مالية إجمالية', 'جمع إجمالي التزامات عقود المصرية للاتصالات السنوية البالغة مليوناً ومائة وسبعة وستين ألفاً وأربعمائة وستة وتسعين جنيهاً سنوياً', 'هاني وفهد وسامح ياسين', 'موثق', FALSE, '', NULL),
(120, 'المصرية للاتصالات والاستضافة', 'مهمة مشتركة', 'متابعة الجدول الزمني لتنفيذ وتركيب خطوط الألياف الضوئية خلال أربعة إلى ستة أسابيع من تاريخ أمر الشراء في نهاية سبتمبر', 'عماد وسامح ياسين وأحمد محرم', 'جاري المتابعة', FALSE, '', NULL),
(121, 'المصرية للاتصالات والاستضافة', 'مهمة مشتركة', 'التنسيق المستمر مع أحمد محرم وأحمد غريب في قطاع الأعمال بالشركة المصرية للاتصالات', 'عماد وسامح ياسين وأحمد محرم وأحمد غريب', 'نشط يومياً', FALSE, '', NULL),
(122, 'المصرية للاتصالات والاستضافة', 'مهمة مشتركة', 'إرسال بريد رسمي للمهندس عماد يوثق سياسة وأذونات تثبيت البرامج وإعدادات الأمان على خوادم وي', 'عماد وسامح ياسين', 'مطلوب إرسال', FALSE, '', NULL),
(123, 'المصرية للاتصالات والاستضافة', 'فكرة ومهمة هندسية', 'بناء خطة التعافي من الكوارث لتحويل تشغيل فور بي من الخادم الأساسي إلى الخادم البديل تلقائياً بزمن استجابة أقل من خمسة ملي ثانية', 'عماد وسامح ياسين', 'قيد التصميم', FALSE, '', NULL),
(124, 'المصرية للاتصالات والاستضافة', 'مهمة مشتركة', 'مراجعة تحديثات الرابع من أكتوبر بشأن اعتماد أوامر الشراء وتثبيت التوقيتات مع ممثلي المصرية للاتصالات', 'عماد وسامح ياسين', 'تم التحديث', FALSE, '', NULL),
(125, 'المخطط المعماري لمقر المعادي', 'معلومة عقارية', 'تحديد مقر الشركة الرئيسي في منطقة المعراج بالمعادي وتوثيق مقاساته ومساراته الهندسية بالكامل', 'عماد وسامح ياسين وفهد', 'تم الاستلام', FALSE, '', NULL),
(126, 'المخطط المعماري لمقر المعادي', 'معلومة معمارية', 'تخصيص القاعة الكبرى المفتوحة بأبعاد تسعة وستين في اثني عشر متراً لاستيعاب سبعة عشر مكتباً لخدمة العملاء والتشغيل', 'سامح ياسين وعمرو وموفق', 'قيد التجهيز', FALSE, '', NULL),
(127, 'المخطط المعماري لمقر المعادي', 'معلومة معمارية', 'تخصيص الغرفة رقم واحد كمكتب إداري مزدوج أو غرفة قيادة تنفيذية مع توفير مخارج شبكة مزدوجة ومقاعد مريحة', 'سامح ياسين', 'موثق', FALSE, '', NULL),
(128, 'المخطط المعماري لمقر المعادي', 'معلومة معمارية', 'تخصيص الغرفة رقم اثنين لمكتب الإدارة المالية أو المتابعة الإدارية وتزويدها بتوصيلات شبكة سلكية مستقلة', 'هاني', 'موثق', FALSE, '', NULL),
(129, 'المخطط المعماري لمقر المعادي', 'معلومة معمارية', 'تخصيص الغرفة رقم ثلاثة لعمليات الكول سنتر أو المشرفين وتجهيزها بالكراسي المريحة وأجهزة سطح المكتب', 'عمرو وموفق', 'موثق', FALSE, '', NULL),
(130, 'المخطط المعماري لمقر المعادي', 'معلومة معمارية', 'تخصيص الغرفة رقم أربعة كمكتب مستقل لإدارة العمليات أو استضافة الاجتماعات الفنية المغلقة', 'عماد وسامح ياسين', 'موثق', FALSE, '', NULL),
(131, 'المخطط المعماري لمقر المعادي', 'مهمة وتوزيع', 'تخصيص الغرفة رقم خمسة لقيادة التكنولوجيا وتركيب طابعة الليزر الشبكية إتش بي 404 إن', 'سامح ياسين', 'جاري التجهيز', FALSE, '', NULL),
(134, 'المخطط المعماري لمقر المعادي', 'مهمة وتوزيع', 'تجهيز منطقة الاستقبال والمدخل الرئيسي بمراقبة بصرية وصوتية كاملة وتحديد نقطة الدخول بالبصمة', 'سامح ياسين وعلي (الكاميرات)', 'جاري', FALSE, '', NULL),
(135, 'المخطط المعماري لمقر المعادي', 'معلومة معمارية', 'توثيق دورتي المياه الأولى والثانية بالمخطط والتأكد من فصل أي مسارات كهربائية أو شبكية بعيداً عن مناطق الرطوبة', 'سامح ياسين', 'تم التوثيق', FALSE, '', NULL),
(136, 'المخطط المعماري لمقر المعادي', 'مهمة مشتركة', 'تجهيز غرفة السيرفرات المصفحة بأبعاد خمسة أمتار وأربعة وسبعين سنتيمتراً في متر وستة وتسعين سنتيمتراً بباب مصفح وتهوية وتبريد مستقل', 'عماد وسامح ياسين', 'قيد التجهيز', FALSE, '', NULL),
(137, 'المخطط المعماري لمقر المعادي', 'مهمة مشتركة', 'تأمين تبريد غرفة السيرفرات بتكييف مناسب ومنظم حرارة لمنع ارتفاع حرارة الخادم والمحطات والسويتش أثناء التشغيل الدائم', 'عماد وسامح ياسين', 'مطلوب تنفيذ', FALSE, '', NULL),
(138, 'المخطط المعماري لمقر المعادي', 'معلومة مشتريات', 'تثبيت سلم ألمنيوم ست درجات وأربع كراسي راتان وطاولة استراحة لخدمة أعمال الصيانة الدورية والفريق بالمقر', 'سامح ياسين', 'تم الشراء', FALSE, '', NULL),
(139, 'عتاد غرفة السيرفرات والمقر', 'مهمة منفذة', 'شراء خادم رئيسي ديل باور إيدج أر ستمائة وأربعين بمواصفات عالية للعمل كقلب البنية المحلية والنسخ الاحتياطي', 'عماد وسامح ياسين', 'تم الشراء ٢٦ سبتمبر', FALSE, '', NULL),
(140, 'عتاد غرفة السيرفرات والمقر', 'مهمة منفذة', 'شراء محطتي عمل إتش بي زد أربعمائة وأربعين للعمل كخوادم تطبيقات واختبار ومعالجة محلية عالية الأداء', 'عماد وسامح ياسين', 'تم الشراء ٢٦ سبتمبر', FALSE, '', NULL),
(141, 'عتاد غرفة السيرفرات والمقر', 'فكرة ومناقشة', 'مناقشة إضافة محطة عمل إتش بي زد أربعمائة وأربعين ثالثة أو توسيع الذاكرة لزيادة الاعتمادية عند ضغط العمل', 'عماد وسامح ياسين', 'مطروحة للمراجعة', FALSE, '', NULL),
(142, 'عتاد غرفة السيرفرات والمقر', 'معلومة عتاد', 'استخدام جهاز محمول إتش بي زد بوك فايرفلاي أربعة عشر بمعالج كور آي سفن للإدارة الهندسية المتحركة للمهندس سامح', 'سامح ياسين', 'متاح وقيد الاستخدام', FALSE, '', NULL),
(143, 'عتاد غرفة السيرفرات والمقر', 'مهمة منفذة', 'شراء كابينة راك شبكة بيرلا مقاس سبعة وعشرين وحدة بارتفاع مائة وأربعين سنتيمتراً وعمق متر لحماية كافة الأجهزة', 'سامح ياسين', 'تم الشراء ٢٩ مارس', FALSE, '', NULL),
(144, 'عتاد غرفة السيرفرات والمقر', 'مهمة مشتركة', 'شراء منظم كهرباء غير منقطع بقدرة ألف وخمسمائة فولت أمبير لحماية الراك والسيرفرات من انقطاع أو تذبذب التيار', 'عماد وسامح ياسين', 'قيد الشراء والتوريد', FALSE, '', NULL),
(145, 'عتاد غرفة السيرفرات والمقر', 'مهمة منفذة', 'شراء سويتش شبكة سيسكو كاتاليست ثلاثة آلاف وثمانمائة وخمسين ثمانية وأربعين منفذاً يدعم الطاقة عبر الشبكة بمزودي طاقة', 'عماد وسامح ياسين', 'تم الشراء ٢٨ سبتمبر', FALSE, '', NULL),
(146, 'عتاد غرفة السيرفرات والمقر', 'مهمة مشتركة', 'تنظيم وتوزيع ثمانية وأربعين منفذاً داخل الراك عبر لوحتي توزيع كابلات منظمة دون تداخل بين الشبكة والكاميرات والتليفونات', 'سامح ياسين وعماد', 'جاري', FALSE, '', NULL),
(147, 'عتاد غرفة السيرفرات والمقر', 'مهمة منفذة', 'شراء ثلاثة أجهزة كمبيوتر ديل أوبتيبليكس جيل عاشر مع ثلاث شاشات إتش بي اثنتين وعشرين بوصة بكاميرا وملحقاتها', 'سامح ياسين', 'تم الشراء ٩ يونيو', FALSE, '', NULL),
(148, 'عتاد غرفة السيرفرات والمقر', 'قرار تشغيلي', 'تخصيص جهازين من أجهزة ديل الحالية لعمرو وموفق وجهاز لمحلل البيانات في غرفة العمليات كبداية', 'سامح ياسين وعمرو وموفق', 'تم التسليم', FALSE, '', NULL),
(149, 'عتاد غرفة السيرفرات والمقر', 'مهمة مشتركة', 'خطة شراء خمسة أجهزة كمبيوتر إضافية لفريق خدمة العملاء الخماسي ليكتمل عدد الأجهزة النشطة إلى ثمانية مبدئياً', 'فهد وهاني وسامح ياسين', 'قيد التوريد', FALSE, '', NULL),
(150, 'عتاد غرفة السيرفرات والمقر', 'فكرة ومهمة مستقبلية', 'خطة استكمال مكاتب القاعة المفتوحة لتصل إلى سبعة عشر جهازاً متصلاً سلكياً حسب خطة التوسع الكاملة', 'فهد وسامح ياسين', 'مرحلة توسع تالية', FALSE, '', NULL),
(152, 'عتاد غرفة السيرفرات والمقر', 'مهمة منفذة', 'شراء كابلات شاشة وكابلات أقراص صلبة وكابلات طاقة ثقيلة ومشابك تأريج وأداة كبس سلكي لتجهيز الغرفة والراك', 'سامح ياسين', 'تم الشراء', FALSE, '', NULL),
(153, 'عتاد غرفة السيرفرات والمقر', 'مهمة مشتركة', 'تجهيز وربط مقسم المكالمات السنترال الداخلي جراندستريم يو سي إم لتوزيع خطوط الكول سنتر وتليفونات المكاتب', 'عماد وسامح ياسين وفريق الشبكات', 'جاري التركيب', FALSE, '', NULL),
(154, 'عتاد غرفة السيرفرات والمقر', 'مهمة مشتركة', 'تركيب نقطة بث واي فاي احترافية عالية الكثافة من نوع يوبيكويتي داخل المقر للهواتف والزوار دون المساس بالأجهزة السلكية', 'عماد وسامح ياسين', 'قيد التوريد والتركيب', FALSE, '', NULL),
(155, 'عتاد غرفة السيرفرات والمقر', 'مهمة مشتركة', 'تركيب جهاز الحضور والانصراف بالبصمة عند مدخل المقر وربطه بالشبكة الداخلية لإدارة الحضور', 'سامح ياسين', 'قيد التفعيل', FALSE, '', NULL),
(156, 'عتاد غرفة السيرفرات والمقر', 'قرار هندسي', 'تأكيد الاعتماد الكلي على التوصيل السلكي الفائق السرعة لكل الأجهزة المكتبية وتجنب الواي فاي في الكول سنتر', 'عماد وسامح ياسين', 'معتمد', FALSE, '', NULL),
(157, 'البرمجيات المحلية والشبكات', 'قرار هندسي ملغى بديله', 'حسم القرار الهندسي بعدم إنشاء نطاق تحكم محلي معقد لنظام ويندوز والاكتفاء بالعمل بالشبكة المعزولة البسيطة', 'عماد وسامح ياسين', 'تم الإلغاء والاستبدال', FALSE, '', NULL),
(158, 'البرمجيات المحلية والشبكات', 'قرار هندسي', 'اختيار نظام المحاكاة الافتراضي المفتوح المصدر بروكس موكس لتشغيل الخادم الرئيسي ومحطات العمل دون دفع تراخيص باهظة', 'عماد وسامح ياسين', 'معتمد', FALSE, '', NULL),
(159, 'البرمجيات المحلية والشبكات', 'معلومة ودراسة', 'توثيق الوفورات المالية الضخمة من تجنب تراخيص ويندوز سيرفر وإكسشينج وأوراكل أو إس كيو إل بنظام الدفع لكل نواة', 'عماد وسامح ياسين', 'موثق مالياً', FALSE, '', NULL),
(161, 'البرمجيات المحلية والشبكات', 'مهمة مشتركة', 'تقسيم شبكة المقر منطقياً إلى أربع شبكات معزولة وهي شبكة السيرفرات والعمليات والكاميرات والضيوف', 'عماد وسامح ياسين', 'جاري', FALSE, '', NULL),
(162, 'البرمجيات المحلية والشبكات', 'مهمة مشتركة', 'بناء خزنة النسخ الاحتياطي المحلية بالراك لتسحب تلقائياً في الثالثة فجراً نسخة قواعد البيانات والملفات من السحابة', 'عماد وسامح ياسين', 'قيد البرمجة والتركيب', FALSE, '', NULL),
(163, 'البرمجيات المحلية والشبكات', 'مهمة مشتركة', 'إضافة سياسة نسخ احتياطي أسبوعية محلية إضافية على محطة عمل زد أربعمائة وأربعين لتأمين المستودع وقاعدة البيانات', 'عماد وسامح ياسين', 'معتمد', FALSE, '', NULL),
(164, 'البرمجيات المحلية والشبكات', 'قرار ومهمة', 'استبدال أداة التحكم عن بعد المجانية ببديل مفتوح المصدر وآمن للصيانة الفنية الفورية لأجهزة الموظفين', 'عماد وسامح ياسين', 'جاري', FALSE, '', NULL),
(165, 'البرمجيات المحلية والشبكات', 'مهمة منفذة', 'شراء وتفعيل جهاز راوتر الجيل الرابع والخامس من فودافون وخط باقة خمسمائة وعشرين جنيهاً للإنترنت المؤقت بالمقر', 'سامح ياسين', 'تم الشراء ٢٨ سبتمبر', FALSE, '', NULL),
(166, 'البرمجيات المحلية والشبكات', 'قرار تشغيلي', 'توثيق خط الإنترنت الاحتياطي Vodafone 5G بالمقر وضمان عمل Failover على ER8411', 'عماد وسامح ياسين', 'قيد الإعداد', FALSE, '', NULL),
(167, 'البرمجيات المحلية والشبكات', 'مهمة مشتركة', 'متابعة تذاكر الأعطال الداخلية الأربعة من انقطاع مخرج السويتش وتأخير مزامنة البصمة وإعداد نغمة السنترال والتكرار السحابي', 'سامح ياسين وفريق الشبكات وأحمد عبيد', 'قيد الإغلاق', FALSE, '', NULL),
(168, 'البرمجيات المحلية والشبكات', 'مهمة مشتركة', 'مراقبة عمل كابلات الشبكة الممتدة بالسقف المعلق واختبار كافة المخارج الثمانية والأربعين قبل تسكين الموظفين', 'فريق الشبكات وأحمد عبيد وسامح ياسين', 'جاري', FALSE, '', NULL),
(169, 'منظومة كاميرات المراقبة', 'معلومة عرض', 'استلام عرض السعر الأولي من شركة الأصدقاء وعلي لتوريد وتركيب كاميرات مراقبة المعادي بقيمة خمسة وخمسين ألفاً وخمسين جنيهاً', 'علي وشركة الأصدقاء وسامح ياسين', 'مستلم ٢٤ سبتمبر', FALSE, '', NULL),
(170, 'منظومة كاميرات المراقبة', 'معلومة عرض أولي', 'تفصيل عرض الأصدقاء الأولي باثنتي عشرة كاميرا بدقة اثنين ميجابكسل مع كاميرتين ليليتين ملونتين بالصوت', 'علي وسامح ياسين', 'مرحلة التفاوض الأولى', FALSE, '', NULL),
(171, 'منظومة كاميرات المراقبة', 'قرار ومفاوضة', 'طرح مقترح الترقية من دقة اثنين ميجابكسل إلى خمسة ميجابكسل وزيادة الإجمالي إلى ست عشرة كاميرا وأربع كاميرات صوتية', 'فهد وسامح ياسين', 'قيد الحسم', FALSE, '', NULL),
(172, 'منظومة كاميرات المراقبة', 'مهمة مشتركة', 'مراجعة وحسم خيار دقة الكاميرات بين اثنين ميجا وخمسة ميجا مباشرة مع فهد قبل توقيع أمر التوريد النهائي', 'فهد وسامح ياسين وعلي', 'مدرجة بجدول السبت', FALSE, '', NULL),
(173, 'منظومة كاميرات المراقبة', 'مهمة تخطيطية', 'توزيع ست عشرة كاميرا مرقمة من واحد إلى ستة عشر لتغطية المداخل والممرات وغرفة السيرفرات والقاعة المفتوحة والاستقبال', 'سامح ياسين وعلي', 'مخطط هندسياً', FALSE, '', NULL),
(174, 'منظومة كاميرات المراقبة', 'معلومة تقنية', 'تخصيص كاميرات صوتية مدمجة بالميكروفون في نقطة الاستقبال والمدخل والقاعة لمتابعة جودة التعامل وسلامة المكان', 'سامح ياسين وفهد', 'مقترحة', FALSE, '', NULL),
(175, 'منظومة كاميرات المراقبة', 'مهمة مشتركة', 'توريد جهاز تسجيل شبكي يدعم ست عشرة قناة بدقة فائقة الوضوح وقرص تخزين مراقبة ويسترن ديجيتال بنفسجي سعة أربعة تيرابايت', 'علي وسامح ياسين', 'ضمن العرض', FALSE, '', NULL),
(176, 'منظومة كاميرات المراقبة', 'مهمة مشتركة', 'ربط جهاز تسجيل الكاميرات عبر سويتشين مزودين للطاقة ضمن الشبكة المعزولة وإتاحة المشاهدة المشفرة من الهواتف', 'علي وسامح ياسين', 'جاري', FALSE, '', NULL),
(182, 'الشؤون المالية والفواتير الضريبية', 'معلومة مالية ضريبية', 'توثيق الفاتورة الضريبية الإلكترونية رقم ألف ومائة وتسعة وستين من كيو تي إس بقيمة ستة وتسعين ألفاً ومائتين وخمسة وتسعين جنيهاً وثمانين قرشاً', 'سامح ياسين وهاني', 'قيد التسليم', FALSE, '', NULL),
(183, 'الشؤون المالية والفواتير الضريبية', 'معلومة تفصيلية', 'تفصيل فاتورة كيو تي إس الأولى بدفع أربعة وخمسين ألفاً لخادم ديل أر ستمائة وأربعين وثلاثين ألفاً وأربعمائة وسبعين لمحطتي زد أربعمائة وأربعين مع الضريبة', 'هاني وسامح ياسين', 'موثقة', FALSE, '', NULL),
(184, 'الشؤون المالية والفواتير الضريبية', 'معلومة مالية ضريبية', 'توثيق الفاتورة الضريبية الإلكترونية من تكنو ستورز بالدقي بقيمة تسعة وثلاثين ألفاً وتسعمائة وواحد جنيه وأربعة عشر قرشاً', 'سامح ياسين وهاني', 'قيد التسليم', FALSE, '', NULL),
(185, 'الشؤون المالية والفواتير الضريبية', 'معلومة تفصيلية', 'تفصيل فاتورة تكنو ستورز بتسعة وعشرين ألفاً ومائة لثلاثة أجهزة ديل وخمسة آلاف ومائة وستة وستين للشاشات مع لوحات مفاتيح وماوس والضريبة', 'هاني وسامح ياسين', 'موثقة', FALSE, '', NULL),
(186, 'الشؤون المالية والفواتير الضريبية', 'معلومة مالية ضريبية', 'توثيق الفاتورة الضريبية الإلكترونية من رد لاين البستان بقيمة ثمانية عشر ألفاً وخمسمائة وخمسين جنيهاً', 'سامح ياسين وهاني', 'قيد التسليم', FALSE, '', NULL),
(187, 'الشؤون المالية والفواتير الضريبية', 'معلومة تفصيلية', 'تفصيل فاتورة رد لاين لكابينة الراك بيرلا وأدوات التأريج والقرص والموصلات وشاملة ضريبة القيمة المضافة', 'هاني وسامح ياسين', 'موثقة', FALSE, '', NULL),
(188, 'الشؤون المالية والفواتير الضريبية', 'معلومة مالية ضريبية', 'توثيق الفاتورة الضريبية الإلكترونية رقم ألف ومائة واثنين وسبعين من كيو تي إس بقيمة أحد عشر ألفاً وتسعمائة وسبعين جنيهاً لسويتش سيسكو', 'سامح ياسين وهاني', 'قيد التسليم', FALSE, '', NULL),
(191, 'الشؤون المالية والفواتير الضريبية', 'معلومة مالية', 'توثيق فاتورة فودافون مصر بفرع صقر قريش بقيمة ثلاثة آلاف وثلاثمائة وستة وعشرين جنيهاً وستة وأربعين قرشاً للراوتر والشريحة والباقة', 'سامح ياسين وهاني', 'قيد التسليم', FALSE, '', NULL),
(192, 'الشؤون المالية والفواتير الضريبية', 'معلومة مالية ضريبية', 'توثيق الفاتورة الضريبية الإلكترونية من طيبة رنين الفسطاط بقيمة ألفين وتسعمائة وواحد وخمسين جنيهاً للسلم والكراسي والطاولة', 'سامح ياسين وهاني', 'قيد التسليم', FALSE, '', NULL),
(193, 'الشؤون المالية والفواتير الضريبية', 'معلومة مالية', 'توثيق فاتورة شركة إي سي مع محمد الحلو لتجديد استضافة الموقع الرئيسي بمبلغ ألفين وخمسمائة وثمانية جنيهات حتى أغسطس ألفين وسبعة وعشرين', 'سامح ياسين ومحمد الحلو', 'قيد التسليم', FALSE, '', NULL),
(194, 'الشؤون المالية والفواتير الضريبية', 'معلومة مالية', 'توثيق فاتورة شركة إي سي لتجديد النطاق التجاري الرسمي بمبلغ ألف ومائتين وأربعة وخمسين جنيهاً حتى أغسطس ألفين وسبعة وعشرين', 'سامح ياسين ومحمد الحلو', 'قيد التسليم', FALSE, '', NULL),
(195, 'الشؤون المالية والفواتير الضريبية', 'قرار وقائي', 'مناقشة استراتيجية تجديد النطاقات الرسمية لمدة سنتين متواصلتين مقدماً لحماية استمرارية العلامة التجارية ومنع سقوطها', 'عماد وسامح ياسين', 'مقترح مالي', FALSE, '', NULL),
(196, 'الشؤون المالية والفواتير الضريبية', 'مهمة مشتركة', 'طلب وتجهيز بطاقة فيزا ائتمانية أو بنكية مؤسسية باسم الشركة لسداد الاشتراكات السحابية والخرائط والمتاجر دون بطاقات شخصية', 'هاني وفهد وسامح ياسين', 'قيد الاستخراج', FALSE, '', NULL),
(197, 'البريد الإلكتروني والنطاقات', 'معلومة تاريخية سابقة', 'المسودة الأولى لنطاق البريد على استضافة هوستنجر القديمة بعشرة عناوين بريد للموظفين تحت نطاق قديم لمشاوير', 'سامح ياسين', 'مرحلة سابقة مستبدلة', FALSE, '', NULL),
(198, 'البريد الإلكتروني والنطاقات', 'معلومة تاريخية', 'المقترح الثاني للبريد الرسمي عبر زوهو بستة حسابات تشمل الإدارة والدعم والمعلومات والتشغيل والمالية والموارد البشرية', 'سامح ياسين وعماد', 'تم تعديله', FALSE, '', NULL),
(199, 'البريد الإلكتروني والنطاقات', 'قرار توفير', 'القرار النهائي بإلغاء حساب البريد السادس للموارد البشرية لتقليص الحسابات إلى خمسة حسابات فقط والاستفادة من الباقة المجانية على زوهو لايت', 'سامح ياسين', 'تم التنفيذ والإلغاء', FALSE, '', NULL),
(200, 'البريد الإلكتروني والنطاقات', 'مهمة مشتركة', 'تفعيل الإيميلات الخمسة المعتمدة للإدارة والدعم الفني والمعلومات والتشغيل والمالية وتوزيع كلمات المرور على أصحابها', 'سامح ياسين والفريق', 'جاري التسليم والتفعيل', FALSE, '', NULL),
(201, 'البريد الإلكتروني والنطاقات', 'مهمة فردية', 'إنشاء قائمة بيانات التحقق وأرقام التواصل الخاصة بكل مزودي الاستضافة والنطاقات وعلى رأسهم محمد الحلو', 'سامح ياسين', 'موثقة', FALSE, '', NULL),
(202, 'مزودو الخدمات الخارجية', 'مهمة منفذة', 'تسجيل واعتماد حساب مشاوير على بوابة برودنت المصرية للرسائل النصية وتفعيله مبدئياً برصيد خمس وعشرين رسالة اختبار', 'سامح ياسين', 'تم التفعيل', FALSE, '', NULL),
(203, 'مزودو الخدمات الخارجية', 'مهمة مشتركة', 'تسليم خطوط فودافون المخصصة لمشاوير إلى مهندسة الدعم الفني بشركة برودنت لتسجيل واعتماد اسم المرسل الرسمي لدى الشبكات', 'سامح ياسين ومهندسة برودنت', 'جاري', FALSE, '', NULL),
(204, 'مزودو الخدمات الخارجية', 'مهمة فردية', 'تجهيز خط شريحة جديد للتسجيل على بوابة تويليو العالمية كقناة مستقلة لرسائل تطبيقي وكالة وداره', 'سامح ياسين', 'تم شراء الشريحة', FALSE, '', NULL),
(205, 'مزودو الخدمات الخارجية', 'مهمة مشتركة', 'استكمال إجراءات التعاقد التجاري والمالي مع بوابة فوري واستلام مفاتيح بيئة الاختبار لتفعيل شحن الركاب وصرف أرباح الكباتن', 'هاني وسامح ياسين وفوري', 'جاري التعاقد', FALSE, '', NULL),
(206, 'مزودو الخدمات الخارجية', 'فكرة ومهمة مالية', 'دراسة تفعيل بوابة باي موب والربط المصرفي مع البنك الأهلي المصري كخيار داعم أو بديل مع فوري لتغطية البطاقات والمحافظ', 'هاني وسامح ياسين', 'قيد الدراسة', FALSE, '', NULL),
(207, 'مزودو الخدمات الخارجية', 'مهمة مشتركة', 'ضبط حساب التخزين السحابي المشفر كلاوديناري وتسليم مفاتيحه السرية للمطور لحماية ملفات الرخص والهويات', 'سامح ياسين والمطور', 'جاري الإعداد', FALSE, '', NULL),
(208, 'مزودو الخدمات الخارجية', 'مهمة مشتركة', 'تفعيل مفاتيح خرائط جوجل وتقييد صلاحياتها بالخادم وبصمات التطبيقات لمنع سرقة الرصيد أو الاستهلاك الزائد غير المصرح به', 'سامح ياسين والمطور', 'مطلوب تنفيذ', FALSE, '', NULL),
(209, 'مزودو الخدمات الخارجية', 'مهمة مشتركة', 'مراجعة عروض شركات الدعاية والتسويق لاختيار وكالة مناسبة لتصوير مقاطع الفيديو القصيرة والمنشورات الترويجية لانطلاق فور بي', 'فهد وسامح ياسين وعمرو وموفق', 'قيد الحسم', FALSE, '', NULL),
(210, 'الأجندة والاجتماعات اليومية', 'جدول أعمال', 'اجتماع يوم السبت العاشرة صباحاً باتصال هاتفي مباشر مع فهد لمناقشة المستجدات الاستراتيجية والتوسع', 'فهد وسامح ياسين', 'مجدول', FALSE, '', NULL),
(211, 'الأجندة والاجتماعات اليومية', 'جدول أعمال', 'اجتماع يوم السبت الحادية عشرة والنصف صباحاً مع موفق وعمرو لمتابعة الجاهزية الميدانية لتطبيق فور بي وحالات الكباتن', 'عمرو وموفق وسامح ياسين', 'مجدول', FALSE, '', NULL),
(212, 'الأجندة والاجتماعات اليومية', 'جدول أعمال', 'زيارة ميدانية يوم السبت الثانية عشرة ظهراً مع عماد لمعاينة مقر المعادي وغرفة السيرفرات وتوزيع الشبكة', 'عماد وسامح ياسين', 'مجدول', FALSE, '', NULL),
(213, 'الأجندة والاجتماعات اليومية', 'مهمة ميدانية', 'نزول وسط البلد يوم السبت من الواحدة إلى الثانية والنصف ظهراً لشراء أربعة إلى خمسة أجهزة كمبيوتر وخادم إضافي أو ملحقات', 'سامح ياسين', 'مجدول', FALSE, '', NULL),
(214, 'الأجندة والاجتماعات اليومية', 'مهمة ميدانية', 'تركيب وتوصيل الأجهزة الجديدة بالمقر يوم السبت الثالثة والنصف عصراً واختبار اتصالها السلكي بالراك', 'سامح ياسين', 'مجدول', FALSE, '', NULL),
(215, 'الأجندة والاجتماعات اليومية', 'مهمة مشتركة', 'إدراج ملفات محمد مصطفى الأربعة للتحرك القانوني في النزاعات البرمجية والتراخيص والشركات والعقود', 'محمد مصطفى وسامح ياسين وفهد', 'قيد العمل', FALSE, '', NULL),
(216, 'الأجندة والاجتماعات اليومية', 'مهمة مشتركة', 'تجهيز الملف القانوني الأول للمحامي الخاص بالنزاع أو تسوية شركة قيمة تك ومخالصة المستودعات البرمجية', 'محمد مصطفى وسامح ياسين', 'قيد التجهيز', FALSE, '', NULL),
(217, 'الأجندة والاجتماعات اليومية', 'مهمة مشتركة', 'تجهيز الملف القانوني الثاني للمحامي الخاص بملفات هيئة النقل البري وتوافق التراخيص مع القوانين السارية', 'محمد مصطفى وعماد وسامح ياسين', 'مستمر', FALSE, '', NULL),
(218, 'الأجندة والاجتماعات اليومية', 'مهمة مشتركة', 'تجهيز الملف القانوني الثالث للمحامي الخاص بتوثيق عقود الموظفين وإقرارات السرية وعدم الإفصاح وحماية البيانات', 'محمد مصطفى', 'مطلوب تجهيز', FALSE, '', NULL),
(219, 'الأجندة والاجتماعات اليومية', 'مهمة مشتركة', 'تجهيز الملف القانوني الرابع للمحامي الخاص بتسجيل العلامات التجارية والملكية الفكرية للتطبيقات الثلاثة والكيان التابع', 'محمد مصطفى وفهد وسامح ياسين', 'قيد التجهيز', FALSE, '', NULL),
(241, 'تطوير منصة هيباتيا والتحول', 'مهمة مستمرة', 'بناء لوحة متابعة NOUB CRM لتجميع كافة المشاريع والعقود والفواتير والأسئلة والهيكلة في مكان واحد', 'سامح ياسين', 'منفذ ومحدث', FALSE, '', NULL),
(242, 'تطوير منصة هيباتيا والتحول', 'مهمة فردية', 'تجميع كافة مخرجات الذكاء الاصطناعي ومستندات التصميم وهيكلة الشركة داخل مساحات منظمة على جوجل درايف السحابي', 'سامح ياسين', 'مكتمل ومنظم', FALSE, '', NULL),
(243, 'تطوير منصة هيباتيا والتحول', 'قاعدة ثابتة معتمدة', 'إضافة وسم الشراكة بين عماد وسامح ياسين والالتزام دائماً بتقديم اسم عماد أولاً عند ذكرهما معاً', 'عماد وسامح ياسين', 'سارية دائماً', FALSE, '', NULL),
(245, 'تطوير منصة هيباتيا والتحول', 'مهمة فردية', 'ربط لوحة الإدارة السحابية مع مستودع الشفرة وقاعدة البيانات السحابية لمزامنة الحالة في أي وقت', 'سامح ياسين', 'مر بمشاكل وتم علاجه', FALSE, '', NULL),
(246, 'تطوير منصة هيباتيا والتحول', 'مهمة تصحيح', 'معالجة أزمة ظهور الشاشة البيضاء وصفحة التحميل المعلقة عند تشغيل النسخة المرفوعة بالخارج', 'سامح ياسين', 'تم الحل', FALSE, '', NULL),
(247, 'تطوير منصة هيباتيا والتحول', 'مهمة منفذة', 'تلبية طلب سامح ياسين المتكرر بتحويل كامل المنظومة الإدارية للوحة في ملف ويب واحد مستقل يعمل مباشرة في أي متصفح دون خوادم معقدة', 'سامح ياسين', 'تم التسليم والعمل به', FALSE, '', NULL),
(248, 'التدقيق والتفاصيل التشغيلية', 'مهمة مشتركة', 'مراجعة جميع عقود الصيانة والتراخيص السنوية للأنظمة الشبكية بالمقر لضمان عدم التوقف المفاجئ', 'عماد وسامح ياسين', 'مستمرة', FALSE, '', NULL),
(249, 'التدقيق والتفاصيل التشغيلية', 'مهمة مشتركة', 'متابعة تسليم كروت الذاكرة وأشرطة الأمان وكابلات الطاقة للخوادم مع مراجعة جدول توصيل منافذ السويتش الثمانية والأربعين', 'سامح ياسين', 'جاري', FALSE, '', NULL),
(250, 'التدقيق والتفاصيل التشغيلية', 'معلومة ربط', 'المنفذ الأول حتى السادس بالسويتش مخصص لربط الخادم الرئيسي ومحطتي العمل والأجهزة الإدارية الأساسية بالسرعة القصوى', 'فريق الشبكات وسامح ياسين', 'موثق بالمخطط', FALSE, '', NULL),
(251, 'التدقيق والتفاصيل التشغيلية', 'معلومة ربط', 'المنافذ من السابع حتى الرابع والعشرين بالسويتش مخصصة لتغذية أجهزة خدمة العملاء السبعة عشر بالقاعة المفتوحة وتليفوناتها', 'فريق الشبكات وسامح ياسين', 'موثق بالمخطط', FALSE, '', NULL),
(252, 'التدقيق والتفاصيل التشغيلية', 'معلومة ربط', 'المنافذ من الخامس والعشرين حتى الأربعين مخصصة لكاميرات المراقبة الست عشرة وبثها السلكي المستقر عبر الطاقة الشبكية', 'فريق الشبكات وعلي', 'موثق بالمخطط', FALSE, '', NULL),
(253, 'التدقيق والتفاصيل التشغيلية', 'معلومة ربط', 'المنافذ من الحادي والأربعين حتى الثامن والأربعين مخصصة للسنترال والطابعة ونقطة الواي فاي والبصمة والطوارئ والتوسعات', 'فريق الشبكات وعماد وسامح ياسين', 'موثق بالمخطط', FALSE, '', NULL),
(254, 'التدقيق والتفاصيل التشغيلية', 'قرار هندسي', 'وضع ترتيب فيزيائي صارم داخل كابينة الراك يبدأ من الأعلى بلوحات التوزيع ثم السويتش ثم السنترال ثم الخوادم ثم مزود الطاقة بالأسفل', 'عماد وسامح ياسين', 'معتمد للتركيب', FALSE, '', NULL),
(255, 'التدقيق والتفاصيل التشغيلية', 'مهمة سلامة', 'التأكد من تهوية كابينة الراك عبر مراوح علوية وعدم وضع أوزان ثقيلة في الرفوف العليا لحماية الهيكل المعدني', 'سامح ياسين', 'قيد التطبيق', FALSE, '', NULL),
(257, 'مراجعة متقدمة للمالية والتوريد', 'مهمة مشتركة', 'تسديد وربط كافة الفواتير الضريبية الموثقة بالرقم الضريبي الإلكتروني وتقديمها للمحاسب القانوني لشركة مشاوير', 'هاني وفهد', 'دورية شهرية', FALSE, '', NULL),
(258, 'مراجعة متقدمة للمالية والتوريد', 'قرار مالي وتقني', 'مراجعة جدوى الاعتماد على اشتراكات شهرية لخدمة النسخ الاحتياطي السحابية بالمصرية للاتصالات مقابل الاستثمار في الأقراص المحلية', 'عماد وسامح ياسين وهاني', 'تم الحسم بالتكامل', FALSE, '', NULL),
(259, 'مراجعة متقدمة للمالية والتوريد', 'مهمة مالية', 'احتساب وتغطية مصاريف تأسيس المقر من أثاث ودهانات وأدوات مكتبية منفصلة عن موازنة العتاد التقني والبرمجي', 'هاني وفهد', 'مستمرة', FALSE, '', NULL),
(260, 'مراجعة متقدمة للمالية والتوريد', 'فكرة ومهمة مالية', 'متابعة تحصيل إيرادات الاشتراكات الاختبارية والمستقبلية وتحديد سياسة التسعير الشهرية والسنوية للوكالات', 'هاني وعمرو وموفق', 'قيد التخطيط', FALSE, '', NULL),
(261, 'مراجعة فنية لقائمة المراجعة الشاملة', 'مرجع متابعة', 'توثيق قائمة المراجعة الكاملة بين عماد وسامح ياسين المكونة من مائة وخمسة بنود تقنية وتشغيلية', 'عماد وسامح ياسين', 'نشطة للمراجعة', FALSE, '', NULL),
(262, 'مراجعة فنية لقائمة المراجعة الشاملة', 'مهمة مشتركة', 'البند الأول بالمتابعة وهو مراجعة كفاءة الكهرباء الرئيسية والأرضي بغرفة السيرفرات لتجنب احتراق مزودات الطاقة', 'عماد وسامح ياسين', 'جاري الفحص', FALSE, '', NULL),
(263, 'مراجعة فنية لقائمة المراجعة الشاملة', 'مهمة مشتركة', 'البند الثاني بالمتابعة وهو إغلاق كل الثغرات السلكية في الأسقف المعلقة وعزل كابلات البيانات عن كابلات الكهرباء', 'فريق الشبكات وعماد', 'جاري', FALSE, '', NULL),
(264, 'مراجعة فنية لقائمة المراجعة الشاملة', 'مهمة مشتركة', 'البند الثالث بالمتابعة وهو ترقيم كافة مخارج الشبكة على الجدران وفي لوحات التوزيع لسهولة الصيانة الفورية لأي عطل', 'فريق الشبكات وأحمد عبيد', 'جاري', FALSE, '', NULL),
(265, 'مراجعة فنية لقائمة المراجعة الشاملة', 'مهمة مشتركة', 'البند الرابع بالمتابعة وهو إعداد بروتوكول استلام وتسليم رسمي لكل جهاز كمبيوتر ومعدات عهدة موقعة من الموظفين', 'سامح ياسين', 'مطلوب إعداد', FALSE, '', NULL),
(266, 'مراجعة فنية لقائمة المراجعة الشاملة', 'مهمة مشتركة', 'البند الخامس بالمتابعة وهو تفعيل سياسة كلمات المرور القوية والمصادقة الثنائية لحسابات البريد والمطورين والسحابة', 'عماد وسامح ياسين', 'قيد التطبيق', FALSE, '', NULL),
(267, 'مراجعة فنية لقائمة المراجعة الشاملة', 'قرار أمني', 'البند السادس بالمتابعة وهو حظر استخدام وسائط التخزين الشخصية داخل أجهزة الكول سنتر حماية لبيانات الركاب والكباتن', 'عماد وسامح ياسين', 'معتمد للتطبيق', FALSE, '', NULL),
(268, 'مراجعة فنية لقائمة المراجعة الشاملة', 'مهمة تقنية', 'البند السابع بالمتابعة وهو إنشاء حسابات مستخدمين بصلاحيات محدودة لموظفي التشغيل دون صلاحيات المدير على الأجهزة', 'أحمد عبيد وسامح ياسين', 'قيد الإعداد', FALSE, '', NULL),
(269, 'مراجعة فنية لقائمة المراجعة الشاملة', 'مهمة مشتركة', 'البند الثامن بالمتابعة وهو التحقق من جودة تسجيل المكالمات في السنترال وسعة حفظها للرجوع إليها عند النزاعات مع الكباتن', 'موفق وسامح ياسين', 'قيد الإعداد', FALSE, '', NULL),
(270, 'مراجعة فنية لقائمة المراجعة الشاملة', 'فكرة وتجهيز', 'البند التاسع بالمتابعة وهو ربط شاشات العرض الكبيرة في قاعة العمليات لعرض الخريطة الحية وحالة الطلبات والشكاوى', 'عمرو وموفق وسامح ياسين', 'مخطط', FALSE, '', NULL),
(271, 'مراجعة فنية لقائمة المراجعة الشاملة', 'مهمة مشتركة', 'البند العاشر بالمتابعة وهو اختبار خطة التشغيل البديل عند انقطاع الكهرباء عن الحي ومدى صمود البطاريات الاحتياطية', 'عماد وسامح ياسين', 'مطلوب اختبار', FALSE, '', NULL),
(272, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة مشتركة', 'التحقق من توافق نموذج التسجيل السريع للكابتن ورفع المستندات الأربعة وهي البطاقة والرخصة ورخصة السيارة والفيش الجنائي', 'موفق وعمرو والمطور', 'قيد التحقق', FALSE, '', NULL),
(273, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة ومقترح', 'تفعيل آلية تنبيه قبل انتهاء رخصة القيادة أو تسيير السيارة بثلاثين يوماً مع إيقاف آلي في حال التأخر عن التجديد', 'موفق وعمرو والمطور', 'مطلوب برمجياً', FALSE, '', NULL),
(274, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة تشغيلية', 'وضع ضوابط قبول الكباتن في الفئة العادية وفئة كبار الشخصيات وموديلات السيارات المقبولة بالعام الأول', 'عمرو وموفق وفهد', 'جاري الحسم', FALSE, '', NULL),
(275, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة مشتركة', 'تدريب موظفي خدمة العملاء الخمسة على الرد الفوري على شكاوى التحرش أو التجاوزات الأخلاقية وتصعيدها المباشر للعمليات', 'موفق وعمرو وفريق الكول سنتر', 'قيد الإعداد', FALSE, '', NULL),
(276, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة مشتركة', 'تصميم دليل استجابة الطوارئ لزر الاستغاثة داخل التطبيق وربطه بمشرف الوردية وأقرب نقطة تواصل أمنية', 'موفق وعمرو وسامح ياسين', 'مطلوب وضع الدليل', FALSE, '', NULL),
(277, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة مشتركة', 'تفعيل خاصية حظر المستخدمين أو الكباتن المسيئين من استخدام المنصة نهائياً برقم الهاتف والرقم القومي', 'عمرو وموفق والمطور', 'مطلوب التأكد', FALSE, '', NULL),
(278, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة مشتركة', 'التحقق من دقة احتساب غرامة الإلغاء على الراكب أو الكابتن بعد تجاوز المهلة المسموحة لتفادي الغبن', 'هاني وعمرو وموفق', 'قيد المراجعة', FALSE, '', NULL),
(279, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة مشتركة', 'دعم نظام الأكواد الترويجية والخصومات الأولى لجذب الركاب الجدد عند الإطلاق بالتنسيق مع شركة التسويق', 'عمرو وموفق وهاني ووكالة التسويق', 'قيد الإعداد', FALSE, '', NULL),
(280, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة تشغيلية', 'إتاحة تقييم متبادل بالنجوم والتعليقات بين الراكب والكابتن في نهاية كل رحلة ومراجعة التقييمات المتدنية أسبوعياً', 'عمرو وموفق وفريق خدمة العملاء', 'جاري المراجعة', FALSE, '', NULL),
(281, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة تقنية', 'فحص وتجربة استهلاك البطارية وحزمة البيانات في تطبيق الكابتن أثناء التشغيل المستمر لعشر ساعات متصلة', 'فريق الجودة وسامح ياسين', 'مطلوب اختبار', FALSE, '', NULL),
(282, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة تقنية', 'اختبار ثبات تطبيق الراكب وتطبيق الكابتن في مناطق ضعف تغطية المحمول وفي الأنفاق والجراجات', 'فريق الجودة وعمرو وموفق', 'مطلوب اختبار', FALSE, '', NULL),
(283, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة مشتركة', 'التأكد من حفظ حالة الرحلة على الهاتف محلياً مؤقتاً لحين عودة الشبكة دون فقدان المسار أو الأجرة المسجلة', 'سامح ياسين والمطور', 'سؤال ومراجعة', FALSE, '', NULL),
(284, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة مشتركة', 'ربط تطبيق فور بي بلوحة الإشعارات الفورية لمتابعة العروض الترويجية وتنبيهات تغيير الأسعار وتنبيهات الأمان', 'سامح ياسين والمطور', 'قيد الفحص', FALSE, '', NULL),
(285, 'مراجعة تطبيقات فور بي والأسطول', 'مهمة مشتركة', 'توثيق آلية استرداد المبالغ للعملاء في حالات الدفع الإلكتروني المتعثر بالتنسيق مع الإدارة المالية وفوري', 'هاني وفريق خدمة العملاء وفوري', 'قيد الإعداد', FALSE, '', NULL),
(286, 'ملفات التعاقد والملكية والنزاعات', 'مهمة مشتركة', 'الجلسة التحضيرية لحصر كافة المبالغ المدفوعة لشركة قيمة تك ومقارنتها بنسبة الإنجاز الفعلي على أرض الواقع', 'هاني وفهد وسامح ياسين', 'قيد المراجعة', FALSE, '', NULL),
(287, 'ملفات التعاقد والملكية والنزاعات', 'مهمة مشتركة', 'جرد المهام البرمجية غير المكتملة وتصنيفها بين مهام تعاقدية أساسية ومهام إضافية مستحدثة خارج العقد', 'سامح ياسين والمطور والمحامي', 'جاري الحصر', FALSE, '', NULL),
(288, 'ملفات التعاقد والملكية والنزاعات', 'مهمة مشتركة', 'مطالبة المطور بتسليم كافة مستندات التوثيق الهندسية وبنية قواعد البيانات وجداول العلاقات قبل الدفعة الختامية', 'سامح ياسين وشركة قيمة تك', 'مطلوب', FALSE, '', NULL),
(289, 'ملفات التعاقد والملكية والنزاعات', 'مهمة تدقيق', 'التحقق من خلو الشفرة المصدرية المستلمة من أي أبواب خلفية أو برمجيات مقرصنة أو مكتبات محظورة تجارياً', 'عماد وسامح ياسين', 'فحص إلزامي', FALSE, '', NULL),
(290, 'ملفات التعاقد والملكية والنزاعات', 'مهمة مشتركة', 'نقل ملكية حسابات المتاجر وحسابات الخدمات السحابية من أسماء المطورين الأفراد إلى حسابات الشركة الرسمية حصراً', 'سامح ياسين والمطور', 'أولوية حرجة', FALSE, '', NULL),
(291, 'ملفات التعاقد والملكية والنزاعات', 'مهمة فردية', 'استلام كلمات المرور ومفاتيح التشفير الخاصة ببيئات الإنتاج والاختبار وحفظها داخل خزنة أسرار إدارية آمنة', 'سامح ياسين', 'قيد الاستلام', FALSE, '', NULL),
(292, 'ملفات التعاقد والملكية والنزاعات', 'مهمة قانونية', 'توقيع إقرارات نقل الملكية الفكرية الكاملة من كافة المطورين المشاركين لصالح الشركة وفهد', 'محمد مصطفى وفهد', 'مطلوب توقيع', FALSE, '', NULL),
(293, 'ملفات التعاقد والملكية والنزاعات', 'قرار احترازي', 'إعداد خطة طوارئ لفصل العلاقة التعاقدية ونقل التشغيل لفريق داخلي أو شركة بديلة في حال فشل التزام قيمة تك بالمهلة', 'فهد وعماد وسامح ياسين والمحامي', 'جاهزة للنقاش', FALSE, '', NULL),
(294, 'ملفات التعاقد والملكية والنزاعات', 'قاعدة عمل', 'توثيق المراسلات الرسمية عبر البريد المؤسسي المعتمد بدلاً من المحادثات الصوتية غير الموثقة مع المطورين', 'سامح ياسين والفريق', 'سارية', FALSE, '', NULL),
(295, 'ملفات التعاقد والملكية والنزاعات', 'مهمة قانونية', 'تحديد المسؤولية القانونية الكاملة عند تأخر الربط الحكومي بسبب أخطاء أو مماطلة شركة التطوير البرمجي', 'محمد مصطفى وسامح ياسين', 'قيد الدراسة', FALSE, '', NULL),
(296, 'ملف وكالة والمحافظات', 'مهمة مستقبلية', 'تدريب مدراء الفروع والمكاتب الإقليمية في المحافظات على استخدام منصة وكالة لإدارة الكباتن ومتابعة التحصيل', 'عمرو وموفق وفريق الوكالات', 'مؤجلة لما بعد الإطلاق', FALSE, '', NULL),
(297, 'ملف وكالة والمحافظات', 'مهمة مشتركة', 'ضبط نموذج العقد القانوني الموحد بين شركة مشاوير والوكلاء المحليين بالمحافظات وتحديد نسبة العمولة والضمانات', 'محمد مصطفى وهاني وفهد', 'مطلوب إعداد', FALSE, '', NULL),
(298, 'ملف وكالة والمحافظات', 'مهمة مشتركة', 'ربط خطوط الربط الستة الخاصة بالمحافظات من المصرية للاتصالات مع تشغيل فروع الوكالات الإقليمية تباعاً', 'عماد وسامح ياسين وأحمد محرم', 'قيد التوريد', FALSE, '', NULL),
(299, 'ملف وكالة والمحافظات', 'مهمة مشتركة', 'تفعيل ميزة التتبع الجماعي للأسطول داخل لوحة وكالة لمتابعة عدد الكباتن النشطين في كل محافظة لحظياً', 'عمرو وموفق والمطور', 'مطلوب في التحديث القادم', FALSE, '', NULL),
(300, 'ملف وكالة والمحافظات', 'مهمة مشتركة', 'مراجعة ضوابط السحب النقدي أو البنكي لمستحقات الوكلاء وضمان عدم تكرار أو تضارب الفواتير الشهرية', 'هاني والمطور', 'قيد المراجعة', FALSE, '', NULL),
(301, 'ملف وكالة والمحافظات', 'مهمة مشتركة', 'تجهيز ملفات اعتماد النطاق التجاري الرسمي لوكالة وتقديم المستندات الرسمية للجهات المنظمة', 'سامح ياسين ومحمد الحلو', 'قيد التجهيز', FALSE, '', NULL),
(302, 'ملف داره والشحن التجاري', 'مهمة مشتركة', 'تصميم هيكل فئات الأحجام والأوزان للطرود والشحنات الثقيلة في تطبيق داره لضبط التسعير الآلي', 'سامح ياسين وعمرو وموفق', 'قيد التخطيط', FALSE, '', NULL),
(303, 'ملف داره والشحن التجاري', 'فكرة مستقبلية', 'التعاقد التجريبي مع متاجر إلكترونية ومخازن لتجربة رحلات داره وتوصيل الطرود داخل القاهرة الكبرى', 'عمرو وموفق وفريق التسويق', 'مرحلة مقبلة', FALSE, '', NULL),
(304, 'ملف داره والشحن التجاري', 'مهمة تطوير', 'تفعيل إثبات التسليم الإلكتروني بتوقيع العميل على الشاشة أو رمز التحقق عند استلام الشحنة من المندوب', 'سامح ياسين والمطور', 'مطلوب البرمجة', FALSE, '', NULL),
(305, 'ملف داره والشحن التجاري', 'مهمة مشتركة', 'دراسة التكامل المحاسبي التلقائي لتحصيل قيمة البضاعة من العميل وتحويل صافي المبلغ للتاجر بعد خصم عمولة داره', 'هاني والمطور', 'قيد الدراسة', FALSE, '', NULL),
(306, 'ملف داره والشحن التجاري', 'فكرة مستقبلية', 'إعداد دراسة جدوى مبدئية وتصورات قانونية لدخول السوق البريطاني عبر مشروع داره لندن مستقبلاً', 'فهد وسامح ياسين', 'مؤجلة استراتيجياً', FALSE, '', NULL),
(307, 'ملف داره والشحن التجاري', 'فكرة تشغيلية', 'تقييم استخدام أجهزة طباعة البوالص الحرارية المتنقلة مقابل الملصقات الجاهزة بمقرات التجميع والفرز', 'سامح ياسين وعمرو', 'قيد الدراسة', FALSE, '', NULL),
(308, 'تفاصيل شبكة المقر والتوسع', 'مهمة سلامة', 'التأكد من وجود مخارج طاقة كهربائية كافية على مكتبي الاستقبال والموظفين السبعة عشر دون وصلات عشوائية خطرة', 'فريق الشبكات وسامح ياسين', 'قيد المراجعة', FALSE, '', NULL),
(309, 'تفاصيل شبكة المقر والتوسع', 'مقترح تحسين', 'تنفيذ عزل حراري وصوتي إضافي لغرفة السيرفرات لتقليل ضوضاء المراوح عن القاعة المفتوحة لخدمة العملاء', 'عماد وسامح ياسين', 'مقترح', FALSE, '', NULL),
(310, 'تفاصيل شبكة المقر والتوسع', 'مهمة أمان', 'تزويد غرفة السيرفرات بطفاية حريق غازية آمنة للإلكترونيات وأجهزة استشعار دخان وحرارة متصلة بالتنبيهات', 'عماد وسامح ياسين وفهد', 'مطلوب توفير', FALSE, '', NULL),
(311, 'تفاصيل شبكة المقر والتوسع', 'قرار أمني', 'وضع نظام وصول مقيد لغرفة السيرفرات يقتصر على القيادة الهندسية فقط مع تسجيل حركة الدخول بالكاميرا', 'عماد وسامح ياسين', 'معتمد', FALSE, '', NULL),
(312, 'تفاصيل شبكة المقر والتوسع', 'تجهيز تقني', 'تجهيز لوحة مفاتيح وشاشة مخصصة داخل غرفة السيرفرات أو على عربة صيانة للتدخل المباشر عند الأعطال الشبكية', 'سامح ياسين', 'موثق', FALSE, '', NULL),
(313, 'تفاصيل شبكة المقر والتوسع', 'مهمة مشتركة', 'إعداد مخطط عناوين الشبكة الداخلية وتوثيق توزيعها لكل جهاز وطابعة وكاميرا وسيرفر في سجل سري محمي', 'عماد وسامح ياسين', 'قيد التوثيق', FALSE, '', NULL),
(314, 'تفاصيل شبكة المقر والتوسع', 'مهمة مشتركة', 'ضبط قواعد الجدار الناري المحلي لمنع تواصل أجهزة خدمة العملاء مع شبكة الكاميرات أو شبكة السيرفرات الحساسة دون حاجة', 'عماد وسامح ياسين', 'جاري', FALSE, '', NULL),
(315, 'تفاصيل شبكة المقر والتوسع', 'مهمة مشتركة', 'إعداد نظام مراقبة صحية للخوادم بالمعادي والسحابة لإرسال تنبيهات فورية حال امتلاء الأقراص أو توقف أي خدمة', 'عماد وسامح ياسين', 'قيد البناء', FALSE, '', NULL),
(316, 'تفاصيل شبكة المقر والتوسع', 'مهمة اختبار', 'مراجعة سرعة استقرار خط الإنترنت الاحتياطي من فودافون وقياس كفاءته عند تشغيل أجهزة الكول سنتر في غياب الفايبر', 'سامح ياسين', 'قيد الاختبار', FALSE, '', NULL),
(317, 'تفاصيل شبكة المقر والتوسع', 'قرار هندسي', 'دمج خط WE ADSL الأرضي وخط Vodafone 5G على TP-Link ER8411 لضمان استمرارية التشغيل', 'عماد وسامح ياسين', 'جاري الإعداد', FALSE, '', NULL),
(318, 'تفاصيل شبكة المقر والتوسع', 'تجهيز مكتب', 'توزيع وتوصيل سماعات الرأس الاحترافية العازلة للضوضاء لموظفي خدمة العملاء الخمسة لتحسين نقاء المكالمات', 'هاني وعمرو وموفق', 'قيد التوريد', FALSE, '', NULL),
(319, 'تفاصيل شبكة المقر والتوسع', 'مهمة مشتركة', 'تجربة جودة الصوت في نظام السنترال واختبار سيناريو تحويل المكالمات بين المكاتب والانتظار والتسجيل التلقائي', 'سامح ياسين وموفق', 'قيد الاختبار', FALSE, '', NULL),
(320, 'تفاصيل شبكة المقر والتوسع', 'فكرة مستقبلية', 'إضافة ميزة ربط المكالمة الواردة بفتح بطاقة ملف الراكب أو الكابتن تلقائياً على شاشة موظف خدمة العملاء مستقبلاً', 'سامح ياسين وعمرو وموفق', 'فكرة تطويرية', FALSE, '', NULL),
(321, 'تنسيق الجهات الحكومية والأوراق', 'مهمة مشتركة', 'متابعة البريد والمراجعات الدورية مع جهاز تنظيم النقل البري للتأكد من عدم وجود مستندات إضافية ناقصة في الملف', 'عماد وسامح ياسين والمحامي', 'مستمرة', FALSE, '', NULL),
(322, 'تنسيق الجهات الحكومية والأوراق', 'مهمة مشتركة', 'تحضير عرض فني توضيحي لجهات التراخيص يشرح معمارية استضافة المصرية للاتصالات وجدار الحماية والربط الأمني', 'عماد وسامح ياسين', 'قيد التجهيز', FALSE, '', NULL),
(323, 'تنسيق الجهات الحكومية والأوراق', 'مهمة مشتركة', 'تحديث السجل التجاري والبطاقة الضريبية ومراجعة الأنشطة المضافة لتشمل النقل الذكي وتقنية المعلومات والاستيراد والتشغيل', 'محمد مصطفى وهاني', 'مستمرة', FALSE, '', NULL),
(324, 'تنسيق الجهات الحكومية والأوراق', 'مهمة فردية', 'مطابقة بيانات السجل التجاري وعنوان المقر بالمعادي مع بيانات رقم الترقيم التجاري دانس لتجاوز الرفض التلقائي بالمتاجر', 'سامح ياسين', 'جاري المطابقة', FALSE, '', NULL),
(325, 'تنسيق الجهات الحكومية والأوراق', 'مهمة مشتركة', 'إعداد سياسة الخصوصية وشروط الاستخدام القانونية لكل تطبيق بلغة عربية وإنجليزية سليمة قبل النشر النهائي على المتاجر', 'محمد مصطفى وسامح ياسين', 'مطلوب إعداد', FALSE, '', NULL),
(326, 'تنسيق الجهات الحكومية والأوراق', 'مهمة إدارية', 'مراجعة موافقات التصوير والإعلانات واللوحات الخارجية لمقر المعادي وتراخيص الحي ومزاولة النشاط', 'هاني والمحامي', 'جاري المتابعة', FALSE, '', NULL),
(327, 'التسويق والهوية التجارية', 'مهمة مشتركة', 'استلام وتقييم عروض ثلاث شركات دعاية وتسويق لاختيار الأفضل سعراً وإبداعاً لإطلاق تطبيق فور بي', 'فهد وسامح ياسين وعمرو', 'قيد الحسم', FALSE, '', NULL),
(328, 'التسويق والهوية التجارية', 'مهمة مشتركة', 'تحديد الميزانية التسويقية الافتتاحية لحملات جذب الكباتن الأوائل وحملات تعريف الركاب في مناطق المعادي والمهندسين والزمالك', 'فهد وهاني وعمرو وموفق', 'قيد التخطيط', FALSE, '', NULL),
(329, 'التسويق والهوية التجارية', 'فكرة تسويقية', 'إنتاج سلسلة مقاطع قصيرة تركز على ميزة التفاوض والمزايدة العادلة وحماية الخصوصية مقارنة بالمنافسين', 'وكالة التسويق وعمرو وموفق', 'مخطط للإنتاج', FALSE, '', NULL),
(330, 'التسويق والهوية التجارية', 'قرار تسويقي', 'تجهيز باقة ترحيبية للكباتن المنضمين خلال الشهر الأول تتضمن خصم عمولة أو صفر عمولة لفترة تجريبية محدودة', 'فهد وهاني وعمرو وموفق', 'قيد الدراسة', FALSE, '', NULL),
(331, 'التسويق والهوية التجارية', 'مهمة مشتركة', 'توحيد الهوية البصرية والشعارات والألوان على كافة الواجهات والمطبوعات وإيميلات الموظفين والسيارات المتعاقدة', 'سامح ياسين ووكالة التسويق', 'مستمرة', FALSE, '', NULL),
(332, 'التسويق والهوية التجارية', 'مهمة مشتركة', 'تدشين صفحات التواصل الاجتماعي الرسمية ومنصات الرد الآلي وتوجيهها لقسم خدمة العملاء بالمعادي', 'فريق خدمة العملاء ووكالة التسويق', 'قيد الإطلاق', FALSE, '', NULL),
(341, 'تدقيق بنود البنية الهندسية لوي', 'مهمة مشتركة', 'مراجعة خطة نقل البيانات من الخادم الحالي أو بيئة الاختبار إلى خوادم المصرية للاتصالات دون فقدان بيانات المستخدمين', 'عماد وسامح ياسين والمطور', 'مخططة عند التفعيل', FALSE, '', NULL),
(342, 'تدقيق بنود البنية الهندسية لوي', 'قاعدة هندسية', 'التأكد من فصل بيئة الإنتاج الحية عن بيئة التجربة والاختبار لمنع تعطل الركاب عند تجربة أي تحديث جديد', 'عماد وسامح ياسين', 'معتمدة', FALSE, '', NULL),
(343, 'تدقيق بنود البنية الهندسية لوي', 'مهمة مشتركة', 'تفعيل التسجيل الكامل لكافة الأحداث والطلبات الحرجة ومراقبة الأداء لحظياً على خادم التطبيقات', 'عماد وسامح ياسين', 'قيد الإعداد', FALSE, '', NULL),
(344, 'تدقيق بنود البنية الهندسية لوي', 'مهمة مشتركة', 'ضبط قواعد جدار الحماية بالمصرية للاتصالات لحظر الحركات المشبوهة وهجمات حجب الخدمة عن تطبيق فور بي', 'عماد وسامح ياسين ومهندسو وي', 'مشمول بالعقد', FALSE, '', NULL),
(345, 'تدقيق بنود البنية الهندسية لوي', 'مهمة مشتركة', 'تفعيل السبع رخص للاتصال الآمن لتوزيعها على القيادات والمهندسين والمطورين المعتمدين للوصول الآمن للخوادم', 'عماد وسامح ياسين', 'ضمن العرض', FALSE, '', NULL),
(346, 'تدقيق بنود البنية الهندسية لوي', 'مهمة مشتركة', 'ضبط سياسة دوران النسخ الاحتياطية اليومية لمدة ثلاثين يوماً والتأكد من تجربة استعادتها فعلياً وليس حفظها فقط', 'عماد وسامح ياسين', 'إلزامي بالخطة', FALSE, '', NULL),
(347, 'تدقيق بنود البنية الهندسية لوي', 'مهمة مشتركة', 'التوافق على آلية المراقبة والتبليغ الفوري بين فريق الصيانة بالمصرية للاتصالات وغرفة عمليات المعادي حال حدوث عطل بالربط', 'عماد وسامح ياسين وأحمد محرم', 'قيد الترتيب', FALSE, '', NULL),
(353, 'إدارة المعرفة والمستودعات الرقمية', 'مهمة فردية', 'حفظ وتنظيم كافة روابط فيجما الرسمية الثلاثة لتطبيق فور بي ووكالة وداره في مرجع هندسي موحد', 'سامح ياسين', 'مكتمل', FALSE, '', NULL),
(354, 'إدارة المعرفة والمستودعات الرقمية', 'مهمة فردية', 'أرشفة كافة خطط التنفيذ وتقارير التدقيق والملفات المرجعية على السحابة والتأكد من عدم تسربها لأطراف خارجية', 'سامح ياسين', 'سارية', FALSE, '', NULL),
(355, 'إدارة المعرفة والمستودعات الرقمية', 'مهمة مشتركة', 'متابعة وتحديث ملف القوة العاملة والتعيينات وأرقام التواصل السريعة للقيادات والموظفين والموردين', 'سامح ياسين', 'مستمرة', FALSE, '', NULL),
(356, 'إدارة المعرفة والمستودعات الرقمية', 'مهمة مشتركة', 'إعداد دليل تعريفي سريع للموظفين الجدد يشرح هيكل الشركة والأقسام وقواعد الأمان والعمل المكتبي', 'عمرو وموفق وسامح ياسين', 'قيد الإعداد', FALSE, '', NULL),
(357, 'إدارة المعرفة والمستودعات الرقمية', 'معلومة أرشفة', 'تجميع أسماء الموردين والشركاء الموثوقين مثل كيو تي إس وتكنو ستورز ورد لاين والأصدقاء وإي سي كقائمة معتمدة', 'سامح ياسين وهاني', 'مكتمل التوثيق', FALSE, '', NULL),
(358, 'إدارة المعرفة والمستودعات الرقمية', 'مهمة مشتركة', 'ملاحظة ومتابعة تعديلات العقود والمطالبات في بداية شهر أكتوبر وتحديد مواعيد الاستلام النهائي لجميع التوريدات', 'عماد وسامح ياسين وهاني', 'سارية', FALSE, '', NULL),
(359, 'أسئلة واستفسارات استراتيجية مفتوحة', 'تساؤل هندسي', 'سؤال حسم استخدام الخادم ديل والمحطتين في بيئة واحدة عنقودية مترابطة أو تخصيص كل جهاز لغرض منفصل', 'عماد وسامح ياسين', 'قيد التقييم', FALSE, '', NULL),
(360, 'أسئلة واستفسارات استراتيجية مفتوحة', 'تساؤل هندسي', 'سؤال كفاءة سعة القرص الصلب والتخزين على الخادم الرئيسي لاستيعاب تسجيلات الكاميرات والنسخ الاحتياطي معاً أم فصلهما', 'عماد وسامح ياسين', 'قيد الفحص', FALSE, '', NULL),
(361, 'أسئلة واستفسارات استراتيجية مفتوحة', 'تساؤل تقني', 'سؤال ضرورة شراء موزع شبكة إضافي صغير للمطبخ أو الاستقبال أم الاكتفاء بمنافذ السويتش الرئيسي الثمانية والأربعين', 'فريق الشبكات وسامح ياسين', 'محسوم بالاكتفاء بالسويتش', FALSE, '', NULL),
(362, 'أسئلة واستفسارات استراتيجية مفتوحة', 'قرار حوكمة', 'سؤال جدول تسليم الكود المصدري لكل تطبيق بشكل مستقل أسبوعياً وليس دفعة واحدة بنهاية المدة لتفادي المفاجآت', 'سامح ياسين وشركة قيمة تك', 'مطبق في الخطة', FALSE, '', NULL),
(363, 'أسئلة واستفسارات استراتيجية مفتوحة', 'سؤال وضبط مالي', 'سؤال آلية اعتماد الفواتير النقدية المؤقتة عند الشراء العاجل من وسط البلد وضمان تحويلها إلى فواتير ضريبية خلال أسبوع', 'هاني وسامح ياسين', 'مطبق حالياً', FALSE, '', NULL),
(364, 'أسئلة واستفسارات استراتيجية مفتوحة', 'تساؤل تشغيلي', 'سؤال خطة الطوارئ التشغيلية لخدمة العملاء عند انقطاع الخط الرئيسي والبدائل المتاحة', 'عماد وسامح ياسين وعمرو وموفق', 'محلول براوتر فودافون وأورنج', FALSE, '', NULL),
(365, 'أسئلة واستفسارات استراتيجية مفتوحة', 'قرار تشغيلي', 'سؤال مواعيد عمل فريق الكول سنتر وهل ستبدأ بوردية واحدة أم تغطية أربع وعشرين ساعة منذ اليوم الأول', 'عمرو وموفق وفهد وهاني', 'قيد التحديد', FALSE, '', NULL),
(366, 'أسئلة واستفسارات استراتيجية مفتوحة', 'قرار توسع', 'سؤال توسيع عدد أجهزة خدمة العملاء من ثمانية إلى سبعة عشر جهازاً وربط ذلك بنسبة نمو الرحلات اليومية', 'فهد وهاني وعمرو وموفق', 'مربوط بالأداء', FALSE, '', NULL),
(367, 'تفاصيل مواصفات العتاد والشراء', 'معلومة عتاد', 'توثيق مواصفات أجهزة ديل أوبتيبليكس بمعالج الجيل العاشر وذاكرة كافية وسرعة استجابة لفتح لوحة الخرائط والسنترال معاً', 'سامح ياسين', 'موثق', FALSE, '', NULL),
(368, 'تفاصيل مواصفات العتاد والشراء', 'معلومة عتاد', 'توثيق وجود شاشات مدمج بها كاميرات بمقاس اثنتين وعشرين بوصة لتسهيل اجتماعات الفيديو مع الفروع دون كاميرات إضافية', 'سامح ياسين', 'تم شراؤها', FALSE, '', NULL),
(369, 'تفاصيل مواصفات العتاد والشراء', 'معلومة أمان عتاد', 'فحص كفاءة شاحن ومزود طاقة الراك والسويتش سيسكو المزود بوحدتي طاقة لضمان استمرار العمل لو تعطلت إحداهما', 'عماد وسامح ياسين', 'متوفر بالسويتش', FALSE, '', NULL),
(370, 'تفاصيل مواصفات العتاد والشراء', 'معلومة عتاد', 'فحص حزمة الملحقات المشتراة من رد لاين وشرائط الكابلات البلاستيكية وأداة الكبس المعدنية لإنهاء تركيب الشبكة بدقة', 'فريق الشبكات وسامح ياسين', 'متوفرة بالمقر', FALSE, '', NULL),
(371, 'تفاصيل مواصفات العتاد والشراء', 'مهمة مالية', 'جرد كافة القطع المشتراة بدون فواتير ضريبية ومتابعة استكمال مستنداتها الضريبية مع التجار', 'هاني وسامح ياسين', 'مستمرة', FALSE, '', NULL),
(372, 'تفاصيل مواصفات العتاد والشراء', 'إجراء أمني', 'تسليم نسخة مفاتيح كابينة الراك للمهندس عماد وسامح ياسين وحفظ نسخة احتياطية مغلقة لدى الإدارة', 'عماد وسامح ياسين', 'مطلوب تطبيق', FALSE, '', NULL),
(373, 'تفاصيل تجربة المستخدم بفيجما', 'مهمة تدقيق', 'فحص شاشة تأكيد المسار ورسم الخط بين نقطة الانطلاق والوصول على الخريطة في تطبيق فور بي', 'سامح ياسين والمطور', 'تم المراجعة', FALSE, '', NULL),
(374, 'تفاصيل تجربة المستخدم بفيجما', 'مهمة تدقيق', 'مراجعة شاشة مقارنة عروض الكباتن مع عرض المسافة والزمن المتوقع والتقييم ونوع السيارة والسعر بوضوح', 'سامح ياسين وعمرو', 'تم المراجعة', FALSE, '', NULL),
(375, 'تفاصيل تجربة المستخدم بفيجما', 'مهمة تدقيق', 'فحص شاشات إنشاء حساب الوكالة وإضافة كباتن تابعين بالرقم الترويجي أو رقم الهوية داخل فيجما وكالة', 'سامح ياسين', 'تم المراجعة', FALSE, '', NULL),
(376, 'تفاصيل تجربة المستخدم بفيجما', 'مهمة تدقيق', 'فحص شاشة تتبع مراحل الشحنة والباركود وصورة بوليصة الشحن الرقمية داخل فيجما داره', 'سامح ياسين', 'تم المراجعة', FALSE, '', NULL),
(377, 'تفاصيل تجربة المستخدم بفيجما', 'مهمة مشتركة', 'مطابقة الشاشات المنفذة فعلياً في النسخ التجريبية للتطبيقات مع الشاشات المعتمدة في فيجما لرصد أي اختصارات غير مصرح بها', 'سامح ياسين وفريق الجودة', 'جاري', FALSE, '', NULL),
(378, 'إدارة الأزمات والبدائل البرمجية', 'قرار تقني', 'خطة احتياطية لنقل واجهات المتابعة والأنظمة الإدارية إلى بيئة عمل مستقلة حال تعطل المستودعات الخارجية أو توقف الخدمة السحابية', 'سامح ياسين', 'تم تنفيذها بملف الويب الواحد', FALSE, '', NULL),
(379, 'إدارة الأزمات والبدائل البرمجية', 'مهمة تصحيح', 'حل إشكالية عدم ظهور البيانات أو توقف شاشة التحميل أثناء ربط المستودع بمنصة البيانات الخارجية لضمان عمل اللوحة بثبات', 'سامح ياسين', 'تم الحل', FALSE, '', NULL),
(380, 'إدارة الأزمات والبدائل البرمجية', 'مهمة جودة', 'التحقق من توافق كافة التعديلات والملاحظات المكتبية مع نسخة الويب الواحدة لتشمل كل التفاصيل دون فقدان أي سطر أو رقم', 'سامح ياسين', 'منفذة', FALSE, '', NULL),
(381, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم واحد تغطي مدخل الشارع الرئيسي والباب الخارجي للمقر لمراقبة الدخول والخروج', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(382, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم اثنين تغطي منطقة الاستقبال والباب الداخلي الرئيسي وتدعم التسجيل الصوتي العالي الوضوح', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(383, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم ثلاثة تغطي جهاز الحضور بالبصمة والممر الفاصل بين الاستقبال والغرف الإدارية', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(384, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم أربعة تغطي مدخل ومحيط غرفة السيرفرات المصفحة لمراقبة أي دخول مصرح أو غير مصرح', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(385, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم خمسة تغطي داخل غرفة السيرفرات المصفحة باتجاه واجهة الراك والأجهزة لمتابعة الأعطال عن بعد', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(386, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم ستة حتى تسعة تغطي أركان وزوايا القاعة المفتوحة الكبرى لخدمة العملاء بزاوية شاملة دون نقاط عمياء', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(387, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم عشرة تغطي مكتب المشرفين ومراقبة سير العمل اليومي في غرفة عمليات فور بي', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(388, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم أحد عشر تغطي الممر الداخلي المؤدي إلى الغرف الإدارية والمالية والموارد البشرية', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(389, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم اثني عشر تغطي محيط غرفة الإدارة المالية والمدفوعات لتعزيز الأمان المالي', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(390, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم ثلاثة عشر تغطي محيط غرفة المبرمجين وضمان الجودة ومدخل المخارج الخلفية إن وجدت', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(391, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم أربعة عشر تغطي زاوية خدمات الموظفين والمطبخ الصغير والممرات الفرعية بوضوح', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(392, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم خمسة عشر تغطي محيط النوافذ الرئيسية والتأمين الخارجي للواجهة ضد أي تسلل', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(393, 'توزيع الكاميرات الست عشرة بالمعادي', 'تفاصيل تركيب', 'الكاميرا رقم ستة عشر تغطي نقطة تجميع الأجهزة والطابعة المركزية بالصالة أو الغرفة الخامسة ككاميرا تأمين مساندة', 'علي وسامح ياسين', 'مخططة', FALSE, '', NULL),
(394, 'متطلبات البرمجة والربط المالي', 'مهمة مشتركة', 'التحقق من توافق بوابة فوري مع التحصيل الإلكتروني عبر البطاقات البنكية وأكواد الدفع في المنافذ التجارية لشحن رصيد الكابتن', 'هاني والمطور وفوري', 'قيد الإعداد', FALSE, '', NULL),
(395, 'متطلبات البرمجة والربط المالي', 'مهمة مشتركة', 'التأكد من عمل إشعارات الدفع الفورية والتحقق من التوقيع المشفر لضمان وصول الرصيد فورياً لمحفظة المستخدم دون تأخير', 'سامح ياسين والمطور وفوري', 'مطلوب اختبار', FALSE, '', NULL),
(396, 'متطلبات البرمجة والربط المالي', 'مهمة مشتركة', 'مراجعة ضوابط تسوية مستحقات الكباتن أسبوعياً أو يومياً وتحديد الحد الأدنى للسحب والرسوم البنكية', 'هاني وعمرو وموفق', 'قيد التحديد', FALSE, '', NULL),
(397, 'متطلبات البرمجة والربط المالي', 'مهمة مالية وقانونية', 'إعداد تقارير ضريبة القيمة المضافة والضرائب المستحقة على عمولة الشركة من الرحلات لضمان السلامة الضريبية منذ اليوم الأول', 'هاني والمحامي', 'مطلوبة', FALSE, '', NULL),
(398, 'متطلبات البرمجة والربط المالي', 'مهمة مالية', 'فحص تكامل الحسابات المالية للمشروع داخل دفتر القيود العام الإلكتروني ومطابقته التامة مع تقارير كشف الحساب البنكي', 'هاني', 'دورية عند التشغيل', FALSE, '', NULL),
(399, 'تفاصيل خطة المراحل الخمس للتطبيقات', 'مهمة مشتركة', 'تحديد متطلبات تسليم المرحلة الأولى بفحص قواعد البيانات وبيئة التشغيل المحلية دون الاعتماد على خوادم المطور الخاصة', 'سامح ياسين وشركة قيمة تك', 'واجب تنفيذها', FALSE, '', NULL),
(400, 'تفاصيل خطة المراحل الخمس للتطبيقات', 'مهمة مشتركة', 'إلزام المطور بإغلاق الثغرة الخاصة بتدفق الماليات وضمان عدم إمكانية تصفير أو تزوير رصيد المحفظة من جهة التطبيق', 'سامح ياسين وشركة قيمة تك', 'واجب تنفيذها', FALSE, '', NULL),
(401, 'تفاصيل خطة المراحل الخمس للتطبيقات', 'مهمة مشتركة', 'تسليم مسار تكامل بوابة برودنت للرسائل في تطبيق فور بي واجتياز تجربة إرسال الرسائل الحقيقية لكل شبكات المحمول المصرية', 'سامح ياسين وبرودنت والمطور', 'جاري', FALSE, '', NULL),
(402, 'تفاصيل خطة المراحل الخمس للتطبيقات', 'مهمة مشتركة', 'مراجعة وإغلاق الثغرة الخاصة بمشاركة الموقع الجغرافي لمنع تزييف الإحداثيات أو انتحال مواقع الكباتن بالبرامج الوهمية', 'سامح ياسين والمطور', 'مطلوبة', FALSE, '', NULL),
(403, 'تفاصيل خطة المراحل الخمس للتطبيقات', 'مهمة مشتركة', 'استلام النسخة النهائية المعدلة من لوحة تحكم الإدارة وتشغيلها وتدريب عمرو وموفق ومحلل البيانات عليها بالكامل', 'سامح ياسين وعمرو وموفق ومحلل البيانات', 'مرحلة قادمة', FALSE, '', NULL),
(404, 'تفاصيل خطة المراحل الخمس للتطبيقات', 'مهمة مشتركة', 'مراجعة أداء تطبيق وكالة على الأندرويد والآيفون وفحص ثباته بعد استلام السورس كود والاختبارات', 'سامح ياسين وفريق الجودة', 'مرحلة تالية', FALSE, '', NULL),
(405, 'تفاصيل خطة المراحل الخمس للتطبيقات', 'مهمة مشتركة', 'استكمال برمجة الشاشات الثلاثين بالمائة المتبقية من تطبيق داره ومطابقتها مع دليل التصميم المعتمد', 'سامح ياسين والمطور', 'مرحلة لاحقة', FALSE, '', NULL),
(414, 'مهام يومية ومستمرة للفريق الكامل', 'مهمة فردية ومشتركة', 'متابعة عماد يومياً للتجهيزات الفيزيائية بالمعادي والربط مع المصرية للاتصالات وجهاز تنظيم النقل البري', 'عماد', 'جارية يومياً', FALSE, '', NULL),
(415, 'مهام يومية ومستمرة للفريق الكامل', 'مهمة يومية', 'متابعة سامح ياسين يومياً لتنفيذ البنود العشرين مع المطور وفحص التسليمات وتشغيل السيرفرات', 'سامح ياسين', 'جارية يومياً', FALSE, '', NULL),
(416, 'مهام يومية ومستمرة للفريق الكامل', 'مهمة يومية', 'متابعة هاني يومياً لاعتمادات المشتريات وتقفيل الفواتير الضريبية وعقود فوري وحسابات منظومة التطبيقات الثلاثة', 'هاني', 'جارية يومياً', FALSE, '', NULL),
(417, 'مهام يومية ومستمرة للفريق الكامل', 'مهمة قيادية', 'متابعة فهد الدورية لكافة مسارات الاستثمار والقرارات المفصلية في مشاوير والتطبيقات الثلاثة والتسويق', 'فهد', 'جارية يومياً', FALSE, '', NULL),
(418, 'مهام يومية ومستمرة للفريق الكامل', 'مهمة مشتركة', 'متابعة عمرو وموفق لاختبارات الكباتن والركاب الميدانية وبناء نصوص الرد والسياسات التشغيلية قبل التوظيف الكامل للكول سنتر', 'عمرو وموفق', 'جارية يومياً', FALSE, '', NULL),
(419, 'مهام يومية ومستمرة للفريق الكامل', 'مهمة مشتركة', 'تنفيذ أحمد عبيد للمهام الهندسية المساندة لمتابعة أجهزة المكتب وتجهيز بيئات العمل والاختبارات التقنية', 'أحمد عبيد وسامح ياسين', 'جارية', FALSE, '', NULL),
(421, 'مهام يومية ومستمرة للفريق الكامل', 'مهمة مشتركة', 'تنسيق علي لتوريد وتركيب كاميرات المعادي بمقر المعادي', 'علي وهاني وسامح ياسين', 'جارية', FALSE, '', NULL),
(422, 'مهام يومية ومستمرة للفريق الكامل', 'مهمة مشتركة', 'إعداد تقارير يومية واضحة بين القيادة الهندسية والقيادة المالية والمالك حول نسب الإنجاز الأسبوعية والانحرافات عن الجدول', 'عماد وسامح ياسين وهاني وفهد', 'ممارسة مطلوبة', FALSE, '', NULL),
(423, 'قائمة الضوابط التشغيلية الإضافية', 'مهمة إدارية', 'التأكد من وجود كرسي ومكتب مريح وإضاءة جيدة لكل موظف من السبعة عشر موظفاً بالقاعة الكبرى لتقليل الإجهاد في ورديات العمل', 'هاني', 'جاري التجهيز', FALSE, '', NULL),
(424, 'قائمة الضوابط التشغيلية الإضافية', 'قاعدة إدارية', 'توفير خطة نظافة وصيانة يومية لمقر المعادي وغرفة السيرفرات ومنع الأكل والمشروبات داخل غرفة السيرفرات نهائياً', 'سامح ياسين', 'معتمدة', FALSE, '', NULL),
(425, 'قائمة الضوابط التشغيلية الإضافية', 'مهمة إدارية', 'تجهيز مخزن أو دولاب إداري مغلق للمهمات والملحقات الاحتياطية مثل الكابلات ولوحات المفاتيح وسماعات الكول سنتر', 'سامح ياسين', 'مقترحة', FALSE, '', NULL),
(426, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة صيانة وقائية', 'فرض جدول تدوير وتجربة واستبدال لبطاريات جهاز حماية الكهرباء بالراك كل عام ونصف لمنع التوقف المفاجئ', 'عماد وسامح ياسين', 'خطة مستقبلية', FALSE, '', NULL),
(427, 'قائمة الضوابط التشغيلية الإضافية', 'مهمة مشتركة', 'عمل جرد شهري شامل لكافة الأصول الثابتة في المقر ومطابقتها مع الفواتير الضريبية المسجلة لدى الإدارة المالية', 'هاني وسامح ياسين', 'خطة تشغيلية', FALSE, '', NULL),
(428, 'قائمة الضوابط التشغيلية الإضافية', 'قرار تشغيلي', 'إعداد قناة تواصل طارئة ومغلقة لقيادات العمليات والتقنية والمالك عند حدوث أعطال عامة أو بلاغات طوارئ خطيرة على الطريق', 'فهد وعماد وسامح ياسين وعمرو وموفق', 'قيد التفعيل', FALSE, '', NULL),
(429, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة تحفيزية', 'توفير حوافز ومكافآت شهرية لأفضل كابتن تقييماً وأكثر موظف خدمة عملاء سرعة ودقة في إغلاق التذاكر', 'عمرو وموفق وهاني', 'فكرة تشغيلية', FALSE, '', NULL),
(430, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة مستقبلية', 'دراسة ربط خدمة عملاء تطبيق فور بي لاحقاً بدردشة نصية ذكية أولية قبل تحويل المشكلة للموظف البشري لتخفيف الضغط', 'سامح ياسين وعمرو وموفق', 'فكرة تطويرية لاحقة', FALSE, '', NULL),
(431, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة تسويقية', 'إطلاق برنامج سفراء من الكباتن الأوائل لجلب كباتن جدد مقابل مكافآت ترشيح مدروسة في فترة الانتشار الأولى', 'عمرو وموفق ووكالة التسويق', 'فكرة توسعية', FALSE, '', NULL),
(432, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة مستقبلية', 'دراسة إضافة خدمات اشتراكات للمدارس والشركات لتوصيل الموظفين والطلاب بباقات شهرية ثابتة عبر أسطول فور بي', 'فهد وعمرو وموفق وهاني', 'رؤية توسعية', FALSE, '', NULL),
(433, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة تشغيلية', 'تفعيل نظام التوثيق الميداني لحوادث الطريق أو تلفيات الشحنات في داره بالصور الفورية المختومة بالوقت والموقع', 'سامح ياسين وموفق والمطور', 'مطلوبة في داره', FALSE, '', NULL),
(434, 'قائمة الضوابط التشغيلية الإضافية', 'مهمة مشتركة', 'مراجعة اتفاقيات مستوى الخدمة مع شركات الاتصالات وبوابات الدفع لتضمين بنود تعويض أو دعم فني فوري على مدار الساعة', 'محمد مصطفى وعماد وسامح ياسين', 'قيد المراجعة', FALSE, '', NULL),
(435, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة إدارية مستقبلية', 'وضع خطة متكاملة لإعادة تدوير أو ترقية الأجهزة بعد ثلاث سنوات من التشغيل لضمان استمرار سرعة غرفة العمليات', 'هاني وسامح ياسين', 'رؤية بعيدة', FALSE, '', NULL),
(436, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة مستقبلية', 'فحص إمكانية تشغيل تطبيق فور بي والخدمات المساندة في مناطق الساحل الشمالي والمدن السياحية موسمياً عند استقرار القاهرة', 'فهد وعمرو وموفق', 'فكرة موسمية', FALSE, '', NULL),
(437, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة تجارية مستقبلية', 'دراسة فتح حسابات للشركات والمؤسسات لرحلات مناديبها وموظفيها بفواتير شهرية مجمعة ومعتمدة ضريبياً', 'هاني وعمرو وموفق وفهد', 'فكرة مبيعات للشركات', FALSE, '', NULL),
(438, 'قائمة الضوابط التشغيلية الإضافية', 'فكرة مستقبلية', 'مراجعة شروط السلامة والتأمين على المركبات والكباتن بالتنسيق مع شركات التأمين لتوفير مظلة أمان جاذبة للسائقين', 'محمد مصطفى وهاني وعمرو', 'قيد الدراسة', FALSE, '', NULL),
(439, 'قائمة الضوابط التشغيلية الإضافية', 'قرار مشتريات', 'وضع معايير دقيقة لاختيار وشراء الشاشات والطابعات والأجهزة المكتبية القادمة بحيث تكون من طراز موحد يسهل صيانته وقطع غياره', 'عماد وسامح ياسين', 'معتمد', FALSE, '', NULL),
(440, 'قائمة الضوابط التشغيلية الإضافية', 'مهمة مشتركة', 'تأسيس أرشيف ورقي ورقمي موحد داخل مقر المعادي يحفظ أصول كافة العقود والفواتير والتراخيص وموافقات الجهات الحكومية', 'هاني والمحامي', 'جاري', FALSE, '', NULL)
ON CONFLICT (id) DO UPDATE SET
  category = EXCLUDED.category,
  kind = EXCLUDED.kind,
  title = EXCLUDED.title,
  owners = EXCLUDED.owners,
  status = EXCLUDED.status;

-- 31. Archived Questions Reference Log
INSERT INTO public.archived_questions (id, original_id, category, question, archive_reason, archived_at)
VALUES
('arch-group-decisions-36', 'q-001 .. q-036', 'القرارات المعتمدة (36)', 'تم نقل القرارات الـ 36 المحسومة بإجاباتها الكاملة إلى جدول decisions_log المستقل لحمايتها من أي تصفير.', 'محسومة وموثقة في decisions_log مع تنبيه needs_review للبنود الـ 6 المتعارضة أو الملغاة', '2026-11-30T00:00:00Z'),
('arch-group-registry-450', 'reg-audit-001 .. reg-audit-450', 'تدقيق السجل الشامل (450 بنداً)', 'أسئلة تدقيق السجل الصفّية الـ 450 (سؤال لكل سطر في السجل الشامل).', 'استُبدلت بأعمدة verified / verified_by / verified_at للمراجعة المباشرة داخل شاشة السجل الشامل', '2026-11-30T00:00:00Z'),
('arch-group-cleaning-50', 'clean-001 .. clean-050', 'تنظيف البيانات وتوحيد الحالات (50 بنداً)', 'تعليمات تنظيف الأرقام الوهمية والفراغات وتوحيد مفردات المهام وفصل تكرار الفواتير.', 'تم تنفيذها تقنياً في قاعدة البيانات والبذور مباشرة بدلاً من طرحها كأسئلة', '2026-11-30T00:00:00Z'),
('arch-group-out-of-scope', 'legacy-out-of-scope', 'بنود خارج النطاق المعتمد', 'بنود وأسئلة خارج نطاق الشركة الحالي (مشاريع وأنشطة غير معتمدة أو مفصولة تماماً عن CRM الشركة).', 'أُزيلت بناءً على قرارات صاحب المشروع للتركيز على التطبيقات الثلاثة والمقر والبنية التحتية فقط', '2026-11-30T00:00:00Z')
ON CONFLICT (id) DO UPDATE SET
  category = EXCLUDED.category,
  question = EXCLUDED.question,
  archive_reason = EXCLUDED.archive_reason;

-- Disable RLS across all Meshawir, CRM, RBAC, Operational, Questions & Workspace tables
DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY[
    'app_users','marketing_topics','task_assignments','approval_requests','dashboard_questions',
    'decisions_log','suppliers','invoices','payment_schedule','sla_agreements','backup_jobs',
    'audit_log','master_registry','archived_questions',
    'hardware_assets','telecom_lines','domains','wanted_domains','providers','api_keys',
    'sites','payments','apps','deliverables','team',
    'documents','legal_records','operations_cases','ledger_entries',
    'meshawir_enterprises','projects','meshawir_project_milestones','meshawir_team_profiles',
    'service_providers','meshawir_quotations','meshawir_server_racks','meshawir_rack_devices',
    'meshawir_rack_ports','meshawir_4b_leased_lines','meshawir_cctv_cameras','meshawir_voip_extensions',
    'mashweer_emails','meshawir_domains','project_tasks','meshawir_facility_zones',
    'hardware_inventory','meshawir_legal_dossiers','system_inquiries',
    'meshawir_general_ledger','meshawir_verification_checks','meshawir_joint_tasks',
    'meshawir_floorplan_state'
  ] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=t) THEN
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO anon, authenticated', t);
    END IF;
  END LOOP;
END $$;
