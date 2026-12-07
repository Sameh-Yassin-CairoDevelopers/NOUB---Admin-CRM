-- ============================================================================
-- Migration 004: Unified Task Redistribution Columns & Strict Super Admin RLS
-- ============================================================================

-- 1. Extend existing task_assignments to integrate Archive (Class C), Question Bank,
--    multi-assignee distribution, Super Admin personal tasks, and cancelled reactivation.
ALTER TABLE IF EXISTS public.task_assignments
  ADD COLUMN IF NOT EXISTS source_archive_id TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS source_question_id TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS assignee_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS assigned_to_superadmin BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS redefined_from_task_id TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS reactivated_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reactivated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS due_date TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_task_assignments_source_archive
  ON public.task_assignments(source_archive_id) WHERE source_archive_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_task_assignments_superadmin
  ON public.task_assignments(assigned_to_superadmin, status);

-- 2. Lock down sensitive & Super-Admin-only tables from direct anon browser access.
--    Browser clients authenticate via Node Express `/api/*` with scrypt + bearer token verification;
--    only `service_role` (backend) accesses archive tables directly on Supabase.
DO $$
DECLARE
  restricted_tbl TEXT;
BEGIN
  FOREACH restricted_tbl IN ARRAY ARRAY[
    'historical_archive_items',
    'archive_question_bank',
    'archive_decision_logs',
    'user_workspace_resets',
    'api_secrets'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = restricted_tbl
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', restricted_tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', restricted_tbl);
      EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', restricted_tbl);
      EXECUTE format('DROP POLICY IF EXISTS "superadmin_service_only" ON public.%I', restricted_tbl);
      EXECUTE format(
        'CREATE POLICY "superadmin_service_only" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
        restricted_tbl
      );
    END IF;
  END LOOP;
END $$;

-- 3. Protect password hashes from ever leaking via app_users anon SELECT if queried directly
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'app_users'
  ) THEN
    REVOKE ALL ON TABLE public.app_users FROM anon, authenticated;
    GRANT ALL ON TABLE public.app_users TO service_role;
  END IF;
END $$;
