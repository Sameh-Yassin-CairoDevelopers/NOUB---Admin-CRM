-- ============================================================================
-- Migration 001: Company-Agnostic Open-Source Core & Multi-Tenant Settings
-- ============================================================================
-- Safe additive migration preserving all pre-existing tables and rows.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Company Settings (Generic, editable exclusively by Super Admin / Admin)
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

CREATE INDEX IF NOT EXISTS idx_company_settings_company_id
  ON public.company_settings(company_id);

-- Insert clean generic open-source default if missing
INSERT INTO public.company_settings (
  id, company_id, company_name, company_tagline, initialized
) VALUES (
  'default', 'default-company', 'NOUB-CRM', 'نظام إدارة علاقات العملاء والمؤسسات مفتوح المصدر', FALSE
)
ON CONFLICT (id) DO NOTHING;

-- 2. Extend app_users for scrypt password hashing, explicit hierarchy categories, and tenant scoping
ALTER TABLE IF EXISTS public.app_users
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'default-company',
  ADD COLUMN IF NOT EXISTS password_hash TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS password_salt TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS role_category TEXT NOT NULL DEFAULT 'employee',
  ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS operational_zeroed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_app_users_company_role
  ON public.app_users(company_id, role_category);

-- 3. Add company_id cleanly to operational core tables for strict tenant isolation
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'apps', 'deliverables', 'team', 'hardware_assets', 'telecom_lines',
    'domains', 'wanted_domains', 'providers', 'api_keys', 'sites', 'payments',
    'task_assignments', 'approval_requests', 'suppliers', 'invoices',
    'payment_schedule', 'sla_agreements', 'backup_jobs', 'documents',
    'legal_records', 'operations_cases', 'ledger_entries', 'marketing_topics',
    'partners_4b', 'partner_vehicle_inspections', 'tourism_suppliers'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT ''default-company''', tbl);
      EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%I_company_id ON public.%I(company_id)', tbl, tbl);
    END IF;
  END LOOP;
END $$;
