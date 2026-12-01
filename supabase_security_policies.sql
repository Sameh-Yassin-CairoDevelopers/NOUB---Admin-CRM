-- ============================================================================
-- NOUB CRM (مشاوير للمنصات الرقمية) - Supabase RLS & Security Policies
-- ============================================================================

-- 1. Enable Row Level Security (RLS) on all core tables
ALTER TABLE IF EXISTS public.decisions_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.backup_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.payment_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.sla_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.team ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.questions ENABLE ROW LEVEL SECURITY;

-- 2. Create helper functions for Role-Based Access Control (RBAC)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  -- Checks if current authenticated user has admin role or metadata
  RETURN (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
    OR auth.jwt() ->> 'email' = 'fibosign@gmail.com'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.can_view_financials()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN (
    auth.jwt() -> 'user_metadata' ->> 'role' IN ('admin', 'cfo', 'finance')
    OR auth.jwt() ->> 'email' IN ('fibosign@gmail.com', 'hani@noub.app', 'ashraf@noub.app')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. RLS Policies for decisions_log (Protected 36 Decisions)
DROP POLICY IF EXISTS "Allow read access to authenticated users" ON public.decisions_log;
CREATE POLICY "Allow read access to authenticated users" ON public.decisions_log
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow admin modify decisions" ON public.decisions_log;
CREATE POLICY "Allow admin modify decisions" ON public.decisions_log
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. RLS Policies for audit_logs (Admin Only)
DROP POLICY IF EXISTS "Allow admin full access audit logs" ON public.audit_logs;
CREATE POLICY "Allow admin full access audit logs" ON public.audit_logs
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. RLS Policies for invoices (Locked to 'قيد التسليم', restricted to finance/admin)
DROP POLICY IF EXISTS "Allow view invoices for authorized roles" ON public.invoices;
CREATE POLICY "Allow view invoices for authorized roles" ON public.invoices
  FOR SELECT TO authenticated
  USING (public.can_view_financials() OR public.is_admin());

DROP POLICY IF EXISTS "Allow admin modify invoices" ON public.invoices;
CREATE POLICY "Allow admin modify invoices" ON public.invoices
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. RLS Policies for suppliers, backup_jobs, payment_schedule, sla_agreements
DROP POLICY IF EXISTS "Allow read operational data" ON public.suppliers;
CREATE POLICY "Allow read operational data" ON public.suppliers
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow admin modify suppliers" ON public.suppliers;
CREATE POLICY "Allow admin modify suppliers" ON public.suppliers
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow read backup jobs" ON public.backup_jobs;
CREATE POLICY "Allow read backup jobs" ON public.backup_jobs
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow admin modify backup jobs" ON public.backup_jobs;
CREATE POLICY "Allow admin modify backup jobs" ON public.backup_jobs
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Allow read payment schedule" ON public.payment_schedule;
CREATE POLICY "Allow read payment schedule" ON public.payment_schedule
  FOR SELECT TO authenticated USING (public.can_view_financials());

DROP POLICY IF EXISTS "Allow read SLA agreements" ON public.sla_agreements;
CREATE POLICY "Allow read SLA agreements" ON public.sla_agreements
  FOR SELECT TO authenticated USING (true);

-- 7. Grant necessary table permissions to authenticated and anon roles
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;

-- ============================================================================
-- End of Security Policies
-- ============================================================================
