-- ============================================================================
-- مشاوير للمنصات الرقمية (4B Unified CRM) — Clean Database Export (PostgreSQL / Supabase)
-- Generated: 2026-12-17T19:40:56.782Z
-- Tasks (Super Admin): 5 | Approved Records: 10 | Deliverables: 10 | Infra Steps: 6
-- Consolidated Clean Export (0 duplicates, 0 legacy question bank clutter)
-- ============================================================================

-- WARNING: This permanently deletes everything inside public schema.
-- The Supabase project URL and project itself remain unchanged.

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. CLEAN SLATE RESET (DROP & RECREATE PUBLIC SCHEMA FOR FRESH START)
-- ----------------------------------------------------------------------------
DROP SCHEMA IF EXISTS public CASCADE;

CREATE SCHEMA public;

ALTER SCHEMA public OWNER TO postgres;

-- Restore basic Supabase schema permissions
GRANT ALL ON SCHEMA public TO postgres, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. COMPANY SETTINGS
-- ----------------------------------------------------------------------------
CREATE TABLE public.company_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  company_id TEXT NOT NULL UNIQUE DEFAULT 'default-company',
  company_name TEXT NOT NULL DEFAULT 'مشاوير للمنصات الرقمية',
  company_tagline TEXT NOT NULL DEFAULT '',
  legal_name TEXT DEFAULT '',
  tax_id TEXT DEFAULT '',
  commercial_register TEXT DEFAULT '',
  primary_domain TEXT DEFAULT '',
  hq_label TEXT DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'EGP',
  timezone TEXT NOT NULL DEFAULT 'Africa/Cairo',
  logo_url TEXT DEFAULT '',
  departments JSONB NOT NULL DEFAULT '[]'::jsonb,
  branches JSONB NOT NULL DEFAULT '[]'::jsonb,
  projects JSONB NOT NULL DEFAULT '[]'::jsonb,
  initialized BOOLEAN NOT NULL DEFAULT TRUE,
  legacy_zeroed_at TIMESTAMPTZ,
  updated_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.company_settings (
  id, company_id, company_name, company_tagline, legal_name, tax_id, commercial_register, primary_domain, hq_label, currency_code, timezone, logo_url, departments, branches, projects, initialized, updated_by
) VALUES (
  'default', 'default-company', 'مشاوير للمنصات الرقمية', 'المنظومة الموحدة لإدارة تطبيق 4B والعمليات التشغيلية والمقر الرئيسي بالمعادي', 'شركة مشاوير للمنصات الرقمية وخدمات النقل الذكي ذ.م.م', '757315518', '662709268', 'mashawer.com.eg', '1، 6056 مدينة المعراج - بجوار كارفور زهراء المعادي - البساتين - القاهرة (المساحة التشغيلية 25.91م × 20.94م)', 'EGP', 'Africa/Cairo', '/assets/aistudio/4B_2b153a4a.png', '[{"id":"dept-exec","name":"الإدارة التنفيذية","headName":"","description":""},{"id":"dept-fin","name":"الإدارة المالية","headName":"","description":""},{"id":"dept-ops","name":"إدارة العمليات","headName":"","description":""},{"id":"dept-tech","name":"إدارة التكنولوجيا","headName":"","description":""},{"id":"dept-cs","name":"خدمة العملاء","headName":"","description":""},{"id":"dept-mkt","name":"التسويق والدعاية","headName":"","description":""},{"id":"dept-legal","name":"الشؤون القانونية","headName":"","description":""}]'::jsonb, '[]'::jsonb, '[{"id":"proj-4b-unified","code":"4B","name":"تطبيق 4B الموحد (الركاب والكباتن ولوحة العمليات)"},{"id":"proj-maadi-hq","code":"MAADI-HQ","name":"البنية التحتية وغرفة الخوادم بمقر المعادي"}]'::jsonb, TRUE, 'سامح'
);

-- ----------------------------------------------------------------------------
-- 2. APP USERS (RBAC ROSTER — 19 ACCOUNTS)
-- ----------------------------------------------------------------------------
CREATE TABLE public.app_users (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  username TEXT NOT NULL,
  display_label TEXT NOT NULL,
  job_title TEXT DEFAULT '',
  department TEXT DEFAULT '',
  role_category TEXT NOT NULL DEFAULT 'employee',
  role_preset TEXT NOT NULL DEFAULT 'general_staff',
  account_type TEXT NOT NULL DEFAULT 'internal',
  linked_partner_id TEXT DEFAULT '',
  linked_partner_code TEXT DEFAULT '',
  voip_ext TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  zoho_email TEXT DEFAULT '',
  assigned_device TEXT DEFAULT '',
  admin_note TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  can_add BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit BOOLEAN NOT NULL DEFAULT FALSE,
  can_export BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_costs BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_admin_details BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve_financials BOOLEAN NOT NULL DEFAULT FALSE,
  allowed_views JSONB NOT NULL DEFAULT '[]'::jsonb,
  exportable_views JSONB NOT NULL DEFAULT '[]'::jsonb,
  granular_actions JSONB NOT NULL DEFAULT '["view"]'::jsonb,
  view_permissions JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'investor-abu-khaled', 'default-company', 'fahd', 'فهد', 'الإدارة التنفيذية والشريك المؤسس', 'الإدارة التنفيذية', 'admin', 'admin', 'internal', '', '', '100', '', '', '', 'الإدارة التنفيذية والاعتمادات العليا للمجموعة · Wave 100', TRUE, FALSE, FALSE, FALSE, FALSE, TRUE, FALSE, FALSE, '["dash","dash-alerts","owner-briefing","approvals","org-hub","org-sop","org-external","task-routing","documents","legal-workspace","ops-workspace","cs-workspace","marketing","marketing-budget","eco-4b","eco-4b-b2b","app-workspace","partners","partner-inspections","partner-accounts","payments","eco-finance","eco-ledger","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"dash-alerts":{"view":true,"add":false,"edit":false},"owner-briefing":{"view":true,"add":false,"edit":false},"approvals":{"view":true,"add":false,"edit":false},"org-hub":{"view":true,"add":false,"edit":false},"org-sop":{"view":true,"add":false,"edit":false},"org-external":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"legal-workspace":{"view":true,"add":false,"edit":false},"ops-workspace":{"view":true,"add":false,"edit":false},"cs-workspace":{"view":true,"add":false,"edit":false},"marketing":{"view":true,"add":false,"edit":false},"marketing-budget":{"view":true,"add":false,"edit":false},"eco-4b":{"view":true,"add":false,"edit":false},"eco-4b-b2b":{"view":true,"add":false,"edit":false},"app-workspace":{"view":true,"add":false,"edit":false},"partners":{"view":true,"add":false,"edit":false},"partner-inspections":{"view":true,"add":false,"edit":false},"partner-accounts":{"view":true,"add":false,"edit":false},"payments":{"view":true,"add":false,"edit":false},"eco-finance":{"view":true,"add":false,"edit":false},"eco-ledger":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'admin-hany', 'default-company', 'hany', 'هاني', 'المدير المالي', 'الإدارة المالية', 'team_lead', 'cfo', 'internal', '', '', '200', '', 'finance@mashawer.com.eg', 'لابتوب Dell 3550', 'المدير المالي واعتماد الفواتير والضرائب والتسويات · نطاق Wave 200، 201–202+', TRUE, FALSE, FALSE, FALSE, FALSE, TRUE, FALSE, FALSE, '["dash","approvals","eco-finance","eco-ledger","payments","task-routing","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"approvals":{"view":true,"add":false,"edit":false},"eco-finance":{"view":true,"add":false,"edit":false},"eco-ledger":{"view":true,"add":false,"edit":false},"payments":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'lawyer-mostafa', 'default-company', 'm.mostafa', 'محمد مصطفى', 'المستشار القانوني والتراخيص (مكتب أ/ محمد مصطفى)', 'الشؤون القانونية', 'team_lead', 'legal', 'internal', '', '', '300', '', '', '', 'مكتب أ/ محمد مصطفى — المستشار القانوني والتراخيص (مكتب معيّن بأجر ثابت) · Wave 300', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","legal-workspace","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"legal-workspace":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'ops-mowaffaq', 'default-company', 'mowaffaq', 'موفق', 'قائد التشغيل الميداني', 'إدارة العمليات', 'team_lead', 'ops', 'internal', '', '', '701', '', 'support@mashawer.com.eg', 'لابتوب Dell 3550', 'قائد التشغيل الميداني واستقطاب الكباتن والدعم · Wave 701', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","ops-workspace","app-workspace","partners","partner-inspections","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"ops-workspace":{"view":true,"add":false,"edit":false},"app-workspace":{"view":true,"add":false,"edit":false},"partners":{"view":true,"add":false,"edit":false},"partner-inspections":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'ops-amr', 'default-company', 'amr', 'عمرو', 'قائد أسطول 4B', 'إدارة العمليات', 'team_lead', 'app_4b_ops', 'internal', '', '', '700', '', 'operations@mashawer.com.eg', 'لابتوب Dell 3550', 'قائد أسطول 4B وتشغيل التطبيق والشركاء · Wave 700', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","documents","ops-workspace","partners","partner-inspections","partner-accounts","eco-4b","eco-4b-b2b","app-workspace","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"ops-workspace":{"view":true,"add":false,"edit":false},"partners":{"view":true,"add":false,"edit":false},"partner-inspections":{"view":true,"add":false,"edit":false},"partner-accounts":{"view":true,"add":false,"edit":false},"eco-4b":{"view":true,"add":false,"edit":false},"eco-4b-b2b":{"view":true,"add":false,"edit":false},"app-workspace":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'mkt-mohsen', 'default-company', 'm.mohsen', 'محمد محسن', 'مدير التسويق والحملات', 'التسويق والدعاية', 'team_lead', 'marketing_head', 'internal', '', '', '', '', '', '', 'إدارة التسويق والحملات والدعاية', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","marketing","task-routing","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"marketing":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'mkt-m-ashraf', 'default-company', 'm.ashraf', 'محمد أشرف', 'مسؤول الدعاية والإعلان', 'التسويق والدعاية', 'employee', 'marketing_sub', 'internal', '', '', '', '', '', '', 'مسؤول الدعاية والإعلان والحملات', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","marketing","task-routing","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"marketing":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'eng-sameh', 'default-company', 'sameh', 'سامح', 'المشرف العام ومدير النظام وإدارة التكنولوجيا', 'إدارة التكنولوجيا', 'super_admin', 'owner_exec', 'internal', '', '', '400', '', 'admin@mashawer.com.eg, info@mashawer.com.eg', 'لابتوب HP ZBook + محطة عمل HP Z440 #2 (بمكتب التكنولوجيا)', 'المشرف العام والمسؤول الأول والأخير عن النظام · Wave 400', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, '["dash","dash-alerts","task-routing","documents","legal-workspace","ops-workspace","cs-workspace","approvals","app-workspace","eco-4b","eco-4b-b2b","org-hub","org-sop","org-external","marketing","marketing-budget","partners","partner-inspections","partner-accounts","apps","deliverables","team","hardware_assets","telecom_lines","domains","providers","sites","payments","archive-c","archive-questions","company-setup","permissions","settings","settings-sync","settings-alerts","settings-audit","handover","floorplan","rack","broadnet-sms","eco-infra","eco-finance","eco-ledger","future-projects","api_keys"]'::jsonb, '["dash","dash-alerts","task-routing","documents","legal-workspace","ops-workspace","cs-workspace","approvals","app-workspace","eco-4b","eco-4b-b2b","org-hub","org-sop","org-external","marketing","marketing-budget","partners","partner-inspections","partner-accounts","apps","deliverables","team","hardware_assets","telecom_lines","domains","providers","sites","payments","archive-c","archive-questions","company-setup","permissions","settings","settings-sync","settings-alerts","settings-audit","handover","floorplan","rack","broadnet-sms","eco-infra","eco-finance","eco-ledger","future-projects","api_keys"]'::jsonb, '["view","create","edit","delete","approve","reject","assign","export","import","download","upload","print","archive","restore","share","manage_permissions"]'::jsonb, NULL
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'eng-emad', 'default-company', 'emad', 'عماد', 'مهندس النظم والبنية التحتية والشبكات والسنترال', 'إدارة التكنولوجيا', 'team_lead', 'it', 'internal', '', '', '401', '', '', 'محطة عمل HP Z440 #1 (بمكتب التكنولوجيا — Proxmox VE)', 'إدارة الراك 27U والشبكة والفايروول ER8411 والسنترال 604A · Wave 401', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","documents","floorplan","rack","hardware_assets","handover","eco-infra","app-workspace","telecom_lines","domains","providers","sites","api_keys","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"floorplan":{"view":true,"add":false,"edit":false},"rack":{"view":true,"add":false,"edit":false},"hardware_assets":{"view":true,"add":false,"edit":false},"handover":{"view":true,"add":false,"edit":false},"eco-infra":{"view":true,"add":false,"edit":false},"app-workspace":{"view":true,"add":false,"edit":false},"telecom_lines":{"view":true,"add":false,"edit":false},"domains":{"view":true,"add":false,"edit":false},"providers":{"view":true,"add":false,"edit":false},"sites":{"view":true,"add":false,"edit":false},"api_keys":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'eng-obeid', 'default-company', 'a.obeid', 'أحمد عبيد', 'الدعم التقني وفحص النسخ والتجارب الميدانية', 'إدارة التكنولوجيا', 'employee', 'it', 'internal', '', '', '402', '', '', 'جهاز مكتبي Dell OptiPlex', 'الدعم التقني وفحص النسخ والتجارب الميدانية · Wave 402', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","documents","floorplan","rack","hardware_assets","app-workspace","telecom_lines","domains","providers","sites","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"floorplan":{"view":true,"add":false,"edit":false},"rack":{"view":true,"add":false,"edit":false},"hardware_assets":{"view":true,"add":false,"edit":false},"app-workspace":{"view":true,"add":false,"edit":false},"telecom_lines":{"view":true,"add":false,"edit":false},"domains":{"view":true,"add":false,"edit":false},"providers":{"view":true,"add":false,"edit":false},"sites":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'eng-mohanad', 'default-company', 'mohanad', 'مهند هشام رشاد', 'مهندس برمجيات React.js / Next.js وتكنولوجيا المعلومات', 'إدارة التكنولوجيا', 'employee', 'it', 'internal', '', '', '403', '01141842910', 'mohandhisham4@gmail.com', '', 'على قائمة التعيينات · بكالوريوس علوم الحاسب جامعة عين شمس 2025 · Wave 403', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","documents","floorplan","rack","hardware_assets","handover","eco-infra","app-workspace","telecom_lines","domains","providers","sites","api_keys","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"floorplan":{"view":true,"add":false,"edit":false},"rack":{"view":true,"add":false,"edit":false},"hardware_assets":{"view":true,"add":false,"edit":false},"handover":{"view":true,"add":false,"edit":false},"eco-infra":{"view":true,"add":false,"edit":false},"app-workspace":{"view":true,"add":false,"edit":false},"telecom_lines":{"view":true,"add":false,"edit":false},"domains":{"view":true,"add":false,"edit":false},"providers":{"view":true,"add":false,"edit":false},"sites":{"view":true,"add":false,"edit":false},"api_keys":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'cand-omar-da', 'default-company', 'c.omar', 'عمر', 'محلل بيانات (Data Analysis) — تحت إدارة موفق', 'إدارة العمليات', 'employee', 'cs', 'internal', '', '', '702', '', '', '', 'مرشح / غير معيّن بعد — تحويلة Wave 702 (تُفعّل عند المباشرة)', FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","cs-workspace","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"cs-workspace":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'cand-ali-sc', 'default-company', 'c.ali', 'علي', 'سوبر كابتن ميداني خارجي (Super Captain)', 'إدارة العمليات', 'employee', 'cs', 'internal', '', '', '703', '', '', '', 'دور ميداني مساند ضمن إدارة العمليات — تحويلة Wave 703 (تُفعّل عند المباشرة)', FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","cs-workspace","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"cs-workspace":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'cand-cs-mostafa', 'default-company', 'c.mostafa', 'مصطفى', 'مدير الكول سنتر (Call Center Manager)', 'خدمة العملاء', 'employee', 'cs', 'internal', '', '', '500', '', '', '', 'مرشح / غير معيّن بعد — تحويلة Wave 500 (تُفعّل عند المباشرة)', FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","cs-workspace","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"cs-workspace":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'cand-cs-safaa', 'default-company', 'c.safaa', 'صفاء', 'خدمة العملاء (Call Center Agent)', 'خدمة العملاء', 'employee', 'cs', 'internal', '', '', '501', '', '', '', 'على قائمة التعيينات — تحويلة Wave 501 (تُفعّل عند المباشرة)', FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","cs-workspace","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"cs-workspace":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'cand-cs-ahd', 'default-company', 'c.ahd', 'عهد', 'خدمة العملاء (Call Center Agent)', 'خدمة العملاء', 'employee', 'cs', 'internal', '', '', '502', '', '', '', 'على قائمة التعيينات — تحويلة Wave 502 (تُفعّل عند المباشرة)', FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","cs-workspace","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"cs-workspace":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'cand-cs-khaled', 'default-company', 'c.khaled', 'خالد', 'خدمة العملاء (Call Center Agent)', 'خدمة العملاء', 'employee', 'cs', 'internal', '', '', '503', '', '', '', 'مرشح / غير معيّن بعد — تحويلة Wave 503 (تُفعّل عند المباشرة)', FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["dash","task-routing","cs-workspace","documents","settings"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"dash":{"view":true,"add":false,"edit":false},"task-routing":{"view":true,"add":false,"edit":false},"cs-workspace":{"view":true,"add":false,"edit":false},"documents":{"view":true,"add":false,"edit":false},"settings":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'acc-partner-mokattam', 'default-company', 'prt_mokattam', 'ورشة المقطم لصيانة السيارات', 'شريك ميداني خارجي', 'شركاء الميدان', 'employee', 'field_partner', 'external_partner', 'prt-mokattam-001', 'PRT-MKT-001', '', '+20 100 412 8890', '', '', 'حساب شريك ميداني خارجي (شاشة واحدة فقط) — PRT-MKT-001', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["partner-portal"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"partner-portal":{"view":true,"add":false,"edit":false}}'::jsonb
);
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions
) VALUES (
  'acc-partner-perfect', 'default-company', 'prt_perfect', 'مغسلة بيرفكت لغسيل السيارات', 'شريك ميداني خارجي', 'شركاء الميدان', 'employee', 'field_partner', 'external_partner', 'prt-perfect-002', 'PRT-PRF-002', '', '+20 101 553 2040', '', '', 'حساب شريك ميداني خارجي (شاشة واحدة فقط) — PRT-PRF-002', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, '["partner-portal"]'::jsonb, '[]'::jsonb, '["view"]'::jsonb, '{"partner-portal":{"view":true,"add":false,"edit":false}}'::jsonb
);

-- ----------------------------------------------------------------------------
-- 3. TASK ASSIGNMENTS (5 CLEAN TASKS)
-- ----------------------------------------------------------------------------
CREATE TABLE public.task_assignments (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  source_archive_id TEXT DEFAULT NULL,
  source_question_id TEXT DEFAULT NULL,
  task_title TEXT NOT NULL,
  category TEXT DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'متوسطة',
  status TEXT NOT NULL DEFAULT 'جاري',
  progress_pct INTEGER NOT NULL DEFAULT 0,
  assignee_user_id TEXT NOT NULL,
  assignee_name TEXT NOT NULL DEFAULT '',
  assignee_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  assigned_by TEXT NOT NULL DEFAULT '',
  assigned_to_superadmin BOOLEAN NOT NULL DEFAULT FALSE,
  notification_note TEXT DEFAULT '',
  assignee_response_note TEXT DEFAULT '',
  execution_updates JSONB NOT NULL DEFAULT '[]'::jsonb,
  checklist_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_date TEXT DEFAULT NULL,
  deferred_until TEXT DEFAULT NULL,
  auto_started_at TEXT DEFAULT NULL,
  due_date TEXT DEFAULT NULL,
  cancellation_reason TEXT DEFAULT '',
  reactivated_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, progress_pct, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, assignee_response_note, execution_updates, checklist_items, start_date, deferred_until, auto_started_at, due_date, cancellation_reason, reactivated_count
) VALUES (
  'TASK-CORE-01', 'default-company', NULL, NULL, 'تجهيز مقر المعادي والراك والشبكة والكاميرات والسنترال', 'البنية التحتية ومقر المعادي', 'عالية', 'مكتمل', 80, 'eng-sameh', 'سامح', '["eng-sameh"]'::jsonb, 'سامح', TRUE, '', '', '[]'::jsonb, '[{"id":"chk-core-01-1","text":"تأسيس مقر المعادي وغرفة السيرفر والراك 27U وسويتش Cisco 3850","done":true,"completedBy":"سامح","completedAt":"2026-12-17T19:40:56.777Z"},{"id":"chk-core-01-2","text":"تشغيل سيرفر Dell R640 ومحطات HP Z440 وشبكة المقر","done":true,"completedBy":"سامح","completedAt":"2026-12-17T19:40:56.777Z"},{"id":"chk-core-01-3","text":"تشغيل الإنترنت WE + فودافون 5G والسنترال 604A وكاميرات Hikvision","done":true,"completedBy":"سامح","completedAt":"2026-12-17T19:40:56.777Z"},{"id":"chk-core-01-4","text":"تفعيل WE Cloud وF5 WAF وSSL VPN وبريد Zoho والنطاق الرسمي","done":true,"completedBy":"سامح","completedAt":"2026-12-17T19:40:56.777Z"},{"id":"chk-core-01-5","text":"متبقي: استكمال UPS والبصمة وAccess Points وسماعات الكول سنتر","done":false}]'::jsonb, '2026-08-01', NULL, NULL, '2026-12-25', '', 0
);
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, progress_pct, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, assignee_response_note, execution_updates, checklist_items, start_date, deferred_until, auto_started_at, due_date, cancellation_reason, reactivated_count
) VALUES (
  'TASK-CORE-02', 'default-company', NULL, NULL, 'استلام تطبيق 4B والسورس كود والنشر بالمتاجر (21 يناير)', 'تطوير واستلام 4B', 'حرجة', 'جاري', 25, 'eng-sameh', 'سامح', '["eng-sameh"]'::jsonb, 'سامح', TRUE, '', '', '[]'::jsonb, '[{"id":"chk-core-02-1","text":"اعتماد الشاشات والهوية البصرية لتطبيق 4B الموحد","done":true,"completedBy":"سامح","completedAt":"2026-12-17T19:40:56.777Z"},{"id":"chk-core-02-2","text":"استلام السورس كود وملفات APK/AAB والتوثيق من قيمة تك","done":false},{"id":"chk-core-02-3","text":"ربط الدفع والرسائل والخرائط وCompreFace وLTRA واختبار الضغط","done":false},{"id":"chk-core-02-4","text":"رفع التطبيق على Google Play وApp Store للتدشين 21 يناير","done":false}]'::jsonb, '2026-10-01', NULL, NULL, '2027-01-21', '', 0
);
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, progress_pct, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, assignee_response_note, execution_updates, checklist_items, start_date, deferred_until, auto_started_at, due_date, cancellation_reason, reactivated_count
) VALUES (
  'TASK-CORE-03', 'default-company', NULL, NULL, 'ملف التراخيص وخطابات LTRA والعقود القانونية', 'الشؤون القانونية والتراخيص', 'حرجة', 'جاري', 25, 'eng-sameh', 'سامح', '["eng-sameh"]'::jsonb, 'سامح', TRUE, '', '', '[]'::jsonb, '[{"id":"chk-core-03-1","text":"استكمال ملف ترخيص النقل الذكي LTRA والتوافق التنظيمي","done":false},{"id":"chk-core-03-2","text":"توثيق عقود العمل والـ NDA ونقل الملكية الفكرية","done":false},{"id":"chk-core-03-3","text":"مراجعة الوضع القانوني والتسوية النهائية مع شركة قيمة تك","done":false},{"id":"chk-core-03-4","text":"اعتماد سياسة الخصوصية وشروط الاستخدام الرسمية","done":true,"completedBy":"سامح","completedAt":"2026-12-17T19:40:56.777Z"}]'::jsonb, '2026-10-01', NULL, NULL, '2027-01-15', '', 0
);
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, progress_pct, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, assignee_response_note, execution_updates, checklist_items, start_date, deferred_until, auto_started_at, due_date, cancellation_reason, reactivated_count
) VALUES (
  'TASK-CORE-04', 'default-company', NULL, NULL, 'تشغيل الشركاء الميدانيين وباقات B2B والتسويق', 'التشغيل والشركاء والتسويق', 'عالية', 'جاري', 33, 'eng-sameh', 'سامح', '["eng-sameh"]'::jsonb, 'سامح', TRUE, '', '', '[]'::jsonb, '[{"id":"chk-core-04-1","text":"تفعيل مراكز الفحص الشريكة واعتماد مركبات الكباتن عبر CRM","done":true,"completedBy":"سامح","completedAt":"2026-12-17T19:40:56.777Z"},{"id":"chk-core-04-2","text":"إعداد عروض باقات B2B للشركات والمصانع (لامبادا وأوشن فودز)","done":false},{"id":"chk-core-04-3","text":"تدشين الحملة التسويقية والهوية والصفحات الرسمية لإطلاق 21 يناير","done":false}]'::jsonb, '2026-11-01', NULL, NULL, '2027-01-21', '', 0
);
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, progress_pct, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, assignee_response_note, execution_updates, checklist_items, start_date, deferred_until, auto_started_at, due_date, cancellation_reason, reactivated_count
) VALUES (
  'TASK-CORE-05', 'default-company', NULL, NULL, 'المراجعة المالية والفواتير والاشتراكات السحابية', 'الإدارة المالية والفواتير', 'عالية', 'جاري', 33, 'eng-sameh', 'سامح', '["eng-sameh"]'::jsonb, 'سامح', TRUE, '', '', '[]'::jsonb, '[{"id":"chk-core-05-1","text":"مطابقة الفواتير الضريبية والإيجارات والأصول الثابتة بالمقر","done":true,"completedBy":"سامح","completedAt":"2026-12-17T19:40:56.777Z"},{"id":"chk-core-05-2","text":"اعتماد وسيلة الدفع المؤسسية لاشتراكات المتاجر والسحابة والخرائط","done":false},{"id":"chk-core-05-3","text":"جدولة سداد مستحقات WE Cloud وF5 WAF وإعداد التقارير الضريبية","done":false}]'::jsonb, '2026-10-01', NULL, NULL, '2027-01-15', '', 0
);

-- ----------------------------------------------------------------------------
-- 4. COMPANY APPROVED RECORDS (10 ORDERED FACTS)
-- ----------------------------------------------------------------------------
CREATE TABLE public.company_approved_records (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  record_number INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 10,
  section TEXT NOT NULL,
  title TEXT NOT NULL,
  value_summary TEXT NOT NULL DEFAULT '',
  structured_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_archive_id TEXT DEFAULT NULL,
  source_question_id TEXT DEFAULT NULL,
  approved_by TEXT NOT NULL DEFAULT '',
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-01', 'default-company', 1, 10, 'identity', 'الهوية التجارية والمقر', 'مشاوير للمنصات الرقمية — تطبيق 4B الموحد — مقر المعادي (إطلاق 21 يناير)', '{}'::jsonb, NULL, NULL, 'سامح'
);
INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-02', 'default-company', 2, 20, 'legal', 'السجل والبيانات الضريبية', 'شركة مشاوير للمنصات الرقمية — ملف ضريبي وسجل تجاري ومستندات معتمدة', '{}'::jsonb, NULL, NULL, 'سامح'
);
INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-03', 'default-company', 3, 30, 'apps', 'منظومة التطبيق الموحدة', 'تطبيق 4B الموحد للركاب والكباتن ولوحة العمليات (Android · iOS · Web)', '{}'::jsonb, NULL, NULL, 'سامح'
);
INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-04', 'default-company', 4, 40, 'infrastructure', 'البنية التحتية السحابية', 'WE Cloud (حساب E6248558) · F5 WAF · 7 رخص SSL VPN · Zoho Mail', '{}'::jsonb, NULL, NULL, 'سامح'
);
INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-05', 'default-company', 5, 50, 'infrastructure', 'عتاد مقر المعادي والشبكات', 'راك 27U · Cisco 3850 · Dell R640 · HP Z440 · Hikvision 16ch · سنترال 604A', '{}'::jsonb, NULL, NULL, 'سامح'
);
INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-06', 'default-company', 6, 60, 'infrastructure', 'خطوط الاتصال والإنترنت', 'راوتر ER8411 · WE Fiber/ADSL + Static IP · فودافون 5G · أرضي 0225177224', '{}'::jsonb, NULL, NULL, 'سامح'
);
INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-07', 'default-company', 7, 70, 'partners', 'بوابات الدفع والرسائل والخرائط', 'فوري / Paymob · BroadNet SMS · Google Maps API · Agora VoIP · Cloudinary', '{}'::jsonb, NULL, NULL, 'سامح'
);
INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-08', 'default-company', 8, 80, 'legal', 'الإطار التنظيمي والتعاقدي', 'ملف ترخيص LTRA (قانون 87/2018) · عقود قيمة تك · حقوق الملكية الفكرية', '{}'::jsonb, NULL, NULL, 'سامح'
);
INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-09', 'default-company', 9, 90, 'finance', 'الموقف المالي والفواتير', 'فواتير ضريبية مسجلة بسجل ETA وإيجارات مقر المعادي ومستحقات WE السنوية', '{}'::jsonb, NULL, NULL, 'سامح'
);
INSERT INTO public.company_approved_records (
  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'rec-4b-10', 'default-company', 10, 100, 'governance', 'الحوكمة وإدارة التشغيل', 'إدارة مركزية عبر المشرف العام وصلاحيات فريق العمل والشركاء الميدانيين', '{}'::jsonb, NULL, NULL, 'سامح'
);

-- ----------------------------------------------------------------------------
-- 5. APPS & PLATFORMS (1)
-- ----------------------------------------------------------------------------
CREATE TABLE public.apps (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  platforms TEXT DEFAULT '',
  start_date TEXT DEFAULT '',
  launch_date TEXT DEFAULT '',
  status TEXT DEFAULT '',
  design_pct INTEGER NOT NULL DEFAULT 0,
  build_pct INTEGER NOT NULL DEFAULT 0
);

INSERT INTO public.apps (id, name, description, platforms, start_date, launch_date, status, design_pct, build_pct) VALUES (
  'app-4b-unified', '4B الموحد', 'تطبيق 4B الموحد للركاب والكباتن ولوحة العمليات', 'Android · iOS · Web Admin', '2026-09-01', '2027-01-21', 'جاري — إطلاق 21 يناير', 90, 60
);

-- ----------------------------------------------------------------------------
-- 6. TAX & OPERATIONAL INVOICES (19)
-- ----------------------------------------------------------------------------
CREATE TABLE public.invoices (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  invoice_no TEXT NOT NULL,
  title TEXT NOT NULL,
  supplier_id TEXT DEFAULT NULL,
  issue_date TEXT DEFAULT '',
  subtotal NUMERIC(14,4) NOT NULL DEFAULT 0,
  vat NUMERIC(14,4) NOT NULL DEFAULT 0,
  total NUMERIC(14,4) NOT NULL DEFAULT 0,
  is_tax_invoice BOOLEAN NOT NULL DEFAULT TRUE,
  eta_uuid TEXT DEFAULT '',
  delivery_status TEXT NOT NULL DEFAULT 'قيد المراجعة',
  notes TEXT DEFAULT '',
  owner_approval_status TEXT DEFAULT 'pending_owner_approval',
  owner_approved_by TEXT DEFAULT NULL,
  owner_approved_at TEXT DEFAULT NULL,
  owner_approval_note TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-digital-dreams-4310', 'default-company', 'SO-4-4310', 'فاتورة ديجيتال دريمز ETA #SO-4-4310 (سنترال UCM6304A + راوتر ER8411 + هواتف + كابلات)', 'sup-digital-dreams', '2026-11-16', 52302.63, 7322.37, 59625, TRUE, 'DJS8K95P056MXPZYZ61QTH7M10', 'مؤكد ومعتمد', 'ضريبية ETA صحيحة (ب.ض 421164506): Grandstream UCM6304A (28,728.07) + TP-Link ER8411 (20,614.04) + 2x GRP2601P (2,631.58) + 5x Cat6 Patch Cord (328.95) + ض.ق.م 7,322.37 = 59,625.00 ج.م', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-we-e2359364', 'default-company', 'E-2359364', 'فاتورة WE Data الضريبية #E-2359364 (السحابة + WAF + IP Transit · نوفمبر/ديسمبر 2026)', 'sup-we', '2026-12-01', 132460.5, 18544.47, 151004.97, TRUE, '', 'مؤكد ومعتمد', 'حساب العميل E6248558 · حساب الفوترة BA6020802 · مستحق السداد خلال 15 يوماً (2026-12-16) · الأوامر: 6835363 + 6835362 + 6835316 + 6835361', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-broadnet-2026-668', 'default-company', 'SA/2026/668', 'فاتورة BroadNet الضريبية الإلكترونية #SA/2026/668 (20,000 SMS)', 'sup-broadnet', '2026-11-12', 4736, 663.04, 5399.04, TRUE, '15XYS9GFWGF1964VCZ4ZH77M10', 'مؤكد ومعتمد', 'فاتورة ETA مؤكدة · 20,000 رسالة (OTP + Bulk) · سداد InstaPay #901178292895 · ب.ض 557-967-759', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-qts-1169', 'default-company', 'QTS-INV-1169', 'فاتورة QTS الضريبية #1169 (تجهيزات ومعدات السيرفر)', 'sup-qts', '2026-09-26', 84470, 11825.8, 96295.8, TRUE, '7ZYZDKGHRVSDN70R4SP81F3M10', 'قيد المراجعة', 'فاتورة مسجلة بسجل الضرائب ETA بقيمة 96,295.80 ج.م بتاريخ 2026-06-21.', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-qts-1172', 'default-company', 'QTS-INV-1172', 'فاتورة QTS #1172 (سويتش سيسكو Catalyst 3850-48P PoE+)', 'sup-qts', '2026-09-28', 10500, 1470, 11970, TRUE, 'K1G9T4WV39B521M0EYV8EM3M10', 'مؤكد ومعتمد', 'فاتورة ضريبية ETA مؤكدة UUID: K1G9T4WV39B521M0EYV8EM3M10', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-qts-1226', 'default-company', 'QTS-INV-1226', 'فاتورة QTS #1226 (ملحقات الراك وكابلات)', 'sup-qts', '2026-07-15', 18592.98, 2603.02, 21196, TRUE, 'H8B542E3...011J', 'قيد المراجعة', 'فاتورة ضريبية ETA — قيد المراجعة المالية ومطابقة المستند', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-qts-1227', 'default-company', 'QTS-INV-1227', 'فاتورة QTS #1227 (بوابة أمان وتجهيزات الشبكة)', 'sup-qts', '2026-07-15', 112627.19, 15767.81, 128395, TRUE, '34C3E31X...2P5G', 'قيد المراجعة', 'فاتورة ضريبية ETA — قيد المراجعة المالية ومطابقة المستند', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-redline-15947', 'default-company', 'RL-INV-15947', 'فاتورة رد لاين البستان #15947 (راك Perla 27U + أدوات الشبكة)', 'sup-redline', '2026-03-29', 16271.93, 2278.07, 18550, TRUE, '6T3HM2FA86TEDZEBQHYPFWMK10', 'مؤكد ومعتمد', 'فاتورة ضريبية ETA مؤكدة UUID: 6T3HM2FA86TEDZEBQHYPFWMK10', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-redline-134', 'default-company', 'RL-INV-134', 'فاتورة رد لاين #134 (ترقية ذاكرة وأقراص Z440)', 'sup-redline', '2026-07-23', 32491.23, 4548.77, 37040, TRUE, 'R3C1M5S1...74M2', 'قيد المراجعة', 'قيد المراجعة المالية ومطابقة الأصل', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-redline-140', 'default-company', 'RL-INV-140', 'فاتورة رد لاين #140 (شاشات وإكسسوارات)', 'sup-redline', '2026-08-05', 25491.23, 3568.77, 29060, TRUE, 'S779R1P0...23C8', 'قيد المراجعة', 'قيد المراجعة المالية ومطابقة الأصل', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-techno-1660', 'default-company', '1660751017094', 'فاتورة تكنو ستورز الدقي #1660751017094 (3x Dell i5 + 3x شاشات HP 22")', 'sup-techno', '2026-06-09', 35001, 4900.14, 39901.14, TRUE, '2YMG3N8EF4WVMEB3V67G7PTK10', 'مؤكد ومعتمد', 'فاتورة ضريبية ETA مؤكدة UUID: 2YMG3N8EF4WVMEB3V67G7PTK10', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-techno-5355', 'default-company', 'TECHNO-5355', 'فاتورة تكنو ستورز الدقي #5355 (لابتوب Dell)', 'sup-techno', '2026-08-19', 19385.96, 2714.04, 22100, TRUE, 'M2R9D1H5...9A3N', 'قيد المراجعة', 'قيد المراجعة المالية ومطابقة الأصل', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-raneen-40', 'default-company', '40-0217871', 'فاتورة أثاث وتجهيز طيبة رنين الفسطاط #40-0217871 (سلم 6 درجات + 4 كراسي راتان + طاولة)', 'sup-tiba', '2026-03-26', 2588.6, 362.4, 2951, TRUE, '34GAMWHCFDFNTGX5QWDGJ8PK10', 'مؤكد ومعتمد', 'فاتورة أثاث ضريبية ETA مؤكدة UUID: 34GAMWHCFDFNTGX5QWDGJ8PK10 (أثاث وتجهيزات المقر)', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-vodafone-748994', 'default-company', '748994', 'فاتورة فودافون صقر قريش #748994 (راوتر H153-381 + شريحة + باقة 520)', 'sup-vodafone', '2026-09-28', 2917.95, 408.51, 3326.46, TRUE, '', 'مؤكد ومعتمد', 'فاتورة فودافون المعتمدة من سجل المشتريات (3,326.46 ج.م)', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-ec-host1', 'default-company', 'EC-1331', 'فاتورة EC #1331 (استضافة Host1 لموقع mashawer.com.eg حتى 10/08/2027)', 'sup-ec', '2026-08-11', 2200, 308, 2508, TRUE, '', 'مؤكد ومعتمد', 'تجديد الاستضافة السنوي شامل ض.ق.م 14%', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-ec-domain', 'default-company', 'EC-1325', 'فاتورة EC #1325 (تسجيل دومين mashawer.com.eg حتى 08/08/2027)', 'sup-ec', '2026-08-09', 1100, 154, 1254, TRUE, '', 'مؤكد ومعتمد', 'تجديد النطاق السنوي شامل ض.ق.م 14%', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-friends-cctv', 'default-company', 'PO-FRIENDS-55050', 'عرض الأصدقاء (المقاول علي) — 16 كاميرا Hikvision + NVR 4K + 4TB Purple', 'sup-friends', '2026-09-24', 55050, 0, 55050, FALSE, '', 'قيد المراجعة', 'أمر توريد وتركيب منظومة الكاميرات — يرجى استلام الفاتورة الضريبية أو اعتماد المصروف النهائي', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-we-l3vpn', 'default-company', 'WE-PO-6078927', 'أمر شراء WE الفايبر وربط L3VPN (#6078927 — عقد سنوي)', 'sup-we', '2026-09-29', 315789.47, 44210.53, 360000, TRUE, '', 'قيد التسليم', 'عقد فايبر سنوي بأقساط ربع سنوية (90,000 ج.م/ربع) — الاستحقاق الفعلي مرتبط بالتفعيل (#25)', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'inv-we-cloud-waf', 'default-company', 'WE-PO-6078933', 'أمر شراء WE السحابي + F5 WAF (#6078933 — الالتزام السنوي)', 'sup-we', '2026-09-29', 708329.82, 99166.18, 807496, TRUE, '', 'قيد التسليم', 'التزام سحابي سنوي مفوتر دورياً عبر فواتير WE الرسمية (مثل #E-2359364).', 'pending_owner_approval', NULL, NULL, NULL
);

-- ----------------------------------------------------------------------------
-- 7. GENERAL LEDGER (18)
-- ----------------------------------------------------------------------------
CREATE TABLE public.ledger_entries (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  entry_no TEXT NOT NULL,
  entry_date TEXT NOT NULL,
  entry_type TEXT NOT NULL,
  account_name TEXT NOT NULL,
  app_scope TEXT NOT NULL DEFAULT 'عام',
  description TEXT DEFAULT '',
  debit_egp NUMERIC(14,2) NOT NULL DEFAULT 0,
  credit_egp NUMERIC(14,2) NOT NULL DEFAULT 0,
  invoice_ref TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'مراجعة',
  recorded_by TEXT DEFAULT '',
  owner_approval_status TEXT DEFAULT 'pending_owner_approval',
  owner_approved_by TEXT DEFAULT NULL,
  owner_approved_at TEXT DEFAULT NULL,
  owner_approval_note TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-dd-4310', 'default-company', 'JV-2026-006', '2026-11-16', 'أصل', 'الأصول الثابتة — سنترال UCM6304A وراوتر ER8411', 'مشترك', 'فاتورة ديجيتال دريمز الضريبية SO-4-4310 (52,302.63 + ض.ق.م 7,322.37 = 59,625.00 ج.م)', 59625, 0, 'SO-4-4310', 'مرحّل', 'سامح / المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-we-e2359364', 'default-company', 'JV-2026-005', '2026-12-01', 'مصروف', 'مصروفات الاستضافة السحابية والأمن السيبراني WE Data', '4B', 'فاتورة WE Data الضريبية #E-2359364 (نوفمبر/ديسمبر 2026)', 151004.97, 0, 'E-2359364', 'مرحّل', 'هاني', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-02', 'default-company', 'JV-RENT-2026-02', '2026-02-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر فبراير 2026 (شهر 2 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-02', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-03', 'default-company', 'JV-RENT-2026-03', '2026-03-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر مارس 2026 (شهر 3 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-03', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-04', 'default-company', 'JV-RENT-2026-04', '2026-04-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر أبريل 2026 (شهر 4 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-04', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-05', 'default-company', 'JV-RENT-2026-05', '2026-05-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر مايو 2026 (شهر 5 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-05', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-06', 'default-company', 'JV-RENT-2026-06', '2026-06-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر يونيو 2026 (شهر 6 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-06', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-07', 'default-company', 'JV-RENT-2026-07', '2026-07-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر يوليو 2026 (شهر 7 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-07', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-08', 'default-company', 'JV-RENT-2026-08', '2026-08-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر أغسطس 2026 (شهر 8 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-08', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-09', 'default-company', 'JV-RENT-2026-09', '2026-09-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر سبتمبر 2026 (شهر 9 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-09', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-10', 'default-company', 'JV-RENT-2026-10', '2026-10-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر أكتوبر 2026 (شهر 10 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-10', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-11', 'default-company', 'JV-RENT-2026-11', '2026-11-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر نوفمبر 2026 (شهر 11 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-11', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-rent-2026-12', 'default-company', 'JV-RENT-2026-12', '2026-12-01', 'مصروف', 'مصروفات إيجار المقر الإداري (المعادي)', 'مشترك', 'بند إيجار مقر المعادي عن شهر ديسمبر 2026 (شهر 12 إلى 12 — بواقع 50,000 ج.م شهرياً)', 50000, 0, 'RENT-2026-12', 'مرحّل', 'الإدارة المالية', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-001', 'default-company', 'JV-2026-001', '2026-09-26', 'أصل', 'الأصول الثابتة — خوادم وعتاد البنية التحتية', 'مشترك', 'توريد سيرفر Dell PowerEdge R640 وجهازي HP Z440 (فاتورة QTS #1169)', 96295.8, 0, 'ETA #1169', 'مراجعة', 'هاني', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-002', 'default-company', 'JV-2026-002', '2026-09-28', 'أصل', 'الأصول الثابتة — شبكات ومفاتيح ربط', 'مشترك', 'توريد سويتش Cisco Catalyst 3850-48P (فاتورة QTS #1172)', 11970, 0, 'ETA #1172', 'مرحّل', 'هاني', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-003', 'default-company', 'JV-2026-003', '2026-11-12', 'مصروف', 'مصروفات التشغيل التقني — بوابات الرسائل OTP', '4B', 'شحن باقة BroadNet 20,000 SMS (فاتورة SA/2026/668)', 5399.04, 0, 'ETA SA/2026/668', 'مرحّل', 'هاني', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-004', 'default-company', 'JV-2026-004', '2026-11-27', 'مصروف', 'مصروفات التسويق والدعاية', '4B', 'مخصص الدفعة الأولى من عقد الدعاية السنوي (الربع الأول لإطلاق 4B)', 11250, 0, 'MKT-2026-Q1', 'مراجعة', 'هاني', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note
) VALUES (
  'gl-tiba-40', 'default-company', 'JV-2026-007', '2026-03-26', 'أصل', 'أثاث وتجهيزات المقر (طيبة رنين)', 'مشترك', 'فاتورة أثاث وتجهيز طيبة رنين #40-0217871 (سلم 6 درجات + 4 كراسي راتان + طاولة)', 2951, 0, 'ETA #40-0217871', 'مرحّل', 'هاني', 'pending_owner_approval', NULL, NULL, NULL
);

-- ----------------------------------------------------------------------------
-- 8. SUPPLIERS (14)
-- ----------------------------------------------------------------------------
CREATE TABLE public.suppliers (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  name TEXT NOT NULL,
  tax_id TEXT DEFAULT '',
  category TEXT DEFAULT '',
  contact_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-qts', 'default-company', 'QTS', '', 'مورد عتاد', '', '', '', 'مورد السيرفرات وعتاد الشبكة والبنية التحتية (R640 / Cisco / Fortinet / Hikvision)'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-redline', 'default-company', 'رد لاين البستان', '', 'مورد عتاد', '', '', '', 'مورد محطات العمل HP Z440 والكابلات والملحقات'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-techno', 'default-company', 'تكنو ستورز الدقي', '', 'مورد عتاد', '', '', '', 'مورد أجهزة اللابتوب والمكاتب'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-tiba', 'default-company', 'طيبة رنين الفسطاط', '', 'تجهيزات', '', '', '', 'توريد أجهزة كهربائية وتجهيزات المقر'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-menshawy', 'default-company', 'المنشاوي البستان', '', 'مورد عتاد (غير ضريبي)', '', '', '', 'مورد مستلزمات ومهمات البنية التحتية.'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-vodafone', 'default-company', 'فودافون صقر قريش', '', 'اتصالات', '', '', '', 'راوتر Vodafone 5G الاحتياطي وشرائح الاتصال'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-ec', 'default-company', 'EC Egypt', '', 'دومين واستضافة', '', '01551553434', '', 'مسجل نطاقات mashawer.com.eg و4b.com.eg والاستضافة المرتبطة'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-broadnet', 'default-company', 'BroadNet', '', 'SMS/OTP', '', '', '', 'بوابة رسائل SMS وOTP المعتمدة لتطبيق 4B داخل مصر'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-friends', 'default-company', 'شركة الأصدقاء (علي)', '', 'كاميرات وتجهيزات', 'علي', '', '', 'منظومة كاميرات Hikvision الـ 16 والأدوار الصوتية بالمقر (مستقل تماماً عن هيكل الموظفين)'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-we', 'default-company', 'المصرية للاتصالات WE', '', 'اتصالات وسحابة', 'حساب مؤسسي E6248558', '01555053555', '', 'عقود الفايبر (PO 6078927) وسحابة 4B (PO 6078933) والخطوط الأرضية'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-qeema', 'default-company', 'قيمة تك', '', 'تطوير برمجيات', '', '', '', 'شركة تطوير تطبيق 4B الموحد ولوحة التحكم'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-digital-dreams', 'default-company', 'اسامه محمد مبروك وشركاه ديجيتال دريمز', '421164506', 'مورد شبكات وسنترال', 'مول البستان — باب اللوق', '', '', 'الدور الأرضي مول البستان 18 شارع البستان باب اللوق · نشاط ضريبي 4759 · توريد Grandstream UCM6304A و TP-Link ER8411'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-maadi-landlord', 'default-company', 'إيجار مقر المعادي (شركة مشاوير)', '', 'إيجارات ومقرات', 'الإدارة المالية', '', '', 'إيجار مقر المعادي الشهري بواقع 50,000 ج.م/شهر بدءاً من فبراير 2026 وحتى ديسمبر 2026'
);
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (
  'sup-zeidan-audit', 'default-company', 'مكتب أ/ محمد زيدان (المحاسب القانوني للشركة)', '', 'استشارات محاسبية وضريبية', 'أ/ محمد زيدان', '', '', 'المحاسب القانوني المعيّن للشركة — شؤون الضرائب والميزانيات والمراجعة القانونية (بأجر/رسوم ثابتة).'
);

-- ----------------------------------------------------------------------------
-- 9. PAYMENT SCHEDULE & CONTRACTS (2)
-- ----------------------------------------------------------------------------
CREATE TABLE public.payment_schedule (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  title TEXT NOT NULL,
  vendor TEXT DEFAULT '',
  reference TEXT DEFAULT '',
  installment_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  due_date TEXT DEFAULT '',
  cycle TEXT DEFAULT 'شهري',
  status TEXT NOT NULL DEFAULT 'مجدول',
  notes TEXT DEFAULT ''
);

INSERT INTO public.payment_schedule (id, company_id, title, vendor, reference, installment_amount, due_date, cycle, status, notes) VALUES (
  'ps-we-fiber', 'default-company', 'عقد WE: فايبر المقر + 6 فروع (قسط ربع سنوي)', 'المصرية للاتصالات WE', 'PO #6078927', 90000, '', 'ربع سنوي', 'مجدول', 'أمر شراء 29/9/2026 — تاريخ الاستحقاق يُحسب من التفعيل الفعلي بعد مراجعة هاني (قرار #25)'
);
INSERT INTO public.payment_schedule (id, company_id, title, vendor, reference, installment_amount, due_date, cycle, status, notes) VALUES (
  'ps-we-cloud', 'default-company', 'عقد WE: سحابة 4B (3 خوادم + F5 WAF + 7 SSL VPN) (قسط ربع سنوي)', 'المصرية للاتصالات WE', 'PO #6078933', 201874, '', 'ربع سنوي', 'مجدول', 'أمر شراء 29/9/2026 — تاريخ الاستحقاق يُحسب من التفعيل الفعلي بعد مراجعة هاني (قرار #25)'
);

-- ----------------------------------------------------------------------------
-- 10. PROVIDERS, SLA AGREEMENTS, BACKUPS & LEGAL RECORDS
-- ----------------------------------------------------------------------------
CREATE TABLE public.providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT DEFAULT '',
  url TEXT DEFAULT '',
  username TEXT DEFAULT '',
  owner TEXT DEFAULT '',
  status TEXT DEFAULT '',
  cost TEXT DEFAULT '',
  notes TEXT DEFAULT ''
);

INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-we-telecom', 'المصرية للاتصالات (WE Cloud & Fiber)', 'سيرفرات سحابية وفايبر وADSL', 'https://cloud.te.eg/portal', 'mashweer_telecom_admin', 'أحمد محرم وأحمد غريب (حساب WE: E6248558)', 'معتمد وموقع (6078927 و 6078933 + PO 1 SSL VPN)', '1,167,496 ج.م/سنوياً + رخصة SSL VPN (8,958 ج.م/سنة ex-VAT) + أرضي 0227549801 و 0225177224', '3 خوادم سحابية 4B | F5 WAF + 7 SSL VPN (حساب E6248558) | فايبر + أرضي 0227549801 و 0225177224'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-vodafone-5g', 'فودافون مصر (صقر قريش - Vodafone 5G)', 'إنترنت 5G وراوتر H153-381', 'http://192.168.8.1', 'vodafone_maadi_hq', 'فرع صقر قريش', 'نشط وشغال فعلياً بالمقر', 'فاتورة #748994 (3,326.46 ج.م) + باقة 5G', 'Vodafone 5G على ER8411 WAN2 | راوتر H153-381'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-ec-egypt', 'المصرية EC (لوحة العملاء والـ DNS)', 'نطاقات واستضافة', 'https://clients.ec.com.eg/clientarea.php', 'mashawer_admin', 'محمد الحلو', 'نشط ومجدد حتى أغسطس 2027', '3,762 ج.م/سنة (دومين + Host1)', 'mashawer.com.eg | تجديد DNS / SSL'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-cpanel-host1', 'استضافة الموقع (cPanel :2083)', 'استضافة ولوحة خادم', 'https://cpanel.mashawer.com.eg:2083', 'mashawer_admin', 'محمد الحلو (EC Host1)', 'نشط حتى 11 أغسطس 2027', 'IP: 144.76.103.15 (50GB LiteSpeed)', 'WordPress 7.0.3 | قواعد البيانات والنسخ'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-webmail-2096', 'بريد الاستضافة (Webmail :2096)', 'بريد إلكتروني', 'https://mashawer.com.eg:2096', 'admin@mashawer.com.eg', 'محمد الحلو / سامح', 'مفعل كمسار ويب ميل بديل', 'مشمول باستضافة EC Host1', 'admin@ | support@ | operations@ | finance@'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-zoho-mail', 'بريد زوهو (Zoho Mail Admin)', 'بريد إلكتروني مؤسسي', 'https://mailadmin.zoho.com', 'admin@mashweer.com.eg', 'عماد وسامح', 'نشط (5 حسابات مجانية)', 'Zoho Workplace Lite Free (5GB-10GB)', 'admin@ | support@ | info@ | operation@ | finance@'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-broadnet', 'برودنت (BroadNet A2P SMS)', 'رسائل OTP وبث محلي لتطبيق 4B والشركة', 'https://gwe2s.broadnet.me:8443/websmpp/', 'mashawer (Client Ref: 219197)', 'support@broadnetme.com', 'نشط وممول (20,000 SMS · ETA SA/2026/668)', '10k OTP + 10k Bulk = 5,399.04 ج.م (InstaPay #901178292895) · Senders: 4B / EPL / BROADNET', '10,000 رسالة OTP + 10,000 رسالة Bulk | Sender IDs: 4B / EPL / BROADNET | WebSMPP :8443 & SMPP 196.204.229.70:8899'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-fawry', 'شركة فوري (Fawry Enterprise)', 'بوابة الدفع الإلكتروني وصرف الكباتن', 'https://fawry.com', 'FAWRY_MERCHANT_CODE_MASHWEER', 'هاني + مدير حساب فوري', 'جاري استكمال التعاقد وSandbox', 'تحصيل وصرف محافظ الكباتن', 'Webhook /api/v1/webhooks/fawry | صرف الكباتن'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-cloudinary', 'كلاوديناري (Cloudinary)', 'تخزين الوثائق ورخص الكباتن المشفر', 'https://cloudinary.com', 'mashweer-cloud', 'admin@mashweer.com.eg', 'نشط — مطلوب خطة Private Delivery', 'SHA-256 HMAC (?exp=&sig=)', 'تخزين رخص القيادة والبطاقات بروابط موقعة'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-google-maps', 'خرائط جوجل (Google Cloud & Maps)', 'الخرائط والتوجيه وحساب المسافات', 'https://console.cloud.google.com', 'admin@mashweer.com.eg', 'سامح وهاني', 'نشط — مطلوب تقييد 4 مفاتيح وميزانية', 'فوترة GCP الشهرية', 'Routes / Geocoding / Places New'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-firebase-4b', 'فايربيس (Firebase Console — 4B-App)', 'إشعارات الدفع FCM V1 & APNs', 'https://console.firebase.google.com', '4B-App', 'سامح', 'يحتاج تصحيح OAuth2 وربط Android/iOS', 'Spark / Blaze Plan', 'Android FCM | iOS APNs .p8'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-github-mashweer', 'جيت هب (GitHub — منظمة mashweer)', 'مستودعات الأكواد البرمجية', 'https://github.com/mashweer', 'mashweer', 'سامح وعماد', 'نشط — مستودعات تطبيق 4B الموحد', 'GitHub Organization', '4b-passenger-app | 4b-captain-app (تطبيق 4B الموحد)'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-supabase', 'سوبابيز (Supabase Cloud Dashboard)', 'قاعدة بيانات نظام المتابعة والتحليل', 'https://supabase.com/dashboard', 'salkyuytjvjxspxbawzg', 'سامح', 'نشط ومربوط بـ NOUB CRM', 'Supabase Managed Postgres', 'نشط ومربوط بمنظومة 4B CRM وقاعدة البيانات الموحدة.'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-figma-design', 'فيجما (Figma — تصاميم 4B Mobs & Backlog)', 'نماذج التصميم والشاشات المعتمدة', 'https://www.figma.com', 'mashawer-design-office', 'سامح وشركة قيمة تك', 'معتمد لتطبيق 4B الموحد', 'Figma Design Workspace', 'ملف تصاميم وشاشات تطبيق 4B الموحد.'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-stores-play-apple', 'متاجر التطبيقات (Google Play & Apple Dev)', 'نشر التطبيقات ورقم DUNS', 'https://play.google.com/console', 'com.qeema.go_ride_user', 'سامح وفهد', 'قيد التوثيق واستكمال DUNS', '$25 Play + $99/yr Apple', '4B Passenger | Captain Mashawir'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-er8411-604a-local', 'بوابات مقر المعادي (ER8411 & 604A & iDRAC9)', 'إدارة الراك والسنترال والشبكة المحلية', 'https://192.168.10.1', 'admin', 'عماد وسامح', 'تشغيل حي بمقر المعادي', '192.168.10.1 | .10.2 | .10.9 | .30.1:8089', 'ER8411 Multi-WAN | Grandstream 604A | iDRAC9 / Proxmox'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-friends-cctv', 'شركة الأصدقاء للأنظمة الأمنية (علي)', 'كاميرات المراقبة لمقر المعادي', 'http://192.168.20.100:8000', 'admin', 'علي (مورد خارجي)', 'معتمد لمقر المعادي', 'عرض المعادي 55,050 ج.م', '16 كاميرا Hikvision 5MP | NVR 16ch 4K + 4TB'
);
INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (
  'prov-qeema-qts-redline', 'قيمة تك + QTS + رد لاين (شركاء التطوير والعتاد)', 'شركاء البرمجة وتوريد السيرفرات', 'https://qeematech.com', 'mashweer_corp', 'حازم (شركة قيمة تك) + مبيعات QTS/RedLine', 'شركة قيمة تك تحت خطة M1–M5 · QTS/RedLine', 'QTS 108,265.80 + RedLine 18,550 ج.م', 'تطوير تطبيق 4B الموحد | Dell R640 / Z440 / Cisco 3850'
);

CREATE TABLE public.sla_agreements (
  id TEXT PRIMARY KEY,
  provider_name TEXT NOT NULL,
  service_name TEXT NOT NULL,
  uptime_target_pct NUMERIC(6,2) DEFAULT 99.9,
  response_target_minutes INTEGER DEFAULT 60,
  penalty_clause TEXT DEFAULT '',
  contract_ref TEXT DEFAULT '',
  notes TEXT DEFAULT ''
);

INSERT INTO public.sla_agreements (id, provider_name, service_name, uptime_target_pct, response_target_minutes, penalty_clause, contract_ref, notes) VALUES (
  'sla-we-cloud', 'المصرية للاتصالات WE', 'سحابة 4B الإنتاجية + ربط الفايبر', 0, 0, '', 'PO #6078933 / #6078927', 'تُملأ نسب التوفر والاستجابة بعد استلام ملحق SLA الرسمي من WE ومراجعة هاني'
);
INSERT INTO public.sla_agreements (id, provider_name, service_name, uptime_target_pct, response_target_minutes, penalty_clause, contract_ref, notes) VALUES (
  'sla-qeema-dev', 'قيمة تك', 'استلام ودعم الكود البرمجي لتطبيق 4B (Acceptance SLA)', 0, 0, 'مربوط بقرار #36: Git Commit + Clean Build + فحص أمان + محضر استلام فني', 'عقد 4B الموحد (M1–M5)', 'شروط الاستلام معتمدة؛ مدة الاستجابة للأخطاء الحرجة تُثبت في ملحق الصيانة قبل الإطلاق'
);

CREATE TABLE public.backup_jobs (
  id TEXT PRIMARY KEY,
  job_name TEXT NOT NULL,
  target_system TEXT DEFAULT '',
  schedule_cron TEXT DEFAULT '',
  retention_days INTEGER DEFAULT 30,
  last_run_at TEXT DEFAULT '',
  last_status TEXT DEFAULT '',
  storage_location TEXT DEFAULT '',
  notes TEXT DEFAULT ''
);

INSERT INTO public.backup_jobs (id, job_name, target_system, schedule_cron, retention_days, last_run_at, last_status, storage_location, notes) VALUES (
  'bkp-4b-pg', '4B-Cloud-DB (PostgreSQL + PostGIS)', 'سحابة WE — قاعدة بيانات 4B الإنتاجية', 'يومي 03:00 ص', 30, '', 'never_run', 'سيرفر النسخ المحلي / S3 مشفر', 'نسخة احتياطية يومية تلقائية مع اختبار دوري للاستعادة قبل الإطلاق.'
);
INSERT INTO public.backup_jobs (id, job_name, target_system, schedule_cron, retention_days, last_run_at, last_status, storage_location, notes) VALUES (
  'bkp-proxmox-z440', 'Proxmox-Z440 Snapshots', 'عقدة Proxmox / أجهزة المقر VM', 'ليلي + أسبوعي إضافي', 14, '', 'never_run', 'خزنة النسخ الاحتياطي الليلي Z440', 'لقطات استعادة كاملة للبيئات والخدمات الداخلية'
);
INSERT INTO public.backup_jobs (id, job_name, target_system, schedule_cron, retention_days, last_run_at, last_status, storage_location, notes) VALUES (
  'bkp-supabase-crm', 'Supabase NOUB CRM Export', 'قاعدة بيانات NOUB CRM وdecisions_log', 'يومي', 90, '', 'never_run', 'أرشيف الإدارة الهندسية (Excel + CSV)', 'نسخة احتياطية يومية من الجداول التشغيلية وسجلات المنظومة.'
);

CREATE TABLE public.legal_records (
  id TEXT PRIMARY KEY,
  ref_code TEXT DEFAULT '',
  kind TEXT DEFAULT '',
  title TEXT NOT NULL,
  counterparty TEXT DEFAULT '',
  department_scope TEXT DEFAULT '',
  issue_date TEXT DEFAULT '',
  expiry_date TEXT DEFAULT '',
  status TEXT DEFAULT '',
  counsel_name TEXT DEFAULT '',
  summary TEXT DEFAULT '',
  body_text TEXT DEFAULT '',
  updated_at TEXT DEFAULT ''
);

INSERT INTO public.legal_records (id, ref_code, kind, title, counterparty, department_scope, issue_date, expiry_date, status, counsel_name, summary, body_text, updated_at) VALUES (
  'leg-1-valuetech', 'LGL-2026-01', 'قضية / استشارة', 'ملف تسوية/إنذار شركة قيمة تك وحماية السورس كود وKeystore', 'القضاء المدني / تسوية تعاقدية', 'الشؤون القانونية والعمليات', '2026-05-06', '', 'قيد المراجعة', 'محمد مصطفى — الشؤون القانونية', 'خطة 7 أسابيع أو إنذار على يد محضر', 'القضاء المدني / تسوية تعاقدية
خطة 7 أسابيع أو إنذار على يد محضر
ربط كل دفعة بتسليم السورس كود الفعلي ومفاتيح التوقيع', '2026-11-29T10:00:00+00:00'
);
INSERT INTO public.legal_records (id, ref_code, kind, title, counterparty, department_scope, issue_date, expiry_date, status, counsel_name, summary, body_text, updated_at) VALUES (
  'leg-2-ltra', 'LGL-2026-02', 'ترخيص LTRA', 'ملف ترخيص النقل الذكي والربط المباشر + تسليم 7 شهادات SSL VPN (قانون 87/2018 وقرار 2180/2019)', 'جهاز تنظيم النقل البري (LTRA) — العاصمة الإدارية، مبنى وزارة النقل (+20224672610 / فاكس 24672611 / ltra@lhps.gov.eg)', 'الشؤون القانونية والعمليات', '2026-05-06', '', 'ساري', 'محمد مصطفى (الشؤون القانونية) وسامح (إدارة التكنولوجيا)', 'طلب 12/12/2023 · كتاب #1422 (6/5/2026) · مواد 1009(9-10) و33-34 · توقيع ضياء الدين مصطفى يوسف', 'جهاز تنظيم النقل البري (LTRA) — العاصمة الإدارية، مبنى وزارة النقل (+20224672610 / فاكس 24672611 / ltra@lhps.gov.eg)
طلب 12/12/2023 · كتاب #1422 (6/5/2026) · مواد 1009(9-10) و33-34 · توقيع ضياء الدين مصطفى يوسف
استكمال الربط الإلكتروني عبر WE (أحمد محرم 01555053555)، وتحديد مواصفات «سيرفر التقارير» غير المذكور نصاً بالخطاب، وتسليم خطابات SSL VPN المرقمة باليد (IP السيرفر فقط في ظرف مغلق داخل A4)', '2026-11-29T10:00:00+00:00'
);
INSERT INTO public.legal_records (id, ref_code, kind, title, counterparty, department_scope, issue_date, expiry_date, status, counsel_name, summary, body_text, updated_at) VALUES (
  'leg-3-ip-itida', 'LGL-2026-03', 'مذكرة قانونية', 'حماية الملكية الفكرية وإيداع البرمجيات والعلامات التجارية', 'هيئة ITIDA والسجل التجاري والشهر العقاري', 'الشؤون القانونية والعمليات', '2026-05-06', '', 'قيد المراجعة', 'محمد مصطفى — الشؤون القانونية', 'حماية تطبيق 4B الموحد', 'هيئة ITIDA والسجل التجاري والشهر العقاري
حماية تطبيق 4B الموحد
استخراج شهادات الإيداع وإثبات التاريخ وإتمام رقم DUNS للمتاجر', '2026-11-29T10:00:00+00:00'
);
INSERT INTO public.legal_records (id, ref_code, kind, title, counterparty, department_scope, issue_date, expiry_date, status, counsel_name, summary, body_text, updated_at) VALUES (
  'leg-4-hr-contracts', 'LGL-2026-04', 'عقد', 'عقود الموظفين وإقرارات السرية NDA وعهدة الأجهزة والخطوط الرسمية', 'الشؤون القانونية والاتصالات', 'الشؤون القانونية والعمليات', '2026-05-06', '', 'قيد المراجعة', 'محمد مصطفى وعبد الحليم — الشؤون القانونية', 'خطوط المحمول والأرضي للمقر', 'الشؤون القانونية والاتصالات
خطوط المحمول والأرضي للمقر
توثيق عقود الكول سنتر وعهدة الأجهزة واستكمال ملفات المحمول والأرضي', '2026-11-29T10:00:00+00:00'
);

-- ----------------------------------------------------------------------------
-- 11. HARDWARE ASSETS (25) & TELECOM LINES (7)
-- ----------------------------------------------------------------------------
CREATE TABLE public.hardware_assets (
  id TEXT PRIMARY KEY,
  asset_code TEXT,
  name TEXT NOT NULL,
  category TEXT,
  specs TEXT,
  location TEXT,
  invoice_ref TEXT DEFAULT '',
  vendor TEXT,
  status TEXT,
  verified_exists BOOLEAN NOT NULL DEFAULT TRUE,
  verification_note TEXT DEFAULT ''
);

INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-tplink-er8411', 'HQ-HW-01', 'TP-Link ER8411 Router & Firewall', 'شبكة وسويتش / راوتر', '10G SFP+ & Gigabit Multi-WAN (WE ADSL 0227549801 + Vodafone 5G) + VPN + VLAN Firewall', 'غرفة السيرفرات — راك Perla 27U', 'مشتريات مباشرة جديدة', 'TP-Link', 'يعمل بالموقع', TRUE, 'مؤكد بالعرض التنفيذي (الشريحة 3 و6): يعمل بالراك مع خطّي أرضي و2× ADSL وVodafone 5G'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-grandstream-604a', 'HQ-HW-02', 'Grandstream UCM6304A ("604A") IP PBX', 'هاتف IP / سنترال', '4 FXO (الخط 0225177224 على FXO-1) + 4 FXS + SIP + شاشة LCD + 6 جهات اتصال نشطة حالياً', 'غرفة السيرفرات — راك Perla 27U (192.168.30.1)', 'توريد السنترال وتطبيق Wave', 'Grandstream', 'يعمل بالموقع', TRUE, 'مؤكد بالعرض التنفيذي: يشغل تطبيق Wave وترابط الخط الأرضي 0225177224'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-dell-r640', 'HQ-HW-03', 'Dell PowerEdge R640 Platinum', 'سيرفر', '2x Xeon Platinum 8160 (48C/96T) • 64GB ECC • 2x256GB SSD + 3x1.2TB SAS', 'غرفة السيرفرات — راك Perla 27U', 'ETA #1169 (54,000 ج.م)', 'QTS Servers', 'يعمل بالموقع', TRUE, 'مؤكد بالعرض التنفيذي: يعمل داخل غرفة السيرفرات والراك 27U'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-z440-1', 'HQ-HW-04', 'HP Workstation Z440 #1', 'سيرفر', 'Xeon E5-2697 v4 (18C) • 64GB ECC • 2x1TB NVMe + 4TB HDD', 'راك Perla 27U (U24/U23)', 'ETA #1169 (15,235 ج.م)', 'QTS Servers', 'مورد ومثبت بالراك', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-z440-2', 'HQ-HW-05', 'HP Workstation Z440 #2', 'سيرفر', 'Xeon E5-2697 v4 • 16GB RAM • 3x HP 22" Monitors', 'مكتب 5 (إدارة التكنولوجيا)', 'ETA #1169 (15,235 ج.م)', 'QTS Servers', 'جاهز وشغال بمكتب 5', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-cisco-3850', 'HQ-HW-06', 'Cisco Catalyst 3850-48P PoE+', 'شبكة وسويتش / راوتر', '48x 1G PoE+ • Dual 715W PSU • 4x 10G SFP+', 'غرفة السيرفرات — راك Perla 27U', 'ETA #1172 (11,970 ج.م)', 'QTS Servers', 'يعمل بالموقع', TRUE, 'مؤكد بالعرض التنفيذي: السويتش الرئيسي 48 منفذ داخل غرفة السيرفرات'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-dell-optiplex-3', 'HQ-HW-07', '3x Dell OptiPlex Core i5 (Gen 10)', 'كمبيوتر PC / Workstation', 'Core i5 10th Gen + 3x HP 22" Webcam Monitors', 'غرفة العمليات', 'ETA #1660751017094 (39,901 ج.م)', 'تكنو ستورز الدقي', 'مشغلة وموزعة (ومطلوب +5 أجهزة الآن)', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-printer-m404n', 'HQ-HW-08', 'HP LaserJet Pro M404n', 'أخرى', 'شبكية على المنفذ Gi1/0/7 (192.168.10.45)', 'مكتب 5', 'أصول المقر', 'HP', 'نشطة على الشبكة', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-rack-perla-27u', 'HQ-HW-09', 'كابينة راك سيرفرات Perla 27U (1000×19") + PDU 8 منافذ', 'راك وخزانات', 'Perla 27U Server Enclosure (عمق 1000mm) + 4 مراوح تبريد سقفية + 8-Outlet PDU', 'غرفة السيرفرات المصفحة', 'ETA #15947 (رد لاين البستان - 18,550 ج.م)', 'RedLine Al-Bostan', 'يعمل بالموقع', TRUE, 'مؤكد بالعرض التنفيذي (الشريحة 3): راك Perla 27U و48 نقطة Cat6'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-patch-panels-2x24', 'HQ-HW-10', '2× لوحة توزيع كابلات Cat6 (24 Port Patch Panel #1 & #2)', 'شبكة وسويتش / راوتر', '2× Cat6 24-Port 1U Patch Panels (48 نقطة مربوطة بالكامل)', 'غرفة السيرفرات — راك Perla 27U', 'توريد شبكة المعادي', 'Perla / RedLine', 'يعمل بالموقع', TRUE, 'مؤكد بالعرض التنفيذي (الشريحة 3): 48 نقطة Cat6 ممددة ومربوطة'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-hikvision-nvr-4tb', 'HQ-HW-11', 'جهاز تسجيل كاميرات Hikvision 16ch 4K NVR + هارد 4TB WD Purple', 'كاميرات ومراقبة', 'DS-7616NI-I2/16P (16 قناة PoE 4K) + قرص WD Purple 4TB للمراقبة 24/7', 'غرفة السيرفرات — راك Perla 27U', 'عرض الأصدقاء (55,050 ج.م)', 'شركة الأصدقاء (علي)', 'يعمل بالموقع', TRUE, 'مسجل المراقبة المركزي بغرفة السيرفرات'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-cctv-16-cams', 'HQ-HW-12', 'منظومة 16 كاميرا مراقبة Hikvision 5MP (منها 4 كاميرات صوت وصورة)', 'كاميرات ومراقبة', '12 كاميرا Hikvision 5MP قياسية + 4 كاميرات Hikvision 5MP Audio داخلية وخارجية', 'موزعة على الغرف 1–7، القاعة الكبرى، الاستقبال، وغرفة السيرفرات', 'عرض الأصدقاء (55,050 ج.م)', 'شركة الأصدقاء (علي)', 'قيد التوريد / لم تصل بعد', FALSE, 'حسب العرض التنفيذي (الشريحة 3): الكاميرات الأمنية لم تصل للمقر بعد'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-zkteco-biometric', 'HQ-HW-13', 'جهاز الحضور والانصراف بالبصمة ZKTeco Biometric', 'أمن وحضور', 'ZKTeco Time Attendance & Access Control (192.168.10.88:4370 · PP1-08)', 'المدخل الرئيسي والاستقبال', 'أصول أمن المقر', 'توريد أمن المقر', 'قيد التوريد / لم تصل بعد', FALSE, 'حسب العرض التنفيذي (الشريحة 3): جهاز البصمة لم يصل للمقر بعد'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-honeywell-fire-panel', 'HQ-HW-14', 'منظومة الإنذار وطفايات الحريق (Honeywell 8-Zone Fire Panel + طفايات)', 'أمن وحضور', 'لوحة إطفاء وإنذار حريق 8 مناطق متصلة بغرفة السيرفرات والمقر', 'الاستقبال ومدخل المقر الرئيسي', 'أصول أمن المقر', 'توريد أمن المقر', 'قيد التوريد / لم تصل بعد', FALSE, 'حسب العرض التنفيذي (الشريحة 3): طفايات الحريق وأجهزة الإنذار لم تصل بعد'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-vodafone-5g-router', 'HQ-HW-15', 'راوتر Vodafone 5G (H153-381) + الشريحة #1 من 4 خطوط فودافون مشتراة', 'شبكة وسويتش / راوتر', 'Huawei/Vodafone 5G CPE H153-381 متصل على ER8411 WAN2 (192.168.8.1)', 'غرفة السيرفرات — مرتبط بـ ER8411 WAN2', 'فاتورة فودافون #748994 (3,326.46 ج.م)', 'Vodafone صقر قريش', 'يعمل بالموقع', TRUE, 'مؤكد بالعرض التنفيذي (الشريحة 3 و6): يعمل كخط طوارئ وتوزيع أحمال'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-ipook-tester-tools', 'HQ-HW-16', 'جهاز فحص كابلات الشبكة I-Pook PK65H + أراجة Root 2×1 وملحقات', 'أخرى', 'Cable Tester I-Pook PK65H + أراجة تأريج 2×1 لفحص Cat6', 'مكتب التكنولوجيا', 'ETA #15947 (رد لاين البستان)', 'RedLine Al-Bostan', 'يعمل بالموقع', TRUE, 'مستخدم في فحص تأريج القاعة والغرف'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-ubiquiti-unifi-ap', 'HQ-HW-17', 'نقاط بث واي فاي لتغطية المقر (Access Points)', 'شبكة وسويتش / راوتر', 'Ceiling Access Point Dual-Band (VLAN 40 / 192.168.40.10 · PP2-21)', 'سقف القاعة الكبرى المفتوحة', 'شبكة مقر المعادي', 'توريد الشبكات', 'قيد التوريد / لم تصل بعد', FALSE, 'حسب العرض التنفيذي (الشريحة 3): نقاط Access Point لتغطية الواي فاي لم تصل بعد'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-ups-1500va-pending', 'HQ-HW-18', 'وحدة طاقة غير منقطعة Online UPS 1500VA/3000VA لغرفة السيرفرات', 'طاقة وUPS', 'حماية انقطاع الكهرباء لراك السيرفرات والسويتش والسنترال', 'غرفة السيرفرات (مقترح بالراك)', 'قيد التوريد / للمراجعة المالية', 'قيد التحديد', 'قيد التوريد / لم تصل بعد', FALSE, 'حسب العرض التنفيذي (الشريحة 3 و11): الـ UPS لم يصل بعد ومدرج ضمن احتياجات التجهيز'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-laptop-dell3550-hany', 'HQ-HW-19', 'لابتوب Dell 3550 — الإدارة المالية', 'لابتوب', 'Dell Latitude / Vostro 3550 Business Laptop', 'مكتب الإدارة المالية', '', 'عهدة أصول الشركة', 'عهدة موظف', TRUE, 'مؤكد بالعرض التنفيذي (الشريحة 6): عهدة المدير المالي هاني + Wave 200'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-laptop-dell3550-mowaffaq', 'HQ-HW-20', 'لابتوب Dell 3550 — التشغيل الميداني', 'لابتوب', 'Dell Latitude / Vostro 3550 Business Laptop', 'مكتب إدارة العمليات', '', 'عهدة أصول الشركة', 'عهدة موظف', TRUE, 'مؤكد بالعرض التنفيذي (الشريحة 6): عهدة قائد التشغيل الميداني موفق + Wave 701'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-laptop-dell3550-amr', 'HQ-HW-21', 'لابتوب Dell 3550 — قيادة أسطول 4B', 'لابتوب', 'Dell Latitude / Vostro 3550 Business Laptop', 'مكتب إدارة العمليات', '', 'عهدة أصول الشركة', 'عهدة موظف', TRUE, 'مؤكد بالعرض التنفيذي (الشريحة 6): عهدة قائد أسطول 4B عمرو + Wave 700'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-laptop-zbook-sameh', 'HQ-HW-22', 'لابتوب HP ZBook Mobile Workstation', 'لابتوب', 'HP ZBook Workstation Laptop', 'مكتب التكنولوجيا', '', 'عهدة أصول الشركة', 'عهدة موظف', TRUE, 'مؤكد بالعرض التنفيذي (الشريحة 3 و6): عهدة إدارة التكنولوجيا سامح مع Z440 #2 + Wave 400'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-generator-pending', 'HQ-HW-23', 'مولد كهرباء احتياطي (Generator) لطوارئ المقر وغرفة السيرفرات', 'طاقة وUPS', 'تأمين استمرارية الكهرباء للمقر الرئيسي والراك 27U والسنترال', 'المقر الرئيسي (قيد التوريد)', '', 'قيد التحديد', 'قيد التوريد / لم تصل بعد', FALSE, 'حسب العرض التنفيذي (الشريحة 3 و11): لم يصل بعد ومطلوب قبل الإطلاق الكامل'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-pc-expansion-pending', 'HQ-HW-24', 'باقي أجهزة الكمبيوتر المكتبية للموظفين وخدمة العملاء (+5 PCs)', 'كمبيوتر PC / Workstation', 'تجهيز مقاعد فريق خدمة العملاء والكول سنتر والتوسعة الوظيفية', 'القاعة الكبرى / الكول سنتر (قيد التوريد)', '', 'قيد التحديد', 'قيد التوريد / لم تصل بعد', FALSE, 'حسب العرض التنفيذي (الشريحة 3): مطلوب لشراء باقي أجهزة الموظفين قبل التشغيل الكامل'
);
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-headsets-cs-pending', 'HQ-HW-25', 'سماعات الرأس الاحترافية للكول سنتر (Call Center Headsets)', 'هاتف IP / سنترال', 'USB / RJ9 Noise-Canceling Headsets متوافقة مع Wave 500–503', 'قسم خدمة العملاء (قيد التوريد)', '', 'قيد التحديد', 'قيد التوريد / لم تصل بعد', FALSE, 'حسب العرض التنفيذي (الشريحة 3): مطلوبة لتشغيل تحويلات خدمة العملاء على Wave'
);

CREATE TABLE public.telecom_lines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT,
  number TEXT,
  service TEXT,
  provider TEXT,
  plan TEXT,
  cycle TEXT,
  amount NUMERIC(14,2),
  status TEXT,
  notes TEXT
);

INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, cycle, amount, status, notes) VALUES (
  'line-we-adsl-1', 'خط أرضي 1 — WE ADSL (ER8411 WAN1)', 'أرضي', '0227549801 · 162911334@tedata.net.eg', '30 Mbps', 'المصرية للاتصالات WE', '0227549801 / 162911334@tedata.net.eg', 'شهري', 500, 'active', 'تم تشغيله فعلياً وربطه على TP-Link ER8411 WAN1'
);
INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, cycle, amount, status, notes) VALUES (
  'line-vf-5g-live', 'شريحة فودافون 5G (الشريحة #1 من 4 خطوط مشتراة)', 'محمول', 'VF-5G-MAADI-WAN2', '100 Mbps', 'فودافون مصر (Vodafone 5G)', 'فاتورة #748994 + باقة 5G', 'شهري', 750, 'active', 'الشريحة الأولى داخل راوتر Vodafone 5G H153-381 كخط طوارئ وتوزيع أحمال'
);
INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, cycle, amount, status, notes) VALUES (
  'line-we-pstn-2', 'خط أرضي 2 — صوت وADSL احتياطي (Grandstream 604A FXO-1)', 'أرضي', '0225177224 · 162892788@tedata.net.eg', '30 Mbps', 'المصرية للاتصالات WE', '0225177224 / 162892788@tedata.net.eg', 'شهري', 250, 'active', 'تم تركيبه على سنترال Grandstream 604A FXO-1 فعلياً'
);
INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, cycle, amount, status, notes) VALUES (
  'line-4b-we-fiber', 'L3VPN Fiber 24Mbps + 6 Governorates (4Mbps ea)', 'أرضي', 'TE-CAI-4B-PRI-4821', '24 Mbps', 'المصرية للاتصالات WE', 'order#6078927 (360,000/yr · حساب E6248558)', 'شهري', 30000, 'active', 'توريد 4–6 أسابيع، وزمن تأخير مستهدف < 5ms'
);
INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, cycle, amount, status, notes) VALUES (
  'line-vf-oct-1', 'خط فودافون محمول #1 (شراء أكتوبر)', 'محمول', '01040000000', 'WhatsApp Business & Meta Business (1/3)', 'فودافون مصر (Vodafone Egypt)', 'شراء أكتوبر 2026 — بانتظار تحديث الرقم النهائي', 'شهري', 0, 'active', 'أحد الخطوط الـ 3 المشتراة والمخصصة لحسابات WhatsApp Business وMeta Business للتطبيقات (حسب العرض التنفيذي الشريحة 6).'
);
INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, cycle, amount, status, notes) VALUES (
  'line-vf-oct-2', 'خط فودافون محمول #2 (شراء أكتوبر)', 'محمول', '01040000000', 'WhatsApp Business & Meta Business (2/3)', 'فودافون مصر (Vodafone Egypt)', 'شراء أكتوبر 2026 — بانتظار تحديث الرقم النهائي', 'شهري', 0, 'active', 'أحد الخطوط الـ 3 المشتراة والمخصصة لحسابات WhatsApp Business وMeta Business للتطبيقات (حسب العرض التنفيذي الشريحة 6).'
);
INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, cycle, amount, status, notes) VALUES (
  'line-vf-oct-3', 'خط فودافون محمول #3 (شراء أكتوبر)', 'محمول', '01040000000', 'WhatsApp Business & Meta Business (3/3)', 'فودافون مصر (Vodafone Egypt)', 'شراء أكتوبر 2026 — بانتظار تحديث الرقم النهائي', 'شهري', 0, 'active', 'أحد الخطوط الـ 3 المشتراة والمخصصة لحسابات WhatsApp Business وMeta Business للتطبيقات (حسب العرض التنفيذي الشريحة 6).'
);

-- ----------------------------------------------------------------------------
-- 12. MARKETING & STRATEGIC TOPICS (5)
-- ----------------------------------------------------------------------------
CREATE TABLE public.marketing_topics (
  id TEXT PRIMARY KEY,
  topic_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  target_app TEXT DEFAULT '',
  rollout_month TEXT DEFAULT '',
  owner TEXT DEFAULT '',
  status TEXT DEFAULT 'معلق',
  notes TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'mkt-4b-launch-21jan', 1, 'خطة الإطلاق الرسمي لتطبيق 4B الموحد (21 يناير)', '', '', 'محمد محسن', 'معتمد للنشر', 'تنسيق الحملة الإعلانية والافتتاحية بالتزامن مع موعد الإطلاق المعتمد في 21 يناير.'
);
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'mkt-4b-brand-identity', 2, 'توحيد الهوية البصرية لشعار 4B وإنتاج المقاطع التعريفية', '', '', 'محمد محسن', 'جاري التجهيز', 'إعداد المواد البصرية والريلز الخاصة بميزة المزايدة العادلة وحماية الخصوصية.'
);
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'mkt-4b-captains-onboard', 3, 'حملة استقطاب الكباتن الأوائل وفحص الجاهزية الميدانية', '', '', 'عمرو وموفق', 'جاري التجهيز', 'ربط تسجيل الكباتن الجدد عبر بوابة الشركاء الميدانيين (ورشة المقطم ومغسلة بيرفكت).'
);
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'mkt-4b-b2b-vouchers', 4, 'تسويق باقات الشركات والكوبونات مسبقة الدفع (B2B)', '', '', 'هاني ومحمد محسن', 'معتمد للنشر', 'تجهيز عروض الرحلات مسبقة الدفع ورموز الاسترداد للشركات والمؤسسات المتعاقدة.'
);
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'mkt-4b-social-cs', 5, 'تشغيل منصات التواصل الاجتماعي وربطها بخدمة العملاء', '', '', 'بسام ومحمد محسن', 'جاري التجهيز', 'توجيه رسائل واستفسارات الركاب والكباتن إلى فريق خدمة العملاء بمقر المعادي.'
);

-- ----------------------------------------------------------------------------
-- 13. MAADI HQ 7-ROOM BLUEPRINT & 27U SERVER RACK INFRASTRUCTURE
-- ----------------------------------------------------------------------------
CREATE TABLE public.floor_plan (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  version INTEGER NOT NULL DEFAULT 1,
  rooms JSONB NOT NULL DEFAULT '[]'::jsonb,
  devices JSONB NOT NULL DEFAULT '[]'::jsonb,
  cameras JSONB NOT NULL DEFAULT '[]'::jsonb,
  voip_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  open_hall_workstations JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.floor_plan (id, company_id, version, rooms, devices, cameras, voip_points, open_hall_workstations) VALUES (
  'maadi-hq-main', 'default-company', 1, '[{"id":"room-1-exec","name":"غرفة 1 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 1","x":775,"y":65,"w":195,"h":245,"dimensionsText":"5.67m × 7.39m","areaSqm":41.9,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"bottom","windows":[{"side":"top"},{"side":"right"}],"equipment":["مكتب تنفيذي + طاولة اجتماعات مصغرة","شاشة 65\" لعرض داشبورد مشاوير","هاتف IP مكتبي","كاميرا CAM-01 (برتقالية صوت وصورة)"],"notes":"غرفة 1 بمساحة 41.9 م² (5.67m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص.","occupants":[],"wallJacks":[{"id":"wj-r1-1","jackCode":"PP1-01","ipAddress":"192.168.10.11","switchPort":1,"vlanId":10,"deviceLabel":"نقطة مكتب الإدارة الرئيسي"},{"id":"wj-r1-2","jackCode":"PP1-02","ipAddress":"192.168.10.12","switchPort":2,"vlanId":10,"deviceLabel":"شاشة العرض 65\" داشبورد مشاوير"}],"deskPhones":[{"id":"dp-r1-1","ext":"100","model":"Grandstream Wave / UCM6304A","ipAddress":"192.168.30.100","switchPort":15}]},{"id":"room-2-finance","name":"غرفة 2 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 2","x":700,"y":65,"w":75,"h":245,"dimensionsText":"1.84m × 7.39m","areaSqm":13.6,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"bottom","windows":[{"side":"top"}],"equipment":["كمبيوتر محاسبي (192.168.10.14)","طابعة فواتير وشيكات","أرشيف الفواتير الضريبية ETA","كاميرا CAM-02 (زرقاء)"],"occupants":[],"wallJacks":[{"id":"wj-r2-1","jackCode":"PP1-03","ipAddress":"192.168.10.14","switchPort":3,"vlanId":10,"deviceLabel":"جهاز الإدارة المالية"}],"deskPhones":[],"notes":"غرفة 2 بمساحة 13.6 م² (1.84m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص."},{"id":"room-3-legal","name":"غرفة 3 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 3","x":625,"y":65,"w":75,"h":245,"dimensionsText":"1.86m × 7.39m","areaSqm":13.7,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"bottom","windows":[{"side":"top"}],"equipment":["خزينة العقود الأصلية (قيمة تك، WE، LTRA)","جهاز كمبيوتر (192.168.10.13)","هاتف IP مكتبي","كاميرا CAM-03 (زرقاء)"],"occupants":[],"wallJacks":[{"id":"wj-r3-1","jackCode":"PP1-04","ipAddress":"192.168.10.13","switchPort":4,"vlanId":10,"deviceLabel":"محطة الشؤون القانونية"}],"deskPhones":[{"id":"dp-r3-1","ext":"300","model":"Grandstream Wave / UCM6304A","ipAddress":"192.168.30.30","switchPort":15}],"notes":"غرفة 3 بمساحة 13.7 م² (1.86m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص."},{"id":"room-4-ops","name":"غرفة 4 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 4","x":445,"y":65,"w":180,"h":245,"dimensionsText":"4.42m × 7.39m","areaSqm":32.7,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":6,"powerOutlets":8,"doorSide":"bottom","windows":[{"side":"top"}],"equipment":["شاشة مراقبة خريطة الرحلات الحية لـ 4B","2 جهاز كمبيوتر لمشرفي العمليات","نظام نداء وطابور مقابلات الكباتن","كاميرا CAM-04 (برتقالية صوت وصورة)"],"occupants":[],"wallJacks":[{"id":"wj-r4-1","jackCode":"PP1-05","ipAddress":"192.168.10.15","switchPort":5,"vlanId":10,"deviceLabel":"جهاز العمليات 1"},{"id":"wj-r4-2","jackCode":"PP1-06","ipAddress":"192.168.10.16","switchPort":6,"vlanId":10,"deviceLabel":"شاشة الخرائط والعمليات 2"}],"deskPhones":[{"id":"dp-r4-1","ext":"700","model":"Grandstream Wave / UCM6304A","ipAddress":"192.168.30.70","switchPort":15},{"id":"dp-r4-2","ext":"701","model":"Grandstream Wave / UCM6304A","ipAddress":"192.168.30.71","switchPort":15}],"notes":"غرفة 4 بمساحة 32.7 م² (4.42m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص."},{"id":"room-open-hall","name":"القاعة الكبرى المفتوحة","shortLabel":"القاعة الكبرى المفتوحة","x":55,"y":65,"w":390,"h":390,"dimensionsText":"9.60m × 12.28m","areaSqm":117.9,"owner":"فريق التطوير + طاقم الكول سنتر (5 موظفين) + خدمة العملاء","networkDrops":24,"powerOutlets":28,"doorSide":"right","windows":[{"side":"top"},{"side":"left"}],"equipment":["أسطول الـ 17 محطة عمل (17 workstations) بترانكات كوابل أرضية","3× Dell OptiPlex 3090 Core i5 + 3 شاشات 22\" بكاميرا مدمجة (230,240)","نقطة Wi-Fi AP سقفية + 5 نقاط هواتف VLAN 30","كاميرات CAM-05, CAM-06, CAM-15 (باب الطوارئ الخلفي)"],"occupants":[{"id":"occ-oh-1","name":"فريق خدمة العملاء","role":"خدمة العملاء"},{"id":"occ-oh-2","name":"فريق التسويق والتطوير","role":"التسويق والدعاية"}],"wallJacks":[{"id":"wj-oh-1","jackCode":"PP1-09..12","ipAddress":"192.168.15.21-37","switchPort":9,"vlanId":15,"deviceLabel":"أسطول 17 محطة عمل + Dell OptiPlex"},{"id":"wj-oh-2","jackCode":"PP2-21","ipAddress":"192.168.40.10","switchPort":31,"vlanId":40,"deviceLabel":"Ceiling Wi-Fi AP"}],"deskPhones":[]},{"id":"room-corridor","name":"الممر الداخلي المركزي","shortLabel":"الممر المركزي · ترانك Cat6","x":440,"y":310,"w":530,"h":145,"dimensionsText":"ممر ربط مركزي","areaSqm":38,"owner":"حركة الموظفين والربط الفيزيائي Cat6","networkDrops":0,"powerOutlets":2,"doorSide":"none","isCorridor":true,"equipment":["ترانك Cat6 الرئيسي السماوي المتفرع للمكاتب","كاميرات CAM-12 (شرق), CAM-13 (غرب), CAM-14 (ممر السيرفرات وWC)"],"occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-5-cto","name":"غرفة 5 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 5","x":55,"y":455,"w":185,"h":245,"dimensionsText":"4.54m × 7.39m","areaSqm":33.5,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":8,"powerOutlets":10,"doorSide":"top","windows":[{"side":"left"}],"equipment":["HP Workstation Z440 #1 & #2 (100,570 و 140,570)","3 شاشات HP 22\" بكاميرات مدمجة + لابتوب HP ZBook","طابعة الشبكة HP LaserJet Pro M404n (192.168.10.45 · PP1-07 / Gi1/0/7)","كاميرا CAM-07 (برتقالية صوت وصورة)"],"occupants":[],"wallJacks":[{"id":"wj-r5-1","jackCode":"PP1-07","ipAddress":"192.168.10.45","switchPort":7,"vlanId":10,"deviceLabel":"طابعة HP LaserJet Pro M404n"},{"id":"wj-r5-2","jackCode":"PP2-12","ipAddress":"192.168.10.20","switchPort":29,"vlanId":10,"deviceLabel":"HP Z440 #1 (Proxmox)"},{"id":"wj-r5-3","jackCode":"PP2-13","ipAddress":"192.168.10.21","switchPort":30,"vlanId":10,"deviceLabel":"HP Z440 #2 (NOC 3x22\")"}],"deskPhones":[{"id":"dp-r5-1","ext":"400","model":"Grandstream Wave (سامح)","ipAddress":"192.168.30.40","switchPort":14},{"id":"dp-r5-2","ext":"401","model":"Grandstream Wave (أحمد عبيد)","ipAddress":"192.168.30.41","switchPort":14}],"notes":"غرفة 5 بمساحة 33.5 م² (4.54m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص."},{"id":"room-6-backend","name":"غرفة 6 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 6","x":240,"y":455,"w":80,"h":245,"dimensionsText":"2.01m × 7.39m","areaSqm":14.8,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"top","equipment":["محطة تطوير بشاشتين","كاميرا CAM-08 (زرقاء)"],"notes":"غرفة 6 بمساحة 14.8 م² (2.01m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص.","occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-7-qa","name":"غرفة 7 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 7","x":320,"y":455,"w":80,"h":245,"dimensionsText":"1.98m × 7.39m","areaSqm":14.6,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"top","equipment":["معمل هواتف اختبار Android/iOS","كاميرا CAM-09 (زرقاء)"],"notes":"غرفة 7 بمساحة 14.6 م² (1.98m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص.","occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-entrance","name":"بهو الاستقبال والمدخل الرئيسي","shortLabel":"الاستقبال والمدخل الرئيسي","x":520,"y":455,"w":165,"h":245,"dimensionsText":"4.04m × 7.39m","areaSqm":29.8,"owner":"الاستقبال والأمن والحضور","networkDrops":4,"powerOutlets":6,"doorSide":"top","equipment":["كونتر استقبال + منفذ طوارئ أنالوج (FXS-1)","جهاز البصمة ZKTeco Biometric (192.168.10.88:4370)","لوحة إنذار الحريق Honeywell 8 Zones","CAM-10 (برتقالية صوت + Face Detection) + CAM-16 (زرقاء خارجية)"],"occupants":[{"id":"occ-ent-1","name":"الاستقبال والأمن","role":"الاستقبال والأمن"}],"wallJacks":[{"id":"wj-ent-1","jackCode":"PP1-08","ipAddress":"192.168.10.88","switchPort":8,"vlanId":10,"deviceLabel":"جهاز البصمة ZKTeco :4370"}],"deskPhones":[]},{"id":"room-wc-1","name":"WC 1 — دورة مياه الإدارة والضيوف","shortLabel":"WC 1 الإدارة","x":755,"y":455,"w":185,"h":70,"dimensionsText":"5.74m × 2.34m","areaSqm":13.4,"owner":"الإدارة والضيوف","networkDrops":0,"powerOutlets":0,"isWc":true,"doorSide":"left","equipment":["خالية تماماً من أي كاميرات أو نقاط شبكة"],"occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-wc-2","name":"WC 2 — دورة مياه الموظفين","shortLabel":"WC 2 الموظفين","x":755,"y":535,"w":185,"h":75,"dimensionsText":"5.74m × 2.27m","areaSqm":13,"owner":"الموظفون","networkDrops":0,"powerOutlets":0,"isWc":true,"doorSide":"left","equipment":["خالية تماماً من أي كاميرات أو نقاط شبكة"],"occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-server","name":"غرفة السيرفرات الرئيسية (27U RACK)","shortLabel":"غرفة السيرفرات · 27U RACK","x":685,"y":620,"w":255,"h":80,"dimensionsText":"5.74m × 1.96m","areaSqm":11.2,"owner":"إدارة التكنولوجيا (سامح وعماد)","networkDrops":16,"powerOutlets":12,"isServerRoom":true,"doorSide":"top","equipment":["باب مصفح بقفل بيومتري + جهاز فحص I-Pook PK65H وأراجة Root 2×1","كابينة Perla 27U (780,650): ER8411 + Grandstream 604A + Cisco 3850 + 2× Patch Panel","Dell PowerEdge R640 Platinum (820,650) + NVR 16ch WD 4TB Purple (860,650)","CAM-11 (برتقالية صوت وصورة مسلطة على الباب المصفح والراك)"],"uncertainNote":"تشغيل التكييف المخصص 24/7 غير مؤكد — برجاء مراجعة إدارة التكنولوجيا (سامح).","occupants":[{"id":"occ-srv-1","name":"عماد","role":"إدارة التكنولوجيا"}],"wallJacks":[{"id":"wj-srv-1","jackCode":"RACK-CORE","ipAddress":"192.168.10.1 / .2","switchPort":49,"vlanId":10,"deviceLabel":"ER8411 + Cisco 3850 10G Trunk"},{"id":"wj-srv-2","jackCode":"PP2-09..11","ipAddress":"192.168.10.9 / .10","switchPort":25,"vlanId":10,"deviceLabel":"Dell R640 iDRAC9 + 4×LACP"},{"id":"wj-srv-3","jackCode":"PP2-01..08","ipAddress":"192.168.20.100","switchPort":17,"vlanId":20,"deviceLabel":"Hikvision NVR 16ch + 16 Cameras"}],"deskPhones":[]}]'::jsonb, '[{"id":"fp-27u-rack","roomId":"room-server","label":"27U RACK (Perla)","kind":"rack","x":780,"y":650,"colorHex":"#f59e0b","ip":"192.168.10.1 / .2","invoiceRef":"RedLine #15947 + QTS #1172","detail":"TP-Link ER8411 + Grandstream 604A + Cisco 3850 + 2× Patch Panel 24P — انقر لفتح جرافيك الراك 27U مباشرة","opensRackView":true},{"id":"fp-dell-r640","roomId":"room-server","label":"Dell R640 Platinum","kind":"server","x":820,"y":650,"colorHex":"#06b6d4","ip":"192.168.10.10 (iDRAC .9)","invoiceRef":"QTS #1169 (54,000 ج.م)","detail":"2× Xeon 8160 + 64GB ECC + 4× LACP + iDRAC9 Enterprise","opensRackView":true},{"id":"fp-nvr-16ch","roomId":"room-server","label":"NVR 16ch + 4TB Purple","kind":"nvr","x":860,"y":650,"colorHex":"#6366f1","ip":"192.168.20.100","invoiceRef":"عرض الأصدقاء (55,050 ج.م)","detail":"Hikvision DS-7616NI-I2/16P + قرص WD Purple 4TB (ملاحظة هندسية: سعة 4TB لـ 16 كاميرا 5MP تكفي ~6–8 أيام مستمراً 3-4Mbps أو 15 يوماً فقط بـ Motion Detection / Bitrate مخفض — يلزم التحقق مع عماد)","opensRackView":true},{"id":"fp-wan-lines","roomId":"room-server","label":"WAN1 WE (0227549801) + VF 5G + FXO 0225177224","kind":"wan","x":912,"y":650,"colorHex":"#10b981","ip":"WAN1 / WAN2 / FXO-1","invoiceRef":"WE 0227549801 & 0225177224 + VF #748994","detail":"خط أرضي 1 WE ADSL (0227549801 · 162911334@tedata.net.eg) → ER8411 WAN1 | Vodafone 5G → WAN2 | خط أرضي 2 PSTN (0225177224 · 162892788@tedata.net.eg) → Grandstream 604A FXO-1"},{"id":"fp-z440-1","roomId":"room-5-cto","label":"HP Z440 #1","kind":"workstation","x":100,"y":570,"colorHex":"#6366f1","ip":"192.168.10.20","invoiceRef":"QTS #1169","detail":"HP Workstation Z440 (Proxmox VE 8.x) + شاشات"},{"id":"fp-z440-2","roomId":"room-5-cto","label":"HP Z440 #2 (3×22\")","kind":"workstation","x":140,"y":570,"colorHex":"#6366f1","ip":"192.168.10.21","invoiceRef":"QTS #1169","detail":"محطة مراقبة وتطوير بـ 3 شاشات HP 22\" + لابتوب HP ZBook"},{"id":"fp-printer-m404n","roomId":"room-5-cto","label":"HP LaserJet M404n","kind":"printer","x":195,"y":635,"colorHex":"#f59e0b","ip":"192.168.10.45","invoiceRef":"أصل مكتبي","detail":"طابعة الشبكة المربوطة على المنفذ PP1-07 وCisco Gi1/0/7","opensRackView":true},{"id":"fp-dell-optiplex-3","roomId":"room-open-hall","label":"3× Dell OptiPlex 3090 + 3×22\"","kind":"workstation","x":230,"y":240,"colorHex":"#6366f1","ip":"192.168.15.21-23","invoiceRef":"تكنو ستورز الدقي (39,901 ج.م)","detail":"3× Dell Core i5 Gen 10 + 3× شاشات HP 22\" بكاميرا مدمجة ضمن أسطول 17 محطة عمل"},{"id":"fp-wifi-ap","roomId":"room-open-hall","label":"Ceiling Wi-Fi AP","kind":"wifi","x":280,"y":150,"colorHex":"#38bdf8","ip":"192.168.40.10","detail":"نقطة بث لاسلكي سقفية — VLAN 40 (PP2-21..24)"},{"id":"fp-zkteco","roomId":"room-entrance","label":"ZKTeco البصمة","kind":"biometric","x":560,"y":655,"colorHex":"#e11d48","ip":"192.168.10.88:4370","detail":"جهاز البصمة عند مدخل المعادي (متابعة الإدارة وشؤون المقر وسامح)"},{"id":"fp-fire-panel","roomId":"room-entrance","label":"Honeywell 8-Zone إنذار حريق","kind":"fire","x":645,"y":655,"colorHex":"#e11d48","detail":"لوحة إنذار الحريق الرئيسية بالاستقبال"}]'::jsonb, '[{"id":"cam-01","code":"CAM-01","roomId":"room-1-exec","location":"مكتب 1 الإدارة التنفيذية (فهد)","x":790,"y":85,"angle":135,"fov":85,"range":120,"hasAudio":true,"model":"Hikvision 5MP Audio IP","ipAddress":"192.168.20.11","nvrChannel":1,"notes":"تغطية مكتب الإدارة التنفيذية وطاولة الاجتماعات بالصوت والصورة"},{"id":"cam-02","code":"CAM-02","roomId":"room-2-finance","location":"مكتب 2 الإدارة المالية (هاني)","x":710,"y":85,"angle":120,"fov":80,"range":110,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.12","nvrChannel":2},{"id":"cam-03","code":"CAM-03","roomId":"room-3-legal","location":"مكتب 3 الشؤون القانونية (محمد مصطفى)","x":635,"y":85,"angle":120,"fov":80,"range":110,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.13","nvrChannel":3},{"id":"cam-04","code":"CAM-04","roomId":"room-4-ops","location":"مكتب 4 العمليات والكباتن (عمرو / موفق)","x":460,"y":85,"angle":130,"fov":85,"range":110,"hasAudio":true,"model":"Hikvision 5MP Audio IP","ipAddress":"192.168.20.14","nvrChannel":4,"notes":"توثيق مقابلات الكباتن بالصوت والصورة"},{"id":"cam-05","code":"CAM-05","roomId":"room-open-hall","location":"القاعة المفتوحة — الزاوية الشمالية الغربية","x":75,"y":85,"angle":135,"fov":95,"range":160,"hasAudio":false,"model":"Hikvision 5MP Wide IP","ipAddress":"192.168.20.15","nvrChannel":5},{"id":"cam-06","code":"CAM-06","roomId":"room-open-hall","location":"القاعة المفتوحة — الزاوية الشمالية الشرقية","x":420,"y":85,"angle":225,"fov":95,"range":160,"hasAudio":false,"model":"Hikvision 5MP Wide IP","ipAddress":"192.168.20.16","nvrChannel":6},{"id":"cam-07","code":"CAM-07","roomId":"room-5-cto","location":"مكتب 5 إدارة التكنولوجيا (سامح)","x":75,"y":475,"angle":45,"fov":85,"range":120,"hasAudio":true,"model":"Hikvision 5MP Audio IP","ipAddress":"192.168.20.17","nvrChannel":7,"notes":"حماية وتوثيق مكتب إدارة التكنولوجيا وأجهزة Z440"},{"id":"cam-08","code":"CAM-08","roomId":"room-6-backend","location":"مكتب 6 هندسة النظم الخلفية","x":250,"y":475,"angle":60,"fov":80,"range":110,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.18","nvrChannel":8},{"id":"cam-09","code":"CAM-09","roomId":"room-7-qa","location":"مكتب 7 جودة التطبيقات","x":330,"y":475,"angle":60,"fov":80,"range":110,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.19","nvrChannel":9},{"id":"cam-10","code":"CAM-10","roomId":"room-entrance","location":"بهو الاستقبال والمدخل الرئيسي","x":535,"y":475,"angle":60,"fov":90,"range":130,"hasAudio":true,"model":"Hikvision 5MP Audio + Face","ipAddress":"192.168.20.20","nvrChannel":10,"notes":"كشف الوجوه + الصوت عند باب الدخول الذكي"},{"id":"cam-11","code":"CAM-11","roomId":"room-server","location":"غرفة السيرفرات والراك 27U","x":705,"y":635,"angle":30,"fov":85,"range":110,"hasAudio":true,"model":"Hikvision 5MP Audio IP","ipAddress":"192.168.20.21","nvrChannel":11,"notes":"تنبيه عدم يقين: عدد الكاميرات الصوتية 4 أم 5 (CAM-01,04,07,10,11) — يحتاج تأكيد سامح."},{"id":"cam-12","code":"CAM-12","roomId":"room-corridor","location":"الممر الرئيسي — قطاع الشرق","x":740,"y":350,"angle":180,"fov":90,"range":150,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.22","nvrChannel":12},{"id":"cam-13","code":"CAM-13","roomId":"room-corridor","location":"الممر الرئيسي — قطاع الغرب","x":480,"y":350,"angle":0,"fov":90,"range":150,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.23","nvrChannel":13},{"id":"cam-14","code":"CAM-14","roomId":"room-corridor","location":"ممر السيرفرات ودورات المياه","x":710,"y":430,"angle":90,"fov":85,"range":120,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.24","nvrChannel":14},{"id":"cam-15","code":"CAM-15","roomId":"room-open-hall","location":"باب الطوارئ والخروج الخلفي بالقاعة","x":60,"y":380,"angle":45,"fov":85,"range":110,"hasAudio":false,"model":"Hikvision 5MP Bullet IP","ipAddress":"192.168.20.25","nvrChannel":15},{"id":"cam-16","code":"CAM-16","roomId":"room-entrance","location":"الواجهة الخارجية ومدخل العمارة والشارع","x":670,"y":690,"angle":270,"fov":90,"range":140,"hasAudio":false,"model":"Hikvision 5MP Bullet IR 50m","ipAddress":"192.168.20.26","nvrChannel":16}]'::jsonb, '[{"id":"voip-ext-100","ext":"EXT 100","roomId":"room-1-exec","label":"فهد — الإدارة التنفيذية","x":890,"y":170,"model":"Grandstream Wave","vlanPort":"قطاع 1xx · VLAN 30 / Wave"},{"id":"voip-ext-300","ext":"EXT 300","roomId":"room-3-legal","label":"محمد مصطفى — الشؤون القانونية","x":660,"y":175,"model":"Grandstream Wave / UCM6304A","vlanPort":"قطاع 3xx · PP1-15 · VLAN 30"},{"id":"voip-ext-400","ext":"EXT 400","roomId":"room-5-cto","label":"سامح — إدارة التكنولوجيا","x":195,"y":515,"model":"Grandstream Wave Desktop/Mobile","vlanPort":"قطاع 4xx · PP1-14 · Cisco Gi1/0/14 PoE+"},{"id":"voip-ext-401","ext":"EXT 401","roomId":"room-5-cto","label":"أحمد عبيد — إدارة التكنولوجيا","x":195,"y":575,"model":"Grandstream Wave / UCM6304A","vlanPort":"قطاع 4xx · PP1-14 · VLAN 30"},{"id":"voip-ext-700","ext":"EXT 700","roomId":"room-4-ops","label":"عمرو — إدارة العمليات","x":525,"y":175,"model":"Grandstream Wave / UCM6304A","vlanPort":"قطاع 7xx · PP1-15 · VLAN 30"},{"id":"voip-ext-701","ext":"EXT 701","roomId":"room-4-ops","label":"موفق — إدارة العمليات","x":580,"y":175,"model":"Grandstream Wave / UCM6304A","vlanPort":"قطاع 7xx · PP1-15 · VLAN 30"}]'::jsonb, '[]'::jsonb
);

CREATE TABLE public.meshawir_rack_devices (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  rack_id TEXT DEFAULT 'rack-maadi-27u',
  u_position INTEGER NOT NULL DEFAULT 1,
  u_height INTEGER NOT NULL DEFAULT 1,
  name TEXT NOT NULL,
  arabic_name TEXT DEFAULT '',
  model TEXT DEFAULT '',
  manufacturer TEXT DEFAULT '',
  device_category TEXT DEFAULT '',
  serial_number TEXT DEFAULT '',
  ip_management TEXT DEFAULT '',
  mac_address TEXT DEFAULT '',
  power_watts INTEGER DEFAULT 0,
  operating_temp_c INTEGER DEFAULT 0,
  status TEXT DEFAULT 'online',
  notes TEXT DEFAULT ''
);

INSERT INTO public.meshawir_rack_devices (id, company_id, rack_id, u_position, u_height, name, arabic_name, model, manufacturer, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'patch-panel-1', 'default-company', 'rack-maadi-27u', 27, 1, 'Patch Panel 24 Port #1', 'لوحة التوزيع الأولى Cat6 (المكاتب والكول سنتر والطابعة والهواتف)', 'Cat6 24-Port 1U Patch Panel', 'Perla / RedLine', 'patch_panel', 'PP1-24P-01', 'Passive', 'Passive', 0, 22, 'online', 'المنفذ PP1-07 مخصص لطابعة HP LaserJet Pro M404n بمكتب 5'
);
INSERT INTO public.meshawir_rack_devices (id, company_id, rack_id, u_position, u_height, name, arabic_name, model, manufacturer, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'cisco-switch-48', 'default-company', 'rack-maadi-27u', 26, 1, 'Cisco Catalyst 3850-48P PoE+', 'سويتش سيسكو المركزي 48 بورت PoE+ (Dual 715W PSU + 4x 10G SFP+)', 'WS-C3850-48P-S Dual 715W', 'Cisco Systems', 'switch', 'FCW2148L0P9', '192.168.10.2', 'F4:0F:1B:7A:48:00', 340, 31, 'online', 'يدير جميع الـ VLANs (10, 15, 20, 30, 40, 50, 90-92, 99) ويربط ER8411 و604A وR640'
);
INSERT INTO public.meshawir_rack_devices (id, company_id, rack_id, u_position, u_height, name, arabic_name, model, manufacturer, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'patch-panel-2', 'default-company', 'rack-maadi-27u', 25, 1, 'Patch Panel 24 Port #2', 'لوحة التوزيع الثانية Cat6 (الكاميرات الـ 16 والسيرفرات والواي فاي)', 'Cat6 24-Port 1U Patch Panel', 'Perla / RedLine', 'patch_panel', 'PP2-24P-02', 'Passive', 'Passive', 0, 22, 'online', 'توصيلات الكاميرات والواي فاي والسيرفرات مفحوصة بـ I-Pook PK65H'
);
INSERT INTO public.meshawir_rack_devices (id, company_id, rack_id, u_position, u_height, name, arabic_name, model, manufacturer, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'dell-r640', 'default-company', 'rack-maadi-27u', 24, 1, 'Dell PowerEdge R640 + HP Z440 Vault', 'سيرفر ديل بلاتينيوم R640 (8x SAS/NVMe + 4x LACP + iDRAC9) + رف Z440 Proxmox', 'PowerEdge R640 (2x Xeon 8160 48C, 64GB ECC) + Z440 #1', 'Dell / HP Enterprise', 'server', '7X9K4R2 / Z440-01', '192.168.10.10 (iDRAC: .9 | Z440: .20)', 'D8:9E:F3:11:42:01', 560, 35, 'online', '4 منافذ LACP + iDRAC9 + Proxmox VE 8.x + حاويات Docker + خزنة الباك أب 3:00 ص'
);
INSERT INTO public.meshawir_rack_devices (id, company_id, rack_id, u_position, u_height, name, arabic_name, model, manufacturer, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'rack-spacer-empty', 'default-company', 'rack-maadi-27u', 21, 3, '3U Airflow & Expansion Bay', 'مسافة تهوية وفصل حراري فارغة واضحة (U23–U21 · 3U Airflow Bay)', 'Clear Airflow Separation Bay', 'Perla', 'spacer', 'EMPTY-3U-BAY', 'N/A', 'N/A', 0, 23, 'online', 'عزل حراري حقيقي بعرض الراك بين R640 وأجهزة الصوت والمراقبة مع إظهار قضبان الراك'
);
INSERT INTO public.meshawir_rack_devices (id, company_id, rack_id, u_position, u_height, name, arabic_name, model, manufacturer, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'nvr-16-ch', 'default-company', 'rack-maadi-27u', 20, 1, 'Hikvision 16-Channel 4K NVR', 'مسجل كاميرات المراقبة هيكفيجن 16 قناة 4K (هارد 4TB WD Purple)', 'DS-7616NI-I2/16P', 'Hikvision', 'nvr', 'HK-NVR-16-01', '192.168.20.100', 'C4:2F:90:3A:55:12', 140, 29, 'online', '16 قناة بدقة 5MP (منها 4 صوتية) + مخرج HDMI/VGA لشاشات المراقبة على VLAN 20'
);
INSERT INTO public.meshawir_rack_devices (id, company_id, rack_id, u_position, u_height, name, arabic_name, model, manufacturer, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'grandstream-pbx-604a', 'default-company', 'rack-maadi-27u', 19, 1, 'Grandstream UCM6304A ("604A") IP PBX', 'السنترال الذكي جراند ستريم 604A (شاشة LCD + FXO 1-4 + FXS 1-2) [مُشغّل]', 'Grandstream UCM6304A Enterprise IP PBX', 'Grandstream Networks', 'pbx', 'GS-604A-MAADI', 'https://192.168.30.1:8089', '00:0B:82:94:12:3C', 45, 26, 'online', 'جديد ومشترى ومفعّل: يظهر شاشة LCD + WAN + LAN (Gi1/0/13) + الخط الأرضي الثاني راكب على FXO-1 + استقبال 100 على FXS-1'
);
INSERT INTO public.meshawir_rack_devices (id, company_id, rack_id, u_position, u_height, name, arabic_name, model, manufacturer, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'tplink-er8411-fw', 'default-company', 'rack-maadi-27u', 18, 1, 'TP-Link ER8411 Enterprise Router & Firewall', 'جدار الحماية والراوتر المركزي TP-Link ER8411 (Multi-WAN + VPN) [مُشغّل]', 'TP-Link Omada ER8411 10G Multi-WAN Router & Firewall', 'TP-Link Omada', 'firewall', 'TPL-ER8411-01', '192.168.10.1', '70:4C:A5:10:E2:80', 60, 28, 'online', 'جديد ومشترى ومفعّل: يربط WAN1 (خط أرضي 1 WE ADSL) + WAN2 (Vodafone 5G) + WAN3 (جاهز لفايبر WE L3VPN) + ترنك LAN إلى سيسكو 3850'
);

CREATE TABLE public.meshawir_rack_ports (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  device_id TEXT NOT NULL,
  port_number INTEGER NOT NULL,
  label TEXT DEFAULT '',
  status TEXT DEFAULT 'active',
  connected_device TEXT DEFAULT '',
  device_type TEXT DEFAULT '',
  user_endpoint TEXT DEFAULT '',
  ip_address TEXT DEFAULT '',
  mac_address TEXT DEFAULT '',
  vlan_name TEXT DEFAULT '',
  vlan_id INTEGER DEFAULT 10,
  speed_duplex TEXT DEFAULT '',
  poe_watts NUMERIC(8,2) DEFAULT 0,
  cable_color TEXT DEFAULT '',
  patch_panel_cross_port INTEGER DEFAULT NULL,
  notes TEXT DEFAULT ''
);

INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'er8411-p1', 'default-company', 'tplink-er8411-fw', 1, 'WAN1 (RJ45)', 'active', 'راوتر خط أرضي 1 — إنترنت WE ADSL', 'uplink', 'خط أرضي 1 بالمعادي (WE ADSL)', '192.168.1.1 / PPPoE', '70:4C:A5:10:E2:81', 'WAN1 - WE ADSL', 90, '1000 Mbps Full', 0, 'yellow', NULL, 'شغال فعلياً الآن كمصدر إنترنت أرضي أساسي داخل ER8411'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'er8411-p2', 'default-company', 'tplink-er8411-fw', 2, 'WAN2 (RJ45)', 'active', 'راوتر Vodafone 5G (فودافون الجيل الخامس)', 'uplink', 'باقة إنترنت Vodafone 5G بالمقر', '192.168.8.1 (Gateway)', '70:4C:A5:10:E2:82', 'WAN2 - Vodafone 5G', 90, '1000 Mbps Full', 0, 'red', NULL, 'شغال فعلياً الآن على ER8411 لموازنة الأحمال والسرعة العالية والطوارئ'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'er8411-p3', 'default-company', 'tplink-er8411-fw', 3, 'WAN3 (SFP+)', 'standby', 'مسار فايبر المصرية للاتصالات WE L3VPN 24Mbps', 'uplink', 'سنترال المعادي ↔ القرية الذكية (PO 6078927)', '10.240.18.2', '70:4C:A5:10:E2:83', 'VLAN 90 - WE L3VPN', 90, '10G SFP+ Ready', 0, 'cyan', NULL, 'منفذ جاهز لوصول خط الفايبر خلال 4–6 أسابيع'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'er8411-p4', 'default-company', 'tplink-er8411-fw', 4, 'LAN1 Trunk (10G SFP+)', 'active', 'ترنك الشبكة الرئيسي ↔ سويتش سيسكو 3850 (Gi1/0/33)', 'switch', 'قلب الشبكة الداخلية وتوزيع جميع VLANs', '192.168.10.1', '70:4C:A5:10:E2:84', 'All VLANs 802.1Q Trunk', 10, '10G Full Duplex', 0, 'blue', NULL, 'يمرر قواعد الجدار الناري وعزل الشبكات لكل أجهزة المقر'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p1', 'default-company', 'grandstream-pbx-604a', 1, 'LAN (Gigabit)', 'active', 'سويتش سيسكو 3850 منفذ Gi1/0/13', 'switch', 'جهات اتصال القطاعات (100 الإدارة التنفيذية · 300 الشؤون القانونية · 400-401 التكنولوجيا · 700-701 العمليات)', '192.168.30.1', '00:0B:82:94:12:3C', 'VLAN 30 - VoIP PBX', 30, '1000 Mbps Full', 0, 'green', 13, 'واجهة الإدارة https://192.168.30.1:8089 + Grandstream Wave'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p2', 'default-company', 'grandstream-pbx-604a', 2, 'WAN (SIP)', 'active', 'واجهة VoIP عبر TP-Link ER8411', 'firewall', 'دعم خطوط SIP والمكالمات المشفرة', '192.168.30.2', '00:0B:82:94:12:3D', 'VLAN 30 - VoIP PBX', 30, '1000 Mbps Full', 0, 'green', NULL, 'جاهز لربط SIP Trunks'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p3', 'default-company', 'grandstream-pbx-604a', 3, 'FXO-1 (PSTN)', 'active', 'الخط الأرضي الثاني بالمعادي (0225177224)', 'uplink', 'مكالمات الركاب والكباتن والاستقبال (IVR)', '0225177224 (FXO-1)', 'Analog FXO-1', 'VLAN 30 - VoIP PBX', 30, 'Analog PSTN', 0, 'amber', NULL, 'الخط الأرضي الثاني 0225177224 (162892788@tedata.net.eg) موصل وشغال الآن'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p4', 'default-company', 'grandstream-pbx-604a', 4, 'FXO-2..4', 'standby', 'منافذ خطوط أرضية للتوسع المستقبلي', 'uplink', 'احتياطي 3 خطوط خارجية', 'PSTN Expansion', 'Analog FXO 2-4', 'VLAN 30 - VoIP PBX', 30, 'Analog PSTN', 0, 'slate', NULL, 'جاهزة لإضافة خطوط خدمة عملاء إضافية'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p5', 'default-company', 'grandstream-pbx-604a', 5, 'FXS-1 (Analog Port)', 'standby', 'منفذ FXS-1 الأنالوج المباشر بالمقر', 'voip_phone', 'متاح لربط فاكس أو هاتف طوارئ أنالوج (تحويلة 100 — فهد)', 'Analog FXS-1', 'Analog FXS-1', 'VLAN 30 - VoIP PBX', 30, 'Analog FXS', 0, 'green', NULL, 'يعمل في الطوارئ عند انقطاع الشبكة — قطاع 100 الإدارة التنفيذية'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p6', 'default-company', 'grandstream-pbx-604a', 6, 'FXS-2', 'free', 'متاح لهاتف طوارئ إضافي', 'voip_phone', 'غير مخصص', '', 'Analog FXS-2', 'VLAN 30 - VoIP PBX', 30, 'Analog FXS', 0, 'slate', NULL, 'تذكرة MSH-IT-2026-084 لاستكمال ترقيم القطاعات وIVR'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p1', 'default-company', 'cisco-switch-48', 1, 'Gi1/0/1', 'active', 'محطة عمل عماد (إدارة التكنولوجيا)', 'workstation', 'مكتب 5 — إدارة التكنولوجيا (PP1-01)', '192.168.10.12', 'A4:BB:6D:10:01:01', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 1, 'إدارة التكنولوجيا'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p2', 'default-company', 'cisco-switch-48', 2, 'Gi1/0/2', 'active', 'محطة عمل سامح (إدارة التكنولوجيا)', 'workstation', 'مكتب 5 — إدارة التكنولوجيا (PP1-02)', '192.168.10.11', 'A4:BB:6D:10:01:02', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 2, 'إدارة التكنولوجيا'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p3', 'default-company', 'cisco-switch-48', 3, 'Gi1/0/3', 'active', 'جهاز محمد مصطفى (الشؤون القانونية)', 'workstation', 'مكتب 4/6 — الشؤون القانونية (PP1-03)', '192.168.10.13', 'A4:BB:6D:10:01:03', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 3, 'ملفات قيمة تك وLTRA وITIDA'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p4', 'default-company', 'cisco-switch-48', 4, 'Gi1/0/4', 'active', 'جهاز هاني (الإدارة المالية)', 'workstation', 'مكتب 2 — الإدارة المالية (PP1-04)', '192.168.10.14', 'A4:BB:6D:10:01:04', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 4, 'بوابة الضرائب ETA وبوابة فوري'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p5', 'default-company', 'cisco-switch-48', 5, 'Gi1/0/5', 'active', 'جهاز موفق (إدارة العمليات)', 'workstation', 'مكتب 3 — غرفة عمليات 4B (PP1-05)', '192.168.10.15', 'A4:BB:6D:10:01:05', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 5, 'متابعة الرحلات وطوارئ SOS'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p6', 'default-company', 'cisco-switch-48', 6, 'Gi1/0/6', 'active', 'جهاز عمرو (إدارة العمليات)', 'workstation', 'مكتب 3 — غرفة عمليات 4B (PP1-06)', '192.168.10.16', 'A4:BB:6D:10:01:06', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 6, 'إدارة الكباتن والحوافز'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p7', 'default-company', 'cisco-switch-48', 7, 'Gi1/0/7', 'active', 'طابعة ليزر شبكية HP LaserJet Pro M404n', 'printer', 'مكتب 5 — مخرج الغرفة Room Drop PP1-07', '192.168.10.45', '3C:2A:F4:88:40:07', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'orange', 7, 'المنفذ المرجعي لطابعة التقارير والعقود وبوالص الشحن'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p8', 'default-company', 'cisco-switch-48', 8, 'Gi1/0/8', 'active', 'جهاز كول سنتر #1 (Dell OptiPlex Core i5)', 'workstation', 'القاعة المفتوحة — مقعد 1 (PP1-08)', '192.168.15.21', 'B8:CA:3A:15:00:08', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Full', 0, 'indigo', 8, 'شاشة HP 22" بكاميرا مدمجة'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p9', 'default-company', 'cisco-switch-48', 9, 'Gi1/0/9', 'active', 'جهاز كول سنتر #2 (Dell OptiPlex Core i5)', 'workstation', 'القاعة المفتوحة — مقعد 2 (PP1-09)', '192.168.15.22', 'B8:CA:3A:15:00:09', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Full', 0, 'indigo', 9, 'شاشة HP 22" بكاميرا مدمجة'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p10', 'default-company', 'cisco-switch-48', 10, 'Gi1/0/10', 'active', 'جهاز كول سنتر #3 (Dell OptiPlex Core i5)', 'workstation', 'القاعة المفتوحة — مقعد 3 (PP1-10)', '192.168.15.23', 'B8:CA:3A:15:00:10', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Full', 0, 'indigo', 10, 'شاشة HP 22" بكاميرا مدمجة'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p11', 'default-company', 'cisco-switch-48', 11, 'Gi1/0/11', 'standby', 'مخرج كول سنتر #4 (توسعة +5 أجهزة Dell)', 'workstation', 'القاعة المفتوحة — مقعد 4 (PP1-11)', '192.168.15.24', '', 'VLAN 15 - كول سنتر', 15, 'Auto 1G Ready', 0, 'indigo', 11, 'ضمن خطة استكمال 8 مقاعد فورية'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p12', 'default-company', 'cisco-switch-48', 12, 'Gi1/0/12', 'standby', 'مخرج كول سنتر #5 / إدارة العمليات', 'workstation', 'القاعة المفتوحة — مقعد 5 (PP1-12)', '192.168.15.25', '', 'VLAN 15 - كول سنتر', 15, 'Auto 1G Ready', 0, 'indigo', 12, 'خرائط حرارية وتقارير التشغيل'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p13', 'default-company', 'cisco-switch-48', 13, 'Gi1/0/13', 'active', 'سنترال جراند ستريم Grandstream 604A (LAN)', 'pbx', 'راك U19 — السنترال المركزي (PP1-13)', '192.168.30.1', '00:0B:82:94:12:3C', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps Full', 0, 'green', 13, 'شغال ومربوط بالخط الأرضي الثاني 0225177224'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p14', 'default-company', 'cisco-switch-48', 14, 'Gi1/0/14', 'active', 'إدارة التكنولوجيا (400 سامح · 401 أحمد عبيد)', 'voip_phone', 'مكتب 5 — قطاع التكنولوجيا 4xx (PP1-14 · Wave + IP)', '192.168.30.11', '00:0B:82:AA:30:14', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps PoE+', 8.4, 'green', 14, 'تحويلات إدارة التكنولوجيا (400 و401)'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p15', 'default-company', 'cisco-switch-48', 15, 'Gi1/0/15', 'active', 'الإدارة التنفيذية والقانونية والعمليات (100 فهد · 300 قانونية · 700-701 عمليات)', 'voip_phone', 'غرف 1–4 (PP1-15 · Wave + IP)', '192.168.30.13', '00:0B:82:AA:30:15', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps PoE+', 12.6, 'green', 15, 'أرقام القطاعات الفعالة (100 و300 و700 و701)'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p16', 'default-company', 'cisco-switch-48', 16, 'Gi1/0/16', 'standby', 'توسعة قطاع التشغيل والكول سنتر (702+ مستقبلاً)', 'voip_phone', 'القاعة الكبرى المفتوحة (PP1-16)', '192.168.30.17', '00:0B:82:AA:30:16', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps PoE+', 0, 'green', 16, 'جاهز لإضافة تحويلات الموظفين الجدد ضمن قطاع 7xx'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p17', 'default-company', 'cisco-switch-48', 17, 'Gi1/0/17', 'active', 'مسجل كاميرات Hikvision 16ch 4K NVR', 'nvr', 'راك U20 — غرفة السيرفرات (PP2-01)', '192.168.20.100', 'C4:2F:90:3A:55:12', 'VLAN 20 - كاميرات CCTV', 20, '1000 Mbps Full', 0, 'purple', 1, 'معزول بالكامل على VLAN 20'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p18', 'default-company', 'cisco-switch-48', 18, 'Gi1/0/18', 'active', 'كاميرات 1 و 2 (المدخل والاستقبال صوتية)', 'camera', 'المدخل والاستقبال (PP2-02)', '192.168.20.11', 'C4:2F:90:20:01:02', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11.2, 'purple', 2, 'كاميرا 2 مزودة بميكروفون صوتي'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p19', 'default-company', 'cisco-switch-48', 19, 'Gi1/0/19', 'active', 'كاميرات 3 و 4 (البصمة وغرفة السيرفرات صوتية)', 'camera', 'ممر السيرفرات (PP2-03)', '192.168.20.13', 'C4:2F:90:20:03:04', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11.4, 'purple', 3, 'كاميرا 4 صوتية على باب غرفة السيرفرات'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p20', 'default-company', 'cisco-switch-48', 20, 'Gi1/0/20', 'active', 'كاميرات 5 و 6 (داخل السيرفرات + القاعة ركن 1)', 'camera', 'غرفة السيرفرات والقاعة (PP2-04)', '192.168.20.15', 'C4:2F:90:20:05:06', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 10.8, 'purple', 4, 'مراقبة راك 27U من الداخل'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p21', 'default-company', 'cisco-switch-48', 21, 'Gi1/0/21', 'active', 'كاميرات 7 و 8 (القاعة المفتوحة أركان 2 و 3)', 'camera', 'القاعة الكبرى (PP2-05)', '192.168.20.17', 'C4:2F:90:20:07:08', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 10.5, 'purple', 5, 'تغطية شاملة للكول سنتر'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p22', 'default-company', 'cisco-switch-48', 22, 'Gi1/0/22', 'active', 'كاميرات 9 و 10 (القاعة ركن 4 + عمليات صوتية)', 'camera', 'القاعة والعمليات (PP2-06)', '192.168.20.19', 'C4:2F:90:20:09:10', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11.2, 'purple', 6, 'كاميرا 10 صوتية بغرفة العمليات'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p23', 'default-company', 'cisco-switch-48', 23, 'Gi1/0/23', 'active', 'كاميرات 11 و 12 (الممر + المالية ومكتب 5 صوتية)', 'camera', 'الممر ومكتب 5 (PP2-07)', '192.168.20.21', 'C4:2F:90:20:11:12', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11, 'purple', 7, 'كاميرا 12 صوتية'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p24', 'default-company', 'cisco-switch-48', 24, 'Gi1/0/24', 'active', 'كاميرات 13–16 (QA، المطبخ، الواجهة، الطابعة)', 'camera', 'باقي المقر (PP2-08)', '192.168.20.23', 'C4:2F:90:20:13:16', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 14.5, 'purple', 8, 'مكتمل بكاميرات الأصدقاء 5MP'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p25', 'default-company', 'cisco-switch-48', 25, 'Gi1/0/25', 'active', 'Dell PowerEdge R640 — LACP Link 1', 'server', 'راك U24 — سيرفر الإنتاج (PP2-17)', '192.168.10.10', 'D8:9E:F3:11:42:01', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', 17, 'عضو في تجميع 4Gbps LACP'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p26', 'default-company', 'cisco-switch-48', 26, 'Gi1/0/26', 'active', 'Dell PowerEdge R640 — LACP Link 2', 'server', 'راك U24 — سيرفر الإنتاج', '192.168.10.10', 'D8:9E:F3:11:42:02', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', NULL, 'عضو في تجميع 4Gbps LACP'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p27', 'default-company', 'cisco-switch-48', 27, 'Gi1/0/27', 'active', 'Dell PowerEdge R640 — LACP Link 3', 'server', 'راك U24 — سيرفر الإنتاج', '192.168.10.10', 'D8:9E:F3:11:42:03', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', NULL, 'عضو في تجميع 4Gbps LACP'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p28', 'default-company', 'cisco-switch-48', 28, 'Gi1/0/28', 'active', 'Dell PowerEdge R640 — LACP Link 4', 'server', 'راك U24 — سيرفر الإنتاج', '192.168.10.10', 'D8:9E:F3:11:42:04', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', NULL, 'عضو في تجميع 4Gbps LACP'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p29', 'default-company', 'cisco-switch-48', 29, 'Gi1/0/29', 'active', 'وحدة إدارة سيرفر ديل iDRAC9 Enterprise', 'server', 'راك U24 — إدارة خارج النطاق OOB', '192.168.10.9', 'D8:9E:F3:11:42:09', 'VLAN 99 - إدارة معزولة', 99, '1000 Mbps Full', 0, 'red', NULL, 'تحكم وإعادة تشغيل السيرفر عن بعد'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p30', 'default-company', 'cisco-switch-48', 30, 'Gi1/0/30', 'active', 'محطة/سيرفر HP Z440 #1 (Proxmox VE & Docker)', 'server', 'راك U24 — بيئة الحاويات وخزنة الباك أب (PP2-18)', '192.168.10.20', 'E4:11:5B:C9:88:10', 'VLAN 50 - سيرفرات', 50, '1000 Mbps Full', 0, 'cyan', 18, 'تشغيل Proxmox VE 8.x + Docker + النسخ الليلي 3:00 ص'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p31', 'default-company', 'cisco-switch-48', 31, 'Gi1/0/31', 'active', 'خزنة مراقبة HP Z440 #2 (مكتب 5 — 3 شاشات)', 'workstation', 'مكتب 5 — إدارة ومراقبة (PP1-19)', '192.168.10.22', 'E4:11:5B:C9:88:22', 'VLAN 50 - سيرفرات', 50, '1000 Mbps Full', 0, 'cyan', 19, 'محطة التطوير والمراقبة الثلاثية'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p32', 'default-company', 'cisco-switch-48', 32, 'Gi1/0/32', 'active', 'جهاز البصمة والحضور ZKTeco Biometric', 'workstation', 'مدخل المقر — الإدارة وشؤون المقر (PP1-20)', '192.168.10.88', '00:17:61:10:88:32', 'VLAN 10 - إدارة وموظفون', 10, '100 Mbps Full', 0, 'blue', 20, 'بورت 4370 لبرنامج الحضور — إدارة التكنولوجيا'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p33', 'default-company', 'cisco-switch-48', 33, 'Gi1/0/33', 'active', 'جدار الحماية والراوتر TP-Link ER8411 (LAN Trunk)', 'firewall', 'راك U18 — البوابة الأمنية المركزية', '192.168.10.1', '70:4C:A5:10:E2:80', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Trunk', 0, 'yellow', NULL, 'يربط ER8411 بالسويتش لتمرير إنترنت WE ADSL + Vodafone 5G'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p34', 'default-company', 'cisco-switch-48', 34, 'Gi1/0/34', 'standby', 'منفذ احتياطي لإدارة VLAN 99 / اختبار WireGuard', 'firewall', 'بيئة عزل واختبار داخلية', '192.168.10.3', '', 'VLAN 99 - إدارة معزولة', 99, '1000 Mbps Full', 0, 'red', NULL, 'منفذ إدارة واختبار معزول احتياطي'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p35', 'default-company', 'cisco-switch-48', 35, 'Gi1/0/35', 'standby', 'مكتب البرمجة وضمان الجودة (شاغر — غرفة 7)', 'workstation', 'غرفة 7 — QA & Dev (PP1-21)', '192.168.10.35', '', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 21, 'مجهز لاختبار تطبيق 4B الموحد'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p36', 'default-company', 'cisco-switch-48', 36, 'Gi1/0/36', 'standby', 'مكتب الشؤون الإدارية (شاغر — غرفة 6)', 'workstation', 'غرفة 6 — شؤون المقر (PP1-22)', '192.168.10.36', '', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 22, 'جاهز لتسكين الشؤون الإدارية'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p37', 'default-company', 'cisco-switch-48', 37, 'Gi1/0/37', 'active', 'أكسس بوينت واي فاي Ubiquiti UniFi AP #1', 'access_point', 'سقف الصالة والاستقبال (PP2-21)', '192.168.10.150', '74:83:C2:40:37:01', 'VLAN 40 - واي فاي', 40, '1000 Mbps PoE+', 15.4, 'white', 21, 'بث شبكة الموظفين وشبكة الضيوف المعزولة'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p38', 'default-company', 'cisco-switch-48', 38, 'Gi1/0/38', 'standby', 'أكسس بوينت واي فاي UniFi AP #2 (غرف الإدارة)', 'access_point', 'سقف الممر الإداري (PP2-22)', '192.168.10.151', '', 'VLAN 40 - واي فاي', 40, 'PoE+ Ready', 0, 'white', 22, 'جاهز للتوسع في التغطية اللاسلكية'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p45', 'default-company', 'cisco-switch-48', 45, 'Gi1/0/45', 'active', 'دائرة 4B المباشرة الأساسية (WE Fiber PRI-4821)', 'uplink', 'سنترال المعادي ↔ سحابة 4B', '10.10.40.10', '00:1A:A1:91:45:01', 'VLAN 90-92 خطوط WE و4B', 91, '1000 Mbps Full', 0, 'cyan', NULL, 'اختبار زمن التأخير < 5ms'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p46', 'default-company', 'cisco-switch-48', 46, 'Gi1/0/46', 'standby', 'دائرة طوارئ 4B الاحتياطية (DR-4822)', 'uplink', 'مسار التحويل الفوري DR', '10.10.40.11', '00:1A:A1:92:46:01', 'VLAN 90-92 خطوط WE و4B', 92, '1000 Mbps Full', 0, 'orange', NULL, 'Failover تلقائي عند انقطاع الخط الأساسي'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p47', 'default-company', 'cisco-switch-48', 47, 'Gi1/0/47', 'active', 'إدارة السويتش Console / OOB Port', 'switch', 'إدارة شبكة المعادي', '192.168.10.2', 'F4:0F:1B:7A:48:47', 'VLAN 99 - إدارة معزولة', 99, '1000 Mbps Full', 0, 'red', NULL, 'SSH Management لسامح وعماد — بانتظار تنظيف وتثبيت جدول 1–48'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p48', 'default-company', 'cisco-switch-48', 48, 'Gi1/0/48', 'active', 'خط تجميع فايبر WE (24Mbps L3VPN Hub - PO 6078927)', 'uplink', 'المعادي ↔ القرية الذكية و6 محافظات', '10.50.10.1', '00:1A:A1:90:48:01', 'VLAN 90-92 خطوط WE و4B', 90, '1000 Mbps Full', 0, 'cyan', NULL, 'توريد 4–6 أسابيع عبر أحمد محرم'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p39', 'default-company', 'cisco-switch-48', 39, 'Gi1/0/39', 'free', 'مخرج توسعة القاعة الكبرى #1', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.39', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p40', 'default-company', 'cisco-switch-48', 40, 'Gi1/0/40', 'free', 'مخرج توسعة القاعة الكبرى #2', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.40', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p41', 'default-company', 'cisco-switch-48', 41, 'Gi1/0/41', 'free', 'مخرج توسعة القاعة الكبرى #3', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.41', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p42', 'default-company', 'cisco-switch-48', 42, 'Gi1/0/42', 'free', 'مخرج توسعة القاعة الكبرى #4', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.42', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p43', 'default-company', 'cisco-switch-48', 43, 'Gi1/0/43', 'free', 'مخرج توسعة القاعة الكبرى #5', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.43', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
);
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p44', 'default-company', 'cisco-switch-48', 44, 'Gi1/0/44', 'free', 'مخرج توسعة القاعة الكبرى #6', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.44', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
);

-- ----------------------------------------------------------------------------
-- 14. FIELD PARTNERS DIRECTORY (2) & VEHICLE INSPECTIONS (2)
-- ----------------------------------------------------------------------------
CREATE TABLE public.partners_4b (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  partner_code TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  name_en TEXT DEFAULT '',
  category_id TEXT NOT NULL DEFAULT 'automotive',
  tier_id TEXT NOT NULL DEFAULT 'standard',
  status TEXT NOT NULL DEFAULT 'active',
  contact_person TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  governorate TEXT DEFAULT '',
  address TEXT DEFAULT '',
  account_manager_name TEXT DEFAULT '',
  branches JSONB NOT NULL DEFAULT '[]'::jsonb,
  partner_staff JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_user_id TEXT DEFAULT '',
  linked_username TEXT DEFAULT '',
  inspections_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT ''
);

INSERT INTO public.partners_4b (id, company_id, partner_code, name_ar, name_en, category_id, tier_id, status, contact_person, phone, email, governorate, address, account_manager_name, branches, partner_staff, linked_user_id, linked_username, inspections_count, created_at) VALUES (
  'prt-mokattam-001', 'default-company', 'PRT-MKT-001', 'ورشة المقطم لصيانة السيارات', 'El-Mokattam Automotive Maintenance Workshop', 'automotive', 'gold', 'active', 'علاء عبد التواب (مدير التشغيل)', '+20 100 412 8890', 'ops@mokattam-auto.example', 'القاهرة', 'الهضبة الوسطى، محور ياسر رزق، قطعة 42، المقطم', 'عمرو', '[{"id":"br-mkt-01","branchCode":"BR-PRTMKT001-01","branchName":"فرع المقطم الرئيسي (الهضبة الوسطى)","governorate":"القاهرة","district":"المقطم","address":"الهضبة الوسطى، محور ياسر رزق، قطعة 42","workingHours":"يومياً 09:00 صباحاً — 10:00 مساءً","branchManagerName":"علاء عبد التواب","branchManagerPhone":"+20 100 412 8890","dailyCapacityVehicles":28,"isMainBranch":true,"active":true},{"id":"br-mkt-02","branchCode":"BR-PRTMKT001-02","branchName":"نقطة فحص المعادي — طريق الأتوستراد","governorate":"القاهرة","district":"المعادي","address":"طريق الأتوستراد، بجانب بنزينة وطنية المعادي","workingHours":"السبت إلى الخميس 10:00 صباحاً — 09:00 مساءً","branchManagerName":"كريم شحاتة","branchManagerPhone":"+20 106 320 4412","dailyCapacityVehicles":16,"isMainBranch":false,"active":true}]'::jsonb, '[{"id":"st-mkt-1","name":"علاء عبد التواب","roleTitle":"رئيس فريق الفحص الفني","department":"تشغيل وفحص","phone":"+20 100 412 8890","branchName":"فرع المقطم الرئيسي (الهضبة الوسطى)","internalLiaisonName":"عمرو"},{"id":"st-mkt-2","name":"سامح فؤاد","roleTitle":"محاسب التسويات والفواتير","department":"مالية وحسابات","phone":"+20 100 412 8895","branchName":"فرع المقطم الرئيسي (الهضبة الوسطى)","internalLiaisonName":"هاني"}]'::jsonb, 'acc-partner-mokattam', 'prt_mokattam', 1, '2026-09-01'
);
INSERT INTO public.partners_4b (id, company_id, partner_code, name_ar, name_en, category_id, tier_id, status, contact_person, phone, email, governorate, address, account_manager_name, branches, partner_staff, linked_user_id, linked_username, inspections_count, created_at) VALUES (
  'prt-perfect-002', 'default-company', 'PRT-PRF-002', 'مغسلة بيرفكت لغسيل السيارات', 'Perfect Car Wash & Detailing Hub', 'community', 'silver', 'active', 'ياسر عبد الفتاح', '+20 101 553 2040', 'care@perfect-wash.example', 'القاهرة', 'مدينة نصر، الحي العاشر، محور المشير طنطاوي', 'موفق', '[{"id":"br-prf-01","branchCode":"BR-PRTPRF002-01","branchName":"محطة بيرفكت الرئيسية — محور المشير","governorate":"القاهرة","district":"مدينة نصر","address":"محور المشير طنطاوي، بجوار بوابة الخدمة الشرقية","workingHours":"يومياً 08:00 صباحاً — 12:00 منتصف الليل","branchManagerName":"ياسر عبد الفتاح","branchManagerPhone":"+20 101 553 2040","dailyCapacityVehicles":45,"isMainBranch":true,"active":true}]'::jsonb, '[{"id":"st-prf-1","name":"ياسر عبد الفتاح","roleTitle":"مشرف جودة الغسيل والفحص الظاهري","department":"تشغيل وفحص","phone":"+20 101 553 2040","branchName":"محطة بيرفكت الرئيسية — محور المشير","internalLiaisonName":"موفق"}]'::jsonb, 'acc-partner-perfect', 'prt_perfect', 1, '2026-10-01'
);

CREATE TABLE public.partner_vehicle_inspections (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  inspection_code TEXT NOT NULL,
  partner_id TEXT NOT NULL,
  partner_code TEXT NOT NULL,
  partner_name TEXT NOT NULL,
  branch_name TEXT DEFAULT '',
  captain_name TEXT NOT NULL,
  captain_phone TEXT NOT NULL,
  plate_number TEXT NOT NULL,
  vehicle_make TEXT NOT NULL,
  vehicle_model TEXT NOT NULL,
  vehicle_year TEXT DEFAULT '',
  vehicle_class TEXT DEFAULT '',
  checks JSONB NOT NULL DEFAULT '{}'::jsonb,
  verdict TEXT NOT NULL DEFAULT 'fit',
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  technician_notes TEXT DEFAULT '',
  admin_review_status TEXT NOT NULL DEFAULT 'pending_review',
  admin_review_note TEXT DEFAULT '',
  reviewed_by TEXT DEFAULT '',
  created_at TEXT DEFAULT ''
);

INSERT INTO public.partner_vehicle_inspections (id, company_id, inspection_code, partner_id, partner_code, partner_name, branch_name, captain_name, captain_phone, plate_number, vehicle_make, vehicle_model, vehicle_year, vehicle_class, checks, verdict, photos, technician_notes, admin_review_status, admin_review_note, reviewed_by, created_at) VALUES (
  'insp-seed-1041', 'default-company', 'INSP-202612-1041', 'prt-mokattam-001', 'PRT-MKT-001', 'ورشة المقطم لصيانة السيارات', 'فرع المقطم الرئيسي (الهضبة الوسطى)', 'كريم عبد العزيز منصور', '+20 100 842 1930', 'س ن د 4829', 'نيسان', 'صني', '2024', 'سيدان اقتصادي', '{"engineAndCooling":true,"brakesAndTires":true,"acAndLights":true,"bodyAndInterior":true,"safetyKit":true}'::jsonb, 'fit', '[{"id":"ph-1041-1","label":"واجهة أمامية ولوحة","dataUrl":"/assets/partners/nissan-sunny-bay.jpg","capturedAt":"2026-12-04T10:15:00.000Z"},{"id":"ph-1041-2","label":"الصالون والعداد","dataUrl":"/assets/partners/interior-odometer-check.jpg","capturedAt":"2026-12-04T10:16:00.000Z"}]'::jsonb, 'تم فحص المحرك، دورة التبريد، تيل الفرامل الأمامي، وكفاءة التكييف. السيارة بحالة ممتازة ومطابقة لشروط تشغيل 4B.', 'approved_for_4b', 'معتمدة للتشغيل الفوري على فئة سيدان اقتصادي في تطبيق 4B.', 'عمرو', '2026-12-04T10:18:00.000Z'
);
INSERT INTO public.partner_vehicle_inspections (id, company_id, inspection_code, partner_id, partner_code, partner_name, branch_name, captain_name, captain_phone, plate_number, vehicle_make, vehicle_model, vehicle_year, vehicle_class, checks, verdict, photos, technician_notes, admin_review_status, admin_review_note, reviewed_by, created_at) VALUES (
  'insp-seed-1042', 'default-company', 'INSP-202612-1042', 'prt-perfect-002', 'PRT-PRF-002', 'مغسلة بيرفكت لغسيل السيارات', 'محطة بيرفكت الرئيسية — محور المشير', 'أحمد سلامة عبد المقصود', '+20 112 390 7741', 'ط ق م 9134', 'هيونداي', 'إلنترا HD', '2023', 'سيدان مميز (VIP)', '{"engineAndCooling":true,"brakesAndTires":true,"acAndLights":true,"bodyAndInterior":true,"safetyKit":true}'::jsonb, 'fit', '[{"id":"ph-1042-1","label":"واجهة أمامية ولوحة","dataUrl":"/assets/partners/hyundai-elantra-wash.jpg","capturedAt":"2026-12-06T14:20:00.000Z"},{"id":"ph-1042-2","label":"الصالون والعداد","dataUrl":"/assets/partners/interior-odometer-check.jpg","capturedAt":"2026-12-06T14:22:00.000Z"}]'::jsonb, 'تم غسيل وتلميع الهيكل وتعقيم الصالون بالكامل. الطفاية والمثلث والإستبن متوفرة والسيارة جاهزة للاعتماد.', 'pending_review', '', '', '2026-12-06T14:25:00.000Z'
);

-- ----------------------------------------------------------------------------
-- 15. EXECUTIVE DECISIONS LOG (28)
-- ----------------------------------------------------------------------------
CREATE TABLE public.decisions_log (
  id TEXT PRIMARY KEY,
  question_num INTEGER,
  category TEXT DEFAULT '',
  question_text TEXT NOT NULL,
  selected_option TEXT DEFAULT '',
  custom_answer TEXT DEFAULT '',
  resolution_status TEXT DEFAULT '',
  assigned_to TEXT DEFAULT '',
  decided_by TEXT DEFAULT '',
  decided_at TEXT DEFAULT '',
  review_note TEXT DEFAULT ''
);

INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-002', 2, 'إطلاق 4B والمتاجر', 'ما الموقف النهائي للجدول الزمني مع شركة قيمة تك (7 أسابيع M1–M5)؟', 'الالتزام بخطة الـ 7 أسابيع كما هي', '', 'answered', 'سامح', 'سامح', '2026-11-29T18:44:48.488+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-003', 3, 'إطلاق 4B والمتاجر', 'بوابة الدفع الإلكتروني الأساسية عند إطلاق 4B الموحد:', 'Fawry Pay فقط مع Webhook HMAC', '', 'answered', 'سامح', 'سامح', '2026-11-29T18:44:54.802+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-005', 5, 'إطلاق 4B والمتاجر', 'سياسة الخرائط والتوجيه في لوحة تحكم 4B وتطبيقَي العملاء والكباتن:', 'Google Maps API بالكامل (4 مفاتيح مقيدة)', '', 'answered', 'سامح', 'سامح', '2026-11-29T18:45:03.204+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-006', 6, 'إطلاق 4B والمتاجر', 'نطاق المكالمة المقنّعة Agora VoIP (شاشة 802-20710):', 'تفعيل Agora مركز بيانات ألمانيا قبل الإطلاق', '', 'answered', 'سامح', 'سامح', '2026-11-29T18:45:25.087+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-007', 7, 'إطلاق 4B والمتاجر', 'التاريخ المعتمد للإطلاق الرسمي لتطبيق 4B الموحد:', 'بيتا مغلقة منتصف ديسمبر 2026 وإطلاق عام يناير 2027', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:08:04.836+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-008', 8, 'إطلاق 4B والمتاجر', 'موقف استلام السورس كود النهائي وملفات APK/AAB من شركة قيمة تك على GitHub الشركة:', 'لم يُسلّم السورس كود الكامل بعد', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:08:15.065+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-009', 9, 'إطلاق 4B والمتاجر', 'حالة حسابات المتاجر (Apple Developer / Google Play) واستخراج رقم D-U-N-S:', 'مفعّلان بالكامل وجاهزان للنشر', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:08:21.013+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-010', 10, 'إطلاق 4B والمتاجر', 'الموافقات التنظيمية والربط التقني مع بوابة LTRA للنقل البري الذكي:', 'الملف قيد الاستكمال القانوني مع محمد مصطفى بالتوازي مع البيتا', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:08:31.453+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-011', 11, 'إطلاق 4B والمتاجر', 'تخزين الصور ومستندات الكباتن (البطاقة والرخصة والفيش) في الإنتاج:', 'Cloudinary Authenticated Private برابط مؤقت موقّع', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:08:37.491+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-012', 12, 'إطلاق 4B والمتاجر', 'خدمة التحقق الحيوي للكباتن CompreFace Liveness وسياسة الاحتفاظ بالصور:', 'تحتاج اختبار سرعة استجابة وتدقيق أمان قبل البيتا | تعمل على سحابة WE داخل مصر مع حفظ مؤقت 1–3 أسابيع ثم الحذف التلقائي | مراجعة الموافقة القانونية لسياسة الخصوصية مع محمد مصطفى | كل ما سبق مطلوب قبل فتح التسجيل العام', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:08:49.603+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-013', 13, 'إطلاق 4B والمتاجر', 'اختبار الضغط (Load Testing) والنسخ الاحتياطي لقاعدة PostgreSQL + PostGIS لتطبيق 4B:', 'تكليف عماد وسامح بإعداد خطة DR كاملة قبل الإطلاق | اختبار k6 لـ 500–1000 طلب متزامن + نسخة احتياطية يومية وتجربة استعادة', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:09:04.273+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-014', 14, 'إطلاق 4B والمتاجر', 'سقف الميزانية الشهري لخرائط Google Maps Platform في التجارب والإطلاق:', 'تحديد السقف مع الإدارة المالية (هاني)', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:09:14.885+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-015', 15, 'المقر والبنية التحتية', 'الحالة الفعلية لجهاز Online UPS وتكييف غرفة السيرفرات وحساس الحرارة بالمقر:', 'قيد التوريد/التجهيز مع وجود موعد استلام محدد', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:09:24.65+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-017', 17, 'المقر والبنية التحتية', 'الجرد الفعلي لأجهزة الكمبيوتر واللابتوب والشاشات (المقر + المخزن إن وجد):', 'يوجد دفعة أجهزة إضافية بالمخزن أو جاري توريدها للكول سنتر | مطلوب جرد بالسيريال نمبر لكل موظف لتوقيع استمارة العُهدة', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:09:51.665+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-018', 18, 'المقر والبنية التحتية', 'هواتف الاختبار الذكية (Android / iOS) وشرائح التحقق 2FA/OTP المسجلة كعهدة:', 'تستخدم أجهزة شخصية مؤقتاً ويحتاج الفريق أجهزة اختبار رسمية', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:10:03.815+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-019', 19, 'المقر والبنية التحتية', 'تراخيص أنظمة التشغيل وبرامج العمل والحماية (Windows / Office / Antivirus) على أجهزة المقر:', '[قرار: توجيه إلى: عماد (IT والشبكات)]', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:10:17.525+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-020', 20, 'المقر والبنية التحتية', 'تسجيلات كاميرات Hikvision الـ 16: مدة الاحتفاظ المعتمدة وتوزيع الكاميرات الصوتية:', '15 يوماً فقط لتكفي مساحة الهارد الحالي | مراجعة سعة الـ NVR (4TB WD Purple) مع عماد', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:10:30.185+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-023', 23, 'المالية والعقود', 'البيانات الضريبية والسجل التجاري لشركة مشاوير للمنصات الرقمية:', 'الرقم 662709268 مؤكد من الأوراق الرسمية', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:11:02.99+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-025', 25, 'المالية والعقود', 'تثبيت تواريخ سداد الأقساط ربع السنوية القادمة لعقود WE Cloud (PO #6078933) والفايبر (PO #6078927):', 'السداد مرتبط بتاريخ التفعيل الفعلي ومراجعته مع هاني | إدراج تواريخ الاستحقاق الدقيقة في جدول المدفوعات لتفعيل التنبيه التلقائي', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:11:23.067+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-026', 26, 'المالية والعقود', 'أي دفعات أو مستحقات مالية متبقية لشركة قيمة تك أو موردين آخرين وموعد استحقاقها:', 'لا توجد دفعات فورية — القادم مرتبط بمحاضر استلام مراحل 4B', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:14:30.672+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-027', 27, 'المالية والعقود', 'وسيلة الدفع المعتمدة للاشتراكات الدولية (Apple / Google / Supabase / BroadNet / Zoho):', 'مؤقتاً ببطاقة شخصية مع تسوية فواتير شهرية', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:14:43.219+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-028', 28, 'المالية والعقود', 'عقد فريق الدعاية السنوي (45,000 ج.م — 4 أفراد): تثبيت تاريخ البدء وفصل ميزانية الإعلانات المدفوعة (Ads Spend):', 'المبلغ لأتعاب الفريق فقط، وميزانية الإعلانات تُعتمد بطلب منفصل شهرياً | تثبيت تاريخ بدء العقد الرسمي والأسماء الأربعة النهائية بالنظام | الربط بتقييم شهري (KPIs) بواسطة محمد محسن وعمرو | كل ما سبق معتمد', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:11:53.524+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-029', 29, 'المالية والعقود', 'موعد تجديد وتأمين النطاق الرسمي لمنظومة 4B (`mashawer.com.eg`):', 'تجديد mashawer.com.eg لسنتين وتثبيت نطاقات منظومة 4B والشركة في النظام', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:12:07.054+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-030', 30, 'التشغيل والحوكمة', 'هيكل الحسابات المعتمدة داخل منظومة 4B CRM وتوثيق السرية (NDA):', 'تفعيل تدريجي: القيادات والإدارة المالية وIT أولاً، ثم باقي الفريق بعد توقيع NDA | إلزام كل موظف بتغيير كلمة المرور الافتراضية (12345678) من أول دخول | ربط التفعيل بمراجعة سريعة لصلاحيات كل دور في شاشة الصلاحيات | البدء بتفعيل الحسابات الرئيسية هذا الأسبوع', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:12:27.012+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-031', 31, 'التشغيل والحوكمة', 'خطة ترقيم تحويلات السنترال الداخلي Grandstream UCM6304A:', 'إضافة تحويلات قطاع التشغيل والخدمة (702–709) تدريجياً عند انضمام أفراد الكول سنتر | الاعتماد على Grandstream Wave على أجهزة الكمبيوتر والموبايل بدون عِدد مكتبية حالياً | شراء عِدد مكتبية IP محددة للمكاتب الإدارية لاحقاً | توحيد رقم الدعم الرئيسي على الخط 0225177224 (FXO-1)', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:12:51.154+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-032', 32, 'التشغيل والحوكمة', 'حوافز الكباتن الأوائل والعدد المستهدف في التشغيل التجريبي لـ 4B بالقاهرة:', 'تخصيص ميزانية كوبونات ترويجية للركاب تعتمد من هاني وفهد | إطلاق تجريبي بـ 50–100 كابتن موثق مع عمولة مخفضة أو 0% أول شهر | تنفيذ الخطة بالتنسيق بين عمرو وموفق وفريق الدعاية | مراجعة العرض التسويقي قبل التشغيل التجريبي بأسبوع', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:13:54.656+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-033', 33, 'التشغيل والحوكمة', 'إدارة ملفات ومستندات الإدارة المالية (Word/Excel/PDF) وأرشيف عقود الشركة في الـ CRM:', 'إضافة روابط/مستندات في جدول العقود والاعتمادات + تصدير مهام هاني في شاشته | توفير لوحة متابعة مخصصة للإدارة المالية (الاشتراكات، الموافقات، الفواتير، الموازنة) | تنفيذ الثلاث نقاط معاً بعد مراجعة ملفات هاني', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:14:16.136+00:00', ''
);
INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (
  'dec-036', 36, 'التشغيل والحوكمة', 'شروط اعتماد الاستلام البرمجي (Acceptance SLA) مع المطورين قبل صرف أي مستحقات:', 'تسليم Git Commit واضح + Clean Build + تقرير QA من علي + توقيع سامح وهاني | اختبار أمني وفحص مفاتيح API وعدم وجود Hardcoded Secrets | ربط كل مرحلة تطويرية بمحضر استلام موثق داخل جدول التسليمات | تطبيق الشروط الثلاثة معاً كقاعدة إلزامية', '', 'answered', 'سامح', 'سامح', '2026-11-29T20:13:11.284+00:00', ''
);

-- ----------------------------------------------------------------------------
-- 16. DOMAINS & HOSTING (2)
-- ----------------------------------------------------------------------------
CREATE TABLE public.domains (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT,
  provider TEXT,
  start_date TEXT,
  cycle TEXT,
  amount NUMERIC(14,2),
  due_date TEXT,
  auto_renew BOOLEAN DEFAULT FALSE,
  notes TEXT
);

INSERT INTO public.domains (id, name, kind, provider, start_date, cycle, amount, due_date, auto_renew, notes) VALUES (
  'dom-01', 'mashawer.com.eg', 'دومين', 'المصرية EC (محمد الحلو)', '2026-08-09', 'سنوي', 1254, '2027-08-09', FALSE, 'النطاق الوطني الرسمي لشركة مشاوير للمنصات الرقمية — مسجل ومجدد لسنتين'
);
INSERT INTO public.domains (id, name, kind, provider, start_date, cycle, amount, due_date, auto_renew, notes) VALUES (
  'dom-02', 'استضافة الموقع الرئيسي Host1', 'استضافة', 'المصرية EC (محمد الحلو)', '2026-08-11', 'سنوي', 2508, '2027-08-11', FALSE, 'استضافة موقع مشاوير (cPanel Host1 · IP 144.76.103.15 · مساحة 50GB LiteSpeed)'
);

-- ----------------------------------------------------------------------------
-- 17. WANTED DOMAINS (1)
-- ----------------------------------------------------------------------------
CREATE TABLE public.wanted_domains (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  ext TEXT,
  provider TEXT,
  priority TEXT,
  status TEXT,
  project TEXT,
  notes TEXT
);

INSERT INTO public.wanted_domains (id, name, ext, provider, priority, status, project, notes) VALUES (
  'wdom-01', 'mashweer.net', '.net', 'EC / مسجل خارجي', 'عالية', 'محجوز', 'عدة تطبيقات', 'نطاق بديل محجوز لتوجيهه للبوابة الرسمية mashawer.com.eg'
);

-- ----------------------------------------------------------------------------
-- 18. API KEYS & CREDENTIALS VAULT (4)
-- ----------------------------------------------------------------------------
CREATE TABLE public.api_keys (
  id TEXT PRIMARY KEY,
  provider TEXT,
  service TEXT,
  site TEXT,
  env TEXT,
  key_label TEXT,
  secret_location TEXT,
  billing TEXT
);

INSERT INTO public.api_keys (id, provider, service, site, env, key_label, secret_location, billing) VALUES (
  'key-01', 'Google Maps', 'Maps / Places / Directions API', '4B', 'Production', '4B_SERVER_MAPS_KEY', 'خزنة الأسرار الإدارية / .env', 'حسب الاستخدام'
);
INSERT INTO public.api_keys (id, provider, service, site, env, key_label, secret_location, billing) VALUES (
  'key-02', 'BroadNet', 'OTP & Bulk SMS Gateway (20,000 SMS)', '4B', 'Production', 'BROADNET_API_KEY', 'خزنة الأسرار الإدارية (حساب مشاوير #219197)', 'رصيد مسبق'
);
INSERT INTO public.api_keys (id, provider, service, site, env, key_label, secret_location, billing) VALUES (
  'key-03', 'Cloudinary', 'Signed Media Storage', '4B', 'Production', 'CLOUDINARY_API_SECRET', 'خزنة الأسرار الإدارية (mashweer-cloud)', 'رصيد مسبق'
);
INSERT INTO public.api_keys (id, provider, service, site, env, key_label, secret_location, billing) VALUES (
  'key-04', 'Fawry Enterprise', 'Payment & Wallet Webhook', '4B', 'Production / Staging', 'FAWRY_MERCHANT_CODE_MASHWEER', 'خزنة الإدارة المالية', 'حسب الاستخدام'
);

-- ----------------------------------------------------------------------------
-- 19. SITES & SYSTEM PANELS (5)
-- ----------------------------------------------------------------------------
CREATE TABLE public.sites (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT,
  purpose TEXT,
  providers TEXT,
  pwd_type TEXT,
  it_owner TEXT
);

INSERT INTO public.sites (id, name, url, purpose, providers, pwd_type, it_owner) VALUES (
  'site-01', 'راوتر وفايروول TP-Link ER8411 (المقر الرئيسي)', 'https://192.168.10.1', 'إدارة خط WE ADSL (0227549801) + Static Public IP + Vodafone 5G + WireGuard VPN', 'مقر المعادي', 'برايفت (الماستر)', 'عماد'
);
INSERT INTO public.sites (id, name, url, purpose, providers, pwd_type, it_owner) VALUES (
  'site-02', 'سنترال Grandstream UCM6304A (604A)', 'https://192.168.30.1:8089', 'نظام ترقيم القطاعات (1xx, 3xx, 4xx, 7xx) وتطبيق Wave وربط الخط الأرضي 0225177224', 'مقر المعادي', 'برايفت (الماستر)', 'عماد'
);
INSERT INTO public.sites (id, name, url, purpose, providers, pwd_type, it_owner) VALUES (
  'site-03', 'بوابة WE Cloud & F5 WAF', 'https://cloud.te.eg/portal', 'إدارة خوادم 4B السحابية وجدار F5 WAF والـ SSL VPN (حساب E6248558)', 'المصرية للاتصالات WE', 'برايفت (الماستر)', 'عماد'
);
INSERT INTO public.sites (id, name, url, purpose, providers, pwd_type, it_owner) VALUES (
  'site-04', 'لوحة المصرية EC للعملاء والـ DNS', 'https://clients.ec.com.eg/clientarea.php', 'إدارة DNS وتجديد نطاق mashawer.com.eg واستضافة Host1', 'EC Egypt', 'برايفت (الماستر)', 'عماد'
);
INSERT INTO public.sites (id, name, url, purpose, providers, pwd_type, it_owner) VALUES (
  'site-05', 'لوحة Proxmox VE 8.x (محطة Z440 #1)', 'https://192.168.10.20:8006', 'إدارة خوادم التطوير الافتراضية والنسخ الاحتياطي المحلي', 'مقر المعادي', 'برايفت (الماستر)', 'عماد'
);

-- ----------------------------------------------------------------------------
-- 20. RECORDED PAYMENTS (12)
-- ----------------------------------------------------------------------------
CREATE TABLE public.payments (
  id TEXT PRIMARY KEY,
  paid_on TEXT,
  item TEXT NOT NULL,
  amount NUMERIC(14,2),
  method TEXT,
  ref TEXT,
  notes TEXT,
  owner_approval_status TEXT DEFAULT 'pending_owner_approval',
  owner_approved_by TEXT DEFAULT NULL,
  owner_approved_at TEXT DEFAULT NULL,
  owner_approval_note TEXT DEFAULT NULL
);

INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-01', '2026-09-26', 'فاتورة QTS #1169 (سيرفر Dell R640 + جهازي HP Z440)', 96295.8, 'تحويل بنكي', 'ETA #1169', 'توريد خادم R640 ومحطتي Z440 لغرفة الخوادم المصفحة', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-02', '2026-06-09', 'فاتورة تكنو ستورز الدقي (3 أجهزة Dell + 3 شاشات HP)', 39901.14, 'تحويل بنكي', 'ETA Techno', 'محطات عمل الإدارة والتشغيل بالمقر', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-03', '2026-03-29', 'فاتورة رد لاين البستان (كابينة راك بيرلا 27U وأدوات الشبكة)', 18550, 'نقدي', 'ETA RedLine', 'كابينة الراك وتجهيزات غرفة الخوادم', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-04', '2026-09-28', 'فاتورة QTS #1172 (سويتش سيسكو Catalyst 3850 48P)', 11970, 'تحويل بنكي', 'ETA #1172', 'السويتش الرئيسي 48 منفذ جيجابت PoE+', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-05', '2026-09-28', 'إذن المنشاوي البستان (هاردات SAS 1.2TB و 2TB)', 8510, 'نقدي', 'إذن مؤقت #001096', 'هاردات تخزين إضافية لسيرفر R640 ومحطة Z440', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-06', '2026-09-28', 'فاتورة فودافون صقر قريش (راوتر H153-381 والشريحة والباقة)', 3326.46, 'نقدي', '748994', 'راوتر 5G خط الطوارئ الاحتياطي للشبكة', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-07', '2026-03-26', 'فاتورة طيبة رنين (سلم 6 درجات وكراسي وترابيزة)', 2951, 'نقدي', 'ETA #40-0217871', 'أثاث وأدوات صيانة لغرفة السيرفرات والمقر', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-08', '2026-08-11', 'فاتورة EC (تجديد استضافة Host1 حتى أغسطس 2027)', 2508, 'تحويل بنكي', 'EC #1331', 'استضافة موقع مشاوير الرئيسي لمدة سنة', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-09', '2026-08-09', 'فاتورة EC (تجديد نطاق mashawer.com.eg حتى أغسطس 2027)', 1254, 'تحويل بنكي', 'EC #1325', 'تجديد الدومين الرسمي mashawer.com.eg', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-10', '2026-11-27', 'عقد دعاية وتسويق سنوي (12 شهراً) — 4 أفراد', 45000, 'تحويل بنكي', 'عقد دعاية 12 شهر', 'فريق الدعاية المكون من 4 أفراد لنشر تطبيق 4B والحملات', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-11', '2026-11-12', 'فاتورة BroadNet الضريبية SA/2026/668 (20,000 SMS)', 5399.04, 'InstaPay #901178292895', 'ETA SA/2026/668', 'شحن رصيد 20,000 رسالة OTP وإشعارات لـ 4B', 'pending_owner_approval', NULL, NULL, NULL
);
INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (
  'pay-12', '2026-11-16', 'فاتورة ديجيتال دريمز الضريبية SO-4-4310 (سنترال UCM6304A + راوتر ER8411)', 59625, 'تحويل / شيك', 'ETA SO-4-4310', 'توريد وتركيب السنترال الذكي والراوتر الموحد', 'pending_owner_approval', NULL, NULL, NULL
);

-- ----------------------------------------------------------------------------
-- 21. APP DELIVERABLES & STAGES (10)
-- ----------------------------------------------------------------------------
CREATE TABLE public.deliverables (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL,
  stage TEXT,
  item TEXT NOT NULL,
  owner TEXT,
  status TEXT,
  progress_pct INTEGER NOT NULL DEFAULT 0,
  acceptance TEXT DEFAULT '',
  received_on TEXT DEFAULT '',
  end_date TEXT,
  notes TEXT DEFAULT ''
);

INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-01', 'app-4b-unified', 'التخطيط والمتطلبات', 'اعتماد وثيقة المتطلبات PRD ودورة الرحلة', 'سامح', 'تم الاستلام', 100, 'اجتاز', '', '2026-12-20', ''
);
INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-02', 'app-4b-unified', 'التخطيط والمتطلبات', 'اعتماد تسعير الرحلات وهيكلة الأسطول والكباتن', 'سامح', 'تم الاستلام', 100, 'اجتاز', '', '2026-12-20', ''
);
INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-03', 'app-4b-unified', 'التصميم', 'اعتماد الهوية البصرية وشاشات الراكب والكابتن', 'سامح', 'تم الاستلام', 100, 'اجتاز', '', '2026-12-20', ''
);
INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-04', 'app-4b-unified', 'التصميم', 'اعتماد لوحة العمليات والنموذج التفاعلي', 'سامح', 'تم الاستلام', 100, 'اجتاز', '', '2026-12-20', ''
);
INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-05', 'app-4b-unified', 'التطوير', 'برمجة الواجهة الخلفية وقاعدة البيانات وGPS', 'سامح', 'جاري', 65, 'لم يُختبر', '', '2027-01-05', ''
);
INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-06', 'app-4b-unified', 'التطوير', 'تكامل الدفع والرسائل والخرائط وCompreFace وLTRA', 'سامح', 'جاري', 50, 'لم يُختبر', '', '2027-01-10', ''
);
INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-07', 'app-4b-unified', 'الاختبار والجودة', 'فحص الأمان واختبار الضغط والأداء الميداني', 'سامح', 'لم يبدأ', 0, 'لم يُختبر', '', '2027-01-15', ''
);
INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-08', 'app-4b-unified', 'الاختبار والجودة', 'استلام السورس كود وملفات APK/AAB والتوثيق', 'سامح', 'لم يبدأ', 0, 'لم يُختبر', '', '2027-01-15', ''
);
INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-09', 'app-4b-unified', 'الإطلاق والتشغيل', 'نشر التطبيق على Google Play وApp Store', 'سامح', 'لم يبدأ', 0, 'لم يُختبر', '', '2027-01-18', ''
);
INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (
  'dlv-4b-10', 'app-4b-unified', 'الإطلاق والتشغيل', 'التدشين التشغيلي الفعلي بتاريخ 21 يناير', 'سامح', 'لم يبدأ', 0, 'لم يُختبر', '', '2027-01-21', ''
);

-- ----------------------------------------------------------------------------
-- 22. DOCUMENTS ARCHIVE (6)
-- ----------------------------------------------------------------------------
CREATE TABLE public.documents (
  id TEXT PRIMARY KEY,
  doc_code TEXT,
  title TEXT NOT NULL,
  category TEXT,
  department TEXT,
  linked_entity_type TEXT DEFAULT 'none',
  linked_entity_ref TEXT DEFAULT '',
  confidentiality TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  file_name TEXT,
  mime_type TEXT DEFAULT 'application/pdf',
  file_size_label TEXT DEFAULT '',
  content_preview TEXT,
  uploaded_by TEXT,
  uploaded_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  access_log JSONB NOT NULL DEFAULT '[]'::jsonb
);

INSERT INTO public.documents (id, doc_code, title, category, department, linked_entity_type, linked_entity_ref, confidentiality, version, file_name, mime_type, file_size_label, content_preview, uploaded_by, uploaded_at, updated_at, archived, access_log) VALUES (
  'doc-001', 'DMS-2026-001', 'عقد السحابة وخط الفايبر مع المصرية للاتصالات WE (PO 6078927 / 6078933)', 'عقد', 'إدارة التكنولوجيا', 'none', '', 'سري إداري', 1, 'WE_Cloud_Fiber_Contract_E6248558.pdf', 'application/pdf', '1.0 MB', 'أوامر التوريد المعتمدة: 6078927 (الفايبر والربط) و 6078933 (الخوادم السحابية لـ 4B) + رخصة SSL VPN.', 'عماد', '2026-10-15T10:00:00+00:00', '2026-10-15T10:00:00+00:00', FALSE, '[{"id":"dlog-doc-001","actorName":"عماد","action":"رفع","at":"2026-10-15T10:00:00+00:00"}]'::jsonb
);
INSERT INTO public.documents (id, doc_code, title, category, department, linked_entity_type, linked_entity_ref, confidentiality, version, file_name, mime_type, file_size_label, content_preview, uploaded_by, uploaded_at, updated_at, archived, access_log) VALUES (
  'doc-broadnet-inv-668', 'DMS-2026-008', 'فاتورة BroadNet الضريبية والإلكترونية ETA رقم SA/2026/668 (20,000 SMS)', 'فاتورة', 'الإدارة المالية', 'none', '', 'مقيد بالقسم', 1, 'مشاوير للمنصات الرقميه E-Inv.2026-668.pdf', 'application/pdf', '1.0 MB', 'شركة برودنت تكنولوجيز · UUID: 15XYS9GFWGF1964VCZ4ZH77M10 · تاريخ 2026-11-12 · 20,000 Bulk SMS بقيمة 5,399.04 ج.م.', 'سامح', '2026-11-12T12:00:00+00:00', '2026-11-12T12:00:00+00:00', FALSE, '[{"id":"dlog-doc-broadnet-inv-668","actorName":"سامح","action":"رفع","at":"2026-11-12T12:00:00+00:00"}]'::jsonb
);
INSERT INTO public.documents (id, doc_code, title, category, department, linked_entity_type, linked_entity_ref, confidentiality, version, file_name, mime_type, file_size_label, content_preview, uploaded_by, uploaded_at, updated_at, archived, access_log) VALUES (
  'doc-lease-maadi', 'DMS-2026-002', 'عقد إيجار مقر الشركة بالمعادي (2026/02 - 2026/12)', 'عقد', 'الإدارة المالية والشؤون القانونية', 'none', '', 'سري إداري', 1, 'Maadi_HQ_Lease_Agreement_2026.pdf', 'application/pdf', '1.0 MB', 'عقد إيجار مقر المعادي بقيمة 50,000 ج.م شهرياً (إجمالي المسدد 550,000 ج.م خلال 2026).', 'هاني', '2026-02-01T10:00:00+00:00', '2026-02-01T10:00:00+00:00', FALSE, '[{"id":"dlog-doc-lease-maadi","actorName":"هاني","action":"رفع","at":"2026-02-01T10:00:00+00:00"}]'::jsonb
);
INSERT INTO public.documents (id, doc_code, title, category, department, linked_entity_type, linked_entity_ref, confidentiality, version, file_name, mime_type, file_size_label, content_preview, uploaded_by, uploaded_at, updated_at, archived, access_log) VALUES (
  'doc-cr-tax', 'DMS-2026-003', 'السجل التجاري والبطاقة الضريبية الرسمية لشركة مشاوير للمنصات الرقمية', 'ترخيص', 'الشؤون القانونية', 'none', '', 'عام داخلي', 1, 'Commercial_Register_Tax_Card_Meshawir.pdf', 'application/pdf', '1.0 MB', 'سجل تجاري رقم 219197 · بطاقة ضريبية معتمدة · غرض نقل الركاب والمنصات التكنولوجية.', 'محمد مصطفى', '2026-01-10T10:00:00+00:00', '2026-01-10T10:00:00+00:00', FALSE, '[{"id":"dlog-doc-cr-tax","actorName":"محمد مصطفى","action":"رفع","at":"2026-01-10T10:00:00+00:00"}]'::jsonb
);
INSERT INTO public.documents (id, doc_code, title, category, department, linked_entity_type, linked_entity_ref, confidentiality, version, file_name, mime_type, file_size_label, content_preview, uploaded_by, uploaded_at, updated_at, archived, access_log) VALUES (
  'doc-ltra-1422', 'DMS-2026-004', 'كتاب جهاز تنظيم النقل البري LTRA رقم 1422 بخصوص تراخيص النقل الذكي', 'خطاب رسمي', 'الشؤون القانونية وإدارة التكنولوجيا', 'none', '', 'سري إداري', 1, 'LTRA_Official_Letter_1422.pdf', 'application/pdf', '1.0 MB', 'اشتراطات الربط مع سيرفرات الوزارة ومنظومة الأمان الرقمي وشهادات SSL VPN وفق قانون 87 لسنة 2018.', 'محمد مصطفى', '2026-05-06T10:00:00+00:00', '2026-05-06T10:00:00+00:00', FALSE, '[{"id":"dlog-doc-ltra-1422","actorName":"محمد مصطفى","action":"رفع","at":"2026-05-06T10:00:00+00:00"}]'::jsonb
);
INSERT INTO public.documents (id, doc_code, title, category, department, linked_entity_type, linked_entity_ref, confidentiality, version, file_name, mime_type, file_size_label, content_preview, uploaded_by, uploaded_at, updated_at, archived, access_log) VALUES (
  'doc-marketing-45k', 'DMS-2026-005', 'عقد تسويق وحملات سنوي مع فريق الدعاية (4 أفراد)', 'عقد', 'التسويق والدعاية', 'none', '', 'مقيد بالقسم', 1, 'Marketing_Agency_Contract_12Months.pdf', 'application/pdf', '1.0 MB', 'عقد خدمات تسويقية بقيمة 45,000 ج.م لإطلاق تطبيق 4B وحملات جذب الكباتن والركاب.', 'محمد محسن', '2026-11-27T10:00:00+00:00', '2026-11-27T10:00:00+00:00', FALSE, '[{"id":"dlog-doc-marketing-45k","actorName":"محمد محسن","action":"رفع","at":"2026-11-27T10:00:00+00:00"}]'::jsonb
);

-- ----------------------------------------------------------------------------
-- 23. OPERATIONS & FLEET CASES (4)
-- ----------------------------------------------------------------------------
CREATE TABLE public.operations_cases (
  id TEXT PRIMARY KEY,
  case_code TEXT,
  domain TEXT,
  category TEXT,
  title TEXT NOT NULL,
  description TEXT,
  priority TEXT,
  status TEXT,
  assignee_name TEXT,
  reporter_or_client TEXT,
  sla_target_hours INTEGER DEFAULT 24,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.operations_cases (id, case_code, domain, category, title, description, priority, status, assignee_name, reporter_or_client, sla_target_hours, created_at, updated_at) VALUES (
  'ops-001', 'OPS-4B-101', 'operations', 'جاهزية الأسطول والكباتن', 'تشغيل الاختبار الميداني الأول للكباتن في المعادي والمنيل', 'التحقق من استقرار استقبال الطلبات، تتبع المسار GPS على الخوادم، وإقفال الرحلة في قاعدة البيانات.', 'حرجة', 'قيد المتابعة', 'عمرو وموفق', 'تشغيل 4B الميداني', 24, '2026-11-28T08:00:00+00:00', '2026-11-28T08:00:00+00:00'
);
INSERT INTO public.operations_cases (id, case_code, domain, category, title, description, priority, status, assignee_name, reporter_or_client, sla_target_hours, created_at, updated_at) VALUES (
  'cs-001', 'CS-4B-201', 'customer_service', 'شكاوى وتفعيل حسابات الكباتن', 'معالجة تأخر رسائل التحقق OTP لبعض خطوط الشبكات خلال ساعات الذروة', 'مراجعة سجلات BroadNet SMS وتحويل المسار الاحتياطي ومراقبة وصول الرسائل في أقل من 10 ثوانٍ.', 'عالية', 'مصعّد', 'خدمة العملاء والكول سنتر', 'كباتن الاختبار التجريبي', 4, '2026-11-28T13:30:00+00:00', '2026-11-28T13:30:00+00:00'
);
INSERT INTO public.operations_cases (id, case_code, domain, category, title, description, priority, status, assignee_name, reporter_or_client, sla_target_hours, created_at, updated_at) VALUES (
  'ops-002', 'OPS-4B-102', 'operations', 'تحليل بيانات الرحلات', 'مراجعة دقة احتساب المسافة والتسعير الديناميكي مقارنة بخرائط Google Routes', 'مطابقة عينات مسارات ميدانية واكتشاف الفروق قبل الإطلاق التجاري لتطبيق 4B.', 'عالية', 'جديد', 'عمر', 'إدارة العمليات', 48, '2026-11-29T09:00:00+00:00', '2026-11-29T09:00:00+00:00'
);
INSERT INTO public.operations_cases (id, case_code, domain, category, title, description, priority, status, assignee_name, reporter_or_client, sla_target_hours, created_at, updated_at) VALUES (
  'cs-002', 'CS-4B-202', 'customer_service', 'ربط السنترال وقنوات الدعم', 'إعداد نصوص الرد الصوتي IVR وتحويلات خدمة العملاء (قطاع 7xx) على سنترال 604A', 'توجيه مكالمات الركاب والكباتن الطارئة إلى خدمة العملاء ورفع تقارير وقت الاستجابة.', 'متوسطة', 'قيد المتابعة', 'خدمة العملاء والكول سنتر', 'مركز خدمة العملاء بالمقر', 24, '2026-11-27T10:00:00+00:00', '2026-11-27T10:00:00+00:00'
);

-- ----------------------------------------------------------------------------
-- 24. APPROVAL REQUESTS (3)
-- ----------------------------------------------------------------------------
CREATE TABLE public.approval_requests (
  id TEXT PRIMARY KEY,
  request_code TEXT,
  business_unit TEXT,
  request_type TEXT,
  title TEXT NOT NULL,
  description TEXT,
  amount_egp NUMERIC(14,2) DEFAULT 0,
  requester_user_id TEXT DEFAULT '',
  requester_name TEXT DEFAULT '',
  requester_department TEXT DEFAULT '',
  target_approver_role TEXT DEFAULT 'cfo',
  status TEXT,
  decision_note TEXT DEFAULT '',
  decided_by TEXT DEFAULT '',
  decided_at TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.approval_requests (id, request_code, business_unit, request_type, title, description, amount_egp, requester_user_id, requester_name, requester_department, target_approver_role, status, decision_note, decided_by, decided_at, created_at, updated_at) VALUES (
  'appr-01', 'REQ-2026-001', 'التسويق والحملات', 'موافقة تعاقدية', 'اعتماد عقد التسويق السنوي وفريق الحملات الميدانية (45,000 ج.م)', 'معتمد من فهد وهاني لمواكبة تشغيل أسطول 4B التجريبي', 45000, 'usr_marketing_head', 'محمد محسن', 'التسويق والدعاية', 'cfo', 'معتمد نهائياً', 'معتمد من فهد وهاني لمواكبة تشغيل أسطول 4B التجريبي', 'الإدارة التنفيذية والمالية', '2026-11-27T10:00:00+00:00', '2026-11-27T10:00:00+00:00', '2026-11-27T10:00:00+00:00'
);
INSERT INTO public.approval_requests (id, request_code, business_unit, request_type, title, description, amount_egp, requester_user_id, requester_name, requester_department, target_approver_role, status, decision_note, decided_by, decided_at, created_at, updated_at) VALUES (
  'appr-02', 'REQ-2026-002', 'البنية التحتية والتقنية', 'أمر شراء / اشتراك', 'شراء UPS 1500VA Online وتكييف إضافي لغرفة الخوادم المصفحة', 'مطلوب لحماية خوادم R640 و Z440 وسنترال UCM6304A', 35000, 'usr_it_infra', 'عماد', 'إدارة التكنولوجيا', 'cfo', 'في انتظار الموافقة', 'مطلوب لحماية خوادم R640 و Z440 وسنترال UCM6304A', '', '', '2026-11-29T14:00:00+00:00', '2026-11-29T14:00:00+00:00'
);
INSERT INTO public.approval_requests (id, request_code, business_unit, request_type, title, description, amount_egp, requester_user_id, requester_name, requester_department, target_approver_role, status, decision_note, decided_by, decided_at, created_at, updated_at) VALUES (
  'appr-03', 'REQ-2026-003', 'البنية التحتية والتقنية', 'أمر شراء / اشتراك', 'تجديد الدومين الرسمي mashawer.com.eg واستضافة Host1 لسنتين', 'معتمد ومجدد مع المصرية EC حتى أغسطس 2027', 7524, 'usr_it_head', 'سامح', 'إدارة التكنولوجيا والأنظمة', 'cfo', 'معتمد نهائياً', 'معتمد ومجدد مع المصرية EC حتى أغسطس 2027', 'الإدارة التنفيذية والمالية', '2026-08-09T10:00:00+00:00', '2026-08-09T10:00:00+00:00', '2026-08-09T10:00:00+00:00'
);

-- ----------------------------------------------------------------------------
-- 25. TOURISM & SERVICE SUPPLIERS (0)
-- ----------------------------------------------------------------------------
CREATE TABLE public.tourism_suppliers (
  id TEXT PRIMARY KEY,
  supplier_code TEXT NOT NULL,
  supplier_type TEXT NOT NULL,
  relationship_type TEXT NOT NULL,
  sub_services JSONB NOT NULL DEFAULT '[]'::jsonb,
  name_ar TEXT NOT NULL,
  name_en TEXT DEFAULT '',
  manager_name TEXT DEFAULT '',
  manager_title TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  governorate TEXT DEFAULT '',
  address TEXT DEFAULT '',
  license_number TEXT DEFAULT '',
  license_expiry_date TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  bank_account_info TEXT DEFAULT '',
  commission_or_terms TEXT DEFAULT '',
  channels JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT '',
  updated_at TEXT DEFAULT ''
);


-- ----------------------------------------------------------------------------
-- 26. APP TEAM ROSTER (18)
-- ----------------------------------------------------------------------------
CREATE TABLE public.team (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL,
  party TEXT DEFAULT '',
  level TEXT DEFAULT '',
  person TEXT NOT NULL,
  title TEXT DEFAULT '',
  job_status TEXT DEFAULT '',
  voip_ext TEXT DEFAULT '',
  contact TEXT DEFAULT '',
  assigned_device TEXT DEFAULT '',
  duties TEXT DEFAULT '',
  company_id TEXT DEFAULT 'default-company'
);

INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-fahd', 'app-4b-unified', 'شركتنا', 'الإدارة التنفيذية', 'فهد', 'الإدارة التنفيذية والاعتمادات', 'معيّن فعلياً', '100', 'سنترال المقر (0225177224 · تحويلة 100)', 'عهدة الإدارة التنفيذية', 'الإشراف العام واعتمادات الميزانية والتعاقدات', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-hany', 'app-4b-unified', 'شركتنا', 'الإدارة المالية', 'هاني', 'المدير المالي', 'معيّن فعلياً', '200 (ونطاق 201–202+)', 'finance@mashawer.com.eg', 'لابتوب Dell 3550', 'المدير المالي واعتماد الفواتير والضرائب والتسويات', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-mostafa-legal', 'app-4b-unified', 'شركتنا', 'الشؤون القانونية', 'مكتب أ/ محمد مصطفى', 'المستشار القانوني والتراخيص (مكتب معيّن بأجر ثابت)', 'معيّن فعلياً', '300', 'تحويلة Wave 300', '—', 'تراخيص LTRA (مكتمل 100%) والعقود القانونية', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-zeidan-audit', 'app-4b-unified', 'شركتنا', 'المحاسبة القانونية', 'مكتب أ/ محمد زيدان', 'المحاسب القانوني للشركة والضرائب والميزانيات (مكتب معيّن بأجر ثابت)', 'معيّن فعلياً', '—', 'عبر الإدارة المالية', '—', 'الميزانيات العمومية والإقرارات الضريبية والفحص القانوني', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-mowaffaq', 'app-4b-unified', 'شركتنا', 'إدارة العمليات', 'موفق', 'قائد التشغيل الميداني', 'معيّن فعلياً', '701', 'support@mashawer.com.eg', 'لابتوب Dell 3550', 'قائد التشغيل الميداني واستقطاب الكباتن والدعم', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-amr', 'app-4b-unified', 'شركتنا', 'إدارة العمليات', 'عمرو', 'قائد أسطول 4B', 'معيّن فعلياً', '700', 'operations@mashawer.com.eg', 'لابتوب Dell 3550', 'قائد أسطول 4B وتشغيل التطبيق والشركاء', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-omar-da', 'app-4b-unified', 'شركتنا', 'إدارة العمليات', 'عمر', 'تحليل البيانات — إدارة العمليات (تحت إدارة موفق)', 'غير معيّن بعد', '702', 'تحويلة Wave 702 (عند المباشرة)', '—', 'تحليل بيانات التشغيل والكباتن تحت إدارة موفق', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-ali-sc', 'app-4b-unified', 'شركتنا', 'إدارة العمليات', 'علي', 'سوبر كابتن ميداني خارجي (Super Captain)', 'دور ميداني مساند', '703', 'تحويلة Wave 703 (عند المباشرة)', '—', 'المتابعة الميدانية للكباتن وفحص الجودة بالشارع', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-mohsen', 'app-4b-unified', 'شركتنا', 'التسويق والدعاية', 'محمد محسن', 'إدارة التسويق والحملات والدعاية', 'معيّن فعلياً', '—', 'تنسيق مباشر مع الإدارة العليا', '—', 'خطة الحملات التسويقية وهوية تطبيق 4B', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-m-ashraf', 'app-4b-unified', 'شركتنا', 'التسويق والدعاية', 'محمد أشرف', 'مسؤول الدعاية والإعلان', 'معيّن فعلياً', '—', 'ضمن فريق التسويق والدعاية', '—', 'إعلانات الميديا والمطبوعات وحملات الإطلاق', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-sameh', 'app-4b-unified', 'شركتنا', 'إدارة التكنولوجيا', 'سامح', 'إدارة التكنولوجيا', 'معيّن فعلياً', '400', 'admin@mashawer.com.eg, info@mashawer.com.eg', 'لابتوب HP ZBook + محطة عمل HP Z440 #2 (بمكتب التكنولوجيا)', 'إدارة التكنولوجيا والأنظمة وبريد الإدارة الرسمي', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-emad', 'app-4b-unified', 'شركتنا', 'إدارة التكنولوجيا', 'عماد', 'مهندس النظم والبنية التحتية والشبكات والسنترال', 'معيّن فعلياً', '401', 'تحويلة Wave 401', 'محطة عمل HP Z440 #1 (بمكتب التكنولوجيا — Proxmox VE)', 'إدارة الراك 27U والشبكة والفايروول ER8411 والسنترال 604A', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-obeid', 'app-4b-unified', 'شركتنا', 'إدارة التكنولوجيا', 'أحمد عبيد', 'الدعم التقني وفحص النسخ والتجارب الميدانية', 'معيّن فعلياً', '402', 'تحويلة Wave 402', 'جهاز مكتبي Dell OptiPlex', 'الدعم التقني وفحص النسخ والتجارب الميدانية', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-mohanad', 'app-4b-unified', 'شركتنا', 'إدارة التكنولوجيا', 'مهند هشام رشاد', 'مهندس برمجيات React.js / Next.js وتكنولوجيا المعلومات', 'على قائمة التعيينات', '403', '01141842910 · mohandhisham4@gmail.com', 'مقترح محطة عمل ضمن توسعة التكنولوجيا', 'تطوير واجهات React / Next.js ودعم تكنولوجيا المعلومات', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-cs-mostafa', 'app-4b-unified', 'شركتنا', 'خدمة العملاء', 'مصطفى', 'مدير الكول سنتر (Call Center Manager)', 'غير معيّن بعد', '500', 'تحويلة Wave 500 (عند المباشرة)', 'بانتظار استكمال سماعات وأجهزة الكول سنتر', 'إدارة مركز الاتصال والرد على شكاوى العملاء والكباتن', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-cs-safaa', 'app-4b-unified', 'شركتنا', 'خدمة العملاء', 'صفاء', 'خدمة العملاء (Call Center Agent)', 'على قائمة التعيينات', '501', 'تحويلة Wave 501 (عند المباشرة)', 'بانتظار استكمال سماعات وأجهزة الكول سنتر', 'خدمة العملاء ومتابعة التذاكر والمكالمات الواردة', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-cs-ahd', 'app-4b-unified', 'شركتنا', 'خدمة العملاء', 'عهد', 'خدمة العملاء (Call Center Agent)', 'على قائمة التعيينات', '502', 'تحويلة Wave 502 (عند المباشرة)', 'بانتظار استكمال سماعات وأجهزة الكول سنتر', 'خدمة العملاء ومتابعة التذاكر والمكالمات الواردة', 'default-company'
);
INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (
  'tm-4b-cs-khaled', 'app-4b-unified', 'شركتنا', 'خدمة العملاء', 'خالد', 'خدمة العملاء (Call Center Agent)', 'غير معيّن بعد', '503', 'تحويلة Wave 503 (عند المباشرة)', 'بانتظار استكمال سماعات وأجهزة الكول سنتر', 'خدمة العملاء ومتابعة التذاكر والمكالمات الواردة', 'default-company'
);

-- ----------------------------------------------------------------------------
-- 27. INFRASTRUCTURE HANDOVER TIMELINE (6)
-- ----------------------------------------------------------------------------
CREATE TABLE public.infra_handover_timeline (
  id TEXT PRIMARY KEY,
  order_num INTEGER NOT NULL DEFAULT 1,
  phase_tag TEXT DEFAULT '',
  title TEXT NOT NULL,
  details TEXT DEFAULT '',
  category TEXT DEFAULT '',
  owner TEXT DEFAULT '',
  status TEXT DEFAULT 'لم يبدأ',
  progress_pct INTEGER NOT NULL DEFAULT 0,
  related_asset TEXT DEFAULT '',
  company_id TEXT DEFAULT 'default-company',
  updated_at TEXT DEFAULT ''
);

INSERT INTO public.infra_handover_timeline (id, order_num, phase_tag, title, details, category, owner, status, progress_pct, related_asset, company_id, updated_at) VALUES (
  'infra-01', 1, 'المرحلة 1 · التأسيس', 'تأسيس مقر المعادي وغرفة السيرفر والراك 27U وسويتش Cisco 3850', '', 'تأسيس_وغرفة', 'سامح', 'مكتمل', 100, 'Rack 27U · Cisco 3850', 'default-company', '2026-12-17T19:40:56.777Z'
);
INSERT INTO public.infra_handover_timeline (id, order_num, phase_tag, title, details, category, owner, status, progress_pct, related_asset, company_id, updated_at) VALUES (
  'infra-02', 2, 'المرحلة 2 · الخوادم', 'تشغيل سيرفر Dell R640 ومحطات HP Z440 وأجهزة الموظفين', '', 'خوادم_وأجهزة', 'سامح', 'مكتمل', 100, 'Dell R640 · HP Z440', 'default-company', '2026-12-17T19:40:56.777Z'
);
INSERT INTO public.infra_handover_timeline (id, order_num, phase_tag, title, details, category, owner, status, progress_pct, related_asset, company_id, updated_at) VALUES (
  'infra-03', 3, 'المرحلة 3 · الشبكات', 'تشغيل راوتر ER8411 وخطوط WE وStatic IP وفودافون 5G والشرائح', '', 'شبكات_واتصالات', 'سامح', 'مكتمل', 100, 'ER8411 · WE Fiber · 5G', 'default-company', '2026-12-17T19:40:56.777Z'
);
INSERT INTO public.infra_handover_timeline (id, order_num, phase_tag, title, details, category, owner, status, progress_pct, related_asset, company_id, updated_at) VALUES (
  'infra-04', 4, 'المرحلة 4 · السنترال والأمان', 'تشغيل سنترال 604A وكاميرات Hikvision 16ch والطابعة الشبكية', '', 'سنترال_وأمان', 'سامح', 'مكتمل', 100, 'UCM6304A · Hikvision NVR', 'default-company', '2026-12-17T19:40:56.777Z'
);
INSERT INTO public.infra_handover_timeline (id, order_num, phase_tag, title, details, category, owner, status, progress_pct, related_asset, company_id, updated_at) VALUES (
  'infra-05', 5, 'المرحلة 5 · السحابة والاستكمال', 'تفعيل WE Cloud وF5 WAF وZoho مع استكمال UPS والبصمة والسماعات', '', 'سحابة_ونطاقات', 'سامح', 'جاري', 70, 'WE Cloud · Zoho · UPS', 'default-company', '2026-12-17T19:40:56.777Z'
);
INSERT INTO public.infra_handover_timeline (id, order_num, phase_tag, title, details, category, owner, status, progress_pct, related_asset, company_id, updated_at) VALUES (
  'infra-06', 6, 'المرحلة 6 · التسليم', 'اختبار الاستقرار وتوقيع محضر التسليم النهائي للمقر', '', 'تسليم_وتشغيل', 'سامح', 'لم يبدأ', 0, 'محضر الاستلام النهائي', 'default-company', '2026-12-17T19:40:56.777Z'
);

-- Restore Supabase privileges on newly created tables & sequences (including direct anon/authenticated browser sync)
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role, anon, authenticated;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO postgres, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, service_role, anon, authenticated;

COMMIT;
