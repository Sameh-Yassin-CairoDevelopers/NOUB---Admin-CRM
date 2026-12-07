-- ============================================================================
-- NOUB-CRM — Clean Master Database Export (PostgreSQL / Supabase)
-- Generated: 2026-12-07T16:29:13.085Z
-- Status: Complete Question Bank Integration (12 Master Tasks + 114 Standalone Tasks)
-- Dismissed items (286): Completely excluded from active operations
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. COMPANY SETTINGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  company_id TEXT NOT NULL UNIQUE DEFAULT 'default-company',
  company_name TEXT NOT NULL DEFAULT 'NOUB-CRM',
  company_tagline TEXT NOT NULL DEFAULT 'Open-Source Modular CRM',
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
  initialized BOOLEAN NOT NULL DEFAULT FALSE,
  legacy_zeroed_at TIMESTAMPTZ,
  updated_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.company_settings (
  id, company_id, company_name, company_tagline, legal_name, tax_id, commercial_register, initialized
) VALUES (
  'default', 'default-company', 'شركة مشاوير للنظم الرقمية والتقنية', 'المنصة الموحدة لإدارة العمليات والنقل الذكي',
  'شركة مشاوير لتطبيقات النقل الذكي والتجارة الإلكترونية', '757-315-518', '662709268', TRUE
) ON CONFLICT (id) DO UPDATE SET
  company_name = EXCLUDED.company_name,
  legal_name = EXCLUDED.legal_name,
  tax_id = EXCLUDED.tax_id,
  commercial_register = EXCLUDED.commercial_register,
  updated_at = NOW();

-- ----------------------------------------------------------------------------
-- 2. APP USERS (RBAC ROSTER)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_users (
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
  active BOOLEAN NOT NULL DEFAULT TRUE,
  can_add BOOLEAN NOT NULL DEFAULT TRUE,
  can_edit BOOLEAN NOT NULL DEFAULT TRUE,
  can_export BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_costs BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_admin_details BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve_financials BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'usr-sa-5b9ee041', 'default-company', 'zzz', 'المشرف العام للنظام', 'المشرف العام', 'الإدارة العليا', 'super_admin', 'owner_exec', 'internal', '', '', '', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'investor-abu-khaled', 'default-company', 'fahd', 'فهد', 'الإدارة التنفيذية والشريك المؤسس', 'الإدارة التنفيذية', 'admin', 'owner_exec', 'internal', '', '', '100', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'eng-emad', 'default-company', 'emad', 'عماد', 'مهندس النظم والبنية التحتية', 'إدارة التكنولوجيا', 'team_lead', 'it', 'internal', '', '', '', TRUE, TRUE, TRUE, TRUE, FALSE, TRUE, NULL
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'ops-mowaffaq', 'default-company', 'mowaffaq', 'موفق', 'إدارة العمليات والتنفيذ الميداني', 'إدارة العمليات', 'team_lead', 'ops', 'internal', '', '', '701', TRUE, TRUE, TRUE, TRUE, FALSE, FALSE, NULL
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'admin-hany', 'default-company', 'hany', 'هاني', 'المدير المالي', 'الإدارة المالية', 'team_lead', 'cfo', 'internal', '', '', '', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'admin-ashraf', 'default-company', 'ashraf', 'أشرف', 'المحاسبة والمراجعة المالية', 'الإدارة المالية', 'employee', 'accounting', 'internal', '', '', '', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, NULL
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'lawyer-mostafa', 'default-company', 'm.mostafa', 'محمد مصطفى', 'المستشار القانوني والتراخيص', 'الشؤون القانونية', 'team_lead', 'legal', 'internal', '', '', '300', TRUE, TRUE, TRUE, TRUE, FALSE, FALSE, NULL
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'ops-amr', 'default-company', 'amr', 'عمرو', 'قائد تشغيل الأسطول و4B', 'إدارة العمليات', 'team_lead', 'app_4b_ops', 'internal', '', '', '700', TRUE, TRUE, TRUE, TRUE, FALSE, FALSE, NULL
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'mkt-mohsen', 'default-company', 'm.mohsen', 'محمد محسن', 'مدير التسويق والحملات', 'التسويق والدعاية', 'team_lead', 'marketing_head', 'internal', '', '', '', TRUE, TRUE, TRUE, TRUE, FALSE, FALSE, NULL
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'eng-obeid', 'default-company', 'a.obeid', 'أحمد عبيد', 'الدعم التقني والأنظمة', 'إدارة التكنولوجيا', 'employee', 'it', 'internal', '', '', '401', TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, NULL
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'support-team-5', 'default-company', 'bassam', 'بسام', 'إدارة خدمة العملاء والكول سنتر', 'خدمة العملاء', 'employee', 'cs', 'internal', '', '', '', TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, NULL
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'eng-sameh', 'default-company', 'sameh', 'م/ سامح', 'الاستشاري الهندسي والمشرف التقني', 'إدارة التكنولوجيا والأنظمة', 'team_lead', 'it', 'internal', '', '', '400', TRUE, TRUE, TRUE, TRUE, FALSE, TRUE, NULL
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'acc-partner-mokattam', 'default-company', 'prt_mokattam', 'ورشة المقطم لصيانة السيارات', 'شريك ميداني خارجي', 'شركاء الميدان', 'employee', 'field_partner', 'external_partner', 'prt-mokattam-001', 'PRT-MKT-001', '', TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, FALSE
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'acc-partner-perfect', 'default-company', 'prt_perfect', 'مغسلة بيرفكت لغسيل السيارات', 'شريك ميداني خارجي', 'شركاء الميدان', 'employee', 'field_partner', 'external_partner', 'prt-perfect-002', 'PRT-PRF-002', '', TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, FALSE
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'acc-partner-alqasr', 'default-company', 'prt_alqasr', 'مركز القصر السريع للإطارات والميكانيكا', 'شريك ميداني خارجي', 'شركاء الميدان', 'employee', 'field_partner', 'external_partner', 'prt-alqasr-003', 'PRT-KSR-003', '', TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, FALSE
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'acc-partner-nilewash', 'default-company', 'prt_nilewash', 'محطة النيل الذكية للعناية بالسيارات', 'شريك ميداني خارجي', 'شركاء الميدان', 'employee', 'field_partner', 'external_partner', 'prt-nilewash-004', 'PRT-NIL-004', '', TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, FALSE
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;
INSERT INTO public.app_users (
  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials
) VALUES (
  'acc-partner-alrowad', 'default-company', 'prt_alrowad', 'مركز الرواد لفحص وتجهيز الأساطيل', 'شريك ميداني خارجي', 'شركاء الميدان', 'employee', 'field_partner', 'external_partner', 'prt-alrowad-005', 'PRT-RWD-005', '', TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, FALSE
) ON CONFLICT (id) DO UPDATE SET
  display_label = EXCLUDED.display_label,
  job_title = EXCLUDED.job_title,
  department = EXCLUDED.department,
  role_category = EXCLUDED.role_category,
  role_preset = EXCLUDED.role_preset,
  account_type = EXCLUDED.account_type,
  linked_partner_id = EXCLUDED.linked_partner_id,
  linked_partner_code = EXCLUDED.linked_partner_code,
  active = EXCLUDED.active;

-- ----------------------------------------------------------------------------
-- 3. TASK ASSIGNMENTS (12 MASTER TASKS + 114 STANDALONE TASKS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_assignments (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  source_archive_id TEXT DEFAULT NULL,
  source_question_id TEXT DEFAULT NULL,
  task_title TEXT NOT NULL,
  category TEXT DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'متوسطة',
  status TEXT NOT NULL DEFAULT 'جاري',
  assignee_user_id TEXT NOT NULL,
  assignee_name TEXT NOT NULL DEFAULT '',
  assignee_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  assigned_by TEXT NOT NULL DEFAULT '',
  assigned_to_superadmin BOOLEAN NOT NULL DEFAULT FALSE,
  notification_note TEXT DEFAULT '',
  checklist_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_date TEXT DEFAULT NULL,
  due_date TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M1', 'default-company', NULL, NULL, 'المراجعة التقنية والأمنية الشاملة لتطبيق 4B الموحد (خرائط + APK + سيرفرات + أمان)', 'تكنولوجيا وبرمجيات', 'حرجة', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق', '["usr-sa-admin","eng-emad","ops-mowaffaq"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', TRUE, 'مهمة مجمعة رئيسية رقم TASK-M1 تضم 26 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-reg-035","text":"تسجيل رقم الحزمة البرمجية الرسمي لتطبيق فور بي للركاب لضمان توافقه مع المتاجر وشهادات التوقيع","done":false,"refId":"REG-035"},{"id":"chk-reg-045","text":"مراجعة سلوك التطبيق عند تأخر خدمة تحويل الإحداثيات لعناوين وحفظ الإحداثيات الخام كبديل مؤقت دون تعطل الطلب","done":false,"refId":"REG-045"},{"id":"chk-reg-047","text":"مراجعة تصميمات فيجما الخاصة بتطبيق فور بي للركاب والمكتملة بنسبة خمسة وتسعين في المائة","done":false,"refId":"REG-047"},{"id":"chk-reg-053","text":"استخراج الخرائط الحرارية لمناطق الطلب المرتفع والعرض الضعيف وتوجيه الكباتن نحوها يومياً","done":false,"refId":"REG-053"},{"id":"chk-reg-058","text":"إتاحة الاتصال الهاتفي أو الصوتي مع الكابتن دون كشف الأرقام الشخصية إلا في نطاق الخصوصية المعتمد","done":false,"refId":"REG-058"},{"id":"chk-reg-059","text":"إضافة التحقق المحلي من مطابقة وجه الكابتن قبل بدء الوردية لمنع تبادل الحسابات والاحتيال","done":false,"refId":"REG-059"},{"id":"chk-reg-095","text":"وضع خطة اختبارات التحمل والضغط لمحاكاة آلاف الطلبات المتزامنة قبل الإطلاق الرسمي","done":false,"refId":"REG-095"},{"id":"chk-reg-208","text":"تفعيل مفاتيح خرائط جوجل وتقييد صلاحياتها بالخادم وبصمات التطبيقات لمنع سرقة الرصيد أو الاستهلاك الزائد غير المصرح به","done":false,"refId":"REG-208"},{"id":"chk-reg-268","text":"البند السابع بالمتابعة وهو إنشاء حسابات مستخدمين بصلاحيات محدودة لموظفي التشغيل دون صلاحيات المدير على الأجهزة","done":false,"refId":"REG-268"},{"id":"chk-jt-031","text":"طلب واعتماد عرض خادم 4B السحابي بمركز بيانات القرية الذكية","done":false,"refId":"JT-031"},{"id":"chk-jt-032","text":"توقيع أمر الشراء النهائي لخادم 4B بقيمة 8,500 ج.م/شهرياً","done":false,"refId":"JT-032"},{"id":"chk-jt-048","text":"استلام وفحص شاشات تصاميم Figma الرسمية لـ 4B","done":false,"refId":"JT-048"},{"id":"chk-jt-049","text":"فحص واجهات الـ UI وتدفق طلب الرحلات داخلياً (UI Bug Bash)","done":false,"refId":"JT-049"},{"id":"chk-jt-050","text":"اعتماد بوابة الدفع الإلكتروني (Paymob / Fawry)","done":false,"refId":"JT-050"},{"id":"chk-jt-051","text":"تحديد معدل بث إحداثيات GPS للكباتن (3 ثوانٍ أم 5 ثوانٍ أم ديناميكي)","done":false,"refId":"JT-051"},{"id":"chk-jt-053","text":"اختبار حزمة الـ APK على هواتف كباتن تجريبية ميدانياً","done":false,"refId":"JT-053"},{"id":"chk-q26-002","text":"[Q26-002] حسم تعارض القرار (q-004): هل يعتمد إطلاق 4B على BroadNet SMS فقط أم BroadNet + WhatsApp Cloud API معاً؟","done":false,"refId":"Q26-002"},{"id":"chk-q26-004","text":"[Q26-004] نموذج احتساب نسبة الشركة من الكباتن (عمولة على كل رحلة vs باقات اشتراك أسبوعية/شهرية كما طلب المدير المالي):","done":false,"refId":"Q26-004"},{"id":"chk-q26-006","text":"[Q26-006] ما هي سياسة رسوم إلغاء الرحلة (على الراكب والكابتن) وزمن السماح المجاني بعد قبول الطلب؟","done":false,"refId":"Q26-006"},{"id":"chk-q26-015","text":"[Q26-015] حسم حدود الباقة المجانية/المدفوعة لـ Agora مركز ألمانيا + ربط زر الطوارئ SOS في التطبيق بغرفة العمليات (NOC):","done":false,"refId":"Q26-015"},{"id":"chk-q26-016","text":"[Q26-016] تحديد سقف الإنفاق الشهري الدقيق لـ Google Maps API (قرار q-014 المحال لهاني) وخطة إيقاف الفائض:","done":false,"refId":"Q26-016"},{"id":"chk-q26-082","text":"[Q26-082] أهم مؤشرات الأداء اليومية (KPIs) الواجب متابعتها من اليوم الأول للبيتا لـ 4B في اجتماع الإدارة الأسبوعي:","done":false,"refId":"Q26-082"},{"id":"chk-dec-dec-003","text":"[q-003] بوابة الدفع الإلكتروني الأساسية عند إطلاق 4B الموحد:","done":false,"refId":"DEC-dec-003"},{"id":"chk-dec-dec-004","text":"[q-004] مزود رسائل OTP وإشعارات الواتساب الرسمي لـ 4B:","done":false,"refId":"DEC-dec-004"},{"id":"chk-dec-dec-005","text":"[q-005] سياسة الخرائط والتوجيه في لوحة تحكم 4B وتطبيقَي العملاء والكباتن:","done":false,"refId":"DEC-dec-005"},{"id":"chk-dec-dec-008","text":"[q-008] موقف استلام السورس كود النهائي وملفات APK/AAB من شركة قيمة تك على GitHub الشركة:","done":false,"refId":"DEC-dec-008"}]'::jsonb, NULL, '2026-12-15'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M2', 'default-company', NULL, NULL, 'خطة التشغيل الميداني والتسعير وضبط الكباتن لتطبيق 4B الموحد', 'العمليات والتشغيل', 'حرجة', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو', '["ops-mowaffaq","eng-emad","ops-amr"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', FALSE, 'مهمة مجمعة رئيسية رقم TASK-M2 تضم 39 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-reg-034","text":"التحقق من النسخة التجريبية رقم واحد فاصلة أربعة فاصلة اثنان بحجم أربعة وثلاثين فاصلة ثمانية ميجابايت","done":false,"refId":"REG-034"},{"id":"chk-reg-038","text":"تفعيل رادار الخريطة المركزي لعرض الكباتن المتحركين حسب الفئات من سيارات عادية وسكوتر وفئة كبار الشخصيات","done":false,"refId":"REG-038"},{"id":"chk-reg-040","text":"معالجة ثغرة انقطاع إنترنت الكابتن أثناء المزايدة بانتهاء صلاحية العرض تلقائياً خلال خمس عشرة ثانية لمنع تعليق الطلب","done":false,"refId":"REG-040"},{"id":"chk-reg-041","text":"ضبط دورة حالات الرحلة الست من البحث ثم القبول ثم في الطريق ثم الوصول ثم بدء الرحلة ثم الانتهاء والسداد","done":false,"refId":"REG-041"},{"id":"chk-reg-042","text":"إلزام إدارة آلة حالات الرحلة بالكامل من خلال الخادم المركزي وليس التطبيق لمنع التلاعب بالوصول أو الإلغاء","done":false,"refId":"REG-042"},{"id":"chk-reg-046","text":"ضبط اتجاه أرقام الهواتف ولوحات السيارات من اليسار لليمين داخل الواجهات العربية حتى لا تنعكس الأرقام","done":false,"refId":"REG-046"},{"id":"chk-reg-057","text":"مراجعة محفظة الكابتن ودورة سحب الأرباح إلكترونياً وتسويتها مع الإدارة المالية وبوابة فوري","done":false,"refId":"REG-057"},{"id":"chk-reg-063","text":"إعداد خطة تنفيذ صارمة مدتها سبعة أسابيع مقسمة إلى خمس مراحل لضبط استلام الأعمال من قيمة تك","done":false,"refId":"REG-063"},{"id":"chk-reg-148","text":"تخصيص جهازين من أجهزة ديل الحالية لعمرو وموفق وجهاز لمحلل البيانات في غرفة العمليات كبداية","done":false,"refId":"REG-148"},{"id":"chk-reg-272","text":"التحقق من توافق نموذج التسجيل السريع للكابتن ورفع المستندات الأربعة وهي البطاقة والرخصة ورخصة السيارة والفيش الجنائي","done":false,"refId":"REG-272"},{"id":"chk-reg-278","text":"التحقق من دقة احتساب غرامة الإلغاء على الراكب أو الكابتن بعد تجاوز المهلة المسموحة لتفادي الغبن","done":false,"refId":"REG-278"},{"id":"chk-reg-280","text":"إتاحة تقييم متبادل بالنجوم والتعليقات بين الراكب والكابتن في نهاية كل رحلة ومراجعة التقييمات المتدنية أسبوعياً","done":false,"refId":"REG-280"},{"id":"chk-reg-281","text":"فحص وتجربة استهلاك البطارية وحزمة البيانات في تطبيق الكابتن أثناء التشغيل المستمر لعشر ساعات متصلة","done":false,"refId":"REG-281"},{"id":"chk-reg-282","text":"اختبار ثبات تطبيق الراكب وتطبيق الكابتن في مناطق ضعف تغطية المحمول وفي الأنفاق والجراجات","done":false,"refId":"REG-282"},{"id":"chk-reg-283","text":"التأكد من حفظ حالة الرحلة على الهاتف محلياً مؤقتاً لحين عودة الشبكة دون فقدان المسار أو الأجرة المسجلة","done":false,"refId":"REG-283"},{"id":"chk-reg-342","text":"التأكد من فصل بيئة الإنتاج الحية عن بيئة التجربة والاختبار لمنع تعطل الركاب عند تجربة أي تحديث جديد","done":false,"refId":"REG-342"},{"id":"chk-reg-394","text":"التحقق من توافق بوابة فوري مع التحصيل الإلكتروني عبر البطاقات البنكية وأكواد الدفع في المنافذ التجارية لشحن رصيد الكابتن","done":false,"refId":"REG-394"},{"id":"chk-reg-395","text":"التأكد من عمل إشعارات الدفع الفورية والتحقق من التوقيع المشفر لضمان وصول الرصيد فورياً لمحفظة المستخدم دون تأخير","done":false,"refId":"REG-395"},{"id":"chk-reg-396","text":"مراجعة ضوابط تسوية مستحقات الكباتن أسبوعياً أو يومياً وتحديد الحد الأدنى للسحب والرسوم البنكية","done":false,"refId":"REG-396"},{"id":"chk-reg-400","text":"إلزام المطور بإغلاق الثغرة الخاصة بتدفق الماليات وضمان عدم إمكانية تصفير أو تزوير رصيد المحفظة من جهة التطبيق","done":false,"refId":"REG-400"},{"id":"chk-reg-401","text":"تسليم مسار تكامل بوابة برودنت للرسائل في تطبيق فور بي واجتياز تجربة إرسال الرسائل الحقيقية لكل شبكات المحمول المصرية","done":false,"refId":"REG-401"},{"id":"chk-reg-402","text":"مراجعة وإغلاق الثغرة الخاصة بمشاركة الموقع الجغرافي لمنع تزييف الإحداثيات أو انتحال مواقع الكباتن بالبرامج الوهمية","done":false,"refId":"REG-402"},{"id":"chk-reg-404","text":"مراجعة أداء تطبيق وكالة على الأندرويد والآيفون والتأكد من جاهزيته الكاملة للتوزيع على المكاتب الإقليمية","done":false,"refId":"REG-404"},{"id":"chk-reg-418","text":"متابعة عمرو وموفق لاختبارات الكباتن والركاب الميدانية وبناء نصوص الرد والسياسات التشغيلية قبل التوظيف الكامل للكول سنتر","done":false,"refId":"REG-418"},{"id":"chk-q26-003","text":"[Q26-003] ما هيكل التعريفة الافتراضية لرحلات 4B (فتح العداد، سعر الكيلومتر، دقيقة الانتظار، معامل الذروة) عند البيتا؟","done":false,"refId":"Q26-003"},{"id":"chk-q26-007","text":"[Q26-007] دورة تحصيل وتسوية مستحقات الكباتن (التحويل الأسبوعي / إنستاباي / المحافظ الإلكترونية) وسقف المديونية المسموح للنقدي:","done":false,"refId":"Q26-007"},{"id":"chk-q26-010","text":"[Q26-010] ما الحد الأدنى لموديل السيارة والمستندات المطلوبة لتفعيل حساب الكابتن (الفيش الجنائي، فحص المركبة، التأمين)؟","done":false,"refId":"Q26-010"},{"id":"chk-q26-040","text":"[Q26-040] إعادة تخصيص المكاتب الشاغرة حالياً في مقر المعادي (الغرف المعدة للتطوير والاختبار والموارد البشرية) لاستيعاب فرق 4B والعمليات:","done":false,"refId":"Q26-040"},{"id":"chk-q26-041","text":"[Q26-041] أوقات تشغيل شاشة المراقبة الرئيسية بغرفة الـ NOC والمناوبات المطلوبة عند بدء البيتا المغلقة لـ 4B:","done":false,"refId":"Q26-041"},{"id":"chk-q26-069","text":"[Q26-069] قنوات وخطة ضم أول 50–100 كابتن قبل البيتا المغلقة بمنتصف ديسمبر وتوزيع المسؤوليات بين التشغيل والدعاية:","done":false,"refId":"Q26-069"},{"id":"chk-dec-dec-032","text":"[q-032] حوافز الكباتن الأوائل والعدد المستهدف في التشغيل التجريبي لـ 4B بالقاهرة:","done":false,"refId":"DEC-dec-032"},{"id":"chk-ver-02","text":"[تحقق] استلام ومراجعة كود 4B العملاء الفعلي كاملاً ومقارنته مع Figma","done":false,"refId":"VER-02"},{"id":"chk-ver-03","text":"[تحقق] استلام ومراجعة كود تطبيق كابتن مشاوير الفعلي وفحص فجواته","done":false,"refId":"VER-03"},{"id":"chk-ver-06","text":"[تحقق] نتائج اختبار GPS Integrity Test رقم 01 على هاتف Android حقيقي بعيداً عن المحاكي","done":false,"refId":"VER-06"},{"id":"chk-ver-07","text":"[تحقق] تجربة رحلة حقيقية كاملة End-to-End بين كابتن وعميل ولوحة تحكم على أجهزة حقيقية","done":false,"refId":"VER-07"},{"id":"chk-ver-10","text":"[تحقق] حسم فروق التسعير بين الملاكي العادي و VIP والحد الأدنى لسنة صنع 7 راكب (2022/2023+)","done":false,"refId":"VER-10"},{"id":"chk-ver-11","text":"[تحقق] اعتماد باقات اشتراكات 4B الرسمية (الشرائح والأسعار والحدود)","done":false,"refId":"VER-11"},{"id":"chk-exec-08","text":"[مهمة] إلزام قيمة تك بإدارة حالة الرحلة والسعر من السيرفر، مؤقت 60ث للـ OTP، انتهاء المزايدة 15ث، وتأمين Webhook فوري","done":false,"refId":"EXEC-08"},{"id":"chk-inq-02","text":"[استفسار] كيف نغلق فجوات 4B قبل الإطلاق التجاري وتنفيذ GPS Integrity Test رقم 01؟","done":false,"refId":"INQ-02"}]'::jsonb, NULL, '2026-12-15'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M3', 'default-company', NULL, NULL, 'تجهيز وتقفيل غرفة السيرفرات ومقر المعادي والشبكة والنسخ الاحتياطي', 'البنية التحتية والشبكات', 'حرجة', 'جاري', 'ops-mowaffaq', 'موفق، عماد', '["ops-mowaffaq","eng-emad"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', FALSE, 'مهمة مجمعة رئيسية رقم TASK-M3 تضم 99 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-reg-004","text":"اتفاق الشراكة الاستشارية لتأسيس مقر المعادي وربط البنية التحتية بالجهات الحكومية والسحابية خلال خطة الثلاثة أشهر","done":false,"refId":"REG-004"},{"id":"chk-reg-115","text":"البند السابع بالاستضافة السحابية وهو النسخ الاحتياطي لخادم الذاكرة وخادم قاعدة البيانات بإجمالي مائة وخمسة وخمسين ألفاً وسبعمائة وسبعين جنيهاً سنوياً","done":false,"refId":"REG-115"},{"id":"chk-reg-120","text":"متابعة الجدول الزمني لتنفيذ وتركيب خطوط الألياف الضوئية خلال أربعة إلى ستة أسابيع من تاريخ أمر الشراء في نهاية سبتمبر","done":false,"refId":"REG-120"},{"id":"chk-reg-128","text":"تخصيص الغرفة رقم اثنين لمكتب الإدارة المالية أو المتابعة الإدارية وتزويدها بتوصيلات شبكة سلكية مستقلة","done":false,"refId":"REG-128"},{"id":"chk-reg-129","text":"تخصيص الغرفة رقم ثلاثة لعمليات الكول سنتر أو المشرفين وتجهيزها بالكراسي المريحة وأجهزة سطح المكتب","done":false,"refId":"REG-129"},{"id":"chk-reg-130","text":"تخصيص الغرفة رقم أربعة كمكتب مستقل لإدارة العمليات أو استضافة الاجتماعات الفنية المغلقة","done":false,"refId":"REG-130"},{"id":"chk-reg-131","text":"تخصيص الغرفة رقم خمسة وتركيب طابعة الليزر المركزية بها وتوصيلها سلكياً على الشبكة لخدمة كل المكاتب","done":false,"refId":"REG-131"},{"id":"chk-reg-132","text":"تخصيص الغرفة رقم ستة للموارد البشرية أو الشؤون الإدارية والقانونية مع الحفاظ على سرية الملفات","done":false,"refId":"REG-132"},{"id":"chk-reg-133","text":"تخصيص الغرفة رقم سبعة لفريق البرمجة وضمان الجودة بقيادة المهندس علي ومساندة المهندس أحمد عبيد","done":false,"refId":"REG-133"},{"id":"chk-reg-134","text":"تجهيز منطقة الاستقبال والمدخل الرئيسي بمراقبة بصرية وصوتية كاملة وتحديد نقطة الدخول بالبصمة","done":false,"refId":"REG-134"},{"id":"chk-reg-135","text":"توثيق دورتي المياه الأولى والثانية بالمخطط والتأكد من فصل أي مسارات كهربائية أو شبكية بعيداً عن مناطق الرطوبة","done":false,"refId":"REG-135"},{"id":"chk-reg-136","text":"تجهيز غرفة السيرفرات المصفحة بأبعاد خمسة أمتار وأربعة وسبعين سنتيمتراً في متر وستة وتسعين سنتيمتراً بباب مصفح وتهوية وتبريد مستقل","done":false,"refId":"REG-136"},{"id":"chk-reg-137","text":"تأمين تبريد غرفة السيرفرات بتكييف مناسب ومنظم حرارة لمنع ارتفاع حرارة الخادم والمحطات والسويتش أثناء التشغيل الدائم","done":false,"refId":"REG-137"},{"id":"chk-reg-145","text":"شراء سويتش شبكة سيسكو كاتاليست ثلاثة آلاف وثمانمائة وخمسين ثمانية وأربعين منفذاً يدعم الطاقة عبر الشبكة بمزودي طاقة","done":false,"refId":"REG-145"},{"id":"chk-reg-146","text":"تنظيم وتوزيع ثمانية وأربعين منفذاً داخل الراك عبر لوحتي توزيع كابلات منظمة دون تداخل بين الشبكة والكاميرات والتليفونات","done":false,"refId":"REG-146"},{"id":"chk-reg-149","text":"خطة شراء خمسة أجهزة كمبيوتر إضافية لفريق خدمة العملاء الخماسي ليكتمل عدد الأجهزة النشطة إلى ثمانية مبدئياً","done":false,"refId":"REG-149"},{"id":"chk-reg-153","text":"تجهيز وربط مقسم المكالمات السنترال الداخلي جراندستريم يو سي إم لتوزيع خطوط الكول سنتر وتليفونات المكاتب","done":false,"refId":"REG-153"},{"id":"chk-reg-154","text":"تركيب نقطة بث واي فاي احترافية عالية الكثافة من نوع يوبيكويتي داخل المقر للهواتف والزوار دون المساس بالأجهزة السلكية","done":false,"refId":"REG-154"},{"id":"chk-reg-155","text":"تركيب جهاز الحضور والانصراف بالبصمة عند المدخل وربطه بشبكة الإدارة وحسابات الموارد البشرية","done":false,"refId":"REG-155"},{"id":"chk-reg-156","text":"تأكيد الاعتماد الكلي على التوصيل السلكي الفائق السرعة لكل الأجهزة المكتبية وتجنب الواي فاي في الكول سنتر","done":false,"refId":"REG-156"},{"id":"chk-reg-159","text":"توثيق الوفورات المالية الضخمة من تجنب تراخيص ويندوز سيرفر وإكسشينج وأوراكل أو إس كيو إل بنظام الدفع لكل نواة","done":false,"refId":"REG-159"},{"id":"chk-reg-161","text":"تقسيم شبكة المقر منطقياً إلى أربع شبكات معزولة وهي شبكة السيرفرات والعمليات والكاميرات والضيوف","done":false,"refId":"REG-161"},{"id":"chk-reg-162","text":"بناء خزنة النسخ الاحتياطي المحلية بالراك لتسحب تلقائياً في الثالثة فجراً نسخة قواعد البيانات والملفات من السحابة","done":false,"refId":"REG-162"},{"id":"chk-reg-163","text":"إضافة سياسة نسخ احتياطي أسبوعية محلية إضافية على محطة عمل زد أربعمائة وأربعين لتأمين المستودع وقاعدة البيانات","done":false,"refId":"REG-163"},{"id":"chk-reg-164","text":"استبدال أداة التحكم عن بعد المجانية ببديل مفتوح المصدر وآمن للصيانة الفنية الفورية لأجهزة الموظفين","done":false,"refId":"REG-164"},{"id":"chk-reg-173","text":"توزيع ست عشرة كاميرا مرقمة من واحد إلى ستة عشر لتغطية المداخل والممرات وغرفة السيرفرات والقاعة المفتوحة والاستقبال","done":false,"refId":"REG-173"},{"id":"chk-reg-174","text":"تخصيص كاميرات صوتية مدمجة بالميكروفون في نقطة الاستقبال والمدخل والقاعة لمتابعة جودة التعامل وسلامة المكان","done":false,"refId":"REG-174"},{"id":"chk-reg-176","text":"ربط جهاز تسجيل الكاميرات عبر سويتشين مزودين للطاقة ضمن الشبكة المعزولة وإتاحة المشاهدة المشفرة من الهواتف","done":false,"refId":"REG-176"},{"id":"chk-reg-214","text":"تركيب وتوصيل الأجهزة الجديدة بالمقر يوم السبت الثالثة والنصف عصراً واختبار اتصالها السلكي بالراك","done":false,"refId":"REG-214"},{"id":"chk-reg-248","text":"مراجعة جميع عقود الصيانة والتراخيص السنوية للأنظمة الشبكية بالمقر لضمان عدم التوقف المفاجئ","done":false,"refId":"REG-248"},{"id":"chk-reg-250","text":"المنفذ الأول حتى السادس بالسويتش مخصص لربط الخادم الرئيسي ومحطتي العمل والأجهزة الإدارية الأساسية بالسرعة القصوى","done":false,"refId":"REG-250"},{"id":"chk-reg-251","text":"المنافذ من السابع حتى الرابع والعشرين بالسويتش مخصصة لتغذية أجهزة خدمة العملاء السبعة عشر بالقاعة المفتوحة وتليفوناتها","done":false,"refId":"REG-251"},{"id":"chk-reg-252","text":"المنافذ من الخامس والعشرين حتى الأربعين مخصصة لكاميرات المراقبة الست عشرة وبثها السلكي المستقر عبر الطاقة الشبكية","done":false,"refId":"REG-252"},{"id":"chk-reg-253","text":"المنافذ من الحادي والأربعين حتى الثامن والأربعين مخصصة للسنترال والطابعة ونقطة الواي فاي والبصمة والطوارئ والتوسعات","done":false,"refId":"REG-253"},{"id":"chk-reg-255","text":"التأكد من تهوية كابينة الراك عبر مراوح علوية وعدم وضع أوزان ثقيلة في الرفوف العليا لحماية الهيكل المعدني","done":false,"refId":"REG-255"},{"id":"chk-reg-262","text":"البند الأول بالمتابعة وهو مراجعة كفاءة الكهرباء الرئيسية والأرضي بغرفة السيرفرات لتجنب احتراق مزودات الطاقة","done":false,"refId":"REG-262"},{"id":"chk-reg-263","text":"البند الثاني بالمتابعة وهو إغلاق كل الثغرات السلكية في الأسقف المعلقة وعزل كابلات البيانات عن كابلات الكهرباء","done":false,"refId":"REG-263"},{"id":"chk-reg-264","text":"البند الثالث بالمتابعة وهو ترقيم كافة مخارج الشبكة على الجدران وفي لوحات التوزيع لسهولة الصيانة الفورية لأي عطل","done":false,"refId":"REG-264"},{"id":"chk-reg-266","text":"البند الخامس بالمتابعة وهو تفعيل سياسة كلمات المرور القوية والمصادقة الثنائية لحسابات البريد والمطورين والسحابة","done":false,"refId":"REG-266"},{"id":"chk-reg-267","text":"البند السادس بالمتابعة وهو حظر استخدام وسائط التخزين الشخصية داخل أجهزة الكول سنتر حماية لبيانات الركاب والكباتن","done":false,"refId":"REG-267"},{"id":"chk-reg-269","text":"البند الثامن بالمتابعة وهو التحقق من جودة تسجيل المكالمات في السنترال وسعة حفظها للرجوع إليها عند النزاعات مع الكباتن","done":false,"refId":"REG-269"},{"id":"chk-reg-271","text":"البند العاشر بالمتابعة وهو اختبار خطة التشغيل البديل عند انقطاع الكهرباء عن الحي ومدى صمود البطاريات الاحتياطية","done":false,"refId":"REG-271"},{"id":"chk-reg-314","text":"ضبط قواعد الجدار الناري المحلي لمنع تواصل أجهزة خدمة العملاء مع شبكة الكاميرات أو شبكة السيرفرات الحساسة دون حاجة","done":false,"refId":"REG-314"},{"id":"chk-reg-315","text":"إعداد نظام مراقبة صحية للخوادم بالمعادي والسحابة لإرسال تنبيهات فورية حال امتلاء الأقراص أو توقف أي خدمة","done":false,"refId":"REG-315"},{"id":"chk-reg-346","text":"ضبط سياسة دوران النسخ الاحتياطية اليومية لمدة ثلاثين يوماً والتأكد من تجربة استعادتها فعلياً وليس حفظها فقط","done":false,"refId":"REG-346"},{"id":"chk-reg-347","text":"التوافق على آلية المراقبة والتبليغ الفوري بين فريق الصيانة بالمصرية للاتصالات وغرفة عمليات المعادي حال حدوث عطل بالربط","done":false,"refId":"REG-347"},{"id":"chk-reg-381","text":"الكاميرا رقم واحد تغطي مدخل الشارع الرئيسي والباب الخارجي للمقر لمراقبة الدخول والخروج","done":false,"refId":"REG-381"},{"id":"chk-reg-382","text":"الكاميرا رقم اثنين تغطي منطقة الاستقبال والباب الداخلي الرئيسي وتدعم التسجيل الصوتي العالي الوضوح","done":false,"refId":"REG-382"},{"id":"chk-reg-383","text":"الكاميرا رقم ثلاثة تغطي جهاز الحضور بالبصمة والممر الفاصل بين الاستقبال والغرف الإدارية","done":false,"refId":"REG-383"},{"id":"chk-reg-384","text":"الكاميرا رقم أربعة تغطي مدخل ومحيط غرفة السيرفرات المصفحة لمراقبة أي دخول مصرح أو غير مصرح","done":false,"refId":"REG-384"},{"id":"chk-reg-385","text":"الكاميرا رقم خمسة تغطي داخل غرفة السيرفرات المصفحة باتجاه واجهة الراك والأجهزة لمتابعة الأعطال عن بعد","done":false,"refId":"REG-385"},{"id":"chk-reg-386","text":"الكاميرا رقم ستة حتى تسعة تغطي أركان وزوايا القاعة المفتوحة الكبرى لخدمة العملاء بزاوية شاملة دون نقاط عمياء","done":false,"refId":"REG-386"},{"id":"chk-reg-387","text":"الكاميرا رقم عشرة تغطي مكتب المشرفين ومراقبة سير العمل اليومي في غرفة عمليات فور بي","done":false,"refId":"REG-387"},{"id":"chk-reg-388","text":"الكاميرا رقم أحد عشر تغطي الممر الداخلي المؤدي إلى الغرف الإدارية والمالية والموارد البشرية","done":false,"refId":"REG-388"},{"id":"chk-reg-389","text":"الكاميرا رقم اثني عشر تغطي محيط غرفة الإدارة المالية والمدفوعات لتعزيز الأمان المالي","done":false,"refId":"REG-389"},{"id":"chk-reg-390","text":"الكاميرا رقم ثلاثة عشر تغطي محيط غرفة المبرمجين وضمان الجودة ومدخل المخارج الخلفية إن وجدت","done":false,"refId":"REG-390"},{"id":"chk-reg-391","text":"الكاميرا رقم أربعة عشر تغطي زاوية خدمات الموظفين والمطبخ الصغير والممرات الفرعية بوضوح","done":false,"refId":"REG-391"},{"id":"chk-reg-392","text":"الكاميرا رقم خمسة عشر تغطي محيط النوافذ الرئيسية والتأمين الخارجي للواجهة ضد أي تسلل","done":false,"refId":"REG-392"},{"id":"chk-reg-393","text":"الكاميرا رقم ستة عشر تغطي نقطة تجميع الأجهزة والطابعة المركزية بالصالة أو الغرفة الخامسة ككاميرا تأمين مساندة","done":false,"refId":"REG-393"},{"id":"chk-reg-414","text":"متابعة م/ عماد يومياً للتجهيزات الفيزيائية بالمعادي والربط مع المصرية للاتصالات وجهاز تنظيم النقل البري","done":false,"refId":"REG-414"},{"id":"chk-reg-439","text":"وضع معايير دقيقة لاختيار وشراء الشاشات والطابعات والأجهزة المكتبية القادمة بحيث تكون من طراز موحد يسهل صيانته وقطع غياره","done":false,"refId":"REG-439"},{"id":"chk-reg-440","text":"تأسيس أرشيف ورقي ورقمي موحد داخل مقر المعادي يحفظ أصول كافة العقود والفواتير والتراخيص وموافقات الجهات الحكومية","done":false,"refId":"REG-440"},{"id":"chk-jt-006","text":"شراء وتوريد هاردات سيرفر HP (سعة 1.2TB و 2TB SAS)","done":false,"refId":"JT-006"},{"id":"chk-jt-007","text":"شراء وتوريد 3 أجهزة كمبيوتر DELL Core i5 الجيل العاشر","done":false,"refId":"JT-007"},{"id":"chk-jt-008","text":"شراء وتوريد 3 شاشات HP 22 بوصة بكاميرا مدمجة","done":false,"refId":"JT-008"},{"id":"chk-jt-012","text":"تركيب الباتش بانل 24 بورت وترتيب أسلاك الراك المنظم","done":false,"refId":"JT-012"},{"id":"chk-jt-013","text":"توسيع ذاكرة سيرفر Dell R640 من 64GB إلى 128GB ECC","done":false,"refId":"JT-013"},{"id":"chk-jt-014","text":"تركيب شاشات المراقبة الـ 3 على جهاز الـ Z الثاني بمكتب الـ IT","done":false,"refId":"JT-014"},{"id":"chk-jt-017","text":"تهيئة نظام تسجيل كاميرات المراقبة الداخلي NVR على الـ Z","done":false,"refId":"JT-017"},{"id":"chk-jt-019","text":"دراسة جدوى تراخيص ميكروسوفت سيرفر لكل كور مقابل البرمجيات الحرة","done":false,"refId":"JT-019"},{"id":"chk-jt-022","text":"إعداد سكربت النسخ الاحتياطي التلقائي اليومي (Automated Backup)","done":false,"refId":"JT-022"},{"id":"chk-jt-023","text":"اختبار تشغيل بورتات PoE الـ 48 بسويتش سيسكو 3850","done":false,"refId":"JT-023"},{"id":"chk-jt-024","text":"تقسيم شبكات الـ VLANs المعزولة (كاميرات، موظفين، سيرفرات، ضيوف)","done":false,"refId":"JT-024"},{"id":"chk-jt-025","text":"سحب كابلات Cat6 داخل السقف المعلق لمكاتب المقر","done":false,"refId":"JT-025"},{"id":"chk-jt-026","text":"تأريج وربط نقاط الإنترنت الـ 17 بالقاعة الكبرى للموظفين","done":false,"refId":"JT-026"},{"id":"chk-jt-030","text":"توريد وتركيب راوتر فودافون 4G هوائي وشريحة باقة المقر المؤقتة","done":false,"refId":"JT-030"},{"id":"chk-jt-039","text":"اعتماد عرض توريد منظومة كاميرات المعادي (شركة الأصدقاء - 55,050 ج.م)","done":false,"refId":"JT-039"},{"id":"chk-jt-040","text":"توريد 16 كاميرا مراقبة Hikvision بدقة 5 ميجابكسل","done":false,"refId":"JT-040"},{"id":"chk-jt-041","text":"توريد جهاز تسجيل شبكي NVR 16 قناة 4K وهارد 4TB Purple","done":false,"refId":"JT-041"},{"id":"chk-jt-042","text":"تركيب الـ 4 كاميرات الصوتية (المدخل، السيرفرات، الإدارة، العمليات)","done":false,"refId":"JT-042"},{"id":"chk-jt-043","text":"تركيب الـ 12 كاميرا دوم وبوليت بالقاعة والممرات وبوابات الخروج","done":false,"refId":"JT-043"},{"id":"chk-jt-044","text":"ربط الكاميرات بسويتش سيسكو 3850 PoE وتخصيص VLAN مستقل","done":false,"refId":"JT-044"},{"id":"chk-jt-093","text":"اعتماد الرسم الهندسي المعماري الدقيق للمقر (25.91م × 20.94م)","done":false,"refId":"JT-093"},{"id":"chk-jt-094","text":"تسكين المكاتب 1 حتى 7 والقاعة الكبرى طبقاً للاحتياجات","done":false,"refId":"JT-094"},{"id":"chk-jt-097","text":"تركيب تكييف مخصص مستمر العمل لغرفة السيرفرات 24/7","done":false,"refId":"JT-097"},{"id":"chk-q26-028","text":"[Q26-028] تحديد الموعد النهائي لتركيب Online UPS وتكييف غرفة السيرفرات وحساس الحرارة (قرار q-015) وحماية الـ R640:","done":false,"refId":"Q26-028"},{"id":"chk-q26-030","text":"[Q26-030] متابعة القرار (q-020) والملاحظة الهندسية: سعة هارد 4TB قد تكفي 6–8 أيام فقط بالتسجيل المستمر لـ 16 كاميرا؛ ما الإجراء المعتمد؟","done":false,"refId":"Q26-030"},{"id":"chk-q26-032","text":"[Q26-032] اعتماد خطة ترقيم السنترال القطاعي لبقية الأقسام (قطاع 2xx للمالية، 5xx للدعاية، 6xx للقانونية، 702+ للكول سنتر):","done":false,"refId":"Q26-032"},{"id":"chk-q26-037","text":"[Q26-037] تقسيم شبكات المقر (VLAN Segmentation) لعزل شبكة الزوار والكاميرات والسنترال عن شبكة الإدارة والمالية:","done":false,"refId":"Q26-037"},{"id":"chk-q26-038","text":"[Q26-038] تفعيل ضوابط Endpoint Security ومنافذ USB وحسابات الإدارة المحلية على أجهزة الشركة (متابعة تكليف عماد q-019):","done":false,"refId":"Q26-038"},{"id":"chk-q26-046","text":"[Q26-046] حصر متطلبات الطباعة والمسح الضوئي (Scanner) لقسم الحسابات والشؤون القانونية وتحديد سياسة الأرشفة الرقمية للعقود:","done":false,"refId":"Q26-046"},{"id":"chk-dec-dec-015","text":"[q-015] الحالة الفعلية لجهاز Online UPS وتكييف غرفة السيرفرات وحساس الحرارة بالمقر:","done":false,"refId":"DEC-dec-015"},{"id":"chk-dec-dec-016","text":"[q-016] ترقيم واختبار مخارج الشبكة بالحوائط (Wall Jacks) وكابلات Cat6 على الباتش بانل:","done":false,"refId":"DEC-dec-016"},{"id":"chk-dec-dec-020","text":"[q-020] تسجيلات كاميرات Hikvision الـ 16: مدة الاحتفاظ المعتمدة وتوزيع الكاميرات الصوتية:","done":false,"refId":"DEC-dec-020"},{"id":"chk-ver-19","text":"[تحقق] اختبار ربط 25–30 مستخدماً عن بُعد عبر WireGuard على ER8411 نحو Grandstream 604A فقط","done":false,"refId":"VER-19"},{"id":"chk-exec-02","text":"[مهمة] اعتماد توثيق وضبط سياسات TP-Link ER8411 المشتَرى فعلياً (خط أرضي 1 WE ADSL + Vodafone 5G + VLANs)","done":false,"refId":"EXEC-02"},{"id":"chk-exec-03","text":"[مهمة] استكمال ترقيم قطاعات السنترال (100 GM · 300 قانونية · 400-401 IT · 700-701 تشغيل) + إضافة باقي الموظفين وIVR على 604A","done":false,"refId":"EXEC-03"},{"id":"chk-exec-05","text":"[مهمة] إنهاء تأريج نقاط القاعة الـ 17 مع حاتم الفني، وإنهاء تركيب 16 كاميرا 5MP (منها 4 صوتية) مع م/ علي","done":false,"refId":"EXEC-05"},{"id":"chk-exec-11","text":"[مهمة] برمجة سحب نسخة ليلية تلقائية الساعة 3:00 ص من سحابة WE وGitHub إلى R640 / Z440 محلياً بالمعادي","done":false,"refId":"EXEC-11"}]'::jsonb, NULL, '2026-12-15'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M4', 'default-company', NULL, NULL, 'المراجعة المالية الشاملة: الفواتير المسجلة + الإيجارات + Fawry + عقود WE', 'الإدارة المالية والفواتير', 'حرجة', 'جاري', 'usr-sa-admin', 'المشرف العام، هاني، أشرف', '["usr-sa-admin","admin-hany","admin-ashraf"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', TRUE, 'مهمة مجمعة رئيسية رقم TASK-M4 تضم 17 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-reg-043","text":"التحقق من حساب الأجرة الأساسية والكيلومترات ورسوم الانتظار والخصومات الترويجية داخل فاتورة الرحلة بدقة","done":false,"refId":"REG-043"},{"id":"chk-reg-108","text":"تفصيل سداد الاستضافة السحابية بقيمة ربع سنوية تبلغ مائتين وواحداً ألفاً وثمانمائة وأربعة وسبعين جنيهاً كل ثلاثة أشهر","done":false,"refId":"REG-108"},{"id":"chk-reg-119","text":"جمع إجمالي التزامات عقود المصرية للاتصالات السنوية البالغة مليوناً ومائة وسبعة وستين ألفاً وأربعمائة وستة وتسعين جنيهاً سنوياً","done":false,"refId":"REG-119"},{"id":"chk-reg-139","text":"شراء خادم رئيسي ديل باور إيدج أر ستمائة وأربعين بمواصفات عالية للعمل كقلب البنية المحلية والنسخ الاحتياطي","done":false,"refId":"REG-139"},{"id":"chk-reg-140","text":"شراء محطتي عمل إتش بي زد أربعمائة وأربعين للعمل كخوادم تطبيقات واختبار ومعالجة محلية عالية الأداء","done":false,"refId":"REG-140"},{"id":"chk-reg-143","text":"شراء كابينة راك شبكة بيرلا مقاس سبعة وعشرين وحدة بارتفاع مائة وأربعين سنتيمتراً وعمق متر لحماية كافة الأجهزة","done":false,"refId":"REG-143"},{"id":"chk-reg-285","text":"توثيق آلية استرداد المبالغ للعملاء في حالات الدفع الإلكتروني المتعثر بالتنسيق مع الإدارة المالية وفوري","done":false,"refId":"REG-285"},{"id":"chk-jt-001","text":"شراء واعتماد سيرفر ديل بلاتينيوم Dell PowerEdge R640","done":false,"refId":"JT-001"},{"id":"chk-jt-002","text":"شراء وتوريد جهازي HP Workstation Z440 (معالج Xeon 18-Core)","done":false,"refId":"JT-002"},{"id":"chk-jt-010","text":"توريد وحدة PDU سيرفرية 8 منافذ لتنظيم كهرباء الراك","done":false,"refId":"JT-010"},{"id":"chk-jt-082","text":"مطابقة الفاتورة الضريبية لشركة رد لاين بالضرائب ETA (18,550 ج.م)","done":false,"refId":"JT-082"},{"id":"chk-jt-084","text":"مطابقة فاتورة سيسكو 3850 مع شركة QTS بالضرائب ETA (11,970 ج.م)","done":false,"refId":"JT-084"},{"id":"chk-q26-058","text":"[Q26-058] توثيق هيكل الرواتب والعمولات والمستهدف الشهري لفرق التشغيل والدعاية والمحاسبة قبل استلام النظام الفعلي أول الشهر:","done":false,"refId":"Q26-058"},{"id":"chk-q26-065","text":"[Q26-065] الجدول الزمني لتثبيت تاريخ بدء العقد السنوي لفريق الدعاية (45,000 ج.م) ومؤشرات الأداء الشهرية (KPIs) مقابل الأتعاب:","done":false,"refId":"Q26-065"},{"id":"chk-dec-dec-028","text":"[q-028] عقد فريق الدعاية السنوي (45,000 ج.م — 4 أفراد): تثبيت تاريخ البدء وفصل ميزانية الإعلانات المدفوعة (Ads Spend):","done":false,"refId":"DEC-dec-028"},{"id":"chk-dec-dec-029","text":"[q-029] موعد تجديد وتأمين النطاقات الرسمية للتطبيقات الثلاثة (`mashawer.com.eg` / `wikala.com.eg` / `daro.eg`):","done":false,"refId":"DEC-dec-029"},{"id":"chk-ver-12","text":"[تحقق] حالة الربط الحي والإنتاجي لكل من Fawry وPaymob وVodafone Cash وInstaPay","done":false,"refId":"VER-12"}]'::jsonb, NULL, '2026-12-15'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M5', 'default-company', NULL, NULL, 'الملف القانوني والحوكمة: LTRA + إلزام قيمة تك + سياسة الخصوصية والعقود', 'الشؤون القانونية والتراخيص', 'حرجة', 'جاري', 'usr-sa-admin', 'المشرف العام، محمد مصطفى', '["usr-sa-admin","lawyer-mostafa"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', TRUE, 'مهمة مجمعة رئيسية رقم TASK-M5 تضم 13 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-reg-109","text":"البند الأول بالاستضافة السحابية وهو خادم افتراضي للتطبيقات بتكلفة سنوية ثلاثة وتسعين ألفاً ومائتين وثمانية جنيهات","done":false,"refId":"REG-109"},{"id":"chk-reg-110","text":"البند الثاني بالاستضافة السحابية وهو خادم افتراضي لقواعد البيانات بتكلفة سنوية ثلاثة وتسعين ألفاً ومائتين وثمانية جنيهات","done":false,"refId":"REG-110"},{"id":"chk-reg-111","text":"البند الثالث بالاستضافة السحابية وهو خادم افتراضي للذاكرة السريعة الكاش بتكلفة ستة وأربعين ألفاً وستمائة وأربعة جنيهات سنوياً","done":false,"refId":"REG-111"},{"id":"chk-reg-112","text":"البند الرابع بالاستضافة السحابية وهو باقة إنترنت بسعة عشرين ميجابايت بتكلفة مائة وستة وثلاثين ألف جنيه سنوياً","done":false,"refId":"REG-112"},{"id":"chk-reg-113","text":"البند الخامس بالاستضافة السحابية وهو جدار حماية التطبيقات المتقدم بتكلفة مائتين وعشرين ألف جنيه سنوياً","done":false,"refId":"REG-113"},{"id":"chk-reg-114","text":"البند السادس بالاستضافة السحابية وهو سبع رخص اتصال آمن للموظفين بتكلفة اثنين وستين ألفاً وسبعمائة وستة جنيهات سنوياً","done":false,"refId":"REG-114"},{"id":"chk-reg-116","text":"توقيع أمر الشراء الخاص بربط شبكة الألياف الضوئية والربط الخاص للشبكة المعزولة بقيمة ثلاثمائة وستين ألف جنيه سنوياً","done":false,"refId":"REG-116"},{"id":"chk-reg-321","text":"متابعة البريد والمراجعات الدورية مع جهاز تنظيم النقل البري للتأكد من عدم وجود مستندات إضافية ناقصة في الملف","done":false,"refId":"REG-321"},{"id":"chk-jt-063","text":"استلام وثيقة خطة الـ 7 أسابيع الرسمية من قيمة تك (5 محطات)","done":false,"refId":"JT-063"},{"id":"chk-jt-071","text":"صياغة محضر تسليم فني رسمي للسورس كود والمفاتيح مع قيمة تك","done":false,"refId":"JT-071"},{"id":"chk-jt-074","text":"إعداد ملف شروط ترخيص النقل الذكي لدى وزارة النقل LTRA","done":false,"refId":"JT-074"},{"id":"chk-ver-05","text":"[تحقق] الموقف التنفيذي الحالي لملف جهاز تنظيم النقل البري LTRA والربط الإلكتروني الفعلي","done":false,"refId":"VER-05"},{"id":"chk-ver-27","text":"[تحقق] تأكيد إتمام رقم D-U-N-S وحالة حسابات Apple Developer و Google Play لشركة مشاوير","done":false,"refId":"VER-27"}]'::jsonb, NULL, '2026-12-15'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M6', 'default-company', NULL, NULL, 'المشاريع والأفكار الاستراتيجية والتقفيل التنفيذي وخطط الإطلاق', 'الإدارة التنفيذية والمشاريع', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد', '["usr-sa-admin","investor-abu-khaled"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', TRUE, 'مهمة مجمعة رئيسية رقم TASK-M6 تضم 0 بند تدقيق ومتابعة تنفيذية.', '[]'::jsonb, NULL, '2026-12-25'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M7', 'default-company', NULL, NULL, 'جاهزية خدمة العملاء والسنترال 604A وقنوات الدعم وطوارئ SOS', 'خدمة العملاء والكول سنتر', 'عالية', 'جاري', 'eng-emad', 'عماد، بسام', '["eng-emad","support-team-5"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', FALSE, 'مهمة مجمعة رئيسية رقم TASK-M7 تضم 1 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-q26-070","text":"[Q26-070] تخطيط ساعات عمل الدعم الهاتفي والدردشة خلال البيتا والإطلاق العام، وعدد موظفي الكول سنتر المطلوب تعيينهم:","done":false,"refId":"Q26-070"}]'::jsonb, NULL, '2026-12-25'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M8', 'default-company', NULL, NULL, 'خطة التدشين التسويقي والدعاية السنوية (الأولوية: 4B ديسمبر)', 'التسويق والدعاية', 'عالية', 'جاري', 'mkt-mohsen', 'محمد محسن، فهد', '["mkt-mohsen","investor-abu-khaled"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', FALSE, 'مهمة مجمعة رئيسية رقم TASK-M8 تضم 3 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-reg-279","text":"دعم نظام الأكواد الترويجية والخصومات الأولى لجذب الركاب الجدد عند الإطلاق بالتنسيق مع شركة التسويق","done":false,"refId":"REG-279"},{"id":"chk-q26-013","text":"[Q26-013] تثبيت البريد الرسمي للمطورين الذي تُربط عليه حسابات النشر والخدمات السحابية لتطبيقات 4B وWIKALA وDARO:","done":false,"refId":"Q26-013"},{"id":"chk-ver-17","text":"[تحقق] فريق الدعاية المعيّن (أ/ محمد محسن، أ/ محمد شاكر، مساعد 1، مساعد 2) وخطة الـ 12 شهراً (ديسمبر 4B، يناير WIKALA، فبراير DARO)","done":false,"refId":"VER-17"}]'::jsonb, NULL, '2026-12-25'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M9', 'default-company', NULL, NULL, 'ملف منصتي دارو (DARO) ووكالة (WIKALA) — متابعة المشرف العام', 'مشاريع إضافية مؤجلة', 'متوسطة', 'جاري', 'usr-sa-admin', 'المشرف العام', '["usr-sa-admin"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', TRUE, 'مهمة مجمعة رئيسية رقم TASK-M9 تضم 9 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-reg-082","text":"ربط وحماية مسار تسجيل النطاق الرسمي الخاص بـ وكالة تحت نطاقات مصر الرسمية عبر السجل التجاري","done":false,"refId":"REG-082"},{"id":"chk-reg-084","text":"مراجعة تصميمات فيجما لتطبيق داره والتي وصلت إلى نسبة سبعين في المائة من الاكتمال","done":false,"refId":"REG-084"},{"id":"chk-reg-301","text":"تجهيز ملفات اعتماد النطاق التجاري الرسمي لوكالة وتقديم المستندات الرسمية للجهات المنظمة","done":false,"refId":"REG-301"},{"id":"chk-jt-055","text":"استلام حزمة APK التجريبية لتطبيق وكالة WIKALA v1.2","done":false,"refId":"JT-055"},{"id":"chk-jt-056","text":"فحص وتدقيق لوحة تحكم وكالة (WIKALA Admin Panel)","done":false,"refId":"JT-056"},{"id":"chk-jt-059","text":"مراجعة شاشات فيجما الخاصة بتطبيق دارو للشحن اللوجستي","done":false,"refId":"JT-059"},{"id":"chk-ver-25","text":"[تحقق] تصحيح تناقض الأرقام الـ 8 في Figma وحصر تكامل Amadeus/EgyptAir على مصر داخلياً فقط","done":false,"refId":"VER-25"},{"id":"chk-ver-26","text":"[تحقق] تحديد رسوم الإعلانات والمزادات والضمان والبيع والشراء في منصة وكالة Marketplace","done":false,"refId":"VER-26"},{"id":"chk-exec-15","text":"[مهمة] التواصل مع كريم بخصوص شركات السياحة","done":false,"refId":"EXEC-15"}]'::jsonb, NULL, '2027-01-10'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M10', 'default-company', NULL, NULL, 'بنود المتابعة الميدانية والمهام الإدارية العامة عند عماد وسامح', 'المتابعة الميدانية والتشغيل', 'متوسطة', 'جاري', 'eng-emad', 'عماد، المشرف العام', '["eng-emad","usr-sa-admin"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', TRUE, 'مهمة مجمعة رئيسية رقم TASK-M10 تضم 13 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-jt-018","text":"بناء بيئة حاويات Docker & Portainer لاستضافة التطبيقات الداخلية","done":false,"refId":"JT-018"},{"id":"chk-jt-021","text":"ضبط خادم PostGIS 16 و Redis 7 لقواعد البيانات الجغرافية","done":false,"refId":"JT-021"},{"id":"chk-jt-029","text":"اختبار مسارات الكابلات وتأكيد سلامتها بجهاز I-Pook Tracker","done":false,"refId":"JT-029"},{"id":"chk-jt-035","text":"توقيع تعاقد خط الفايبر المركزي 24Mbps بقيمة 360 ألف ج.م","done":false,"refId":"JT-035"},{"id":"chk-jt-038","text":"التنسيق التقني مع م/ أحمد محرم لتجهيز بيئة الـ Production","done":false,"refId":"JT-038"},{"id":"chk-jt-067","text":"استلام السورس كود الكامل لكل مرحلة ومطابقته برمجياً","done":false,"refId":"JT-067"},{"id":"chk-jt-090","text":"تخصيص حصص البريد (10GB للإدارة و 5GB للأقسام)","done":false,"refId":"JT-090"},{"id":"chk-q26-026","text":"[Q26-026] فصل الحسابات البريدية المشتركة (مثل admin وsupport وoperation المسجلة حالياً لأكثر من شخص) لضمان المساءلة:","done":false,"refId":"Q26-026"},{"id":"chk-q26-031","text":"[Q26-031] اعتماد المواصفات النهائية الموثقة للخادم Dell R640 (سعة الرام الفعلية/الأقراص) وطراز سويتش Cisco الموجود بالراك فعلياً:","done":false,"refId":"Q26-031"},{"id":"chk-q26-035","text":"[Q26-035] أسلوب الربط الآمن بين مقر المعادي وخوادم 4B على سحابة WE (IPsec Site-to-Site VPN مقابل SSL VPN للموظفين):","done":false,"refId":"Q26-035"},{"id":"chk-q26-036","text":"[Q26-036] تحديد النسخة التشغيلية لأول اختبار استعادة فعلي (Restore Drill) لوظائف النسخ الاحتياطي الثلاث (4B-Cloud-DB / Proxmox / CRM):","done":false,"refId":"Q26-036"},{"id":"chk-q26-039","text":"[Q26-039] خطة تجديد وحوكمة كافة نطاقات الشركة (mashawer.com.eg و4b.com.eg وwikala.com.eg وdaro.eg) وتحديد المسجل الرسمي (EC Egypt أو دولي):","done":false,"refId":"Q26-039"},{"id":"chk-dec-dec-006","text":"[q-006] نطاق المكالمة المقنّعة Agora VoIP (شاشة 802-20710):","done":false,"refId":"DEC-dec-006"}]'::jsonb, NULL, '2027-01-10'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M11', 'default-company', NULL, NULL, 'الشركاء والشركات التابعه وشركه التكنولوجيا', 'عام', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، عماد', '["usr-sa-admin","investor-abu-khaled","eng-emad"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', TRUE, 'مهمة مجمعة رئيسية رقم TASK-M11 تضم 11 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-jt-069","text":"عقد جلسة العمل القانونية مع المستشار أ/ محمد مصطفى","done":false,"refId":"JT-069"},{"id":"chk-jt-072","text":"استخراج شهادات إيداع الملكية الفكرية بهيئة ITIDA لتطبيقات مشاوير","done":false,"refId":"JT-072"},{"id":"chk-jt-073","text":"توثيق البرمجيات بالسجل التجاري والشهر العقاري كأصول للشركة","done":false,"refId":"JT-073"},{"id":"chk-jt-075","text":"إعداد مذكرة الأهداف العشرة لتأسيس الشركة التكنولوجية التابعة","done":false,"refId":"JT-075"},{"id":"chk-jt-076","text":"عقد اجتماع مناقشة استراتيجية التوسع مع أ/ أبو خالد","done":false,"refId":"JT-076"},{"id":"chk-jt-077","text":"تحديد الاسم التجاري المقترح للشركة التكنولوجية الجديدة","done":false,"refId":"JT-077"},{"id":"chk-jt-079","text":"اعتماد خطة بناء الفريق الداخلي (4 مطورين أساسيين + 2 مساعدين)","done":false,"refId":"JT-079"},{"id":"chk-ver-15","text":"[تحقق] تطبيق البنود المحاسبية السبعة في تقارير 4B Prepaid Trips بمراجعة المدير المالي","done":false,"refId":"VER-15"},{"id":"chk-ver-30","text":"[تحقق] تحويل كافة نماذج العقود المؤقتة وNDA لمراجعة الأستاذ محمد مصطفى للاعتماد النهائي","done":false,"refId":"VER-30"},{"id":"chk-conf-08","text":"[تضارب] حسم الشركة التابعة / المصرية الكويتية + تجهيزات المقر المتبقية","done":false,"refId":"CONF-08"},{"id":"chk-inq-05","text":"[استفسار] تأكيد نطاق وحجم تمويل 4B Prepaid Trips وعرض لامبادا/Ocean Foods","done":false,"refId":"INQ-05"}]'::jsonb, NULL, '2026-12-25'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'TASK-M12', 'default-company', NULL, NULL, 'متابعه فواتيرومصروفات', 'عام', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، هاني، محمد مصطفى، م/ سامح', '["usr-sa-admin","investor-abu-khaled","admin-hany","lawyer-mostafa","eng-sameh"]'::jsonb, 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)', TRUE, 'مهمة مجمعة رئيسية رقم TASK-M12 تضم 31 بند تدقيق ومتابعة تنفيذية.', '[{"id":"chk-reg-147","text":"شراء ثلاثة أجهزة كمبيوتر ديل أوبتيبليكس جيل عاشر مع ثلاث شاشات إتش بي اثنتين وعشرين بوصة بكاميرا وملحقاتها","done":false,"refId":"REG-147"},{"id":"chk-reg-151","text":"شراء أقراص تخزين إضافية من نوع ساس بسعة واحد فاصلة اثنين تيرابايت وقرصين بسعة اثنين تيرابايت من المنشاوي","done":false,"refId":"REG-151"},{"id":"chk-reg-152","text":"شراء كابلات شاشة وكابلات أقراص صلبة وكابلات طاقة ثقيلة ومشابك تأريج وأداة كبس سلكي لتجهيز الغرفة والراك","done":false,"refId":"REG-152"},{"id":"chk-reg-165","text":"شراء وتفعيل جهاز راوتر الجيل الرابع والخامس من فودافون وخط باقة خمسمائة وعشرين جنيهاً للإنترنت المؤقت بالمقر","done":false,"refId":"REG-165"},{"id":"chk-reg-182","text":"توثيق الفاتورة الضريبية الإلكترونية رقم ألف ومائة وتسعة وستين من كيو تي إس بقيمة ستة وتسعين ألفاً ومائتين وخمسة وتسعين جنيهاً وثمانين قرشاً","done":false,"refId":"REG-182"},{"id":"chk-reg-183","text":"تفصيل فاتورة كيو تي إس الأولى بدفع أربعة وخمسين ألفاً لخادم ديل أر ستمائة وأربعين وثلاثين ألفاً وأربعمائة وسبعين لمحطتي زد أربعمائة وأربعين مع الضريبة","done":false,"refId":"REG-183"},{"id":"chk-reg-184","text":"توثيق الفاتورة الضريبية الإلكترونية من تكنو ستورز بالدقي بقيمة تسعة وثلاثين ألفاً وتسعمائة وواحد جنيه وأربعة عشر قرشاً","done":false,"refId":"REG-184"},{"id":"chk-reg-185","text":"تفصيل فاتورة تكنو ستورز بتسعة وعشرين ألفاً ومائة لثلاثة أجهزة ديل وخمسة آلاف ومائة وستة وستين للشاشات مع لوحات مفاتيح وماوس والضريبة","done":false,"refId":"REG-185"},{"id":"chk-reg-186","text":"توثيق الفاتورة الضريبية الإلكترونية من رد لاين البستان بقيمة ثمانية عشر ألفاً وخمسمائة وخمسين جنيهاً","done":false,"refId":"REG-186"},{"id":"chk-reg-187","text":"تفصيل فاتورة رد لاين لكابينة الراك بيرلا وأدوات التأريج والقرص والموصلات وشاملة ضريبة القيمة المضافة","done":false,"refId":"REG-187"},{"id":"chk-reg-188","text":"توثيق الفاتورة الضريبية الإلكترونية رقم ألف ومائة واثنين وسبعين من كيو تي إس بقيمة أحد عشر ألفاً وتسعمائة وسبعين جنيهاً لسويتش سيسكو","done":false,"refId":"REG-188"},{"id":"chk-reg-189","text":"توثيق إذن الصرف والبيع النقدي المؤقت من المنشاوي البستان بمبلغ ثمانية آلاف وخمسمائة وعشرة جنيهات بتاريخ ثمانية وعشرين سبتمبر","done":false,"refId":"REG-189"},{"id":"chk-reg-190","text":"متابعة استلام الفاتورة الضريبية الإلكترونية النهائية من المنشاوي البستان ومراجعة فرق البنود وإقفال العهدة المالية","done":false,"refId":"REG-190"},{"id":"chk-reg-191","text":"توثيق فاتورة فودافون مصر بفرع صقر قريش بقيمة ثلاثة آلاف وثلاثمائة وستة وعشرين جنيهاً وستة وأربعين قرشاً للراوتر والشريحة والباقة","done":false,"refId":"REG-191"},{"id":"chk-reg-192","text":"توثيق الفاتورة الضريبية الإلكترونية من طيبة رنين الفسطاط بقيمة ألفين وتسعمائة وواحد وخمسين جنيهاً للسلم والكراسي والطاولة","done":false,"refId":"REG-192"},{"id":"chk-reg-193","text":"توثيق فاتورة شركة إي سي مع المهندس محمد الحلو لتجديد استضافة الموقع الرئيسي بمبلغ ألفين وخمسمائة وثمانية جنيهات حتى أغسطس ألفين وسبعة وعشرين","done":false,"refId":"REG-193"},{"id":"chk-reg-194","text":"توثيق فاتورة شركة إي سي لتجديد النطاق التجاري الرسمي بمبلغ ألف ومائتين وأربعة وخمسين جنيهاً حتى أغسطس ألفين وسبعة وعشرين","done":false,"refId":"REG-194"},{"id":"chk-reg-259","text":"احتساب وتغطية مصاريف تأسيس المقر من أثاث ودهانات وأدوات مكتبية منفصلة عن موازنة العتاد التقني والبرمجي","done":false,"refId":"REG-259"},{"id":"chk-jt-028","text":"شراء سلم معدني 6 درجات مخصص لصيانة الكابلات بالأسقف (طيبة رنين)","done":false,"refId":"JT-028"},{"id":"chk-jt-081","text":"مطابقة الفاتورة الضريبية الرسمية لشركة QTS بالضرائب المصرية ETA (96,295 ج.م)","done":false,"refId":"JT-081"},{"id":"chk-jt-083","text":"مطابقة فاتورة تكنو ستورز الدقي بالضرائب ETA (39,901 ج.م)","done":false,"refId":"JT-083"},{"id":"chk-jt-085","text":"متابعة استلام الفاتورة الضريبية الرسمية من المنشاوي (بديلة الإيصال المؤقت 8,510 ج.م)","done":false,"refId":"JT-085"},{"id":"chk-jt-086","text":"تخصيص بطاقة فيزا تجارية رسمية لسداد اشتراكات السيرفرات السحابية","done":false,"refId":"JT-086"},{"id":"chk-jt-088","text":"حجز وتوثيق النطاق الوطني الرسمي mashawer.com.eg","done":false,"refId":"JT-088"},{"id":"chk-jt-096","text":"شراء أثاث المقر وكراسي العمل والترابيزات (طيبة رنين)","done":false,"refId":"JT-096"},{"id":"chk-q26-047","text":"[Q26-047] موعد وآلية تسليم الـ 13 فاتورة الموجودة حالياً بحالة «قيد التسليم» إلى هاني وأشرف لمراجعتها واعتمادها دفترياً:","done":false,"refId":"Q26-047"},{"id":"chk-q26-063","text":"[Q26-063] استيفاء الفواتير الضريبية (ETA) أو مستندات الإثبات المعتمدة لفاتورة طيبة رنين (#0076) وتوريد فودافون صقر قريش (5G):","done":false,"refId":"Q26-063"},{"id":"chk-dec-dec-025","text":"[q-025] تثبيت تواريخ سداد الأقساط ربع السنوية القادمة لعقود WE Cloud (PO #6078933) والفايبر (PO #6078927):","done":false,"refId":"DEC-dec-025"},{"id":"chk-dec-dec-026","text":"[q-026] أي دفعات أو مستحقات مالية متبقية لشركة قيمة تك أو موردين آخرين وموعد استحقاقها:","done":false,"refId":"DEC-dec-026"},{"id":"chk-ver-23","text":"[تحقق] تحويل إذن المنشاوي (8,510 ج.م) لفاتورة ضريبية ETA وحسم فرق كاميرات 2MP/5MP","done":false,"refId":"VER-23"},{"id":"chk-exec-06","text":"[مهمة] تحويل إذن المنشاوي النقدي المؤقت (8,510 ج.م) لفاتورة ضريبية ETA واستخراج فيزا الشركة الرسمية","done":false,"refId":"EXEC-06"}]'::jsonb, NULL, '2026-12-25'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-013', 'default-company', 'REG-013', 'REG-013', 'خطة توظيف مهندسين اثنين جديدين في تخصصات هندسة البرمجيات وأمن المعلومات لرفع كفاءة التشغيل الداخلي', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، عماد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-013', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-020', 'default-company', 'REG-020', 'REG-020', 'طرح مقترح تأسيس شركة تابعة جديدة مملوكة لأبو خالد خارج القاهرة مع م/ سامح', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'ملاحظة خاصة معتمدة: داخل القاهره الاسم : المصريه الكويتيه لتوطين التكنولوجيا .   مقترح مكان للمقر امام متحف الحضارات - مدينه الفسطاط | المرجع: REG-020', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-032', 'default-company', 'REG-032', 'REG-032', 'هيكل التكوين المقترح للشركة التابعة من أربعة مهندسين داخليين واثنين استشاريين لدعم التشغيل السريع', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'investor-abu-khaled', 'فهد، م/ سامح', '["investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-032', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-044', 'default-company', 'REG-044', 'REG-044', 'تفعيل زر الطوارئ السريع داخل التطبيق مع مشاركة مسار الرحلة المشفر حياً مع غرفة العمليات وجهات الاتصال', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، بسام، المشرف العام، عمرو', '["ops-mowaffaq","support-team-5","usr-sa-admin","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-044', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-051', 'default-company', 'REG-051', 'REG-051', 'إدارة حوافز الكباتن ومعدلات الإلغاء والتسعير الديناميكي في ساعات الذروة داخل القاهرة والمحافظات', 'تطبيق 4B الموحد — تشغيل', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو، المشرف العام، فهد، م/ سامح', '["ops-mowaffaq","eng-emad","ops-amr","usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-051', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-052', 'default-company', 'REG-052', 'REG-052', 'حل النزاعات الحرجة بين الركاب والكباتن ومراجعة بلاغات المفقودات والفواتير اليومية', 'الشؤون القانونية والتراخيص', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، محمد مصطفى، موفق، عمرو، بسام، م/ سامح، فهد', '["usr-sa-admin","lawyer-mostafa","ops-mowaffaq","ops-amr","support-team-5","eng-sameh","investor-abu-khaled"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-052', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-054', 'default-company', 'REG-054', 'REG-054', 'ضبط وتيرة إرسال الموقع الجغرافي الحي من هاتف الكابتن كل ثلاث إلى خمس ثوانٍ أو ديناميكياً حسب الحركة', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، موفق، عمرو، م/ سامح، هاني', '["usr-sa-admin","investor-abu-khaled","ops-mowaffaq","ops-amr","eng-sameh","admin-hany"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-054', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-071', 'default-company', 'REG-071', 'REG-071', 'متابعة قائمة العشرين مهمة برمجية المفتوحة مع المطور وتقسيمها لأولويات أسبوعية ويومية واضحة', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح، المشرف العام، عماد', '["eng-sameh","usr-sa-admin","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-071', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-072', 'default-company', 'REG-072', 'REG-072', 'طلب تسليم شهادات المنشأ والملكية البرمجية المختومة من قيمة تك لإتمام تسجيل النطاقات المصرية الرسمية', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح، المشرف العام، فهد، عماد، هاني، محمد مصطفى', '["eng-sameh","usr-sa-admin","investor-abu-khaled","eng-emad","admin-hany","lawyer-mostafa"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-072', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-076', 'default-company', 'REG-076', 'REG-076', 'مراجعة م/ سامح لتدقيق لوحة تحكم وكالة وأرشفتها وتطبيق التوصيات الأمنية عليها', 'مشاريع إضافية — المشرف العام', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، فهد، أحمد عبيد، م/ سامح', '["usr-sa-admin","eng-emad","investor-abu-khaled","eng-obeid","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-076', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-089', 'default-company', 'REG-089', 'REG-089', 'مشروع داره لندن كفكرة توسعية مستقبلية لإطلاق نموذج الخدمات السوبر آب في المملكة المتحدة وأوروبا', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-089', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-092', 'default-company', 'REG-092', 'REG-092', 'اكتشاف غياب أو ضعف الحماية المزدوجة على إشعارات الدفع الفورية من بوابات السداد مما قد يسمح بتزوير الشحن', 'الإدارة المالية والفواتير', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، هاني، أشرف، م/ سامح، فهد، عمرو، موفق، عماد', '["usr-sa-admin","admin-hany","admin-ashraf","eng-sameh","investor-abu-khaled","ops-amr","ops-mowaffaq","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-092', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-094', 'default-company', 'REG-094', 'REG-094', 'مراجعة حماية بوابات الإدخال ومحاولات استنزاف رسائل التحقق ومنع الهجمات الآلية وتكرار الإرسال', 'تطبيق 4B الموحد — تشغيل', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو، م/ سامح، فهد', '["ops-mowaffaq","eng-emad","ops-amr","eng-sameh","investor-abu-khaled"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-094', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-123', 'default-company', 'REG-123', 'REG-123', 'بناء خطة التعافي من الكوارث لتحويل تشغيل فور بي من الخادم الأساسي إلى الخادم البديل تلقائياً بزمن استجابة أقل من خمسة ملي ثانية', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، عماد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-123', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-141', 'default-company', 'REG-141', 'REG-141', 'مناقشة إضافة محطة عمل إتش بي زد أربعمائة وأربعين ثالثة أو توسيع الذاكرة لزيادة الاعتمادية عند ضغط العمل', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح، عماد', '["usr-sa-admin","investor-abu-khaled","eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-141', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-169', 'default-company', 'REG-169', 'REG-169', 'استلام عرض السعر الأولي من شركة الأصدقاء والمهندس علي لتوريد وتركيب كاميرات مراقبة المعادي بقيمة خمسة وخمسين ألفاً وخمسين جنيهاً', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، م/ سامح، المشرف العام', '["ops-mowaffaq","eng-emad","eng-sameh","usr-sa-admin"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-169', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-172', 'default-company', 'REG-172', 'REG-172', 'مراجعة وحسم خيار دقة الكاميرات بين اثنين ميجا وخمسة ميجا مباشرة مع أبو خالد قبل توقيع أمر التوريد النهائي', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، المشرف العام، فهد، م/ سامح', '["ops-mowaffaq","eng-emad","usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-172', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-175', 'default-company', 'REG-175', 'REG-175', 'توريد جهاز تسجيل شبكي يدعم ست عشرة قناة بدقة فائقة الوضوح وقرص تخزين مراقبة ويسترن ديجيتال بنفسجي سعة أربعة تيرابايت', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، المشرف العام، فهد، م/ سامح', '["ops-mowaffaq","eng-emad","usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-175', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-196', 'default-company', 'REG-196', 'REG-196', 'طلب وتجهيز بطاقة فيزا ائتمانية أو بنكية مؤسسية باسم الشركة لسداد الاشتراكات السحابية والخرائط والمتاجر دون بطاقات شخصية', 'هوية الشركة والتأسيس', 'عالية', 'جاري', 'investor-abu-khaled', 'فهد، هاني، م/ سامح، عماد', '["investor-abu-khaled","admin-hany","eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-196', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-201', 'default-company', 'REG-201', 'REG-201', 'إنشاء قائمة بيانات التحقق وأرقام التواصل الخاصة بكل مزودي الاستضافة والنطاقات وعلى رأسهم المهندس محمد الحلو', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح، عماد', '["eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-201', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-203', 'default-company', 'REG-203', 'REG-203', 'تسليم خطوط فودافون المخصصة لمشاوير إلى مهندسة الدعم الفني بشركة برودنت لتسجيل واعتماد اسم المرسل الرسمي لدى الشبكات', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح، عماد', '["eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-203', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-205', 'default-company', 'REG-205', 'REG-205', 'استكمال إجراءات التعاقد التجاري والمالي مع بوابة فوري واستلام مفاتيح بيئة الاختبار لتفعيل شحن الركاب وصرف أرباح الكباتن', 'الإدارة المالية والفواتير', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، هاني، أشرف، م/ سامح، محمد مصطفى، فهد', '["usr-sa-admin","admin-hany","admin-ashraf","eng-sameh","lawyer-mostafa","investor-abu-khaled"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-205', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-206', 'default-company', 'REG-206', 'REG-206', 'دراسة تفعيل بوابة باي موب والربط المصرفي مع البنك الأهلي المصري كخيار داعم أو بديل مع فوري لتغطية البطاقات والمحافظ', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح، هاني، محمد مصطفى', '["usr-sa-admin","investor-abu-khaled","eng-sameh","admin-hany","lawyer-mostafa"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-206', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-207', 'default-company', 'REG-207', 'REG-207', 'ضبط حساب التخزين السحابي المشفر كلاوديناري وتسليم مفاتيحه السرية للمطور لحماية ملفات الرخص والهويات', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح، عماد', '["eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-207', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-209', 'default-company', 'REG-209', 'REG-209', 'مراجعة عروض شركات الدعاية والتسويق لاختيار وكالة مناسبة لتصوير مقاطع الفيديو القصيرة والمنشورات الترويجية لانطلاق فور بي', 'التسويق والدعاية', 'عالية', 'جاري', 'mkt-mohsen', 'محمد محسن، فهد، موفق، م/ سامح، عمرو', '["mkt-mohsen","investor-abu-khaled","ops-mowaffaq","eng-sameh","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-209', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-211', 'default-company', 'REG-211', 'REG-211', 'اجتماع يوم السبت الحادية عشرة والنصف صباحاً مع موفق وعمرو لمتابعة الجاهزية الميدانية لتطبيق فور بي وحالات الكباتن', 'تطبيق 4B الموحد — تشغيل', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو، م/ سامح، أحمد عبيد', '["ops-mowaffaq","eng-emad","ops-amr","eng-sameh","eng-obeid"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-211', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-213', 'default-company', 'REG-213', 'REG-213', 'نزول وسط البلد يوم السبت من الواحدة إلى الثانية والنصف ظهراً لشراء أربعة إلى خمسة أجهزة كمبيوتر وخادم إضافي أو ملحقات', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح، عماد', '["eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-213', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-218', 'default-company', 'REG-218', 'REG-218', 'تجهيز الملف القانوني الثالث للمحامي الخاص بتوثيق عقود الموظفين وإقرارات السرية وعدم الإفصاح وحماية البيانات', 'الشؤون القانونية والتراخيص', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، محمد مصطفى، م/ سامح', '["usr-sa-admin","lawyer-mostafa","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-218', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-219', 'default-company', 'REG-219', 'REG-219', 'تجهيز الملف القانوني الرابع للمحامي الخاص بتسجيل العلامات التجارية والملكية الفكرية للتطبيقات الثلاثة والكيان التابع', 'الشؤون القانونية والتراخيص', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، محمد مصطفى، م/ سامح، فهد', '["usr-sa-admin","lawyer-mostafa","eng-sameh","investor-abu-khaled"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-219', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-240', 'default-company', 'REG-240', 'REG-240', 'تسجيل خطط اشتراكات أساطيل ووكالات خارجية ضمن سجل الاشتراكات التجريبي مثل دلتا فليت والصعيد والإسكندرية والنيل إكسبرس', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو، م/ سامح', '["ops-mowaffaq","eng-emad","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-240', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-286', 'default-company', 'REG-286', 'REG-286', 'الجلسة التحضيرية لحصر كافة المبالغ المدفوعة لشركة قيمة تك ومقارنتها بنسبة الإنجاز الفعلي على أرض الواقع', 'الشؤون القانونية والتراخيص', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، محمد مصطفى، م/ سامح', '["usr-sa-admin","lawyer-mostafa","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-286', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-287', 'default-company', 'REG-287', 'REG-287', 'جرد المهام البرمجية غير المكتملة وتصنيفها بين مهام تعاقدية أساسية ومهام إضافية مستحدثة خارج العقد', 'الشؤون القانونية والتراخيص', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، محمد مصطفى، م/ سامح', '["usr-sa-admin","lawyer-mostafa","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-287', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-303', 'default-company', 'REG-303', 'REG-303', 'التعاقد التجريبي مع متاجر إلكترونية ومخازن لتجربة رحلات داره وتوصيل الطرود داخل القاهرة الكبرى', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-303', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-310', 'default-company', 'REG-310', 'REG-310', 'تزويد غرفة السيرفرات بطفاية حريق غازية آمنة للإلكترونيات وأجهزة استشعار دخان وحرارة متصلة بالتنبيهات', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح، عماد', '["usr-sa-admin","investor-abu-khaled","eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-310', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-311', 'default-company', 'REG-311', 'REG-311', 'وضع نظام وصول مقيد لغرفة السيرفرات يقتصر على القيادة الهندسية فقط مع تسجيل حركة الدخول بالكاميرا', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح، عماد', '["usr-sa-admin","investor-abu-khaled","eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-311', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-312', 'default-company', 'REG-312', 'REG-312', 'تجهيز لوحة مفاتيح وشاشة مخصصة داخل غرفة السيرفرات أو على عربة صيانة للتدخل المباشر عند الأعطال الشبكية', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، عماد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-312', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-313', 'default-company', 'REG-313', 'REG-313', 'إعداد مخطط عناوين الشبكة الداخلية وتوثيق توزيعها لكل جهاز وطابعة وكاميرا وسيرفر في سجل سري محمي', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح، عماد', '["usr-sa-admin","investor-abu-khaled","eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-313', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-318', 'default-company', 'REG-318', 'REG-318', 'توزيع وتوصيل سماعات الرأس الاحترافية العازلة للضوضاء لموظفي خدمة العملاء الخمسة لتحسين نقاء المكالمات', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح، عماد، موفق، عمرو', '["usr-sa-admin","investor-abu-khaled","eng-sameh","eng-emad","ops-mowaffaq","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-318', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-319', 'default-company', 'REG-319', 'REG-319', 'تجربة جودة الصوت في نظام السنترال واختبار سيناريو تحويل المكالمات بين المكاتب والانتظار والتسجيل التلقائي', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، عماد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-319', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-320', 'default-company', 'REG-320', 'REG-320', 'إضافة ميزة ربط المكالمة الواردة بفتح بطاقة ملف الراكب أو الكابتن تلقائياً على شاشة موظف خدمة العملاء مستقبلاً', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، عماد، م/ سامح، عمرو', '["usr-sa-admin","investor-abu-khaled","eng-emad","eng-sameh","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-320', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-325', 'default-company', 'REG-325', 'REG-325', 'إعداد سياسة الخصوصية وشروط الاستخدام القانونية لكل تطبيق بلغة عربية وإنجليزية سليمة قبل النشر النهائي على المتاجر', 'الشؤون القانونية والتراخيص', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، محمد مصطفى، فهد، م/ سامح، عمرو، موفق، هاني', '["usr-sa-admin","lawyer-mostafa","investor-abu-khaled","eng-sameh","ops-amr","ops-mowaffaq","admin-hany"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-325', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-326', 'default-company', 'REG-326', 'REG-326', 'مراجعة موافقات التصوير والإعلانات واللوحات الخارجية لمقر المعادي وتراخيص الحي ومزاولة النشاط', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، محمد مصطفى، محمد محسن، فهد، عمرو', '["ops-mowaffaq","eng-emad","lawyer-mostafa","mkt-mohsen","investor-abu-khaled","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-326', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-328', 'default-company', 'REG-328', 'REG-328', 'تحديد الميزانية التسويقية الافتتاحية لحملات جذب الكباتن الأوائل وحملات تعريف الركاب في مناطق المعادي والمهندسين والزمالك', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، فهد، عمرو', '["ops-mowaffaq","eng-emad","investor-abu-khaled","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-328', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-329', 'default-company', 'REG-329', 'REG-329', 'إنتاج سلسلة مقاطع قصيرة تركز على ميزة التفاوض والمزايدة العادلة وحماية الخصوصية مقارنة بالمنافسين', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، محمد محسن، موفق، عمرو، م/ سامح', '["usr-sa-admin","investor-abu-khaled","mkt-mohsen","ops-mowaffaq","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-329', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-330', 'default-company', 'REG-330', 'REG-330', 'تجهيز باقة ترحيبية للكباتن المنضمين خلال الشهر الأول تتضمن خصم عمولة أو صفر عمولة لفترة تجريبية محدودة', 'الإدارة المالية والفواتير', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، هاني، أشرف، فهد، موفق، عمرو، م/ سامح', '["usr-sa-admin","admin-hany","admin-ashraf","investor-abu-khaled","ops-mowaffaq","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-330', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-331', 'default-company', 'REG-331', 'REG-331', 'توحيد الهوية البصرية والشعارات والألوان على كافة الواجهات والمطبوعات وإيميلات الموظفين والسيارات المتعاقدة', 'التسويق والدعاية', 'عالية', 'جاري', 'mkt-mohsen', 'محمد محسن، فهد، موفق، عمرو، م/ سامح', '["mkt-mohsen","investor-abu-khaled","ops-mowaffaq","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-331', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-332', 'default-company', 'REG-332', 'REG-332', 'تدشين صفحات التواصل الاجتماعي الرسمية ومنصات الرد الآلي وتوجيهها لقسم خدمة العملاء بالمعادي', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، محمد محسن، المشرف العام، م/ سامح، عمرو', '["ops-mowaffaq","eng-emad","mkt-mohsen","usr-sa-admin","eng-sameh","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-332', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-341', 'default-company', 'REG-341', 'REG-341', 'مراجعة خطة نقل البيانات من الخادم الحالي أو بيئة الاختبار إلى خوادم المصرية للاتصالات دون فقدان بيانات المستخدمين', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-emad', 'عماد، م/ سامح، عمرو، موفق', '["eng-emad","eng-sameh","ops-amr","ops-mowaffaq"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-341', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-353', 'default-company', 'REG-353', 'REG-353', 'حفظ وتنظيم كافة روابط فيجما الرسمية الثلاثة لتطبيق فور بي ووكالة وداره في مرجع هندسي موحد', 'مشاريع إضافية — المشرف العام', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، م/ سامح', '["usr-sa-admin","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-353', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-354', 'default-company', 'REG-354', 'REG-354', 'أرشفة كافة خطط التنفيذ وتقارير التدقيق والملفات المرجعية على السحابة والتأكد من عدم تسربها لأطراف خارجية', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح، عماد، المشرف العام، فهد', '["eng-sameh","eng-emad","usr-sa-admin","investor-abu-khaled"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-354', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-355', 'default-company', 'REG-355', 'REG-355', 'متابعة وتحديث ملف القوة العاملة والتعيينات وأرقام التواصل السريعة للقيادات والموظفين والموردين', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح، فهد، هاني، محمد مصطفى', '["eng-sameh","investor-abu-khaled","admin-hany","lawyer-mostafa"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-355', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-357', 'default-company', 'REG-357', 'REG-357', 'تجميع أسماء الموردين والشركاء الموثوقين مثل كيو تي إس وتكنو ستورز ورد لاين والمنشاوي والأصدقاء وإي سي كقائمة معتمدة', 'الإدارة المالية والفواتير', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، هاني، أشرف، عماد، م/ سامح', '["usr-sa-admin","admin-hany","admin-ashraf","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-357', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-362', 'default-company', 'REG-362', 'REG-362', 'سؤال جدول تسليم الكود المصدري لكل تطبيق بشكل مستقل أسبوعياً وليس دفعة واحدة بنهاية المدة لتفادي المفاجآت', 'المشاريع والخطط — الإدارة التنفيذية', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، عماد، م/ سامح، عمرو، موفق', '["usr-sa-admin","investor-abu-khaled","eng-emad","eng-sameh","ops-amr","ops-mowaffaq"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-362', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-365', 'default-company', 'REG-365', 'REG-365', 'سؤال مواعيد عمل فريق الكول سنتر وهل ستبدأ بوردية واحدة أم تغطية أربع وعشرين ساعة منذ اليوم الأول', 'المشاريع والخطط — الإدارة التنفيذية', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، موفق، عمرو، م/ سامح، عماد', '["usr-sa-admin","investor-abu-khaled","ops-mowaffaq","ops-amr","eng-sameh","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-365', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-371', 'default-company', 'REG-371', 'REG-371', 'جرد كافة القطع المشتراة بدون فواتير ضريبية ومتابعة استكمال مستنداتها الضريبية مع التجار', 'الإدارة المالية والفواتير', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، هاني، أشرف، محمد مصطفى، م/ سامح، موفق، عمرو', '["usr-sa-admin","admin-hany","admin-ashraf","lawyer-mostafa","eng-sameh","ops-mowaffaq","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-371', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-373', 'default-company', 'REG-373', 'REG-373', 'فحص شاشة تأكيد المسار ورسم الخط بين نقطة الانطلاق والوصول على الخريطة في تطبيق فور بي', 'تطبيق 4B الموحد — تشغيل', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو، م/ سامح', '["ops-mowaffaq","eng-emad","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-373', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-374', 'default-company', 'REG-374', 'REG-374', 'مراجعة شاشة مقارنة عروض الكباتن مع عرض المسافة والزمن المتوقع والتقييم ونوع السيارة والسعر بوضوح', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'ops-amr', 'عمرو، م/ سامح، موفق', '["ops-amr","eng-sameh","ops-mowaffaq"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-374', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-377', 'default-company', 'REG-377', 'REG-377', 'مطابقة الشاشات المنفذة فعلياً في النسخ التجريبية للتطبيقات مع الشاشات المعتمدة في فيجما لرصد أي اختصارات غير مصرح بها', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو، م/ سامح', '["ops-mowaffaq","eng-emad","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-377', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-378', 'default-company', 'REG-378', 'REG-378', 'خطة احتياطية لنقل واجهات المتابعة والأنظمة الإدارية إلى بيئة عمل مستقلة حال تعطل المستودعات الخارجية أو توقف الخدمة السحابية', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح، فهد، عماد', '["eng-sameh","investor-abu-khaled","eng-emad"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-378', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-398', 'default-company', 'REG-398', 'REG-398', 'فحص تكامل الحسابات المالية للمشروع داخل دفتر الأستاذ الإلكتروني ومطابقته التامة مع تقارير كشف الحساب البنكي', 'تطبيق 4B الموحد — تشغيل', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو، م/ سامح', '["ops-mowaffaq","eng-emad","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-398', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-399', 'default-company', 'REG-399', 'REG-399', 'تحديد متطلبات تسليم المرحلة الأولى بفحص قواعد البيانات وبيئة التشغيل المحلية دون الاعتماد على خوادم المطور الخاصة', 'تطبيق 4B الموحد — تشغيل', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو، م/ سامح، فهد', '["ops-mowaffaq","eng-emad","ops-amr","eng-sameh","investor-abu-khaled"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-399', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-405', 'default-company', 'REG-405', 'REG-405', 'استكمال برمجة الشاشات الثلاثين بالمائة المتبقية من تطبيق داره ومطابقتها مع دليل التصميم المعتمد', 'المشاريع والخطط — الإدارة التنفيذية', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-405', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-431', 'default-company', 'REG-431', 'REG-431', 'إطلاق برنامج سفراء من الكباتن الأوائل لجلب كباتن جدد مقابل مكافآت ترشيح مدروسة في فترة الانتشار الأولى', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، موفق، عمرو، م/ سامح', '["usr-sa-admin","investor-abu-khaled","ops-mowaffaq","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-431', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-reg-432', 'default-company', 'REG-432', 'REG-432', 'دراسة إضافة خدمات اشتراكات للمدارس والشركات لتوصيل الموظفين والطلاب بباقات شهرية ثابتة عبر أسطول فور بي', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، موفق، عمرو، م/ سامح', '["usr-sa-admin","investor-abu-khaled","ops-mowaffaq","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: REG-432', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-jt-020', 'default-company', 'JT-020', 'JT-020', 'تثبيت نظام Ubuntu Server 24.04 LTS على سيرفر Dell R640', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، م/ سامح', '["ops-mowaffaq","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: JT-020', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-jt-052', 'default-company', 'JT-052', 'JT-052', 'مراجعة خوارزمية التسعير الديناميكي (Surge Pricing) والمسافات', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح، فهد، أحمد عبيد، عمرو', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh","investor-abu-khaled","eng-obeid","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: JT-052', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-jt-098', 'default-company', 'JT-098', 'JT-098', 'إنشاء مشروع سوبابيز الجديد المخصص لمنظومة مشاوير', 'المشاريع والخطط — الإدارة التنفيذية', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: JT-098', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-jt-099', 'default-company', 'JT-099', 'JT-099', 'ربط حساب سوبابيز بحساب GitHub للنشر التلقائي', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-sameh', 'م/ سامح', '["eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: JT-099', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-jt-104', 'default-company', 'JT-104', 'JT-104', 'فحص خط الفايبر المباشر لبرنامج 4B والتأكد من زمن التأخير < 5ms', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: JT-104', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-009', 'default-company', 'Q26-009', 'Q26-009', '[Q26-009] هل يلتزم المطورون بفصل ثلاث بيئات مستقلة تماماً (Staging / Beta / Production) على سحابة WE قبل منتصف ديسمبر؟', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-009', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-011', 'default-company', 'Q26-011', 'Q26-011', '[Q26-011] آلية إرسال بيانات الرحلات الحية والسائقين لبوابة LTRA حال طلب الربط الفوري أثناء التفتيش القانوني:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-011', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-022', 'default-company', 'Q26-022', 'Q26-022', '[Q26-022] آلية التعاقد المبدئي مع شركات السياحة والفنادق (أولوية متابعة سامح ياسين مع كريم — قرار q-035) وحصر ملاحظات Figma الـ 8:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح، فهد', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh","investor-abu-khaled"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-022', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-023', 'default-company', 'Q26-023', 'Q26-023', '[Q26-023] مزود الربط البرمجي لحجوزات الطيران الداخلي (GDS / API مثل Amadeus أو بديل محلي) ضمن نطاق DARO المعتمد:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح، فهد', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh","investor-abu-khaled"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-023', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-024', 'default-company', 'Q26-024', 'Q26-024', '[Q26-024] إلزام المطورين بفصل قواعد البيانات ولوحات الإدارة ومستودعات Git بين التطبيقات الثلاثة (4B، WIKALA، DARO) مع وحدة هيكلة داخلية موحدة لتطبيق 4B:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-024', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-034', 'default-company', 'Q26-034', 'Q26-034', '[Q26-034] توثيق شرائح الموبايل الـ 3 وشريحة الـ OTP داخل جدول الاتصالات (المالك، المزود، الباقة، تاريخ التجديد) لمنع انقطاع التحقق الثنائي:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-034', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-054', 'default-company', 'Q26-054', 'Q26-054', '[Q26-054] الحد الأقصى لميزانية الحملات الإعلانية الممولة لتطبيق 4B خلال ديسمبر 2026 ويناير 2027 (منفصلة عن عقد الـ 45,000 ج.م — قرار q-028):', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، فهد، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-054', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-055', 'default-company', 'Q26-055', 'Q26-055', '[Q26-055] متابعة كشف الحساب النهائي لشركة قيمة تك ومبلغ الضمان المحتجز حتى استقرار تطبيق 4B بالمتاجر مدة 30–60 يوماً:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-055', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-056', 'default-company', 'Q26-056', 'Q26-056', '[Q26-056] سقف العهدة النقدية الشهرية للمقر وآلية إغلاقها بالمستندات وإشعارات الاستلام الإلكترونية:', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، فهد، م/ سامح، هاني', '["ops-mowaffaq","eng-emad","investor-abu-khaled","eng-sameh","admin-hany"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-056', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-060', 'default-company', 'Q26-060', 'Q26-060', '[Q26-060] الهيكل التعاقدي المالي المقترح عند تحصيل حجوزات السياح عبر DARO وتوريد حصة الفنادق وشركات السياحة:', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-060', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-062', 'default-company', 'Q26-062', 'Q26-062', '[Q26-062] تحديد الباقة الابتدائية لرسائل الـ OTP مع BroadNet وآلية الشحن المسبق (Prepaid Credit) حتى لا يتوقف تسجيل العملاء:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح، عمرو', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-062', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-064', 'default-company', 'Q26-064', 'Q26-064', '[Q26-064] تحديد سقف الإنفاق الشهري لكوبونات الركاب ومكافآت الترحيب بالكباتن الأوائل (قرار q-032) وتوزيع تكلفتها:', 'الإدارة المالية والفواتير', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، هاني، أشرف، فهد، عمرو، م/ سامح، موفق', '["usr-sa-admin","admin-hany","admin-ashraf","investor-abu-khaled","ops-amr","eng-sameh","ops-mowaffaq"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-064', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-066', 'default-company', 'Q26-066', 'Q26-066', '[Q26-066] تصنيف مستندات المدير المالي (ملفات Word/Excel/PDF المرفوعة) وربطها بمشاريع 4B وWIKALA وDARO في مكتبة المستندات:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-066', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-074', 'default-company', 'Q26-074', 'Q26-074', '[Q26-074] نظراً لعدم وجود موظف QA مخصص حالياً في المقر، من يتولى اختبار النسخ المسلمة من قيمة تك وتوقيع محاضر القبول (قرار q-036)؟', 'تطبيق 4B الموحد — تشغيل', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، عمرو، م/ سامح', '["ops-mowaffaq","eng-emad","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-074', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-075', 'default-company', 'Q26-075', 'Q26-075', '[Q26-075] تحديد الموعد النهائي لتوقيع اتفاقيات عدم الإفصاح (NDA) للموظفين الحاليين وفريق الدعاية والمطورين المتعاملين مع الكود وبيانات العملاء:', 'خدمة العملاء والكول سنتر', 'عالية', 'جاري', 'eng-emad', 'عماد، بسام، محمد مصطفى، م/ سامح', '["eng-emad","support-team-5","lawyer-mostafa","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-075', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-076', 'default-company', 'Q26-076', 'Q26-076', '[Q26-076] الوضع النهائي لتحديث نشاط السجل التجاري ليشمل كافة أنشطة التطبيقات الثلاثة (النقل الذكي، التجارة الإلكترونية، والخدمات السياحية):', 'الشؤون القانونية والتراخيص', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، محمد مصطفى، فهد، م/ سامح', '["usr-sa-admin","lawyer-mostafa","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-076', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-079', 'default-company', 'Q26-079', 'Q26-079', '[Q26-079] جاهزية الأصول التسويقية النهائية لتطبيق 4B (لوجو المتاجر، لقطات الشاشات، فيديو تعريفي للكابتن والعميل، ومحتوى السوشيال ميديا):', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، فهد، م/ سامح، محمد محسن', '["usr-sa-admin","eng-emad","ops-mowaffaq","investor-abu-khaled","eng-sameh","mkt-mohsen"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-079', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-080', 'default-company', 'Q26-080', 'Q26-080', '[Q26-080] اعتماد خطة إدخال البيانات الحقيقية المجمعة أول الشهر في الـ CRM (الهواتف، تواريخ الاستحقاق، الحسابات البنكية، العُهد):', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، م/ سامح', '["usr-sa-admin","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-080', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-081', 'default-company', 'Q26-081', 'Q26-081', '[Q26-081] التوقيت المقترح لدمج الجداول المتداخلة تاريخياً في قاعدة البيانات (مثل hardware_inventory داخل hardware_assets وmeshawir_domains داخل domains):', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-081', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-083', 'default-company', 'Q26-083', 'Q26-083', '[Q26-083] خطة التدريب السريع للفريق في مقر المعادي على استخدام الـ CRM الجديد، والسنترال، وإجراءات الموافقات المالية:', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، م/ سامح', '["ops-mowaffaq","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-083', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-q26-084', 'default-company', 'Q26-084', 'Q26-084', '[Q26-084] من يملك صلاحية استعادة القيم القديمة من سجل التغييرات (audit_log) وتأكيد حالات التصفير الصريح للبيانات؟', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، م/ سامح', '["ops-mowaffaq","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: Q26-084', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-dec-dec-009', 'default-company', 'DEC-dec-009', 'DEC-dec-009', '[q-009] حالة حسابات المتاجر (Apple Developer / Google Play) واستخراج رقم D-U-N-S:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: DEC-dec-009', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-dec-dec-010', 'default-company', 'DEC-dec-010', 'DEC-dec-010', '[q-010] الموافقات التنظيمية والربط التقني مع بوابة LTRA للنقل البري الذكي:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: DEC-dec-010', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-dec-dec-013', 'default-company', 'DEC-dec-013', 'DEC-dec-013', '[q-013] اختبار الضغط (Load Testing) والنسخ الاحتياطي لقاعدة PostgreSQL + PostGIS لتطبيق 4B:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، فهد، م/ سامح، عمرو', '["usr-sa-admin","eng-emad","ops-mowaffaq","investor-abu-khaled","eng-sameh","ops-amr"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: DEC-dec-013', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-dec-dec-014', 'default-company', 'DEC-dec-014', 'DEC-dec-014', '[q-014] سقف الميزانية الشهري لخرائط Google Maps Platform في التجارب والإطلاق:', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، عمرو، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","ops-amr","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: DEC-dec-014', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-dec-dec-019', 'default-company', 'DEC-dec-019', 'DEC-dec-019', '[q-019] تراخيص أنظمة التشغيل وبرامج العمل والحماية (Windows / Office / Antivirus) على أجهزة المقر:', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، م/ سامح', '["ops-mowaffaq","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: DEC-dec-019', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-dec-dec-027', 'default-company', 'DEC-dec-027', 'DEC-dec-027', '[q-027] وسيلة الدفع المعتمدة للاشتراكات الدولية (Apple / Google / Supabase / BroadNet / Zoho):', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، م/ سامح', '["ops-mowaffaq","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: DEC-dec-027', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-dec-dec-033', 'default-company', 'DEC-dec-033', 'DEC-dec-033', '[q-033] إدارة ملفات ومستندات الإدارة المالية (Word/Excel/PDF) وأرشيف عقود الشركة في الـ CRM:', 'الإدارة المالية والفواتير', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، هاني، أشرف، م/ سامح', '["usr-sa-admin","admin-hany","admin-ashraf","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: DEC-dec-033', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-dec-dec-034', 'default-company', 'DEC-dec-034', 'DEC-dec-034', '[q-034] نطاق الحسم المستقبلي لتطبيق WIKALA (وكالة — المؤجل لما بعد استقرار 4B):', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: DEC-dec-034', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-dec-dec-035', 'default-company', 'DEC-dec-035', 'DEC-dec-035', '[q-035] نطاق الحسم المستقبلي لتطبيق DARO (دارو — سوبر آب الزوار والسياح المؤجل):', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: DEC-dec-035', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-ver-04', 'default-company', 'VER-04', 'VER-04', '[تحقق] الجرد الفعلي للأصول الرقمية الـ 12 (GitHub، السيرفرات، النطاقات، المتاجر، Keystore)', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: VER-04', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-ver-13', 'default-company', 'VER-13', 'VER-13', '[تحقق] اعتماد الاسم الرسمي وشكل العقد والأسعار لمنظومة كوبونات الشركات B2B', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، فهد، محمد مصطفى، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","investor-abu-khaled","lawyer-mostafa","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: VER-13', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-ver-14', 'default-company', 'VER-14', 'VER-14', '[تحقق] التحقق من موقف التعاقد النهائي مع لامبادا / أوشن فودز (100 ألف / 1,000 كوبون)', 'الإدارة المالية والفواتير', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، هاني، أشرف، م/ سامح، محمد مصطفى', '["usr-sa-admin","admin-hany","admin-ashraf","eng-sameh","lawyer-mostafa"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: VER-14', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-ver-18', 'default-company', 'VER-18', 'VER-18', '[تحقق] تنفيذ شراء Static Public IP من مزود الخدمة وتفعيله على WAN1 في TP-Link ER8411', 'حوكمة وتعريف الشركة', 'عالية', 'جاري', 'eng-emad', 'عماد، موفق، م/ سامح', '["eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: VER-18', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-conf-02', 'default-company', 'CONF-02', 'CONF-02', '[تضارب] عدد كاميرات المراقبة الصوتية (Mic) داخل مقر المعادي', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: CONF-02', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-conf-04', 'default-company', 'CONF-04', 'CONF-04', '[تضارب] IP إدارة السنترال Grandstream 604A وموديل العِدد المكتبية', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: CONF-04', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-exec-04', 'default-company', 'EXEC-04', 'EXEC-04', '[مهمة] شراء UPS 1500VA وتكييف 24/7 لغرفة السيرفرات + طفاية حريق غازية + 5 أجهزة Dell إضافية للكول سنتر', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، عماد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: EXEC-04', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-exec-09', 'default-company', 'EXEC-09', 'EXEC-09', '[مهمة] معالجة ملاحظات Figma الـ 8 في تطبيق دارو للزوار والسياح وطيران مصر الداخلي بعد استلام وتشغيل 4B', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: EXEC-09', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-exec-10', 'default-company', 'EXEC-10', 'EXEC-10', '[مهمة] استلام السورس كود وKeystore لسوق وكالة الإلكتروني (بيع/مزاد/مقايضة) وحسم العمولات والضمان بعد 4B', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: EXEC-10', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-exec-14', 'default-company', 'EXEC-14', 'EXEC-14', '[مهمة] إدخال حساب الإيميل بتاع المطور على بعض البلاتفورم اللي تخص وكالة أو دارو', 'مشاريع إضافية — المشرف العام', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، م/ سامح', '["usr-sa-admin","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: EXEC-14', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-inq-01', 'default-company', 'INQ-01', 'INQ-01', '[استفسار] حسم عنوان الشبكة الخارجي للعمل عن بُعد (Static Public IP vs DDNS) لـ ER8411 وGrandstream Wave؟', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، م/ سامح', '["ops-mowaffaq","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: INQ-01', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-inq-07', 'default-company', 'INQ-07', 'INQ-07', '[استفسار] حسم تعارض الميزات والحسابات المشتركة بين 4B وWIKALA (Agora / OpenAI / Vision / Twilio)؟', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: INQ-07', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-inq-08', 'default-company', 'INQ-08', 'INQ-08', '[استفسار] حسم خطة WhatsApp Business API وعدد خطوط الموبايل وبطاقة فيزا الاشتراكات (12–15 موقعاً)؟', 'البنية التحتية ومقر المعادي', 'عالية', 'جاري', 'ops-mowaffaq', 'موفق، عماد، م/ سامح', '["ops-mowaffaq","eng-emad","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', FALSE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: INQ-08', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-inq-09', 'default-company', 'INQ-09', 'INQ-09', '[استفسار] اعتماد فحص اختراق APK بأداة MobSF قبل التجارب الحية وتحديد خط السنترال والطاقة؟', 'تطبيق 4B الموحد — تقني', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، عماد، موفق، م/ سامح', '["usr-sa-admin","eng-emad","ops-mowaffaq","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: INQ-09', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();
INSERT INTO public.task_assignments (
  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date
) VALUES (
  'tsk-arc-04', 'default-company', 'ARC-04', 'ARC-04', '[مؤرشف] بنود وأسئلة خارج نطاق الشركة الحالي (مشاريع وأنشطة غير معتمدة أو مفصولة تماماً عن CRM الشركة).', 'أفكار ومواضيع نقاش', 'عالية', 'جاري', 'usr-sa-admin', 'المشرف العام، فهد، م/ سامح', '["usr-sa-admin","investor-abu-khaled","eng-sameh"]'::jsonb, 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)', TRUE, 'مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: ARC-04', '[]'::jsonb, NULL, '2026-12-22'
) ON CONFLICT (id) DO UPDATE SET
  task_title = EXCLUDED.task_title,
  category = EXCLUDED.category,
  priority = EXCLUDED.priority,
  status = EXCLUDED.status,
  assignee_user_id = EXCLUDED.assignee_user_id,
  assignee_name = EXCLUDED.assignee_name,
  assignee_user_ids = EXCLUDED.assignee_user_ids,
  notification_note = EXCLUDED.notification_note,
  checklist_items = EXCLUDED.checklist_items,
  start_date = EXCLUDED.start_date,
  due_date = EXCLUDED.due_date,
  updated_at = NOW();

-- ----------------------------------------------------------------------------
-- 4. COMPANY APPROVED RECORDS (81 VERIFIED FACTS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_approved_records (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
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
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-rec-4b-unified', 'default-company', 'apps', 'توحيد تطبيق 4B كمنصة وتطبيق واحد', 'تم دمج نطاق تطبيق الركاب وتطبيق الكابتن في مشروع وتطبيق واحد باسم (تطبيق 4B الموحد)، ويشمل Add Stop و4 فئات مركبات و4B Prepaid Trips B2B.', '{"unifiedCode":"4B","singleApplicationModel":true}'::jsonb, NULL, NULL, 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-rec-identity', 'default-company', 'identity', 'الكيان القانوني والمقر الرئيسي للشركة', 'شركة مشاوير للمنصات الرقمية وخدمات النقل الذكي ذ.م.م | ب.ض: 757315518 | المقر: 1، 6056 مدينة المعراج - بجوار كارفور زهراء المعادي - البساتين - القاهرة (المساحة التشغيلية 25.91م × 20.94م)', '{"taxNumber":"757315518","commercialRegister":"662709268 (يحتاج مطابقة أصل السجل التجاري مقابل البطاقة الضريبية 757315518)","weAccount":"E6248558","broadnetClientRef":"219197"}'::jsonb, NULL, NULL, 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-rec-infra-hq', 'default-company', 'infrastructure', 'البنية التحتية ومقر المعادي وراك Perla 27U', 'TP-Link ER8411 Multi-WAN (WE ADSL + Vodafone 5G + Static Public IP + WireGuard) + Grandstream UCM6304A + Cisco 3850 48P + Dell R640 + 2x HP Z440 + 16 كاميرا Hikvision 5MP.', '{"rackUnits":27,"cameras":16,"staticIpDecision":true}'::jsonb, NULL, NULL, 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-rec-finance-rent', 'default-company', 'finance', 'الالتزام المالي الثابت: إيجارات المقر والفواتير المقيدة', 'إيجار مقر المعادي من 02/2026 حتى 12/2026 بواقع 50,000 ج.م شهرياً (550,000 ج.م) + تسجيل كافة الفواتير كما هي في سجل المالية (بما فيها فاتورة ديجيتال دريمز 59,625 ج.م وفاتورة WE Data 151,004.97 ج.م وفواتير QTS ورد لاين وتكنو وبرودنت وطيبة).', '{"monthlyRentEgp":50000,"monthsRecorded":11,"invoicesCount":24}'::jsonb, NULL, NULL, 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-rec-legal-ltra', 'default-company', 'legal', 'الإطار القانوني والتنظيمي (LTRA + CompreFace + قيمة تك)', 'ملف ترخيص النقل الذكي LTRA (قانون 87/2018 وقرار 2180/2019)، استضافة صور التحقق CompreFace داخل مصر لمدة 1–3 أسابيع بدون نسخ طويل الأمد، وإلزام قيمة تك بشروط التسليم (Git Commit + Clean Build + أمان + محضر استلام).', '{"ltraRef":"1422/2026","compreFaceRetentionWeeks":"1-3"}'::jsonb, NULL, NULL, 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-rec-paused-apps', 'default-company', 'apps', 'الموقف المعتمد لمنصتي DARO و WIKALA', 'تم استلام لوحات التحكم (Dashboard) للمراجعة فقط ولم تصل ملفات APK بعد؛ تظل المنصتان تحت الإشراف المباشر للمشرف العام ومؤجلتين مؤقتاً لحين استلام وتشغيل 4B الموحد.', '{"daroStatus":"paused_superadmin","wikalaStatus":"paused_superadmin"}'::jsonb, NULL, NULL, 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-rec-integrations', 'default-company', 'partners', 'حسابات ومزودو الخدمات الخارجيون المعتمدون', 'WE Cloud & Fiber (E6248558) · BroadNet SMS (Client #219197 · 20k SMS) · Fawry Enterprise · Google Cloud & Maps · Cloudinary · Zoho Mail · EC Host1 (mashawer.com.eg) · GitHub (mashweer).', '{"providersCount":20}'::jsonb, NULL, NULL, 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-001', 'default-company', 'governance', 'أبو خالد هو المالك الاستراتيجي وصاحب الشركة كلها والمستثمر الرئيسي لكافة مشروعات المنظومة', 'المشاريع والخطط — الإدارة التنفيذية · [مرجع: REG-001]', '{"itemRef":"REG-001","section":"governance","originalCategory":"القيادة العليا","originalKind":"معلومة تأسيسية","approvedFromQuestionBank":true}'::jsonb, 'REG-001', 'REG-001', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-002', 'default-company', 'governance', 'م/ عماد يشغل دور المستشار التقني الأول والخبير الاستراتيجي لمدة ثلاثة أشهر لتأسيس المقر والربط الحكومي والسحابي', 'البنية التحتية ومقر المعادي · [مرجع: REG-002]', '{"itemRef":"REG-002","section":"governance","originalCategory":"القيادة العليا","originalKind":"معلومة قيادية","approvedFromQuestionBank":true}'::jsonb, 'REG-002', 'REG-002', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-003', 'default-company', 'governance', 'م/ سامح يتولى رئاسة قطاع التكنولوجيا والاتصالات والقيادة الهندسية والميدانية اليومية لكافة المحاور', 'المتابعة الميدانية والتشغيل · [مرجع: REG-003]', '{"itemRef":"REG-003","section":"governance","originalCategory":"القيادة العليا","originalKind":"معلومة قيادية","approvedFromQuestionBank":true}'::jsonb, 'REG-003', 'REG-003', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-005', 'default-company', 'finance', 'الأستاذ هاني يتولى الإدارة المالية وحسابات البنوك وبوابة فوري وتسويات الكباتن والمتابعة الحصرية لمطعم العجوزة', 'الإدارة المالية والفواتير · [مرجع: REG-005]', '{"itemRef":"REG-005","section":"finance","originalCategory":"القيادة العليا","originalKind":"معلومة قيادية","approvedFromQuestionBank":true}'::jsonb, 'REG-005', 'REG-005', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-007', 'default-company', 'apps', 'قيادة غرفة عمليات النقل الذكي لتطبيق فور بي بواسطة عمرو وموفق بخبرة تتجاوز عشر سنوات من شركات أوبر وكريم', 'تطبيق 4B الموحد — تشغيل · [مرجع: REG-007]', '{"itemRef":"REG-007","section":"apps","originalCategory":"القيادة العليا","originalKind":"معلومة قيادية","approvedFromQuestionBank":true}'::jsonb, 'REG-007', 'REG-007', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-011', 'default-company', 'governance', 'المهندس أحمد عبيد يعمل كمساعد تقني ومهندس برمجيات بخبرة خمس سنوات للمتابعة الفنية والدعم الهندسي المباشر', 'حوكمة وتعريف الشركة · [مرجع: REG-011]', '{"itemRef":"REG-011","section":"governance","originalCategory":"القيادة العليا","originalKind":"معلومة فريق","approvedFromQuestionBank":true}'::jsonb, 'REG-011', 'REG-011', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-012', 'default-company', 'legal', 'المهندس محمد مصطفى المستشار القانوني والمحامي المسؤول عن ملفات التراخيص والنزاعات والعقود والشركات', 'الشؤون القانونية والتراخيص · [مرجع: REG-012]', '{"itemRef":"REG-012","section":"legal","originalCategory":"القيادة العليا","originalKind":"معلومة قانونية","approvedFromQuestionBank":true}'::jsonb, 'REG-012', 'REG-012', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-014', 'default-company', 'governance', 'فريق خدمة العملاء والكول سنتر المكون من خمسة موظفين للرد على الركاب والكباتن ومتابعة الرحلات', 'خدمة العملاء والكول سنتر · [مرجع: REG-014]', '{"itemRef":"REG-014","section":"governance","originalCategory":"القيادة العليا","originalKind":"معلومة فريق","approvedFromQuestionBank":true}'::jsonb, 'REG-014', 'REG-014', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-015', 'default-company', 'apps', 'تعيين محلل بيانات وتقارير متخصص لاستخراج الخرائط الحرارية ومعدلات الإكمال والقبول يومياً', 'تطبيق 4B الموحد — تقني · [مرجع: REG-015]', '{"itemRef":"REG-015","section":"apps","originalCategory":"القيادة العليا","originalKind":"معلومة فريق","approvedFromQuestionBank":true}'::jsonb, 'REG-015', 'REG-015', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-022', 'default-company', 'governance', 'الهدف الأول للشركة التابعة وهو فصل المخاطر القانونية والمالية وحماية الأصول والبرمجيات من أي نزاعات', 'أفكار ومواضيع نقاش · [مرجع: REG-022]', '{"itemRef":"REG-022","section":"governance","originalCategory":"الشركة التابعة","originalKind":"قرار ومقترح","approvedFromQuestionBank":true}'::jsonb, 'REG-022', 'REG-022', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-023', 'default-company', 'governance', 'الهدف الثاني للشركة التابعة وهو بناء ذراع تطوير برمجي داخلي يغني المجموعة عن الاعتماد الكلي على المطورين الخارجيين', 'أفكار ومواضيع نقاش · [مرجع: REG-023]', '{"itemRef":"REG-023","section":"governance","originalCategory":"الشركة التابعة","originalKind":"فكرة مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-023', 'REG-023', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-024', 'default-company', 'governance', 'الهدف الثالث للشركة التابعة وهو تقديم خدمات التحول الرقمي والاستشارات الهندسية والأمن السيبراني للسوق المصري والإقليمي', 'أفكار ومواضيع نقاش · [مرجع: REG-024]', '{"itemRef":"REG-024","section":"governance","originalCategory":"الشركة التابعة","originalKind":"فكرة مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-024', 'REG-024', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-026', 'default-company', 'governance', 'الهدف الخامس للشركة التابعة وهو احتضان الملكية الفكرية وبراءات الاختراع والتطبيقات البرمجية عبر هيئة تنمية صناعة تكنولوجيا المعلومات', 'أفكار ومواضيع نقاش · [مرجع: REG-026]', '{"itemRef":"REG-026","section":"governance","originalCategory":"الشركة التابعة","originalKind":"فكرة مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-026', 'REG-026', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-027', 'default-company', 'governance', 'الهدف السادس للشركة التابعة وهو تعظيم الأرباح عبر تصدير البرمجيات وفتح أسواق في الخليج وأوروبا ولندن', 'أفكار ومواضيع نقاش · [مرجع: REG-027]', '{"itemRef":"REG-027","section":"governance","originalCategory":"الشركة التابعة","originalKind":"فكرة مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-027', 'REG-027', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-029', 'default-company', 'governance', 'الهدف الثامن للشركة التابعة وهو توحيد منظومة التوريدات الأجهزة والشبكات والكاميرات للمجموعة والمشروعات الجانبية', 'أفكار ومواضيع نقاش · [مرجع: REG-029]', '{"itemRef":"REG-029","section":"governance","originalCategory":"الشركة التابعة","originalKind":"فكرة مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-029', 'REG-029', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-031', 'default-company', 'governance', 'الهدف العاشر للشركة التابعة وهو تأسيس مظلة استثمارية مرنة تجذب مستثمرين وشركاء استراتيجيين مستقبلاً دون تفتيت الشركة الأم', 'أفكار ومواضيع نقاش · [مرجع: REG-031]', '{"itemRef":"REG-031","section":"governance","originalCategory":"الشركة التابعة","originalKind":"فكرة مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-031', 'REG-031', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-033', 'default-company', 'governance', 'تطبيق فور بي للركاب يمثل البرنامج الأول الرئيسي والمستهدف للإطلاق التجريبي السريع في مصر', 'المشاريع والخطط — الإدارة التنفيذية · [مرجع: REG-033]', '{"itemRef":"REG-033","section":"governance","originalCategory":"تطبيق فور بي للركاب","originalKind":"معلومة مشروع","approvedFromQuestionBank":true}'::jsonb, 'REG-033', 'REG-033', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-039', 'default-company', 'governance', 'نظام المزايدة الحية الذي يتيح للراكب اقتراح أجرة مبدئية واستقبال عروض مضادة من الكباتن القريبين', 'البنية التحتية ومقر المعادي · [مرجع: REG-039]', '{"itemRef":"REG-039","section":"governance","originalCategory":"تطبيق فور بي للركاب","originalKind":"معلومة منتج","approvedFromQuestionBank":true}'::jsonb, 'REG-039', 'REG-039', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-050', 'default-company', 'governance', 'اختبار سيناريوهات الرحلات الميدانية الكاملة عبر فريق التشغيل ومطابقة الحجز والقبول والخصم النقدي والإلكتروني', 'حوكمة وتعريف الشركة · [مرجع: REG-050]', '{"itemRef":"REG-050","section":"governance","originalCategory":"تطبيق فور بي للركاب","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-050', 'REG-050', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-060', 'default-company', 'apps', 'توثيق آلية استقبال بلاغات الكباتن من خلال قسم الكول سنتر المخصص على أجهزة المكتب بالمعادي', 'تطبيق 4B الموحد — تشغيل · [مرجع: REG-060]', '{"itemRef":"REG-060","section":"apps","originalCategory":"تطبيق كابتن مشاوير","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-060', 'REG-060', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-061', 'default-company', 'governance', 'وجود تعاقد تطوير برمجي رئيسي مع شركة قيمة تك أو فاليوتيك لبناء وتطوير التطبيقات واللوحات الإدارية', 'حوكمة وتعريف الشركة · [مرجع: REG-061]', '{"itemRef":"REG-061","section":"governance","originalCategory":"شركة قيمة تك وخطة التنفيذ","originalKind":"معلومة تعاقدية","approvedFromQuestionBank":true}'::jsonb, 'REG-061', 'REG-061', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-070', 'default-company', 'finance', 'ربط صرف أي دفعة مالية جديدة لشركة قيمة تك باستلام الشفرة المصدرية القابلة للتشغيل محلياً بالكامل', 'الإدارة المالية والفواتير · [مرجع: REG-070]', '{"itemRef":"REG-070","section":"finance","originalCategory":"شركة قيمة تك وخطة التنفيذ","originalKind":"قرار حوكمة","approvedFromQuestionBank":true}'::jsonb, 'REG-070', 'REG-070', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-073', 'default-company', 'legal', 'دراسة الخيار القانوني بين توجيه إنذار رسمي على يد محضر لشركة قيمة تك أو توقيع ملحق تسوية وجدولة', 'الشؤون القانونية والتراخيص · [مرجع: REG-073]', '{"itemRef":"REG-073","section":"legal","originalCategory":"شركة قيمة تك وخطة التنفيذ","originalKind":"قرار قانوني","approvedFromQuestionBank":true}'::jsonb, 'REG-073', 'REG-073', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-075', 'default-company', 'governance', 'استلام حزمة تثبيت تطبيق وكالة التجريبية ومراجعتها مع تصميمات فيجما المكتملة بنسبة ثمانين في المائة', 'مشاريع إضافية — المشرف العام · [مرجع: REG-075]', '{"itemRef":"REG-075","section":"governance","originalCategory":"منظومة وكالة","originalKind":"مهمة فردية","approvedFromQuestionBank":true}'::jsonb, 'REG-075', 'REG-075', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-098', 'default-company', 'legal', 'استكمال إجراءات الامتثال لقانون النقل الذكي رقم سبعة وثمانين لسنة ألفين وثمانية عشر وقرار رئيس الوزراء ألفين ومائة وثمانين لسنة ألفين وتسعة عشر', 'الشؤون القانونية والتراخيص · [مرجع: REG-098]', '{"itemRef":"REG-098","section":"legal","originalCategory":"التراخيص والحوكمة الحكومية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-098', 'REG-098', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-100', 'default-company', 'governance', 'تفعيل ملف تسجيل التطبيقات والشفرة المصدرية في هيئة تنمية صناعة تكنولوجيا المعلومات لحماية الملكية الفكرية', 'حوكمة وتعريف الشركة · [مرجع: REG-100]', '{"itemRef":"REG-100","section":"governance","originalCategory":"التراخيص والحوكمة الحكومية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-100', 'REG-100', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-102', 'default-company', 'governance', 'متابعة استخراج وتحديث رقم الترقيم التجاري الدولي دانس المطلوب لإطلاق حسابات الشركة على متجري أبل وجوجل', 'حوكمة وتعريف الشركة · [مرجع: REG-102]', '{"itemRef":"REG-102","section":"governance","originalCategory":"التراخيص والحوكمة الحكومية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-102', 'REG-102', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-104', 'default-company', 'governance', 'تفعيل التوافق التنظيمي مع الجهاز القومي لتنظيم الاتصالات بشأن تسجيل النطاقات الرسمية وإثبات النشاط', 'حوكمة وتعريف الشركة · [مرجع: REG-104]', '{"itemRef":"REG-104","section":"governance","originalCategory":"التراخيص والحوكمة الحكومية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-104', 'REG-104', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-107', 'default-company', 'finance', 'استلام ومراجعة العرض المالي النهائي لاستضافة تطبيق فور بي السحابية وتأمينها بقيمة ثمانمائة وسبعة آلاف وأربعمائة وستة وتسعين جنيهاً سنوياً', 'الإدارة المالية والفواتير · [مرجع: REG-107]', '{"itemRef":"REG-107","section":"finance","originalCategory":"المصرية للاتصالات والاستضافة","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-107', 'REG-107', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-121', 'default-company', 'governance', 'التنسيق المستمر مع المهندس أحمد محرم والمهندس أحمد غريب في قطاع الأعمال بالشركة المصرية للاتصالات', 'حوكمة وتعريف الشركة · [مرجع: REG-121]', '{"itemRef":"REG-121","section":"governance","originalCategory":"المصرية للاتصالات والاستضافة","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-121', 'REG-121', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-124', 'default-company', 'governance', 'مراجعة تحديثات الرابع من أكتوبر بشأن اعتماد أوامر الشراء وتثبيت التوقيتات مع ممثلي المصرية للاتصالات', 'حوكمة وتعريف الشركة · [مرجع: REG-124]', '{"itemRef":"REG-124","section":"governance","originalCategory":"المصرية للاتصالات والاستضافة","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-124', 'REG-124', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-138', 'default-company', 'governance', 'تثبيت سلم ألمنيوم ست درجات وأربع كراسي راتان وطاولة استراحة لخدمة أعمال الصيانة الدورية والفريق بالمقر', 'البنية التحتية ومقر المعادي · [مرجع: REG-138]', '{"itemRef":"REG-138","section":"governance","originalCategory":"المخطط المعماري لمقر المعادي","originalKind":"معلومة مشتريات","approvedFromQuestionBank":true}'::jsonb, 'REG-138', 'REG-138', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-142', 'default-company', 'governance', 'استخدام جهاز محمول إتش بي زد بوك فايرفلاي أربعة عشر بمعالج كور آي سفن للإدارة الهندسية المتحركة للمهندس سامح', 'البنية التحتية ومقر المعادي · [مرجع: REG-142]', '{"itemRef":"REG-142","section":"governance","originalCategory":"عتاد غرفة السيرفرات والمقر","originalKind":"معلومة عتاد","approvedFromQuestionBank":true}'::jsonb, 'REG-142', 'REG-142', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-168', 'default-company', 'governance', 'مراقبة عمل كابلات الشبكة الممتدة بالسقف المعلق واختبار كافة المخارج الثمانية والأربعين قبل تسكين الموظفين', 'البنية التحتية ومقر المعادي · [مرجع: REG-168]', '{"itemRef":"REG-168","section":"governance","originalCategory":"البرمجيات المحلية والشبكات","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-168', 'REG-168', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-200', 'default-company', 'finance', 'تفعيل الإيميلات الخمسة المعتمدة للإدارة والدعم الفني والمعلومات والتشغيل والمالية وتوزيع كلمات المرور على أصحابها', 'الإدارة المالية والفواتير · [مرجع: REG-200]', '{"itemRef":"REG-200","section":"finance","originalCategory":"البريد الإلكتروني والنطاقات","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-200', 'REG-200', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-202', 'default-company', 'governance', 'تسجيل واعتماد حساب مشاوير على بوابة برودنت المصرية للرسائل النصية وتفعيله مبدئياً برصيد خمس وعشرين رسالة اختبار', 'حوكمة وتعريف الشركة · [مرجع: REG-202]', '{"itemRef":"REG-202","section":"governance","originalCategory":"مزودو الخدمات الخارجية","originalKind":"مهمة منفذة","approvedFromQuestionBank":true}'::jsonb, 'REG-202', 'REG-202', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-217', 'default-company', 'legal', 'تجهيز الملف القانوني الثاني للمحامي الخاص بملفات هيئة النقل البري وتوافق التراخيص مع القوانين السارية', 'الشؤون القانونية والتراخيص · [مرجع: REG-217]', '{"itemRef":"REG-217","section":"legal","originalCategory":"الأجندة والاجتماعات اليومية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-217', 'REG-217', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-265', 'default-company', 'governance', 'البند الرابع بالمتابعة وهو إعداد بروتوكول استلام وتسليم رسمي لكل جهاز كمبيوتر ومعدات عهدة موقعة من الموظفين', 'حوكمة وتعريف الشركة · [مرجع: REG-265]', '{"itemRef":"REG-265","section":"governance","originalCategory":"مراجعة فنية لقائمة المراجعة الشاملة","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-265', 'REG-265', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-288', 'default-company', 'legal', 'مطالبة المطور بتسليم كافة مستندات التوثيق الهندسية وبنية قواعد البيانات وجداول العلاقات قبل الدفعة الختامية', 'الشؤون القانونية والتراخيص · [مرجع: REG-288]', '{"itemRef":"REG-288","section":"legal","originalCategory":"ملفات التعاقد والملكية والنزاعات","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-288', 'REG-288', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-289', 'default-company', 'apps', 'التحقق من خلو الشفرة المصدرية المستلمة من أي أبواب خلفية أو برمجيات مقرصنة أو مكتبات محظورة تجارياً', 'تطبيق 4B الموحد — تشغيل · [مرجع: REG-289]', '{"itemRef":"REG-289","section":"apps","originalCategory":"ملفات التعاقد والملكية والنزاعات","originalKind":"مهمة تدقيق","approvedFromQuestionBank":true}'::jsonb, 'REG-289', 'REG-289', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-292', 'default-company', 'legal', 'توقيع إقرارات نقل الملكية الفكرية الكاملة من كافة المطورين المشاركين لصالح الشركة وأبو خالد', 'الشؤون القانونية والتراخيص · [مرجع: REG-292]', '{"itemRef":"REG-292","section":"legal","originalCategory":"ملفات التعاقد والملكية والنزاعات","originalKind":"مهمة قانونية","approvedFromQuestionBank":true}'::jsonb, 'REG-292', 'REG-292', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-293', 'default-company', 'legal', 'إعداد خطة طوارئ لفصل العلاقة التعاقدية ونقل التشغيل لفريق داخلي أو شركة بديلة في حال فشل التزام قيمة تك بالمهلة', 'الشؤون القانونية والتراخيص · [مرجع: REG-293]', '{"itemRef":"REG-293","section":"legal","originalCategory":"ملفات التعاقد والملكية والنزاعات","originalKind":"قرار احترازي","approvedFromQuestionBank":true}'::jsonb, 'REG-293', 'REG-293', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-295', 'default-company', 'legal', 'تحديد المسؤولية القانونية الكاملة عند تأخر الربط الحكومي بسبب أخطاء أو مماطلة شركة التطوير البرمجي', 'الشؤون القانونية والتراخيص · [مرجع: REG-295]', '{"itemRef":"REG-295","section":"legal","originalCategory":"ملفات التعاقد والملكية والنزاعات","originalKind":"مهمة قانونية","approvedFromQuestionBank":true}'::jsonb, 'REG-295', 'REG-295', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-322', 'default-company', 'governance', 'تحضير عرض فني توضيحي لجهات التراخيص يشرح معمارية استضافة المصرية للاتصالات وجدار الحماية والربط الأمني', 'حوكمة وتعريف الشركة · [مرجع: REG-322]', '{"itemRef":"REG-322","section":"governance","originalCategory":"تنسيق الجهات الحكومية والأوراق","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-322', 'REG-322', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-327', 'default-company', 'governance', 'استلام وتقييم عروض ثلاث شركات دعاية وتسويق لاختيار الأفضل سعراً وإبداعاً لإطلاق تطبيق فور بي', 'التسويق والدعاية · [مرجع: REG-327]', '{"itemRef":"REG-327","section":"governance","originalCategory":"التسويق والهوية التجارية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-327', 'REG-327', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-343', 'default-company', 'governance', 'تفعيل التسجيل الكامل لكافة الأحداث والطلبات الحرجة ومراقبة الأداء لحظياً على خادم التطبيقات', 'حوكمة وتعريف الشركة · [مرجع: REG-343]', '{"itemRef":"REG-343","section":"governance","originalCategory":"تدقيق بنود البنية الهندسية لوي","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-343', 'REG-343', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-344', 'default-company', 'legal', 'ضبط قواعد جدار الحماية بالمصرية للاتصالات لحظر الحركات المشبوهة وهجمات حجب الخدمة عن تطبيق فور بي', 'الشؤون القانونية والتراخيص · [مرجع: REG-344]', '{"itemRef":"REG-344","section":"legal","originalCategory":"تدقيق بنود البنية الهندسية لوي","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-344', 'REG-344', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-345', 'default-company', 'governance', 'تفعيل السبع رخص للاتصال الآمن لتوزيعها على القيادات والمهندسين والمطورين المعتمدين للوصول الآمن للخوادم', 'حوكمة وتعريف الشركة · [مرجع: REG-345]', '{"itemRef":"REG-345","section":"governance","originalCategory":"تدقيق بنود البنية الهندسية لوي","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-345', 'REG-345', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-356', 'default-company', 'governance', 'إعداد دليل تعريفي سريع للموظفين الجدد يشرح هيكل الشركة والأقسام وقواعد الأمان والعمل المكتبي', 'حوكمة وتعريف الشركة · [مرجع: REG-356]', '{"itemRef":"REG-356","section":"governance","originalCategory":"إدارة المعرفة والمستودعات الرقمية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-356', 'REG-356', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-368', 'default-company', 'governance', 'توثيق وجود شاشات مدمج بها كاميرات بمقاس اثنتين وعشرين بوصة لتسهيل اجتماعات الفيديو مع الفروع دون كاميرات إضافية', 'البنية التحتية ومقر المعادي · [مرجع: REG-368]', '{"itemRef":"REG-368","section":"governance","originalCategory":"تفاصيل مواصفات العتاد والشراء","originalKind":"معلومة عتاد","approvedFromQuestionBank":true}'::jsonb, 'REG-368', 'REG-368', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-397', 'default-company', 'finance', 'إعداد تقارير ضريبة القيمة المضافة والضرائب المستحقة على عمولة الشركة من الرحلات لضمان السلامة الضريبية منذ اليوم الأول', 'الإدارة المالية والفواتير · [مرجع: REG-397]', '{"itemRef":"REG-397","section":"finance","originalCategory":"متطلبات البرمجة والربط المالي","originalKind":"مهمة مالية وقانونية","approvedFromQuestionBank":true}'::jsonb, 'REG-397', 'REG-397', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-419', 'default-company', 'governance', 'تنفيذ المهندس أحمد عبيد للمهام الهندسية المساندة لمتابعة أجهزة المكتب وتجهيز بيئات العمل والاختبارات التقنية', 'حوكمة وتعريف الشركة · [مرجع: REG-419]', '{"itemRef":"REG-419","section":"governance","originalCategory":"مهام يومية ومستمرة للفريق الكامل","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-419', 'REG-419', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-420', 'default-company', 'governance', 'متابعة الفني حاتم لإنهاء تمديد وتأريج كابلات الغرف والقاعة المفتوحة واختبار جميع المخارج أمام مسؤولي التقنية', 'حوكمة وتعريف الشركة · [مرجع: REG-420]', '{"itemRef":"REG-420","section":"governance","originalCategory":"مهام يومية ومستمرة للفريق الكامل","originalKind":"مهمة ميدانية","approvedFromQuestionBank":true}'::jsonb, 'REG-420', 'REG-420', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-423', 'default-company', 'governance', 'التأكد من وجود كرسي ومكتب مريح وإضاءة جيدة لكل موظف من السبعة عشر موظفاً بالقاعة الكبرى لتقليل الإجهاد في ورديات العمل', 'حوكمة وتعريف الشركة · [مرجع: REG-423]', '{"itemRef":"REG-423","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"مهمة إدارية","approvedFromQuestionBank":true}'::jsonb, 'REG-423', 'REG-423', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-424', 'default-company', 'governance', 'توفير خطة نظافة وصيانة يومية لمقر المعادي وغرفة السيرفرات ومنع الأكل والمشروبات داخل غرفة السيرفرات نهائياً', 'البنية التحتية ومقر المعادي · [مرجع: REG-424]', '{"itemRef":"REG-424","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"قاعدة إدارية","approvedFromQuestionBank":true}'::jsonb, 'REG-424', 'REG-424', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-425', 'default-company', 'governance', 'تجهيز مخزن أو دولاب إداري مغلق للمهمات والملحقات الاحتياطية مثل الكابلات ولوحات المفاتيح وسماعات الكول سنتر', 'أفكار ومواضيع نقاش · [مرجع: REG-425]', '{"itemRef":"REG-425","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"مهمة إدارية","approvedFromQuestionBank":true}'::jsonb, 'REG-425', 'REG-425', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-427', 'default-company', 'governance', 'عمل جرد شهري شامل لكافة الأصول الثابتة في المقر ومطابقتها مع الفواتير الضريبية المسجلة لدى الإدارة المالية', 'البنية التحتية ومقر المعادي · [مرجع: REG-427]', '{"itemRef":"REG-427","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-427', 'REG-427', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-428', 'default-company', 'governance', 'إعداد قناة تواصل طارئة ومغلقة لقيادات العمليات والتقنية والمالك عند حدوث أعطال عامة أو بلاغات طوارئ خطيرة على الطريق', 'حوكمة وتعريف الشركة · [مرجع: REG-428]', '{"itemRef":"REG-428","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"قرار تشغيلي","approvedFromQuestionBank":true}'::jsonb, 'REG-428', 'REG-428', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-429', 'default-company', 'governance', 'توفير حوافز ومكافآت شهرية لأفضل كابتن تقييماً وأكثر موظف خدمة عملاء سرعة ودقة في إغلاق التذاكر', 'أفكار ومواضيع نقاش · [مرجع: REG-429]', '{"itemRef":"REG-429","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"فكرة تحفيزية","approvedFromQuestionBank":true}'::jsonb, 'REG-429', 'REG-429', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-430', 'default-company', 'governance', 'دراسة ربط خدمة عملاء تطبيق فور بي لاحقاً بدردشة نصية ذكية أولية قبل تحويل المشكلة للموظف البشري لتخفيف الضغط', 'أفكار ومواضيع نقاش · [مرجع: REG-430]', '{"itemRef":"REG-430","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"فكرة مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-430', 'REG-430', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-434', 'default-company', 'finance', 'مراجعة اتفاقيات مستوى الخدمة مع شركات الاتصالات وبوابات الدفع لتضمين بنود تعويض أو دعم فني فوري على مدار الساعة', 'الإدارة المالية والفواتير · [مرجع: REG-434]', '{"itemRef":"REG-434","section":"finance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-434', 'REG-434', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-435', 'default-company', 'governance', 'وضع خطة متكاملة لإعادة تدوير أو ترقية الأجهزة بعد ثلاث سنوات من التشغيل لضمان استمرار سرعة غرفة العمليات', 'أفكار ومواضيع نقاش · [مرجع: REG-435]', '{"itemRef":"REG-435","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"فكرة إدارية مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-435', 'REG-435', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-436', 'default-company', 'governance', 'فحص إمكانية تشغيل تطبيق فور بي والخدمات المساندة في مناطق الساحل الشمالي والمدن السياحية موسمياً عند استقرار القاهرة', 'أفكار ومواضيع نقاش · [مرجع: REG-436]', '{"itemRef":"REG-436","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"فكرة مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-436', 'REG-436', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-437', 'default-company', 'governance', 'دراسة فتح حسابات للشركات والمؤسسات لرحلات مناديبها وموظفيها بفواتير شهرية مجمعة ومعتمدة ضريبياً', 'أفكار ومواضيع نقاش · [مرجع: REG-437]', '{"itemRef":"REG-437","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"فكرة تجارية مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-437', 'REG-437', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-438', 'default-company', 'governance', 'مراجعة شروط السلامة والتأمين على المركبات والكباتن بالتنسيق مع شركات التأمين لتوفير مظلة أمان جاذبة للسائقين', 'أفكار ومواضيع نقاش · [مرجع: REG-438]', '{"itemRef":"REG-438","section":"governance","originalCategory":"قائمة الضوابط التشغيلية الإضافية","originalKind":"فكرة مستقبلية","approvedFromQuestionBank":true}'::jsonb, 'REG-438', 'REG-438', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-reg-447', 'default-company', 'governance', 'تدقيق اللغة والأسلوب في الحملات الإعلانية والريلز والمنشورات الخاصة بشركة التسويق قبل اعتمادها للنشر العام', 'أفكار ومواضيع نقاش · [مرجع: REG-447]', '{"itemRef":"REG-447","section":"governance","originalCategory":"مراجعة التفصيلات اللغوية والمستندية","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'REG-447', 'REG-447', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-jt-003', 'default-company', 'governance', 'شراء واعتماد سويتش سيسكو 48 بورت Cisco Catalyst 3850 PoE+', 'البنية التحتية ومقر المعادي · [مرجع: JT-003]', '{"itemRef":"JT-003","section":"governance","originalCategory":"العتاد والراك","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'JT-003', 'JT-003', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-jt-004', 'default-company', 'governance', 'توريد كابينة راك بيرلا 27U أرضي عمق 1000 مم للغرفة المستقلة', 'البنية التحتية ومقر المعادي · [مرجع: JT-004]', '{"itemRef":"JT-004","section":"governance","originalCategory":"العتاد والراك","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'JT-004', 'JT-004', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-jt-005', 'default-company', 'apps', 'توريد جهاز فحص وتتبع الكابلات I-Pook PK65H وأراجة Root 2*1', 'تطبيق 4B الموحد — تشغيل · [مرجع: JT-005]', '{"itemRef":"JT-005","section":"apps","originalCategory":"العتاد والراك","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'JT-005', 'JT-005', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-jt-009', 'default-company', 'governance', 'تثبيت الباور سبلاي المزدوج 715W لسويتش سيسكو 3850', 'البنية التحتية ومقر المعادي · [مرجع: JT-009]', '{"itemRef":"JT-009","section":"governance","originalCategory":"العتاد والراك","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'JT-009', 'JT-009', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-jt-033', 'default-company', 'governance', 'اعتماد تفعيل جدار الحماية F5 WAF للخادم السحابي', 'حوكمة وتعريف الشركة · [مرجع: JT-033]', '{"itemRef":"JT-033","section":"governance","originalCategory":"المصرية للاتصالات WE","originalKind":"مهمة مشتركة","approvedFromQuestionBank":true}'::jsonb, 'JT-033', 'JT-033', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-q26-078', 'default-company', 'apps', '[Q26-078] فحص سورس كود 4B قبل النشر للتأكد من خلوه من مفاتيح مسربة (Hardcoded Keys) وتطبيق Rate Limiting وحماية الـ API:', 'تطبيق 4B الموحد — تقني · [مرجع: Q26-078]', '{"itemRef":"Q26-078","section":"apps","originalCategory":"التشغيل والحوكمة","originalKind":"سؤال حسم تنفيذي","approvedFromQuestionBank":true}'::jsonb, 'Q26-078', 'Q26-078', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-q26-085', 'default-company', 'governance', '[Q26-085] اعتماد قاعدة 3 عروض أسعار لأي مشتريات أو تعاقدات جديدة تتجاوز 10,000 ج.م في التشغيل والبنية التحتية:', 'حوكمة وتعريف الشركة · [مرجع: Q26-085]', '{"itemRef":"Q26-085","section":"governance","originalCategory":"التشغيل والحوكمة","originalKind":"سؤال حسم تنفيذي","approvedFromQuestionBank":true}'::jsonb, 'Q26-085', 'Q26-085', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();
INSERT INTO public.company_approved_records (
  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by
) VALUES (
  'cmp-exec-07', 'default-company', 'legal', '[مهمة] استلام الـ 3 خوادم السحابية + F5 WAF + 7 حسابات SSL VPN + فايبر 24Mbps + ربط LTRA وتجربة الفشل DR (< 5ms)', 'الشؤون القانونية والتراخيص · [مرجع: EXEC-07]', '{"itemRef":"EXEC-07","section":"legal","originalCategory":"استضافة WE والـ VPN والتراخيص","originalKind":"مهمة تنفيذية قائمة","approvedFromQuestionBank":true}'::jsonb, 'EXEC-07', 'EXEC-07', 'المشرف العام للنظام'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  value_summary = EXCLUDED.value_summary,
  structured_data = EXCLUDED.structured_data,
  updated_at = NOW();

-- ----------------------------------------------------------------------------
-- 5. TAX & OPERATIONAL INVOICES (27 INVOICES PRESERVED)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoices (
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-digital-dreams-4310', 'default-company', 'SO-4-4310', 'فاتورة ديجيتال دريمز ETA #SO-4-4310 (سنترال UCM6304A + راوتر ER8411 + هواتف + كابلات)', 'sup-digital-dreams', '2026-11-16', 52302.63, 7322.37, 59625, TRUE, 'DJS8K95P056MXPZYZ61QTH7M10', 'مؤكد ومعتمد', 'ضريبية ETA صحيحة (ب.ض 421164506): Grandstream UCM6304A (28,728.07) + TP-Link ER8411 (20,614.04) + 2x GRP2601P (2,631.58) + 5x Cat6 Patch Cord (328.95) + ض.ق.م 7,322.37 = 59,625.00 ج.م'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-we-e2359364', 'default-company', 'E-2359364', 'فاتورة WE Data الضريبية #E-2359364 (السحابة + WAF + IP Transit · نوفمبر/ديسمبر 2026)', 'sup-we', '2026-12-01', 132460.5, 18544.47, 151004.97, TRUE, '', 'مؤكد ومعتمد', 'حساب العميل E6248558 · حساب الفوترة BA6020802 · مستحق السداد خلال 15 يوماً (2026-12-16) · الأوامر: 6835363 + 6835362 + 6835316 + 6835361'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-broadnet-2026-668', 'default-company', 'SA/2026/668', 'فاتورة BroadNet الضريبية الإلكترونية #SA/2026/668 (20,000 SMS)', 'sup-broadnet', '2026-11-12', 4736, 663.04, 5399.04, TRUE, '15XYS9GFWGF1964VCZ4ZH77M10', 'مؤكد ومعتمد', 'فاتورة ETA مؤكدة · 20,000 رسالة (OTP + Bulk) · سداد InstaPay #901178292895 · ب.ض 557-967-759'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-qts-1169', 'default-company', 'QTS-INV-1169', 'فاتورة QTS #1169 (سيرفر Dell R640 + محطتي HP Z440)', 'sup-qts', '2026-09-26', 84470, 11825.8, 96295.8, TRUE, '7ZYZDKGHRVSDN70R4SP81F3M10', 'قيد المراجعة', 'تنبيه تدقيق: مسجلة في سجل ETA بـ 96,295.80 ج.م وفي سجل أولي سابق بـ 33,618 ج.م بتاريخ 2026-06-21 — يرجى التحقق من أصل الورقة وتعديلها أو اعتمادها'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-qts-1172', 'default-company', 'QTS-INV-1172', 'فاتورة QTS #1172 (سويتش سيسكو Catalyst 3850-48P PoE+)', 'sup-qts', '2026-09-28', 10500, 1470, 11970, TRUE, 'K1G9T4WV39B521M0EYV8EM3M10', 'مؤكد ومعتمد', 'فاتورة ضريبية ETA مؤكدة UUID: K1G9T4WV39B521M0EYV8EM3M10'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-qts-1219', 'default-company', 'QTS-INV-1219', 'فاتورة QTS #1219 (سيرفر Dell R640 وسويتشات — بحاجة لمطابقة)', 'sup-qts', '2026-07-13', 300000, 42000, 342000, TRUE, 'Z854X17K...911B', 'قيد المراجعة', 'تنبيه تدقيق: يُرجى مطابقة أصل الفاتورة لتجنب التكرار مع #1169 أو استبعادها إذا كانت تقديرية'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-qts-1226', 'default-company', 'QTS-INV-1226', 'فاتورة QTS #1226 (ملحقات الراك وكابلات)', 'sup-qts', '2026-07-15', 18592.98, 2603.02, 21196, TRUE, 'H8B542E3...011J', 'قيد المراجعة', 'فاتورة ضريبية ETA — قيد المراجعة المالية ومطابقة المستند'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-qts-1227', 'default-company', 'QTS-INV-1227', 'فاتورة QTS #1227 (بوابة أمان وتجهيزات الشبكة)', 'sup-qts', '2026-07-15', 112627.19, 15767.81, 128395, TRUE, '34C3E31X...2P5G', 'قيد المراجعة', 'فاتورة ضريبية ETA — قيد المراجعة المالية ومطابقة المستند'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-redline-15947', 'default-company', 'RL-INV-15947', 'فاتورة رد لاين البستان #15947 (راك Perla 27U + أدوات الشبكة)', 'sup-redline', '2026-03-29', 16271.93, 2278.07, 18550, TRUE, '6T3HM2FA86TEDZEBQHYPFWMK10', 'مؤكد ومعتمد', 'فاتورة ضريبية ETA مؤكدة UUID: 6T3HM2FA86TEDZEBQHYPFWMK10'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-redline-126', 'default-company', 'RL-INV-126', 'فاتورة رد لاين #126 (محطات عمل HP Z440)', 'sup-redline', '2026-07-17', 29489.47, 4128.53, 33618, TRUE, 'W5P6G9Y3...S2N0', 'قيد المراجعة', 'يرجى مطابقة أصل الفاتورة لتجنب الازدواج مع فواتير QTS/Redline الأخرى'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-redline-134', 'default-company', 'RL-INV-134', 'فاتورة رد لاين #134 (ترقية ذاكرة وأقراص Z440)', 'sup-redline', '2026-07-23', 32491.23, 4548.77, 37040, TRUE, 'R3C1M5S1...74M2', 'قيد المراجعة', 'قيد المراجعة المالية ومطابقة الأصل'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-redline-140', 'default-company', 'RL-INV-140', 'فاتورة رد لاين #140 (شاشات وإكسسوارات)', 'sup-redline', '2026-08-05', 25491.23, 3568.77, 29060, TRUE, 'S779R1P0...23C8', 'قيد المراجعة', 'قيد المراجعة المالية ومطابقة الأصل'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-techno-1660', 'default-company', '1660751017094', 'فاتورة تكنو ستورز الدقي #1660751017094 (3x Dell i5 + 3x شاشات HP 22")', 'sup-techno', '2026-06-09', 35001, 4900.14, 39901.14, TRUE, '2YMG3N8EF4WVMEB3V67G7PTK10', 'مؤكد ومعتمد', 'فاتورة ضريبية ETA مؤكدة UUID: 2YMG3N8EF4WVMEB3V67G7PTK10'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-techno-5355', 'default-company', 'TECHNO-5355', 'فاتورة تكنو ستورز الدقي #5355 (لابتوب Dell)', 'sup-techno', '2026-08-19', 19385.96, 2714.04, 22100, TRUE, 'M2R9D1H5...9A3N', 'قيد المراجعة', 'قيد المراجعة المالية ومطابقة الأصل'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-raneen-40', 'default-company', '40-0217871', 'فاتورة أثاث وتجهيز طيبة رنين الفسطاط #40-0217871 (سلم 6 درجات + 4 كراسي راتان + طاولة)', 'sup-tiba', '2026-03-26', 2588.6, 362.4, 2951, TRUE, '34GAMWHCFDFNTGX5QWDGJ8PK10', 'مؤكد ومعتمد', 'فاتورة أثاث ضريبية ETA مؤكدة UUID: 34GAMWHCFDFNTGX5QWDGJ8PK10 (أثاث وتجهيزات المقر)'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-tiba-0076', 'default-company', 'TIBA-0076', 'فاتورة أثاث وتجهيزات المقر — طيبة رنين/مشتريات أثاث #0076 (قيد التحقق)', 'sup-tiba', '2026-09-02', 32500, 0, 32500, FALSE, '', 'قيد المراجعة', 'بند أثاث المقر (كراسي العمل والترابيزات والتجهيزات — بند مشترك #96) — يرجى إرفاق فاتورة الأثاث النهائية أو تعديل الرقم أو استبعاد المكرر مع فاتورة 2,951 ج.م'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-menshawy-1096', 'default-company', 'MNS-001096', 'إذن المنشاوي البستان المؤقت #001096 (هاردات SAS وكابلات — غير ضريبي)', 'sup-menshawy', '2026-09-28', 8510, 0, 8510, FALSE, '', 'قيد المراجعة', 'إذن مؤقت (8,510 ج.م) مرتبط بالقرار q-024 — يُترك للمراجعة أو الاستبدال بفاتورة ضريبية ETA أو استبعاده'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-vodafone-748994', 'default-company', '748994', 'فاتورة فودافون صقر قريش #748994 (راوتر H153-381 + شريحة + باقة 520)', 'sup-vodafone', '2026-09-28', 2917.95, 408.51, 3326.46, TRUE, '', 'مؤكد ومعتمد', 'فاتورة فودافون المعتمدة من سجل المشتريات (3,326.46 ج.م)'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-vodafone-5g', 'default-company', 'VF-SAQR-5G', 'توريد راوتر فودافون 5G صقر قريش (سجل أولي — قد يكون مكرراً مع #748994)', 'sup-vodafone', '2026-09-18', 12800, 0, 12800, FALSE, '', 'قيد المراجعة', 'تنبيه تعارض: قيمة أولية 12,800 ج.م غير ضريبية مقارنة بفاتورة فودافون #748994 بقيمة 3,326.46 ج.م — يرجى اعتماد الصحيح وحذف المكرر'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-ec-host1', 'default-company', 'EC-1331', 'فاتورة EC #1331 (استضافة Host1 لموقع mashawer.com.eg حتى 10/08/2027)', 'sup-ec', '2026-08-11', 2200, 308, 2508, TRUE, '', 'مؤكد ومعتمد', 'تجديد الاستضافة السنوي شامل ض.ق.م 14%'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-ec-domain', 'default-company', 'EC-1325', 'فاتورة EC #1325 (تسجيل دومين mashawer.com.eg حتى 08/08/2027)', 'sup-ec', '2026-08-09', 1100, 154, 1254, TRUE, '', 'مؤكد ومعتمد', 'تجديد النطاق السنوي شامل ض.ق.م 14%'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-friends-cctv', 'default-company', 'PO-FRIENDS-55050', 'عرض الأصدقاء (المقاول علي) — 16 كاميرا Hikvision + NVR 4K + 4TB Purple', 'sup-friends', '2026-09-24', 55050, 0, 55050, FALSE, '', 'قيد المراجعة', 'أمر توريد وتركيب منظومة الكاميرات — يرجى استلام الفاتورة الضريبية أو اعتماد المصروف النهائي'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-we-l3vpn', 'default-company', 'WE-PO-6078927', 'أمر شراء WE الفايبر وربط L3VPN (#6078927 — عقد سنوي)', 'sup-we', '2026-09-29', 315789.47, 44210.53, 360000, TRUE, '', 'قيد التسليم', 'عقد فايبر سنوي بأقساط ربع سنوية (90,000 ج.م/ربع) — الاستحقاق الفعلي مرتبط بالتفعيل (#25)'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'inv-we-cloud-waf', 'default-company', 'WE-PO-6078933', 'أمر شراء WE سحابة 4B + F5 WAF (#6078933 — التزام سنوي)', 'sup-we', '2026-09-29', 708329.82, 99166.18, 807496, TRUE, '', 'قيد التسليم', 'أمر شراء سحابي سنوي (تُفوتر فعلياً عبر فواتير WE الدورية مثل #E-2359364 — تحقق من عدم التكرار)'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'qt-we-l3vpn', 'default-company', 'order#6078927', 'أمر شراء WE: فايبر 24Mbps للمقر + 6 خطوط محافظات 4Mbps (سنوي · E6248558)', 'prov-we-telecom', '2026-09-29', 360000, 0, 360000, FALSE, '', 'قيد المراجعة', 'مسجلة تلقائياً كما هي من سجل عروض الأسعار والفواتير (قيد التسليم)'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'qt-we-cloud-waf', 'default-company', 'order#6078933', 'أمر شراء WE: 3 خوادم 4B + 20Mbps + F5 WAF + 7 SSL VPN + باك أب 30 يوم (سنوي)', 'prov-we-telecom', '2026-09-29', 807496, 0, 807496, FALSE, '', 'قيد المراجعة', 'مسجلة تلقائياً كما هي من سجل عروض الأسعار والفواتير (قيد التسليم)'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;
INSERT INTO public.invoices (
  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes
) VALUES (
  'qt-we-ssl-vpn-po', 'default-company', 'PO_Mashawer_1SSL_VPN', 'عرض وسعر رخصة SSL VPN الفردية على حساب WE E6248558 (أحمد غريب)', 'prov-we-telecom', '2026-11-08', 8958, 0, 8958, FALSE, '', 'قيد المراجعة', 'مسجلة تلقائياً كما هي من سجل عروض الأسعار والفواتير (قيد التسليم)'
) ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  total = EXCLUDED.total,
  delivery_status = EXCLUDED.delivery_status;

-- ----------------------------------------------------------------------------
-- 6. GENERAL LEDGER (18 ENTRIES INCL. 550,000 EGP MAADI HQ RENT)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ledger_entries (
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-dd-4310', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'فاتورة ديجيتال دريمز الضريبية SO-4-4310 (52,302.63 + ض.ق.م 7,322.37 = 59,625.00 ج.م)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-we-e2359364', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'فاتورة WE Data الضريبية #E-2359364 (نوفمبر/ديسمبر 2026)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-02', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر فبراير 2026 (شهر 2 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-03', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر مارس 2026 (شهر 3 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-04', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر أبريل 2026 (شهر 4 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-05', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر مايو 2026 (شهر 5 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-06', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر يونيو 2026 (شهر 6 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-07', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر يوليو 2026 (شهر 7 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-08', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر أغسطس 2026 (شهر 8 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-09', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر سبتمبر 2026 (شهر 9 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-10', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر أكتوبر 2026 (شهر 10 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-11', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر نوفمبر 2026 (شهر 11 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-rent-2026-12', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'بند إيجار مقر المعادي عن شهر ديسمبر 2026 (شهر 12 إلى 12 — بواقع 50,000 ج.م شهرياً)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-001', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'توريد سيرفر Dell PowerEdge R640 وجهازي HP Z440 (فاتورة QTS #1169)', 0, 0, '', 'مراجعة', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-002', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'توريد سويتش Cisco Catalyst 3850-48P (فاتورة QTS #1172)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-003', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'شحن باقة BroadNet 20,000 SMS (فاتورة SA/2026/668)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-004', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'مخصص الدفعة الأولى من عقد الدعاية السنوي (الربع الأول لإطلاق 4B)', 0, 0, '', 'مراجعة', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;
INSERT INTO public.ledger_entries (
  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by
) VALUES (
  'gl-tiba-40', 'default-company', NULL, NULL, NULL, NULL, 'عام', 'فاتورة أثاث وتجهيز طيبة رنين #40-0217871 (سلم 6 درجات + 4 كراسي راتان + طاولة)', 0, 0, '', 'مرحّل', ''
) ON CONFLICT (id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  debit_egp = EXCLUDED.debit_egp,
  credit_egp = EXCLUDED.credit_egp,
  status = EXCLUDED.status;

-- ----------------------------------------------------------------------------
-- 7. SUPPLIERS & SERVICE PROVIDERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.suppliers (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  name TEXT NOT NULL,
  tax_id TEXT DEFAULT '',
  category TEXT DEFAULT '',
  contact_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-qts', 'default-company', 'QTS', '', 'مورد عتاد', '', '', 'مورد السيرفرات وعتاد الشبكة والبنية التحتية (R640 / Cisco / Fortinet / Hikvision)'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-redline', 'default-company', 'رد لاين البستان', '', 'مورد عتاد', '', '', 'مورد محطات العمل HP Z440 والكابلات والملحقات'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-techno', 'default-company', 'تكنو ستورز الدقي', '', 'مورد عتاد', '', '', 'مورد أجهزة اللابتوب والمكاتب'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-tiba', 'default-company', 'طيبة رنين الفسطاط', '', 'تجهيزات', '', '', 'توريد أجهزة كهربائية وتجهيزات المقر'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-menshawy', 'default-company', 'المنشاوي البستان', '', 'مورد عتاد (غير ضريبي)', '', '', 'قيد المراجعة مع صاحب المشروع طبقاً للقرار الملغى q-024'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-vodafone', 'default-company', 'فودافون صقر قريش', '', 'اتصالات', '', '', 'راوتر Vodafone 5G الاحتياطي وشرائح الاتصال'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-ec', 'default-company', 'EC Egypt', '', 'دومين واستضافة', '', '01551553434', 'مسجل نطاقات mashawer.com.eg و4b.com.eg والاستضافة المرتبطة'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-broadnet', 'default-company', 'BroadNet', '', 'SMS/OTP', '', '', 'بوابة رسائل SMS وOTP المعتمدة لتطبيق 4B داخل مصر'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-friends', 'default-company', 'شركة الأصدقاء (علي)', '', 'كاميرات وتجهيزات', 'علي', '', 'منظومة كاميرات Hikvision الـ 16 والأدوار الصوتية بالمقر (مستقل تماماً عن هيكل الموظفين)'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-we', 'default-company', 'المصرية للاتصالات WE', '', 'اتصالات وسحابة', 'حساب مؤسسي E6248558', '01555053555', 'عقود الفايبر (PO 6078927) وسحابة 4B (PO 6078933) والخطوط الأرضية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-qeema', 'default-company', 'قيمة تك', '', 'تطوير برمجيات', '', '', 'شركة تطوير تطبيق 4B الموحد ولوحة التحكم'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-digital-dreams', 'default-company', 'اسامه محمد مبروك وشركاه ديجيتال دريمز', '421164506', 'مورد شبكات وسنترال', 'مول البستان — باب اللوق', '', 'الدور الأرضي مول البستان 18 شارع البستان باب اللوق · نشاط ضريبي 4759 · توريد Grandstream UCM6304A و TP-Link ER8411'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (
  'sup-maadi-landlord', 'default-company', 'إيجار مقر المعادي (شركة مشاوير)', '', 'إيجارات ومقرات', 'الإدارة المالية', '', 'إيجار مقر المعادي الشهري بواقع 50,000 ج.م/شهر بدءاً من فبراير 2026 وحتى ديسمبر 2026'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;

-- ----------------------------------------------------------------------------
-- 8. PAYMENT SCHEDULE & CONTRACTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_schedule (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  title TEXT NOT NULL,
  vendor TEXT DEFAULT '',
  installment_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  due_date TEXT DEFAULT '',
  cycle TEXT DEFAULT 'شهري',
  status TEXT NOT NULL DEFAULT 'مجدول',
  notes TEXT DEFAULT ''
);

INSERT INTO public.payment_schedule (id, company_id, title, vendor, installment_amount, due_date, cycle, status, notes) VALUES (
  'ps-we-fiber', 'default-company', 'عقد WE: فايبر المقر + 6 فروع (قسط ربع سنوي)', 'المصرية للاتصالات WE', 90000, '', 'ربع سنوي', 'مجدول', 'أمر شراء 29/9/2026 — تاريخ الاستحقاق يُحسب من التفعيل الفعلي بعد مراجعة هاني (قرار #25)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.payment_schedule (id, company_id, title, vendor, installment_amount, due_date, cycle, status, notes) VALUES (
  'ps-we-cloud', 'default-company', 'عقد WE: سحابة 4B (3 خوادم + F5 WAF + 7 SSL VPN) (قسط ربع سنوي)', 'المصرية للاتصالات WE', 201874, '', 'ربع سنوي', 'مجدول', 'أمر شراء 29/9/2026 — تاريخ الاستحقاق يُحسب من التفعيل الفعلي بعد مراجعة هاني (قرار #25)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;

-- ----------------------------------------------------------------------------
-- 9. HARDWARE ASSETS & TELECOM LINES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.hardware_assets (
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
  'hw-tplink-er8411', 'HQ-HW-01', 'TP-Link ER8411 Router & Firewall', 'شبكة وسويتش / راوتر', '10G SFP+ & Gigabit Multi-WAN (WE ADSL 0227549801 + Vodafone 5G) + VPN + VLAN Firewall', 'راك Perla 27U (U18)', 'مشتريات مباشرة جديدة', 'TP-Link', 'تم الشراء والتشغيل الفعلي الآن', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-grandstream-604a', 'HQ-HW-02', 'Grandstream UCM6304A ("604A") IP PBX', 'هاتف IP / سنترال', '4 FXO (الخط 0225177224 على FXO-1) + 4 FXS + SIP + شاشة LCD + 6 جهات اتصال نشطة حالياً', 'راك Perla 27U (U19)', 'توريد السنترال وتطبيق Wave', 'Grandstream', 'تم الشراء والتركيب والتشغيل الفعلي', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-dell-r640', 'HQ-HW-03', 'Dell PowerEdge R640 Platinum', 'سيرفر', '2x Xeon Platinum 8160 (48C/96T) • 64GB ECC • 2x256GB SSD + 3x1.2TB SAS', 'راك Perla 27U (U24)', 'ETA #1169 (54,000 ج.م)', 'QTS Servers', 'مورد ومثبت بالراك', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-z440-1', 'HQ-HW-04', 'HP Workstation Z440 #1', 'سيرفر', 'Xeon E5-2697 v4 (18C) • 64GB ECC • 2x1TB NVMe + 4TB HDD', 'راك Perla 27U (U24/U23)', 'ETA #1169 (15,235 ج.م)', 'QTS Servers', 'مورد ومثبت بالراك', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-z440-2', 'HQ-HW-05', 'HP Workstation Z440 #2', 'سيرفر', 'Xeon E5-2697 v4 • 16GB RAM • 3x HP 22" Monitors', 'مكتب 5 (إدارة التكنولوجيا)', 'ETA #1169 (15,235 ج.م)', 'QTS Servers', 'جاهز وشغال بمكتب 5', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-cisco-3850', 'HQ-HW-06', 'Cisco Catalyst 3850-48P PoE+', 'شبكة وسويتش / راوتر', '48x 1G PoE+ • Dual 715W PSU • 4x 10G SFP+', 'راك Perla 27U (U26)', 'ETA #1172 (11,970 ج.م)', 'QTS Servers', 'مورد ومثبت بالراك', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-dell-optiplex-3', 'HQ-HW-07', '3x Dell OptiPlex Core i5 (Gen 10)', 'كمبيوتر PC / Workstation', 'Core i5 10th Gen + 3x HP 22" Webcam Monitors', 'غرفة العمليات', 'ETA #1660751017094 (39,901 ج.م)', 'تكنو ستورز الدقي', 'مشغلة وموزعة (ومطلوب +5 أجهزة الآن)', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-printer-m404n', 'HQ-HW-08', 'HP LaserJet Pro M404n', 'أخرى', 'شبكية على المنفذ Gi1/0/7 (192.168.10.45)', 'مكتب 5', 'أصول المقر', 'HP', 'نشطة على الشبكة', TRUE, 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-rack-perla-27u', 'HQ-HW-09', 'كابينة راك سيرفرات Perla 27U (1000×19") + PDU 8 منافذ', 'راك وخزانات', 'Perla 27U Server Enclosure (عمق 1000mm) + 4 مراوح تبريد سقفية + 8-Outlet PDU', 'غرفة السيرفرات المصفحة (5.74م × 1.96م)', 'ETA #15947 (رد لاين البستان - 18,550 ج.م)', 'RedLine Al-Bostan', 'مشتراة ومثبتة بالراك', TRUE, 'راك غرفة السيرفرات الرئيسي المثبت على الحائط/الأرضية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-patch-panels-2x24', 'HQ-HW-10', '2× لوحة توزيع كابلات Cat6 (24 Port Patch Panel #1 & #2)', 'شبكة وسويتش / راوتر', '2× Cat6 24-Port 1U Patch Panels (48 نقطة مربوطة بالكامل)', 'راك Perla 27U (U27 & U25)', 'توريد شبكة المعادي', 'Perla / RedLine', 'مركبة ومربوطة بالكامل', TRUE, 'مفحوصة وموثقة على البورتات 1–48'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-hikvision-nvr-4tb', 'HQ-HW-11', 'جهاز تسجيل كاميرات Hikvision 16ch 4K NVR + هارد 4TB WD Purple', 'كاميرات ومراقبة', 'DS-7616NI-I2/16P (16 قناة PoE 4K) + قرص WD Purple 4TB للمراقبة 24/7', 'راك Perla 27U (U20 · 192.168.20.100)', 'عرض الأصدقاء (55,050 ج.م)', 'شركة الأصدقاء (علي)', 'مثبت ومشغل على VLAN 20', TRUE, 'مسجل المراقبة المركزي بغرفة السيرفرات'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-cctv-16-cams', 'HQ-HW-12', 'منظومة 16 كاميرا مراقبة Hikvision 5MP (منها 4 كاميرات صوت وصورة)', 'كاميرات ومراقبة', '12 كاميرا Hikvision 5MP قياسية + 4 كاميرات Hikvision 5MP Audio داخلية وخارجية', 'موزعة على الغرف 1–7، القاعة الكبرى، الاستقبال، وغرفة السيرفرات', 'عرض الأصدقاء (55,050 ج.م)', 'شركة الأصدقاء (علي)', 'مركبة ومربوطة بالـ NVR', TRUE, 'موزعة من CAM-01 حتى CAM-16 على المخطط الهندسي'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-zkteco-biometric', 'HQ-HW-13', 'جهاز الحضور والانصراف بالبصمة ZKTeco Biometric', 'أمن وحضور', 'ZKTeco Time Attendance & Access Control (192.168.10.88:4370 · PP1-08)', 'المدخل الرئيسي والاستقبال', 'أصول أمن المقر', 'توريد أمن المقر', 'مثبت ومربوط على الشبكة', TRUE, 'يعمل على المنفذ Gi1/0/8'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-honeywell-fire-panel', 'HQ-HW-14', 'لوحة إنذار الحريق والحساسات Honeywell 8-Zone Fire Panel', 'أمن وحضور', 'لوحة إطفاء وإنذار حريق 8 مناطق متصلة بغرفة السيرفرات والمقر', 'الاستقبال ومدخل المقر الرئيسي', 'أصول أمن المقر', 'توريد أمن المقر', 'مثبتة بالمقر', TRUE, 'موجودة بمدخل المقر قرب الاستقبال'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-vodafone-5g-router', 'HQ-HW-15', 'راوتر إنترنت فودافون الجيل الخامس Vodafone 5G (H153-381) + شريحة', 'شبكة وسويتش / راوتر', 'Huawei/Vodafone 5G CPE H153-381 متصل على ER8411 WAN2 (192.168.8.1)', 'غرفة السيرفرات / استقبال الإشارة', 'فاتورة فودافون #748994 (3,326.46 ج.م)', 'Vodafone صقر قريش', 'نشط وشغال على ER8411 WAN2', TRUE, 'يعمل كمصدر إنترنت فائق السرعة وتوازن أحمال'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-ipook-tester-tools', 'HQ-HW-16', 'جهاز فحص كابلات الشبكة I-Pook PK65H + أراجة Root 2×1 وملحقات', 'أخرى', 'Cable Tester I-Pook PK65H + أراجة تأريج 2×1 لفحص Cat6', 'غرفة السيرفرات / عهدة إدارة التكنولوجيا', 'ETA #15947 (رد لاين البستان)', 'RedLine Al-Bostan', 'موجود بعهدة إدارة التكنولوجيا', TRUE, 'مستخدم في فحص تأريج القاعة والغرف'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-ubiquiti-unifi-ap', 'HQ-HW-17', 'نقطة بث واي فاي سقفية Ubiquiti UniFi / Omada Ceiling AP', 'شبكة وسويتش / راوتر', 'Ceiling Access Point Dual-Band (VLAN 40 / 192.168.40.10 · PP2-21)', 'سقف القاعة الكبرى المفتوحة', 'شبكة مقر المعادي', 'توريد الشبكات', 'نشطة على المنفذ Gi1/0/31', TRUE, 'لتغطية الموبايل والضيوف مع عزل الأجهزة السلكية'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;
INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (
  'hw-ups-1500va-pending', 'HQ-HW-18', 'وحدة طاقة غير منقطعة Online UPS 1500VA/3000VA لغرفة السيرفرات', 'طاقة وUPS', 'حماية انقطاع الكهرباء لراك السيرفرات والسويتش والسنترال', 'غرفة السيرفرات (مقترح بالراك)', 'قيد التوريد / للمراجعة المالية', 'قيد التحديد', 'قيد التوريد / غير متوفر بعد', FALSE, 'ضع علامة صح بمجرد استلامه وتركيبه الفعلي في غرفة السيرفرات'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;

CREATE TABLE IF NOT EXISTS public.telecom_lines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT,
  number TEXT,
  service TEXT,
  provider TEXT,
  plan TEXT,
  amount NUMERIC(14,2),
  status TEXT,
  notes TEXT
);

INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, amount, status, notes) VALUES (
  'line-we-adsl-1', 'خط أرضي 1 — WE ADSL (ER8411 WAN1)', 'أرضي', '0227549801 · 162911334@tedata.net.eg', '30 Mbps', 'المصرية للاتصالات WE', '0227549801 / 162911334@tedata.net.eg', 500, 'active', 'تم تشغيله فعلياً وربطه على TP-Link ER8411 WAN1'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, amount, status, notes) VALUES (
  'line-vf-5g-live', '5G Wireless High-Speed WAN', 'محمول', 'VF-5G-MAADI-WAN2', '100 Mbps', 'فودافون مصر (Vodafone 5G)', 'فاتورة #748994 + باقة 5G', 750, 'active', 'شغال فعلياً الآن مع TP-Link ER8411 لرفع السرعة والاستقرار'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, amount, status, notes) VALUES (
  'line-we-pstn-2', 'خط أرضي 2 — صوت وADSL احتياطي (Grandstream 604A FXO-1)', 'أرضي', '0225177224 · 162892788@tedata.net.eg', '30 Mbps', 'المصرية للاتصالات WE', '0225177224 / 162892788@tedata.net.eg', 250, 'active', 'تم تركيبه على سنترال Grandstream 604A FXO-1 فعلياً'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, amount, status, notes) VALUES (
  'line-4b-we-fiber', 'L3VPN Fiber 24Mbps + 6 Governorates (4Mbps ea)', 'أرضي', 'TE-CAI-4B-PRI-4821', '24 Mbps', 'المصرية للاتصالات WE', 'order#6078927 (360,000/yr · حساب E6248558)', 30000, 'active', 'توريد 4–6 أسابيع، وزمن تأخير مستهدف < 5ms'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;

-- ----------------------------------------------------------------------------
-- 10. MARKETING & STRATEGIC DISCUSSION TOPICS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.marketing_topics (
  id TEXT PRIMARY KEY,
  topic_number INTEGER,
  title TEXT NOT NULL,
  target_app TEXT DEFAULT '',
  rollout_month TEXT DEFAULT '',
  owner TEXT DEFAULT '',
  status TEXT DEFAULT 'معلق',
  notes TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'mkt-topic-1', 1, 'الموضوع 1: خطة تدشين ونشر تطبيق 4B بالكامل في شهر ديسمبر (موضوع قابل للنقاش)', '4B', 'ديسمبر (شهر 12)', 'المشرف العام وفهد + محمد محسن', 'معلق', 'تجهيز الرسائل والمواد البصرية وخطة النشر الميداني والرقمي لإطلاق 4B.'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'mkt-topic-2', 2, 'الموضوع 2: خطة نشر تطبيق WIKALA بالكامل في شهر يناير واستدامة 4B (مؤجل لبعد استقرار 4B — موضوع للنقاش)', 'WIKALA', 'يناير (شهر 1)', 'المشرف العام وفهد + محمد محسن', 'معلق', 'تقديم منصة WIKALA بالتوازي مع استمرار الحملات الداعمة لتطبيق 4B.'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'mkt-topic-3', 3, 'الموضوع 3: خطة نشر تطبيق DARO بالكامل في شهر فبراير واستدامة 4B وWIKALA (مؤجل لبعد استقرار 4B — موضوع للنقاش)', 'DARO', 'فبراير (شهر 2)', 'المشرف العام وفهد + محمد محسن', 'معلق', 'استكمال نشر التطبيق الثالث مع استمرار التغطية الدعائية للتطبيقات السابقة.'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'mkt-topic-4', 4, 'الموضوع 4: جدول استدامة الدعاية السنوية لمدة عام كامل (12 شهراً) ومتابعة التنفيذ (موضوع قابل للنقاش)', 'التطبيقات الثلاثة (4B + WIKALA + DARO)', 'مارس – نوفمبر (باقي السنة)', 'المشرف العام وفهد + محمد محسن', 'معلق', 'تثبيت وتيرة النشر الشهري وتقارير الأداء الدورية طوال فترة التعاقد السنوي.'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-5', 5, 'تحديد اسم الشركة التابعة المقترح وهيكل الملكية ونسب الشراكة والتأسيس القانوني مع المحامي', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: REG-021)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-6', 6, 'خطة استكمال مكاتب القاعة المفتوحة لتصل إلى سبعة عشر جهازاً متصلاً سلكياً حسب خطة التوسع الكاملة', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: REG-150)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-7', 7, 'مناقشة استراتيجية تجديد النطاقات الرسمية لمدة سنتين متواصلتين مقدماً لحماية استمرارية العلامة التجارية ومنع سقوطها', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: REG-195)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-8', 8, 'سؤال توسيع عدد أجهزة خدمة العملاء من ثمانية إلى سبعة عشر جهازاً وربط ذلك بنسبة نمو الرحلات اليومية', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: REG-366)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-9', 9, 'توثيق سجلات عمولات الوكلاء ومحطات التوزيع في سوبابيز', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: JT-062)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-10', 10, '[Q26-057] موقف ربط بوابة الفاتورة الإلكترونية (ETA) لشركة مشاوير لإصدار فواتير عمولات 4B والشركات المتعاقدة مستقبلاً:', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: Q26-057)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-11', 11, '[Q26-071] مستويات تصعيد شكاوى الركاب والكباتن والحوادث الأمنية أو المخالفات الأخلاقية وزمن الاستجابة المستهدف (SLA الداخلي):', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: Q26-071)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-12', 12, '[Q26-072] اعتماد متطلبات التخصيص المستقبلية لشاشات النظام لكل دور وظيفي (مالك الشركة، المدير المالي، مدير التشغيل، مدير IT، مدير الدعاية):', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: Q26-072)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-13', 13, '[q-031] خطة تجهيز محطات الكول سنتر وتوسعة تحويلات السنترال القطاعي (بعد التحويلات الـ 6 الحالية 100/300/400-401/700-701):', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: DEC-dec-031)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;
INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (
  'idea-topic-14', 14, '[تحقق] مراجعة تغطية Add Stop لكل سيناريوهات التوصيل متعدد المحطات دون ازدواج', 'مشاريع ونقاشات استراتيجية', 'موضوع قابل للنقاش', 'المشرف العام وفهد', 'معلق', 'موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: VER-16)'
) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;

-- ----------------------------------------------------------------------------
-- 11. MAADI HQ 7-ROOM BLUEPRINT & 27U SERVER RACK INFRASTRUCTURE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.floor_plan (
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
  'maadi-hq-main', 'default-company', 1, '[{"id":"room-1-exec","name":"غرفة 1 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 1","x":775,"y":65,"w":195,"h":245,"dimensionsText":"5.67m × 7.39m","areaSqm":41.9,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"bottom","windows":[{"side":"top"},{"side":"right"}],"equipment":["مكتب تنفيذي + طاولة اجتماعات مصغرة","شاشة 65\" لعرض داشبورد مشاوير","هاتف IP مكتبي","كاميرا CAM-01 (برتقالية صوت وصورة)"],"notes":"غرفة 1 بمساحة 41.9 م² (5.67m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص.","occupants":[],"wallJacks":[{"id":"wj-r1-1","jackCode":"PP1-01","ipAddress":"192.168.10.11","switchPort":1,"vlanId":10,"deviceLabel":"نقطة مكتب الإدارة الرئيسي"},{"id":"wj-r1-2","jackCode":"PP1-02","ipAddress":"192.168.10.12","switchPort":2,"vlanId":10,"deviceLabel":"شاشة العرض 65\" داشبورد مشاوير"}],"deskPhones":[{"id":"dp-r1-1","ext":"100","model":"Grandstream Wave / UCM6304A","ipAddress":"192.168.30.100","switchPort":15}]},{"id":"room-2-finance","name":"غرفة 2 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 2","x":700,"y":65,"w":75,"h":245,"dimensionsText":"1.84m × 7.39m","areaSqm":13.6,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"bottom","windows":[{"side":"top"}],"equipment":["كمبيوتر محاسبي (192.168.10.14)","طابعة فواتير وشيكات","أرشيف الفواتير الضريبية ETA","كاميرا CAM-02 (زرقاء)"],"occupants":[],"wallJacks":[{"id":"wj-r2-1","jackCode":"PP1-03","ipAddress":"192.168.10.14","switchPort":3,"vlanId":10,"deviceLabel":"جهاز الإدارة المالية"}],"deskPhones":[],"notes":"غرفة 2 بمساحة 13.6 م² (1.84m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص."},{"id":"room-3-legal","name":"غرفة 3 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 3","x":625,"y":65,"w":75,"h":245,"dimensionsText":"1.86m × 7.39m","areaSqm":13.7,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"bottom","windows":[{"side":"top"}],"equipment":["خزينة العقود الأصلية (قيمة تك، WE، LTRA)","جهاز كمبيوتر (192.168.10.13)","هاتف IP مكتبي","كاميرا CAM-03 (زرقاء)"],"occupants":[],"wallJacks":[{"id":"wj-r3-1","jackCode":"PP1-04","ipAddress":"192.168.10.13","switchPort":4,"vlanId":10,"deviceLabel":"محطة الشؤون القانونية"}],"deskPhones":[{"id":"dp-r3-1","ext":"300","model":"Grandstream Wave / UCM6304A","ipAddress":"192.168.30.30","switchPort":15}],"notes":"غرفة 3 بمساحة 13.7 م² (1.86m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص."},{"id":"room-4-ops","name":"غرفة 4 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 4","x":445,"y":65,"w":180,"h":245,"dimensionsText":"4.42m × 7.39m","areaSqm":32.7,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":6,"powerOutlets":8,"doorSide":"bottom","windows":[{"side":"top"}],"equipment":["شاشة مراقبة خريطة الرحلات الحية لـ 4B","2 جهاز كمبيوتر لمشرفي العمليات","نظام نداء وطابور مقابلات الكباتن","كاميرا CAM-04 (برتقالية صوت وصورة)"],"occupants":[],"wallJacks":[{"id":"wj-r4-1","jackCode":"PP1-05","ipAddress":"192.168.10.15","switchPort":5,"vlanId":10,"deviceLabel":"جهاز العمليات 1"},{"id":"wj-r4-2","jackCode":"PP1-06","ipAddress":"192.168.10.16","switchPort":6,"vlanId":10,"deviceLabel":"شاشة الخرائط والعمليات 2"}],"deskPhones":[{"id":"dp-r4-1","ext":"700","model":"Grandstream Wave / UCM6304A","ipAddress":"192.168.30.70","switchPort":15},{"id":"dp-r4-2","ext":"701","model":"Grandstream Wave / UCM6304A","ipAddress":"192.168.30.71","switchPort":15}],"notes":"غرفة 4 بمساحة 32.7 م² (4.42m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص."},{"id":"room-open-hall","name":"القاعة الكبرى المفتوحة","shortLabel":"القاعة الكبرى المفتوحة","x":55,"y":65,"w":390,"h":390,"dimensionsText":"9.60m × 12.28m","areaSqm":117.9,"owner":"فريق التطوير + طاقم الكول سنتر (5 موظفين) + خدمة العملاء","networkDrops":24,"powerOutlets":28,"doorSide":"right","windows":[{"side":"top"},{"side":"left"}],"equipment":["أسطول الـ 17 محطة عمل (17 workstations) بترانكات كوابل أرضية","3× Dell OptiPlex 3090 Core i5 + 3 شاشات 22\" بكاميرا مدمجة (230,240)","نقطة Wi-Fi AP سقفية + 5 نقاط هواتف VLAN 30","كاميرات CAM-05, CAM-06, CAM-15 (باب الطوارئ الخلفي)"],"occupants":[{"id":"occ-oh-1","name":"فريق خدمة العملاء","role":"خدمة العملاء"},{"id":"occ-oh-2","name":"فريق التسويق والتطوير","role":"التسويق والدعاية"}],"wallJacks":[{"id":"wj-oh-1","jackCode":"PP1-09..12","ipAddress":"192.168.15.21-37","switchPort":9,"vlanId":15,"deviceLabel":"أسطول 17 محطة عمل + Dell OptiPlex"},{"id":"wj-oh-2","jackCode":"PP2-21","ipAddress":"192.168.40.10","switchPort":31,"vlanId":40,"deviceLabel":"Ceiling Wi-Fi AP"}],"deskPhones":[]},{"id":"room-corridor","name":"الممر الداخلي المركزي","shortLabel":"الممر المركزي · ترانك Cat6","x":440,"y":310,"w":530,"h":145,"dimensionsText":"ممر ربط مركزي","areaSqm":38,"owner":"حركة الموظفين والربط الفيزيائي Cat6","networkDrops":0,"powerOutlets":2,"doorSide":"none","isCorridor":true,"equipment":["ترانك Cat6 الرئيسي السماوي المتفرع للمكاتب","كاميرات CAM-12 (شرق), CAM-13 (غرب), CAM-14 (ممر السيرفرات وWC)"],"occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-5-cto","name":"غرفة 5 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 5","x":55,"y":455,"w":185,"h":245,"dimensionsText":"4.54m × 7.39m","areaSqm":33.5,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":8,"powerOutlets":10,"doorSide":"top","windows":[{"side":"left"}],"equipment":["HP Workstation Z440 #1 & #2 (100,570 و 140,570)","3 شاشات HP 22\" بكاميرات مدمجة + لابتوب HP ZBook","طابعة الشبكة HP LaserJet Pro M404n (192.168.10.45 · PP1-07 / Gi1/0/7)","كاميرا CAM-07 (برتقالية صوت وصورة)"],"occupants":[],"wallJacks":[{"id":"wj-r5-1","jackCode":"PP1-07","ipAddress":"192.168.10.45","switchPort":7,"vlanId":10,"deviceLabel":"طابعة HP LaserJet Pro M404n"},{"id":"wj-r5-2","jackCode":"PP2-12","ipAddress":"192.168.10.20","switchPort":29,"vlanId":10,"deviceLabel":"HP Z440 #1 (Proxmox)"},{"id":"wj-r5-3","jackCode":"PP2-13","ipAddress":"192.168.10.21","switchPort":30,"vlanId":10,"deviceLabel":"HP Z440 #2 (NOC 3x22\")"}],"deskPhones":[{"id":"dp-r5-1","ext":"400","model":"Grandstream Wave (سامح ياسين)","ipAddress":"192.168.30.40","switchPort":14},{"id":"dp-r5-2","ext":"401","model":"Grandstream Wave (أحمد عبيد)","ipAddress":"192.168.30.41","switchPort":14}],"notes":"غرفة 5 بمساحة 33.5 م² (4.54m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص."},{"id":"room-6-backend","name":"غرفة 6 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 6","x":240,"y":455,"w":80,"h":245,"dimensionsText":"2.01m × 7.39m","areaSqm":14.8,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"top","equipment":["محطة تطوير بشاشتين","كاميرا CAM-08 (زرقاء)"],"notes":"غرفة 6 بمساحة 14.8 م² (2.01m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص.","occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-7-qa","name":"غرفة 7 — (غير معينة · حدد الإدارة)","shortLabel":"غرفة 7","x":320,"y":455,"w":80,"h":245,"dimensionsText":"1.98m × 7.39m","areaSqm":14.6,"owner":"غير محدد — اختر الإدارة أو القسم","networkDrops":4,"powerOutlets":6,"doorSide":"top","equipment":["معمل هواتف اختبار Android/iOS","كاميرا CAM-09 (زرقاء)"],"notes":"غرفة 7 بمساحة 14.6 م² (1.98m × 7.39m) — جاهزة لتحديد الإدارة والمسؤول من لوحة الفحص.","occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-entrance","name":"بهو الاستقبال والمدخل الرئيسي","shortLabel":"الاستقبال والمدخل الرئيسي","x":520,"y":455,"w":165,"h":245,"dimensionsText":"4.04m × 7.39m","areaSqm":29.8,"owner":"الاستقبال والأمن والحضور","networkDrops":4,"powerOutlets":6,"doorSide":"top","equipment":["كونتر استقبال + منفذ طوارئ أنالوج (FXS-1)","جهاز البصمة ZKTeco Biometric (192.168.10.88:4370)","لوحة إنذار الحريق Honeywell 8 Zones","CAM-10 (برتقالية صوت + Face Detection) + CAM-16 (زرقاء خارجية)"],"occupants":[{"id":"occ-ent-1","name":"الاستقبال والأمن","role":"الاستقبال والأمن"}],"wallJacks":[{"id":"wj-ent-1","jackCode":"PP1-08","ipAddress":"192.168.10.88","switchPort":8,"vlanId":10,"deviceLabel":"جهاز البصمة ZKTeco :4370"}],"deskPhones":[]},{"id":"room-wc-1","name":"WC 1 — دورة مياه الإدارة والضيوف","shortLabel":"WC 1 الإدارة","x":755,"y":455,"w":185,"h":70,"dimensionsText":"5.74m × 2.34m","areaSqm":13.4,"owner":"الإدارة والضيوف","networkDrops":0,"powerOutlets":0,"isWc":true,"doorSide":"left","equipment":["خالية تماماً من أي كاميرات أو نقاط شبكة"],"occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-wc-2","name":"WC 2 — دورة مياه الموظفين","shortLabel":"WC 2 الموظفين","x":755,"y":535,"w":185,"h":75,"dimensionsText":"5.74m × 2.27m","areaSqm":13,"owner":"الموظفون","networkDrops":0,"powerOutlets":0,"isWc":true,"doorSide":"left","equipment":["خالية تماماً من أي كاميرات أو نقاط شبكة"],"occupants":[],"wallJacks":[],"deskPhones":[]},{"id":"room-server","name":"غرفة السيرفرات الرئيسية (27U RACK)","shortLabel":"غرفة السيرفرات · 27U RACK","x":685,"y":620,"w":255,"h":80,"dimensionsText":"5.74m × 1.96m","areaSqm":11.2,"owner":"إدارة التكنولوجيا (سامح ياسين وعماد)","networkDrops":16,"powerOutlets":12,"isServerRoom":true,"doorSide":"top","equipment":["باب مصفح بقفل بيومتري + جهاز فحص I-Pook PK65H وأراجة Root 2×1","كابينة Perla 27U (780,650): ER8411 + Grandstream 604A + Cisco 3850 + 2× Patch Panel","Dell PowerEdge R640 Platinum (820,650) + NVR 16ch WD 4TB Purple (860,650)","CAM-11 (برتقالية صوت وصورة مسلطة على الباب المصفح والراك)"],"uncertainNote":"تشغيل التكييف المخصص 24/7 غير مؤكد — برجاء مراجعة إدارة التكنولوجيا (سامح ياسين).","occupants":[{"id":"occ-srv-1","name":"عماد","role":"إدارة التكنولوجيا"}],"wallJacks":[{"id":"wj-srv-1","jackCode":"RACK-CORE","ipAddress":"192.168.10.1 / .2","switchPort":49,"vlanId":10,"deviceLabel":"ER8411 + Cisco 3850 10G Trunk"},{"id":"wj-srv-2","jackCode":"PP2-09..11","ipAddress":"192.168.10.9 / .10","switchPort":25,"vlanId":10,"deviceLabel":"Dell R640 iDRAC9 + 4×LACP"},{"id":"wj-srv-3","jackCode":"PP2-01..08","ipAddress":"192.168.20.100","switchPort":17,"vlanId":20,"deviceLabel":"Hikvision NVR 16ch + 16 Cameras"}],"deskPhones":[]}]'::jsonb, '[{"id":"fp-27u-rack","roomId":"room-server","label":"27U RACK (Perla)","kind":"rack","x":780,"y":650,"colorHex":"#f59e0b","ip":"192.168.10.1 / .2","invoiceRef":"RedLine #15947 + QTS #1172","detail":"TP-Link ER8411 + Grandstream 604A + Cisco 3850 + 2× Patch Panel 24P — انقر لفتح جرافيك الراك 27U مباشرة","opensRackView":true},{"id":"fp-dell-r640","roomId":"room-server","label":"Dell R640 Platinum","kind":"server","x":820,"y":650,"colorHex":"#06b6d4","ip":"192.168.10.10 (iDRAC .9)","invoiceRef":"QTS #1169 (54,000 ج.م)","detail":"2× Xeon 8160 + 64GB ECC + 4× LACP + iDRAC9 Enterprise","opensRackView":true},{"id":"fp-nvr-16ch","roomId":"room-server","label":"NVR 16ch + 4TB Purple","kind":"nvr","x":860,"y":650,"colorHex":"#6366f1","ip":"192.168.20.100","invoiceRef":"عرض الأصدقاء (55,050 ج.م)","detail":"Hikvision DS-7616NI-I2/16P + قرص WD Purple 4TB (ملاحظة هندسية: سعة 4TB لـ 16 كاميرا 5MP تكفي ~6–8 أيام مستمراً 3-4Mbps أو 15 يوماً فقط بـ Motion Detection / Bitrate مخفض — يلزم التحقق مع عماد)","opensRackView":true},{"id":"fp-wan-lines","roomId":"room-server","label":"WAN1 WE (0227549801) + VF 5G + FXO 0225177224","kind":"wan","x":912,"y":650,"colorHex":"#10b981","ip":"WAN1 / WAN2 / FXO-1","invoiceRef":"WE 0227549801 & 0225177224 + VF #748994","detail":"خط أرضي 1 WE ADSL (0227549801 · 162911334@tedata.net.eg) → ER8411 WAN1 | Vodafone 5G → WAN2 | خط أرضي 2 PSTN (0225177224 · 162892788@tedata.net.eg) → Grandstream 604A FXO-1"},{"id":"fp-z440-1","roomId":"room-5-cto","label":"HP Z440 #1","kind":"workstation","x":100,"y":570,"colorHex":"#6366f1","ip":"192.168.10.20","invoiceRef":"QTS #1169","detail":"HP Workstation Z440 (Proxmox VE 8.x) + شاشات"},{"id":"fp-z440-2","roomId":"room-5-cto","label":"HP Z440 #2 (3×22\")","kind":"workstation","x":140,"y":570,"colorHex":"#6366f1","ip":"192.168.10.21","invoiceRef":"QTS #1169","detail":"محطة مراقبة وتطوير بـ 3 شاشات HP 22\" + لابتوب HP ZBook"},{"id":"fp-printer-m404n","roomId":"room-5-cto","label":"HP LaserJet M404n","kind":"printer","x":195,"y":635,"colorHex":"#f59e0b","ip":"192.168.10.45","invoiceRef":"أصل مكتبي","detail":"طابعة الشبكة المربوطة على المنفذ PP1-07 وCisco Gi1/0/7","opensRackView":true},{"id":"fp-dell-optiplex-3","roomId":"room-open-hall","label":"3× Dell OptiPlex 3090 + 3×22\"","kind":"workstation","x":230,"y":240,"colorHex":"#6366f1","ip":"192.168.15.21-23","invoiceRef":"تكنو ستورز الدقي (39,901 ج.م)","detail":"3× Dell Core i5 Gen 10 + 3× شاشات HP 22\" بكاميرا مدمجة ضمن أسطول 17 محطة عمل"},{"id":"fp-wifi-ap","roomId":"room-open-hall","label":"Ceiling Wi-Fi AP","kind":"wifi","x":280,"y":150,"colorHex":"#38bdf8","ip":"192.168.40.10","detail":"نقطة بث لاسلكي سقفية — VLAN 40 (PP2-21..24)"},{"id":"fp-zkteco","roomId":"room-entrance","label":"ZKTeco البصمة","kind":"biometric","x":560,"y":655,"colorHex":"#e11d48","ip":"192.168.10.88:4370","detail":"جهاز البصمة عند مدخل المعادي (متابعة الإدارة وشؤون المقر وسامح ياسين)"},{"id":"fp-fire-panel","roomId":"room-entrance","label":"Honeywell 8-Zone إنذار حريق","kind":"fire","x":645,"y":655,"colorHex":"#e11d48","detail":"لوحة إنذار الحريق الرئيسية بالاستقبال"}]'::jsonb, '[{"id":"cam-01","code":"CAM-01","roomId":"room-1-exec","location":"مكتب 1 الإدارة التنفيذية (فهد)","x":790,"y":85,"angle":135,"fov":85,"range":120,"hasAudio":true,"model":"Hikvision 5MP Audio IP","ipAddress":"192.168.20.11","nvrChannel":1,"notes":"تغطية مكتب الإدارة التنفيذية وطاولة الاجتماعات بالصوت والصورة"},{"id":"cam-02","code":"CAM-02","roomId":"room-2-finance","location":"مكتب 2 الإدارة المالية (هاني)","x":710,"y":85,"angle":120,"fov":80,"range":110,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.12","nvrChannel":2},{"id":"cam-03","code":"CAM-03","roomId":"room-3-legal","location":"مكتب 3 الشؤون القانونية (محمد مصطفى)","x":635,"y":85,"angle":120,"fov":80,"range":110,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.13","nvrChannel":3},{"id":"cam-04","code":"CAM-04","roomId":"room-4-ops","location":"مكتب 4 العمليات والكباتن (عمرو / موفق)","x":460,"y":85,"angle":130,"fov":85,"range":110,"hasAudio":true,"model":"Hikvision 5MP Audio IP","ipAddress":"192.168.20.14","nvrChannel":4,"notes":"توثيق مقابلات الكباتن بالصوت والصورة"},{"id":"cam-05","code":"CAM-05","roomId":"room-open-hall","location":"القاعة المفتوحة — الزاوية الشمالية الغربية","x":75,"y":85,"angle":135,"fov":95,"range":160,"hasAudio":false,"model":"Hikvision 5MP Wide IP","ipAddress":"192.168.20.15","nvrChannel":5},{"id":"cam-06","code":"CAM-06","roomId":"room-open-hall","location":"القاعة المفتوحة — الزاوية الشمالية الشرقية","x":420,"y":85,"angle":225,"fov":95,"range":160,"hasAudio":false,"model":"Hikvision 5MP Wide IP","ipAddress":"192.168.20.16","nvrChannel":6},{"id":"cam-07","code":"CAM-07","roomId":"room-5-cto","location":"مكتب 5 إدارة التكنولوجيا (سامح ياسين)","x":75,"y":475,"angle":45,"fov":85,"range":120,"hasAudio":true,"model":"Hikvision 5MP Audio IP","ipAddress":"192.168.20.17","nvrChannel":7,"notes":"حماية وتوثيق مكتب إدارة التكنولوجيا وأجهزة Z440"},{"id":"cam-08","code":"CAM-08","roomId":"room-6-backend","location":"مكتب 6 هندسة النظم الخلفية","x":250,"y":475,"angle":60,"fov":80,"range":110,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.18","nvrChannel":8},{"id":"cam-09","code":"CAM-09","roomId":"room-7-qa","location":"مكتب 7 جودة التطبيقات","x":330,"y":475,"angle":60,"fov":80,"range":110,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.19","nvrChannel":9},{"id":"cam-10","code":"CAM-10","roomId":"room-entrance","location":"بهو الاستقبال والمدخل الرئيسي","x":535,"y":475,"angle":60,"fov":90,"range":130,"hasAudio":true,"model":"Hikvision 5MP Audio + Face","ipAddress":"192.168.20.20","nvrChannel":10,"notes":"كشف الوجوه + الصوت عند باب الدخول الذكي"},{"id":"cam-11","code":"CAM-11","roomId":"room-server","location":"غرفة السيرفرات والراك 27U","x":705,"y":635,"angle":30,"fov":85,"range":110,"hasAudio":true,"model":"Hikvision 5MP Audio IP","ipAddress":"192.168.20.21","nvrChannel":11,"notes":"تنبيه عدم يقين: عدد الكاميرات الصوتية 4 أم 5 (CAM-01,04,07,10,11) — يحتاج تأكيد سامح ياسين."},{"id":"cam-12","code":"CAM-12","roomId":"room-corridor","location":"الممر الرئيسي — قطاع الشرق","x":740,"y":350,"angle":180,"fov":90,"range":150,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.22","nvrChannel":12},{"id":"cam-13","code":"CAM-13","roomId":"room-corridor","location":"الممر الرئيسي — قطاع الغرب","x":480,"y":350,"angle":0,"fov":90,"range":150,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.23","nvrChannel":13},{"id":"cam-14","code":"CAM-14","roomId":"room-corridor","location":"ممر السيرفرات ودورات المياه","x":710,"y":430,"angle":90,"fov":85,"range":120,"hasAudio":false,"model":"Hikvision 5MP IP Camera","ipAddress":"192.168.20.24","nvrChannel":14},{"id":"cam-15","code":"CAM-15","roomId":"room-open-hall","location":"باب الطوارئ والخروج الخلفي بالقاعة","x":60,"y":380,"angle":45,"fov":85,"range":110,"hasAudio":false,"model":"Hikvision 5MP Bullet IP","ipAddress":"192.168.20.25","nvrChannel":15},{"id":"cam-16","code":"CAM-16","roomId":"room-entrance","location":"الواجهة الخارجية ومدخل العمارة والشارع","x":670,"y":690,"angle":270,"fov":90,"range":140,"hasAudio":false,"model":"Hikvision 5MP Bullet IR 50m","ipAddress":"192.168.20.26","nvrChannel":16}]'::jsonb, '[{"id":"voip-ext-100","ext":"EXT 100","roomId":"room-1-exec","label":"فهد — الإدارة التنفيذية","x":890,"y":170,"model":"Grandstream Wave","vlanPort":"قطاع 1xx · VLAN 30 / Wave"},{"id":"voip-ext-300","ext":"EXT 300","roomId":"room-3-legal","label":"محمد مصطفى — الشؤون القانونية","x":660,"y":175,"model":"Grandstream Wave / UCM6304A","vlanPort":"قطاع 3xx · PP1-15 · VLAN 30"},{"id":"voip-ext-400","ext":"EXT 400","roomId":"room-5-cto","label":"سامح ياسين — إدارة التكنولوجيا","x":195,"y":515,"model":"Grandstream Wave Desktop/Mobile","vlanPort":"قطاع 4xx · PP1-14 · Cisco Gi1/0/14 PoE+"},{"id":"voip-ext-401","ext":"EXT 401","roomId":"room-5-cto","label":"أحمد عبيد — إدارة التكنولوجيا","x":195,"y":575,"model":"Grandstream Wave / UCM6304A","vlanPort":"قطاع 4xx · PP1-14 · VLAN 30"},{"id":"voip-ext-700","ext":"EXT 700","roomId":"room-4-ops","label":"عمرو — إدارة العمليات","x":525,"y":175,"model":"Grandstream Wave / UCM6304A","vlanPort":"قطاع 7xx · PP1-15 · VLAN 30"},{"id":"voip-ext-701","ext":"EXT 701","roomId":"room-4-ops","label":"موفق — إدارة العمليات","x":580,"y":175,"model":"Grandstream Wave / UCM6304A","vlanPort":"قطاع 7xx · PP1-15 · VLAN 30"}]'::jsonb, '[]'::jsonb
) ON CONFLICT (id) DO UPDATE SET rooms = EXCLUDED.rooms, cameras = EXCLUDED.cameras, devices = EXCLUDED.devices, updated_at = NOW();

CREATE TABLE IF NOT EXISTS public.meshawir_rack_devices (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  u_position INTEGER NOT NULL DEFAULT 1,
  u_height INTEGER NOT NULL DEFAULT 1,
  name TEXT NOT NULL,
  model TEXT DEFAULT '',
  device_category TEXT DEFAULT '',
  serial_number TEXT DEFAULT '',
  ip_management TEXT DEFAULT '',
  mac_address TEXT DEFAULT '',
  power_watts INTEGER DEFAULT 0,
  operating_temp_c INTEGER DEFAULT 0,
  status TEXT DEFAULT 'online',
  notes TEXT DEFAULT ''
);

INSERT INTO public.meshawir_rack_devices (id, company_id, u_position, u_height, name, model, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'patch-panel-1', 'default-company', 1, 1, 'Patch Panel 24 Port #1', 'Cat6 24-Port 1U Patch Panel', 'patch_panel', 'PP1-24P-01', 'Passive', 'Passive', 0, 22, 'online', 'المنفذ PP1-07 مخصص لطابعة HP LaserJet Pro M404n بمكتب 5'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;
INSERT INTO public.meshawir_rack_devices (id, company_id, u_position, u_height, name, model, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'cisco-switch-48', 'default-company', 1, 1, 'Cisco Catalyst 3850-48P PoE+', 'WS-C3850-48P-S Dual 715W', 'switch', 'FCW2148L0P9', '192.168.10.2', 'F4:0F:1B:7A:48:00', 340, 31, 'online', 'يدير جميع الـ VLANs (10, 15, 20, 30, 40, 50, 90-92, 99) ويربط ER8411 و604A وR640'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;
INSERT INTO public.meshawir_rack_devices (id, company_id, u_position, u_height, name, model, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'patch-panel-2', 'default-company', 1, 1, 'Patch Panel 24 Port #2', 'Cat6 24-Port 1U Patch Panel', 'patch_panel', 'PP2-24P-02', 'Passive', 'Passive', 0, 22, 'online', 'توصيلات الكاميرات والواي فاي والسيرفرات مفحوصة بـ I-Pook PK65H'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;
INSERT INTO public.meshawir_rack_devices (id, company_id, u_position, u_height, name, model, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'dell-r640', 'default-company', 1, 1, 'Dell PowerEdge R640 + HP Z440 Vault', 'PowerEdge R640 (2x Xeon 8160 48C, 64GB ECC) + Z440 #1', 'server', '7X9K4R2 / Z440-01', '192.168.10.10 (iDRAC: .9 | Z440: .20)', 'D8:9E:F3:11:42:01', 560, 35, 'online', '4 منافذ LACP + iDRAC9 + Proxmox VE 8.x + حاويات Docker + خزنة الباك أب 3:00 ص'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;
INSERT INTO public.meshawir_rack_devices (id, company_id, u_position, u_height, name, model, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'rack-spacer-empty', 'default-company', 1, 3, '3U Airflow & Expansion Bay', 'Clear Airflow Separation Bay', 'spacer', 'EMPTY-3U-BAY', 'N/A', 'N/A', 0, 23, 'online', 'عزل حراري حقيقي بعرض الراك بين R640 وأجهزة الصوت والمراقبة مع إظهار قضبان الراك'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;
INSERT INTO public.meshawir_rack_devices (id, company_id, u_position, u_height, name, model, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'nvr-16-ch', 'default-company', 1, 1, 'Hikvision 16-Channel 4K NVR', 'DS-7616NI-I2/16P', 'nvr', 'HK-NVR-16-01', '192.168.20.100', 'C4:2F:90:3A:55:12', 140, 29, 'online', '16 قناة بدقة 5MP (منها 4 صوتية) + مخرج HDMI/VGA لشاشات المراقبة على VLAN 20'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;
INSERT INTO public.meshawir_rack_devices (id, company_id, u_position, u_height, name, model, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'grandstream-pbx-604a', 'default-company', 1, 1, 'Grandstream UCM6304A ("604A") IP PBX', 'Grandstream UCM6304A Enterprise IP PBX', 'pbx', 'GS-604A-MAADI', 'https://192.168.30.1:8089', '00:0B:82:94:12:3C', 45, 26, 'online', 'جديد ومشترى ومفعّل: يظهر شاشة LCD + WAN + LAN (Gi1/0/13) + الخط الأرضي الثاني راكب على FXO-1 + استقبال 100 على FXS-1'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;
INSERT INTO public.meshawir_rack_devices (id, company_id, u_position, u_height, name, model, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (
  'tplink-er8411-fw', 'default-company', 1, 1, 'TP-Link ER8411 Enterprise Router & Firewall', 'TP-Link Omada ER8411 10G Multi-WAN Router & Firewall', 'firewall', 'TPL-ER8411-01', '192.168.10.1', '70:4C:A5:10:E2:80', 60, 28, 'online', 'جديد ومشترى ومفعّل: يربط WAN1 (خط أرضي 1 WE ADSL) + WAN2 (Vodafone 5G) + WAN3 (جاهز لفايبر WE L3VPN) + ترنك LAN إلى سيسكو 3850'
) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;

CREATE TABLE IF NOT EXISTS public.meshawir_rack_ports (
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
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'er8411-p2', 'default-company', 'tplink-er8411-fw', 2, 'WAN2 (RJ45)', 'active', 'راوتر Vodafone 5G (فودافون الجيل الخامس)', 'uplink', 'باقة إنترنت Vodafone 5G بالمقر', '192.168.8.1 (Gateway)', '70:4C:A5:10:E2:82', 'WAN2 - Vodafone 5G', 90, '1000 Mbps Full', 0, 'red', NULL, 'شغال فعلياً الآن على ER8411 لموازنة الأحمال والسرعة العالية والطوارئ'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'er8411-p3', 'default-company', 'tplink-er8411-fw', 3, 'WAN3 (SFP+)', 'standby', 'مسار فايبر المصرية للاتصالات WE L3VPN 24Mbps', 'uplink', 'سنترال المعادي ↔ القرية الذكية (PO 6078927)', '10.240.18.2', '70:4C:A5:10:E2:83', 'VLAN 90 - WE L3VPN', 90, '10G SFP+ Ready', 0, 'cyan', NULL, 'منفذ جاهز لوصول خط الفايبر خلال 4–6 أسابيع'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'er8411-p4', 'default-company', 'tplink-er8411-fw', 4, 'LAN1 Trunk (10G SFP+)', 'active', 'ترنك الشبكة الرئيسي ↔ سويتش سيسكو 3850 (Gi1/0/33)', 'switch', 'قلب الشبكة الداخلية وتوزيع جميع VLANs', '192.168.10.1', '70:4C:A5:10:E2:84', 'All VLANs 802.1Q Trunk', 10, '10G Full Duplex', 0, 'blue', NULL, 'يمرر قواعد الجدار الناري وعزل الشبكات لكل أجهزة المقر'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p1', 'default-company', 'grandstream-pbx-604a', 1, 'LAN (Gigabit)', 'active', 'سويتش سيسكو 3850 منفذ Gi1/0/13', 'switch', 'جهات اتصال القطاعات (100 الإدارة التنفيذية · 300 الشؤون القانونية · 400-401 التكنولوجيا · 700-701 العمليات)', '192.168.30.1', '00:0B:82:94:12:3C', 'VLAN 30 - VoIP PBX', 30, '1000 Mbps Full', 0, 'green', 13, 'واجهة الإدارة https://192.168.30.1:8089 + Grandstream Wave'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p2', 'default-company', 'grandstream-pbx-604a', 2, 'WAN (SIP)', 'active', 'واجهة VoIP عبر TP-Link ER8411', 'firewall', 'دعم خطوط SIP والمكالمات المشفرة', '192.168.30.2', '00:0B:82:94:12:3D', 'VLAN 30 - VoIP PBX', 30, '1000 Mbps Full', 0, 'green', NULL, 'جاهز لربط SIP Trunks'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p3', 'default-company', 'grandstream-pbx-604a', 3, 'FXO-1 (PSTN)', 'active', 'الخط الأرضي الثاني بالمعادي (0225177224)', 'uplink', 'مكالمات الركاب والكباتن والاستقبال (IVR)', '0225177224 (FXO-1)', 'Analog FXO-1', 'VLAN 30 - VoIP PBX', 30, 'Analog PSTN', 0, 'amber', NULL, 'الخط الأرضي الثاني 0225177224 (162892788@tedata.net.eg) موصل وشغال الآن'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p4', 'default-company', 'grandstream-pbx-604a', 4, 'FXO-2..4', 'standby', 'منافذ خطوط أرضية للتوسع المستقبلي', 'uplink', 'احتياطي 3 خطوط خارجية', 'PSTN Expansion', 'Analog FXO 2-4', 'VLAN 30 - VoIP PBX', 30, 'Analog PSTN', 0, 'slate', NULL, 'جاهزة لإضافة خطوط خدمة عملاء إضافية'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p5', 'default-company', 'grandstream-pbx-604a', 5, 'FXS-1 (Analog Port)', 'standby', 'منفذ FXS-1 الأنالوج المباشر بالمقر', 'voip_phone', 'متاح لربط فاكس أو هاتف طوارئ أنالوج (تحويلة 100 — فهد)', 'Analog FXS-1', 'Analog FXS-1', 'VLAN 30 - VoIP PBX', 30, 'Analog FXS', 0, 'green', NULL, 'يعمل في الطوارئ عند انقطاع الشبكة — قطاع 100 الإدارة التنفيذية'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'gs604a-p6', 'default-company', 'grandstream-pbx-604a', 6, 'FXS-2', 'free', 'متاح لهاتف طوارئ إضافي', 'voip_phone', 'غير مخصص', '', 'Analog FXS-2', 'VLAN 30 - VoIP PBX', 30, 'Analog FXS', 0, 'slate', NULL, 'تذكرة MSH-IT-2026-084 لاستكمال ترقيم القطاعات وIVR'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p1', 'default-company', 'cisco-switch-48', 1, 'Gi1/0/1', 'active', 'محطة عمل عماد (إدارة التكنولوجيا)', 'workstation', 'مكتب 5 — إدارة التكنولوجيا (PP1-01)', '192.168.10.12', 'A4:BB:6D:10:01:01', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 1, 'إدارة التكنولوجيا'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p2', 'default-company', 'cisco-switch-48', 2, 'Gi1/0/2', 'active', 'محطة عمل سامح ياسين (إدارة التكنولوجيا)', 'workstation', 'مكتب 5 — إدارة التكنولوجيا (PP1-02)', '192.168.10.11', 'A4:BB:6D:10:01:02', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 2, 'إدارة التكنولوجيا'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p3', 'default-company', 'cisco-switch-48', 3, 'Gi1/0/3', 'active', 'جهاز محمد مصطفى (الشؤون القانونية)', 'workstation', 'مكتب 4/6 — الشؤون القانونية (PP1-03)', '192.168.10.13', 'A4:BB:6D:10:01:03', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 3, 'ملفات قيمة تك وLTRA وITIDA'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p4', 'default-company', 'cisco-switch-48', 4, 'Gi1/0/4', 'active', 'جهاز هاني (الإدارة المالية)', 'workstation', 'مكتب 2 — الإدارة المالية (PP1-04)', '192.168.10.14', 'A4:BB:6D:10:01:04', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 4, 'بوابة الضرائب ETA وبوابة فوري'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p5', 'default-company', 'cisco-switch-48', 5, 'Gi1/0/5', 'active', 'جهاز موفق (إدارة العمليات)', 'workstation', 'مكتب 3 — غرفة عمليات 4B (PP1-05)', '192.168.10.15', 'A4:BB:6D:10:01:05', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 5, 'متابعة الرحلات وطوارئ SOS'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p6', 'default-company', 'cisco-switch-48', 6, 'Gi1/0/6', 'active', 'جهاز عمرو (إدارة العمليات)', 'workstation', 'مكتب 3 — غرفة عمليات 4B (PP1-06)', '192.168.10.16', 'A4:BB:6D:10:01:06', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 6, 'إدارة الكباتن والحوافز'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p7', 'default-company', 'cisco-switch-48', 7, 'Gi1/0/7', 'active', 'طابعة ليزر شبكية HP LaserJet Pro M404n', 'printer', 'مكتب 5 — مخرج الغرفة Room Drop PP1-07', '192.168.10.45', '3C:2A:F4:88:40:07', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'orange', 7, 'المنفذ المرجعي لطابعة التقارير والعقود وبوالص الشحن'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p8', 'default-company', 'cisco-switch-48', 8, 'Gi1/0/8', 'active', 'جهاز كول سنتر #1 (Dell OptiPlex Core i5)', 'workstation', 'القاعة المفتوحة — مقعد 1 (PP1-08)', '192.168.15.21', 'B8:CA:3A:15:00:08', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Full', 0, 'indigo', 8, 'شاشة HP 22" بكاميرا مدمجة'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p9', 'default-company', 'cisco-switch-48', 9, 'Gi1/0/9', 'active', 'جهاز كول سنتر #2 (Dell OptiPlex Core i5)', 'workstation', 'القاعة المفتوحة — مقعد 2 (PP1-09)', '192.168.15.22', 'B8:CA:3A:15:00:09', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Full', 0, 'indigo', 9, 'شاشة HP 22" بكاميرا مدمجة'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p10', 'default-company', 'cisco-switch-48', 10, 'Gi1/0/10', 'active', 'جهاز كول سنتر #3 (Dell OptiPlex Core i5)', 'workstation', 'القاعة المفتوحة — مقعد 3 (PP1-10)', '192.168.15.23', 'B8:CA:3A:15:00:10', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Full', 0, 'indigo', 10, 'شاشة HP 22" بكاميرا مدمجة'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p11', 'default-company', 'cisco-switch-48', 11, 'Gi1/0/11', 'standby', 'مخرج كول سنتر #4 (توسعة +5 أجهزة Dell)', 'workstation', 'القاعة المفتوحة — مقعد 4 (PP1-11)', '192.168.15.24', '', 'VLAN 15 - كول سنتر', 15, 'Auto 1G Ready', 0, 'indigo', 11, 'ضمن خطة استكمال 8 مقاعد فورية'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p12', 'default-company', 'cisco-switch-48', 12, 'Gi1/0/12', 'standby', 'مخرج كول سنتر #5 / إدارة العمليات', 'workstation', 'القاعة المفتوحة — مقعد 5 (PP1-12)', '192.168.15.25', '', 'VLAN 15 - كول سنتر', 15, 'Auto 1G Ready', 0, 'indigo', 12, 'خرائط حرارية وتقارير التشغيل'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p13', 'default-company', 'cisco-switch-48', 13, 'Gi1/0/13', 'active', 'سنترال جراند ستريم Grandstream 604A (LAN)', 'pbx', 'راك U19 — السنترال المركزي (PP1-13)', '192.168.30.1', '00:0B:82:94:12:3C', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps Full', 0, 'green', 13, 'شغال ومربوط بالخط الأرضي الثاني 0225177224'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p14', 'default-company', 'cisco-switch-48', 14, 'Gi1/0/14', 'active', 'إدارة التكنولوجيا (400 سامح ياسين · 401 أحمد عبيد)', 'voip_phone', 'مكتب 5 — قطاع التكنولوجيا 4xx (PP1-14 · Wave + IP)', '192.168.30.11', '00:0B:82:AA:30:14', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps PoE+', 8.4, 'green', 14, 'تحويلات إدارة التكنولوجيا (400 و401)'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p15', 'default-company', 'cisco-switch-48', 15, 'Gi1/0/15', 'active', 'الإدارة التنفيذية والقانونية والعمليات (100 فهد · 300 قانونية · 700-701 عمليات)', 'voip_phone', 'غرف 1–4 (PP1-15 · Wave + IP)', '192.168.30.13', '00:0B:82:AA:30:15', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps PoE+', 12.6, 'green', 15, 'أرقام القطاعات الفعالة (100 و300 و700 و701)'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p16', 'default-company', 'cisco-switch-48', 16, 'Gi1/0/16', 'standby', 'توسعة قطاع التشغيل والكول سنتر (702+ مستقبلاً)', 'voip_phone', 'القاعة الكبرى المفتوحة (PP1-16)', '192.168.30.17', '00:0B:82:AA:30:16', 'VLAN 30 - سنترال VoIP', 30, '1000 Mbps PoE+', 0, 'green', 16, 'جاهز لإضافة تحويلات الموظفين الجدد ضمن قطاع 7xx'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p17', 'default-company', 'cisco-switch-48', 17, 'Gi1/0/17', 'active', 'مسجل كاميرات Hikvision 16ch 4K NVR', 'nvr', 'راك U20 — غرفة السيرفرات (PP2-01)', '192.168.20.100', 'C4:2F:90:3A:55:12', 'VLAN 20 - كاميرات CCTV', 20, '1000 Mbps Full', 0, 'purple', 1, 'معزول بالكامل على VLAN 20'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p18', 'default-company', 'cisco-switch-48', 18, 'Gi1/0/18', 'active', 'كاميرات 1 و 2 (المدخل والاستقبال صوتية)', 'camera', 'المدخل والاستقبال (PP2-02)', '192.168.20.11', 'C4:2F:90:20:01:02', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11.2, 'purple', 2, 'كاميرا 2 مزودة بميكروفون صوتي'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p19', 'default-company', 'cisco-switch-48', 19, 'Gi1/0/19', 'active', 'كاميرات 3 و 4 (البصمة وغرفة السيرفرات صوتية)', 'camera', 'ممر السيرفرات (PP2-03)', '192.168.20.13', 'C4:2F:90:20:03:04', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11.4, 'purple', 3, 'كاميرا 4 صوتية على باب غرفة السيرفرات'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p20', 'default-company', 'cisco-switch-48', 20, 'Gi1/0/20', 'active', 'كاميرات 5 و 6 (داخل السيرفرات + القاعة ركن 1)', 'camera', 'غرفة السيرفرات والقاعة (PP2-04)', '192.168.20.15', 'C4:2F:90:20:05:06', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 10.8, 'purple', 4, 'مراقبة راك 27U من الداخل'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p21', 'default-company', 'cisco-switch-48', 21, 'Gi1/0/21', 'active', 'كاميرات 7 و 8 (القاعة المفتوحة أركان 2 و 3)', 'camera', 'القاعة الكبرى (PP2-05)', '192.168.20.17', 'C4:2F:90:20:07:08', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 10.5, 'purple', 5, 'تغطية شاملة للكول سنتر'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p22', 'default-company', 'cisco-switch-48', 22, 'Gi1/0/22', 'active', 'كاميرات 9 و 10 (القاعة ركن 4 + عمليات صوتية)', 'camera', 'القاعة والعمليات (PP2-06)', '192.168.20.19', 'C4:2F:90:20:09:10', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11.2, 'purple', 6, 'كاميرا 10 صوتية بغرفة العمليات'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p23', 'default-company', 'cisco-switch-48', 23, 'Gi1/0/23', 'active', 'كاميرات 11 و 12 (الممر + المالية ومكتب 5 صوتية)', 'camera', 'الممر ومكتب 5 (PP2-07)', '192.168.20.21', 'C4:2F:90:20:11:12', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 11, 'purple', 7, 'كاميرا 12 صوتية'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p24', 'default-company', 'cisco-switch-48', 24, 'Gi1/0/24', 'active', 'كاميرات 13–16 (QA، المطبخ، الواجهة، الطابعة)', 'camera', 'باقي المقر (PP2-08)', '192.168.20.23', 'C4:2F:90:20:13:16', 'VLAN 20 - كاميرات CCTV', 20, '100 Mbps PoE+', 14.5, 'purple', 8, 'مكتمل بكاميرات الأصدقاء 5MP'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p25', 'default-company', 'cisco-switch-48', 25, 'Gi1/0/25', 'active', 'Dell PowerEdge R640 — LACP Link 1', 'server', 'راك U24 — سيرفر الإنتاج (PP2-17)', '192.168.10.10', 'D8:9E:F3:11:42:01', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', 17, 'عضو في تجميع 4Gbps LACP'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p26', 'default-company', 'cisco-switch-48', 26, 'Gi1/0/26', 'active', 'Dell PowerEdge R640 — LACP Link 2', 'server', 'راك U24 — سيرفر الإنتاج', '192.168.10.10', 'D8:9E:F3:11:42:02', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', NULL, 'عضو في تجميع 4Gbps LACP'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p27', 'default-company', 'cisco-switch-48', 27, 'Gi1/0/27', 'active', 'Dell PowerEdge R640 — LACP Link 3', 'server', 'راك U24 — سيرفر الإنتاج', '192.168.10.10', 'D8:9E:F3:11:42:03', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', NULL, 'عضو في تجميع 4Gbps LACP'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p28', 'default-company', 'cisco-switch-48', 28, 'Gi1/0/28', 'active', 'Dell PowerEdge R640 — LACP Link 4', 'server', 'راك U24 — سيرفر الإنتاج', '192.168.10.10', 'D8:9E:F3:11:42:04', 'VLAN 50 - سيرفرات', 50, '1000 Mbps LACP', 0, 'cyan', NULL, 'عضو في تجميع 4Gbps LACP'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p29', 'default-company', 'cisco-switch-48', 29, 'Gi1/0/29', 'active', 'وحدة إدارة سيرفر ديل iDRAC9 Enterprise', 'server', 'راك U24 — إدارة خارج النطاق OOB', '192.168.10.9', 'D8:9E:F3:11:42:09', 'VLAN 99 - إدارة معزولة', 99, '1000 Mbps Full', 0, 'red', NULL, 'تحكم وإعادة تشغيل السيرفر عن بعد'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p30', 'default-company', 'cisco-switch-48', 30, 'Gi1/0/30', 'active', 'محطة/سيرفر HP Z440 #1 (Proxmox VE & Docker)', 'server', 'راك U24 — بيئة الحاويات وخزنة الباك أب (PP2-18)', '192.168.10.20', 'E4:11:5B:C9:88:10', 'VLAN 50 - سيرفرات', 50, '1000 Mbps Full', 0, 'cyan', 18, 'تشغيل Proxmox VE 8.x + Docker + النسخ الليلي 3:00 ص'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p31', 'default-company', 'cisco-switch-48', 31, 'Gi1/0/31', 'active', 'خزنة مراقبة HP Z440 #2 (مكتب 5 — 3 شاشات)', 'workstation', 'مكتب 5 — إدارة ومراقبة (PP1-19)', '192.168.10.22', 'E4:11:5B:C9:88:22', 'VLAN 50 - سيرفرات', 50, '1000 Mbps Full', 0, 'cyan', 19, 'محطة التطوير والمراقبة الثلاثية'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p32', 'default-company', 'cisco-switch-48', 32, 'Gi1/0/32', 'active', 'جهاز البصمة والحضور ZKTeco Biometric', 'workstation', 'مدخل المقر — الإدارة وشؤون المقر (PP1-20)', '192.168.10.88', '00:17:61:10:88:32', 'VLAN 10 - إدارة وموظفون', 10, '100 Mbps Full', 0, 'blue', 20, 'بورت 4370 لبرنامج الحضور — إدارة التكنولوجيا'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p33', 'default-company', 'cisco-switch-48', 33, 'Gi1/0/33', 'active', 'جدار الحماية والراوتر TP-Link ER8411 (LAN Trunk)', 'firewall', 'راك U18 — البوابة الأمنية المركزية', '192.168.10.1', '70:4C:A5:10:E2:80', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Trunk', 0, 'yellow', NULL, 'يربط ER8411 بالسويتش لتمرير إنترنت WE ADSL + Vodafone 5G'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p34', 'default-company', 'cisco-switch-48', 34, 'Gi1/0/34', 'standby', 'منفذ احتياطي لإدارة VLAN 99 / اختبار WireGuard', 'firewall', 'بيئة عزل واختبار داخلية', '192.168.10.3', '', 'VLAN 99 - إدارة معزولة', 99, '1000 Mbps Full', 0, 'red', NULL, 'منفذ إدارة واختبار معزول احتياطي'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p35', 'default-company', 'cisco-switch-48', 35, 'Gi1/0/35', 'standby', 'مكتب البرمجة وضمان الجودة (شاغر — غرفة 7)', 'workstation', 'غرفة 7 — QA & Dev (PP1-21)', '192.168.10.35', '', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 21, 'مجهز لاختبار تطبيقات 4B ووكالة ودارو'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p36', 'default-company', 'cisco-switch-48', 36, 'Gi1/0/36', 'standby', 'مكتب الشؤون الإدارية (شاغر — غرفة 6)', 'workstation', 'غرفة 6 — شؤون المقر (PP1-22)', '192.168.10.36', '', 'VLAN 10 - إدارة وموظفون', 10, '1000 Mbps Full', 0, 'blue', 22, 'جاهز لتسكين الشؤون الإدارية'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p37', 'default-company', 'cisco-switch-48', 37, 'Gi1/0/37', 'active', 'أكسس بوينت واي فاي Ubiquiti UniFi AP #1', 'access_point', 'سقف الصالة والاستقبال (PP2-21)', '192.168.10.150', '74:83:C2:40:37:01', 'VLAN 40 - واي فاي', 40, '1000 Mbps PoE+', 15.4, 'white', 21, 'بث شبكة الموظفين وشبكة الضيوف المعزولة'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p38', 'default-company', 'cisco-switch-48', 38, 'Gi1/0/38', 'standby', 'أكسس بوينت واي فاي UniFi AP #2 (غرف الإدارة)', 'access_point', 'سقف الممر الإداري (PP2-22)', '192.168.10.151', '', 'VLAN 40 - واي فاي', 40, 'PoE+ Ready', 0, 'white', 22, 'جاهز للتوسع في التغطية اللاسلكية'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p45', 'default-company', 'cisco-switch-48', 45, 'Gi1/0/45', 'active', 'دائرة 4B المباشرة الأساسية (WE Fiber PRI-4821)', 'uplink', 'سنترال المعادي ↔ سحابة 4B', '10.10.40.10', '00:1A:A1:91:45:01', 'VLAN 90-92 خطوط WE و4B', 91, '1000 Mbps Full', 0, 'cyan', NULL, 'اختبار زمن التأخير < 5ms'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p46', 'default-company', 'cisco-switch-48', 46, 'Gi1/0/46', 'standby', 'دائرة طوارئ 4B الاحتياطية (DR-4822)', 'uplink', 'مسار التحويل الفوري DR', '10.10.40.11', '00:1A:A1:92:46:01', 'VLAN 90-92 خطوط WE و4B', 92, '1000 Mbps Full', 0, 'orange', NULL, 'Failover تلقائي عند انقطاع الخط الأساسي'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p47', 'default-company', 'cisco-switch-48', 47, 'Gi1/0/47', 'active', 'إدارة السويتش Console / OOB Port', 'switch', 'إدارة شبكة المعادي', '192.168.10.2', 'F4:0F:1B:7A:48:47', 'VLAN 99 - إدارة معزولة', 99, '1000 Mbps Full', 0, 'red', NULL, 'SSH Management لسامح ياسين وعماد — بانتظار تنظيف وتثبيت جدول 1–48'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p48', 'default-company', 'cisco-switch-48', 48, 'Gi1/0/48', 'active', 'خط تجميع فايبر WE (24Mbps L3VPN Hub - PO 6078927)', 'uplink', 'المعادي ↔ القرية الذكية و6 محافظات', '10.50.10.1', '00:1A:A1:90:48:01', 'VLAN 90-92 خطوط WE و4B', 90, '1000 Mbps Full', 0, 'cyan', NULL, 'توريد 4–6 أسابيع عبر أحمد محرم'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p39', 'default-company', 'cisco-switch-48', 39, 'Gi1/0/39', 'free', 'مخرج توسعة القاعة الكبرى #1', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.39', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p40', 'default-company', 'cisco-switch-48', 40, 'Gi1/0/40', 'free', 'مخرج توسعة القاعة الكبرى #2', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.40', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p41', 'default-company', 'cisco-switch-48', 41, 'Gi1/0/41', 'free', 'مخرج توسعة القاعة الكبرى #3', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.41', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p42', 'default-company', 'cisco-switch-48', 42, 'Gi1/0/42', 'free', 'مخرج توسعة القاعة الكبرى #4', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.42', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p43', 'default-company', 'cisco-switch-48', 43, 'Gi1/0/43', 'free', 'مخرج توسعة القاعة الكبرى #5', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.43', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;
INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (
  'c3850-p44', 'default-company', 'cisco-switch-48', 44, 'Gi1/0/44', 'free', 'مخرج توسعة القاعة الكبرى #6', 'workstation', 'القاعة المفتوحة (التوسع لـ 17 مقعداً)', '192.168.15.44', '', 'VLAN 15 - كول سنتر', 15, '1000 Mbps Auto', 0, 'slate', NULL, 'جاهز للتشغيل والتوصيل عند إضافة أجهزة جديدة تحت إشراف عماد'
) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;

-- ----------------------------------------------------------------------------
-- 12. FIELD PARTNERS DIRECTORY & VEHICLE INSPECTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.partners_4b (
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
) ON CONFLICT (id) DO UPDATE SET name_ar = EXCLUDED.name_ar, branches = EXCLUDED.branches, inspections_count = EXCLUDED.inspections_count;
INSERT INTO public.partners_4b (id, company_id, partner_code, name_ar, name_en, category_id, tier_id, status, contact_person, phone, email, governorate, address, account_manager_name, branches, partner_staff, linked_user_id, linked_username, inspections_count, created_at) VALUES (
  'prt-perfect-002', 'default-company', 'PRT-PRF-002', 'مغسلة بيرفكت لغسيل السيارات', 'Perfect Car Wash & Detailing Hub', 'community', 'silver', 'active', 'ياسر عبد الفتاح', '+20 101 553 2040', 'care@perfect-wash.example', 'القاهرة', 'مدينة نصر، الحي العاشر، محور المشير طنطاوي', 'موفق', '[{"id":"br-prf-01","branchCode":"BR-PRTPRF002-01","branchName":"محطة بيرفكت الرئيسية — محور المشير","governorate":"القاهرة","district":"مدينة نصر","address":"محور المشير طنطاوي، بجوار بوابة الخدمة الشرقية","workingHours":"يومياً 08:00 صباحاً — 12:00 منتصف الليل","branchManagerName":"ياسر عبد الفتاح","branchManagerPhone":"+20 101 553 2040","dailyCapacityVehicles":45,"isMainBranch":true,"active":true}]'::jsonb, '[{"id":"st-prf-1","name":"ياسر عبد الفتاح","roleTitle":"مشرف جودة الغسيل والفحص الظاهري","department":"تشغيل وفحص","phone":"+20 101 553 2040","branchName":"محطة بيرفكت الرئيسية — محور المشير","internalLiaisonName":"موفق"}]'::jsonb, 'acc-partner-perfect', 'prt_perfect', 1, '2026-10-01'
) ON CONFLICT (id) DO UPDATE SET name_ar = EXCLUDED.name_ar, branches = EXCLUDED.branches, inspections_count = EXCLUDED.inspections_count;
INSERT INTO public.partners_4b (id, company_id, partner_code, name_ar, name_en, category_id, tier_id, status, contact_person, phone, email, governorate, address, account_manager_name, branches, partner_staff, linked_user_id, linked_username, inspections_count, created_at) VALUES (
  'prt-alqasr-003', 'default-company', 'PRT-KSR-003', 'مركز القصر السريع للإطارات والميكانيكا', 'Al-Qasr Express Tires & Auto Service', 'automotive', 'platinum', 'active', 'وائل صابر (مدير المحطة)', '+20 111 784 3300', 'service@alqasr-tires.example', 'الجيزة', 'المهندسين، شارع جامعة الدول العربية، تقاطع شهاب', 'عمرو', '[{"id":"br-ksr-01","branchCode":"BR-PRTKSR003-01","branchName":"فرع المهندسين الرئيسي","governorate":"الجيزة","district":"المهندسين","address":"شارع جامعة الدول العربية، تقاطع شهاب","workingHours":"يومياً 09:00 صباحاً — 11:00 مساءً","branchManagerName":"وائل صابر","branchManagerPhone":"+20 111 784 3300","dailyCapacityVehicles":32,"isMainBranch":true,"active":true},{"id":"br-ksr-02","branchCode":"BR-PRTKSR003-02","branchName":"فرع 6 أكتوبر — المحور المركزي","governorate":"الجيزة","district":"6 أكتوبر","address":"المحور المركزي، خلف مول العرب، قطعة 14","workingHours":"يومياً 10:00 صباحاً — 10:00 مساءً","branchManagerName":"إسلام عبد الحميد","branchManagerPhone":"+20 111 784 3322","dailyCapacityVehicles":22,"isMainBranch":false,"active":true}]'::jsonb, '[{"id":"st-ksr-1","name":"وائل صابر","roleTitle":"مدير مركز الخدمة والفحص","department":"إدارة عليا","phone":"+20 111 784 3300","branchName":"فرع المهندسين الرئيسي","internalLiaisonName":"عمرو"},{"id":"st-ksr-2","name":"إسلام عبد الحميد","roleTitle":"فني زوايا وترصيص وإطارات","department":"فني ميداني","phone":"+20 111 784 3322","branchName":"فرع 6 أكتوبر — المحور المركزي","internalLiaisonName":"موفق"}]'::jsonb, 'acc-partner-alqasr', 'prt_alqasr', 1, '2026-08-15'
) ON CONFLICT (id) DO UPDATE SET name_ar = EXCLUDED.name_ar, branches = EXCLUDED.branches, inspections_count = EXCLUDED.inspections_count;
INSERT INTO public.partners_4b (id, company_id, partner_code, name_ar, name_en, category_id, tier_id, status, contact_person, phone, email, governorate, address, account_manager_name, branches, partner_staff, linked_user_id, linked_username, inspections_count, created_at) VALUES (
  'prt-nilewash-004', 'default-company', 'PRT-NIL-004', 'محطة النيل الذكية للعناية بالسيارات', 'Nile Smart Car Care Station', 'community', 'silver', 'active', 'أشرف زكي', '+20 122 908 6112', 'hello@nilecare.example', 'القاهرة', 'مصر الجديدة، شارع الثورة، أمام سنترال ألماظة', 'موفق', '[{"id":"br-nil-01","branchCode":"BR-PRTNIL004-01","branchName":"محطة الثورة — مصر الجديدة","governorate":"القاهرة","district":"مصر الجديدة","address":"شارع الثورة، أمام سنترال ألماظة","workingHours":"يومياً 08:00 صباحاً — 11:00 مساءً","branchManagerName":"أشرف زكي","branchManagerPhone":"+20 122 908 6112","dailyCapacityVehicles":30,"isMainBranch":true,"active":true}]'::jsonb, '[{"id":"st-nil-1","name":"أشرف زكي","roleTitle":"مسؤول المحطة والفحص السريع","department":"تشغيل وفحص","phone":"+20 122 908 6112","branchName":"محطة الثورة — مصر الجديدة","internalLiaisonName":"موفق"}]'::jsonb, 'acc-partner-nilewash', 'prt_nilewash', 1, '2026-10-15'
) ON CONFLICT (id) DO UPDATE SET name_ar = EXCLUDED.name_ar, branches = EXCLUDED.branches, inspections_count = EXCLUDED.inspections_count;
INSERT INTO public.partners_4b (id, company_id, partner_code, name_ar, name_en, category_id, tier_id, status, contact_person, phone, email, governorate, address, account_manager_name, branches, partner_staff, linked_user_id, linked_username, inspections_count, created_at) VALUES (
  'prt-alrowad-005', 'default-company', 'PRT-RWD-005', 'مركز الرواد لفحص وتجهيز الأساطيل', 'Al-Rowad Fleet Inspection & Readiness Center', 'enterprise', 'gold', 'active', 'م. مصطفى السعيد', '+20 109 331 7400', 'fleet@alrowad-inspect.example', 'القاهرة', 'التجمع الخامس، المنطقة الصناعية، بلوك 18، القاهرة الجديدة', 'عمرو', '[{"id":"br-rwd-01","branchCode":"BR-PRTRWD005-01","branchName":"هنجر التجمع الخامس — المنطقة الصناعية","governorate":"القاهرة","district":"القاهرة الجديدة","address":"المنطقة الصناعية بالتجمع الخامس، بلوك 18","workingHours":"السبت إلى الخميس 08:30 صباحاً — 08:30 مساءً","branchManagerName":"م. مصطفى السعيد","branchManagerPhone":"+20 109 331 7400","dailyCapacityVehicles":35,"isMainBranch":true,"active":true},{"id":"br-rwd-02","branchCode":"BR-PRTRWD005-02","branchName":"نقطة فحص العاشر والطريق الدائري","governorate":"القليوبية","district":"الطريق الدائري","address":"محور سعد الدين الشاذلي، مجمع خدمات الطرق","workingHours":"يومياً 09:00 صباحاً — 07:00 مساءً","branchManagerName":"طارق جمال","branchManagerPhone":"+20 109 331 7455","dailyCapacityVehicles":20,"isMainBranch":false,"active":true}]'::jsonb, '[{"id":"st-rwd-1","name":"م. مصطفى السعيد","roleTitle":"مدير اعتماد الأساطيل الثقيلة والفان","department":"تشغيل وفحص","phone":"+20 109 331 7400","branchName":"هنجر التجمع الخامس — المنطقة الصناعية","internalLiaisonName":"عمرو"},{"id":"st-rwd-2","name":"رانيا صلاح","roleTitle":"مسؤول تعاقدات وفواتير B2B","department":"مالية وحسابات","phone":"+20 109 331 7488","branchName":"هنجر التجمع الخامس — المنطقة الصناعية","internalLiaisonName":"هاني"}]'::jsonb, 'acc-partner-alrowad', 'prt_alrowad', 1, '2026-09-10'
) ON CONFLICT (id) DO UPDATE SET name_ar = EXCLUDED.name_ar, branches = EXCLUDED.branches, inspections_count = EXCLUDED.inspections_count;

CREATE TABLE IF NOT EXISTS public.partner_vehicle_inspections (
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
) ON CONFLICT (id) DO UPDATE SET admin_review_status = EXCLUDED.admin_review_status, admin_review_note = EXCLUDED.admin_review_note;
INSERT INTO public.partner_vehicle_inspections (id, company_id, inspection_code, partner_id, partner_code, partner_name, branch_name, captain_name, captain_phone, plate_number, vehicle_make, vehicle_model, vehicle_year, vehicle_class, checks, verdict, photos, technician_notes, admin_review_status, admin_review_note, reviewed_by, created_at) VALUES (
  'insp-seed-1042', 'default-company', 'INSP-202612-1042', 'prt-perfect-002', 'PRT-PRF-002', 'مغسلة بيرفكت لغسيل السيارات', 'محطة بيرفكت الرئيسية — محور المشير', 'أحمد سلامة عبد المقصود', '+20 112 390 7741', 'ط ق م 9134', 'هيونداي', 'إلنترا HD', '2023', 'سيدان مميز (VIP)', '{"engineAndCooling":true,"brakesAndTires":true,"acAndLights":true,"bodyAndInterior":true,"safetyKit":true}'::jsonb, 'fit', '[{"id":"ph-1042-1","label":"واجهة أمامية ولوحة","dataUrl":"/assets/partners/hyundai-elantra-wash.jpg","capturedAt":"2026-12-06T14:20:00.000Z"},{"id":"ph-1042-2","label":"الصالون والعداد","dataUrl":"/assets/partners/interior-odometer-check.jpg","capturedAt":"2026-12-06T14:22:00.000Z"}]'::jsonb, 'تم غسيل وتلميع الهيكل وتعقيم الصالون بالكامل. الطفاية والمثلث والإستبن متوفرة والسيارة جاهزة للاعتماد.', 'pending_review', '', '', '2026-12-06T14:25:00.000Z'
) ON CONFLICT (id) DO UPDATE SET admin_review_status = EXCLUDED.admin_review_status, admin_review_note = EXCLUDED.admin_review_note;
INSERT INTO public.partner_vehicle_inspections (id, company_id, inspection_code, partner_id, partner_code, partner_name, branch_name, captain_name, captain_phone, plate_number, vehicle_make, vehicle_model, vehicle_year, vehicle_class, checks, verdict, photos, technician_notes, admin_review_status, admin_review_note, reviewed_by, created_at) VALUES (
  'insp-seed-1043', 'default-company', 'INSP-202612-1043', 'prt-alqasr-003', 'PRT-KSR-003', 'مركز القصر السريع للإطارات والميكانيكا', 'فرع المهندسين الرئيسي', 'طارق نبيل فتحي', '+20 128 604 5120', 'ر ج أ 7752', 'شيري', 'تيجو 7', '2022', 'SUV عائلي', '{"engineAndCooling":true,"brakesAndTires":false,"acAndLights":true,"bodyAndInterior":false,"safetyKit":true}'::jsonb, 'unfit', '[{"id":"ph-1043-1","label":"ملاحظة / كسر","dataUrl":"/assets/partners/chery-tiggo-defect.jpg","capturedAt":"2026-12-05T09:40:00.000Z"},{"id":"ph-1043-2","label":"الصالون والعداد","dataUrl":"/assets/partners/interior-odometer-check.jpg","capturedAt":"2026-12-05T09:42:00.000Z"}]'::jsonb, 'تم رصد تآكل حاد في نقشة الإطار الأمامي الأيمن مع احتكاك وخدش ظاهر بالصادم الأمامي والرفرف. لا تصلح للتشغيل قبل تغيير فردتين كاوتش أمامي ومعالجة الخدش.', 'rejected', 'مرفوضة مؤقتاً لسلامة الركاب — يرجى من الكابتن تغيير الإطارات الأمامية وإعادة الفحص بالمرفقات الجديدة.', 'عمرو', '2026-12-05T09:45:00.000Z'
) ON CONFLICT (id) DO UPDATE SET admin_review_status = EXCLUDED.admin_review_status, admin_review_note = EXCLUDED.admin_review_note;
INSERT INTO public.partner_vehicle_inspections (id, company_id, inspection_code, partner_id, partner_code, partner_name, branch_name, captain_name, captain_phone, plate_number, vehicle_make, vehicle_model, vehicle_year, vehicle_class, checks, verdict, photos, technician_notes, admin_review_status, admin_review_note, reviewed_by, created_at) VALUES (
  'insp-seed-1044', 'default-company', 'INSP-202612-1044', 'prt-nilewash-004', 'PRT-NIL-004', 'محطة النيل الذكية للعناية بالسيارات', 'محطة الثورة — مصر الجديدة', 'محمود حسن إبراهيم', '+20 102 745 8832', 'م ع ط 3218', 'بي واي دي', 'F3', '2024', 'سيدان اقتصادي', '{"engineAndCooling":true,"brakesAndTires":true,"acAndLights":true,"bodyAndInterior":true,"safetyKit":false}'::jsonb, 'conditional', '[{"id":"ph-1044-1","label":"واجهة أمامية ولوحة","dataUrl":"/assets/partners/hyundai-elantra-wash.jpg","capturedAt":"2026-12-06T17:05:00.000Z"},{"id":"ph-1044-2","label":"الصالون والعداد","dataUrl":"/assets/partners/interior-odometer-check.jpg","capturedAt":"2026-12-06T17:07:00.000Z"}]'::jsonb, 'السيارة سليمة ميكانيكياً ونظيفة من الداخل والخارج، لكن طفاية الحريق منتهية الصلاحية ومطلوب استبدالها قبل التشغيل النهائي.', 'pending_review', '', '', '2026-12-06T17:10:00.000Z'
) ON CONFLICT (id) DO UPDATE SET admin_review_status = EXCLUDED.admin_review_status, admin_review_note = EXCLUDED.admin_review_note;
INSERT INTO public.partner_vehicle_inspections (id, company_id, inspection_code, partner_id, partner_code, partner_name, branch_name, captain_name, captain_phone, plate_number, vehicle_make, vehicle_model, vehicle_year, vehicle_class, checks, verdict, photos, technician_notes, admin_review_status, admin_review_note, reviewed_by, created_at) VALUES (
  'insp-seed-1045', 'default-company', 'INSP-202612-1045', 'prt-alrowad-005', 'PRT-RWD-005', 'مركز الرواد لفحص وتجهيز الأساطيل', 'هنجر التجمع الخامس — المنطقة الصناعية', 'هيثم صلاح الدسوقي', '+20 109 887 2104', 'ن ق ل 8840', 'تويوتا', 'هايس', '2025', 'نقل سياحي / ميكروباص', '{"engineAndCooling":true,"brakesAndTires":true,"acAndLights":true,"bodyAndInterior":true,"safetyKit":true}'::jsonb, 'fit', '[{"id":"ph-1045-1","label":"واجهة أمامية ولوحة","dataUrl":"/assets/partners/toyota-hiace-fleet.jpg","capturedAt":"2026-12-05T15:10:00.000Z"},{"id":"ph-1045-2","label":"الصالون والعداد","dataUrl":"/assets/partners/interior-odometer-check.jpg","capturedAt":"2026-12-05T15:12:00.000Z"}]'::jsonb, 'مركبة 14 راكب مجهزة لباقات الشركات B2B. تم اجتياز فحص 60 نقطة وتأكدنا من صلاحية جميع أحزمة الأمان والتكييف المركزي.', 'approved_for_4b', 'معتمدة لخطوط نقل الشركات B2B في القاهرة الجديدة والعاشر.', 'عمرو', '2026-12-05T15:15:00.000Z'
) ON CONFLICT (id) DO UPDATE SET admin_review_status = EXCLUDED.admin_review_status, admin_review_note = EXCLUDED.admin_review_note;
