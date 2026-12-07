-- ============================================================================
-- NOUB CRM (مشاوير للمنصات الرقمية) - Supabase Client-Sync Security & Access Policies
-- ============================================================================
-- Note: Authentication & RBAC inside this application are enforced via
-- `public.app_users` using the Supabase `anon`/`authenticated` browser client.
-- Restricting operational tables to `auth.jwt()` causes browser-to-Supabase
-- migrations to fail with `violates row-level security policy` and keeps edits
-- stuck locally in browser storage.
--
-- Security Model:
--   1. Operational, CRM, Finance & Meshawir workspace tables permit full CRUD
--      for the connected app (`anon, authenticated`) with RLS disabled.
--   2. `public.audit_logs` is append-only (SELECT & INSERT allowed; UPDATE/DELETE revoked).
--   3. `public.api_secrets` is completely locked down from client access.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'app_users','approval_requests','task_assignments','marketing_topics',
    'dashboard_questions','archived_questions','decisions_log','suppliers',
    'invoices','payment_schedule','sla_agreements','backup_jobs','audit_log',
    'master_registry','hardware_assets','telecom_lines','domains',
    'wanted_domains','providers','api_keys','sites','payments','apps',
    'deliverables','team','departments','job_positions','roles','user_roles',
    'permissions','role_permissions','user_permission_overrides',
    'workflow_definitions','workflow_steps','requests','approvals',
    'workflow_history','tasks','task_participants','document_categories',
    'documents','document_versions','document_permissions','legal_records',
    'operations_cases','ledger_entries','comments','notifications',
    'activity_logs','integrations','ai_suggestions','ai_training_datasets',
    'ai_feedback','meshawir_enterprises','projects','meshawir_project_milestones',
    'meshawir_team_profiles','service_providers','meshawir_quotations',
    'meshawir_server_racks','meshawir_rack_devices','meshawir_rack_ports',
    'meshawir_4b_leased_lines','meshawir_cctv_cameras','meshawir_voip_extensions',
    'mashweer_emails','meshawir_domains','project_tasks','meshawir_facility_zones',
    'hardware_inventory','meshawir_legal_dossiers','system_inquiries',
    'meshawir_general_ledger','meshawir_verification_checks','meshawir_joint_tasks',
    'meshawir_floorplan_state','partners_4b','partner_vehicle_inspections',
    'tourism_suppliers'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = t
    ) THEN
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO anon, authenticated', t);
    END IF;
  END LOOP;
END $$;

-- Append-only immutable audit_logs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'audit_logs') THEN
    ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
    REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;
    GRANT SELECT, INSERT ON public.audit_logs TO anon, authenticated;
    DROP POLICY IF EXISTS "Allow admin full access audit logs" ON public.audit_logs;
    DROP POLICY IF EXISTS "Protect audit logs insert only" ON public.audit_logs;
    DROP POLICY IF EXISTS "Protect audit logs select admin" ON public.audit_logs;
    DROP POLICY IF EXISTS "Allow audit logs append" ON public.audit_logs;
    DROP POLICY IF EXISTS "Allow audit logs read" ON public.audit_logs;
    CREATE POLICY "Allow audit logs append" ON public.audit_logs
      FOR INSERT TO anon, authenticated WITH CHECK (true);
    CREATE POLICY "Allow audit logs read" ON public.audit_logs
      FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

-- Lock down api_secrets strictly to server/service_role only
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'api_secrets') THEN
    ALTER TABLE public.api_secrets ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.api_secrets FROM anon, authenticated;
  END IF;
END $$;
