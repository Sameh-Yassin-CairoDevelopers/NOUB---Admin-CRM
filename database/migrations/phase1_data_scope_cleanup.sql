-- ============================================================================
-- Phase 1: Data & Operational Scope Cleanup (4B + Maadi HQ Internal CRM)
-- File: database/migrations/phase1_data_scope_cleanup.sql
--
-- IMPORTANT / REVIEW ONLY:
--   - DO NOT execute blindly on production without taking a backup snapshot.
--   - Per Phase 1 directives, this script is delivered as a standalone SQL
--     review artifact and has NOT been executed against live Supabase.
--   - No core table is dropped (no DROP TABLE); relational structure is intact.
--   - Excluded non-4B items (DARO, WIKALA, Kuwait subsidiary, tourism ops) are
--     archived into `public.future_projects` as read-only informational records
--     BEFORE deletion from active operational tables.
--   - Invoices: deletes ONLY 4 confirmed duplicate/placeholder rows. The 10
--     unresolved hardware/contractor invoices, 4 non-hardware tax invoices, and
--     2 WE annual POs are intentionally preserved for owner review.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. PRE-CLEANUP DIAGNOSTIC SNAPSHOT (READ-ONLY COUNTS)
-- ----------------------------------------------------------------------------
SELECT
  (SELECT COUNT(*) FROM public.apps) AS apps_before,
  (SELECT COUNT(*) FROM public.deliverables) AS deliverables_before,
  (SELECT COUNT(*) FROM public.team) AS team_before,
  (SELECT COUNT(*) FROM public.app_users) AS users_before,
  (SELECT COUNT(*) FROM public.tourism_suppliers) AS tourism_suppliers_before,
  (SELECT COUNT(*) FROM public.task_assignments) AS tasks_before,
  (SELECT COUNT(*) FROM public.company_approved_records) AS approved_records_before,
  (SELECT COUNT(*) FROM public.wanted_domains) AS wanted_domains_before,
  (SELECT COUNT(*) FROM public.providers) AS providers_before,
  (SELECT COUNT(*) FROM public.marketing_topics) AS marketing_topics_before,
  (SELECT COUNT(*) FROM public.decisions_log) AS decisions_before,
  (SELECT COUNT(*) FROM public.invoices) AS invoices_before;

-- ----------------------------------------------------------------------------
-- 1. ENSURE `public.future_projects` TABLE EXISTS (INFORMATIONAL READ-ONLY)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.future_projects (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  project_group TEXT NOT NULL DEFAULT 'future_ideas', -- daro | wikala | kuwait_subsidiary | future_ideas
  source_section TEXT NOT NULL DEFAULT 'manual_idea', -- project_def | app | deliverable | team | user_account | task | task_checklist | marketing_topic | domain | provider | decision | approved_record | tourism_supplier | manual_idea
  source_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  details TEXT DEFAULT '',
  owner TEXT DEFAULT '',
  status TEXT DEFAULT 'مرجع قراءة فقط (المرحلة 1)',
  isolated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  original_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_future_projects_company_group
  ON public.future_projects(company_id, project_group);

CREATE INDEX IF NOT EXISTS idx_future_projects_source
  ON public.future_projects(source_section, source_id);

-- Lock direct anon/authenticated writes on future_projects; backend enforces read-only RBAC
ALTER TABLE public.future_projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.future_projects FROM anon, authenticated;
GRANT ALL ON TABLE public.future_projects TO service_role;
DROP POLICY IF EXISTS "future_projects_service_only" ON public.future_projects;
CREATE POLICY "future_projects_service_only"
  ON public.future_projects
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 2. SCOPE `company_settings` STRICTLY TO 4B + MAADI HQ
-- ----------------------------------------------------------------------------
INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-project_def-' || COALESCE(proj->>'id', proj->>'code', 'unknown'),
  cs.company_id,
  CASE
    WHEN COALESCE(proj->>'id', '') = 'proj-daro' OR COALESCE(proj->>'code', '') = 'DARO' THEN 'daro'
    WHEN COALESCE(proj->>'id', '') = 'proj-wikala' OR COALESCE(proj->>'code', '') = 'WIKALA' THEN 'wikala'
    ELSE 'future_ideas'
  END,
  'project_def',
  COALESCE(proj->>'id', proj->>'code', ''),
  COALESCE(proj->>'name', proj->>'code', 'مشروع مستقبلي'),
  'مشروع معزول في المرحلة الأولى كمرجع قراءة فقط خارج النطاق التشغيلي لـ 4B.',
  'المشرف العام',
  'مؤجل / مرجع قراءة فقط',
  proj
FROM public.company_settings cs,
     LATERAL jsonb_array_elements(COALESCE(cs.projects, '[]'::jsonb)) AS proj
WHERE COALESCE(proj->>'id', '') IN ('proj-daro', 'proj-wikala')
   OR COALESCE(proj->>'code', '') IN ('DARO', 'WIKALA')
ON CONFLICT (id) DO NOTHING;

UPDATE public.company_settings
SET
  company_tagline = 'منصة إدارة 4B الموحدة والعمليات والمالية ومقر المعادي',
  projects = (
    SELECT COALESCE(
      jsonb_agg(proj),
      '[{"id":"proj-4b-unified","code":"4B","name":"تطبيق 4B الموحد (منصة واحدة شاملة للعملاء والكباتن ولوحة العمليات)"},{"id":"proj-maadi-hq","code":"MAADI-HQ","name":"البنية التحتية وغرفة سيرفرات مقر المعادي"}]'::jsonb
    )
    FROM jsonb_array_elements(COALESCE(projects, '[]'::jsonb)) AS proj
    WHERE COALESCE(proj->>'id', '') NOT IN ('proj-daro', 'proj-wikala')
      AND COALESCE(proj->>'code', '') NOT IN ('DARO', 'WIKALA')
  ),
  updated_at = NOW()
WHERE id = 'default' OR company_id = 'default-company';

-- ----------------------------------------------------------------------------
-- 3. ARCHIVE & REMOVE NON-4B APPS, DELIVERABLES, AND TEAM ROWS
-- ----------------------------------------------------------------------------
INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-app-' || id,
  'default-company',
  CASE WHEN id = 'app-daro' THEN 'daro' WHEN id = 'app-wikala' THEN 'wikala' ELSE 'future_ideas' END,
  'app',
  id,
  name,
  COALESCE(description, ''),
  'المشرف العام',
  COALESCE(status, 'متوقف'),
  to_jsonb(a.*)
FROM public.apps a
WHERE a.id IN ('app-daro', 'app-wikala')
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.apps
WHERE id IN ('app-daro', 'app-wikala');

INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-deliverable-' || d.id,
  'default-company',
  CASE WHEN d.app_id = 'app-daro' THEN 'daro' WHEN d.app_id = 'app-wikala' THEN 'wikala' ELSE 'future_ideas' END,
  'deliverable',
  d.id,
  d.item,
  'المرحلة: ' || COALESCE(d.stage, '-') || ' · التقدم: ' || COALESCE(d.progress_pct, 0)::text || '% · ' || COALESCE(d.notes, ''),
  COALESCE(d.owner, 'المشرف العام'),
  COALESCE(d.status, 'مؤجل'),
  to_jsonb(d.*)
FROM public.deliverables d
WHERE d.app_id IN ('app-daro', 'app-wikala')
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.deliverables
WHERE app_id IN ('app-daro', 'app-wikala');

UPDATE public.deliverables
SET item = 'فصل قواعد البيانات ولوحات الإدارة ومستودعات Git لتطبيق 4B الموحد وفق حوكمة النظام'
WHERE id = 'dlv-4b-tsk-q26-024'
  AND (item ILIKE '%WIKALA%' OR item ILIKE '%DARO%' OR item LIKE '%وكالة%' OR item LIKE '%دارو%');

INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-team-' || t.id,
  COALESCE(t.company_id, 'default-company'),
  CASE WHEN t.app_id = 'app-daro' THEN 'daro' WHEN t.app_id = 'app-wikala' THEN 'wikala' ELSE 'future_ideas' END,
  'team',
  t.id,
  COALESCE(t.person, 'عضو') || ' — ' || COALESCE(t.role, ''),
  'التطبيق: ' || t.app_id || ' · المستوى: ' || COALESCE(t.level, '-'),
  COALESCE(t.person, 'المشرف العام'),
  'مؤرشف ضمن المشاريع المستقبلية',
  to_jsonb(t.*)
FROM public.team t
WHERE t.app_id IN ('app-daro', 'app-wikala')
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.team
WHERE app_id IN ('app-daro', 'app-wikala');

-- ----------------------------------------------------------------------------
-- 4. ARCHIVE & REMOVE EXCLUDED NON-4B USER ACCOUNTS & TOURISM SUPPLIERS
-- ----------------------------------------------------------------------------
INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-user_account-' || u.id,
  COALESCE(u.company_id, 'default-company'),
  CASE
    WHEN u.role_preset = 'app_wikala_lead' THEN 'wikala'
    ELSE 'daro'
  END,
  'user_account',
  u.id,
  'حساب مشروع مستقبلي: ' || u.display_label || ' (@' || u.username || ')',
  COALESCE(u.department, '') || ' · ' || COALESCE(u.job_title, ''),
  u.display_label,
  'حساب معزول لغير 4B',
  jsonb_build_object(
    'id', u.id,
    'username', u.username,
    'display_label', u.display_label,
    'job_title', u.job_title,
    'department', u.department,
    'role_preset', u.role_preset
  )
FROM public.app_users u
WHERE u.id = 'tourism-karim'
   OR LOWER(u.username) = 'karim'
   OR u.role_preset IN ('app_daro_lead', 'app_wikala_lead')
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.app_users
WHERE id = 'tourism-karim'
   OR LOWER(username) = 'karim'
   OR role_preset IN ('app_daro_lead', 'app_wikala_lead');

INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-tourism_supplier-' || ts.id,
  'default-company',
  'daro',
  'tourism_supplier',
  ts.id,
  ts.name_ar || ' (' || ts.supplier_code || ')',
  COALESCE(ts.governorate, '') || ' · المسؤول: ' || COALESCE(ts.manager_name, '-') || ' · ' || COALESCE(ts.notes, ''),
  COALESCE(ts.manager_name, 'كريم / دارو'),
  COALESCE(ts.status, 'مؤجل لمنصة DARO'),
  to_jsonb(ts.*)
FROM public.tourism_suppliers ts
ON CONFLICT (id) DO NOTHING;

-- Keep table `public.tourism_suppliers` intact (no DROP TABLE), remove operational rows
DELETE FROM public.tourism_suppliers;

-- ----------------------------------------------------------------------------
-- 5. ISOLATE NON-4B TASK ASSIGNMENTS & COMPANY APPROVED RECORDS
-- ----------------------------------------------------------------------------
INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-task-' || ta.id,
  COALESCE(ta.company_id, 'default-company'),
  CASE
    WHEN (ta.task_title || ' ' || COALESCE(ta.category, '')) ~* '(المصرية الكويتية|الشركة الكويتية|شركة تابعة|الشركة التابعة|الشركة التكنولوجية)' THEN 'kuwait_subsidiary'
    WHEN (ta.task_title || ' ' || COALESCE(ta.category, '')) ~* '(دارو|daro|السياحة والفنادق|تأجير السيارات)' THEN 'daro'
    WHEN (ta.task_title || ' ' || COALESCE(ta.category, '')) ~* '(وكالة|wikala)' THEN 'wikala'
    ELSE 'future_ideas'
  END,
  'task',
  ta.id,
  ta.task_title,
  COALESCE(ta.notification_note, ''),
  COALESCE(ta.assignee_name, 'المشرف العام'),
  COALESCE(ta.status, 'معزول للمشاريع المستقبلية'),
  to_jsonb(ta.*)
FROM public.task_assignments ta
WHERE ta.id IN (
  'TASK-M9', 'tsk-reg-020', 'tsk-reg-076', 'tsk-reg-353', 'tsk-q26-022',
  'tsk-q26-023', 'tsk-q26-060', 'tsk-q26-076', 'tsk-dec-dec-034',
  'tsk-dec-dec-035', 'tsk-exec-09', 'tsk-exec-10', 'tsk-exec-14', 'tsk-inq-07'
)
   OR (
     ta.id NOT IN ('tsk-reg-209', 'tsk-q26-066', 'TASK-M4', 'TASK-M8', 'TASK-M10', 'TASK-M11')
     AND (ta.task_title || ' ' || COALESCE(ta.category, '') || ' ' || COALESCE(ta.notification_note, ''))
         ~* '(دارو|daro|wikala|سوق وكالة|تطبيق وكالة|منصة وكالة|المصرية الكويتية|الشركة الكويتية|سياحة وفنادق)'
   )
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.task_assignments ta
WHERE ta.id IN (
  'TASK-M9', 'tsk-reg-020', 'tsk-reg-076', 'tsk-reg-353', 'tsk-q26-022',
  'tsk-q26-023', 'tsk-q26-060', 'tsk-q26-076', 'tsk-dec-dec-034',
  'tsk-dec-dec-035', 'tsk-exec-09', 'tsk-exec-10', 'tsk-exec-14', 'tsk-inq-07'
)
   OR (
     ta.id NOT IN ('tsk-reg-209', 'tsk-q26-066', 'TASK-M4', 'TASK-M8', 'TASK-M10', 'TASK-M11')
     AND (ta.task_title || ' ' || COALESCE(ta.category, '') || ' ' || COALESCE(ta.notification_note, ''))
         ~* '(دارو|daro|wikala|سوق وكالة|تطبيق وكالة|منصة وكالة|المصرية الكويتية|الشركة الكويتية|سياحة وفنادق)'
   );

UPDATE public.task_assignments
SET
  task_title = '[Q26-066] تصنيف مستندات المدير المالي (ملفات Word/Excel/PDF المرفوعة) وربطها بمشروع 4B في مكتبة المستندات:',
  updated_at = NOW()
WHERE id = 'tsk-q26-066'
  AND (task_title ILIKE '%WIKALA%' OR task_title ILIKE '%DARO%' OR task_title LIKE '%وكالة%' OR task_title LIKE '%دارو%');

UPDATE public.task_assignments
SET
  task_title = 'توثيق الملكية الفكرية وبناء الفريق والتعاقدات لـ 4B',
  notification_note = 'متابعة توثيق الملكية الفكرية وبناء الفريق والتعاقدات القانونية لمنظومة 4B.',
  updated_at = NOW()
WHERE id = 'TASK-M11'
  AND (task_title LIKE '%الشركات التابعه%' OR task_title LIKE '%التابعة%');

INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-approved_record-' || r.id,
  COALESCE(r.company_id, 'default-company'),
  CASE
    WHEN (r.title || ' ' || r.value_summary) ~* '(دارو|daro)' THEN 'daro'
    WHEN (r.title || ' ' || r.value_summary) ~* '(وكالة|wikala)' THEN 'wikala'
    ELSE 'future_ideas'
  END,
  'approved_record',
  r.id,
  r.title,
  r.value_summary,
  COALESCE(r.approved_by, 'المشرف العام'),
  'سجل معزول للمشاريع المستقبلية',
  to_jsonb(r.*)
FROM public.company_approved_records r
WHERE r.id IN ('cmp-rec-paused-apps', 'cmp-reg-075')
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.company_approved_records
WHERE id IN ('cmp-rec-paused-apps', 'cmp-reg-075');

-- ----------------------------------------------------------------------------
-- 6. ISOLATE & SCRUB WANTED DOMAINS, PROVIDERS, LEGAL, MARKETING, DECISIONS, RACK
-- ----------------------------------------------------------------------------
INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-domain-' || wd.id,
  'default-company',
  CASE WHEN wd.id = 'wdom-03' OR wd.project = 'DARO' THEN 'daro' ELSE 'wikala' END,
  'domain',
  wd.id,
  wd.name,
  COALESCE(wd.notes, 'نطاق مستقبلي خارج 4B'),
  'إدارة التكنولوجيا',
  COALESCE(wd.status, 'نطاق مستقبلي'),
  to_jsonb(wd.*)
FROM public.wanted_domains wd
WHERE wd.id IN ('wdom-02', 'wdom-03') OR wd.project IN ('WIKALA', 'DARO')
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.wanted_domains
WHERE id IN ('wdom-02', 'wdom-03') OR project IN ('WIKALA', 'DARO');

INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-provider-' || p.id,
  'default-company',
  CASE WHEN p.id = 'prov-vercel-wikala' THEN 'wikala' ELSE 'future_ideas' END,
  'provider',
  p.id,
  p.name,
  COALESCE(p.category, '') || ' · ' || COALESCE(p.notes, ''),
  COALESCE(p.owner, 'إدارة التكنولوجيا'),
  COALESCE(p.status, 'مزود مستقبلي'),
  to_jsonb(p.*)
FROM public.providers p
WHERE p.id IN ('prov-vercel-wikala', 'prov-twilio')
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.providers
WHERE id IN ('prov-vercel-wikala', 'prov-twilio');

UPDATE public.providers
SET notes = '10,000 رسالة OTP + 10,000 رسالة Bulk | Sender IDs: 4B / EPL / BROADNET | WebSMPP :8443 & SMPP 196.204.229.70:8899'
WHERE id = 'prov-broadnet' AND notes ~* '(Daro|Wikala)';

UPDATE public.providers
SET notes = '4b-passenger-app | 4b-captain-app (تطبيق 4B الموحد)'
WHERE id = 'prov-github-mashweer' AND notes ILIKE '%daro%';

UPDATE public.providers
SET
  name = 'فيجما (Figma — تصاميم 4B Mobs & Backlog)',
  notes = 'مشاوير / 4B backlog (221-63531)'
WHERE id = 'prov-figma-design' AND (name ~* '(Wikala|Daro)' OR notes ~* '(Wikala|Daro)');

UPDATE public.providers
SET notes = 'تطوير تطبيق 4B الموحد | Dell R640 / Z440 / Cisco 3850'
WHERE id = 'prov-qeema-qts-redline' AND (notes LIKE '%وكالة%' OR notes LIKE '%دارو%');

UPDATE public.legal_records
SET
  summary = REPLACE(summary, 'تطبيقات 4B ووكالة ودارو', 'تطبيق 4B الموحد'),
  body_text = REPLACE(body_text, 'تطبيقات 4B ووكالة ودارو', 'تطبيق 4B الموحد'),
  updated_at = NOW()::text
WHERE summary LIKE '%وكالة%' OR summary LIKE '%دارو%' OR body_text LIKE '%وكالة%' OR body_text LIKE '%دارو%';

INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-marketing_topic-' || mt.id,
  'default-company',
  CASE
    WHEN mt.id = 'idea-topic-5' THEN 'kuwait_subsidiary'
    WHEN mt.target_app = 'DARO' THEN 'daro'
    WHEN mt.target_app = 'WIKALA' THEN 'wikala'
    ELSE 'future_ideas'
  END,
  'marketing_topic',
  mt.id,
  mt.title,
  'النطاق: ' || COALESCE(mt.target_app, '') || ' · ' || COALESCE(mt.notes, ''),
  COALESCE(mt.owner, 'فريق التسويق والإدارة'),
  COALESCE(mt.status, 'مؤجل للمشاريع المستقبلية'),
  to_jsonb(mt.*)
FROM public.marketing_topics mt
WHERE mt.id IN ('mkt-topic-2', 'mkt-topic-3', 'idea-topic-5')
   OR mt.target_app IN ('WIKALA', 'DARO')
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.marketing_topics
WHERE id IN ('mkt-topic-2', 'mkt-topic-3', 'idea-topic-5')
   OR target_app IN ('WIKALA', 'DARO');

UPDATE public.marketing_topics
SET target_app = '4B', updated_at = NOW()
WHERE id = 'mkt-topic-4' AND (target_app ILIKE '%WIKALA%' OR target_app ILIKE '%DARO%' OR target_app LIKE '%الثلاثة%');

INSERT INTO public.future_projects (
  id, company_id, project_group, source_section, source_id, title, details, owner, status, original_payload
)
SELECT
  'fp-decision-' || d.id,
  'default-company',
  CASE WHEN d.id = 'dec-035' THEN 'daro' WHEN d.id = 'dec-034' THEN 'wikala' ELSE 'future_ideas' END,
  'decision',
  d.id,
  d.question_text,
  COALESCE(d.selected_option, ''),
  COALESCE(d.decided_by, 'المشرف العام'),
  'قرار خاص بالمشاريع المستقبلية',
  to_jsonb(d.*)
FROM public.decisions_log d
WHERE d.id IN ('dec-034', 'dec-035')
ON CONFLICT (id) DO NOTHING;

DELETE FROM public.decisions_log
WHERE id IN ('dec-034', 'dec-035');

UPDATE public.decisions_log
SET question_text = 'موعد تجديد وتأمين النطاق الرسمي لمنظومة 4B (`mashawer.com.eg`):'
WHERE id = 'dec-029' AND (question_text ILIKE '%wikala%' OR question_text ILIKE '%daro%' OR question_text LIKE '%الثلاثة%');

UPDATE public.meshawir_rack_ports
SET notes = 'مجهز لاختبار تطبيق 4B الموحد'
WHERE id = 'c3850-p35' AND (notes LIKE '%وكالة%' OR notes LIKE '%دارو%');

-- ----------------------------------------------------------------------------
-- 7. INVOICES CLEANUP — DELETE ONLY THE 4 CONFIRMED DUPLICATES / PLACEHOLDERS
--    Preserves all 23 remaining invoices (7 confirmed hardware + 10 unresolved
--    hardware/contractor + 4 real non-hardware tax invoices + 2 annual WE POs).
-- ----------------------------------------------------------------------------
DELETE FROM public.invoices
WHERE id IN (
  'inv-vodafone-5g',     -- Unconfirmed duplicate placeholder conflicting with inv-vodafone-748994
  'qt-we-l3vpn',         -- Duplicate quotation copy of inv-we-l3vpn (WE-PO-6078927)
  'qt-we-cloud-waf',     -- Duplicate quotation copy of inv-we-cloud-waf (WE-PO-6078933)
  'qt-we-ssl-vpn-po'     -- Individual PO/quote only, not an issued tax/hardware invoice
);

-- ============================================================================
-- 8. OWNER DECISION QUEUE (READ-ONLY REVIEW — DO NOT AUTO-DELETE THESE ROWS)
--    Run this SELECT manually when reviewing unresolved & non-hardware invoices:
--
-- SELECT id, invoice_no, title, total, is_tax_invoice, eta_uuid, delivery_status, notes
-- FROM public.invoices
-- WHERE id IN (
--   -- [A] 10 Unresolved Hardware & Contractor Invoices (awaiting owner verify/dedupe):
--   'inv-qts-1219', 'inv-qts-1226', 'inv-qts-1227',
--   'inv-redline-126', 'inv-redline-134', 'inv-redline-140',
--   'inv-techno-5355', 'inv-tiba-0076', 'inv-menshawy-1096', 'inv-friends-cctv',
--   -- [B] 4 Real Non-Hardware Service / Cloud / SMS / Domain Tax Invoices:
--   'inv-we-e2359364', 'inv-broadnet-2026-668', 'inv-ec-host1', 'inv-ec-domain',
--   -- [C] 2 Annual WE Contract POs (tracked against payment_schedule):
--   'inv-we-l3vpn', 'inv-we-cloud-waf'
-- )
-- ORDER BY delivery_status, issue_date, id;
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 9. POST-CLEANUP VERIFICATION SUMMARY
-- ----------------------------------------------------------------------------
SELECT
  (SELECT COUNT(*) FROM public.apps) AS apps_after,
  (SELECT COUNT(*) FROM public.deliverables) AS deliverables_after,
  (SELECT COUNT(*) FROM public.team) AS team_after,
  (SELECT COUNT(*) FROM public.app_users) AS users_after,
  (SELECT COUNT(*) FROM public.tourism_suppliers) AS tourism_suppliers_after,
  (SELECT COUNT(*) FROM public.task_assignments) AS tasks_after,
  (SELECT COUNT(*) FROM public.company_approved_records) AS approved_records_after,
  (SELECT COUNT(*) FROM public.wanted_domains) AS wanted_domains_after,
  (SELECT COUNT(*) FROM public.providers) AS providers_after,
  (SELECT COUNT(*) FROM public.marketing_topics) AS marketing_topics_after,
  (SELECT COUNT(*) FROM public.decisions_log) AS decisions_after,
  (SELECT COUNT(*) FROM public.future_projects) AS future_projects_readonly_count,
  (SELECT COUNT(*) FROM public.invoices) AS invoices_after;

COMMIT;
